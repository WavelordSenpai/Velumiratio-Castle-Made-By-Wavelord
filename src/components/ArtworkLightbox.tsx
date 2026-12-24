import React, { useEffect, useState } from 'react';
import { Gift, X } from 'lucide-react';
import type { VireshArtwork } from '../data/vireshArtworks';

interface ArtworkLightboxProps {
  artwork: VireshArtwork | null;
  isAdmin: boolean;
  /** When true, plays a brief birthday present unwrapping reveal before showing the artwork */
  unwrapReveal?: boolean;
  onClose: () => void;
}

export const ArtworkLightbox: React.FC<ArtworkLightboxProps> = ({
  artwork,
  isAdmin,
  unwrapReveal = false,
  onClose,
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const [revealed, setRevealed] = useState(!unwrapReveal);

  useEffect(() => {
    setImgFailed(false);
    if (!artwork) return;
    if (!unwrapReveal) {
      setRevealed(true);
      return;
    }
    setRevealed(false);
    const timer = window.setTimeout(() => setRevealed(true), 850);
    return () => window.clearTimeout(timer);
  }, [artwork, unwrapReveal]);

  if (!isAdmin || !artwork) return null;

  return (
    <div
      className="fixed inset-0 z-[95] bg-black/88 flex items-center justify-center p-3 sm:p-6"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={artwork.title}
    >
      <div
        className="relative w-full max-w-3xl max-h-[92vh] bg-[#100D0B] border border-[#D4AF37]/50 rounded-2xl shadow-2xl overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 sm:px-5 py-3 bg-[#0A0807] border-b border-[#D4AF37]/25 shrink-0">
          <div className="min-w-0">
            <h3 className="font-serif-display text-lg sm:text-xl text-[#F5EFE4] truncate">
              {revealed ? artwork.title : 'Unwrapping Birthday Present…'}
            </h3>
            <p className="text-[11px] text-[#EBD078]">
              {revealed ? artwork.caption : 'A drawing from Viresh is inside'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[38px] min-w-[38px] rounded-xl bg-[#1C1713] border border-[#D4AF37]/30 text-[#EAE2D3] flex items-center justify-center hover:border-[#D4AF37]"
            aria-label="Close artwork"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body — full uncropped image preserving exact aspect ratio, zero filters/watermarks */}
        <div className="flex-1 min-h-[260px] max-h-[76vh] bg-[#0B0908] flex items-center justify-center p-3 sm:p-5 overflow-auto">
          {!revealed ? (
            <button
              type="button"
              onClick={() => setRevealed(true)}
              className="flex flex-col items-center gap-4 p-8 text-center"
            >
              <div className="relative w-28 h-28 flex items-center justify-center">
                {/* Animated gift lid lifting off */}
                <div className="absolute top-2 w-24 h-7 rounded-md bg-[#E11D48] border-2 border-[#D4AF37] -translate-y-4 -rotate-6 transition-transform duration-700 flex items-center justify-center">
                  <div className="w-5 h-full bg-[#D4AF37]" />
                </div>
                <div className="absolute bottom-2 w-22 h-18 rounded-lg bg-[#BE123C] border-2 border-[#D4AF37] flex items-center justify-center shadow-[0_0_32px_rgba(212,175,55,0.45)]">
                  <div className="w-5 h-full bg-[#D4AF37]" />
                  <Gift className="absolute w-7 h-7 text-[#FFF7E6]" />
                </div>
              </div>
              <p className="text-xs font-medium text-[#EBD078]">Opening gift…</p>
            </button>
          ) : imgFailed ? (
            <div className="py-12 px-6 text-center space-y-2">
              <p className="text-sm font-medium text-[#F5EFE4]">Artwork coming soon</p>
              <p className="text-xs text-[#9E9484]">{artwork.caption}</p>
            </div>
          ) : (
            <div className="bg-[#F5EFE4] p-2 sm:p-3 rounded-xl shadow-xl border-2 border-[#D4AF37]/60 max-w-full max-h-full flex items-center justify-center">
              <img
                src={artwork.src}
                alt={artwork.title}
                onError={() => setImgFailed(true)}
                className="block max-w-full max-h-[64vh] w-auto h-auto object-contain"
              />
            </div>
          )}
        </div>

        {/* Footer caption */}
        <div className="px-4 py-2.5 bg-[#0A0807] border-t border-white/10 flex items-center justify-between gap-2 text-[11px] text-[#CFC5B6] shrink-0">
          <span>
            Artwork {artwork.order} · {artwork.caption}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1 rounded-lg bg-[#1D1813] border border-[#D4AF37]/30 text-[#F3DFA0] hover:border-[#D4AF37]"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
