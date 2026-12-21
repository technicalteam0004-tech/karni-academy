import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { pdfCell } from '../../utils/exportSafe';
import {
  Users,
  Search,
  ArrowLeft,
  FileText,
  Video,
  Trophy,
  User,
  LogOut,
  LayoutGrid,
  Download,
  Calendar,
  KeyRound,
  Lock,
  Eye,
  EyeOff,
  X,
  CheckCircle,
  AlertCircle,
  Trash2,
} from 'lucide-react';
import { SkeletonTable } from '../../components/Skeleton';
import clientCache from '../../services/clientCache';

const TeacherStudents = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [students, setStudents] = useState(() => clientCache.get('teacher_students') || []);
  const [loading, setLoading] = useState(() => !clientCache.has('teacher_students'));
  const [searchTerm, setSearchTerm] = useState('');

  // Teacher-only Student Password Reset Modal state
  const [resetTarget, setResetTarget] = useState(null);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [resetError, setResetError] = useState('');
  const [resetSuccess, setResetSuccess] = useState('');
  const [resetSaving, setResetSaving] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [deletingAll, setDeletingAll] = useState(false);

  const openResetModal = (student) => {
    setResetTarget(student);
    setNewPassword('');
    setConfirmPassword('');
    setShowNewPassword(false);
    setResetError('');
    setResetSuccess('');
  };

  const closeResetModal = () => {
    if (resetSaving) return;
    setResetTarget(null);
    setResetError('');
    setResetSuccess('');
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    setResetError('');
    setResetSuccess('');

    if (!newPassword || newPassword.length < 8) {
      setResetError('New password must be at least 8 characters long.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setResetError('Passwords do not match.');
      return;
    }

    try {
      setResetSaving(true);
      const res = await api.put(`/teacher/students/${resetTarget._id}/reset-password`, {
        newPassword,
      });
      setResetSuccess(res.data?.message || 'Student password updated successfully.');
      setTimeout(() => {
        setResetTarget(null);
        setResetSuccess('');
      }, 1200);
    } catch (err) {
      setResetError(err.response?.data?.message || 'Failed to update student password.');
    } finally {
      setResetSaving(false);
    }
  };

  useEffect(() => {
    fetchStudents();
  }, []);

  const fetchStudents = async (silent = false) => {
    try {
      if (!silent && !clientCache.has('teacher_students') && students.length === 0) {
        setLoading(true);
      }
      const allStudents = [];
      let page = 1;
      let totalPages = 1;

      do {
        const res = await api.get(`/teacher/students?page=${page}&limit=100`);
        const chunk = Array.isArray(res.data) ? res.data : [];
        allStudents.push(...chunk);

        const hdrPages = Number(res.headers?.['x-total-pages']);
        if (Number.isInteger(hdrPages) && hdrPages >= 1) {
          totalPages = hdrPages;
        } else if (chunk.length < 100) {
          break;
        } else {
          totalPages = page + 1;
        }
        page += 1;
      } while (page <= totalPages && page <= 50);

      setStudents(allStudents);
      clientCache.set('teacher_students', allStudents);
    } catch (err) {
      console.error('Error fetching students:', err);
    } finally {
      setLoading(false);
    }
  };

  const currentPath = location.pathname;

  const filteredStudents = students.filter((s) => {
    const q = searchTerm.toLowerCase();
    return (
      (s.name || '').toLowerCase().includes(q) ||
      (s.rollNo || '').toLowerCase().includes(q) ||
      (s.mobileNo || '').toLowerCase().includes(q)
    );
  });

  // Export students list to PDF
  const handleExportPDF = async () => {
    if (filteredStudents.length === 0) {
      alert('No students to export.');
      return;
    }

    try {
      const [{ default: jsPDF }, { default: autoTable }] = await Promise.all([
        import('jspdf'),
        import('jspdf-autotable'),
      ]);
      const doc = new jsPDF();

      // Header Banner (Maroon #7A1F1F)
      doc.setFillColor(122, 31, 31);
      doc.rect(0, 0, doc.internal.pageSize.width, 36, 'F');

      doc.setTextColor(255, 255, 255);
      doc.setFontSize(18);
      doc.setFont('helvetica', 'bold');
      doc.text('KARNI COMPETITIVE ACADEMY', 14, 18);

      doc.setFontSize(10);
      doc.setFont('helvetica', 'normal');
      doc.text('Registered Students & Login Roster', 14, 27);
      doc.text(
        `Generated: ${new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}`,
        doc.internal.pageSize.width - 14,
        27,
        { align: 'right' }
      );

      const tableData = filteredStudents.map((s, idx) => [
        idx + 1,
        pdfCell(s.name || 'N/A'),
        pdfCell(s.rollNo || '-'),
        pdfCell(s.mobileNo || '-'),
        s.createdAt ? new Date(s.createdAt).toLocaleDateString('en-GB') : '-',
        s.totalQuizzes || 0,
      ]);

      autoTable(doc, {
        startY: 44,
        head: [['#', 'Student Name', 'Roll No', 'Mobile No', 'Joined Date', 'Quizzes']],
        body: tableData,
        theme: 'striped',
        headStyles: {
          fillColor: [122, 31, 31],
          textColor: [255, 255, 255],
          fontStyle: 'bold',
          fontSize: 9.5,
        },
        columnStyles: {
          0: { halign: 'center', cellWidth: 16 },
          1: { fontStyle: 'bold' },
          2: { halign: 'center', cellWidth: 32 },
          3: { halign: 'center', cellWidth: 34 },
          4: { halign: 'center', cellWidth: 32 },
          5: { halign: 'center', cellWidth: 24, fontStyle: 'bold', textColor: [46, 125, 50] },
        },
        styles: {
          font: 'helvetica',
          fontSize: 8.5,
          cellPadding: 4,
          textColor: [51, 41, 31],
        },
        alternateRowStyles: {
          fillColor: [253, 246, 243],
        },
        margin: { left: 14, right: 14 },
      });

      const finalY = doc.lastAutoTable ? doc.lastAutoTable.finalY + 12 : 200;
      doc.setFontSize(9);
      doc.setTextColor(125, 112, 103);
      doc.text(`Total Students Listed: ${filteredStudents.length}`, 14, finalY);

      doc.save(`Karni_Academy_Students_${new Date().toISOString().slice(0, 10)}.pdf`);
    } catch (err) {
      console.error('Error generating PDF:', err);
      alert('Failed to generate PDF.');
    }
  };

  const invalidateStudentRosterCaches = () => {
    clientCache.invalidate('teacher_students');
    clientCache.invalidate('teacher_dashboard');
    clientCache.invalidate('teacher_home');
  };

  const handleDeleteStudent = async (student) => {
    if (deletingId || deletingAll) return;
    if (
      !window.confirm(
        `Delete student "${student.name}" (Roll No: ${student.rollNo})?\n\nThis will permanently remove their account and all their quiz submissions & attempts.`
      )
    ) {
      return;
    }

    try {
      setDeletingId(student._id);
      await api.delete(`/teacher/students/${student._id}`);
      setStudents((prev) => prev.filter((item) => item._id !== student._id));
      invalidateStudentRosterCaches();
    } catch (err) {
      console.error('Error deleting student:', err);
      alert(err.response?.data?.message || 'Failed to delete student.');
    } finally {
      setDeletingId(null);
    }
  };

  const handleDeleteAllStudents = async () => {
    if (deletingAll || deletingId || students.length === 0) return;
    if (
      !window.confirm(
        'WARNING: Delete ALL registered students?\n\nThis will permanently remove every student account in the academy along with all their quiz submissions and attempts. This action cannot be undone.'
      )
    ) {
      return;
    }

    try {
      setDeletingAll(true);
      await api.delete('/teacher/students');
      setStudents([]);
      invalidateStudentRosterCaches();
    } catch (err) {
      console.error('Error deleting all students:', err);
      alert(err.response?.data?.message || 'Failed to delete all students.');
    } finally {
      setDeletingAll(false);
    }
  };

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

          {/* Navigation Links */}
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
              to="/teacher/quizzes"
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
            <Users className="w-6 h-6 text-[#7A1F1F]" />
            <h1 className="font-rounded font-extrabold text-xl sm:text-2xl text-[#33291F]">
              Students Roster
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

        {/* MAIN BODY */}
        <main className="p-4 sm:p-8 space-y-6 pb-24 md:pb-12">
          
          {/* Header Action Row */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-xl sm:text-2xl font-extrabold text-[#33291F] flex items-center gap-2.5">
                <Users className="w-6 h-6 text-[#7A1F1F]" />
                Registered Students Roster
              </h2>
              <p className="text-xs text-[#7D7067] font-medium mt-1">
                View all students who have registered and logged into Karni Academy.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto">
              {/* Search Bar */}
              <div className="relative flex-1 min-w-[200px] sm:w-64">
                <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#A09387]" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search by name, roll no, mobile..."
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-[#E8DCD5] bg-white text-xs text-[#33291F] font-medium placeholder-[#B0A398] focus:outline-none focus:ring-2 focus:ring-[#7A1F1F] transition shadow-2xs"
                />
              </div>

              {/* Export PDF Button */}
              <button
                type="button"
                onClick={handleExportPDF}
                className="bg-white hover:bg-[#FDF4F0] text-[#7A1F1F] border border-[#7A1F1F]/30 px-4 py-2.5 rounded-xl font-bold text-xs shadow-2xs flex items-center gap-1.5 transition cursor-pointer shrink-0"
                title="Download Students Roster PDF"
              >
                <Download className="w-4 h-4 stroke-[2.5]" /> Export PDF
              </button>

              {/* Delete All Students Button */}
              <button
                type="button"
                onClick={handleDeleteAllStudents}
                disabled={students.length === 0 || deletingAll || Boolean(deletingId)}
                className="bg-[#FFF5F5] hover:bg-red-600 text-red-700 hover:text-white border border-red-200 hover:border-red-600 px-4 py-2.5 rounded-xl font-bold text-xs shadow-2xs flex items-center gap-1.5 transition cursor-pointer shrink-0 disabled:opacity-50 disabled:cursor-not-allowed"
                title="Delete All Registered Students"
              >
                <Trash2 className="w-4 h-4 stroke-[2.2]" />
                {deletingAll ? 'Deleting...' : 'Delete All'}
              </button>
            </div>
          </div>

          {/* Students Content Table */}
          <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#F2E6DF] shadow-xs space-y-4">
            {loading ? (
              <SkeletonTable rows={5} />
            ) : filteredStudents.length === 0 ? (
              <div className="py-16 text-center space-y-3 max-w-sm mx-auto">
                <Users className="w-12 h-12 text-[#7A1F1F]/30 mx-auto" />
                <h3 className="font-extrabold text-sm text-[#33291F]">No students found</h3>
                <p className="text-xs text-[#7D7067]">
                  {searchTerm ? 'No student matches your search query.' : 'No students have registered yet.'}
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#F2E6DF] text-[11px] font-extrabold text-[#7D7067] uppercase tracking-wider">
                      <th className="pb-3.5 pr-4 whitespace-nowrap">Student</th>
                      <th className="pb-3.5 pr-4 whitespace-nowrap">Roll Number</th>
                      <th className="pb-3.5 pr-4 whitespace-nowrap">Mobile Number</th>
                      <th className="pb-3.5 pr-4 whitespace-nowrap">Joined Date</th>
                      <th className="pb-3.5 pr-4 text-center whitespace-nowrap">Quizzes Attempted</th>
                      <th className="pb-3.5 pr-4 text-center whitespace-nowrap">Forget Password</th>
                      <th className="pb-3.5 text-center whitespace-nowrap">Delete</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F2E6DF] text-xs text-[#33291F]">
                    {filteredStudents.map((student) => (
                      <tr key={student._id} className="hover:bg-[#FFFBF8] transition">
                        
                        {/* Student Name & Avatar */}
                        <td className="py-3.5 pr-4 min-w-[180px]">
                          <div className="flex items-center gap-3">
                            {student.profilePicUrl ? (
                              <img
                                src={student.profilePicUrl}
                                alt={student.name}
                                className="w-9 h-9 rounded-full object-cover border border-[#F2E6DF] shrink-0"
                              />
                            ) : (
                              <div className="w-9 h-9 rounded-full bg-[#FDF4F0] text-[#7A1F1F] font-black text-xs flex items-center justify-center border border-[#F5E0D8] shrink-0">
                                {(student.name || 'S')[0].toUpperCase()}
                              </div>
                            )}
                            <div>
                              <p className="font-extrabold text-xs text-[#33291F] leading-tight">
                                {student.name}
                              </p>
                              <span className="text-[10px] font-semibold text-[#2E7D32] whitespace-nowrap">
                                Registered Student
                              </span>
                            </div>
                          </div>
                        </td>

                        {/* Roll No */}
                        <td className="py-3.5 pr-4 font-bold text-[#33291F] whitespace-nowrap">
                          {student.rollNo}
                        </td>

                        {/* Mobile No */}
                        <td className="py-3.5 pr-4 text-[#7D7067] font-medium whitespace-nowrap">
                          {student.mobileNo}
                        </td>

                        {/* Joined Date */}
                        <td className="py-3.5 pr-4 whitespace-nowrap">
                          {student.createdAt ? (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#FFFBF8] border border-[#F2E6DF] text-[11px] font-semibold text-[#6B5E54] whitespace-nowrap">
                              <Calendar className="w-3.5 h-3.5 text-[#7A1F1F]/70 shrink-0" />
                              {new Date(student.createdAt).toLocaleDateString('en-GB', {
                                day: '2-digit',
                                month: 'short',
                                year: 'numeric',
                              })}
                            </span>
                          ) : (
                            <span className="text-[#7D7067]">-</span>
                          )}
                        </td>

                        {/* Quizzes Attempted */}
                        <td className="py-3.5 pr-4 text-center whitespace-nowrap">
                          <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-black bg-[#E8F5E9] text-[#2E7D32] border border-[#C8E6C9]">
                            {student.totalQuizzes || 0}
                          </span>
                        </td>

                        {/* Teacher-Only Student Password Reset */}
                        <td className="py-3.5 pr-4 text-center whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => openResetModal(student)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FDF4F0] hover:bg-[#7A1F1F] text-[#7A1F1F] hover:text-white border border-[#F2E0D8] text-[11px] font-bold transition cursor-pointer"
                            title={`Reset password for ${student.name}`}
                          >
                            <KeyRound className="w-3.5 h-3.5" />
                            Reset Password
                          </button>
                        </td>

                        {/* Delete Single Student */}
                        <td className="py-3.5 text-center whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => handleDeleteStudent(student)}
                            disabled={deletingAll || deletingId === student._id}
                            className="inline-flex items-center justify-center p-2 rounded-xl bg-[#FFF5F5] hover:bg-red-600 text-red-600 hover:text-white border border-red-200 hover:border-red-600 transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                            title={`Delete ${student.name}`}
                            aria-label={`Delete ${student.name}`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>

                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </main>
      </div>

      {/* RESET STUDENT PASSWORD MODAL (Teacher Access Only) */}
      {resetTarget && (
        <div className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px] flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-[#F2E6DF] shadow-xl w-full max-w-md p-6 sm:p-7 space-y-5 relative animate-fadeIn">
            <button
              type="button"
              onClick={closeResetModal}
              className="absolute right-4 top-4 p-1.5 rounded-full text-[#7D7067] hover:bg-[#FDF4F0] hover:text-[#7A1F1F] transition cursor-pointer"
              aria-label="Close modal"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-[#FDF4F0] text-[#7A1F1F] flex items-center justify-center border border-[#F2E0D8] shrink-0">
                <KeyRound className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-rounded font-extrabold text-lg text-[#33291F]">
                  Reset Student Password
                </h3>
                <p className="text-xs text-[#7D7067] font-medium">
                  Set a new password for this student account
                </p>
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-[#FFFBF8] border border-[#F2E6DF] text-xs space-y-1">
              <p className="font-extrabold text-[#33291F]">{resetTarget.name}</p>
              <p className="text-[#7D7067] font-medium">
                Card / Roll No: <span className="font-bold text-[#33291F]">{resetTarget.rollNo}</span> • Mobile:{' '}
                <span className="font-bold text-[#33291F]">{resetTarget.mobileNo}</span>
              </p>
            </div>

            {resetError && (
              <div className="flex items-center gap-2 p-3 rounded-xl bg-[#FDF2F2] border border-[#F8D7D7] text-[#9B3C3C] text-xs font-medium">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{resetError}</span>
              </div>
            )}

            {resetSuccess && (
              <div className="flex items-center gap-2 p-3 rounded-xl bg-[#E8F5E9] border border-[#C8E6C9] text-[#2E7D32] text-xs font-bold">
                <CheckCircle className="w-4 h-4 shrink-0" />
                <span>{resetSuccess}</span>
              </div>
            )}

            <form onSubmit={handleResetPassword} className="space-y-4">
              <div>
                <label className="text-xs font-bold text-[#33291F] mb-1.5 block">
                  New Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#A09387]" />
                  <input
                    type={showNewPassword ? 'text' : 'password'}
                    value={newPassword}
                    onChange={(e) => { setNewPassword(e.target.value); setResetError(''); }}
                    placeholder="Minimum 8 characters"
                    className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-[#E8DCD5] bg-[#FFFBF8] text-sm text-[#33291F] font-medium placeholder-[#B0A398] focus:outline-none focus:ring-2 focus:ring-[#7A1F1F] transition"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPassword(!showNewPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#A09387] hover:text-[#33291F] cursor-pointer"
                    aria-label="Toggle password visibility"
                  >
                    {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-[#33291F] mb-1.5 block">
                  Confirm New Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#A09387]" />
                  <input
                    type={showNewPassword ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(e) => { setConfirmPassword(e.target.value); setResetError(''); }}
                    placeholder="Re-enter new password"
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-[#E8DCD5] bg-[#FFFBF8] text-sm text-[#33291F] font-medium placeholder-[#B0A398] focus:outline-none focus:ring-2 focus:ring-[#7A1F1F] transition"
                    required
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={closeResetModal}
                  disabled={resetSaving}
                  className="px-4 py-2.5 rounded-xl border border-[#E8DCD5] text-xs font-bold text-[#7D7067] hover:bg-[#FAF5F2] transition cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={resetSaving}
                  className="px-5 py-2.5 rounded-xl bg-[#7A1F1F] hover:bg-[#611616] text-white text-xs font-bold shadow-sm transition cursor-pointer disabled:opacity-50"
                >
                  {resetSaving ? 'Updating...' : 'Update Password'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default TeacherStudents;
