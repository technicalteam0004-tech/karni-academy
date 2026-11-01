import React, { useState, useEffect } from 'react';
import { useNavigate, Link, useLocation } from 'react-router-dom';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import api from '../services/api';
import Navbar from '../components/Navbar';
import AchieverModal from '../components/AchieverModal';
import { useAuth } from '../context/AuthContext';
import {
  Trophy,
  Plus,
  Trash2,
  Edit,
  Star,
  ArrowLeft,
  LayoutGrid,
  FileText,
  Video,
  User,
  LogOut,
  GraduationCap,
  Download,
  Users,
} from 'lucide-react';
import { SkeletonGrid } from '../components/Skeleton';
import clientCache from '../services/clientCache';

const Scoreboard = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [achievers, setAchievers] = useState(() => clientCache.get('achievers_list') || []);
  const [loading, setLoading] = useState(() => !clientCache.has('achievers_list'));
  
  // Modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingAchiever, setEditingAchiever] = useState(null);

  useEffect(() => {
    fetchAchievers();
  }, []);

  const fetchAchievers = async () => {
    try {
      if (!clientCache.has('achievers_list')) {
        setLoading(true);
      }
      const res = await api.get('/achievers');
      const aData = res.data || [];
      setAchievers(aData);
      clientCache.set('achievers_list', aData);
    } catch (err) {
      console.error('Failed to fetch achievers:', err);
      if (!clientCache.has('achievers_list')) {
        setAchievers([]);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteAchiever = async (id) => {
    if (!window.confirm('Are you sure you want to remove this winner/achiever entry?')) return;
    try {
      await api.delete(`/achievers/${id}`);
      fetchAchievers();
    } catch (err) {
      alert('Failed to delete achiever');
    }
  };

  const isTeacher = user?.role === 'teacher';
  const currentPath = location.pathname;

  // Only show students who actually qualify with a rank or score
  const rankedAchievers = achievers.filter((ach) => ach.name && (ach.title || ach.scoreOrBadge));

  // Helper to load logo as Base64 for PDF inclusion
  const getLogoBase64 = () => {
    return new Promise((resolve) => {
      const img = new Image();
      img.src = '/karniacademy.png';
      img.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          canvas.width = img.naturalWidth || img.width;
          canvas.height = img.naturalHeight || img.height;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0);
          resolve(canvas.toDataURL('image/png'));
        } catch (e) {
          resolve(null);
        }
      };
      img.onerror = () => resolve(null);
    });
  };

  // Export all winners to professional PDF report
  const handleExportPDF = async () => {
    if (!rankedAchievers || rankedAchievers.length === 0) {
      alert('No winners to export.');
      return;
    }

    try {
      const doc = new jsPDF();
      const logoData = await getLogoBase64();

      // Header Banner (Maroon #7A1F1F)
      doc.setFillColor(122, 31, 31);
      doc.rect(0, 0, doc.internal.pageSize.width, 38, 'F');

      let textStartX = 14;
      if (logoData) {
        try {
          // Square logo with thin white border
          doc.addImage(logoData, 'PNG', 14, 7, 24, 24);
          doc.setDrawColor(255, 255, 255);
          doc.setLineWidth(0.4);
          doc.rect(14, 7, 24, 24, 'D');
          textStartX = 44;
        } catch (err) {
          textStartX = 14;
        }
      }

      // Title & Subtitle in White
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(18);
      doc.setFont('helvetica', 'bold');
      doc.text('KARNI COMPETITIVE ACADEMY', textStartX, 18);

      doc.setFontSize(10);
      doc.setFont('helvetica', 'normal');
      doc.text('Official Achievers & Winners Leaderboard', textStartX, 27);
      doc.text(
        `Generated: ${new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}`,
        doc.internal.pageSize.width - 14,
        27,
        { align: 'right' }
      );

      // Prepare table data
      const tableData = rankedAchievers.map((ach, index) => {
        const match = (ach.title || '').match(/\d+/);
        const rankLabel = match ? `Rank ${match[0]}` : `Rank ${index + 1}`;
        return [
          rankLabel,
          ach.name || 'N/A',
          ach.quizOrEvent || 'Quiz Achiever',
          ach.passingYear || '-',
          ach.scoreOrBadge || '-'
        ];
      });

      // AutoTable render
      autoTable(doc, {
        startY: 44,
        head: [['Rank', 'Student Name', 'Exam / Event', 'Passing Year', 'Score / Badge']],
        body: tableData,
        theme: 'striped',
        headStyles: {
          fillColor: [122, 31, 31],
          textColor: [255, 255, 255],
          fontStyle: 'bold',
          fontSize: 10,
          halign: 'left'
        },
        columnStyles: {
          0: { halign: 'center', cellWidth: 26, fontStyle: 'bold' },
          1: { fontStyle: 'bold' },
          3: { halign: 'center', cellWidth: 30 },
          4: { halign: 'center', cellWidth: 34, fontStyle: 'bold', textColor: [46, 125, 50] }
        },
        styles: {
          font: 'helvetica',
          fontSize: 9,
          cellPadding: 4.5,
          textColor: [51, 41, 31]
        },
        alternateRowStyles: {
          fillColor: [253, 246, 243] // Academy soft cream
        },
        margin: { left: 14, right: 14 }
      });

      // Footer note
      const finalY = doc.lastAutoTable ? doc.lastAutoTable.finalY + 12 : 200;
      doc.setFontSize(9);
      doc.setTextColor(125, 112, 103);
      doc.text(`Total Winners Exported: ${rankedAchievers.length}`, 14, finalY);

      // Download file
      const fileName = `Karni_Academy_Winners_${new Date().toISOString().slice(0, 10)}.pdf`;
      doc.save(fileName);
    } catch (err) {
      console.error('Error generating PDF:', err);
      alert('Failed to generate PDF. Please try again.');
    }
  };

  // Helper for round maroon rank badge styling
  const getRankBadge = (title = '', index = 0) => {
    const match = (title || '').match(/\d+/);
    const rankNum = match ? match[0] : index + 1;
    return (
      <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-[#7A1F1F] text-white font-extrabold text-xs sm:text-sm flex items-center justify-center shadow-md border-2 border-white">
        {rankNum}
      </div>
    );
  };

  // STUDENT VIEW CONTAINER
  if (!isTeacher) {
    return (
      <div className="min-h-screen bg-[#FDF6F3] flex flex-col font-sans text-[#33291F]">
        <Navbar />

        <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 space-y-6 pb-24 md:pb-12">
          {/* Header Section */}
          <div className="flex items-center justify-between gap-4 pt-2">
            <div className="flex items-center gap-2.5">
              <Trophy className="w-7 h-7 text-[#7A1F1F]" />
              <h1 className="font-rounded text-2xl sm:text-3xl font-extrabold text-[#33291F]">
                Leaderboard
              </h1>
            </div>
          </div>

          {/* Ranked Student List */}
          {loading ? (
            <SkeletonGrid count={4} />
          ) : rankedAchievers.length === 0 ? (
            <div className="bg-white rounded-3xl p-12 border border-[#F2E6DF] shadow-sm text-center space-y-3 my-4 max-w-md mx-auto">
              <Trophy className="w-12 h-12 text-[#7A1F1F]/40 mx-auto" />
              <h3 className="text-base font-extrabold text-[#33291F]">No rankings posted yet</h3>
              <p className="text-xs text-[#7D7067] leading-relaxed">
                Rankings have not been posted by your teachers yet. Check back soon!
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
              {rankedAchievers.map((ach, index) => (
                <div
                  key={ach._id}
                  className="flex flex-col items-center text-center space-y-2 group"
                >
                  {/* Photo with Top-Right Corner Round Maroon Rank */}
                  <div className="relative w-32 h-32 sm:w-40 sm:h-40">
                    <div className="w-full h-full rounded-full overflow-hidden bg-transparent">
                      {ach.profilePicUrl ? (
                        <img
                          src={ach.profilePicUrl}
                          alt={ach.name}
                          className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center font-rounded font-extrabold text-2xl sm:text-3xl text-[#7A1F1F]/40 bg-[#FDF4F0]">
                          {(ach.name || 'S')[0].toUpperCase()}
                        </div>
                      )}
                    </div>

                    {/* Rank badge centered on circular photo border (half inside, half outside) */}
                    <div className="absolute top-[14.6%] right-[14.6%] translate-x-1/2 -translate-y-1/2 z-10">
                      {getRankBadge(ach.title, index)}
                    </div>
                  </div>

                  {/* Winner Info Below Photo */}
                  <div className="space-y-0.5 flex flex-col items-center text-center w-full">
                    <h3 className="font-extrabold text-sm sm:text-base text-[#33291F] line-clamp-1 leading-snug">
                      {ach.name}
                    </h3>
                    <p className="text-[11px] sm:text-xs text-[#7D7067] font-medium line-clamp-1">
                      {ach.quizOrEvent || 'Quiz Achiever'}
                      {ach.passingYear ? ` (${ach.passingYear})` : ''}
                    </p>
                    {ach.scoreOrBadge && (
                      <div className="flex items-center justify-center gap-1.5 text-[11px] sm:text-xs font-bold pt-0.5">
                        <span className="text-[#7D7067]">Score:</span>
                        <span className="text-[#2E7D32] text-xs sm:text-sm font-extrabold">{ach.scoreOrBadge}</span>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </main>
      </div>
    );
  }

  // TEACHER VIEW CONTAINER (With Left Sidebar Shell)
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

          {/* Vertical Navigation Links */}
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
            <Trophy className="w-6 h-6 text-[#7A1F1F]" />
            <h1 className="font-rounded font-extrabold text-xl sm:text-2xl text-[#33291F]">
              Leaderboard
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

        {/* MAIN BODY CONTAINER */}
        <main className="p-4 sm:p-8 space-y-6 pb-24 md:pb-12">
          
          {/* Header Action Row */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div>
              <button
                onClick={() => navigate('/teacher/dashboard')}
                className="text-xs font-bold text-[#7A1F1F] hover:underline flex items-center gap-1.5 transition cursor-pointer mb-1"
              >
                <ArrowLeft className="w-4 h-4" /> Back to Dashboard
              </button>
              <h2 className="text-xl font-extrabold text-[#33291F]">
                Top Achievers & Winners
              </h2>
            </div>

            <div className="flex items-center gap-2.5">
              <button
                onClick={handleExportPDF}
                className="bg-white hover:bg-[#FDF4F0] text-[#7A1F1F] border border-[#7A1F1F]/20 px-4 py-3 rounded-xl font-extrabold text-xs shadow-xs flex items-center gap-2 transition cursor-pointer shrink-0"
                title="Export all winners to PDF"
              >
                <Download className="w-4 h-4 stroke-[2.5]" /> Export PDF
              </button>

              <button
                onClick={() => {
                  setEditingAchiever(null);
                  setIsModalOpen(true);
                }}
                className="bg-[#7A1F1F] hover:bg-[#611616] text-white px-5 py-3 rounded-xl font-extrabold text-xs shadow-sm flex items-center gap-2 transition cursor-pointer shrink-0"
              >
                <Plus className="w-4 h-4 stroke-[2.5]" /> Add Winner
              </button>
            </div>
          </div>

          {/* Winner Cards List */}
          {loading ? (
            <SkeletonGrid count={4} />
          ) : rankedAchievers.length === 0 ? (
            <div className="bg-white rounded-3xl p-12 border border-[#F2E6DF] shadow-xs text-center space-y-3 max-w-md mx-auto">
              <Trophy className="w-12 h-12 text-[#7A1F1F]/40 mx-auto" />
              <h3 className="text-base font-extrabold text-[#33291F]">No winners added yet</h3>
              <p className="text-xs text-[#7D7067] leading-relaxed">
                Click "+ Add Winner" above to highlight top performing students on the leaderboard.
              </p>
              <button
                onClick={() => {
                  setEditingAchiever(null);
                  setIsModalOpen(true);
                }}
                className="bg-[#7A1F1F] hover:bg-[#611616] text-white py-2.5 px-6 rounded-xl font-bold text-xs shadow-xs transition cursor-pointer"
              >
                + Add Winner
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
              {rankedAchievers.map((ach, index) => (
                <div
                  key={ach._id}
                  className="flex flex-col items-center text-center space-y-2 group"
                >
                  {/* Photo with Top-Right Corner Round Maroon Rank */}
                  <div className="relative w-32 h-32 sm:w-40 sm:h-40">
                    <div className="w-full h-full rounded-full overflow-hidden bg-transparent">
                      {ach.profilePicUrl ? (
                        <img
                          src={ach.profilePicUrl}
                          alt={ach.name}
                          className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center font-rounded font-extrabold text-2xl sm:text-3xl text-[#7A1F1F]/40 bg-[#FDF4F0]">
                          {(ach.name || 'S')[0].toUpperCase()}
                        </div>
                      )}
                    </div>

                    {/* Rank badge centered on circular photo border (half inside, half outside) */}
                    <div className="absolute top-[14.6%] right-[14.6%] translate-x-1/2 -translate-y-1/2 z-10">
                      {getRankBadge(ach.title, index)}
                    </div>
                  </div>

                  {/* Winner Info Below Photo */}
                  <div className="space-y-0.5 flex flex-col items-center text-center w-full">
                    <h3 className="font-extrabold text-sm sm:text-base text-[#33291F] line-clamp-1 leading-snug">
                      {ach.name}
                    </h3>
                    <p className="text-[11px] sm:text-xs text-[#7D7067] font-medium line-clamp-1">
                      {ach.quizOrEvent || 'Quiz Achiever'}
                      {ach.passingYear ? ` (${ach.passingYear})` : ''}
                    </p>
                    {ach.scoreOrBadge && (
                      <div className="flex items-center justify-center gap-1.5 text-[11px] sm:text-xs font-bold pt-0.5">
                        <span className="text-[#7D7067]">Score:</span>
                        <span className="text-[#2E7D32] text-xs sm:text-sm font-extrabold">{ach.scoreOrBadge}</span>
                      </div>
                    )}

                    {/* Teacher Action Controls */}
                    <div className="flex items-center justify-center gap-2 pt-1">
                      <button
                        onClick={() => {
                          setEditingAchiever(ach);
                          setIsModalOpen(true);
                        }}
                        className="p-1 text-[#7D7067] hover:text-[#7A1F1F] transition text-[11px] sm:text-xs font-semibold flex items-center gap-1 cursor-pointer"
                        title="Edit Winner"
                      >
                        <Edit className="w-3.5 h-3.5" /> Edit
                      </button>
                      <button
                        onClick={() => handleDeleteAchiever(ach._id)}
                        className="p-1 text-[#7D7067] hover:text-red-600 transition text-[11px] sm:text-xs font-semibold flex items-center gap-1 cursor-pointer"
                        title="Delete Winner"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Delete
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </main>
      </div>

      {/* Achiever Edit/Create Modal */}
      <AchieverModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSave={() => fetchAchievers()}
        editingAchiever={editingAchiever}
      />
    </div>
  );
};

export default Scoreboard;
