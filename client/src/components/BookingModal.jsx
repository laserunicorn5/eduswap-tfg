import React, { useMemo, useState } from 'react';

function buildUpcomingSlots() {
  const now = new Date();
  const offsets = [
    { label: 'In 6 hours (Late cancel <24h test)', hours: 6 },
    { label: 'In 2 days at 16:00', days: 2, hour: 16 },
    { label: 'In 3 days at 18:00', days: 3, hour: 18 },
    { label: 'In 4 days at 11:00', days: 4, hour: 11 },
  ];

  return offsets.map((o) => {
    const d = new Date(now);
    if (o.hours) {
      d.setHours(d.getHours() + o.hours, 0, 0, 0);
    } else {
      d.setDate(d.getDate() + o.days);
      d.setHours(o.hour, 0, 0, 0);
    }
    return { label: o.label, iso: d.toISOString() };
  });
}

export default function BookingModal({
  skill,
  userCredits,
  onClose,
  onConfirmBooking,
  submitting,
}) {
  const slots = useMemo(() => buildUpcomingSlots(), []);
  const [selectedIso, setSelectedIso] = useState(slots[1].iso);

  if (!skill) return null;

  const hasEnoughCredits = userCredits >= 1;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 px-4">
      <div className="w-full max-w-md bg-white rounded-xl shadow-xl border border-slate-200 p-6 space-y-5">
        <div className="flex items-start justify-between">
          <div>
            <h3 className="text-lg font-bold text-slate-900">{skill.title}</h3>
            <p className="text-sm text-slate-500">
              with {skill.tutor_name} (★ {skill.rating || '5.0'})
            </p>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 text-xl leading-none"
          >
            &times;
          </button>
        </div>

        <p className="text-sm text-slate-600">{skill.description}</p>

        <div>
          <label className="block text-sm font-semibold text-slate-700 mb-2">
            Select a 1-Hour Slot
          </label>
          <div className="grid grid-cols-1 gap-2">
            {slots.map((slot) => (
              <button
                key={slot.iso}
                type="button"
                onClick={() => setSelectedIso(slot.iso)}
                className={`py-2 px-3 rounded-md text-xs font-medium border text-left transition ${
                  selectedIso === slot.iso
                    ? 'bg-blue-600 text-white border-blue-600'
                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                }`}
              >
                {slot.label}
              </button>
            ))}
          </div>
        </div>

        {hasEnoughCredits ? (
          <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg text-xs text-blue-800">
            <strong>Escrow Notice:</strong> Requesting this session locks{' '}
            <strong>1 Time Credit</strong> in escrow until both participants confirm completion.
          </div>
        ) : (
          <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">
            <strong>Insufficient Credits (0 available):</strong> Offer a skill in
            My Profile and teach a session to earn more credits.
          </div>
        )}

        <div className="flex gap-3 pt-2">
          <button
            onClick={onClose}
            className="flex-1 py-2 px-4 text-sm font-medium text-slate-700 bg-slate-100 rounded-md hover:bg-slate-200 transition"
          >
            Cancel
          </button>
          <button
            onClick={() => onConfirmBooking(skill, selectedIso)}
            disabled={!hasEnoughCredits || submitting}
            className="flex-1 py-2 px-4 text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700 disabled:bg-slate-300 disabled:cursor-not-allowed transition"
          >
            {submitting ? 'Booking...' : 'Request Session (1 Credit)'}
          </button>
        </div>
      </div>
    </div>
  );
}
