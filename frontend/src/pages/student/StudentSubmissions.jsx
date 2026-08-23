import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../services/api';
import Navbar from '../../components/Navbar';
import {
  Award,
  Clock,
  Calendar,
  CheckCircle2,
  XCircle,
  ChevronDown,
  ChevronUp,
  ArrowLeft,
  BookOpen,
  AlertOctagon,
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
    <div className="min-h-screen bg-[#FDF6F3] flex flex-col font-sans text-[#33291F]">
      <Navbar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6 pb-24 md:pb-12">
        
        {/* Page Header */}
        <div className="space-y-1">
          <button
            onClick={() => navigate('/student/dashboard')}
            className="text-xs font-bold text-[#7A1F1F] hover:underline flex items-center gap-1.5 transition cursor-pointer mb-2"
          >
            <ArrowLeft className="w-4 h-4" /> Back to Dashboard
          </button>
          <h1 className="font-rounded text-2xl sm:text-3xl font-extrabold text-[#33291F] flex items-center gap-2.5">
            <Award className="w-6 h-6 text-[#7A1F1F]" /> My Scores & Submissions
          </h1>
        </div>

        {loading ? (
          <div className="text-center py-12 text-[#7D7067]">Loading submission records...</div>
        ) : submissions.length === 0 ? (
          <div className="bg-white rounded-3xl p-12 text-center space-y-4 border border-[#F2E6DF] shadow-sm max-w-lg mx-auto">
            <BookOpen className="w-12 h-12 text-[#7A1F1F] mx-auto" />
            <h3 className="text-base font-extrabold text-[#33291F]">No submissions yet</h3>
            <p className="text-[#7D7067] text-xs leading-relaxed">
              You haven't attempted any published quizzes yet. Start taking quizzes to view your score history here.
            </p>
            <button
              onClick={() => navigate('/student/dashboard')}
              className="bg-[#7A1F1F] hover:bg-[#611616] text-white py-2.5 px-6 text-xs font-bold rounded-xl shadow-xs transition cursor-pointer"
            >
              Explore Available Quizzes
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {submissions.map((sub) => {
              const quiz = sub.quizId;
              const isExpanded = expandedId === sub._id;
              const percentage = Math.round((sub.score / (sub.totalMarks || 1)) * 100);

              return (
                <div
                  key={sub._id}
                  className="bg-white rounded-2xl border border-[#F2E6DF] shadow-sm overflow-hidden flex flex-col justify-between hover:shadow-md transition"
                >
                  <div
                    onClick={() => toggleExpand(sub._id)}
                    className="p-5 sm:p-6 cursor-pointer flex flex-col justify-between space-y-4 hover:bg-[#FFFBF8]/50 transition"
                  >
                    {/* Top Subject Tag & Title */}
                    <div>
                      <span className="bg-[#FDF4F0] text-[#7A1F1F] px-3 py-0.5 rounded-full text-[11px] font-extrabold uppercase tracking-wider border border-[#F5E0D8] inline-block mb-2">
                        {quiz?.subject || 'General'}
                      </span>
                      <h3 className="text-base sm:text-lg font-extrabold text-[#33291F] leading-snug">
                        {quiz?.title || 'Quiz Attempt'}
                      </h3>
                    </div>

                    {/* Meta Row: Time Taken & Submitted Timestamp */}
                    <div className="flex flex-col sm:flex-row sm:items-center gap-2 text-xs font-semibold text-[#7D7067]">
                      <span className="flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-[#A09387]" />
                        Time: {formatTime(sub.timeTaken)}
                      </span>
                      <span className="hidden sm:inline text-[#D5C9BE]">•</span>
                      <span className="flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-[#A09387]" />
                        Submitted: {new Date(sub.submittedAt).toLocaleString()}
                      </span>
                    </div>

                    {/* Status / Result Row */}
                    <div className="flex items-center justify-between gap-3 pt-3 border-t border-[#F2E6DF]">
                      {sub.disqualified ? (
                        <span className="px-3.5 py-1.5 bg-[#FDF2F2] text-[#9B3C3C] border border-[#F8D7D7] font-extrabold text-xs rounded-full flex items-center gap-1.5">
                          <AlertOctagon className="w-3.5 h-3.5 shrink-0" />
                          <span>Disqualified (Tab Switch)</span>
                        </span>
                      ) : (
                        <span className="px-3.5 py-1.5 bg-[#E8F5E9] text-[#2E7D32] border border-[#C8E6C9] font-extrabold text-xs rounded-full flex items-center gap-1.5">
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                          <span>Score: {sub.score} / {sub.totalMarks} ({percentage}%)</span>
                        </span>
                      )}

                      <button
                        className="p-1.5 text-[#7D7067] hover:text-[#7A1F1F] transition rounded-full"
                        aria-label="Toggle Question Review"
                      >
                        {isExpanded ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
                      </button>
                    </div>
                  </div>

                  {/* Expanded Question Details */}
                  {isExpanded && (
                    <div className="p-5 sm:p-6 bg-[#FFFBF8] border-t border-[#F2E6DF] space-y-4">
                      {sub.disqualified ? (
                        <div className="p-4 bg-[#FDF2F2] border border-[#F8D7D7] rounded-xl text-xs text-[#9B3C3C] space-y-1">
                          <p className="font-extrabold text-sm text-[#9B3C3C]">Disqualified Attempt</p>
                          <p className="leading-relaxed">
                            You were disqualified for switching tabs during this quiz. Score breakdown and answer review are locked. Contact your teacher to clear this attempt and request a retake.
                          </p>
                        </div>
                      ) : (
                        <>
                          <h4 className="font-extrabold text-xs text-[#7D7067] uppercase tracking-wider">
                            Question Review
                          </h4>

                          <div className="space-y-3">
                            {sub.answers?.map((ans, idx) => (
                              <div
                                key={idx}
                                className={`p-4 rounded-xl border bg-white space-y-2 ${
                                  ans.isCorrect ? 'border-[#C8E6C9]' : 'border-[#F8D7D7]'
                                }`}
                              >
                                <div className="flex items-start justify-between gap-2">
                                  <span className="font-bold text-xs text-[#33291F] leading-snug">
                                    Q{idx + 1}. {ans.questionText}
                                  </span>
                                  <span
                                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold flex items-center gap-1 shrink-0 ${
                                      ans.isCorrect ? 'bg-[#E8F5E9] text-[#2E7D32]' : 'bg-[#FDF2F2] text-[#9B3C3C]'
                                    }`}
                                  >
                                    {ans.isCorrect ? (
                                      <CheckCircle2 className="w-3 h-3" />
                                    ) : (
                                      <XCircle className="w-3 h-3" />
                                    )}
                                    {ans.scoreObtained} / {ans.maxMarks} Marks
                                  </span>
                                </div>

                                <div className="text-xs space-y-1 pt-1">
                                  <p className="text-[#7D7067]">
                                    <strong className="text-[#33291F]">Your Answer:</strong>{' '}
                                    <span className={ans.isCorrect ? 'text-[#2E7D32] font-bold' : 'text-[#9B3C3C] font-bold'}>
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
    </div>
  );
};

export default StudentSubmissions;
