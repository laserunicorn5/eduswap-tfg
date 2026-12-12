import React, { useCallback, useEffect, useState } from 'react';

const API = 'http://localhost:5000';

export default function SessionsView({
  user,
  sessions,
  onRefresh,
  unreadBySession = {},
  onMarkSessionRead,
  autoOpenSessionId,
  onClearAutoOpen,
}) {
  const [openChatId, setOpenChatId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [newMessage, setNewMessage] = useState('');
  const [feedback, setFeedback] = useState('');

  const fetchChatMessages = useCallback(
    async (sessionId) => {
      const res = await fetch(`${API}/api/sessions/${sessionId}/messages`);
      const data = await res.json();
      const loaded = data.messages || [];
      setMessages(loaded);
      if (onMarkSessionRead) {
        onMarkSessionRead(sessionId);
      }
    },
    [onMarkSessionRead]
  );

  // Open chat automatically if triggered from a toast notification
  useEffect(() => {
    if (autoOpenSessionId) {
      setOpenChatId(autoOpenSessionId);
      fetchChatMessages(autoOpenSessionId);
      if (onClearAutoOpen) onClearAutoOpen();
    }
  }, [autoOpenSessionId, fetchChatMessages, onClearAutoOpen]);

  // Keep open chat synced when new messages arrive via background polling
  useEffect(() => {
    if (openChatId && (unreadBySession[openChatId] || 0) > 0) {
      fetchChatMessages(openChatId);
    }
  }, [openChatId, unreadBySession, fetchChatMessages]);

  const runAction = async (url, body, successMsg) => {
    setFeedback('');
    const res = await fetch(`${API}${url}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    if (!res.ok) {
      setFeedback(`Error: ${data.error}`);
      return;
    }
    setFeedback(successMsg);
    onRefresh();
  };

  const handleDeleteSession = async (sessionId) => {
    if (!window.confirm('Permanently delete this canceled session?')) return;
    setFeedback('');
    const res = await fetch(`${API}/api/sessions/${sessionId}?user_id=${user.id}`, {
      method: 'DELETE',
    });
    const data = await res.json();
    if (!res.ok) {
      setFeedback(`Error: ${data.error}`);
      return;
    }
    if (openChatId === sessionId) setOpenChatId(null);
    setFeedback('Canceled session deleted.');
    onRefresh();
  };

  const toggleChat = async (sessionId) => {
    if (openChatId === sessionId) {
      setOpenChatId(null);
      return;
    }
    setOpenChatId(sessionId);
    await fetchChatMessages(sessionId);
  };

  const handleSendMessage = async (e, sessionId) => {
    e.preventDefault();
    if (!newMessage.trim()) return;
    await fetch(`${API}/api/sessions/${sessionId}/messages`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sender_id: user.id, content: newMessage }),
    });
    setNewMessage('');
    await fetchChatMessages(sessionId);
  };

  return (
    <div className="space-y-5">
      <h2 className="text-lg font-bold text-slate-900 uppercase">My Sessions</h2>

      {feedback && (
        <div className="p-3 text-sm bg-blue-50 text-blue-800 border border-blue-200 rounded-lg">
          {feedback}
        </div>
      )}

      {sessions.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-slate-500">
          No sessions yet. Book a skill from Explore Skills to test the escrow flow.
        </div>
      ) : (
        <div className="space-y-4">
          {sessions.map((s) => {
            const isTutor = Number(user.id) === Number(s.tutor_id);
            const alreadyConfirmed = isTutor ? s.tutor_confirmed : s.learner_confirmed;
            const unreadCount = unreadBySession[s.id] || 0;

            return (
              <div
                key={s.id}
                className="bg-white border border-slate-200 rounded-xl p-5 space-y-4 shadow-sm"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="font-bold text-slate-900">{s.skill_title}</h3>
                    <p className="text-sm text-slate-500">
                      Role: <strong>{isTutor ? 'Tutor' : 'Learner'}</strong> •{' '}
                      {isTutor ? `Learner: ${s.learner_name}` : `Tutor: ${s.tutor_name}`} •{' '}
                      {new Date(s.scheduled_at).toLocaleString()}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <span className="px-3 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-800">
                      Session: {s.status}
                    </span>
                    <span className="px-3 py-1 rounded-full text-xs font-semibold bg-amber-100 text-amber-800">
                      Credit: {s.escrow_status}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100">
                  {s.status === 'PENDING' && isTutor && (
                    <button
                      onClick={() =>
                        runAction(
                          `/api/sessions/${s.id}/accept`,
                          { tutor_id: user.id },
                          'Session accepted! Chat channel unlocked.'
                        )
                      }
                      className="px-3 py-1.5 text-xs font-medium text-white bg-emerald-600 rounded-md hover:bg-emerald-700"
                    >
                      Accept Request
                    </button>
                  )}

                  {s.status === 'ACCEPTED' && !alreadyConfirmed && (
                    <button
                      onClick={() =>
                        runAction(
                          `/api/sessions/${s.id}/confirm`,
                          { user_id: user.id },
                          'Completion confirmed!'
                        )
                      }
                      className="px-3 py-1.5 text-xs font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700"
                    >
                      ✓ Confirm Completion
                    </button>
                  )}

                  {s.status === 'ACCEPTED' && alreadyConfirmed && (
                    <span className="px-3 py-1.5 text-xs font-medium text-emerald-700 bg-emerald-50 rounded-md">
                      ✓ Waiting for other participant to confirm
                    </span>
                  )}

                  {['PENDING', 'ACCEPTED'].includes(s.status) && (
                    <button
                      onClick={() =>
                        runAction(
                          `/api/sessions/${s.id}/cancel`,
                          { user_id: user.id },
                          'Session canceled and escrow updated.'
                        )
                      }
                      className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 rounded-md hover:bg-slate-200"
                    >
                      Cancel Session
                    </button>
                  )}

                  {s.status === 'ACCEPTED' && (
                    <button
                      onClick={() =>
                        runAction(
                          `/api/sessions/${s.id}/dispute`,
                          {},
                          'Dispute opened. Credit is FROZEN pending Admin review.'
                        )
                      }
                      className="px-3 py-1.5 text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-md hover:bg-red-100"
                    >
                      ! Report Issue / No-Show
                    </button>
                  )}

                  {s.status === 'CANCELED' && s.escrow_status === 'REFUNDED' && (
                    <button
                      onClick={() => handleDeleteSession(s.id)}
                      className="px-3 py-1.5 text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-md hover:bg-red-100"
                    >
                      Delete Session
                    </button>
                  )}

                  {['ACCEPTED', 'DISPUTED', 'COMPLETED'].includes(s.status) && (
                    <button
                      onClick={() => toggleChat(s.id)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md ml-auto flex items-center gap-2 transition ${
                        unreadCount > 0
                          ? 'bg-red-600 text-white hover:bg-red-700'
                          : 'text-blue-700 bg-blue-50 hover:bg-blue-100'
                      }`}
                    >
                      <span>{openChatId === s.id ? 'Hide Chat' : 'Open Session Chat'}</span>
                      {unreadCount > 0 && (
                        <span className="px-1.5 py-0.5 text-[11px] font-bold bg-white text-red-600 rounded-full">
                          {unreadCount} new
                        </span>
                      )}
                    </button>
                  )}
                </div>

                {openChatId === s.id && (
                  <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-3">
                    <div className="max-h-48 overflow-y-auto space-y-2 text-sm">
                      {messages.length === 0 ? (
                        <p className="text-xs text-slate-400">No messages yet.</p>
                      ) : (
                        messages.map((m) => (
                          <div key={m.id} className="bg-white p-2.5 rounded border border-slate-200">
                            <span className="font-semibold text-slate-800 text-xs">
                              {m.sender_name}:
                            </span>{' '}
                            <span className="text-slate-700">{m.content}</span>
                          </div>
                        ))
                      )}
                    </div>
                    <form
                      onSubmit={(e) => handleSendMessage(e, s.id)}
                      className="flex gap-2"
                    >
                      <input
                        type="text"
                        value={newMessage}
                        onChange={(e) => setNewMessage(e.target.value)}
                        placeholder="Write a message or share meeting link..."
                        className="flex-1 px-3 py-1.5 text-sm border border-slate-300 rounded-md bg-white"
                      />
                      <button
                        type="submit"
                        className="px-4 py-1.5 text-xs font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700"
                      >
                        Send
                      </button>
                    </form>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
