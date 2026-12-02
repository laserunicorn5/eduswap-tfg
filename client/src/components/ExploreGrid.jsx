import React, { useState } from 'react';

const CATEGORIES = ['All', 'Programming', 'Mathematics', 'Languages', 'Arts'];

export default function ExploreGrid({ skills, searchQuery, onSelectSkill }) {
  const [selectedCategory, setSelectedCategory] = useState('All');

  const filteredSkills = skills.filter((skill) => {
    const matchesCategory =
      selectedCategory === 'All' || skill.category === selectedCategory;
    const matchesSearch =
      skill.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      skill.tutor_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      skill.category.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-bold text-slate-900 tracking-wide uppercase">
          Explore Skills
        </h2>
        {/* Category Filter Pills */}
        <div className="flex flex-wrap gap-2 mt-3">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`px-4 py-1.5 rounded-full text-sm font-medium transition ${
                selectedCategory === cat
                  ? 'bg-slate-800 text-white'
                  : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* 3-Column Skill Cards Grid */}
      {filteredSkills.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-slate-500">
          No skills match your search. Try another keyword or category.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredSkills.map((skill) => (
            <div
              key={skill.id}
              className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 flex flex-col justify-between hover:shadow-md transition"
            >
              <div>
                <span className="inline-block text-xs font-medium text-blue-700 bg-blue-50 px-2.5 py-0.5 rounded-full mb-2">
                  {skill.category}
                </span>
                <h3 className="text-base font-bold text-slate-900">
                  {skill.title}
                </h3>
                <p className="text-sm text-slate-500 mt-1">
                  Tutor: <span className="font-medium text-slate-700">{skill.tutor_name}</span>{' '}
                  <span className="text-amber-500 font-semibold">★ {skill.rating}</span>
                </p>
                <p className="text-xs text-slate-500 mt-2 line-clamp-2">
                  {skill.description}
                </p>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100 space-y-3">
                <div className="text-sm font-semibold text-slate-800">
                  1 Credit / hr
                </div>
                <button
                  onClick={() => onSelectSkill(skill)}
                  className="w-full py-2 px-4 text-sm font-medium text-blue-700 bg-white border border-blue-600 rounded-md hover:bg-blue-600 hover:text-white transition"
                >
                  Book Session
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
