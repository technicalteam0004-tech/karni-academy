import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import api from '../../services/api';
import Navbar from '../../components/Navbar';
import {
  Plus,
  Trash2,
  Save,
  ArrowLeft,
  Clock,
  AlertCircle,
  FileQuestion,
} from 'lucide-react';

const QuizEditor = () => {
  const { id } = useParams();
  const isEditMode = Boolean(id);
  const navigate = useNavigate();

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

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="md:col-span-2">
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

                  <div>
                    <label className="block text-xs font-semibold text-[#7A7D73] uppercase tracking-wider mb-1">
                      Type
                    </label>
                    <select
                      value={q.type}
                      onChange={(e) => handleQuestionChange(qIndex, 'type', e.target.value)}
                      className="calm-input"
                    >
                      <option value="mcq">Multiple Choice (MCQ)</option>
                      <option value="trueFalse">True / False</option>
                      <option value="short">Short Answer</option>
                    </select>
                  </div>
                </div>

                {/* MCQ Options */}
                {q.type === 'mcq' && (
                  <div className="space-y-2.5 bg-[#E4E7DD]/50 p-4 rounded-2xl">
                    <span className="block text-[10px] font-bold text-[#7A7D73] uppercase tracking-wider">
                      Options (Select radio for correct key)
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
                )}

                {/* True / False */}
                {q.type === 'trueFalse' && (
                  <div className="space-y-2 bg-[#E4E7DD]/50 p-4 rounded-2xl">
                    <span className="block text-[10px] font-bold text-[#7A7D73] uppercase tracking-wider">
                      Correct Answer
                    </span>
                    <div className="flex gap-4">
                      {['True', 'False'].map((val) => (
                        <label key={val} className="flex items-center gap-2 cursor-pointer text-sm font-semibold text-[#2B2E27]">
                          <input
                            type="radio"
                            name={`tf_${qIndex}`}
                            value={val}
                            checked={q.correctAnswer === val}
                            onChange={(e) => handleQuestionChange(qIndex, 'correctAnswer', e.target.value)}
                            className="w-4 h-4 accent-[#6B8058]"
                          />
                          {val}
                        </label>
                      ))}
                    </div>
                  </div>
                )}

                {/* Short Answer */}
                {q.type === 'short' && (
                  <div className="bg-[#E4E7DD]/50 p-4 rounded-2xl">
                    <label className="block text-[10px] font-bold text-[#7A7D73] uppercase tracking-wider mb-1">
                      Correct Key Reference
                    </label>
                    <input
                      type="text"
                      value={q.correctAnswer}
                      onChange={(e) => handleQuestionChange(qIndex, 'correctAnswer', e.target.value)}
                      placeholder="e.g. Speed / Newton"
                      className="calm-input bg-white text-sm"
                    />
                  </div>
                )}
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
