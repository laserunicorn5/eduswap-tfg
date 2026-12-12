import React from 'react';

export default function WalletView({ user, transactions }) {
  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-6 flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold text-slate-900">Time Credit Wallet</h2>
          <p className="text-sm text-slate-500">
            1 Hour Taught = 1 Time Credit Earned
          </p>
        </div>
        <div className="text-2xl font-bold text-blue-700 bg-blue-50 px-5 py-2.5 rounded-xl border border-blue-200">
          ⏳ {user.credit_balance} {user.credit_balance === 1 ? 'Credit' : 'Credits'}
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 font-bold text-slate-800 text-sm uppercase">
          Transaction Ledger
        </div>
        {transactions.length === 0 ? (
          <div className="p-6 text-sm text-slate-500">
            No credit transactions yet. Your initial 1 introductory credit was allocated on onboarding.
          </div>
        ) : (
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-slate-600 text-xs uppercase">
              <tr>
                <th className="px-6 py-3">Skill</th>
                <th className="px-6 py-3">From → To</th>
                <th className="px-6 py-3">Amount</th>
                <th className="px-6 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {transactions.map((tx) => (
                <tr key={tx.id}>
                  <td className="px-6 py-3 font-medium text-slate-900">{tx.skill_title}</td>
                  <td className="px-6 py-3 text-slate-600">
                    {tx.from_name} → {tx.to_name}
                  </td>
                  <td className="px-6 py-3 font-semibold">{tx.amount} Credit</td>
                  <td className="px-6 py-3">
                    <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-800">
                      {tx.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
