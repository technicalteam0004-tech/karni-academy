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
    <div className="min-h-screen bg-[#FFF8F3] flex flex-col font-sans">
      <Navbar />

      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-8 space-y-6 pb-24 md:pb-12">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <button
              onClick={() => navigate('/student/dashboard')}
              className="flex items-center gap-1.5 text-xs font-semibold text-[#8C7E72] hover:text-[#33291F] transition"
            >
              <ArrowLeft className="w-4 h-4" /> Back to Dashboard
            </button>
            <h1 className="font-rounded text-2xl font-bold text-[#33291F] flex items-center gap-2 mt-1">
              <Award className="w-6 h-6 text-[#D9762F]" /> My Scores & Submissions
            </h1>
          </div>
        </div>

        {loading ? (
          <div className="text-center py-12 text-[#8C7E72]">Loading submission records...</div>
        ) : submissions.length === 0 ? (
          <div className="bg-white rounded-3xl p-12 text-center space-y-4 border border-[#F5EBE1] shadow-sm">
            <BookOpen className="w-12 h-12 text-[#D9762F] mx-auto" />
            <p className="text-[#8C7E72] text-sm">You haven't attempted any quizzes yet.</p>
            <button
              onClick={() => navigate('/student/dashboard')}
              className="btn-marigold py-2.5 px-6 text-xs font-semibold rounded-2xl w-auto inline-block"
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
                <div key={sub._id} className="bg-white rounded-3xl border border-[#F5EBE1] shadow-sm overflow-hidden">
                  <div
                    onClick={() => toggleExpand(sub._id)}
                    className="p-6 hover:bg-[#FFF8F3]/50 cursor-pointer flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 transition"
                  >
                    <div className="space-y-1">
                      <span className="px-3 py-0.5 rounded-full text-[10px] font-semibold bg-[#FFEFE4] text-[#D9762F]">
                        {quiz?.subject || 'General'}
                      </span>
                      <h3 className="text-base font-bold text-[#33291F]">{quiz?.title || 'Quiz'}</h3>
                      <div className="flex items-center gap-4 text-xs text-[#8C7E72]">
                        <span className="flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5" /> Time: {formatTime(sub.timeTaken)}
                        </span>
                        <span>Submitted: {new Date(sub.submittedAt).toLocaleString()}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-4 self-end sm:self-center">
                      {sub.disqualified ? (
                        <span className="px-3.5 py-1.5 bg-red-100 text-red-700 font-bold text-xs rounded-full">
                          Disqualified (Tab Switch)
                        </span>
                      ) : (
                        <span className="px-3.5 py-1.5 bg-[#E8F5E9] text-[#2E7D32] font-bold text-xs rounded-full">
                          Score: {sub.score} / {sub.totalMarks} ({percentage}%)
                        </span>
                      )}

                      <button className="p-1 text-[#8C7E72]">
                        {isExpanded ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
                      </button>
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="p-6 bg-[#FFFBF7] border-t border-[#F5EBE1] space-y-4">
                      {sub.disqualified ? (
                        <div className="p-4 bg-red-50 border border-red-200 rounded-2xl text-xs text-red-800 space-y-1">
                          <p className="font-bold text-sm text-red-900">Disqualified Attempt</p>
                          <p>
                            You were disqualified for switching tabs during this quiz. Score breakdown and answer review are locked. Contact your teacher to clear this attempt and request a retake.
                          </p>
                        </div>
                      ) : (
                        <>
                          <h4 className="font-bold text-xs text-[#8C7E72] uppercase tracking-wider">
                            Question Review
                          </h4>

                          <div className="space-y-3">
                            {sub.answers?.map((ans, idx) => (
                              <div
                                key={idx}
                                className={`p-4 rounded-2xl border bg-white space-y-1.5 ${
                                  ans.isCorrect ? 'border-[#C8E6C9]' : 'border-[#FFCDD2]'
                                }`}
                              >
                                <div className="flex items-start justify-between gap-2">
                                  <span className="font-semibold text-xs text-[#33291F]">
                                    Q{idx + 1}. {ans.questionText}
                                  </span>
                                  <span
                                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold flex items-center gap-1 ${
                                      ans.isCorrect ? 'bg-[#E8F5E9] text-[#2E7D32]' : 'bg-[#FFEBEE] text-[#C62828]'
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
                                  <p className="text-[#8C7E72]">
                                    <strong className="text-[#33291F]">Your Answer:</strong>{' '}
                                    <span className={ans.isCorrect ? 'text-[#2E7D32] font-bold' : 'text-[#C62828] font-bold'}>
                                      {ans.answerGiven || '(No response provided)'}
                                    </span>
                                  </p>

                                  {!ans.isCorrect && ans.correctAnswer && (
                                    <p className="text-[#2E7D32] font-medium">
                                      <strong>Correct Answer:</strong> {ans.correctAnswer}
                                    </p>
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>
                        </>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </main>

      {/* Footer */}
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

export default StudentSubmissions;

