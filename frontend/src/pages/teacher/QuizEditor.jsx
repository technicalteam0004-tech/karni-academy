import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import api from '../../services/api';
import Navbar from '../../components/Navbar';
import * as XLSX from 'xlsx';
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
} from 'lucide-react';

const QuizEditor = () => {
  const { id } = useParams();
  const isEditMode = Boolean(id);
  const navigate = useNavigate();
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
      
      // Enforce 4 options on existing questions
      const fixedQuestions = (q.questions || []).map((item) => {
        let opts = item.options || [];
        while (opts.length < 4) opts.push(`Option ${opts.length + 1}`);
        opts = opts.slice(0, 4);
        return {
          ...item,
          options: opts,
          correctAnswer: opts.includes(item.correctAnswer) ? item.correctAnswer : opts[0],
        };
      });
      setQuestions(fixedQuestions);
    } catch (err) {
      setError('Failed to fetch quiz details.');
    } finally {
      setFetching(false);
    }
  };

  const handleDownloadTemplate = () => {
    const templateData = [
      {
        Question: 'What is the capital of France?',
        'Option A': 'Paris',
        'Option B': 'London',
        'Option C': 'Berlin',
        'Option D': 'Madrid',
        'Correct Option (A/B/C/D)': 'A',
        Marks: 1,
      },
      {
        Question: 'What is 5 + 7?',
        'Option A': '10',
        'Option B': '12',
        'Option C': '14',
        'Option D': '15',
        'Correct Option (A/B/C/D)': 'B',
        Marks: 2,
      },
    ];

    const worksheet = XLSX.utils.json_to_sheet(templateData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Quiz Questions');
    XLSX.writeFile(workbook, 'Karni_Academy_Quiz_Template.xlsx');
  };

  const handleFileUpload = (e) => {
    setError('');
    setImportSuccessMsg('');
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const bstr = evt.target.result;
        const wb = XLSX.read(bstr, { type: 'binary' });
        const wsname = wb.SheetNames[0];
        const ws = wb.Sheets[wsname];
        const data = XLSX.utils.sheet_to_json(ws);

        if (!data || data.length === 0) {
          setError('The uploaded Excel file is empty.');
          return;
        }

        const parsedQuestions = [];
        const errors = [];

        data.forEach((row, idx) => {
          const rowNum = idx + 2;
          const qText = row['Question'] || row['questionText'] || row['question'];
          const optA = row['Option A'] || row['optionA'] || row['Option 1'];
          const optB = row['Option B'] || row['optionB'] || row['Option 2'];
          const optC = row['Option C'] || row['optionC'] || row['Option 3'];
          const optD = row['Option D'] || row['optionD'] || row['Option 4'];
          const correctKey = (row['Correct Option (A/B/C/D)'] || row['correctOption'] || row['Answer'] || '').toString().trim().toUpperCase();
          const marksVal = Number(row['Marks'] || row['marks'] || row['Marks Per Question'] || row['Score'] || 1) || 1;

          if (!qText) {
            errors.push(`Row ${rowNum}: Question text is missing.`);
            return;
          }
          if (!optA || !optB || !optC || !optD) {
            errors.push(`Row ${rowNum}: Exactly 4 options (A, B, C, D) are required.`);
            return;
          }

          const options = [optA.toString().trim(), optB.toString().trim(), optC.toString().trim(), optD.toString().trim()];
          let correctAnswer = options[0];

          if (['A', 'B', 'C', 'D'].includes(correctKey)) {
            const map = { A: 0, B: 1, C: 2, D: 3 };
            correctAnswer = options[map[correctKey]];
          } else if (options.includes(correctKey)) {
            correctAnswer = correctKey;
          } else {
            errors.push(`Row ${rowNum}: Correct option must be A, B, C, or D.`);
            return;
          }

          parsedQuestions.push({
            questionText: qText.toString().trim(),
            type: 'mcq',
            options,
            correctAnswer,
            marks: marksVal,
          });
        });

        if (errors.length > 0) {
          setError(errors.join(' | '));
          return;
        }

        setQuestions(parsedQuestions);
        setImportSuccessMsg(`Successfully imported ${parsedQuestions.length} questions!`);
      } catch (err) {
        setError('Failed to parse Excel file. Please ensure valid .xlsx format.');
      }
    };
    reader.readAsBinaryString(file);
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

  const handleSubmit = async (publishNow = isPublished) => {
    setError('');

    if (!title.trim() || !subject.trim()) {
      setError('Please provide Quiz Title and Subject.');
      return;
    }

    if (!questions || questions.length === 0) {
      setError('Please add at least one question to the quiz.');
      return;
    }

    for (let i = 0; i < questions.length; i++) {
      if (!questions[i].questionText || !questions[i].questionText.trim()) {
        setError(`Question ${i + 1} text cannot be empty.`);
        return;
      }
    }

    try {
      setLoading(true);
      const payload = {
        title: title.trim(),
        subject: subject.trim(),
        description: description ? description.trim() : '',
        timeLimit: Number(timeLimit) || 0,
        timerMode,
        timePerQuestion: Number(timePerQuestion) || 60,
        classGroup,
        isPublished: Boolean(publishNow),
        questions,
      };

      if (isEditMode) {
        await api.put(`/quiz/${id}`, payload);
      } else {
        await api.post('/quiz/create', payload);
      }

      navigate('/teacher/dashboard');
    } catch (err) {
      console.error('Quiz save error:', err);
      setError(err.response?.data?.message || err.message || 'Failed to save quiz.');
    } finally {
      setLoading(false);
    }
  };

  if (fetching) {
    return (
      <div className="min-h-screen bg-[#FFF8F3] flex flex-col">
        <Navbar />
        <div className="flex-1 flex items-center justify-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#D9762F]"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FFF8F3] flex flex-col font-sans">
      <Navbar />

      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-8 space-y-6 pb-24">
        
        <div>
          <button
            onClick={() => navigate('/teacher/dashboard')}
            className="flex items-center gap-1.5 text-xs font-semibold text-[#8C7E72] hover:text-[#33291F] transition"
          >
            <ArrowLeft className="w-4 h-4" /> Back to Dashboard
          </button>
        </div>

        {error && (
          <div className="flex items-center gap-2.5 p-3.5 bg-[#FDF2F2] border border-[#F8D7D7] text-[#9B3C3C] text-xs rounded-2xl">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {importSuccessMsg && (
          <div className="flex items-center gap-2.5 p-3.5 bg-[#E8F5E9] border border-[#C8E6C9] text-[#2E7D32] text-xs rounded-2xl">
            <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
            <span>{importSuccessMsg}</span>
          </div>
        )}

        <div className="bg-white rounded-3xl p-6 sm:p-10 border border-[#F5EBE1] shadow-sm space-y-8">
          
          <div className="flex items-start justify-between border-b border-[#F5EBE1] pb-6">
            <div>
              <h1 className="font-rounded text-2xl font-bold text-[#33291F]">
                {isEditMode ? 'Edit Quiz' : 'Create New Quiz'}
              </h1>
              <p className="text-xs text-[#8C7E72] mt-1">
                Set up your quiz details, timer modes, or import questions via Excel below.
              </p>
            </div>

            <div className="w-12 h-12 rounded-2xl bg-[#FFEFE4] flex items-center justify-center text-[#D9762F]">
              <FileEdit className="w-6 h-6" />
            </div>
          </div>

          <div className="bg-[#FFFBF7] p-5 rounded-2xl border border-[#F5EBE1] flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <FileSpreadsheet className="w-8 h-8 text-[#2E7D32]" />
              <div>
                <h3 className="text-xs font-bold text-[#33291F]">Excel Questions Import</h3>
                <p className="text-[11px] text-[#8C7E72]">Download `.xlsx` template, fill MCQ rows, and upload.</p>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={handleDownloadTemplate}
                className="px-3.5 py-2 rounded-xl border border-[#E5DCD3] bg-white text-[#33291F] font-semibold text-xs hover:bg-[#FFEFE4] flex items-center gap-1.5 transition shadow-xs"
              >
                <Download className="w-3.5 h-3.5 text-[#D9762F]" /> Template
              </button>

              <input
                type="file"
                ref={fileInputRef}
                onChange={handleFileUpload}
                accept=".xlsx, .xls"
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="px-3.5 py-2 rounded-xl bg-[#D9762F] text-white font-semibold text-xs hover:bg-[#C2621C] flex items-center gap-1.5 transition shadow-xs"
              >
                <Upload className="w-3.5 h-3.5" /> Upload Excel
              </button>
            </div>
          </div>

          <div className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-[#8C7E72] uppercase tracking-wider pl-1">
                  Quiz Title
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Midterm History Exam"
                  className="warm-input"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-[#8C7E72] uppercase tracking-wider pl-1">
                  Subject / Category
                </label>
                <input
                  type="text"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="e.g. Math, Science, Gujarati"
                  className="warm-input"
                  required
                />
              </div>

            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-[#8C7E72] uppercase tracking-wider pl-1">
                  Timer Mode
                </label>
                <select
                  value={timerMode}
                  onChange={(e) => setTimerMode(e.target.value)}
                  className="warm-input"
                >
                  <option value="whole">Whole-Quiz Timer</option>
                  <option value="perQuestion">Per-Question Timer</option>
                </select>
              </div>

              {timerMode === 'whole' ? (
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-[#8C7E72] uppercase tracking-wider pl-1">
                    Quiz Duration (Minutes)
                  </label>
                  <input
                    type="number"
                    value={timeLimit}
                    onChange={(e) => setTimeLimit(e.target.value)}
                    min="1"
                    className="warm-input"
                  />
                </div>
              ) : (
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-[#8C7E72] uppercase tracking-wider pl-1">
                    Time Per Question (Seconds)
                  </label>
                  <input
                    type="number"
                    value={timePerQuestion}
                    onChange={(e) => setTimePerQuestion(e.target.value)}
                    min="5"
                    className="warm-input"
                  />
                </div>
              )}
            </div>

            <div className="flex items-center gap-3 pt-2 pl-1">
              <input
                type="checkbox"
                id="publishCheckbox"
                checked={isPublished}
                onChange={(e) => setIsPublished(e.target.checked)}
                className="w-4 h-4 accent-[#D9762F] rounded cursor-pointer"
              />
              <label htmlFor="publishCheckbox" className="text-xs font-bold text-[#33291F] cursor-pointer">
                Publish Quiz immediately for Students (`isPublished`)
              </label>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[#8C7E72] uppercase tracking-wider pl-1">
                Instructions (Optional)
              </label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Provide any specific instructions for students..."
                rows="3"
                className="warm-input py-3"
              />
            </div>
          </div>

          <div className="space-y-6 pt-4 border-t border-[#F5EBE1]">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h2 className="font-rounded text-xl font-bold text-[#33291F]">
                Questions (Fixed 4 MCQ Options)
              </h2>
              <div className="flex items-center gap-3 flex-wrap">
                <div className="flex items-center gap-1.5 bg-white px-3 py-1.5 rounded-2xl border border-[#F5EBE1] shadow-xs">
                  <span className="text-xs font-semibold text-[#8C7E72]">Set All Marks:</span>
                  <input
                    type="number"
                    min="1"
                    placeholder="1"
                    className="warm-input text-xs py-1 px-2 w-14 bg-[#FFF8F3] font-bold text-[#D9762F] text-center"
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      if (val > 0) {
                        setQuestions(questions.map((q) => ({ ...q, marks: val })));
                      }
                    }}
                  />
                </div>
                <span className="px-3 py-1.5 rounded-2xl text-xs font-bold bg-[#FFEFE4] text-[#D9762F] border border-[#FAD7C0]">
                  {questions.length} Questions | {questions.reduce((sum, q) => sum + (Number(q.marks) || 1), 0)} Total Marks
                </span>
              </div>
            </div>

            <div className="space-y-6">
              {questions.map((q, qIndex) => (
                <div
                  key={qIndex}
                  className="bg-[#FFFBF7] rounded-3xl p-6 border border-[#F5EBE1] relative space-y-4"
                >
                  <div className="flex items-start gap-3">
                    <div className="w-8 h-8 rounded-full bg-[#FFEFE4] text-[#D9762F] font-bold text-sm flex items-center justify-center shrink-0 mt-1">
                      {qIndex + 1}
                    </div>

                    <div className="flex-1 space-y-3">
                      <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3">
                        <input
                          type="text"
                          value={q.questionText}
                          onChange={(e) => handleQuestionChange(qIndex, 'questionText', e.target.value)}
                          placeholder="Type question text here..."
                          className="warm-input bg-white text-sm py-3 font-medium flex-1"
                        />
                        <div className="flex items-center gap-2 shrink-0 bg-white px-3 py-2 rounded-2xl border border-[#F5EBE1]">
                          <label className="text-xs font-bold text-[#8C7E72] whitespace-nowrap">
                            Marks:
                          </label>
                          <input
                            type="number"
                            min="1"
                            value={q.marks || 1}
                            onChange={(e) => handleQuestionChange(qIndex, 'marks', Math.max(1, Number(e.target.value) || 1))}
                            className="warm-input bg-[#FFF8F3] text-xs py-1 px-2 w-16 font-bold text-[#D9762F] text-center"
                          />
                        </div>
                      </div>

                      <div className="space-y-2.5 pt-1 pl-1">
                        {q.options.map((opt, oIndex) => (
                          <div key={oIndex} className="flex items-center gap-3">
                            <input
                              type="radio"
                              name={`correct_${qIndex}`}
                              checked={q.correctAnswer === opt}
                              onChange={() => handleQuestionChange(qIndex, 'correctAnswer', opt)}
                              className="w-4 h-4 accent-[#D9762F] cursor-pointer"
                            />
                            <span className="text-xs font-bold text-[#8C7E72] w-4">
                              {String.fromCharCode(65 + oIndex)}.
                            </span>
                            <input
                              type="text"
                              value={opt}
                              onChange={(e) => handleOptionChange(qIndex, oIndex, e.target.value)}
                              placeholder={`Option ${String.fromCharCode(65 + oIndex)}`}
                              className="warm-input bg-white text-xs py-2 max-w-md"
                            />
                            {q.correctAnswer === opt && (
                              <CheckCircle2 className="w-4 h-4 text-[#D9762F]" />
                            )}
                          </div>
                        ))}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleRemoveQuestion(qIndex)}
                      className="p-1.5 text-[#8C7E72] hover:text-red-600 transition"
                      title="Remove question"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex justify-center pt-2">
              <button
                type="button"
                onClick={handleAddQuestion}
                className="py-3 px-6 rounded-2xl border border-[#E5DCD3] bg-white text-[#33291F] font-semibold text-xs hover:bg-[#FFEFE4]/50 flex items-center gap-2 shadow-xs transition"
              >
                <Plus className="w-4 h-4 text-[#D9762F]" /> Add Manual Question
              </button>
            </div>

          </div>

          <div className="pt-6 border-t border-[#F5EBE1] flex items-center justify-end gap-4">
            <button
              type="button"
              onClick={() => handleSubmit(false)}
              className="text-xs font-bold text-[#8C7E72] hover:text-[#33291F] px-4 py-3 transition"
            >
              Save as Draft
            </button>

            <button
              type="button"
              onClick={() => handleSubmit(true)}
              disabled={loading}
              className="btn-marigold py-3 px-8 text-xs font-semibold rounded-2xl w-auto"
            >
              {loading ? 'Saving...' : isPublished ? 'Save Quiz' : 'Publish Quiz'}
            </button>
          </div>

        </div>

      </main>
    </div>
  );
};

export default QuizEditor;
