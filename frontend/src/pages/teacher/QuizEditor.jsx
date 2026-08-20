import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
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
  FileQuestion,
  FileSpreadsheet,
  Upload,
  Download,
  CheckCircle,
  Sparkles,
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
  const [isPublished, setIsPublished] = useState(false);
  const [questions, setQuestions] = useState([
    {
      questionText: '',
      type: 'mcq',
      options: ['Option 1', 'Option 2', 'Option 3', 'Option 4'],
      correctAnswer: 'Option 1',
      marks: 1,
    },
  ]);

  const [loading, setLoading] = useState(false);
  const [fetching, setFetching] = useState(isEditMode);
  const [error, setError] = useState('');
  const [importSuccessMsg, setImportSuccessMsg] = useState('');
  const [importMode, setImportMode] = useState('append'); // 'append' or 'replace'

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
      setSubject(q.subject);
      setDescription(q.description || '');
      setTimeLimit(q.timeLimit || 0);
      setIsPublished(q.isPublished || false);
      setQuestions(q.questions || []);
    } catch (err) {
      setError('Failed to fetch quiz details.');
    } finally {
      setFetching(false);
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

    if (field === 'type') {
      if (value === 'trueFalse') {
        updated[index].options = ['True', 'False'];
        updated[index].correctAnswer = 'True';
      } else if (value === 'mcq') {
        updated[index].options = ['Option 1', 'Option 2', 'Option 3', 'Option 4'];
        updated[index].correctAnswer = 'Option 1';
      } else if (value === 'short') {
        updated[index].options = [];
        updated[index].correctAnswer = '';
      }
    }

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

  const handleAddOption = (qIndex) => {
    const updated = [...questions];
    const newOpt = `Option ${updated[qIndex].options.length + 1}`;
    updated[qIndex].options.push(newOpt);
    setQuestions(updated);
  };

  const handleRemoveOption = (qIndex, oIndex) => {
    const updated = [...questions];
    if (updated[qIndex].options.length <= 2) {
      alert('MCQ must have at least 2 options.');
      return;
    }
    const removedVal = updated[qIndex].options[oIndex];
    updated[qIndex].options = updated[qIndex].options.filter((_, i) => i !== oIndex);
    if (updated[qIndex].correctAnswer === removedVal) {
      updated[qIndex].correctAnswer = updated[qIndex].options[0] || '';
    }
    setQuestions(updated);
  };

  // Download Sample Excel Template
  const handleDownloadTemplate = () => {
    const sampleData = [
      {
        'Question Text': 'What is the speed of light in vacuum?',
        'Option 1': '3 x 10^8 m/s',
        'Option 2': '150,000 km/s',
        'Option 3': '300 m/s',
        'Option 4': '3 x 10^5 m/s',
        'Correct Answer': '3 x 10^8 m/s',
        'Marks': 1,
      },
      {
        'Question Text': 'Which organ pumps blood in the human body?',
        'Option 1': 'Lungs',
        'Option 2': 'Heart',
        'Option 3': 'Liver',
        'Option 4': 'Kidney',
        'Correct Answer': 'Heart',
        'Marks': 1,
      },
      {
        'Question Text': 'What is the SI unit of force?',
        'Option 1': 'Joule',
        'Option 2': 'Watt',
        'Option 3': 'Newton',
        'Option 4': 'Pascal',
        'Correct Answer': 'Newton',
        'Marks': 2,
      },
    ];

    const worksheet = XLSX.utils.json_to_sheet(sampleData);

    // Auto-width for columns
    const colWidths = [
      { wch: 45 },
      { wch: 20 },
      { wch: 20 },
      { wch: 20 },
      { wch: 20 },
      { wch: 25 },
      { wch: 8 },
    ];
    worksheet['!cols'] = colWidths;

    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Questions');

    XLSX.writeFile(workbook, 'Karni_Academy_Quiz_MCQ_Template.xlsx');
  };

  // Upload and Parse Excel / CSV File
  const handleFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setError('');
    setImportSuccessMsg('');

    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const data = new Uint8Array(evt.target.result);
        const workbook = XLSX.read(data, { type: 'array' });
        const firstSheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[firstSheetName];
        const jsonRows = XLSX.utils.sheet_to_json(worksheet, { defval: '' });

        if (!jsonRows || jsonRows.length === 0) {
          setError('The uploaded Excel file appears to be empty.');
          return;
        }

        const parsedQuestions = [];

        jsonRows.forEach((row) => {
          // Helper to find case-insensitive key
          const getVal = (...keys) => {
            for (const key of keys) {
              const matchedKey = Object.keys(row).find(
                (k) => k.trim().toLowerCase() === key.trim().toLowerCase()
              );
              if (matchedKey && row[matchedKey] !== undefined && row[matchedKey] !== '') {
                return String(row[matchedKey]).trim();
              }
            }
            return '';
          };

          const qText = getVal('Question Text', 'QuestionText', 'Question', 'question');
          if (!qText) return; // skip rows without question text

          const opt1 = getVal('Option 1', 'Option1', 'Option A', 'A');
          const opt2 = getVal('Option 2', 'Option2', 'Option B', 'B');
          const opt3 = getVal('Option 3', 'Option3', 'Option C', 'C');
          const opt4 = getVal('Option 4', 'Option4', 'Option D', 'D');

          const extractedOpts = [opt1, opt2, opt3, opt4].filter(Boolean);
          const options = extractedOpts.length >= 2 ? extractedOpts : ['Option 1', 'Option 2', 'Option 3', 'Option 4'];

          let correctAnswer = getVal('Correct Answer', 'CorrectAnswer', 'Answer', 'Correct Option', 'Key');
          const marksVal = getVal('Marks', 'Mark', 'Points', 'Score');
          const marks = marksVal && !isNaN(marksVal) ? Math.max(1, Number(marksVal)) : 1;

          // Map letter/index answer (e.g., "A", "B", "C", "D" or "1", "2", "3", "4") to exact option text
          const cleanAns = correctAnswer.trim();
          if (/^[A-Da-d]$/.test(cleanAns)) {
            const letterIndex = cleanAns.toUpperCase().charCodeAt(0) - 65;
            if (options[letterIndex]) {
              correctAnswer = options[letterIndex];
            }
          } else if (/^[1-9]$/.test(cleanAns)) {
            const numIndex = parseInt(cleanAns, 10) - 1;
            if (options[numIndex]) {
              correctAnswer = options[numIndex];
            }
          } else {
            const match = options.find((o) => o.toLowerCase() === cleanAns.toLowerCase());
            if (match) {
              correctAnswer = match;
            } else if (!options.includes(correctAnswer)) {
              correctAnswer = options[0] || 'Option 1';
            }
          }

          parsedQuestions.push({
            questionText: qText,
            type: 'mcq',
            options,
            correctAnswer,
            marks,
          });
        });

        if (parsedQuestions.length === 0) {
          setError('Could not extract any valid questions from the spreadsheet. Please check the sample template format.');
          return;
        }

        if (importMode === 'replace') {
          setQuestions(parsedQuestions);
        } else {
          if (
            questions.length === 1 &&
            !questions[0].questionText.trim()
          ) {
            setQuestions(parsedQuestions);
          } else {
            setQuestions([...questions, ...parsedQuestions]);
          }
        }

        setImportSuccessMsg(`Successfully imported ${parsedQuestions.length} MCQ question(s) from Excel!`);
        if (fileInputRef.current) fileInputRef.current.value = '';
      } catch (err) {
        console.error(err);
        setError('Failed to process Excel file. Please ensure it is a valid .xlsx, .xls or .csv file.');
      }
    };

    reader.readAsArrayBuffer(file);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!title.trim() || !subject.trim()) {
      setError('Please provide Quiz Title and Subject.');
      return;
    }

    for (let i = 0; i < questions.length; i++) {
      if (!questions[i].questionText.trim()) {
        setError(`Question #${i + 1} text cannot be empty.`);
        return;
      }
    }

    try {
      setLoading(true);
      const payload = {
        title,
        subject,
        description,
        timeLimit: Number(timeLimit),
        isPublished,
        questions,
      };

      if (isEditMode) {
        await api.put(`/quiz/${id}`, payload);
      } else {
        await api.post('/quiz/create', payload);
      }

      navigate('/teacher/dashboard');
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save quiz.');
    } finally {
      setLoading(false);
    }
  };

  if (fetching) {
    return (
      <div className="min-h-screen bg-[#F4F2EC] flex flex-col">
        <Navbar />
        <div className="flex-1 flex items-center justify-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#6B8058]"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F4F2EC] flex flex-col">
      <Navbar />

      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-8 space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <button
            onClick={() => navigate('/teacher/dashboard')}
            className="flex items-center gap-1.5 text-xs font-semibold text-[#7A7D73] hover:text-[#2B2E27] transition"
          >
            <ArrowLeft className="w-4 h-4" /> Back to Dashboard
          </button>
          <h1 className="text-2xl font-medium text-[#2B2E27]">
            {isEditMode ? 'Edit Quiz' : 'Create New Quiz'}
          </h1>
        </div>

        {error && (
          <div className="flex items-center gap-2.5 p-3.5 bg-[#FDF2F2] border border-[#F8D7D7] text-[#9B3C3C] text-xs rounded-2xl">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {importSuccessMsg && (
          <div className="flex items-center gap-2.5 p-3.5 bg-[#EBF4EC] border border-[#C6E2C9] text-[#36683B] text-xs rounded-2xl">
            <CheckCircle className="w-4 h-4 flex-shrink-0" />
            <span>{importSuccessMsg}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* General Details Card */}
          <div className="calm-card p-6 space-y-4">
            <h2 className="text-lg font-medium text-[#2B2E27] flex items-center gap-2 border-b border-[#EAE7DF] pb-3">
              <FileQuestion className="w-5 h-5 text-[#6B8058]" />
              General Details
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#7A7D73] uppercase tracking-wider mb-1">
                  Quiz Title *
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Physics Chapter 3: Kinematics"
                  className="calm-input"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#7A7D73] uppercase tracking-wider mb-1">
                  Subject / Topic *
                </label>
                <input
                  type="text"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="e.g. Physics"
                  className="calm-input"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#7A7D73] uppercase tracking-wider mb-1">
                Description (Optional)
              </label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Instructions or topic summary for students..."
                rows="2"
                className="calm-input"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
              <div>
                <label className="block text-xs font-semibold text-[#7A7D73] uppercase tracking-wider mb-1 flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 text-[#6B8058]" /> Time Limit (Minutes)
                </label>
                <input
                  type="number"
                  min="0"
                  value={timeLimit}
                  onChange={(e) => setTimeLimit(e.target.value)}
                  placeholder="0 for unlimited time"
                  className="calm-input"
                />
                <span className="text-[10px] text-[#7A7D73] mt-1 block">Set 0 for unlimited time.</span>
              </div>

              <div className="flex flex-col justify-center">
                <label className="block text-xs font-semibold text-[#7A7D73] uppercase tracking-wider mb-2">
                  Publishing Status
                </label>
                <label className="flex items-center gap-2.5 cursor-pointer text-sm text-[#2B2E27] font-medium">
                  <input
                    type="checkbox"
                    checked={isPublished}
                    onChange={(e) => setIsPublished(e.target.checked)}
                    className="w-4 h-4 accent-[#6B8058] rounded cursor-pointer"
                  />
                  Publish immediately (Visible to students)
                </label>
              </div>
            </div>
          </div>

          {/* Excel / Bulk Upload Card */}
          <div className="calm-card p-6 space-y-4 border-2 border-dashed border-[#C3C8B7]/70 bg-[#F8F7F2]">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#EAE7DF] pb-3">
              <div>
                <h2 className="text-lg font-medium text-[#2B2E27] flex items-center gap-2">
                  <FileSpreadsheet className="w-5 h-5 text-[#6B8058]" />
                  Import Questions from Excel / CSV
                </h2>
                <p className="text-xs text-[#7A7D73] mt-0.5">
                  Upload multiple questions at once using an Excel spreadsheet (.xlsx, .xls, .csv).
                </p>
              </div>
              <button
                type="button"
                onClick={handleDownloadTemplate}
                className="flex items-center justify-center gap-1.5 text-xs font-semibold text-[#6B8058] bg-white border border-[#D5DACB] hover:bg-[#F2F4EC] px-3.5 py-2 rounded-xl transition shadow-xs self-start sm:self-auto"
              >
                <Download className="w-4 h-4" /> Download Sample Excel Template
              </button>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 pt-1">
              <div className="flex items-center gap-4 text-xs font-medium text-[#565951]">
                <span className="text-[#7A7D73]">Import Mode:</span>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="radio"
                    name="importMode"
                    value="append"
                    checked={importMode === 'append'}
                    onChange={() => setImportMode('append')}
                    className="w-3.5 h-3.5 accent-[#6B8058]"
                  />
                  Append to list
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="radio"
                    name="importMode"
                    value="replace"
                    checked={importMode === 'replace'}
                    onChange={() => setImportMode('replace')}
                    className="w-3.5 h-3.5 accent-[#6B8058]"
                  />
                  Replace list
                </label>
              </div>

              <div>
                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={handleFileUpload}
                  accept=".xlsx, .xls, .csv"
                  className="hidden"
                  id="excel-file-input"
                />
                <label
                  htmlFor="excel-file-input"
                  className="btn-sage cursor-pointer inline-flex items-center justify-center gap-2 py-2 px-5 text-xs font-semibold"
                >
                  <Upload className="w-4 h-4" /> Upload Excel File
                </label>
              </div>
            </div>
          </div>

          {/* Question List */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-medium text-[#2B2E27]">
                Questions ({questions.length})
              </h2>
              <button
                type="button"
                onClick={handleAddQuestion}
                className="btn-sage-secondary py-1.5 px-3 text-xs"
              >
                <Plus className="w-4 h-4 text-[#6B8058]" /> Add Question
              </button>
            </div>

            {questions.map((q, qIndex) => (
              <div key={qIndex} className="calm-card p-6 space-y-4 relative">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-xs text-[#6B8058] uppercase tracking-wider">
                    Question #{qIndex + 1}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleRemoveQuestion(qIndex)}
                    className="text-[#7A7D73] hover:text-[#9B3C3C] p-1 rounded transition"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#7A7D73] uppercase tracking-wider mb-1">
                    Question Text *
                  </label>
                  <input
                    type="text"
                    value={q.questionText}
                    onChange={(e) => handleQuestionChange(qIndex, 'questionText', e.target.value)}
                    placeholder="Enter question prompt..."
                    className="calm-input"
                    required
                  />
                </div>

                {/* MCQ Options */}
                <div className="space-y-2.5 bg-[#E4E7DD]/50 p-4 rounded-2xl">
                  <span className="block text-[10px] font-bold text-[#7A7D73] uppercase tracking-wider">
                    Options (Select radio for correct answer)
                  </span>
                  <div className="space-y-2">
                    {q.options.map((opt, oIndex) => (
                      <div key={oIndex} className="flex items-center gap-2">
                        <input
                          type="radio"
                          name={`correct_${qIndex}`}
                          checked={q.correctAnswer === opt}
                          onChange={() => handleQuestionChange(qIndex, 'correctAnswer', opt)}
                          className="w-4 h-4 accent-[#6B8058] cursor-pointer"
                        />
                        <input
                          type="text"
                          value={opt}
                          onChange={(e) => handleOptionChange(qIndex, oIndex, e.target.value)}
                          className="calm-input text-sm bg-white"
                          required
                        />
                        <button
                          type="button"
                          onClick={() => handleRemoveOption(qIndex, oIndex)}
                          className="text-[#7A7D73] hover:text-[#9B3C3C] p-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => handleAddOption(qIndex)}
                    className="text-xs font-semibold text-[#6B8058] hover:underline pt-1"
                  >
                    + Add Option
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Action Buttons */}
          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => navigate('/teacher/dashboard')}
              className="btn-sage-secondary"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="btn-sage px-8"
            >
              {loading ? 'Saving...' : isEditMode ? 'Update Quiz' : 'Save Quiz'}
            </button>
          </div>
        </form>
      </main>
    </div>
  );
};

export default QuizEditor;

