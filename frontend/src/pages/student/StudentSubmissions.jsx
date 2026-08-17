import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../services/api';
import Navbar from '../../components/Navbar';
import {
  Award,
  Clock,
  CheckCircle,
  XCircle,
  ChevronDown,
  ChevronUp,
  ArrowLeft,
  BookOpen,
} from 'lucide-react';

const StudentSubmissions = () => {
  const navigate = useNavigate();
  const [submissions, setSubmissions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState(null);

  useEffect(() => {
    fetchSubmissions();
  }, []);

  const fetchSubmissions = async () => {
    try {
      setLoading(true);
      const res = await api.get('/student/submissions');
      setSubmissions(res.data);
    } catch (err) {
      console.error('Failed to fetch student submissions:', err);
    } finally {
      setLoading(false);
    }
  };

  const toggleExpand = (id) => {
    setExpandedId(expandedId === id ? null : id);
  };

  const formatTime = (seconds) => {
    if (!seconds) return 'N/A';
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}m ${secs}s`;
  };

  return (
    <div className="min-h-screen bg-[#F4F2EC] flex flex-col">
      <Navbar />

      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-8 space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <button
              onClick={() => navigate('/student/dashboard')}
              className="flex items-center gap-1.5 text-xs font-semibold text-[#7A7D73] hover:text-[#2B2E27] transition"
            >
              <ArrowLeft className="w-4 h-4" /> Back to Dashboard
            </button>
            <h1 className="text-2xl font-medium text-[#2B2E27] flex items-center gap-2 mt-1">
              <Award className="w-6 h-6 text-[#6B8058]" /> My Submissions
            </h1>
          </div>
        </div>

        {loading ? (
          <div className="text-center py-12 text-[#7A7D73]">Loading submission records...</div>
        ) : submissions.length === 0 ? (
          <div className="calm-card p-12 text-center space-y-3">
            <BookOpen className="w-10 h-10 text-[#7A7D73] mx-auto" />
            <p className="text-[#7A7D73] text-sm">You haven't attempted any quizzes yet.</p>
            <button
              onClick={() => navigate('/student/dashboard')}
              className="btn-sage"
            >
              Explore Available Quizzes
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {submissions.map((sub) => {
              const quiz = sub.quizId;
              const isExpanded = expandedId === sub._id;
              const percentage = Math.round((sub.score / (sub.totalMarks || 1)) * 100);

              return (
                <div key={sub._id} className="calm-card overflow-hidden">
                  <div
                    onClick={() => toggleExpand(sub._id)}
                    className="p-5 hover:bg-[#E4E7DD]/30 cursor-pointer flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 transition"
                  >
                    <div className="space-y-1">
                      <span className="badge-sage text-[10px]">
                        {quiz?.subject || 'General'}
                      </span>
                      <h3 className="text-base font-bold text-[#2B2E27]">{quiz?.title || 'Quiz'}</h3>
                      <div className="flex items-center gap-4 text-xs text-[#7A7D73]">
                        <span className="flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5" /> Time: {formatTime(sub.timeTaken)}
                        </span>
                        <span>Submitted: {new Date(sub.submittedAt).toLocaleString()}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-4 self-end sm:self-center">
                      <span className="px-3 py-1 bg-[#E2ECE0] text-[#3B5729] font-bold text-xs rounded-full">
                        Score: {sub.score} / {sub.totalMarks} ({percentage}%)
                      </span>

                      <button className="p-1 text-[#7A7D73]">
                        {isExpanded ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
                      </button>
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="p-6 bg-[#E4E7DD]/30 border-t border-[#EAE7DF] space-y-3.5">
                      <h4 className="font-bold text-xs text-[#7A7D73] uppercase tracking-wider">
                        Question Review
                      </h4>

                      <div className="space-y-3">
                        {sub.answers?.map((ans, idx) => (
                          <div
                            key={idx}
                            className={`p-4 rounded-2xl border bg-white space-y-1.5 ${
                              ans.isCorrect ? 'border-[#C4D9BF]' : 'border-[#F8D7D7]'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <span className="font-semibold text-xs text-[#2B2E27]">
                                Q{idx + 1}. {ans.questionText}
                              </span>
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-bold flex items-center gap-1 ${
                                  ans.isCorrect ? 'bg-[#E2ECE0] text-[#3B5729]' : 'bg-[#FDF2F2] text-[#9B3C3C]'
                                }`}
                              >
                                {ans.isCorrect ? (
                                  <CheckCircle className="w-3 h-3" />
                                ) : (
                                  <XCircle className="w-3 h-3" />
                                )}
                                {ans.scoreObtained} / {ans.maxMarks} Marks
                              </span>
                            </div>

                            <div className="text-xs space-y-1 pt-1">
                              <p className="text-[#7A7D73]">
                                <strong className="text-[#2B2E27]">Your Answer:</strong>{' '}
                                <span className={ans.isCorrect ? 'text-[#3B5729] font-bold' : 'text-[#9B3C3C] font-bold'}>
                                  {ans.answerGiven || '(No response provided)'}
                                </span>
                              </p>

                              {!ans.isCorrect && ans.correctAnswer && (
                                <p className="text-[#3B5729] font-medium">
                                  <strong>Correct Answer:</strong> {ans.correctAnswer}
                                </p>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
};

export default StudentSubmissions;
