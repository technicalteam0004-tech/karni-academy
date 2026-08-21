import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../../services/api';
import Navbar from '../../components/Navbar';
import {
  ArrowLeft,
  Users,
  Download,
  Search,
  CheckCircle,
  XCircle,
  Eye,
  X,
  Award,
} from 'lucide-react';

const QuizResults = () => {
  const { id } = useParams();
  const navigate = useNavigate();

  const [quizData, setQuizData] = useState(null);
  const [submissions, setSubmissions] = useState([]);
  const [filteredSubmissions, setFilteredSubmissions] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(true);
  const [selectedSubmission, setSelectedSubmission] = useState(null);

  useEffect(() => {
    fetchResults();
  }, [id]);

  useEffect(() => {
    if (!searchTerm.trim()) {
      setFilteredSubmissions(submissions);
    } else {
      const term = searchTerm.toLowerCase();
      setFilteredSubmissions(
        submissions.filter(
          (s) =>
            s.studentId?.name?.toLowerCase().includes(term) ||
            s.studentId?.rollNo?.toLowerCase().includes(term)
        )
      );
    }
  }, [searchTerm, submissions]);

  const fetchResults = async () => {
    try {
      setLoading(true);
      const res = await api.get(`/quiz/${id}/results`);
      setQuizData(res.data.quiz);
      setSubmissions(res.data.submissions);
      setFilteredSubmissions(res.data.submissions);
    } catch (err) {
      console.error('Failed to load quiz results:', err);
    } finally {
      setLoading(false);
    }
  };

  const formatTime = (seconds) => {
    if (!seconds) return 'N/A';
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}m ${secs}s`;
  };

  const handleExportCSV = () => {
    if (submissions.length === 0) {
      alert('No submission data available to export.');
      return;
    }

    const headers = ['Student Name', 'Roll Number', 'Mobile Number', 'Score', 'Total Marks', 'Time Taken', 'Submitted At'];
    const rows = submissions.map((s) => [
      `"${s.studentId?.name || 'N/A'}"`,
      `"${s.studentId?.rollNo || 'N/A'}"`,
      `"${s.studentId?.mobileNo || 'N/A'}"`,
      s.score,
      s.totalMarks,
      `"${formatTime(s.timeTaken)}"`,
      `"${new Date(s.submittedAt).toLocaleString()}"`,
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `${quizData?.title || 'Quiz'}_Results.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F4F2EC] flex flex-col">
        <Navbar />
        <div className="flex-1 flex items-center justify-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#6B8058]"></div>
        </div>
      </div>
    );
  }

  const handleAllowRetake = async (subId) => {
    if (!window.confirm('Allow this student to retake the quiz? Their previous submission will be reset.')) return;
    try {
      await api.post(`/submissions/${subId}/allow-retake`);
      setSubmissions(submissions.filter((s) => s._id !== subId));
      if (selectedSubmission?._id === subId) setSelectedSubmission(null);
      alert('Student submission reset. Retake allowed.');
    } catch (err) {
      alert('Failed to allow retake.');
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F2EC] flex flex-col">
      <Navbar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        
        {/* Top Navigation */}
        <div className="flex items-center justify-between">
          <button
            onClick={() => navigate('/teacher/dashboard')}
            className="flex items-center gap-1.5 text-xs font-semibold text-[#7A7D73] hover:text-[#2B2E27] transition"
          >
            <ArrowLeft className="w-4 h-4" /> Back to Dashboard
          </button>

          <button
            onClick={handleExportCSV}
            className="btn-sage-secondary py-1.5 px-3 text-xs"
          >
            <Download className="w-3.5 h-3.5 text-[#6B8058]" /> Export CSV / Excel
          </button>
        </div>

        {/* Quiz Summary Card */}
        <div className="calm-card p-6 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <span className="badge-sage text-xs">
                {quizData?.subject}
              </span>
              <h1 className="text-2xl font-medium text-[#2B2E27] mt-1">{quizData?.title}</h1>
            </div>
            <div className="flex items-center gap-4 text-xs font-semibold text-[#7A7D73]">
              <span className="flex items-center gap-1">
                <Users className="w-4 h-4 text-[#6B8058]" /> Total Attempts: {submissions.length}
              </span>
              <span className="flex items-center gap-1">
                <Award className="w-4 h-4 text-[#6B8058]" /> Total Marks: {quizData?.totalMarks}
              </span>
            </div>
          </div>
          {quizData?.description && (
            <p className="text-xs text-[#7A7D73]">{quizData.description}</p>
          )}
        </div>

        {/* Search Bar */}
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div className="relative max-w-md w-full">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#7A7D73]" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search student by name or roll number..."
              className="pill-input text-xs"
            />
          </div>
          <span className="text-xs font-medium text-[#7A7D73]">
            Showing {filteredSubmissions.length} of {submissions.length} submissions
          </span>
        </div>

        {/* Submissions Table */}
        <div className="calm-card overflow-hidden">
          {filteredSubmissions.length === 0 ? (
            <div className="p-8 text-center text-[#7A7D73] text-sm">
              No student submissions match your search.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#E4E7DD]/50 border-b border-[#EAE7DF] text-[10px] font-bold text-[#7A7D73] uppercase tracking-wider">
                    <th className="py-3 px-4">#</th>
                    <th className="py-3 px-4">Student Name</th>
                    <th className="py-3 px-4">Roll Number</th>
                    <th className="py-3 px-4">Score / Status</th>
                    <th className="py-3 px-4">Time Taken</th>
                    <th className="py-3 px-4">Submitted At</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EAE7DF] text-xs">
                  {filteredSubmissions.map((sub, idx) => {
                    const percentage = Math.round((sub.score / (sub.totalMarks || 1)) * 100);
                    return (
                      <tr key={sub._id} className="hover:bg-[#E4E7DD]/30 transition">
                        <td className="py-3.5 px-4 text-[#7A7D73] font-mono">{idx + 1}</td>
                        <td className="py-3.5 px-4 font-semibold text-[#2B2E27]">
                          {sub.studentId?.name || 'N/A'}
                        </td>
                        <td className="py-3.5 px-4 text-[#7A7D73] font-mono">
                          {sub.studentId?.rollNo || 'N/A'}
                        </td>
                        <td className="py-3.5 px-4">
                          {sub.disqualified ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-red-100 text-red-700">
                              Disqualified (Tab Switch)
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#E2ECE0] text-[#3B5729]">
                              {sub.score} / {sub.totalMarks} ({percentage}%)
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-[#7A7D73]">
                          {formatTime(sub.timeTaken)}
                        </td>
                        <td className="py-3.5 px-4 text-[#7A7D73]">
                          {new Date(sub.submittedAt).toLocaleString()}
                        </td>
                        <td className="py-3.5 px-4 text-right space-x-2">
                          <button
                            onClick={() => setSelectedSubmission(sub)}
                            className="btn-sage-secondary py-1 px-2.5 text-[11px]"
                          >
                            <Eye className="w-3 h-3 text-[#6B8058]" /> Inspect
                          </button>
                          <button
                            onClick={() => handleAllowRetake(sub._id)}
                            className="px-2.5 py-1 rounded-xl bg-[#FFEFE4] text-[#D9762F] font-semibold text-[11px] hover:bg-[#FAD7C0] transition"
                          >
                            Allow Retake
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>

      {/* Answer Breakdown Modal */}
      {selectedSubmission && (
        <div className="fixed inset-0 z-50 bg-[#2B2E27]/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#F9F7F1] rounded-3xl max-w-2xl w-full max-h-[85vh] flex flex-col shadow-xl border border-[#EAE7DF]">
            <div className="p-5 border-b border-[#EAE7DF] flex items-center justify-between">
              <div>
                <h3 className="font-bold text-base text-[#2B2E27]">
                  Submission Details: {selectedSubmission.studentId?.name}
                </h3>
                <p className="text-xs text-[#7A7D73]">
                  Roll No: {selectedSubmission.studentId?.rollNo} | Score: {selectedSubmission.score} / {selectedSubmission.totalMarks}
                </p>
              </div>
              <button
                onClick={() => setSelectedSubmission(null)}
                className="p-1.5 text-[#7A7D73] hover:text-[#2B2E27] rounded-full"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-3.5 flex-1">
              {selectedSubmission.answers?.map((ans, index) => (
                <div
                  key={index}
                  className={`p-4 rounded-2xl border ${
                    ans.isCorrect ? 'bg-[#E2ECE0]/40 border-[#C4D9BF]' : 'bg-[#FDF2F2] border-[#F8D7D7]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-bold text-xs text-[#2B2E27]">
                      Q{index + 1}. {ans.questionText}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold flex items-center gap-1 ${
                        ans.isCorrect ? 'bg-[#E2ECE0] text-[#3B5729]' : 'bg-[#FDF2F2] text-[#9B3C3C]'
                      }`}
                    >
                      {ans.isCorrect ? <CheckCircle className="w-3 h-3" /> : <XCircle className="w-3 h-3" />}
                      {ans.scoreObtained} / {ans.maxMarks} Marks
                    </span>
                  </div>

                  <div className="mt-2 text-xs space-y-1">
                    <p className="text-[#7A7D73]">
                      <strong className="text-[#2B2E27]">Student Answer:</strong>{' '}
                      <span className={ans.isCorrect ? 'text-[#3B5729] font-bold' : 'text-[#9B3C3C] font-bold'}>
                        {ans.answerGiven || '(No response submitted)'}
                      </span>
                    </p>

                    {!ans.isCorrect && ans.correctAnswer && (
                      <p className="text-[#3B5729] font-medium">
                        <strong>Correct Key:</strong> {ans.correctAnswer}
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <div className="p-4 border-t border-[#EAE7DF] flex justify-end">
              <button onClick={() => setSelectedSubmission(null)} className="btn-sage-secondary">
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default QuizResults;
