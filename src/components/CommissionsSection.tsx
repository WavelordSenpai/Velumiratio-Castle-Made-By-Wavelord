import React, { useState } from 'react';
import { CheckCircle2, Mail, Upload } from 'lucide-react';
import type { CommissionEntry } from '../types';
import { ADMIN_EMAILS } from '../data/catalog';

interface CommissionsSectionProps {
  commissions: CommissionEntry[];
  onAddCommission: (c: CommissionEntry) => void;
  craftPhotoSrc: string;
}

const STAGES: CommissionEntry['stage'][] = ['Queued', 'Crafting', 'Polishing', 'Ready'];

export const CommissionsSection: React.FC<CommissionsSectionProps> = ({
  commissions,
  onAddCommission,
  craftPhotoSrc,
}) => {
  const [name, setName] = useState('');
  const [requestType, setRequestType] = useState('Pen Commission — Bespoke Turning');
  const [budgetOrDate, setBudgetOrDate] = useState('');
  const [notes, setNotes] = useState('');
  const [refPhotoName, setRefPhotoName] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const entry: CommissionEntry = {
      id: `comm-${Date.now()}`,
      name: name.trim(),
      requestType,
      budgetOrDate: budgetOrDate.trim() || 'Flexible',
      notes: notes.trim() || 'Standard artisan specification.',
      stage: 'Queued',
      createdAt: new Date().toLocaleDateString(),
    };
    onAddCommission(entry);
    setSubmitted(true);
    setName('');
    setBudgetOrDate('');
    setNotes('');
    setRefPhotoName(null);
  };

  const mailtoDraft = `mailto:${ADMIN_EMAILS.join(',')}?subject=${encodeURIComponent(
    "Velumiratio's Castle — Pen Commission Inquiry"
  )}&body=${encodeURIComponent(
    `Hello Velumiratio Pen Studio,\n\nName: ${name || '(Your Name)'}\nCommission: ${requestType}\nBudget / Target Date: ${budgetOrDate}\nNotes: ${notes}`
  )}`;

  return (
    <section className="max-w-6xl mx-auto px-4 sm:px-6 py-10 space-y-10">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        <div className="lg:col-span-5 rounded-2xl overflow-hidden border border-[#D4AF37]/25 bg-[#12100E] flex flex-col">
          <div className="relative flex-1 min-h-[260px]">
            <img
              src={craftPhotoSrc}
              alt="Velumiratio Pen Studio Trinidadian workbench"
              className="w-full h-full object-cover"
              referrerPolicy="no-referrer"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0A0A0A] via-black/30 to-transparent" />
            <div className="absolute bottom-4 left-4 right-4">
              <p className="text-xs uppercase tracking-[0.16em] text-[#D4AF37]">
                Port of Spain Atelier
              </p>
              <h2 className="font-serif-display text-3xl text-[#F7F1E6] font-semibold mt-0.5">
                Bespoke Commissions
              </h2>
            </div>
          </div>
          <div className="p-5 text-xs text-[#C7BCAE] leading-relaxed">
            Each pen has its own imperfections. No two are exactly alike. Choose your timber, ebonite, or lacquer tone, nib grind, and cap finial engraving.
          </div>
        </div>

        <div className="lg:col-span-7 bg-[#12100E] border border-[#D4AF37]/25 rounded-2xl p-5 sm:p-6">
          <h3 className="font-serif-display text-2xl text-[#F5EFE4] font-semibold mb-4">
            Commission Request
          </h3>

          {submitted && (
            <div className="mb-4 bg-[#191510] border border-[#D4AF37]/50 rounded-xl p-4 flex items-start gap-2.5 text-xs text-[#F3DFA0]">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">Thank you! Message @velumiratio on Instagram to confirm.</p>
                <p className="text-[#C7BCAE] mt-0.5">
                  Your request is queued in the Commission Tracker below.
                </p>
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs text-[#A99E8D] mb-1">Your Name</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Full name"
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-[#0A0A0A] border border-white/15 text-sm text-[#F5EFE4] focus:outline-none focus:border-[#D4AF37]"
                />
              </div>

              <div>
                <label className="block text-xs text-[#A99E8D] mb-1">I Want</label>
                <select
                  value={requestType}
                  onChange={(e) => setRequestType(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-[#0A0A0A] border border-white/15 text-sm text-[#F5EFE4]"
                >
                  <option>Pen Commission — Bespoke Turning</option>
                  <option>Ombre Claire Custom Nib Grind</option>
                  <option>Literary Heirloom Gift Set</option>
                  <option>Restoration &amp; Nib Tuning</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs text-[#A99E8D] mb-1">Budget (TTD) / Target Date</label>
              <input
                type="text"
                value={budgetOrDate}
                onChange={(e) => setBudgetOrDate(e.target.value)}
                placeholder="e.g. $2,200 TTD · December Gift"
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-[#0A0A0A] border border-white/15 text-sm text-[#F5EFE4] focus:outline-none focus:border-[#D4AF37]"
              />
            </div>

            <div>
              <label className="block text-xs text-[#A99E8D] mb-1">Message &amp; Preferences</label>
              <textarea
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Preferred wood/lacquer hue, gold or silver nib, engraving monogram..."
                className="w-full px-3.5 py-2 rounded-xl bg-[#0A0A0A] border border-white/15 text-sm text-[#F5EFE4] focus:outline-none focus:border-[#D4AF37]"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <label className="min-h-[42px] px-3.5 py-2 rounded-xl bg-[#1A1612] border border-[#D4AF37]/30 text-xs text-[#EAE2D3] flex items-center gap-2 cursor-pointer hover:border-[#D4AF37]">
                <Upload className="w-3.5 h-3.5 text-[#D4AF37]" />
                <span>{refPhotoName ? `Attached: ${refPhotoName}` : 'Upload Reference Photo'}</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => setRefPhotoName(e.target.files?.[0]?.name || null)}
                  className="hidden"
                />
              </label>

              <div className="flex flex-wrap gap-2">
                <a
                  href={mailtoDraft}
                  className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#1B1713] border border-white/15 text-xs text-[#EAE2D3] flex items-center gap-1.5 hover:border-[#D4AF37]"
                >
                  <Mail className="w-3.5 h-3.5 text-[#D4AF37]" />
                  <span>Email Admins</span>
                </a>
                <button
                  type="submit"
                  className="min-h-[44px] px-5 py-2 rounded-xl bg-[#D4AF37] text-[#0A0A0A] font-semibold text-xs hover:bg-[#E7C658]"
                >
                  Submit Commission
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>

      {/* Live Commission Tracker */}
      <div className="bg-[#12100E] border border-[#D4AF37]/25 rounded-2xl p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-serif-display text-2xl text-[#F5EFE4]">Commission Tracker</h3>
          <span className="text-xs text-[#A99E8D]">Queued → Crafting → Polishing → Ready</span>
        </div>

        <div className="space-y-3">
          {commissions.map((c) => {
            const stageIdx = STAGES.indexOf(c.stage);
            return (
              <div
                key={c.id}
                className="bg-[#171411] border border-white/10 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <p className="text-sm font-medium text-[#F5EFE4]">
                    {c.name} · <span className="text-[#D4AF37]">{c.requestType}</span>
                  </p>
                  <p className="text-xs text-[#9E9484] mt-0.5">
                    {c.budgetOrDate} · {c.createdAt}
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  {STAGES.map((st, idx) => (
                    <span
                      key={st}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-medium ${
                        idx <= stageIdx
                          ? 'bg-[#D4AF37]/20 text-[#F2DF9F] border border-[#D4AF37]/40'
                          : 'bg-[#0E0C0A] text-[#766E62] border border-white/5'
                      }`}
                    >
                      {st}
                    </span>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
