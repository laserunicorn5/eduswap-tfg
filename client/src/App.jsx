import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import LoginScreen from './components/LoginScreen';
import ExploreGrid from './components/ExploreGrid';
import BookingModal from './components/BookingModal';
import SessionsView from './components/SessionsView';
import WalletView from './components/WalletView';
import ProfileView from './components/ProfileView';

const API = 'http://localhost:5000';

export default function App() {
  const [user, setUser] = useState(null);
  const [activeTab, setActiveTab] = useState('explore');
  const [searchQuery, setSearchQuery] = useState('');
  const [examMode, setExamMode] = useState(false);

  const [skills, setSkills] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [selectedSkill, setSelectedSkill] = useState(null);
  const [bookingLoading, setBookingLoading] = useState(false);
  const [errorBanner, setErrorBanner] = useState('');

  // Message notification state
  const [lastSeenBySession, setLastSeenBySession] = useState({});
  const [toastNotification, setToastNotification] = useState(null);
  const [autoOpenSessionId, setAutoOpenSessionId] = useState(null);
  const toastedMsgIdsRef = useRef(new Set());

  // Load saved read markers when user logs in
  useEffect(() => {
    if (!user?.id) return;
    try {
      const saved = localStorage.getItem(`eduswap_seen_${user.id}`);
      setLastSeenBySession(saved ? JSON.parse(saved) : {});
    } catch {
      setLastSeenBySession({});
    }
    toastedMsgIdsRef.current = new Set();
    setToastNotification(null);
  }, [user?.id]);

  const markSessionRead = useCallback(
    (sessionId) => {
      if (!user?.id) return;
      const target = sessions.find((s) => Number(s.id) === Number(sessionId));
      const incoming = target?.incoming_messages || [];
      if (incoming.length === 0) return;

      const maxId = Math.max(...incoming.map((m) => m.id));
      setLastSeenBySession((prev) => {
        if ((prev[sessionId] || 0) >= maxId) return prev;
        const updated = { ...prev, [sessionId]: maxId };
        localStorage.setItem(`eduswap_seen_${user.id}`, JSON.stringify(updated));
        return updated;
      });
    },
    [sessions, user?.id]
  );

  const refreshData = useCallback(async (currentUser) => {
    if (!currentUser) return;
    try {
      const [skillsRes, sessionsRes, walletRes] = await Promise.all([
        fetch(`${API}/api/skills`).then((r) => r.json()),
        fetch(`${API}/api/sessions/user/${currentUser.id}`).then((r) => r.json()),
        fetch(`${API}/api/wallet/${currentUser.id}`).then((r) => r.json()),
      ]);

      setSkills((skillsRes.skills || []).map((s) => ({ ...s, rating: s.rating || '5.0' })));
      setSessions(sessionsRes.sessions || []);
      setTransactions(walletRes.transactions || []);
      if (typeof walletRes.credit_balance === 'number') {
        setUser((prev) => (prev ? { ...prev, credit_balance: walletRes.credit_balance } : prev));
      }
    } catch {
      setErrorBanner('Could not reach the EduSwap API. Ensure the backend is running on port 5000.');
    }
  }, []);

  // Initial load + 5-second background polling for live message notifications
  useEffect(() => {
    if (!user?.id) return;
    refreshData(user);
    const interval = setInterval(() => refreshData(user), 5000);
    return () => clearInterval(interval);
  }, [user?.id, refreshData]);

  // Compute unread counts per session and trigger toast on newly arrived messages
  const unreadBySession = useMemo(() => {
    const counts = {};
    for (const s of sessions) {
      const lastSeenId = lastSeenBySession[s.id] || 0;
      const unread = (s.incoming_messages || []).filter((m) => m.id > lastSeenId);
      if (unread.length > 0) {
        counts[s.id] = unread.length;
        const newest = unread[0];
        if (!toastedMsgIdsRef.current.has(newest.id)) {
          toastedMsgIdsRef.current.add(newest.id);
          setToastNotification({
            sessionId: s.id,
            skillTitle: s.skill_title,
            senderName: newest.sender_name,
            content: newest.content,
          });
        }
      }
    }
    return counts;
  }, [sessions, lastSeenBySession]);

  const totalUnreadMessages = Object.values(unreadBySession).reduce((sum, n) => sum + n, 0);

  if (!user) {
    return <LoginScreen onLoginSuccess={setUser} />;
  }

  const handleConfirmBooking = async (skill, scheduledIso) => {
    setBookingLoading(true);
    setErrorBanner('');
    try {
      const res = await fetch(`${API}/api/sessions/book`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          skill_id: skill.id,
          learner_id: user.id,
          scheduled_at: scheduledIso,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorBanner(data.error || 'Booking failed.');
        return;
      }
      setSelectedSkill(null);
      setActiveTab('sessions');
      await refreshData(user);
    } finally {
      setBookingLoading(false);
    }
  };

  const handleToggleExamMode = async () => {
    const next = !examMode;
    setExamMode(next);
    await fetch(`${API}/api/users/${user.id}/exam-mode`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ enabled: next }),
    });
    await refreshData(user);
  };

  const handleOpenToastChat = () => {
    if (!toastNotification) return;
    setActiveTab('sessions');
    setAutoOpenSessionId(toastNotification.sessionId);
    setToastNotification(null);
  };

  return (
    <div className="min-h-screen flex bg-slate-50 relative">
      {/* Floating New Message Toast Notification */}
      {toastNotification && (
        <div className="fixed bottom-5 right-5 z-50 w-80 bg-slate-900 text-white rounded-xl shadow-2xl border border-slate-700 p-4 space-y-2">
          <div className="flex items-start justify-between gap-2">
            <div className="text-xs font-semibold text-blue-400 uppercase tracking-wide">
              💬 New Message • {toastNotification.skillTitle}
            </div>
            <button
              onClick={() => setToastNotification(null)}
              className="text-slate-400 hover:text-white text-sm leading-none"
            >
              &times;
            </button>
          </div>
          <p className="text-sm text-slate-100 line-clamp-2">
            <strong>{toastNotification.senderName}:</strong> {toastNotification.content}
          </p>
          <button
            onClick={handleOpenToastChat}
            className="w-full py-1.5 text-xs font-medium bg-blue-600 hover:bg-blue-700 text-white rounded-md transition"
          >
            View Chat
          </button>
        </div>
      )}

      <aside className="w-64 bg-slate-900 text-white p-6 flex flex-col justify-between shrink-0">
        <div>
          <div className="flex items-center gap-2 text-xl font-bold mb-8">
            <span>🎓</span>
            <span>EduSwap</span>
          </div>
          <nav className="space-y-2 text-sm">
            {[
              { id: 'explore', label: 'Explore Skills' },
              { id: 'sessions', label: `My Sessions (${sessions.length})`, badge: totalUnreadMessages },
              { id: 'wallet', label: 'Credit Wallet' },
              { id: 'profile', label: 'My Profile' },
            ].map((item) => (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-md font-medium transition ${
                  activeTab === item.id
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <span>{item.label}</span>
                {item.badge > 0 && (
                  <span className="px-2 py-0.5 text-xs font-bold bg-red-500 text-white rounded-full">
                    {item.badge}
                  </span>
                )}
              </button>
            ))}
          </nav>
        </div>

        <div className="space-y-4 pt-6 border-t border-slate-800">
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-300">
              Exam Mode: <strong>{examMode ? 'ON' : 'OFF'}</strong>
            </span>
            <button
              onClick={handleToggleExamMode}
              className={`w-10 h-5 rounded-full transition p-0.5 ${
                examMode ? 'bg-amber-500' : 'bg-slate-700'
              }`}
            >
              <div
                className={`w-4 h-4 rounded-full bg-white transition-transform ${
                  examMode ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>
          <button
            onClick={() => setUser(null)}
            className="text-xs text-slate-400 hover:text-white"
          >
            Sign out ({user.email})
          </button>
        </div>
      </aside>

      <div className="flex-1 flex flex-col">
        <header className="bg-white border-b border-slate-200 px-8 py-4 flex items-center justify-between gap-4">
          <input
            type="text"
            placeholder="Search: Python, Calculus, Guitar..."
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              if (activeTab !== 'explore') setActiveTab('explore');
            }}
            className="w-full max-w-md px-4 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
          <div className="flex items-center gap-4 shrink-0">
            <span className="text-sm text-slate-600 hidden sm:inline">{user.full_name}</span>
            <span className="px-4 py-1.5 rounded-full bg-slate-800 text-white text-sm font-medium">
              ⏳ {user.credit_balance}{' '}
              {user.credit_balance === 1 ? 'Credit' : 'Credits'}
            </span>
          </div>
        </header>

        <main className="p-8 flex-1 space-y-4">
          {errorBanner && (
            <div className="p-3 text-sm bg-red-50 text-red-700 border border-red-200 rounded-lg">
              {errorBanner}
            </div>
          )}

          {activeTab === 'explore' && (
            <ExploreGrid
              skills={skills}
              searchQuery={searchQuery}
              onSelectSkill={setSelectedSkill}
            />
          )}

          {activeTab === 'sessions' && (
            <SessionsView
              user={user}
              sessions={sessions}
              onRefresh={() => refreshData(user)}
              unreadBySession={unreadBySession}
              onMarkSessionRead={markSessionRead}
              autoOpenSessionId={autoOpenSessionId}
              onClearAutoOpen={() => setAutoOpenSessionId(null)}
            />
          )}

          {activeTab === 'wallet' && (
            <WalletView user={user} transactions={transactions} />
          )}

          {activeTab === 'profile' && (
            <ProfileView
              user={user}
              examMode={examMode}
              onSkillCreated={() => refreshData(user)}
            />
          )}
        </main>
      </div>

      <BookingModal
        skill={selectedSkill}
        userCredits={user.credit_balance}
        submitting={bookingLoading}
        onClose={() => setSelectedSkill(null)}
        onConfirmBooking={handleConfirmBooking}
      />
    </div>
  );
}
