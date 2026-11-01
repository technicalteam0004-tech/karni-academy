import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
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
  Phone,
  GraduationCap,
  BookOpen,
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

  useEffect(() => {
    fetchStudents();
  }, []);

  const fetchStudents = async () => {
    try {
      if (!clientCache.has('teacher_students')) {
        setLoading(true);
      }
      const res = await api.get('/teacher/students');
      const sData = res.data || [];
      setStudents(sData);
      clientCache.set('teacher_students', sData);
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
  const handleExportPDF = () => {
    if (filteredStudents.length === 0) {
      alert('No students to export.');
      return;
    }

    try {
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
        `#${idx + 1}`,
        s.name || 'N/A',
        s.rollNo || '-',
        s.mobileNo || '-',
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

            <div className="flex items-center gap-3 w-full sm:w-auto">
              {/* Search Bar */}
              <div className="relative flex-1 sm:w-64">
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
                onClick={handleExportPDF}
                className="bg-white hover:bg-[#FDF4F0] text-[#7A1F1F] border border-[#7A1F1F]/30 px-4 py-2.5 rounded-xl font-bold text-xs shadow-2xs flex items-center gap-1.5 transition cursor-pointer shrink-0"
                title="Download Students Roster PDF"
              >
                <Download className="w-4 h-4 stroke-[2.5]" /> Export PDF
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
                      <th className="pb-3.5">Student</th>
                      <th className="pb-3.5">Roll Number</th>
                      <th className="pb-3.5">Mobile Number</th>
                      <th className="pb-3.5">Joined Date</th>
                      <th className="pb-3.5 text-center">Quizzes Attempted</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F2E6DF] text-xs text-[#33291F]">
                    {filteredStudents.map((student) => (
                      <tr key={student._id} className="hover:bg-[#FFFBF8] transition">
                        
                        {/* Student Name & Avatar */}
                        <td className="py-3.5 pr-4">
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
                              <span className="text-[10px] font-semibold text-[#2E7D32]">
                                Registered Student
                              </span>
                            </div>
                          </div>
                        </td>

                        {/* Roll No */}
                        <td className="py-3.5 pr-4 font-bold text-[#33291F]">
                          {student.rollNo}
                        </td>

                        {/* Mobile No */}
                        <td className="py-3.5 pr-4 text-[#7D7067] font-medium">
                          {student.mobileNo}
                        </td>

                        {/* Joined Date */}
                        <td className="py-3.5 pr-4 text-[#7D7067] font-medium text-[11px]">
                          {student.createdAt
                            ? new Date(student.createdAt).toLocaleDateString('en-GB', {
                                day: '2-digit',
                                month: 'short',
                                year: 'numeric',
                              })
                            : '-'}
                        </td>

                        {/* Quizzes Attempted */}
                        <td className="py-3.5 text-center">
                          <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-black bg-[#E8F5E9] text-[#2E7D32] border border-[#C8E6C9]">
                            {student.totalQuizzes || 0}
                          </span>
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
    </div>
  );
};

export default TeacherStudents;
