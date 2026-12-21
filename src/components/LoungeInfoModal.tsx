import React from 'react';
import { Flame, GlassWater, MapPin, Scissors, Sparkles, Tag, X } from 'lucide-react';
import type { LoungeModalPayload } from '../data/loungeCatalog';

interface LoungeInfoModalProps {
  payload: LoungeModalPayload | null;
  onClose: () => void;
}

export const LoungeInfoModal: React.FC<LoungeInfoModalProps> = ({ payload, onClose }) => {
  if (!payload) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/78 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl bg-[#100D0B] border border-[#D4AF37]/50 shadow-2xl overflow-hidden animate-page-turn"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 px-5 py-4 bg-[#0A0807] border-b border-[#D4AF37]/25">
          <div className="min-w-0">
            <p className="text-[10px] uppercase tracking-[0.18em] text-[#D4AF37] mb-1">
              {payload.kind === 'cigar'
                ? 'Velumiratio Humidor Reserve'
                : payload.kind === 'bottle'
                  ? `Castle Mini Bar · ${payload.data.category}`
                  : 'Cigar Lounge Accessory'}
            </p>
            <h2 className="font-serif-display text-2xl text-[#F5EFE4] font-semibold leading-tight">
              {payload.kind === 'cigar'
                ? payload.data.brand
                : payload.kind === 'bottle'
                  ? payload.data.name
                  : payload.title}
            </h2>
            {payload.kind === 'cigar' && (
              <p className="text-xs text-[#CFC5B6] mt-0.5">{payload.data.name}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[38px] min-w-[38px] rounded-xl bg-[#1C1713] border border-[#D4AF37]/30 text-[#EAE2D3] flex items-center justify-center hover:border-[#D4AF37] shrink-0"
            aria-label="Close info card"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4">
          {payload.kind === 'cigar' && (
            <>
              <div className="flex flex-wrap items-center gap-2">
                {payload.data.favouriteTag && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#3A020D] border border-[#D4AF37]/50 text-[11px] font-semibold text-[#F5E3A8]">
                    <Sparkles className="w-3 h-3" />
                    {payload.data.favouriteTag}
                  </span>
                )}
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#1A1512] border border-[#D4AF37]/30 text-[11px] font-semibold text-[#EBD078]">
                  <Flame className="w-3 h-3" />
                  {payload.data.strength}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div className="rounded-xl bg-[#171310] border border-white/10 p-3">
                  <p className="text-[10px] uppercase tracking-[0.14em] text-[#D4AF37] flex items-center gap-1">
                    <MapPin className="w-3 h-3" />
                    Origin
                  </p>
                  <p className="text-[#EAE2D3] mt-1 font-medium">{payload.data.origin}</p>
                </div>
                <div className="rounded-xl bg-[#171310] border border-white/10 p-3">
                  <p className="text-[10px] uppercase tracking-[0.14em] text-[#D4AF37]">
                    Size / Ring Gauge
                  </p>
                  <p className="text-[#EAE2D3] mt-1 font-medium">
                    {payload.data.size} · {payload.data.ringGauge} RG
                  </p>
                </div>
              </div>

              <div className="rounded-xl bg-[#171310] border border-white/10 p-3">
                <p className="text-[10px] uppercase tracking-[0.14em] text-[#D4AF37] mb-1.5">
                  Flavour Notes
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {payload.data.flavourNotes.map((note) => (
                    <span
                      key={note}
                      className="px-2 py-0.5 rounded-md bg-[#231B15] border border-[#D4AF37]/25 text-[11px] text-[#EFE6D4]"
                    >
                      {note}
                    </span>
                  ))}
                </div>
              </div>

              <div className="rounded-xl bg-[#171310] border border-[#D4AF37]/25 p-3">
                <p className="text-[10px] uppercase tracking-[0.14em] text-[#D4AF37] flex items-center gap-1">
                  <Tag className="w-3 h-3" />
                  Typical Public Price
                </p>
                <p className="text-sm text-[#F5E3A8] font-semibold mt-1">
                  {payload.data.typicalPrice}
                </p>
              </div>

              <p className="text-xs leading-relaxed text-[#CFC5B6]">{payload.data.description}</p>
            </>
          )}

          {payload.kind === 'bottle' && (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#1A1512] border border-[#D4AF37]/30 text-[11px] font-semibold text-[#EBD078]">
                  <GlassWater className="w-3 h-3" />
                  {payload.data.type}
                </span>
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#1A1512] border border-white/15 text-[11px] font-medium text-[#EAE2D3]">
                  {payload.data.abv}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div className="rounded-xl bg-[#171310] border border-white/10 p-3">
                  <p className="text-[10px] uppercase tracking-[0.14em] text-[#D4AF37] flex items-center gap-1">
                    <MapPin className="w-3 h-3" />
                    Origin
                  </p>
                  <p className="text-[#EAE2D3] mt-1 font-medium">{payload.data.origin}</p>
                </div>
                <div className="rounded-xl bg-[#171310] border border-[#D4AF37]/25 p-3">
                  <p className="text-[10px] uppercase tracking-[0.14em] text-[#D4AF37] flex items-center gap-1">
                    <Tag className="w-3 h-3" />
                    Typical Price
                  </p>
                  <p className="text-[#F5E3A8] mt-1 font-semibold">{payload.data.typicalPrice}</p>
                </div>
              </div>

              <p className="text-xs leading-relaxed text-[#CFC5B6]">{payload.data.description}</p>
              <p className="text-[10px] text-[#9E9484] italic">
                Display & public tasting info only.
              </p>
            </>
          )}

          {payload.kind === 'cutter' && (
            <>
              <div className="flex items-center gap-2 rounded-xl bg-[#1A1512] border border-[#D4AF37]/35 px-3.5 py-2.5 text-xs font-semibold text-[#F5E3A8]">
                <Scissors className="w-4 h-4 text-[#D4AF37] shrink-0" />
                <span>{payload.tagline}</span>
              </div>
              <p className="text-xs leading-relaxed text-[#CFC5B6]">{payload.description}</p>
              <div className="rounded-xl bg-[#171310] border border-white/10 p-3">
                <p className="text-[10px] uppercase tracking-[0.14em] text-[#D4AF37] mb-1">
                  Quick Tip
                </p>
                <p className="text-xs text-[#EAE2D3]">{payload.tip}</p>
              </div>
            </>
          )}

          <button
            type="button"
            onClick={onClose}
            className="w-full min-h-[42px] rounded-xl bg-[#D4AF37] text-[#0A0A0A] text-xs font-semibold hover:bg-[#E5C454] transition"
          >
            {payload.kind === 'cigar' ? 'Return Cigar to Humidor' : 'Close'}
          </button>
        </div>
      </div>
    </div>
  );
};
