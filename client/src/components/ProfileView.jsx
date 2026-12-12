import React, { useCallback, useEffect, useState } from 'react';

const API = 'http://localhost:5000';
const CATEGORIES = ['Programming', 'Mathematics', 'Languages', 'Arts'];

export default function ProfileView({ user, examMode, onSkillCreated }) {
  const [mySkills, setMySkills] = useState([]);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [description, setDescription] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // Inline edit state
  const [editingId, setEditingId] = useState(null);
  const [editTitle, setEditTitle] = useState('');
  const [editCategory, setEditCategory] = useState(CATEGORIES[0]);
  const [editDescription, setEditDescription] = useState('');

  const loadMySkills = useCallback(async () => {
    const res = await fetch(`${API}/api/skills/user/${user.id}`);
    const data = await res.json();
    setMySkills(data.skills || []);
  }, [user.id]);

  useEffect(() => {
    loadMySkills();
  }, [loadMySkills, examMode]);

  const handleCreateSkill = async (e) => {
    e.preventDefault();
    setStatusMsg('');
    setErrorMsg('');

    const res = await fetch(`${API}/api/skills`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tutor_id: user.id,
        title,
        category,
        description,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErrorMsg(data.error || 'Failed to publish skill.');
      return;
    }

    setTitle('');
    setDescription('');
    setStatusMsg('Skill published to Explore Skills!');
    await loadMySkills();
    onSkillCreated();
  };

  const startEditing = (skill) => {
    setEditingId(skill.id);
    setEditTitle(skill.title);
    setEditCategory(skill.category);
    setEditDescription(skill.description);
    setStatusMsg('');
    setErrorMsg('');
  };

  const handleSaveEdit = async (e, skillId) => {
    e.preventDefault();
    setStatusMsg('');
    setErrorMsg('');

    const res = await fetch(`${API}/api/skills/${skillId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tutor_id: user.id,
        title: editTitle,
        category: editCategory,
        description: editDescription,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErrorMsg(data.error || 'Failed to update skill.');
      return;
    }

    setEditingId(null);
    setStatusMsg('Skill updated successfully.');
    await loadMySkills();
    onSkillCreated();
  };

  const handleToggleActive = async (skill) => {
    setStatusMsg('');
    setErrorMsg('');

    const res = await fetch(`${API}/api/skills/${skill.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tutor_id: user.id,
        is_active: !skill.is_active,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErrorMsg(data.error || 'Failed to update skill visibility.');
      return;
    }

    setStatusMsg(skill.is_active ? 'Skill paused (hidden from Explore).' : 'Skill reactivated!');
    await loadMySkills();
    onSkillCreated();
  };

  const handleDeleteSkill = async (skillId) => {
    if (!window.confirm('Delete this skill offering?')) return;
    setStatusMsg('');
    setErrorMsg('');

    const res = await fetch(`${API}/api/skills/${skillId}?tutor_id=${user.id}`, {
      method: 'DELETE',
    });
    const data = await res.json();
    if (!res.ok) {
      setErrorMsg(data.error || 'Failed to delete skill.');
      return;
    }

    if (editingId === skillId) setEditingId(null);
    setStatusMsg(data.message || 'Skill removed.');
    await loadMySkills();
    onSkillCreated();
  };

  return (
    <div className="max-w-3xl space-y-6">
      {/* Profile Header */}
      <div className="bg-white border border-slate-200 rounded-xl p-6">
        <h2 className="text-lg font-bold text-slate-900">My Profile</h2>
        <p className="text-sm text-slate-600 mt-1">
          {user.full_name} ({user.email}) • Role: <strong>{user.role}</strong>
        </p>
        <p className="text-xs text-slate-500 mt-1">
          Exam Mode: <strong>{examMode ? 'ON (All Skills Hidden)' : 'OFF (Active Skills Visible)'}</strong>
        </p>
      </div>

      {statusMsg && (
        <div className="p-3 text-sm bg-emerald-50 text-emerald-800 border border-emerald-200 rounded-lg">
          {statusMsg}
        </div>
      )}

      {errorMsg && (
        <div className="p-3 text-sm bg-red-50 text-red-700 border border-red-200 rounded-lg">
          {errorMsg}
        </div>
      )}

      {/* Manage Existing Skills */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <h3 className="text-base font-bold text-slate-900">
          My Offered Skills ({mySkills.length})
        </h3>

        {mySkills.length === 0 ? (
          <p className="text-sm text-slate-500">
            You haven&apos;t offered any skills yet. Publish one below to start earning Time Credits.
          </p>
        ) : (
          <div className="space-y-3">
            {mySkills.map((skill) => (
              <div
                key={skill.id}
                className="border border-slate-200 rounded-lg p-4 space-y-3 bg-slate-50/50"
              >
                {editingId === skill.id ? (
                  <form onSubmit={(e) => handleSaveEdit(e, skill.id)} className="space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-slate-700">Title</label>
                        <input
                          type="text"
                          value={editTitle}
                          onChange={(e) => setEditTitle(e.target.value)}
                          required
                          className="mt-1 w-full px-3 py-1.5 text-sm border border-slate-300 rounded-md bg-white"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700">Category</label>
                        <select
                          value={editCategory}
                          onChange={(e) => setEditCategory(e.target.value)}
                          className="mt-1 w-full px-3 py-1.5 text-sm border border-slate-300 rounded-md bg-white"
                        >
                          {CATEGORIES.map((c) => (
                            <option key={c} value={c}>{c}</option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-700">Description</label>
                      <textarea
                        rows={2}
                        value={editDescription}
                        onChange={(e) => setEditDescription(e.target.value)}
                        required
                        className="mt-1 w-full px-3 py-1.5 text-sm border border-slate-300 rounded-md bg-white"
                      />
                    </div>

                    <div className="flex gap-2">
                      <button
                        type="submit"
                        className="px-3 py-1.5 text-xs font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700"
                      >
                        Save Changes
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-200 rounded-md hover:bg-slate-300"
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                ) : (
                  <>
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="font-bold text-slate-900 text-sm">{skill.title}</h4>
                          <span className="text-xs font-medium text-blue-700 bg-blue-50 px-2 py-0.5 rounded-full">
                            {skill.category}
                          </span>
                          <span
                            className={`text-xs font-semibold px-2 py-0.5 rounded-full ${
                              skill.is_active
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {skill.is_active ? 'Active' : 'Paused'}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 mt-1">{skill.description}</p>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        <button
                          onClick={() => startEditing(skill)}
                          className="px-2.5 py-1 text-xs font-medium text-blue-700 bg-blue-50 border border-blue-200 rounded-md hover:bg-blue-100"
                        >
                          Edit
                        </button>
                        <button
                          onClick={() => handleToggleActive(skill)}
                          className="px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-100"
                        >
                          {skill.is_active ? 'Pause' : 'Activate'}
                        </button>
                        <button
                          onClick={() => handleDeleteSkill(skill.id)}
                          className="px-2.5 py-1 text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-md hover:bg-red-100"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  </>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Create New Skill Form */}
      <form
        onSubmit={handleCreateSkill}
        className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
      >
        <h3 className="text-base font-bold text-slate-900">Offer a New Skill</h3>

        <div>
          <label className="block text-sm font-medium text-slate-700">Skill Title</label>
          <input
            type="text"
            placeholder="e.g., JavaScript & Node.js Mentoring"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
            className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700">Category</label>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
          >
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700">Description</label>
          <textarea
            rows={3}
            placeholder="What will students learn in this 1-hour session?"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            required
            className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
          />
        </div>

        <button
          type="submit"
          className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700"
        >
          Publish Skill
        </button>
      </form>
    </div>
  );
}
