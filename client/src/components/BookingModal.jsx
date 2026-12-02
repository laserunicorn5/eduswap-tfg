import React, { useState } from 'react';

const AVAILABLE_SLOTS = [
  'Tomorrow, 16:00',
  'Tomorrow, 18:00',
  'Thu Nov 26, 11:00',
  'Thu Nov 26, 17:00',
  'Fri Nov 27, 15:00',
];

export default function BookingModal({ skill, userCredits, onClose, onConfirmBooking }) {
  const [selectedSlot, setSelectedSlot] = useState(AVAILABLE_SLOTS[0]);

  if (!skill) return null;

  const hasEnoughCredits = userCredits >= 1;

  const handleConfirm = () => {
    if (!hasEnoughCredits) return;
    onConfirmBooking(skill, selectedSlot);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 px-4">
      <div className="w-full max-w-md bg-white rounded-xl shadow-xl border border-slate-200 p-6 space-y-5">
        <div className="flex items-start justify-between">
          <div>
            <h3 className="text-lg font-bold text-slate-900">{skill.title}</h3>
            <p className="text-sm text-slate-500">
              with {skill.tutor_name} (★ {skill.rating})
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

        {/* Time Slot Selection */}
        <div>
          <label className="block text-sm font-semibold text-slate-700 mb-2">
            Select a 1-Hour Slot
          </label>
          <div className="grid grid-cols-2 gap-2">
            {AVAILABLE_SLOTS.map((slot) => (
              <button
                key={slot}
                type="button"
                onClick={() => setSelectedSlot(slot)}
                className={`py-2 px-3 rounded-md text-xs font-medium border transition ${
                  selectedSlot === slot
                    ? 'bg-blue-600 text-white border-blue-600'
                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                }`}
              >
                {slot}
              </button>
            ))}
          </div>
        </div>

        {/* Escrow Warning or Insufficient Credits Alert */}
        {hasEnoughCredits ? (
          <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg text-xs text-blue-800">
            <strong>Escrow Notice:</strong> Requesting this session locks{' '}
            <strong>1 Time Credit</strong> in escrow. It is only released to the
            tutor after both of you confirm completion.
          </div>
        ) : (
          <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">
            <strong>Insufficient Credits (0 available):</strong> Offer a skill and
            teach a session to earn more Time Credits before booking.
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
            onClick={handleConfirm}
            disabled={!hasEnoughCredits}
            className="flex-1 py-2 px-4 text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700 disabled:bg-slate-300 disabled:cursor-not-allowed transition"
          >
            Request Session (1 Credit)
          </button>
        </div>
      </div>
    </div>
  );
}
