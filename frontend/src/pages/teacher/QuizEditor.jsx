import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useParams, Link, useLocation } from 'react-router-dom';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { verifyExcelFileSignature } from '../../utils/fileValidation';
import { sanitizeFormulaValue, importedMcqQuestionSchema } from '../../utils/exportSafe';
import {
  Plus,
  Trash2,
  Save,
  ArrowLeft,
  Clock,
  AlertCircle,
  FileEdit,
  FileSpreadsheet,
  Upload,
  Download,
  CheckCircle2,
  LayoutGrid,
  FileText,
  Video,
  Trophy,
  User,
  LogOut,
  GraduationCap,
  Users,
} from 'lucide-react';
import { Skeleton, SkeletonCard } from '../../components/Skeleton';

const QuizEditor = () => {
  const { id } = useParams();
  const isEditMode = Boolean(id);
  const navigate = useNavigate();
  const location = useLocation();
  const { user, logout } = useAuth();
  const fileInputRef = useRef(null);

  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [timeLimit, setTimeLimit] = useState(15);
  const [timerMode, setTimerMode] = useState('whole');
  const [timePerQuestion, setTimePerQuestion] = useState(60);
  const [classGroup, setClassGroup] = useState('All');
  const [isPublished, setIsPublished] = useState(false);
  const [questions, setQuestions] = useState([
    {
      questionText: 'What year did the French Revolution begin?',
      type: 'mcq',
      options: ['1789', '1776', '1812', '1799'],
      correctAnswer: '1789',
      marks: 1,
      negativeMarks: '',
    },
  ]);

  const [loading, setLoading] = useState(false);
  const [fetching, setFetching] = useState(isEditMode);
  const [error, setError] = useState('');
  const [importSuccessMsg, setImportSuccessMsg] = useState('');

  useEffect(() => {
    if (isEditMode) {
      fetchQuiz();
    }
  }, [id]);

  const fetchQuiz = async () => {
    try {
      setFetching(true);
      const res = await api.get(`/quiz/${id}`);
      const q = res.data;
      setTitle(q.title);
      setSubject(q.subject || 'Math');
      setDescription(q.description || '');
      setTimeLimit(q.timeLimit || 0);
      setTimerMode(q.timerMode || 'whole');
      setTimePerQuestion(q.timePerQuestion || 60);
      setClassGroup(q.classGroup || 'All');
      setIsPublished(q.isPublished || false);
      
      // Enforce 4 options on existing questions and preserve negativeMarks
      const fixedQuestions = (q.questions || []).map((item) => {
        let opts = item.options || [];
        while (opts.length < 4) opts.push(`Option ${opts.length + 1}`);
        opts = opts.slice(0, 4);
        return {
          ...item,
          options: opts,
          correctAnswer: opts.includes(item.correctAnswer) ? item.correctAnswer : opts[0],
          negativeMarks: item.negativeMarks !== undefined && item.negativeMarks !== null ? item.negativeMarks : '',
        };
      });
      setQuestions(fixedQuestions);
    } catch (err) {
      setError('Failed to fetch quiz details.');
    } finally {
      setFetching(false);
    }
  };

  const handleDownloadTemplate = async () => {
    const templateRows = [
      [
        'What is the capital of France?',
        'Paris',
        'London',
        'Berlin',
        'Madrid',
        'A',
        1,
        0.25,
      ],
      [
        'What is 5 + 7?',
        '10',
        '12',
        '14',
        '15',
        'B',
        2,
        '',
      ],
    ];

    const { default: ExcelJS } = await import('exceljs');
    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet('Quiz Questions');
    worksheet.addRow([
      'Question',
      'Option A',
      'Option B',
      'Option C',
      'Option D',
      'Correct Option (A/B/C/D)',
      'Marks',
      'Negative Marks',
    ]);
    templateRows.forEach((row) => worksheet.addRow(row.map((cell) => sanitizeFormulaValue(cell))));

    const buffer = await workbook.xlsx.writeBuffer();
    const blob = new Blob([buffer], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'Karni_Academy_Quiz_Template.xlsx';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const extractPlainCellText = (cellVal) => {
    if (cellVal === undefined || cellVal === null) return undefined;
    if (typeof cellVal === 'object') {
      if (cellVal instanceof Date) return cellVal.toISOString();
      if (Array.isArray(cellVal.richText)) {
        return cellVal.richText.map((t) => t?.text || '').join('');
      }
      if ('result' in cellVal) {
        return cellVal.result !== undefined && cellVal.result !== null ? cellVal.result : undefined;
      }
      if ('text' in cellVal) return cellVal.text;
      return String(cellVal);
    }
    return cellVal;
  };

  const handleFileUpload = async (e) => {
    setError('');
    setImportSuccessMsg('');
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;

    const MAX_EXCEL_BYTES = 2 * 1024 * 1024;
    let fileKind;
    try {
      fileKind = await verifyExcelFileSignature(file, MAX_EXCEL_BYTES);
      if (fileKind !== 'xlsx') {
        throw new Error('Only modern .xlsx files are supported for security. Please save as .xlsx and re-upload.');
      }
    } catch (sigErr) {
      setError(sigErr.message || 'Invalid Excel file signature.');
      return;
    }

    try {
      const { default: ExcelJS } = await import('exceljs');
      const arrayBuffer = await file.arrayBuffer();
      const workbook = new ExcelJS.Workbook();
      await workbook.xlsx.load(arrayBuffer);

      const worksheet = workbook.worksheets[0];
      if (!worksheet || worksheet.rowCount < 2) {
        setError('The uploaded Excel file is empty.');
        return;
      }

      if (worksheet.rowCount > 501) {
        setError('Excel import is limited to a maximum of 500 question rows.');
        return;
      }
      if (worksheet.columnCount > 20) {
        setError('Excel import is limited to a maximum of 20 columns.');
        return;
      }

      const ALLOWED_HEADER_MAP = new Map([
        ['question', 'questionText'],
        ['questiontext', 'questionText'],
        ['option a', 'optionA'],
        ['optiona', 'optionA'],
        ['option 1', 'optionA'],
        ['option b', 'optionB'],
        ['optionb', 'optionB'],
        ['option 2', 'optionB'],
        ['option c', 'optionC'],
        ['optionc', 'optionC'],
        ['option 3', 'optionC'],
        ['option d', 'optionD'],
        ['optiond', 'optionD'],
        ['option 4', 'optionD'],
        ['correct option (a/b/c/d)', 'correctRaw'],
        ['correctoption', 'correctRaw'],
        ['answer', 'correctRaw'],
        ['correct answer', 'correctRaw'],
        ['correctanswer', 'correctRaw'],
        ['marks', 'marks'],
        ['marks per question', 'marks'],
        ['score', 'marks'],
        ['negative marks', 'negativeMarks'],
        ['negative marking', 'negativeMarks'],
        ['negativemarks', 'negativeMarks'],
        ['negative mark', 'negativeMarks'],
        ['negative_marking', 'negativeMarks'],
        ['negative', 'negativeMarks'],
      ]);

      const colToCanonical = new Map();
      const headerRow = worksheet.getRow(1);
      for (let col = 1; col <= Math.min(20, worksheet.columnCount); col += 1) {
        const rawHeader = extractPlainCellText(headerRow.getCell(col).value);
        if (rawHeader !== undefined && rawHeader !== null) {
          const canonical = ALLOWED_HEADER_MAP.get(String(rawHeader).trim().toLowerCase());
          if (canonical) {
            colToCanonical.set(col, canonical);
          }
        }
      }

      const parsedQuestions = [];
      const errors = [];

      for (let r = 2; r <= Math.min(501, worksheet.rowCount); r += 1) {
        const rowObj = Object.create(null);
        const wsRow = worksheet.getRow(r);
        let hasAnyValue = false;

        for (const [colIdx, canonicalKey] of colToCanonical.entries()) {
          const val = extractPlainCellText(wsRow.getCell(colIdx).value);
          if (val !== undefined && val !== null && String(val).trim() !== '') {
            rowObj[canonicalKey] = val;
            hasAnyValue = true;
          }
        }

        if (!hasAnyValue) continue;

        const qText = rowObj.questionText;
        const optA = rowObj.optionA;
        const optB = rowObj.optionB;
        const optC = rowObj.optionC;
        const optD = rowObj.optionD;
        const correctRaw = rowObj.correctRaw;
        const correctKey = correctRaw !== undefined ? String(correctRaw).trim().toUpperCase() : '';
        const marksVal = Number(rowObj.marks ?? 1);

        let negativeMarks = '';
        if (rowObj.negativeMarks !== undefined) {
          const parsedNeg = Number(rowObj.negativeMarks);
          if (!Number.isNaN(parsedNeg) && parsedNeg >= 0) {
            negativeMarks = parsedNeg;
          }
        }

        if (qText === undefined) {
          errors.push(`Row ${r}: Question text is missing.`);
          continue;
        }
        if (optA === undefined || optB === undefined || optC === undefined || optD === undefined) {
          errors.push(`Row ${r}: Exactly 4 options (A, B, C, D) are required.`);
          continue;
        }

        const options = [String(optA).trim(), String(optB).trim(), String(optC).trim(), String(optD).trim()];
        let correctAnswer = '';
        if (['A', 'B', 'C', 'D'].includes(correctKey)) {
          const map = { A: 0, B: 1, C: 2, D: 3 };
          correctAnswer = options[map[correctKey]];
        } else if (correctRaw !== undefined && options.includes(String(correctRaw).trim())) {
          correctAnswer = String(correctRaw).trim();
        } else {
          errors.push(`Row ${r}: Correct option must be A, B, C, or D.`);
          continue;
        }

        const candidate = {
          questionText: String(qText).trim(),
          type: 'mcq',
          options,
          correctAnswer,
          marks: Number.isFinite(marksVal) ? marksVal : 1,
          negativeMarks,
        };

        const validated = importedMcqQuestionSchema.safeParse(candidate);
        if (!validated.success) {
          const reason = validated.error.issues?.[0]?.message || 'Invalid row data';
          errors.push(`Row ${r}: ${reason}`);
          continue;
        }

        parsedQuestions.push(validated.data);
      }

      if (parsedQuestions.length === 0 && errors.length === 0) {
        setError('The uploaded Excel file contained no question rows.');
        return;
      }

      if (errors.length > 0) {
        setError(errors.join(' | '));
        return;
      }

      setQuestions(parsedQuestions);
      setImportSuccessMsg(`Successfully imported ${parsedQuestions.length} questions!`);
    } catch {
      setError('Failed to parse Excel file. Please ensure a valid .xlsx workbook under 2MB.');
    }
  };

  const handleAddQuestion = () => {
    setQuestions([
      ...questions,
      {
        questionText: '',
        type: 'mcq',
        options: ['Option 1', 'Option 2', 'Option 3', 'Option 4'],
        correctAnswer: 'Option 1',
        marks: 1,
        negativeMarks: '',
      },
    ]);
  };

  const handleRemoveQuestion = (index) => {
    if (questions.length === 1) {
      alert('Quiz must have at least one question.');
      return;
    }
    setQuestions(questions.filter((_, i) => i !== index));
  };

  const handleQuestionChange = (index, field, value) => {
    const updated = [...questions];
    updated[index][field] = value;
    setQuestions(updated);
  };

  const handleOptionChange = (qIndex, oIndex, value) => {
    const updated = [...questions];
    const oldVal = updated[qIndex].options[oIndex];
    updated[qIndex].options[oIndex] = value;
    if (updated[qIndex].correctAnswer === oldVal) {
      updated[qIndex].correctAnswer = value;
    }
    setQuestions(updated);
  };

  const triggerError = (msg) => {
    setError(msg);
    setTimeout(() => {
      const el = document.getElementById('bottom-error-banner');
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 50);
  };

  const handleSubmit = async (publishNow = isPublished) => {
    setError('');

    if (!title.trim() || !subject.trim()) {
      triggerError('Please provide Quiz Title and Subject.');
      return;
    }

    if (!questions || questions.length === 0) {
      triggerError('Please add at least one question to the quiz.');
      return;
    }

    for (let i = 0; i < questions.length; i++) {
      if (!questions[i].questionText || !questions[i].questionText.trim()) {
        triggerError(`Question ${i + 1} text cannot be empty.`);
        return;
      }
    }

    try {
      setLoading(true);
      const isPerQMode = timerMode === 'perQuestion' || timerMode === 'perQuestionWithPrevious';
      const calculatedTimeLimit = isPerQMode
        ? Math.ceil(((questions.length || 1) * (Number(timePerQuestion) || 60)) / 60)
        : Number(timeLimit) || 0;

      const payload = {
        title: title.trim(),
        subject: subject.trim(),
        description: description ? description.trim() : '',
        timeLimit: calculatedTimeLimit,
        timerMode,
        timePerQuestion: Number(timePerQuestion) || 60,
        classGroup,
        isPublished: Boolean(publishNow),
        questions: questions.map((q) => ({
          ...q,
          marks: Number(q.marks) || 1,
          negativeMarks:
            q.negativeMarks !== undefined && q.negativeMarks !== null && q.negativeMarks !== ''
              ? Number(q.negativeMarks)
              : null,
        })),
      };

      if (isEditMode) {
        await api.put(`/quiz/${id}`, payload);
      } else {
        await api.post('/quiz/create', payload);
      }

      navigate('/teacher/dashboard');
    } catch (err) {
      console.error('Quiz save error:', err);
      triggerError(err.response?.data?.message || err.message || 'Failed to save quiz.');
    } finally {
      setLoading(false);
    }
  };

  const currentPath = location.pathname;

  if (fetching) {
    return (
      <div className="min-h-screen bg-[#FDF6F3] p-8 max-w-4xl mx-auto space-y-6">
        <SkeletonCard />
        <div className="bg-white p-6 rounded-2xl border border-[#F2E6DF] space-y-4">
          <Skeleton className="w-1/3 h-5" />
          <Skeleton className="w-full h-12" />
          <Skeleton className="w-full h-12" />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FDF6F3] flex font-sans text-[#33291F]">
      
      {/* LEFT SIDEBAR NAVIGATION */}
      <aside className="hidden md:flex flex-col w-64 fixed left-0 top-0 bottom-0 bg-[#FAF5F2] border-r border-[#E8DCD5] z-40 p-5 justify-between">
        <div className="space-y-6">
          
          {/* Logo & Title */}
          <div className="space-y-4">
            <Link to="/teacher/dashboard" className="flex items-center gap-2.5">
              <img
                src="/karniacademy.png"
                alt="Karni Academy"
                className="w-10 h-10 object-cover rounded-xl border border-[#F2E6DF] shadow-xs"
              />
              <div>
                <span className="font-rounded font-extrabold text-lg leading-tight text-[#7A1F1F] tracking-tight block">
                  Karni Academy
                </span>
                <span className="text-[10px] font-bold text-[#7D7067] uppercase tracking-wider block">
                  Faculty Admin
                </span>
              </div>
            </Link>

            {/* Teacher Profile Card Row */}
            <div className="p-3 bg-white rounded-2xl border border-[#F2E6DF] shadow-xs flex items-center gap-3">
              {user?.profilePicUrl ? (
                <img
                  src={user.profilePicUrl}
                  alt="Profile Avatar"
                  className="w-10 h-10 rounded-full object-cover border-2 border-[#7A1F1F]/20 shrink-0"
                />
              ) : (
                <div className="w-10 h-10 rounded-full bg-[#7A1F1F] text-white flex items-center justify-center font-extrabold text-sm shrink-0">
                  {(user?.username || user?.name || 'T')[0].toUpperCase()}
                </div>
              )}
              <div className="overflow-hidden">
                <h4 className="font-extrabold text-xs text-[#33291F] truncate">
                  {user?.username || user?.name || 'Teacher Faculty'}
                </h4>
                <p className="text-[10px] font-semibold text-[#7D7067]">Role: Teacher</p>
              </div>
            </div>
          </div>

          {/* Vertical Navigation Links */}
          <nav className="space-y-1.5 pt-2">
            <Link
              to="/teacher/dashboard"
              className={`flex items-center gap-3 px-4 py-3 rounded-xl font-bold text-xs transition ${
                currentPath === '/teacher/dashboard'
                  ? 'bg-[#7A1F1F] text-white shadow-xs'
                  : 'text-[#7D7067] hover:text-[#33291F] hover:bg-white/60'
              }`}
            >
              <LayoutGrid className="w-4 h-4" />
              Teacher Portal
            </Link>

            <Link
              to="/teacher/students"
              className={`flex items-center gap-3 px-4 py-3 rounded-xl font-bold text-xs transition ${
                currentPath === '/teacher/students'
                  ? 'bg-[#7A1F1F] text-white shadow-xs'
                  : 'text-[#7D7067] hover:text-[#33291F] hover:bg-white/60'
              }`}
            >
              <Users className="w-4 h-4" />
              Students
            </Link>

            <Link
              to="/teacher/quiz/create"
              className={`flex items-center gap-3 px-4 py-3 rounded-xl font-bold text-xs transition ${
                currentPath.includes('/quiz')
                  ? 'bg-[#7A1F1F] text-white shadow-xs'
                  : 'text-[#7D7067] hover:text-[#33291F] hover:bg-white/60'
              }`}
            >
              <FileText className="w-4 h-4" />
              Quizzes
            </Link>

            <Link
              to="/teacher/videos"
              className={`flex items-center gap-3 px-4 py-3 rounded-xl font-bold text-xs transition ${
                currentPath === '/teacher/videos'
                  ? 'bg-[#7A1F1F] text-white shadow-xs'
                  : 'text-[#7D7067] hover:text-[#33291F] hover:bg-white/60'
              }`}
            >
              <Video className="w-4 h-4" />
              Videos
            </Link>

            <Link
              to="/teacher/scoreboard"
              className={`flex items-center gap-3 px-4 py-3 rounded-xl font-bold text-xs transition ${
                currentPath === '/teacher/scoreboard'
                  ? 'bg-[#7A1F1F] text-white shadow-xs'
                  : 'text-[#7D7067] hover:text-[#33291F] hover:bg-white/60'
              }`}
            >
              <Trophy className="w-4 h-4" />
              Leaderboard
            </Link>

            <Link
              to="/teacher/profile"
              className={`flex items-center gap-3 px-4 py-3 rounded-xl font-bold text-xs transition ${
                currentPath === '/teacher/profile'
                  ? 'bg-[#7A1F1F] text-white shadow-xs'
                  : 'text-[#7D7067] hover:text-[#33291F] hover:bg-white/60'
              }`}
            >
              <User className="w-4 h-4" />
              Profile Settings
            </Link>
          </nav>
        </div>

        {/* Sidebar Footer Logout */}
        <button
          onClick={() => {
            logout();
            navigate('/teacher/login');
          }}
          className="flex items-center gap-2 px-4 py-3 rounded-xl text-xs font-bold text-red-600 hover:bg-red-50 transition cursor-pointer"
        >
          <LogOut className="w-4 h-4" /> Log out
        </button>
      </aside>

      {/* MAIN CONTENT AREA */}
      <div className="flex-1 md:ml-64 flex flex-col min-w-0">
        
        {/* TOP BAR */}
        <header className="bg-[#FDF6F3] border-b border-[#F2E6DF] px-4 sm:px-8 py-4 flex items-center justify-between sticky top-0 z-30">
          <div className="flex items-center gap-2.5">
            <GraduationCap className="w-6 h-6 text-[#7A1F1F]" />
            <h1 className="font-rounded font-extrabold text-xl sm:text-2xl text-[#33291F]">
              {isEditMode ? 'Edit Quiz' : 'Create New Quiz'}
            </h1>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={() => navigate('/teacher/profile')}
              className="flex items-center gap-2 cursor-pointer group"
              title="Profile Settings"
            >
              <span className="hidden sm:block text-right text-xs font-extrabold text-[#33291F]">
                {user?.username || 'Teacher Faculty'}
              </span>
              {user?.profilePicUrl ? (
                <img
                  src={user.profilePicUrl}
                  alt="Profile"
                  className="w-9 h-9 rounded-full object-cover border-2 border-[#7A1F1F]/20 shadow-xs group-hover:scale-105 transition"
                />
              ) : (
                <div className="w-9 h-9 rounded-full bg-[#7A1F1F] text-white flex items-center justify-center font-extrabold text-xs shadow-xs group-hover:scale-105 transition">
                  {(user?.username || 'T')[0].toUpperCase()}
                </div>
              )}
            </button>
          </div>
        </header>

        {/* MAIN BODY CONTAINER */}
        <main className="p-3 sm:p-8 max-w-5xl w-full mx-auto space-y-6 pb-24 md:pb-12 min-w-0">
          
          {/* Back Button */}
          <div>
            <button
              onClick={() => navigate('/teacher/dashboard')}
              className="text-xs font-bold text-[#7A1F1F] hover:underline flex items-center gap-1.5 transition cursor-pointer mb-2"
            >
              <ArrowLeft className="w-4 h-4" /> Back to Dashboard
            </button>
          </div>

          {/* Status Messages */}
          {error && (
            <div className="flex items-center gap-2.5 p-4 bg-[#FDF2F2] border border-[#F8D7D7] text-[#9B3C3C] text-xs font-bold rounded-xl animate-fadeIn">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {importSuccessMsg && (
            <div className="flex items-center gap-2.5 p-4 bg-[#E8F5E9] border border-[#C8E6C9] text-[#2E7D32] text-xs font-bold rounded-xl animate-fadeIn">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{importSuccessMsg}</span>
            </div>
          )}

          {/* MAIN FORM CARD */}
          <div className="bg-white rounded-2xl sm:rounded-3xl p-4 sm:p-8 border border-[#F2E6DF] shadow-xs space-y-7 min-w-0 overflow-hidden">
            
            {/* Form Header */}
            <div className="flex items-start justify-between border-b border-[#F2E6DF] pb-5">
              <div>
                <h2 className="font-rounded text-2xl font-extrabold text-[#33291F]">
                  {isEditMode ? 'Edit Quiz Details' : 'Create New Quiz'}
                </h2>
                <p className="text-xs text-[#7D7067] font-medium mt-1">
                  Set up your quiz details, timer modes, or import questions via Excel below.
                </p>
              </div>

              <div className="w-10 h-10 rounded-2xl bg-[#FDF4F0] text-[#7A1F1F] flex items-center justify-center border border-[#F5E0D8] shrink-0">
                <FileEdit className="w-5 h-5" />
              </div>
            </div>

            {/* Excel Import Box */}
            <div className="bg-[#FFFBF8] p-5 rounded-2xl border border-[#F2E6DF] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <FileSpreadsheet className="w-8 h-8 text-[#2E7D32] shrink-0" />
                <div>
                  <h3 className="text-xs font-extrabold text-[#33291F]">Excel questions import</h3>
                  <p className="text-[11px] text-[#7D7067] font-medium">Download `.xlsx` template, fill MCQ rows, and upload.</p>
                </div>
              </div>

              <div className="flex items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={handleDownloadTemplate}
                  className="bg-white border border-[#E8DCD5] hover:bg-[#FDF4F0] text-[#33291F] px-4 py-2.5 rounded-xl text-xs font-extrabold flex items-center gap-1.5 transition cursor-pointer shadow-xs"
                >
                  <Download className="w-3.5 h-3.5 text-[#7A1F1F]" /> Template
                </button>

                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={handleFileUpload}
                  accept=".xlsx"
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="bg-[#7A1F1F] hover:bg-[#611616] text-white px-4 py-2.5 rounded-xl text-xs font-extrabold flex items-center gap-1.5 shadow-xs transition cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" /> Upload Excel
                </button>
              </div>
            </div>

            {/* Quiz Details Form Fields */}
            <div className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                
                {/* Quiz Title */}
                <div>
                  <label className="block text-xs font-extrabold text-[#7D7067] uppercase tracking-wider mb-1.5">
                    Quiz Title
                  </label>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Midterm Mathematics Exam"
                    required
                    className="w-full px-4 py-3 rounded-xl border border-[#E8DCD5] bg-[#FFFBF8] text-sm font-medium text-[#33291F] focus:outline-none focus:ring-2 focus:ring-[#7A1F1F] focus:border-transparent transition"
                  />
                </div>

                {/* Subject / Category */}
                <div>
                  <label className="block text-xs font-extrabold text-[#7D7067] uppercase tracking-wider mb-1.5">
                    Subject / Category
                  </label>
                  <input
                    type="text"
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder="e.g. Math, Physics, Gujarati"
                    required
                    className="w-full px-4 py-3 rounded-xl border border-[#E8DCD5] bg-[#FFFBF8] text-sm font-medium text-[#33291F] focus:outline-none focus:ring-2 focus:ring-[#7A1F1F] focus:border-transparent transition"
                  />
                </div>

              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                
                {/* Timer Mode */}
                <div>
                  <label className="block text-xs font-extrabold text-[#7D7067] uppercase tracking-wider mb-1.5">
                    Timer Mode
                  </label>
                  <select
                    value={timerMode}
                    onChange={(e) => setTimerMode(e.target.value)}
                    className="w-full px-4 py-3 rounded-xl border border-[#E8DCD5] bg-[#FFFBF8] text-sm font-medium text-[#33291F] focus:outline-none focus:ring-2 focus:ring-[#7A1F1F] focus:border-transparent transition"
                  >
                    <option value="whole">Whole-Quiz Timer</option>
                    <option value="perQuestion">Per-Question Timer</option>
                    <option value="perQuestionWithPrevious">Per-Question Timer (Enable Previous Question)</option>
                  </select>
                </div>

                {/* Duration / Per Question Timer */}
                {timerMode === 'whole' ? (
                  <div>
                    <label className="block text-xs font-extrabold text-[#7D7067] uppercase tracking-wider mb-1.5">
                      Quiz Duration (Minutes)
                    </label>
                    <input
                      type="number"
                      value={timeLimit}
                      onChange={(e) => setTimeLimit(e.target.value)}
                      min="1"
                      className="w-full px-4 py-3 rounded-xl border border-[#E8DCD5] bg-[#FFFBF8] text-sm font-medium text-[#33291F] focus:outline-none focus:ring-2 focus:ring-[#7A1F1F] focus:border-transparent transition"
                    />
                  </div>
                ) : (
                  <div>
                    <label className="block text-xs font-extrabold text-[#7D7067] uppercase tracking-wider mb-1.5">
                      Time Per Question (Seconds)
                    </label>
                    <input
                      type="number"
                      value={timePerQuestion}
                      onChange={(e) => setTimePerQuestion(e.target.value)}
                      min="5"
                      className="w-full px-4 py-3 rounded-xl border border-[#E8DCD5] bg-[#FFFBF8] text-sm font-medium text-[#33291F] focus:outline-none focus:ring-2 focus:ring-[#7A1F1F] focus:border-transparent transition"
                    />
                    {(() => {
                      const qCount = questions.length || 0;
                      const perQ = Math.max(0, Number(timePerQuestion) || 0);
                      const totalSecs = qCount * perQ;
                      const mins = Math.floor(totalSecs / 60);
                      const secs = totalSecs % 60;
                      const formattedTotal = mins > 0 ? (secs > 0 ? `${mins}m ${secs}s` : `${mins} min`) : `${secs}s`;
                      return (
                        <p className="text-[11px] font-bold text-[#7A1F1F] mt-1.5">
                          Overall Countable Time: {formattedTotal} ({qCount} Q × {perQ}s)
                          {timerMode === 'perQuestionWithPrevious' && ' • Students can move to Previous Question'}
                        </p>
                      );
                    })()}
                  </div>
                )}

              </div>

              {/* Publish Checkbox */}
              <div className="flex items-center gap-3 pt-1">
                <input
                  type="checkbox"
                  id="publishCheckbox"
                  checked={isPublished}
                  onChange={(e) => setIsPublished(e.target.checked)}
                  className="w-4 h-4 accent-[#7A1F1F] rounded cursor-pointer"
                />
                <label htmlFor="publishCheckbox" className="text-xs font-extrabold text-[#33291F] cursor-pointer">
                  Publish quiz immediately for students (`isPublished`)
                </label>
              </div>

              {/* Instructions / Description */}
              <div>
                <label className="block text-xs font-extrabold text-[#7D7067] uppercase tracking-wider mb-1.5">
                  Instructions (Optional)
                </label>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Provide any specific instructions for students..."
                  rows="3"
                  className="w-full px-4 py-3 rounded-xl border border-[#E8DCD5] bg-[#FFFBF8] text-sm font-medium text-[#33291F] focus:outline-none focus:ring-2 focus:ring-[#7A1F1F] focus:border-transparent transition"
                />
              </div>
            </div>

            {/* QUESTIONS BUILDER SECTION */}
            <div className="space-y-5 pt-4 border-t border-[#F2E6DF]">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="font-rounded text-lg font-extrabold text-[#33291F]">
                    Questions (fixed 4 MCQ options)
                  </h3>
                  <span className="bg-[#FDF4F0] text-[#7A1F1F] px-3.5 py-1 rounded-full text-xs font-extrabold border border-[#F5E0D8] inline-block mt-1">
                    {questions.length} questions | {questions.reduce((sum, q) => sum + (Number(q.marks) || 1), 0)} total marks
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <div className="flex items-center gap-2 bg-[#FFFBF8] px-3 py-1.5 rounded-xl border border-[#E8DCD5] shrink-0">
                    <span className="text-xs font-bold text-[#7D7067]">Set All Marks:</span>
                    <input
                      type="number"
                      min="1"
                      placeholder="1"
                      className="w-14 px-2 py-1 rounded-lg border border-[#E8DCD5] bg-white text-xs font-extrabold text-[#7A1F1F] text-center focus:outline-none"
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        if (val > 0) {
                          setQuestions(questions.map((q) => ({ ...q, marks: val })));
                        }
                      }}
                    />
                  </div>

                  <div className="flex items-center gap-2 bg-[#FFFBF8] px-3 py-1.5 rounded-xl border border-[#E8DCD5] shrink-0" title="Set negative marks for all questions (optional)">
                    <span className="text-xs font-bold text-[#7D7067]">Set All Neg:</span>
                    <input
                      type="number"
                      step="any"
                      min="0"
                      placeholder="auto"
                      className="w-16 px-2 py-1 rounded-lg border border-[#E8DCD5] bg-white text-xs font-extrabold text-[#9B3C3C] text-center focus:outline-none"
                      onChange={(e) => {
                        const val = e.target.value;
                        setQuestions(
                          questions.map((q) => ({
                            ...q,
                            negativeMarks: val === '' ? '' : Math.max(0, Number(val)),
                          }))
                        );
                      }}
                    />
                  </div>
                </div>
              </div>

              {/* Questions Cards List */}
              <div className="space-y-4 sm:space-y-5">
                {questions.map((q, qIndex) => (
                  <div
                    key={qIndex}
                    className="bg-[#FFFBF8] rounded-2xl p-4 sm:p-6 border border-[#F2E6DF] space-y-3.5 shadow-xs min-w-0"
                  >
                    {/* Question Card Header Row (Index + Delete) */}
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-[#7A1F1F] text-white font-extrabold text-xs flex items-center justify-center shrink-0 shadow-xs">
                          {qIndex + 1}
                        </div>
                        <span className="text-xs font-extrabold text-[#7D7067] uppercase tracking-wider">
                          Question {qIndex + 1}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleRemoveQuestion(qIndex)}
                        className="p-1.5 rounded-lg text-[#7D7067] hover:text-red-600 hover:bg-red-50 transition cursor-pointer shrink-0"
                        title="Remove question"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="space-y-3 min-w-0">
                      <div className="flex flex-col lg:flex-row items-stretch lg:items-center gap-3 min-w-0">
                        <input
                          type="text"
                          value={q.questionText}
                          onChange={(e) => handleQuestionChange(qIndex, 'questionText', e.target.value)}
                          placeholder="Type question text here..."
                          className="flex-1 min-w-0 w-full px-3.5 sm:px-4 py-2.5 sm:py-3 rounded-xl border border-[#E8DCD5] bg-white text-sm font-medium text-[#33291F] focus:outline-none focus:ring-2 focus:ring-[#7A1F1F] focus:border-transparent transition"
                        />
                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <div className="flex items-center gap-2 bg-white px-3 py-2 rounded-xl border border-[#E8DCD5]">
                            <label className="text-xs font-extrabold text-[#7D7067] whitespace-nowrap">
                              Marks:
                            </label>
                            <input
                              type="number"
                              min="1"
                              value={q.marks || 1}
                              onChange={(e) => handleQuestionChange(qIndex, 'marks', Math.max(1, Number(e.target.value) || 1))}
                              className="w-12 sm:w-14 px-2 py-1 rounded-lg border border-[#E8DCD5] bg-[#FFFBF8] text-xs font-extrabold text-[#7A1F1F] text-center focus:outline-none"
                            />
                          </div>

                          <div
                            className="flex items-center gap-2 bg-white px-3 py-2 rounded-xl border border-[#E8DCD5]"
                            title="Negative marks on wrong answer. Optional: if left blank, per-question marks will cut."
                          >
                            <label className="text-xs font-extrabold text-[#7D7067] whitespace-nowrap">
                              Neg Marks:
                            </label>
                            <input
                              type="number"
                              step="any"
                              min="0"
                              placeholder={`${q.marks || 1} (auto)`}
                              value={q.negativeMarks !== undefined && q.negativeMarks !== null ? q.negativeMarks : ''}
                              onChange={(e) => {
                                const val = e.target.value;
                                handleQuestionChange(qIndex, 'negativeMarks', val === '' ? '' : Math.max(0, Number(val)));
                              }}
                              className="w-20 px-2 py-1 rounded-lg border border-[#E8DCD5] bg-[#FFFBF8] text-xs font-extrabold text-[#9B3C3C] text-center focus:outline-none"
                            />
                          </div>
                        </div>
                      </div>

                      {/* Options List */}
                      <div className="space-y-2.5 pt-1 min-w-0">
                        {q.options.map((opt, oIndex) => {
                          const isCorrect = q.correctAnswer === opt;
                          const letter = String.fromCharCode(65 + oIndex);

                          return (
                            <div key={oIndex} className="flex items-center gap-2 sm:gap-3 min-w-0">
                              <input
                                type="radio"
                                name={`correct_${qIndex}`}
                                checked={isCorrect}
                                onChange={() => handleQuestionChange(qIndex, 'correctAnswer', opt)}
                                className="w-4 h-4 accent-[#7A1F1F] cursor-pointer shrink-0"
                              />
                              <span className="text-xs font-extrabold text-[#7D7067] w-4 shrink-0">
                                {letter}.
                              </span>
                              <input
                                type="text"
                                value={opt}
                                onChange={(e) => handleOptionChange(qIndex, oIndex, e.target.value)}
                                placeholder={`Option ${letter}`}
                                className="flex-1 min-w-0 w-full sm:max-w-md px-3 sm:px-3.5 py-2 rounded-xl border border-[#E8DCD5] bg-white text-xs font-medium text-[#33291F] focus:outline-none focus:ring-2 focus:ring-[#7A1F1F] transition"
                              />
                              {isCorrect && (
                                <CheckCircle2 className="w-5 h-5 text-[#2E7D32] shrink-0" />
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Add Question Button */}
              <div className="pt-2">
                <button
                  type="button"
                  onClick={handleAddQuestion}
                  className="w-full py-3.5 px-6 rounded-2xl border-2 border-dashed border-[#7A1F1F]/30 hover:border-[#7A1F1F] text-[#7A1F1F] bg-white font-extrabold text-xs flex items-center justify-center gap-2 transition cursor-pointer shadow-xs"
                >
                  <Plus className="w-4 h-4" /> Add Manual Question
                </button>
              </div>
            </div>

            {/* BOTTOM ERROR MESSAGE (Directly visible near publish button) */}
            {error && (
              <div
                id="bottom-error-banner"
                className="flex items-center gap-2.5 p-4 bg-[#FDF2F2] border border-[#F8D7D7] text-[#9B3C3C] text-xs font-bold rounded-xl animate-fadeIn shadow-xs"
              >
                <AlertCircle className="w-4 h-4 shrink-0 text-[#9B3C3C]" />
                <span>{error}</span>
              </div>
            )}

            {/* BOTTOM ACTION BAR */}
            <div className="pt-6 border-t border-[#F2E6DF] flex flex-col sm:flex-row items-center justify-between gap-4">
              <button
                type="button"
                onClick={() => handleSubmit(false)}
                className="bg-white border border-[#E8DCD5] text-[#7D7067] hover:text-[#33291F] px-6 py-3.5 rounded-xl font-extrabold text-xs transition cursor-pointer w-full sm:w-auto"
              >
                Save as Draft
              </button>

              <button
                type="button"
                onClick={() => handleSubmit(true)}
                disabled={loading}
                className="bg-[#7A1F1F] hover:bg-[#611616] text-white px-8 py-3.5 rounded-xl font-extrabold text-xs shadow-md transition cursor-pointer w-full sm:w-auto disabled:opacity-50"
              >
                {loading ? 'Saving...' : isPublished ? 'Save Quiz' : 'Publish Quiz'}
              </button>
            </div>

          </div>

        </main>
      </div>
    </div>
  );
};

export default QuizEditor;
