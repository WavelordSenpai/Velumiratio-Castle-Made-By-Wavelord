import React from 'react';
import type { BellsSymbolId, BoostScrollType } from './bellsMath';

interface SymbolProps {
  symbol: BellsSymbolId;
  coinMultiplier?: number;
  boostType?: BoostScrollType;
  bonusAddedValue?: number;
  bet?: number;
  className?: string;
}

const BOOST_SHORT: Record<BoostScrollType, string> = {
  reels: '5×4',
  credits: '+CR',
  spins4: '4 SPN',
};

const BOOST_LABEL: Record<BoostScrollType, string> = {
  reels: 'REELS',
  credits: 'CREDIT',
  spins4: '4 SPIN',
};

/**
 * 100% Original Medieval Pen Shop SVG Symbols
 * Palette: Antique Gold (#D4AF37 / #F3D97E), Obsidian (#111014), Royal Purple (#7C3AED), Teal (#14B8A6 / #2DD4BF)
 * Zero fruits · Zero casino stock icons · Crisp at small reel sizes
 */
export const BellsSymbolIcon: React.FC<SymbolProps> = ({
  symbol,
  coinMultiplier,
  boostType,
  bonusAddedValue = 0,
  bet = 1,
  className = 'w-full h-full',
}) => {
  const gold = '#D4AF37';
  const goldLight = '#F8E39A';
  const teal = '#14B8A6';
  const tealGlow = '#5EEAD4';
  const purple = '#7C3AED';
  const purpleLight = '#C4B5FD';
  const obsidian = '#17151A';

  const renderGlyph = () => {
    switch (symbol) {
      case 'quill':
        return (
          <svg viewBox="0 0 64 64" className={className} aria-label="Quill">
            <path
              d="M49 9C36 12 22 24 15 44l4 4c20-7 32-21 35-34-1-3-2-4-5-5z"
              fill={teal}
              fillOpacity="0.88"
              stroke={gold}
              strokeWidth="2.4"
              strokeLinejoin="round"
            />
            <path d="M12 54L46 16" stroke={goldLight} strokeWidth="2.5" strokeLinecap="round" />
            <path d="M22 36l6-1M28 28l7-1M35 21l6-1" stroke={goldLight} strokeWidth="1.4" strokeLinecap="round" />
            <circle cx="12" cy="54" r="2.2" fill={goldLight} />
          </svg>
        );

      case 'ink-bottle':
        return (
          <svg viewBox="0 0 64 64" className={className} aria-label="Ink Bottle">
            <rect x="24" y="10" width="16" height="9" rx="2" fill={obsidian} stroke={gold} strokeWidth="2.2" />
            <path
              d="M25 19h14l4 8c5 2 8 6 8 12v10a6 6 0 0 1-6 6H19a6 6 0 0 1-6-6V39c0-6 3-10 8-12l4-8z"
              fill={purple}
              fillOpacity="0.85"
              stroke={gold}
              strokeWidth="2.4"
              strokeLinejoin="round"
            />
            <rect x="19" y="34" width="26" height="14" rx="2.5" fill="#F2E4C8" stroke={gold} strokeWidth="1.8" />
            <path d="M24 41h16" stroke={obsidian} strokeWidth="2" strokeLinecap="round" />
            <circle cx="32" cy="27" r="2.4" fill={tealGlow} />
          </svg>
        );

      case 'scroll':
        return (
          <svg viewBox="0 0 64 64" className={className} aria-label="Parchment Scroll">
            <rect x="16" y="12" width="32" height="40" rx="3" fill="#EFE0BE" stroke={gold} strokeWidth="2.4" />
            <rect x="11" y="9" width="42" height="8" rx="4" fill={obsidian} stroke={gold} strokeWidth="2.2" />
            <rect x="11" y="47" width="42" height="8" rx="4" fill={obsidian} stroke={gold} strokeWidth="2.2" />
            <path d="M23 25h18M23 32h18M23 39h11" stroke={purple} strokeWidth="2.4" strokeLinecap="round" />
            <circle cx="40" cy="40" r="3" fill={teal} stroke={gold} strokeWidth="1.2" />
          </svg>
        );

      case 'wax-seal':
        return (
          <svg viewBox="0 0 64 64" className={className} aria-label="Wax Seal">
            <path
              d="M32 8c5 0 9 3 13 3s7 4 8 9 4 8 3 13-3 8-4 13-6 7-11 8-8 3-13 2-9-3-12-7-6-8-5-13 2-9 3-13 6-7 10-8 4-7 8-7z"
              fill={purple}
              stroke={gold}
              strokeWidth="2.4"
            />
            <circle cx="32" cy="32" r="14" fill={obsidian} stroke={goldLight} strokeWidth="2" />
            <path d="M24 26l4 13 4-9 4 9 4-13" fill="none" stroke={goldLight} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        );

      case 'candle':
        return (
          <svg viewBox="0 0 64 64" className={className} aria-label="Castle Candle">
            <path
              d="M32 7c5 6 7 11 4 16-2 3-6 3-8 0-3-5-1-10 4-16z"
              fill={goldLight}
              stroke={gold}
              strokeWidth="1.6"
            />
            <path d="M32 14c2 3 2.5 5 1 7-1 1-2 1-3 0-1-2-1-4 2-7z" fill={tealGlow} />
            <rect x="24" y="25" width="16" height="24" rx="2" fill="#EAE0C8" stroke={gold} strokeWidth="2.2" />
            <path d="M24 31c3 2 5 0 8 2s5 0 8-2" fill="none" stroke={teal} strokeWidth="2" />
            <path d="M16 50h32l-3 6H19l-3-6z" fill={obsidian} stroke={gold} strokeWidth="2.2" />
          </svg>
        );

      case 'pen-silver':
        return (
          <svg viewBox="0 0 64 64" className={className} aria-label="Silver Fountain Pen">
            <g transform="rotate(-42 32 32)">
              <rect x="26" y="7" width="12" height="32" rx="4" fill="#CBD5E1" stroke={gold} strokeWidth="2.2" />
              <rect x="26" y="34" width="12" height="5" fill={obsidian} stroke={gold} strokeWidth="1.6" />
              <path d="M26 39h12l-6 18-6-18z" fill="#E2E8F0" stroke={gold} strokeWidth="2" strokeLinejoin="round" />
              <line x1="32" y1="42" x2="32" y2="55" stroke={obsidian} strokeWidth="1.5" />
              <circle cx="32" cy="45" r="2" fill={teal} />
            </g>
          </svg>
        );

      case 'pen-gold':
        return (
          <svg viewBox="0 0 64 64" className={className} aria-label="Gold Fountain Pen">
            <g transform="rotate(-42 32 32)">
              <rect x="25" y="7" width="14" height="31" rx="4" fill={obsidian} stroke={gold} strokeWidth="2.4" />
              <rect x="25" y="16" width="14" height="4" fill={gold} />
              <rect x="25" y="33" width="14" height="5" fill={goldLight} />
              <path d="M25 38h14l-7 19-7-19z" fill={gold} stroke={goldLight} strokeWidth="1.8" strokeLinejoin="round" />
              <line x1="32" y1="41" x2="32" y2="55" stroke={obsidian} strokeWidth="1.6" />
              <circle cx="32" cy="45" r="2" fill={purple} />
            </g>
          </svg>
        );

      case 'ink-pot':
        return (
          <svg viewBox="0 0 64 64" className={className} aria-label="Crystal Ink Pot">
            <polygon points="22,12 42,12 46,21 18,21" fill={gold} stroke={goldLight} strokeWidth="1.6" />
            <polygon
              points="18,21 46,21 54,36 46,54 18,54 10,36"
              fill={teal}
              fillOpacity="0.88"
              stroke={gold}
              strokeWidth="2.4"
              strokeLinejoin="round"
            />
            <polygon points="22,25 32,25 27,48 16,36" fill={tealGlow} fillOpacity="0.32" />
            <circle cx="32" cy="38" r="7" fill={obsidian} stroke={goldLight} strokeWidth="2" />
            <circle cx="32" cy="38" r="3" fill={purpleLight} />
          </svg>
        );

      case 'castle-tower':
        return (
          <svg viewBox="0 0 64 64" className={className} aria-label="Castle Tower">
            <path
              d="M18 11h6v6h5v-6h6v6h5v-6h6v13l-4 4v26H22V28l-4-4V11z"
              fill={obsidian}
              stroke={gold}
              strokeWidth="2.4"
              strokeLinejoin="round"
            />
            <rect x="27" y="29" width="10" height="10" rx="5" fill={teal} stroke={goldLight} strokeWidth="1.6" />
            <path d="M26 54V43a6 6 0 0 1 12 0v11" fill={purple} stroke={gold} strokeWidth="2" />
            <path d="M14 54h36" stroke={goldLight} strokeWidth="3" strokeLinecap="round" />
          </svg>
        );

      case 'crown':
        return (
          <svg viewBox="0 0 64 64" className={className} aria-label="Royal Crown">
            <path
              d="M9 46L13 18l11 12 8-17 8 17 11-12 4 28H9z"
              fill={gold}
              stroke={goldLight}
              strokeWidth="2.4"
              strokeLinejoin="round"
            />
            <rect x="11" y="46" width="42" height="8" rx="3" fill={obsidian} stroke={gold} strokeWidth="2.2" />
            <circle cx="32" cy="36" r="4.5" fill={teal} stroke={goldLight} strokeWidth="1.6" />
            <circle cx="20" cy="40" r="3.2" fill={purple} stroke={goldLight} strokeWidth="1.2" />
            <circle cx="44" cy="40" r="3.2" fill={purple} stroke={goldLight} strokeWidth="1.2" />
          </svg>
        );

      case 'gem':
        return (
          <svg viewBox="0 0 64 64" className={className} aria-label="Teal Gemstone">
            <polygon
              points="18,14 46,14 56,28 32,54 8,28"
              fill={teal}
              stroke={gold}
              strokeWidth="2.6"
              strokeLinejoin="round"
            />
            <polygon points="18,14 32,28 8,28" fill={tealGlow} fillOpacity="0.48" />
            <polygon points="46,14 56,28 32,28" fill="#0F766E" fillOpacity="0.65" />
            <polygon points="24,14 40,14 42,28 22,28" fill={tealGlow} fillOpacity="0.25" />
            <path d="M8 28h48M32 28v26M22 28l10 26M42 28L32 54" stroke={goldLight} strokeWidth="1.4" opacity="0.85" />
          </svg>
        );

      case 'limited-pen':
        return (
          <svg viewBox="0 0 64 64" className={className} aria-label="Limited Edition Gold Pen">
            <circle cx="32" cy="32" r="24" fill={purple} fillOpacity="0.22" stroke={gold} strokeWidth="1.6" strokeDasharray="4 3" />
            <g transform="rotate(-40 32 32)">
              <rect x="24" y="6" width="16" height="32" rx="5" fill={gold} stroke={goldLight} strokeWidth="2.2" />
              <rect x="24" y="17" width="16" height="5" fill={obsidian} />
              <rect x="24" y="25" width="16" height="4" fill={teal} />
              <path d="M24 38h16l-8 20-8-20z" fill={goldLight} stroke={obsidian} strokeWidth="1.8" strokeLinejoin="round" />
              <circle cx="32" cy="46" r="2.6" fill={teal} stroke={obsidian} strokeWidth="1.2" />
            </g>
            <path d="M50 12l2 5 5 2-5 2-2 5-2-5-5-2 5-2 2-5z" fill={goldLight} />
          </svg>
        );

      case 'bell-teal':
        return (
          <svg viewBox="0 0 64 64" className={className} aria-label="Teal Bell GRAND">
            <circle cx="32" cy="32" r="27" fill={teal} fillOpacity="0.22" />
            <circle cx="32" cy="11" r="4.5" fill={goldLight} stroke={obsidian} strokeWidth="1.6" />
            <path
              d="M32 14c-11 0-17 9-17 21v8l-5 6h44l-5-6v-8c0-12-6-21-17-21z"
              fill={teal}
              stroke={goldLight}
              strokeWidth="2.8"
              strokeLinejoin="round"
            />
            <path d="M22 26c1-5 5-8 10-8" fill="none" stroke={tealGlow} strokeWidth="2.6" strokeLinecap="round" opacity="0.85" />
            <circle cx="32" cy="52" r="5" fill={goldLight} stroke={obsidian} strokeWidth="1.6" />
            <text x="32" y="42" textAnchor="middle" fill="#062825" fontSize="9.5" fontWeight="900" fontFamily="sans-serif">
              GRAND
            </text>
          </svg>
        );

      case 'bell-gold':
        return (
          <svg viewBox="0 0 64 64" className={className} aria-label="Gold Bell MAJOR">
            <circle cx="32" cy="32" r="27" fill={gold} fillOpacity="0.22" />
            <circle cx="32" cy="11" r="4.5" fill={goldLight} stroke={obsidian} strokeWidth="1.6" />
            <path
              d="M32 14c-11 0-17 9-17 21v8l-5 6h44l-5-6v-8c0-12-6-21-17-21z"
              fill={gold}
              stroke="#FFF4C2"
              strokeWidth="2.8"
              strokeLinejoin="round"
            />
            <path d="M22 26c1-5 5-8 10-8" fill="none" stroke="#FFF9DE" strokeWidth="2.6" strokeLinecap="round" opacity="0.85" />
            <circle cx="32" cy="52" r="5" fill="#FFF4C2" stroke={obsidian} strokeWidth="1.6" />
            <text x="32" y="42" textAnchor="middle" fill="#2A1C03" fontSize="9.5" fontWeight="900" fontFamily="sans-serif">
              MAJOR
            </text>
          </svg>
        );

      case 'bell-purple':
        return (
          <svg viewBox="0 0 64 64" className={className} aria-label="Purple Bell MINOR">
            <circle cx="32" cy="32" r="27" fill={purple} fillOpacity="0.24" />
            <circle cx="32" cy="11" r="4.5" fill={goldLight} stroke={obsidian} strokeWidth="1.6" />
            <path
              d="M32 14c-11 0-17 9-17 21v8l-5 6h44l-5-6v-8c0-12-6-21-17-21z"
              fill={purple}
              stroke={gold}
              strokeWidth="2.8"
              strokeLinejoin="round"
            />
            <path d="M22 26c1-5 5-8 10-8" fill="none" stroke={purpleLight} strokeWidth="2.4" strokeLinecap="round" opacity="0.85" />
            <circle cx="32" cy="52" r="5" fill={goldLight} stroke={obsidian} strokeWidth="1.6" />
            <text x="32" y="42" textAnchor="middle" fill="#F8F3FF" fontSize="9.5" fontWeight="900" fontFamily="sans-serif">
              MINOR
            </text>
          </svg>
        );

      case 'bell-black':
        return (
          <svg viewBox="0 0 64 64" className={className} aria-label="Black Bell MINI">
            <circle cx="32" cy="32" r="27" fill="#000000" fillOpacity="0.35" />
            <circle cx="32" cy="11" r="4.5" fill={gold} stroke="#000" strokeWidth="1.4" />
            <path
              d="M32 14c-11 0-17 9-17 21v8l-5 6h44l-5-6v-8c0-12-6-21-17-21z"
              fill={obsidian}
              stroke={gold}
              strokeWidth="2.8"
              strokeLinejoin="round"
            />
            <path d="M22 26c1-5 5-8 10-8" fill="none" stroke={goldLight} strokeWidth="2" strokeLinecap="round" opacity="0.6" />
            <circle cx="32" cy="52" r="5" fill={gold} stroke="#000" strokeWidth="1.4" />
            <text x="32" y="42" textAnchor="middle" fill={goldLight} fontSize="10.5" fontWeight="900" fontFamily="sans-serif">
              MINI
            </text>
          </svg>
        );

      case 'bell-coin': {
        const displayVal = Math.round((coinMultiplier || 1) * bet + bonusAddedValue);
        return (
          <svg viewBox="0 0 64 64" className={className} aria-label={`Gold Coin Bell ${displayVal}`}>
            <circle cx="32" cy="11" r="4" fill={goldLight} stroke={obsidian} strokeWidth="1.5" />
            <path
              d="M32 14c-11 0-17 9-17 21v8l-5 6h44l-5-6v-8c0-12-6-21-17-21z"
              fill="#B4831D"
              stroke={goldLight}
              strokeWidth="2.6"
              strokeLinejoin="round"
            />
            <circle cx="32" cy="36" r="13.5" fill="#F6DC84" stroke={obsidian} strokeWidth="1.8" />
            <text
              x="32"
              y="40.5"
              textAnchor="middle"
              fill="#1E1404"
              fontSize={displayVal >= 100 ? '11' : '13'}
              fontWeight="900"
              fontFamily="monospace"
            >
              {displayVal}
            </text>
            <circle cx="32" cy="52" r="4.5" fill={goldLight} stroke={obsidian} strokeWidth="1.5" />
          </svg>
        );
      }

      case 'bell-scroll': {
        const b = boostType || 'reels';
        return (
          <svg viewBox="0 0 64 64" className={className} aria-label={`Boost Scroll ${BOOST_LABEL[b]}`}>
            <rect x="13" y="12" width="38" height="40" rx="4" fill="#F4E5C2" stroke={teal} strokeWidth="3" />
            <rect x="9" y="8" width="46" height="9" rx="4.5" fill={purple} stroke={gold} strokeWidth="2.2" />
            <rect x="9" y="47" width="46" height="9" rx="4.5" fill={purple} stroke={gold} strokeWidth="2.2" />
            <text x="32" y="30" textAnchor="middle" fill={obsidian} fontSize="8.5" fontWeight="900" fontFamily="sans-serif">
              BOOST
            </text>
            <text x="32" y="42" textAnchor="middle" fill="#0F766E" fontSize="11" fontWeight="900" fontFamily="monospace">
              {BOOST_SHORT[b]}
            </text>
          </svg>
        );
      }
    }
  };

  return (
    <div className="relative w-full h-full flex items-center justify-center">
      {renderGlyph()}
      {bonusAddedValue > 0 && symbol !== 'bell-coin' && symbol !== 'bell-teal' && symbol !== 'bell-gold' && (
        <span className="absolute -top-0.5 -right-0.5 px-1 rounded bg-[#14B8A6] text-[#041D1A] text-[8px] font-bold leading-tight shadow">
          +{Math.round(bonusAddedValue)}
        </span>
      )}
    </div>
  );
};
