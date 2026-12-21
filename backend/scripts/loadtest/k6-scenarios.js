import http from 'k6/http';
import { check, sleep } from 'k6';

const BASE_URL = (__ENV.BASE_URL || 'http://127.0.0.1:5000').replace(/\/+$/, '');
const QUIZ_ID = __ENV.QUIZ_ID || '';
const ORIGIN = __ENV.ORIGIN || 'http://localhost:5173';
const TEACHER_USERNAME = __ENV.TEACHER_USERNAME || '';
const TEACHER_PASSWORD = __ENV.TEACHER_PASSWORD || '';
const STUDENT_PREFIX = __ENV.STUDENT_PREFIX || 'LTSTU';
const STUDENT_MOBILE = __ENV.STUDENT_MOBILE || '9999999000';
const STUDENT_PASSWORD = __ENV.STUDENT_PASSWORD || 'LoadTest#Pass2026!';
const QUESTION_IDS = (__ENV.QUESTION_IDS || '').split(',').filter(Boolean);

export const options = {
  scenarios: {
    A_login_storm: {
      executor: 'ramping-arrival-rate',
      exec: 'scenarioLogin',
      startRate: 2,
      timeUnit: '1s',
      preAllocatedVUs: 50,
      maxVUs: 120,
      stages: [{ target: 2, duration: '60s' }],
    },
    B_quiz_fetch: {
      executor: 'per-vu-iterations',
      exec: 'scenarioFetchQuiz',
      vus: 100,
      iterations: 1,
      maxDuration: '10s',
      startTime: '65s',
    },
    C_submit_burst: {
      executor: 'per-vu-iterations',
      exec: 'scenarioSubmit',
      vus: 115, // 100 unique + 10 duplicate + 5 retries
      iterations: 1,
      maxDuration: '30s',
      startTime: '80s',
    },
    D_steady_leaderboard: {
      executor: 'constant-arrival-rate',
      exec: 'scenarioLeaderboard',
      rate: 20,
      timeUnit: '1s',
      duration: '120s',
      preAllocatedVUs: 30,
      maxVUs: 80,
      startTime: '115s',
    },
  },
};

function getCsrf(jar) {
  const res = http.get(`${BASE_URL}/api/auth/csrf`, { headers: { Origin: ORIGIN }, jar });
  const body = res.json();
  return body?.csrfToken || '';
}

function loginStudent(idx) {
  const jar = new http.CookieJar();
  const csrf = getCsrf(jar);
  const cardNo = `${STUDENT_PREFIX}${String(idx).padStart(3, '0')}`;
  const res = http.post(
    `${BASE_URL}/api/student/login`,
    JSON.stringify({ cardNo, rollNo: cardNo, mobileNo: STUDENT_MOBILE, password: STUDENT_PASSWORD }),
    {
      headers: {
        'Content-Type': 'application/json',
        Origin: ORIGIN,
        'X-CSRF-Token': csrf,
      },
      jar,
    }
  );
  check(res, { 'login status 200': (r) => r.status === 200 });
  const updatedCsrf = res.json()?.csrfToken || csrf;
  return { jar, csrf: updatedCsrf };
}

export function scenarioLogin() {
  const idx = ((__VU - 1) % 100) + 1;
  loginStudent(idx);
}

export function scenarioFetchQuiz() {
  const idx = ((__VU - 1) % 100) + 1;
  const { jar } = loginStudent(idx);
  const resAll = http.get(`${BASE_URL}/api/quiz/all`, { headers: { Origin: ORIGIN }, jar });
  check(resAll, { 'quiz/all 200': (r) => r.status === 200 });
  if (QUIZ_ID) {
    const resOne = http.get(`${BASE_URL}/api/quiz/${QUIZ_ID}`, { headers: { Origin: ORIGIN }, jar });
    check(resOne, { 'quiz/:id 200': (r) => r.status === 200 });
  }
}

export function scenarioSubmit() {
  if (!QUIZ_ID) return;
  // VUs 1..100 unique, 101..110 duplicate of 1..10, 111..115 retry of 1..5
  let idx = __VU;
  if (__VU > 100 && __VU <= 110) idx = __VU - 100;
  if (__VU > 110) idx = __VU - 110;

  const { jar, csrf } = loginStudent(idx);
  const headers = {
    'Content-Type': 'application/json',
    Origin: ORIGIN,
    'X-CSRF-Token': csrf,
  };
  http.post(`${BASE_URL}/api/quiz/${QUIZ_ID}/start`, '{}', { headers, jar });
  const answers = QUESTION_IDS.map((qId) => ({ questionId: qId, answerGiven: 'Option A' }));
  const res = http.post(`${BASE_URL}/api/quiz/${QUIZ_ID}/submit`, JSON.stringify({ answers }), { headers, jar });
  check(res, { 'submit handled (201 or 409 or 200)': (r) => [200, 201, 409].includes(r.status) });
}

export function scenarioLeaderboard() {
  if (!QUIZ_ID) return;
  const idx = ((__VU - 1) % 100) + 1;
  const { jar } = loginStudent(idx);
  const resLb = http.get(`${BASE_URL}/api/submissions/leaderboard/${QUIZ_ID}`, { headers: { Origin: ORIGIN }, jar });
  check(resLb, { 'leaderboard 200': (r) => r.status === 200 });

  if (TEACHER_USERNAME && TEACHER_PASSWORD && __ITER % 5 === 0) {
    const tJar = new http.CookieJar();
    const tCsrf = getCsrf(tJar);
    http.post(
      `${BASE_URL}/api/teacher/login`,
      JSON.stringify({ username: TEACHER_USERNAME, password: TEACHER_PASSWORD }),
      { headers: { 'Content-Type': 'application/json', Origin: ORIGIN, 'X-CSRF-Token': tCsrf }, jar: tJar }
    );
    const resTeacher = http.get(`${BASE_URL}/api/quiz/${QUIZ_ID}/results`, { headers: { Origin: ORIGIN }, jar: tJar });
    check(resTeacher, { 'teacher results 200': (r) => r.status === 200 });
  }
  sleep(0.1);
}
