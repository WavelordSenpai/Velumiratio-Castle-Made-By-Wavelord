import React from 'react';
import type { BookCoverStyle } from '../types';

/**
 * Ornate Gold Gothic Blackletter "W" Monogram — matches the WaveLord / Velumiratio's Castle crest.
 */
export const GothicWMonogram: React.FC<{ className?: string; size?: number }> = ({
  className = '',
  size = 44,
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 100 100"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-label="WaveLord Gothic W Monogram"
  >
    <defs>
      <linearGradient id="goldLeafW" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#F8E7A6" />
        <stop offset="50%" stopColor="#D4AF37" />
        <stop offset="100%" stopColor="#8E6F1E" />
      </linearGradient>
    </defs>
    {/* Flourish curls */}
    <path
      d="M12 24 C18 14, 28 16, 26 26 C24 31, 18 30, 20 24"
      stroke="url(#goldLeafW)"
      strokeWidth="2.2"
      strokeLinecap="round"
    />
    <path
      d="M88 22 C82 14, 72 16, 74 26 C76 31, 82 30, 80 24"
      stroke="url(#goldLeafW)"
      strokeWidth="2.2"
      strokeLinecap="round"
    />
    {/* Left upright gothic stroke */}
    <path
      d="M19 23 L26 17 L32 23 L32 67 L41 77 L34 83 L22 70 L22 28 Z"
      fill="url(#goldLeafW)"
      stroke="#3B2B08"
      strokeWidth="1.2"
    />
    {/* Center gothic pillar */}
    <path
      d="M44 21 L50 14 L56 21 L56 64 L50 75 L44 64 Z"
      fill="url(#goldLeafW)"
      stroke="#3B2B08"
      strokeWidth="1.2"
    />
    {/* Right upright gothic stroke */}
    <path
      d="M68 23 L74 17 L81 23 L81 70 L66 83 L59 77 L68 67 Z"
      fill="url(#goldLeafW)"
      stroke="#3B2B08"
      strokeWidth="1.2"
    />
    {/* Connecting gothic chevrons */}
    <path
      d="M32 65 L47 78 L50 73 L35 60 Z M68 65 L53 78 L50 73 L65 60 Z"
      fill="url(#goldLeafW)"
    />
    {/* Top crossbar & diamond accent */}
    <path d="M35 39 H65" stroke="url(#goldLeafW)" strokeWidth="2.4" strokeLinecap="round" />
    <polygon points="50,42 54,50 50,58 46,50" fill="#0A0A0A" stroke="url(#goldLeafW)" strokeWidth="1.6" />
    {/* Bottom flourish */}
    <path
      d="M30 85 Q50 93 70 85"
      stroke="url(#goldLeafW)"
      strokeWidth="1.8"
      strokeLinecap="round"
    />
  </svg>
);

/**
 * Tiny gold gothic castle etching sketch for the bottom of book covers & headers.
 */
export const TinyCastleSketch: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg
    viewBox="0 0 120 44"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <path
      d="M12 40 H108 M22 40 V24 L27 14 L32 24 V40 M42 40 V18 L48 6 L54 18 V40 M66 40 V18 L72 6 L78 18 V40 M88 40 V24 L93 14 L98 24 V40 M32 30 H42 M54 27 H66 M78 30 H88 M56 40 V31 C56 28.5 64 28.5 64 31 V40"
      stroke="#D4AF37"
      strokeWidth="1.35"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path d="M48 2 V6 M72 2 V6 M60 12 L60 22 M55 17 H65" stroke="#D4AF37" strokeWidth="1.1" strokeLinecap="round" />
  </svg>
);

const RavenMotif: React.FC = () => (
  <svg viewBox="0 0 80 46" className="w-14 h-9 mx-auto text-[#D4AF37]" fill="none" aria-hidden="true">
    <path
      d="M14 35 C22 28, 30 16, 42 13 C48 11, 53 12, 57 15 L66 14 L58 19 C56 26, 48 33, 35 37 L24 41 L28 35 L14 35 Z"
      fill="rgba(212,175,55,0.22)"
      stroke="#D4AF37"
      strokeWidth="1.4"
      strokeLinejoin="round"
    />
    <circle cx="52" cy="15" r="1.4" fill="#D4AF37" />
    <path d="M8 38 H72" stroke="#D4AF37" strokeWidth="0.9" strokeOpacity="0.6" />
  </svg>
);

const HeartEyeMotif: React.FC = () => (
  <svg viewBox="0 0 80 48" className="w-14 h-9 mx-auto text-[#D4AF37]" fill="none" aria-hidden="true">
    {/* Stylized anatomical gothic heart + watching eye */}
    <path
      d="M40 42 C24 31, 18 22, 22 14 C25 8, 34 8, 40 15 C46 8, 55 8, 58 14 C62 22, 56 31, 40 42 Z"
      fill="rgba(139,30,42,0.32)"
      stroke="#D4AF37"
      strokeWidth="1.4"
    />
    <path
      d="M27 23 Q40 14 53 23 Q40 32 27 23 Z"
      fill="#0A0A0A"
      stroke="#D4AF37"
      strokeWidth="1.3"
    />
    <circle cx="40" cy="23" r="3.4" fill="#D4AF37" />
    <circle cx="40" cy="23" r="1.4" fill="#0A0A0A" />
  </svg>
);

interface BookCoverCardProps {
  title: string;
  author: string;
  cover: BookCoverStyle;
  coverImageUrl?: string;
  customCover?: 'wavelord-poetry';
  compact?: boolean;
}

export const BookCoverArt: React.FC<BookCoverCardProps> = ({
  title,
  author,
  cover,
  coverImageUrl,
  customCover,
  compact = false,
}) => {
  if (customCover === 'wavelord-poetry') {
    return (
      <div
        className={`relative w-full h-full rounded-r-md rounded-l-sm border border-[#D4AF37]/80 shadow-2xl overflow-hidden flex flex-col justify-between items-center text-center select-none ${
          compact ? 'p-2.5' : 'p-4'
        }`}
        style={{
          background: '#040A14',
          boxShadow:
            'inset 10px 0 20px rgba(0,0,0,0.82), inset 0 0 32px rgba(0,0,0,0.58), 0 14px 30px rgba(0,0,0,0.75)',
        }}
      >
        <img
          src="/assets/covers/wavelord_poetry_epic.jpg"
          alt="Wave Lord Poetry engraved gothic castle and waves cover"
          className="absolute inset-0 w-full h-full object-cover pointer-events-none"
          style={{ filter: 'brightness(0.84) contrast(1.08)' }}
        />
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'linear-gradient(180deg, rgba(4,10,20,0.74) 0%, rgba(4,10,20,0.22) 28%, rgba(4,10,20,0.62) 56%, rgba(4,10,20,0.86) 100%)',
          }}
        />
        <div className="absolute inset-y-0 left-2 w-px bg-[#D4AF37]/35 pointer-events-none" />

        <p
          className={`relative z-10 tracking-[0.2em] uppercase text-[#FCEBA8] font-semibold ${
            compact ? 'text-[6.5px] pt-1' : 'text-[8px] pt-1.5'
          }`}
          style={{ textShadow: '0 2px 6px rgba(0,0,0,0.95)' }}
        >
          Velumiratio Edition · MMXXV
        </p>

        <div
          className="relative z-10 flex flex-col items-center my-auto w-full px-1.5 py-2 rounded-lg"
          style={{
            background:
              'radial-gradient(ellipse at center, rgba(4,10,20,0.70) 0%, rgba(4,10,20,0.18) 76%, transparent 100%)',
          }}
        >
          <h3
            className={`font-serif-display font-extrabold tracking-[0.1em] leading-tight ${
              compact ? 'text-[14px]' : 'text-xl sm:text-2xl'
            }`}
            style={{
              background: 'linear-gradient(180deg, #FFF6CC 0%, #E7C458 46%, #B5851A 78%, #F6DD86 100%)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
              filter: 'drop-shadow(0 2px 2px rgba(0,0,0,0.95)) drop-shadow(0 0 10px rgba(212,175,55,0.45))',
            }}
          >
            WAVE LORD
            <br />
            POETRY
          </h3>

          <div
            className="w-14 h-px my-1.5"
            style={{ background: 'linear-gradient(90deg, transparent, #F6DD86, transparent)' }}
          />

          <div className="space-y-1">
            <div className={compact ? 'text-[7px] leading-tight' : 'text-[9px] leading-tight'}>
              <span
                className="font-bold tracking-[0.16em] text-[#FCEBA8] uppercase block"
                style={{ textShadow: '0 2px 5px rgba(0,0,0,0.98)' }}
              >
                Dominus Undarum
              </span>
              <span
                className="italic text-[#9FDDF0]"
                style={{ textShadow: '0 1px 4px rgba(0,0,0,0.98)' }}
              >
                Lord of the Waves
              </span>
            </div>
            <div className={compact ? 'text-[7px] leading-tight' : 'text-[9px] leading-tight'}>
              <span
                className="font-bold tracking-[0.16em] text-[#FCEBA8] uppercase block"
                style={{ textShadow: '0 2px 5px rgba(0,0,0,0.98)' }}
              >
                Carmina Undarum
              </span>
              <span
                className="italic text-[#9FDDF0]"
                style={{ textShadow: '0 1px 4px rgba(0,0,0,0.98)' }}
              >
                Songs of the Waves
              </span>
            </div>
          </div>
        </div>

        <div className="relative z-10 w-full pb-1">
          <div
            className="w-16 h-px mx-auto mb-1"
            style={{ background: 'linear-gradient(90deg, transparent, #D4AF37, transparent)' }}
          />
          <p
            className={`text-[#FFF2C6] font-bold tracking-[0.08em] ${
              compact ? 'text-[7.5px]' : 'text-[10px]'
            }`}
            style={{ textShadow: '0 2px 5px rgba(0,0,0,0.98)' }}
          >
            Viresh Singh / Wavelord™
          </p>
        </div>
      </div>
    );
  }
  const leatherBg =
    cover.leatherType === 'blood-red-leather'
      ? 'bg-gradient-to-br from-[#3D0D14] via-[#24070B] to-[#120406]'
      : cover.leatherType === 'dark-wood-leather'
      ? 'bg-gradient-to-br from-[#231710] via-[#120D09] to-[#080605]'
      : 'bg-gradient-to-br from-[#171615] via-[#0D0C0B] to-[#050505]';

  if (coverImageUrl) {
    return (
      <div
        className={`relative w-full h-full ${leatherBg} rounded-r-md rounded-l-sm border border-[#D4AF37]/55 shadow-2xl overflow-hidden select-none`}
        style={{
          boxShadow:
            'inset 8px 0 16px rgba(0,0,0,0.45), 0 14px 28px rgba(0,0,0,0.65)',
        }}
      >
        <img
          src={coverImageUrl}
          alt={`${title} by ${author}`}
          loading="lazy"
          className="w-full h-full object-cover"
        />
        {/* Subtle left spine binding crease & gold frame accent */}
        <div
          className="absolute inset-y-0 left-0 w-4 pointer-events-none"
          style={{
            background:
              'linear-gradient(90deg, rgba(0,0,0,0.52) 0%, rgba(0,0,0,0.16) 45%, rgba(255,255,255,0.08) 65%, rgba(0,0,0,0) 100%)',
          }}
        />
        <div className="absolute inset-1.5 border border-[#D4AF37]/35 pointer-events-none rounded-[2px]" />
      </div>
    );
  }

  return (
    <div
      className={`relative w-full h-full ${leatherBg} rounded-r-md rounded-l-sm border border-[#D4AF37]/50 shadow-2xl overflow-hidden flex flex-col justify-between select-none ${
        compact ? 'p-3' : 'p-5'
      }`}
      style={{
        boxShadow:
          'inset 10px 0 18px rgba(0,0,0,0.75), inset 0 0 28px rgba(0,0,0,0.6), 0 14px 28px rgba(0,0,0,0.65)',
      }}
    >
      {/* Spine ridge line */}
      <div className="absolute inset-y-0 left-2.5 w-px bg-[#D4AF37]/25 pointer-events-none" />
      {/* Inner gold ornamental frame */}
      <div className="absolute inset-2 border border-[#D4AF37]/40 pointer-events-none rounded-[2px]" />
      <div className="absolute inset-3 border border-[#D4AF37]/15 pointer-events-none" />

      {/* 1. TOP: Fancy Gold Gothic W Monogram */}
      <div className="relative z-10 flex flex-col items-center pt-1">
        <GothicWMonogram size={compact ? 34 : 46} />
      </div>

      {/* 2 & 3. MIDDLE: Book Title & Author Name */}
      <div className="relative z-10 text-center px-2 my-auto space-y-2">
        {cover.motif === 'raven' && <RavenMotif />}
        {cover.motif === 'heart-eye' && <HeartEyeMotif />}
        <h3
          className={`font-serif-display font-bold tracking-wide text-[#EBD078] leading-tight ${
            compact ? 'text-base' : 'text-xl sm:text-2xl'
          }`}
          style={{ textWrap: 'balance' }}
        >
          {title}
        </h3>
        <div className="w-10 h-px bg-[#D4AF37]/50 mx-auto" />
        <p className={`text-[#D8CEBE] tracking-wider ${compact ? 'text-[11px]' : 'text-xs sm:text-sm'}`}>
          {author}
        </p>
      </div>

      {/* 4. BOTTOM: "Velumiratio's Castle Library" + Tiny Castle Sketch */}
      <div className="relative z-10 flex flex-col items-center pb-0.5 gap-1">
        <TinyCastleSketch className={compact ? 'w-16 h-6 opacity-80' : 'w-20 h-7 opacity-85'} />
        <p className="text-[9px] tracking-[0.14em] text-[#D4AF37]/85 uppercase text-center leading-tight">
          Velumiratio&apos;s Castle Library
        </p>
      </div>
    </div>
  );
};
