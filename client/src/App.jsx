import React, { useState } from 'react';
import LoginScreen from './components/LoginScreen';
import ExploreGrid from './components/ExploreGrid';
import BookingModal from './components/BookingModal';

const MOCK_SKILLS = [
  {
    id: 1,
    title: 'Python & Data Science',
    category: 'Programming',
    tutor_name: 'Marta G.',
    rating: '5.0',
    description: 'Pandas, NumPy, and data visualization help for university coursework.',
  },
  {
    id: 2,
    title: 'Acoustic Guitar Basics',
    category: 'Arts',
    tutor_name: 'Alex R.',
    rating: '4.8',
    description: 'Learn chords, strumming patterns, and your first songs from scratch.',
  },
  {
    id: 3,
    title: 'Calculus II & Linear Algebra',
    category: 'Mathematics',
    tutor_name: 'Carlos M.',
    rating: '4.9',
    description: 'Integrals, matrices, and exam prep with step-by-step exercises.',
  },
  {
    id: 4,
    title: 'React.js & Tailwind CSS',
    category: 'Programming',
    tutor_name: 'Elena V.',
    rating: '5.0',
    description: 'Build responsive SPAs, understand hooks, and structure clean components.',
  },
  {
    id: 5,
    title: 'Academic English Writing',
    category: 'Languages',
    tutor_name: 'Sofia L.',
    rating: '4.7',
    description: 'Proofreading and structuring essays, reports, and TFG abstracts.',
  },
  {
    id: 6,
    title: 'SQL & Relational Databases',
    category: 'Programming',
    tutor_name: 'David P.',
    rating: '4.9',
    description: 'PostgreSQL normalization, joins, indexes, and ACID transactions.',
  },
];

export default function App() {
  const [user, setUser] = useState(null);
  const [activeTab, setActiveTab] = useState('explore');
  const [searchQuery, setSearchQuery] = useState('');
  const [examMode, setExamMode] = useState(false);
  const [selectedSkill, setSelectedSkill] = useState(null);
  const [sessions, setSessions] = useState([]);

  // Quick dev bypass or real login
  if (!user) {
    return <LoginScreen onLoginSuccess={setUser} />;
  }

  const handleConfirmBooking = (skill, slot) => {
    const newSession = {
      id: Date.now(),
      skill_title: skill.title,
      tutor_name: skill.tutor_name,
      scheduled_at: slot,
      status: 'PENDING',
      escrow_status: 'ESCROW',
    };
    setSessions((prev) => [newSession, ...prev]);
    setUser((prev) => ({ ...prev, credit_balance: prev.credit_balance - 1 }));
    setSelectedSkill(null);
    setActiveTab('sessions');
  };

  return (
    <div className="min-h-screen flex bg-slate-50">
      {/* Left Sidebar */}
      <aside className="w-64 bg-slate-900 text-white p-6 flex flex-col justify-between shrink-0">
        <div>
          <div className="flex items-center gap-2 text-xl font-bold mb-8">
            <span>🎓</span>
            <span>EduSwap</span>
          </div>
          <nav className="space-y-2 text-sm">
            {[
              { id: 'explore', label: 'Explore Skills' },
              { id: 'sessions', label: `My Sessions (${sessions.length})` },
              { id: 'wallet', label: 'Credit Wallet' },
              { id: 'profile', label: 'My Profile' },
            ].map((item) => (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`w-full text-left px-3 py-2.5 rounded-md font-medium transition ${
                  activeTab === item.id
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>
        </div>

        {/* Bottom Exam Mode Toggle & Sign Out */}
        <div className="space-y-4 pt-6 border-t border-slate-800">
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-300">
              Exam Mode: <strong>{examMode ? 'ON' : 'OFF'}</strong>
            </span>
            <button
              onClick={() => setExamMode(!examMode)}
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

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col">
        {/* Top Header */}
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
            <span className="text-sm text-slate-600 hidden sm:inline">
              {user.full_name}
            </span>
            <span className="px-4 py-1.5 rounded-full bg-slate-800 text-white text-sm font-medium">
              ⏳ {user.credit_balance}{' '}
              {user.credit_balance === 1 ? 'Credit' : 'Credits'}
            </span>
          </div>
        </header>

        {/* Page Body */}
        <main className="p-8 flex-1">
          {activeTab === 'explore' && (
            <ExploreGrid
              skills={MOCK_SKILLS}
              searchQuery={searchQuery}
              onSelectSkill={setSelectedSkill}
            />
          )}

          {activeTab === 'sessions' && (
            <div className="space-y-4">
              <h2 className="text-lg font-bold text-slate-900 uppercase">
                My Sessions
              </h2>
              {sessions.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-slate-500">
                  No booked sessions yet. Go to Explore Skills to book your first session!
                </div>
              ) : (
                <div className="space-y-3">
                  {sessions.map((s) => (
                    <div
                      key={s.id}
                      className="bg-white border border-slate-200 rounded-xl p-5 flex items-center justify-between"
                    >
                      <div>
                        <h3 className="font-bold text-slate-900">{s.skill_title}</h3>
                        <p className="text-sm text-slate-500">
                          Tutor: {s.tutor_name} • {s.scheduled_at}
                        </p>
                      </div>
                      <span className="px-3 py-1 rounded-full text-xs font-semibold bg-amber-100 text-amber-800">
                        {s.status} • 1 Credit in {s.escrow_status}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'wallet' && (
            <div className="bg-white border border-slate-200 rounded-xl p-6">
              <h2 className="text-lg font-bold text-slate-900">Time Credit Wallet</h2>
              <p className="text-sm text-slate-600 mt-2">
                Current Available Balance: <strong>{user.credit_balance} Credits</strong>
              </p>
            </div>
          )}

          {activeTab === 'profile' && (
            <div className="bg-white border border-slate-200 rounded-xl p-6">
              <h2 className="text-lg font-bold text-slate-900">My Profile</h2>
              <p className="text-sm text-slate-600 mt-2">
                {user.full_name} ({user.email}) — Exam Mode is currently{' '}
                <strong>{examMode ? 'ON' : 'OFF'}</strong>.
              </p>
            </div>
          )}
        </main>
      </div>

      {/* Booking Modal */}
      <BookingModal
        skill={selectedSkill}
        userCredits={user.credit_balance}
        onClose={() => setSelectedSkill(null)}
        onConfirmBooking={handleConfirmBooking}
      />
    </div>
  );
}
