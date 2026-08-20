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
  const [subject, setSubject] = useState('Math');
  const [description, setDescription] = useState('');
  const [timeLimit, setTimeLimit] = useState(15);
  const [isPublished, setIsPublished] = useState(false);
  const [questions, setQuestions] = useState([
    {
      questionText: 'What year did the French Revolution begin?',
      type: 'mcq',
      options: ['1789', '1776', '1812'],
      correctAnswer: '1789',
      marks: 1,
    },
    {
      questionText: '',
      type: 'mcq',
      options: ['Option 1', 'Option 2'],
      correctAnswer: 'Option 1',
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
        options: ['Option 1', 'Option 2'],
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

  const handleAddOption = (qIndex) => {
    const updated = [...questions];
    const newOpt = `Option ${updated[qIndex].options.length + 1}`;
    updated[qIndex].options.push(newOpt);
    setQuestions(updated);
  };

  const handleSubmit = async (publishNow = false) => {
    setError('');

    if (!title.trim() || !subject.trim()) {
      setError('Please provide Quiz Title and Subject.');
      return;
    }

    try {
      setLoading(true);
      const payload = {
        title,
        subject,
        description,
        timeLimit: Number(timeLimit),
        isPublished: publishNow || isPublished,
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
        
        {/* Back Link */}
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

        {/* Main Quiz Form Card matching Mockup #2 */}
        <div className="bg-white rounded-3xl p-6 sm:p-10 border border-[#F5EBE1] shadow-sm space-y-8">
          
          {/* Header Title + Icon */}
          <div className="flex items-start justify-between border-b border-[#F5EBE1] pb-6">
            <div>
              <h1 className="font-rounded text-2xl font-bold text-[#33291F]">
                {isEditMode ? 'Edit Quiz' : 'Create New Quiz'}
              </h1>
              <p className="text-xs text-[#8C7E72] mt-1">
                Set up your quiz details and add questions below.
              </p>
            </div>

            <div className="w-12 h-12 rounded-2xl bg-[#FFEFE4] flex items-center justify-center text-[#D9762F]">
              <FileEdit className="w-6 h-6" />
            </div>
          </div>

          {/* General Inputs Grid */}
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
                <select
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="warm-input appearance-none bg-no-repeat bg-[right_1rem_center]"
                >
                  <option value="Math">Math</option>
                  <option value="Physics">Physics</option>
                  <option value="Biology">Biology</option>
                  <option value="Chemistry">Chemistry</option>
                  <option value="History">History</option>
                  <option value="General Science">General Science</option>
                </select>
              </div>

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

          {/* Questions Section */}
          <div className="space-y-6 pt-4 border-t border-[#F5EBE1]">
            <div className="flex items-center justify-between">
              <h2 className="font-rounded text-xl font-bold text-[#33291F]">
                Questions
              </h2>
              <span className="px-3 py-1 rounded-full text-xs font-semibold bg-[#FFEFE4] text-[#D9762F]">
                {questions.length} Questions Added
              </span>
            </div>

            {/* Questions List */}
            <div className="space-y-6">
              {questions.map((q, qIndex) => (
                <div
                  key={qIndex}
                  className="bg-[#FFFBF7] rounded-3xl p-6 border border-[#F5EBE1] relative space-y-4"
                >
                  <div className="flex items-start gap-3">
                    {/* Number Badge */}
                    <div className="w-8 h-8 rounded-full bg-[#FFEFE4] text-[#D9762F] font-bold text-sm flex items-center justify-center shrink-0 mt-1">
                      {qIndex + 1}
                    </div>

                    <div className="flex-1 space-y-3">
                      <input
                        type="text"
                        value={q.questionText}
                        onChange={(e) => handleQuestionChange(qIndex, 'questionText', e.target.value)}
                        placeholder={qIndex === 0 ? "What year did the French Revolution begin?" : "Type your next question here..."}
                        className="warm-input bg-white text-sm py-3 font-medium"
                      />

                      {/* MCQ Radio Options List */}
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
                            <input
                              type="text"
                              value={opt}
                              onChange={(e) => handleOptionChange(qIndex, oIndex, e.target.value)}
                              placeholder={`Option ${oIndex + 1}`}
                              className="warm-input bg-white text-xs py-2 max-w-sm"
                            />
                            {q.correctAnswer === opt && (
                              <CheckCircle2 className="w-4 h-4 text-[#D9762F]" />
                            )}
                          </div>
                        ))}

                        <button
                          type="button"
                          onClick={() => handleAddOption(qIndex)}
                          className="text-xs font-semibold text-[#D9762F] hover:underline pt-1 block"
                        >
                          + Add Option
                        </button>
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

            {/* Add Another Question Button */}
            <div className="flex justify-center pt-2">
              <button
                type="button"
                onClick={handleAddQuestion}
                className="py-3 px-6 rounded-2xl border border-[#E5DCD3] bg-white text-[#33291F] font-semibold text-xs hover:bg-[#FFEFE4]/50 flex items-center gap-2 shadow-xs transition"
              >
                <Plus className="w-4 h-4 text-[#D9762F]" /> Add Another Question
              </button>
            </div>

          </div>

          {/* Bottom Actions */}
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
              {loading ? 'Publishing...' : 'Publish Quiz'}
            </button>
          </div>

        </div>

      </main>

      {/* Footer matching Mockup #2 */}
      <footer className="bg-[#FFEFE4]/60 border-t border-[#F5EBE1] py-6 text-xs text-[#8C7E72]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <p>© 2024 Karni Academy. All rights reserved.</p>
          <div className="flex items-center gap-6">
            <span className="hover:text-[#33291F] cursor-pointer">Privacy Policy</span>
            <span className="hover:text-[#33291F] cursor-pointer">Terms of Service</span>
            <span className="hover:text-[#33291F] cursor-pointer">Support</span>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default QuizEditor;


