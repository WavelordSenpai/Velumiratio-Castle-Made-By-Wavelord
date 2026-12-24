import React, { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Crown,
  Disc3,
  Home,
  Minimize2,
  Music,
  Music2,
  Pause,
  Play,
  Settings,
  ShoppingBag,
  SkipBack,
  SkipForward,
  Sparkles,
  X,
} from 'lucide-react';
import type {
  AppSection,
  BugReportEntry,
  CartItem,
  CommissionEntry,
  LibraryBook,
  MusicTrack,
  NibColor,
  PaymentProfilesState,
  PenModel,
  SavedDrawing,
  VoiceSettings,
} from './types';
import {
  DAILY_QUOTES,
  DEFAULT_PAYMENT_PROFILES,
  INITIAL_PENS,
  LIBRARY_BOOKS,
  STUDIO_BRAND,
} from './data/catalog';
import {
  WAVE_LORD_POETRY_BOOK,
  WAVE_LORD_POETRY_BOOK_ID,
} from './data/waveLordPoetry';
import {
  addDebugLog,
  installGlobalErrorHandlers,
  setBubbleStatusLog,
} from './utils/errorLogger';
import { BookCoverArt, GothicWMonogram, TinyCastleSketch } from './components/GothicCrest';
import { CartDrawer, getCartItemKey } from './components/CartDrawer';
import type { ModalTabId } from './components/DebugAndReportModal';
import { FloatingBuddy } from './components/FloatingBuddy';
import { AdminPinPad } from './components/AdminPinPad';
import { isAdminSessionActive, logoutAdminSession, setAdminSessionActive } from './utils/adminPin';
import { SceneErrorBoundary } from './components/SceneErrorBoundary';
import { PwaUpdateBanner } from './components/PwaUpdateBanner';
import { hasNativeAndroidOverlay } from './utils/platform';

// Lazy-load heavy 3D, PDF, and secondary modal modules so initial preview & Home load fast
const VirtualDen3D = lazy(() =>
  import('./components/VirtualDen3D').then((m) => ({ default: m.VirtualDen3D }))
);
const PenStudio3D = lazy(() =>
  import('./components/PenStudio3D').then((m) => ({ default: m.PenStudio3D }))
);
const DrawingStudio = lazy(() =>
  import('./components/DrawingStudio').then((m) => ({ default: m.DrawingStudio }))
);
const ScanYourPen = lazy(() =>
  import('./components/ScanYourPen').then((m) => ({ default: m.ScanYourPen }))
);
const LibraryReader = lazy(() =>
  import('./components/LibraryReader').then((m) => ({ default: m.LibraryReader }))
);
const GramophonePanel = lazy(() =>
  import('./components/GramophonePanel').then((m) => ({ default: m.GramophonePanel }))
);
const PianoPanel = lazy(() =>
  import('./components/PianoPanel').then((m) => ({ default: m.PianoPanel }))
);
const ViolinStatuePanel = lazy(() =>
  import('./components/ViolinStatuePanel').then((m) => ({ default: m.ViolinStatuePanel }))
);
const ToothlessViewerModal = lazy(() =>
  import('./components/ToothlessViewerModal').then((m) => ({ default: m.ToothlessViewerModal }))
);
const SecretDrawerModal = lazy(() =>
  import('./components/SecretDrawerModal').then((m) => ({ default: m.SecretDrawerModal }))
);
const GuestbookModal = lazy(() =>
  import('./components/GuestbookModal').then((m) => ({ default: m.GuestbookModal }))
);
const CommissionsSection = lazy(() =>
  import('./components/CommissionsSection').then((m) => ({ default: m.CommissionsSection }))
);
const DebugAndReportModal = lazy(() =>
  import('./components/DebugAndReportModal').then((m) => ({ default: m.DebugAndReportModal }))
);
const ExploreCastlePortal = lazy(() =>
  import('./components/ExploreCastlePortal').then((m) => ({ default: m.ExploreCastlePortal }))
);
const GiftTreeModal = lazy(() =>
  import('./components/GiftTreeModal').then((m) => ({ default: m.GiftTreeModal }))
);
import {
  addGiftToTree,
  cloneSeasonalEvent,
  loadAllGifts,
  loadGiftTrees,
  loadSeasonalEvents,
  loadSeasonalLogs,
  markGiftFlag,
  readTreeCodeFromLocation,
  removeGiftFromTree,
  saveGiftTrees,
  toggleEventFlag,
  updateEventVisibility,
} from './seasonal/seasonalService';
import {
  isEventVisibleToUser,
  isOutsideEventLit,
  isUnlockDateReached,
  type EventVisibility,
  type GiftItem,
  type GiftTreeConfig,
  type SeasonType,
  type SeasonalAuditLog,
  type SeasonalEventConfig,
} from './seasonal/seasonalTypes';
import { pianoAudioEngine, type PianoPlaybackSnapshot } from './utils/pianoAudio';
import { statueAudioEngine, type StatueAudioSnapshot } from './utils/statueAudio';
import {
  CAR_LABELS,
  universalCarAudioEngine,
  type CarId,
  type UniversalCarSnapshot,
} from './utils/carUniversalAudio';
import {
  applyCastleTheme,
  getStoredTheme,
  setCastleTheme,
  type CastleTheme,
} from './utils/themeManager';

const HERO_OMBRE_IMG = '/src/assets/images/hero_ombre_claire_1795570513429.jpg';
const DEN_MOOD_IMG = '/src/assets/images/den_library_mood_1795570514154.jpg';
const CRAFT_WORKBENCH_IMG = '/src/assets/images/pen_craftsmanship_1795570514284.jpg';

const INITIAL_PLAYLIST: MusicTrack[] = [
  {
    id: 'nocturne-yt',
    title: 'Chopin — Nocturne Op. 9 No. 2 (Study Vinyl)',
    artist: 'Castle Archive',
    kind: 'youtube',
    youtubeId: '9E6b3swbnWg',
  },
  {
    id: 'moonlight-yt',
    title: 'Beethoven — Moonlight Sonata (Gothic Den)',
    artist: 'Castle Archive',
    kind: 'youtube',
    youtubeId: '4Tr0otuiQuU',
  },
];

const VALID_SECTIONS: AppSection[] = ['home', 'den', 'pen3d', 'draw', 'scanner', 'commissions', 'gallery'];

export default function App() {
  const [section, setSection] = useState<AppSection>(() => {
    try {
      const saved = sessionStorage.getItem('velumiratio_active_section') as AppSection | null;
      return saved && VALID_SECTIONS.includes(saved) ? saved : 'home';
    } catch {
      return 'home';
    }
  });

  useEffect(() => {
    try {
      sessionStorage.setItem('velumiratio_active_section', section);
    } catch {
      // Ignore
    }
  }, [section]);

  // iOS / Android backgrounding safety: keep active section saved when app enters background
  useEffect(() => {
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        try {
          sessionStorage.setItem('velumiratio_active_section', section);
        } catch {
          // Ignore
        }
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => document.removeEventListener('visibilitychange', onVisibilityChange);
  }, [section]);

  // Pens & Inspector State
  const [pens, setPens] = useState<PenModel[]>(() => {
    try {
      const saved = localStorage.getItem('velumiratio_custom_pens');
      const custom: PenModel[] = saved ? JSON.parse(saved) : [];
      return [...INITIAL_PENS, ...custom];
    } catch {
      return INITIAL_PENS;
    }
  });
  const [activePen, setActivePen] = useState<PenModel>(INITIAL_PENS[0]);

  // Drawing State
  const [drawingPenName, setDrawingPenName] = useState(INITIAL_PENS[0].name);
  const [drawingNibColor, setDrawingNibColor] = useState<NibColor>(INITIAL_PENS[0].nibColor);
  const [drawingInkHex, setDrawingInkHex] = useState('#141210');
  const [gallery, setGallery] = useState<SavedDrawing[]>(() => {
    try {
      const saved = localStorage.getItem('velumiratio_drawings');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  // Cart & Commissions
  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [cartAddsCount, setCartAddsCount] = useState(0);
  const [commissions, setCommissions] = useState<CommissionEntry[]>([
    {
      id: 'comm-seed-1',
      name: 'Port of Spain Collector',
      requestType: 'Ombre Claire Custom Nib Grind',
      budgetOrDate: '$1,850 TTD · Completed',
      notes: '18k gold medium-architectural grind.',
      stage: 'Polishing',
      createdAt: '2026-11-18',
    },
  ]);

  // Modals: Library, Gramophone, Debug/Settings/Payments
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [libraryBookId, setLibraryBookId] = useState<string | null>(null);
  const [uploadedBooks, setUploadedBooks] = useState<LibraryBook[]>(() => {
    try {
      const saved = localStorage.getItem('velumiratio_uploaded_books');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [gramophoneOpen, setGramophoneOpen] = useState(false);
  const [toothlessOpen, setToothlessOpen] = useState(false);
  const [activeCarModalId, setActiveCarModalId] = useState<CarId>('miata');
  const [secretDrawerOpen, setSecretDrawerOpen] = useState(false);
  const [guestbookOpen, setGuestbookOpen] = useState(false);
  const [modalTab, setModalTab] = useState<ModalTabId | null>(null);
  const [hasVisitedDen, setHasVisitedDen] = useState(() => section === 'den');
  const lastDenSwitchRef = useRef<number>(0);
  const lastCarOpenRef = useRef<number>(0);

  useEffect(() => {
    if (section === 'den') {
      setHasVisitedDen(true);
    }
  }, [section]);

  const openDenDebounced = () => {
    const now = Date.now();
    if (section === 'den' && now - lastDenSwitchRef.current < 1000) return;
    if (now - lastDenSwitchRef.current < 350) return;
    lastDenSwitchRef.current = now;
    setHasVisitedDen(true);
    setSection('den');
  };

  const openCarPreviewDebounced = (carId: CarId) => {
    const now = Date.now();
    if (now - lastCarOpenRef.current < 1000) return;
    lastCarOpenRef.current = now;
    setActiveCarModalId(carId);
    universalCarAudioEngine.selectCar(carId);
    setToothlessOpen(true);
  };

  // Payment Links (Separate profiles for WaveLord & Avinash, saved in localStorage)
  const [paymentProfiles, setPaymentProfiles] = useState<PaymentProfilesState>(() => {
    try {
      const saved = localStorage.getItem('velumiratio_payment_links');
      if (!saved) return DEFAULT_PAYMENT_PROFILES;
      const parsed = JSON.parse(saved);
      return {
        wavelord: { ...DEFAULT_PAYMENT_PROFILES.wavelord, ...(parsed.wavelord || {}) },
        avinash: { ...DEFAULT_PAYMENT_PROFILES.avinash, ...(parsed.avinash || {}) },
      };
    } catch {
      return DEFAULT_PAYMENT_PROFILES;
    }
  });

  // Admin session (sessionStorage flag only — tab close / app close relocks)
  const [isAdmin, setIsAdmin] = useState<boolean>(() => isAdminSessionActive());
  const [adminPinOpen, setAdminPinOpen] = useState(false);
  const crownTapsRef = useRef<{ count: number; lastTs: number }>({ count: 0, lastTs: 0 });
  const handleCrownTap = () => {
    const now = Date.now();
    const prev = crownTapsRef.current;
    const nextCount = now - prev.lastTs < 1500 ? prev.count + 1 : 1;
    crownTapsRef.current = { count: nextCount, lastTs: now };
    if (nextCount >= 3) {
      crownTapsRef.current = { count: 0, lastTs: 0 };
      setAdminPinOpen(true);
    }
  };
  const [lowPowerMode, setLowPowerMode] = useState(false);
  const [triniMode, setTriniMode] = useState(false);
  const [musicAutoplay, setMusicAutoplay] = useState(false);
  const [theme, setTheme] = useState<CastleTheme>(() => getStoredTheme());
  const handleChangeTheme = (next: CastleTheme) => {
    setTheme(next);
    setCastleTheme(next);
  };
  useEffect(() => {
    applyCastleTheme(theme);
  }, [theme]);
  const [showTutorial, setShowTutorial] = useState(false);
  const [aiBackendConnected, setAiBackendConnected] = useState(false);
  const [bugReports, setBugReports] = useState<BugReportEntry[]>([]);

  // Explore Castle v4 Portal (lazy-loaded iframe) & persisted coin carry-back
  const [exploreCastleOpen, setExploreCastleOpen] = useState(false);
  const [exploreCastleCoins, setExploreCastleCoins] = useState<number>(() => {
    try {
      const raw = Number(
        localStorage.getItem('velumiratio_explore_castle_coins_v1') ||
          localStorage.getItem('velumiratio_grounds_coins_v1') ||
          '0'
      );
      return Number.isFinite(raw) && raw > 0 ? Math.floor(raw) : 0;
    } catch {
      return 0;
    }
  });
  const [castleToast, setCastleToast] = useState<string | null>(null);
  const castleToastTimerRef = useRef<number | null>(null);

  // Seasonal Engine & Gift Tree State (strictly 2 seasons: Christmas + Birthday)
  const [seasonalEvents, setSeasonalEvents] = useState<SeasonalEventConfig[]>(() =>
    loadSeasonalEvents()
  );
  const [giftTrees, setGiftTrees] = useState<Record<string, GiftTreeConfig>>(() =>
    loadGiftTrees()
  );
  const [seasonalGifts, setSeasonalGifts] = useState<GiftItem[]>(() => loadAllGifts());
  const [seasonalLogs, setSeasonalLogs] = useState<SeasonalAuditLog[]>(() => loadSeasonalLogs());
  const [giftTreeOpen, setGiftTreeOpen] = useState(false);
  const [activeSeasonalEventId, setActiveSeasonalEventId] = useState<string>('christmas-2026');
  const [giftTreeStartTab, setGiftTreeStartTab] = useState<'tree' | 'leave' | 'opened' | 'admin'>('tree');

  useEffect(() => {
    const code = readTreeCodeFromLocation();
    if (!code) return;
    const match = seasonalEvents.find((e) => e.treeCode === code);
    if (match) {
      setActiveSeasonalEventId(match.id);
      setGiftTreeStartTab('tree');
      setGiftTreeOpen(true);
    }
  }, []);

  const visibleSeasonalEvents = useMemo(
    () => seasonalEvents.filter((ev) => isEventVisibleToUser(ev, isAdmin)),
    [seasonalEvents, isAdmin]
  );

  const visibleSeasonalTrees = useMemo(
    () =>
      visibleSeasonalEvents
        .map((ev) => {
          const tree = giftTrees[ev.treeCode];
          if (!tree) return null;
          const evGifts = seasonalGifts.filter((g) => g.treeCode === ev.treeCode);
          return {
            event: ev,
            tree,
            wrappings: evGifts.map((g) => g.wrapping),
            unlocked: isUnlockDateReached(ev.unlockDate, ev.unlockOverride),
          };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null),
    [visibleSeasonalEvents, giftTrees, seasonalGifts]
  );

  const outsideSeasonalPayload = useMemo(
    () =>
      seasonalEvents.map((ev) => {
        const tree = giftTrees[ev.treeCode];
        return {
          type: ev.type,
          active: isOutsideEventLit(ev),
          treeColor: tree?.treeColor || (ev.type === 'birthday' ? 'dual-blades' : 'green'),
          topper: tree?.topper || (ev.type === 'birthday' ? 'cake' : 'star'),
          lights: tree?.lights || (ev.type === 'birthday' ? 'rainbow' : 'warm-gold'),
        };
      }),
    [seasonalEvents, giftTrees]
  );

  const handleUpdateTreeConfig = (code: string, patch: Partial<GiftTreeConfig>) => {
    setGiftTrees((prev) => {
      const cur = prev[code];
      if (!cur) return prev;
      const next = {
        ...prev,
        [code]: { ...cur, ...patch, updatedAt: new Date().toISOString() },
      };
      saveGiftTrees(next);
      return next;
    });
  };

  const handleAddGift = async (
    gift: Omit<GiftItem, 'id' | 'senderToken' | 'opened' | 'reported' | 'createdAt'>
  ) => {
    const res = await addGiftToTree(seasonalGifts, giftTrees, gift);
    setSeasonalGifts(res.gifts);
    setGiftTrees(res.trees);
  };

  const handleRemoveGift = async (giftId: string, reason: string) => {
    const res = await removeGiftFromTree(seasonalGifts, giftTrees, giftId, reason);
    setSeasonalGifts(res.gifts);
    setGiftTrees(res.trees);
    setSeasonalLogs(loadSeasonalLogs());
  };

  const handleMarkGift = async (
    giftId: string,
    patch: Partial<Pick<GiftItem, 'opened' | 'reported'>>
  ) => {
    const next = await markGiftFlag(seasonalGifts, giftId, patch);
    setSeasonalGifts(next);
    if (patch.reported) setSeasonalLogs(loadSeasonalLogs());
  };

  const handleSetSeasonVisibility = (eventId: string, vis: EventVisibility) => {
    updateEventVisibility(seasonalEvents, eventId, vis).then((next) => {
      setSeasonalEvents(next);
      setSeasonalLogs(loadSeasonalLogs());
    });
  };

  const handleToggleSeasonFlag = (eventId: string, field: 'overrideActive' | 'unlockOverride') => {
    toggleEventFlag(seasonalEvents, eventId, field).then((next) => {
      setSeasonalEvents(next);
      setSeasonalLogs(loadSeasonalLogs());
    });
  };

  const handleCloneSeasonEvent = (
    sourceId: string,
    overrides: { type: SeasonType; title: string; unlockDate: string }
  ) => {
    const res = cloneSeasonalEvent(seasonalEvents, giftTrees, sourceId, overrides);
    setSeasonalEvents(res.events);
    setGiftTrees(res.trees);
    setSeasonalLogs(loadSeasonalLogs());
    setActiveSeasonalEventId(res.created.id);
  };

  useEffect(() => {
    return () => {
      if (castleToastTimerRef.current) window.clearTimeout(castleToastTimerRef.current);
    };
  }, []);

  const handleReturnFromExploreCastle = (destination: 'Castle' | 'App', earnedCoins: number) => {
    setExploreCastleOpen(false);
    setSection('den');

    if (earnedCoins > 0) {
      setExploreCastleCoins((prev) => {
        const next = prev + earnedCoins;
        try {
          localStorage.setItem('velumiratio_explore_castle_coins_v1', String(next));
        } catch {
          // Ignore storage quota errors
        }
        return next;
      });

      // Carry earned Explore Castle coins into Castle Demo Credits without touching real Bells buyer pools
      import('./bells/bellsFirebaseService')
        .then(({ loadLocalWallet, savePlayerWalletState }) => {
          const wallet = loadLocalWallet();
          const updated = {
            ...wallet,
            demoCredits: Math.round((wallet.demoCredits + earnedCoins) * 100) / 100,
          };
          return savePlayerWalletState(updated);
        })
        .catch(() => {
          // Offline / storage fallback ignored cleanly
        });

      setCastleToast(
        `Returned to ${destination === 'Castle' ? 'The Sanctum' : 'Castle'} · +${earnedCoins} Explore Castle coins added`
      );
      if (castleToastTimerRef.current) window.clearTimeout(castleToastTimerRef.current);
      castleToastTimerRef.current = window.setTimeout(() => setCastleToast(null), 4000);
    }
  };

  // Voice Settings
  const [voiceSettings, setVoiceSettings] = useState<VoiceSettings>({
    voiceInputEnabled: true,
    autoReadAloud: false,
    language: 'en-US',
  });

  // Floating Bubble & Full App Collapse State
  const [collapsedToBubble, setCollapsedToBubble] = useState(false);
  const [bubbleClosed, setBubbleClosed] = useState(false);

  // Gramophone Persistent Audio / YouTube Player
  const [playlist, setPlaylist] = useState<MusicTrack[]>(INITIAL_PLAYLIST);
  const [currentTrack, setCurrentTrack] = useState<MusicTrack | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [volume, setVolume] = useState(0.7);
  const [moodGallery, setMoodGallery] = useState<string[]>([]);
  const audioElRef = useRef<HTMLAudioElement | null>(null);

  // Grand Piano & Violin Statue Modals + Persistent Background Playback State
  const [pianoOpen, setPianoOpen] = useState(false);
  const [statueOpen, setStatueOpen] = useState(false);
  const [pianoSnap, setPianoSnap] = useState<PianoPlaybackSnapshot>(() => pianoAudioEngine.getSnapshot());
  const [statueSnap, setStatueSnap] = useState<StatueAudioSnapshot>(() => statueAudioEngine.getSnapshot());
  const [carSnap, setCarSnap] = useState<UniversalCarSnapshot>(() => universalCarAudioEngine.getSnapshot());

  useEffect(() => {
    const unsubPiano = pianoAudioEngine.subscribe(setPianoSnap);
    const unsubStatue = statueAudioEngine.subscribe(setStatueSnap);
    const unsubCar = universalCarAudioEngine.subscribe(setCarSnap);
    return () => {
      unsubPiano();
      unsubStatue();
      unsubCar();
    };
  }, []);

  useEffect(() => {
    installGlobalErrorHandlers();
    fetch('/api/health')
      .then((r) => r.json())
      .then((d) => setAiBackendConnected(Boolean(d.geminiConfigured)))
      .catch(() => setAiBackendConnected(false));
  }, []);

  // Sync HTML5 audio playback when currentTrack is an uploaded audio file
  useEffect(() => {
    const audio = audioElRef.current;
    if (!audio) return;
    audio.volume = volume;
    if (currentTrack?.kind === 'audio' && currentTrack.audioUrl) {
      if (audio.src !== currentTrack.audioUrl) {
        audio.src = currentTrack.audioUrl;
      }
      if (isPlaying) {
        audio.play().catch(() => {});
      } else {
        audio.pause();
      }
    } else {
      audio.pause();
    }
  }, [currentTrack, isPlaying, volume]);

  const handleUnlockAdmin = () => {
    setAdminSessionActive(true);
    setIsAdmin(true);
    addDebugLog('info', 'Admin', 'Admin Unlocked.');
  };

  const handleLockAdmin = () => {
    void logoutAdminSession();
    universalCarAudioEngine.pause();
    setIsAdmin(false);
    setLibraryBookId((curr) => (curr === WAVE_LORD_POETRY_BOOK_ID ? null : curr));
    if (libraryBookId === WAVE_LORD_POETRY_BOOK_ID) {
      setLibraryOpen(false);
    }
    addDebugLog('info', 'Admin', 'Admin locked.');
  };

  const handleAddToCart = (pen: PenModel) => {
    const targetKey = getCartItemKey(pen);
    setCart((prev) => {
      const existing = prev.find((i) => getCartItemKey(i.pen) === targetKey);
      if (existing) {
        return prev.map((i) =>
          getCartItemKey(i.pen) === targetKey ? { ...i, quantity: i.quantity + 1 } : i
        );
      }
      return [...prev, { pen, quantity: 1 }];
    });
    setCartAddsCount((c) => c + 1);
    setCartOpen(true);
    addDebugLog('info', 'Cart', `Added ${pen.name} (${pen.nibColor}) to Study Bag`);
  };

  const handleUpdateQty = (cartKey: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((i) =>
          getCartItemKey(i.pen) === cartKey ? { ...i, quantity: i.quantity + delta } : i
        )
        .filter((i) => i.quantity > 0)
    );
  };

  const handleRemoveItem = (cartKey: string) => {
    setCart((prev) => prev.filter((i) => getCartItemKey(i.pen) !== cartKey));
  };

  const handleSaveCustomPen = (newPen: PenModel) => {
    setPens((prev) => {
      const updated = [newPen, ...prev];
      const customs = updated.filter((p) => p.isCustomScanned);
      try {
        localStorage.setItem('velumiratio_custom_pens', JSON.stringify(customs));
      } catch {
        // Ignore storage quota errors
      }
      return updated;
    });
    setActivePen(newPen);
  };

  const handleTryToDraw = (pen: PenModel, bodyHex: string, nib: NibColor) => {
    setDrawingPenName(pen.name);
    setDrawingNibColor(nib);
    setDrawingInkHex(bodyHex === '#541019' || pen.id === 'blood-ink' ? '#6E1420' : '#141210');
    setSection('draw');
  };

  const handleSaveDrawing = (d: SavedDrawing) => {
    setGallery((prev) => {
      const next = [d, ...prev].slice(0, 12);
      try {
        localStorage.setItem('velumiratio_drawings', JSON.stringify(next));
      } catch {
        // Ignore
      }
      return next;
    });
  };

  const handleSavePaymentProfiles = (next: PaymentProfilesState) => {
    setPaymentProfiles(next);
    try {
      localStorage.setItem('velumiratio_payment_links', JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
  };

  const handlePlayTrack = (track: MusicTrack) => {
    setCurrentTrack(track);
    setIsPlaying(true);
    addDebugLog('info', 'Gramophone', `Playing: ${track.title}`);
  };

  const handleNextTrack = () => {
    if (playlist.length === 0) return;
    const idx = currentTrack ? playlist.findIndex((t) => t.id === currentTrack.id) : -1;
    const next = playlist[(idx + 1) % playlist.length];
    handlePlayTrack(next);
  };

  const handlePrevTrack = () => {
    if (playlist.length === 0) return;
    const idx = currentTrack ? playlist.findIndex((t) => t.id === currentTrack.id) : 0;
    const prev = playlist[(idx - 1 + playlist.length) % playlist.length];
    handlePlayTrack(prev);
  };

  const allBooks: LibraryBook[] = [
    ...(isAdmin ? [WAVE_LORD_POETRY_BOOK] : []),
    ...uploadedBooks,
    ...LIBRARY_BOOKS,
  ].filter((b) => !b.adminOnly || isAdmin);

  const handleUploadBook = (newBook: LibraryBook) => {
    setUploadedBooks((prev) => {
      const next = [newBook, ...prev];
      try {
        localStorage.setItem('velumiratio_uploaded_books', JSON.stringify(next));
      } catch {
        // Large PDFs stay in current session if exceeding localStorage quota
      }
      return next;
    });
    addDebugLog('info', 'Library', `Added folio: ${newBook.title}`);
  };

  const handleDeleteUploadedBook = (id: string) => {
    setUploadedBooks((prev) => {
      const target = prev.find((b) => b.id === id);
      if (target?.pdfUrl?.startsWith('blob:')) {
        URL.revokeObjectURL(target.pdfUrl);
      }
      const next = prev.filter((b) => b.id !== id);
      try {
        localStorage.setItem('velumiratio_uploaded_books', JSON.stringify(next));
      } catch {
        // Ignore
      }
      return next;
    });
  };

  const handleOpenLibrary = (bookId?: string) => {
    if (bookId === WAVE_LORD_POETRY_BOOK_ID && !isAdmin) return;
    setLibraryBookId(bookId ?? null);
    setLibraryOpen(true);
  };

  const totalBagCount = cart.reduce((s, i) => s + i.quantity, 0);
  const dailyQuote = DAILY_QUOTES[new Date().getDate() % DAILY_QUOTES.length];

  return (
    <div className="min-h-screen bg-[#0A0A0A] text-[#EAE2D3] flex flex-col">
      {/* Hidden audio element for uploaded MP3/WAV/M4A files */}
      <audio
        ref={audioElRef}
        onEnded={handleNextTrack}
        onError={() => {
          setIsPlaying(false);
          addDebugLog('warn', 'Gramophone', 'Audio file could not be decoded in this browser.');
        }}
        className="hidden"
      />

      {/* FULL APP COLLAPSE MODE: Keep Minimize Screen = YES, NO extra popup/goodbye message */}
      {collapsedToBubble ? (
        <div
          id="minimizedScreen"
          className="fixed inset-0 bg-[#070605] flex flex-col items-center justify-center p-6 pt-[calc(1.5rem+env(safe-area-inset-top,0px))] pb-[calc(1.5rem+env(safe-area-inset-bottom,0px))] text-center"
        >
          <img
            src="/icon.png"
            alt="Velumiratio's Castle"
            className="w-20 h-20 rounded-2xl border border-[#D4AF37]/40 opacity-50 mb-4"
          />
          <p className="font-serif-display text-2xl text-[#EBD078]">
            Velumiratio&apos;s Castle Minimized
          </p>
          <button
            type="button"
            onClick={() => {
              setCollapsedToBubble(false);
              setBubbleStatusLog('Open');
            }}
            className="mt-5 min-h-[44px] px-5 py-2.5 rounded-xl bg-[#D4AF37] text-[#0A0A0A] font-semibold text-xs"
          >
            Return to App
          </button>
        </div>
      ) : (
        <>
          {/* Single global Admin indicator shown ONLY when Admin is unlocked */}
          {isAdmin && (
            <div className="bg-[#2B0E17] text-[#F7E5A8] px-3 py-1.5 text-[10px] sm:text-[11px] font-bold tracking-[0.18em] flex flex-wrap items-center justify-center gap-2 border-b border-[#D4AF37]/40">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-[#F59EA7]" />
              <span>ADMIN</span>
              <button
                type="button"
                onClick={handleLockAdmin}
                className="px-2 py-0.5 rounded bg-black/35 border border-white/40 text-[10px] tracking-normal font-semibold text-white hover:bg-black/55"
              >
                Lock Admin
              </button>
            </div>
          )}

          {/* TOP BAR CONTRACT: Strictly 3 Zones separated by gap-8 */}
          <header
            id="topbar"
            className="sticky top-0 z-30 bg-[#0A0A0A]/95 border-b border-[#D4AF37]/25 px-3 sm:px-6 pt-[env(safe-area-inset-top,0px)] pl-[max(0.75rem,env(safe-area-inset-left,0px))] pr-[max(0.75rem,env(safe-area-inset-right,0px))] min-h-14 sm:min-h-16 flex items-center justify-between gap-4 sm:gap-8"
          >
            {/* Zone 1: Single-line Brand Title + 3-Tap Crown Admin Trigger */}
            <div className="flex items-center gap-1.5 whitespace-nowrap shrink-0">
              <button
                type="button"
                onClick={() => setSection('home')}
                className="flex items-center gap-2 text-left whitespace-nowrap shrink-0"
              >
                <img
                  src="/icon.png"
                  alt="Velumiratio's Castle"
                  className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg border border-[#D4AF37]/45 object-cover"
                />
                <span className="font-serif-display text-base sm:text-xl font-semibold text-[#F5EFE4] tracking-wide whitespace-nowrap shrink-0">
                  Velumiratio&apos;s Castle
                </span>
              </button>
              <button
                type="button"
                onClick={handleCrownTap}
                title="Castle Crest"
                aria-label="Castle Crown"
                className={`p-1.5 rounded-lg transition ${
                  isAdmin
                    ? 'text-red-400 bg-red-950/60 border border-red-500/60'
                    : 'text-[#D4AF37]/80 hover:text-[#F5D878]'
                }`}
              >
                <Crown className="w-4 h-4" />
              </button>
            </div>

            {/* Zone 2: 5 Single-Line Text Navigation Links */}
            <nav className="hidden lg:flex items-center gap-6 text-sm font-medium text-[#CEC4B4]">
              {(
                [
                  { id: 'den', label: 'The Sanctum' },
                  { id: 'pen3d', label: '3D Pen' },
                  { id: 'draw', label: 'Drawing' },
                  { id: 'scanner', label: 'Scan Pen' },
                  { id: 'commissions', label: 'Commissions' },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => (item.id === 'den' ? openDenDebounced() : setSection(item.id))}
                  className={`whitespace-nowrap shrink-0 transition-colors hover:text-[#D4AF37] ${
                    section === item.id ? 'text-[#D4AF37] underline underline-offset-8' : ''
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </nav>

            {/* Zone 3: Single Primary Action */}
            <div className="flex items-center shrink-0">
              <button
                type="button"
                onClick={() => setCartOpen(true)}
                className="min-h-[36px] sm:min-h-[42px] px-3 sm:px-4 py-1.5 rounded-xl bg-[#D4AF37] text-[#0A0A0A] text-xs font-semibold flex items-center gap-1.5 hover:bg-[#E7C658] transition whitespace-nowrap shrink-0"
              >
                <ShoppingBag className="w-3.5 h-3.5" />
                <span className="font-mono-tabular">Bag ({totalBagCount})</span>
              </button>
            </div>
          </header>

          {/* Compact Secondary Workspace Strip for Mobile/Tablet Nav + Quick Tools */}
          <div className="bg-[#100D0A] border-b border-[#D4AF37]/15 px-2.5 sm:px-6 py-1.5 flex items-center justify-between gap-1.5 overflow-x-auto">
            <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
              {section !== 'home' && (
                <button
                  type="button"
                  onClick={() => setSection('home')}
                  className="min-h-[32px] sm:min-h-[36px] px-2.5 py-1 rounded-lg bg-[#1A1612] border border-[#D4AF37]/30 text-[11px] sm:text-xs text-[#EBD078] flex items-center gap-1 whitespace-nowrap"
                >
                  <Home className="w-3 h-3" />
                  <span>HOME</span>
                </button>
              )}
              {(
                [
                  { id: 'den', label: 'Sanctum 3D' },
                  { id: 'pen3d', label: '3D Pen' },
                  { id: 'draw', label: 'Draw' },
                  { id: 'scanner', label: 'Scan' },
                  { id: 'commissions', label: 'Custom' },
                  { id: 'gallery', label: `Gallery (${gallery.length})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => (tab.id === 'den' ? openDenDebounced() : setSection(tab.id))}
                  className={`min-h-[32px] sm:min-h-[36px] px-2.5 py-1 rounded-lg text-[11px] sm:text-xs whitespace-nowrap transition ${
                    section === tab.id
                      ? 'bg-[#D4AF37]/20 text-[#F3DFA0] border border-[#D4AF37]/45'
                      : 'text-[#BDB2A1] hover:text-white'
                  } ${tab.id !== 'gallery' ? 'lg:hidden' : ''}`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => handleOpenLibrary()}
                className="min-h-[32px] sm:min-h-[36px] px-2.5 py-1 rounded-lg bg-[#1A1612] border border-white/10 text-[11px] sm:text-xs text-[#EAE2D3] hover:border-[#D4AF37] whitespace-nowrap"
              >
                Library
              </button>
              <button
                type="button"
                onClick={() => setGramophoneOpen(true)}
                className="min-h-[32px] sm:min-h-[36px] px-2.5 py-1 rounded-lg bg-[#1A1612] border border-white/10 text-[11px] sm:text-xs text-[#EAE2D3] hover:border-[#D4AF37] flex items-center gap-1 whitespace-nowrap"
              >
                <Disc3 className={`w-3 h-3 text-[#D4AF37] ${isPlaying ? 'animate-spin' : ''}`} />
                <span>Music</span>
              </button>
              <div
                role="group"
                aria-label="Castle theme switcher"
                className="flex items-center rounded-lg border border-[#D4AF37]/30 bg-[#1A1612] p-0.5 shrink-0"
              >
                <button
                  type="button"
                  onClick={() => handleChangeTheme('light-original')}
                  className={`theme-seg-btn min-h-[28px] sm:min-h-[32px] px-2 py-0.5 rounded-md text-[10px] sm:text-[11px] font-medium whitespace-nowrap transition ${
                    theme === 'light-original'
                      ? 'bg-[#D4AF37] text-[#0A0A0A]'
                      : 'text-[#CFC5B6] hover:text-[#F5EFE4]'
                  }`}
                >
                  Light Original
                </button>
                <button
                  type="button"
                  onClick={() => handleChangeTheme('dark-gothic')}
                  className={`theme-seg-btn min-h-[28px] sm:min-h-[32px] px-2 py-0.5 rounded-md text-[10px] sm:text-[11px] font-medium whitespace-nowrap transition ${
                    theme === 'dark-gothic'
                      ? 'theme-seg-active border border-[#D4AF37]'
                      : 'text-[#CFC5B6] hover:text-[#F5EFE4]'
                  }`}
                >
                  Dark Gothic
                </button>
              </div>
              <button
                type="button"
                onClick={() => setModalTab('settings')}
                className="min-h-[32px] sm:min-h-[36px] px-2.5 py-1 rounded-lg bg-[#1A1612] border border-white/10 text-[11px] sm:text-xs text-[#EAE2D3] hover:border-[#D4AF37] flex items-center gap-1 whitespace-nowrap"
              >
                <Settings className="w-3 h-3 text-[#D4AF37]" />
                <span className="hidden sm:inline">Settings</span>
              </button>
              <button
                type="button"
                data-act="minimizeToBubble"
                onClick={() => {
                  setBubbleClosed(false);
                  if (hasNativeAndroidOverlay() && window.AndroidBridge?.minimizeToBubble) {
                    window.AndroidBridge.minimizeToBubble();
                    return;
                  }
                  setCollapsedToBubble(true);
                  setBubbleStatusLog('Minimized');
                }}
                className="min-h-[32px] sm:min-h-[36px] px-2.5 py-1 rounded-lg bg-[#221A13] border border-[#D4AF37]/40 text-[11px] sm:text-xs text-[#EBD078] flex items-center gap-1 whitespace-nowrap"
              >
                <Minimize2 className="w-3 h-3" />
                <span className="hidden sm:inline">Bubble</span>
              </button>
            </div>
          </div>

          {/* Optional 3-Step Tutorial Banner */}
          {showTutorial && (
            <div className="bg-[#18130D] border-b border-[#D4AF37]/35 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
              <p className="text-[#F3DFA0]">
                <strong>Quick Castle Guide:</strong> 1. Drag to look around The Sanctum 3D · 2. Tap the Table, Bookshelf, Grand Piano, Violin Statue, Guestbook, or Toothless · 3. Tap the floating Pen Buddy anytime for voice AI.
              </p>
              <button
                type="button"
                onClick={() => setShowTutorial(false)}
                className="text-[#D4AF37] underline"
              >
                Dismiss
              </button>
            </div>
          )}

          {/* MAIN CONTENT */}
          <main className="flex-1">
            {section === 'home' && (
              <div className="space-y-16 pb-16">
                {/* Split Hero: Velumiratio's Castle + Featured Ombre Claire */}
                <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-10 lg:pt-14">
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
                    <div className="lg:col-span-6 flex flex-col justify-between bg-[#12100E] border border-[#D4AF37]/30 rounded-3xl p-6 sm:p-10">
                      <div className="space-y-4">
                        <div className="flex items-center gap-3">
                          <GothicWMonogram size={42} />
                          <span className="text-xs uppercase tracking-[0.18em] text-[#D4AF37]">
                            {triniMode
                              ? 'Wah Gwaan from Port of Spain · Velumiratio Pen Studio'
                              : `${STUDIO_BRAND.studioName} · ${STUDIO_BRAND.origin}`}
                          </span>
                        </div>

                        <h1
                          className="font-serif-display text-4xl sm:text-5xl lg:text-6xl font-bold text-[#F7F1E6] leading-[1.08]"
                          style={{ textWrap: 'balance' }}
                        >
                          Hand-Turned Gothic Instruments of Ink &amp; Gold.
                        </h1>

                        <p className="text-sm sm:text-base text-[#C9BFB0] leading-relaxed max-w-xl">
                          {STUDIO_BRAND.motto} Step inside The Sanctum, inspect the flagship{' '}
                          <strong className="text-[#EBD078]">Ombre Claire</strong>, flip through Dostoevsky and Poe, and draw with responsive fountain ink.
                        </p>
                      </div>

                      <div className="pt-8 space-y-5">
                        <div className="flex flex-wrap gap-3">
                          <button
                            type="button"
                            onClick={() => openDenDebounced()}
                            className="min-h-[48px] px-6 py-3 rounded-xl bg-[#D4AF37] text-[#0A0A0A] font-semibold text-sm flex items-center gap-2 hover:bg-[#E7C658] transition"
                          >
                            <Sparkles className="w-4 h-4" />
                            <span>Enter The Sanctum (3D)</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setActivePen(INITIAL_PENS[0]);
                              setSection('pen3d');
                            }}
                            className="min-h-[48px] px-5 py-3 rounded-xl bg-[#1C1713] border border-[#D4AF37]/45 text-[#F3DFA0] font-medium text-sm hover:border-[#D4AF37] transition"
                          >
                            Inspect Ombre Claire 3D
                          </button>
                        </div>

                        <div className="pt-4 border-t border-[#D4AF37]/20 text-xs text-[#A99E8D]">
                          <p className="italic text-[#DFD5C5]">{dailyQuote.quote}</p>
                          <p className="mt-1 text-[#D4AF37]">— {dailyQuote.author}</p>
                        </div>
                      </div>
                    </div>

                    {/* Right Hero Featured Pen: Ombre Claire */}
                    <div className="lg:col-span-6 relative rounded-3xl overflow-hidden border border-[#D4AF37]/30 min-h-[380px] flex flex-col justify-end">
                      <img
                        src={HERO_OMBRE_IMG}
                        alt="Velumiratio Ombre Claire Artisan Fountain Pen"
                        className="absolute inset-0 w-full h-full object-cover"
                        referrerPolicy="no-referrer"
                      />
                      <div className="relative z-10 bg-gradient-to-t from-[#0A0A0A] via-[#0A0A0A]/80 to-transparent p-6 sm:p-8 space-y-2">
                        <div className="flex items-center gap-2 text-xs text-[#D4AF37]">
                          <span>Featured Pen Model</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono-tabular">$1,850 TTD</span>
                        </div>
                        <h2 className="font-serif-display text-3xl text-[#F7F1E6] font-semibold">
                          Ombre Claire — Default Edition
                        </h2>
                        <p className="text-xs sm:text-sm text-[#CFC5B6] max-w-md">
                          Midnight obsidian lacquer, 18k gold trim rings, and an engraved gold nib.
                        </p>
                      </div>
                    </div>
                  </div>
                </section>

                {/* Featured Collection Grid (Table Catalog Preview) */}
                <section className="max-w-7xl mx-auto px-4 sm:px-6 space-y-6">
                  <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#D4AF37]/20 pb-4">
                    <div>
                      <p className="text-xs uppercase tracking-[0.18em] text-[#D4AF37]">
                        The Mahogany Table Collection
                      </p>
                      <h2 className="font-serif-display text-3xl sm:text-4xl font-semibold text-[#F5EFE4] mt-1">
                        Velumiratio Artisan Editions
                      </h2>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSection('scanner')}
                      className="min-h-[42px] px-4 py-2 rounded-xl bg-[#1A1612] border border-[#D4AF37]/35 text-xs text-[#EBD078] hover:border-[#D4AF37]"
                    >
                      Scan Real Pen to 3D →
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                    {pens.map((p) => (
                      <div
                        key={p.id}
                        className="bg-[#12100E] border border-[#D4AF37]/25 rounded-2xl p-5 flex flex-col justify-between gap-4 hover:-translate-y-0.5 transition-transform"
                      >
                        <div className="space-y-2">
                          <div className="flex items-center justify-between text-xs text-[#A39A8B]">
                            <span>{p.nibSize}</span>
                            <span className="font-mono-tabular text-[#EBD078]">
                              ${p.priceTTD.toLocaleString()} TTD
                            </span>
                          </div>
                          <h3 className="font-serif-display text-2xl text-[#F7F1E6] font-semibold">
                            {p.name}
                          </h3>
                          <p className="text-xs text-[#BDB2A1] leading-relaxed">{p.description}</p>
                        </div>

                        <div className="flex flex-wrap gap-2 pt-2 border-t border-white/10">
                          <button
                            type="button"
                            onClick={() => {
                              setActivePen(p);
                              setSection('pen3d');
                            }}
                            className="min-h-[42px] flex-1 px-3 py-2 rounded-xl bg-[#D4AF37] text-[#0A0A0A] font-semibold text-xs hover:bg-[#E7C658]"
                          >
                            Inspect 3D
                          </button>
                          <button
                            type="button"
                            onClick={() => handleAddToCart(p)}
                            className="min-h-[42px] px-3.5 py-2 rounded-xl bg-[#1D1813] border border-[#D4AF37]/35 text-xs text-[#F3DFA0] hover:border-[#D4AF37]"
                          >
                            Add to Bag
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>

                {/* Castle Library Bookshelf Showcase (Every cover has Gold W + Castle Sketch) */}
                <section className="max-w-7xl mx-auto px-4 sm:px-6 space-y-6">
                  <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#D4AF37]/20 pb-4">
                    <div>
                      <p className="text-xs uppercase tracking-[0.18em] text-[#D4AF37]">
                        Velumiratio&apos;s Castle Library
                      </p>
                      <h2 className="font-serif-display text-3xl sm:text-4xl font-semibold text-[#F5EFE4] mt-1">
                        Leather-Bound Literary Folios
                      </h2>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleOpenLibrary()}
                      className="min-h-[40px] px-4 py-2 rounded-xl bg-[#D4AF37] text-[#0A0A0A] font-semibold text-xs"
                    >
                      Open Full Library / Upload PDF
                    </button>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-5">
                    {allBooks.map((b) => (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => handleOpenLibrary(b.id)}
                        className="aspect-[3/4] text-left group focus:outline-none"
                      >
                        <div className="w-full h-full transition-transform duration-300 group-hover:-translate-y-2 group-hover:scale-[1.02]">
                          <BookCoverArt
                            title={b.title}
                            author={b.author}
                            cover={b.cover}
                            coverImageUrl={b.coverImageUrl}
                            customCover={b.customCover}
                            compact
                          />
                        </div>
                      </button>
                    ))}
                  </div>
                </section>
              </div>
            )}

            {hasVisitedDen && (
              <div className={section === 'den' ? 'block' : 'hidden'} aria-hidden={section !== 'den'}>
                <SceneErrorBoundary
                  title="The Sanctum 3D"
                  fallbackActionLabel="Inspect 3D Pen Instead"
                  onFallbackAction={() => setSection('pen3d')}
                >
                  <Suspense
                    fallback={
                      <div className="h-[calc(100vh-8rem)] min-h-[420px] flex flex-col items-center justify-center gap-3 bg-[#0A0A0A] text-[#EBD078]">
                        <div className="w-8 h-8 rounded-full border-2 border-[#D4AF37]/30 border-t-[#D4AF37] animate-spin" />
                        <p className="font-serif-display text-xl tracking-wide">Opening The Sanctum...</p>
                      </div>
                    }
                  >
                    <VirtualDen3D
                      isActive={section === 'den'}
                      pens={pens}
                      books={allBooks}
                      lowPowerMode={lowPowerMode}
                      theme={theme}
                      isMusicPlaying={isPlaying}
                      isPianoPlaying={pianoSnap.isPlaying}
                      isStatuePlaying={statueSnap.isPlaying}
                      isModalOpen={
                        exploreCastleOpen ||
                        giftTreeOpen ||
                        libraryOpen ||
                        gramophoneOpen ||
                        pianoOpen ||
                        statueOpen ||
                        toothlessOpen ||
                        secretDrawerOpen ||
                        guestbookOpen ||
                        cartOpen ||
                        modalTab !== null
                      }
                      isSecretDrawerOpen={secretDrawerOpen}
                      isAdmin={isAdmin}
                      onUnlockAdmin={handleUnlockAdmin}
                      onLockAdmin={handleLockAdmin}
                      denPosterSrc={DEN_MOOD_IMG}
                      onSelectPenForInspector={(pen) => {
                        setActivePen(pen);
                        setSection('pen3d');
                      }}
                      onAddToCart={handleAddToCart}
                      onOpenBookshelf={(bookId) => handleOpenLibrary(bookId)}
                      onOpenDrawingDesk={() => setSection('draw')}
                      onOpenGramophone={() => setGramophoneOpen(true)}
                      onOpenPiano={() => setPianoOpen(true)}
                      onOpenStatue={() => {
                        setStatueOpen(true);
                        if (!statueAudioEngine.getSnapshot().isPlaying) {
                          statueAudioEngine.playTrack();
                        }
                      }}
                      onOpenToothless={() => openCarPreviewDebounced('toothless')}
                      onOpenCar={(carId) => openCarPreviewDebounced(carId)}
                      onOpenSecretDrawer={() => setSecretDrawerOpen(true)}
                      onOpenGuestbook={() => setGuestbookOpen(true)}
                      onOpenExploreCastle={() => setExploreCastleOpen(true)}
                      exploreCastleCoins={exploreCastleCoins}
                      visibleSeasonalTrees={visibleSeasonalTrees}
                      onOpenGiftTree={(eventId) => {
                        setActiveSeasonalEventId(eventId);
                        setGiftTreeStartTab('tree');
                        setGiftTreeOpen(true);
                      }}
                    />
                  </Suspense>
                </SceneErrorBoundary>
              </div>
            )}

            {section === 'pen3d' && (
              <div className="space-y-2">
                <div className="max-w-7xl mx-auto px-3 sm:px-6 pt-2 flex items-center gap-1.5 overflow-x-auto">
                  {pens.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setActivePen(p)}
                      className={`min-h-[34px] px-3 py-1 rounded-xl text-[11px] sm:text-xs whitespace-nowrap border transition ${
                        activePen.id === p.id
                          ? 'bg-[#D4AF37] text-[#0A0A0A] border-[#D4AF37] font-semibold'
                          : 'bg-[#14110E] text-[#CEC4B4] border-white/10 hover:border-[#D4AF37]/40'
                      }`}
                    >
                      {p.name}
                    </button>
                  ))}
                </div>
                <SceneErrorBoundary
                  title="3D Pen Studio"
                  fallbackActionLabel="Open 2D Drawing Studio"
                  onFallbackAction={() => setSection('draw')}
                >
                  <Suspense
                    fallback={
                      <div className="min-h-[380px] flex items-center justify-center text-sm text-[#EBD078]">
                        Loading 3D Pen Studio...
                      </div>
                    }
                  >
                    <PenStudio3D
                      pen={activePen}
                      lowPowerMode={lowPowerMode}
                      onAddToCart={handleAddToCart}
                      onTryToDraw={handleTryToDraw}
                      onSaveToGallery={handleSaveDrawing}
                    />
                  </Suspense>
                </SceneErrorBoundary>
              </div>
            )}

            {section === 'draw' && (
              <SceneErrorBoundary title="Drawing Studio">
                <Suspense
                  fallback={
                    <div className="min-h-[320px] flex items-center justify-center text-sm text-[#EBD078]">
                      Loading Drawing Studio...
                    </div>
                  }
                >
                  <DrawingStudio
                    activePenName={drawingPenName}
                    activeNibColor={drawingNibColor}
                    initialInkColor={drawingInkHex}
                    onSaveToGallery={handleSaveDrawing}
                  />
                </Suspense>
              </SceneErrorBoundary>
            )}

            {section === 'scanner' && (
              <Suspense
                fallback={
                  <div className="min-h-[320px] flex items-center justify-center text-sm text-[#EBD078]">
                    Loading Scanner...
                  </div>
                }
              >
                <ScanYourPen
                  isAdmin={isAdmin}
                  onUnlockAdmin={handleUnlockAdmin}
                  onSaveProduct={handleSaveCustomPen}
                  onInspectIn3D={(pen) => {
                    setActivePen(pen);
                    setSection('pen3d');
                  }}
                  sampleImageSrc={HERO_OMBRE_IMG}
                />
              </Suspense>
            )}

            {section === 'commissions' && (
              <Suspense
                fallback={
                  <div className="min-h-[320px] flex items-center justify-center text-sm text-[#EBD078]">
                    Loading Commissions...
                  </div>
                }
              >
                <CommissionsSection
                  commissions={commissions}
                  onAddCommission={(c) => setCommissions((prev) => [c, ...prev])}
                  craftPhotoSrc={CRAFT_WORKBENCH_IMG}
                />
              </Suspense>
            )}

            {section === 'gallery' && (
              <section className="max-w-6xl mx-auto px-4 sm:px-6 py-10 space-y-6">
                <div className="flex items-center justify-between border-b border-[#D4AF37]/20 pb-4">
                  <div>
                    <h2 className="font-serif-display text-3xl text-[#F5EFE4]">My Ink Gallery</h2>
                    <p className="text-xs text-[#A99E8D]">
                      Drawings saved locally from the Velumiratio Drawing Studio.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSection('draw')}
                    className="min-h-[42px] px-4 py-2 rounded-xl bg-[#D4AF37] text-[#0A0A0A] font-semibold text-xs"
                  >
                    New Drawing
                  </button>
                </div>

                {gallery.length === 0 ? (
                  <p className="text-sm text-[#9E9484] py-12 text-center">
                    No saved drawings yet. Open the Drawing Studio and tap &ldquo;Take Your Drawing With You&rdquo;.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                    {gallery.map((g) => (
                      <div
                        key={g.id}
                        className="bg-[#12100E] border border-[#D4AF37]/25 rounded-2xl overflow-hidden"
                      >
                        <img src={g.dataUrl} alt={g.title} className="w-full aspect-[4/3] object-cover" />
                        <div className="p-3.5 text-xs">
                          <p className="font-medium text-[#F5EFE4]">{g.title}</p>
                          <p className="text-[#9E9484] mt-0.5">{g.createdAt}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}
          </main>

          {/* FOOTER */}
          <footer className="border-t border-[#D4AF37]/20 bg-[#080706] px-4 sm:px-6 py-8 pb-24">
            <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#A39A8B]">
              <div className="flex items-center gap-3">
                <TinyCastleSketch className="w-16 h-6 opacity-75" />
                <span>
                  Built by <strong className="text-[#D4AF37]">WaveLord</strong> for{' '}
                  <strong className="text-[#EAE2D3]">Velumiratio Pen Studio</strong> · Instagram{' '}
                  <a
                    href="https://www.instagram.com/velumiratio/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[#D4AF37] hover:underline"
                  >
                    @velumiratio
                  </a>
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={() => setModalTab('payments')}
                  className="hover:text-[#D4AF37] underline underline-offset-4"
                >
                  Payment Settings
                </button>
                <button
                  type="button"
                  onClick={() => setModalTab('debug')}
                  className="hover:text-[#D4AF37] underline underline-offset-4"
                >
                  Debug
                </button>
                <button
                  type="button"
                  onClick={() => setModalTab('report')}
                  className="hover:text-[#D4AF37] underline underline-offset-4"
                >
                  Report a Problem
                </button>
                <button
                  type="button"
                  onClick={() => setModalTab('settings')}
                  className="hover:text-[#D4AF37] underline underline-offset-4"
                >
                  Settings
                </button>
                <button
                  type="button"
                  onClick={() => (isAdmin ? handleLockAdmin() : setAdminPinOpen(true))}
                  className="text-[11px] text-[#6E6659] hover:text-[#D4AF37]"
                >
                  {isAdmin ? 'Lock Admin' : 'Admin'}
                </button>
              </div>
            </div>
          </footer>
        </>
      )}

      {/* Persistent Bottom Mini Music Player (Remains visible even when app is collapsed to Bubble!) */}
      {currentTrack && (
        <div className="fixed bottom-3 left-1/2 -translate-x-1/2 z-40 w-[min(460px,94vw)] bg-[#14110E]/95 border border-[#D4AF37]/45 rounded-2xl px-4 py-2.5 shadow-2xl flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              setCollapsedToBubble(false);
              setGramophoneOpen(true);
            }}
            className="flex items-center gap-2.5 min-w-0 text-left flex-1"
          >
            <Disc3 className={`w-5 h-5 text-[#D4AF37] shrink-0 ${isPlaying ? 'animate-spin' : ''}`} />
            <div className="min-w-0">
              <p className="text-xs font-medium text-[#F5EFE4] truncate">{currentTrack.title}</p>
              <p className="text-[10px] text-[#A39A8B] truncate">The Castle Gramophone</p>
            </div>
          </button>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setIsPlaying((p) => !p)}
              className="min-h-[38px] min-w-[38px] rounded-xl bg-[#D4AF37] text-[#0A0A0A] flex items-center justify-center"
              aria-label={isPlaying ? 'Pause music' : 'Play music'}
            >
              {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => {
                setIsPlaying(false);
                setCurrentTrack(null);
              }}
              className="min-h-[38px] min-w-[38px] rounded-xl bg-[#1D1813] border border-white/15 text-[#EAE2D3] flex items-center justify-center"
              aria-label="Close music player"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Persistent Mini Players for Grand Piano & Violin Statue when active outside panels */}
      {((pianoSnap.isPlaying && !pianoOpen) || (statueSnap.isPlaying && !statueOpen)) && (
        <div
          className={`fixed ${
            currentTrack ? 'bottom-20' : 'bottom-3'
          } left-1/2 -translate-x-1/2 z-40 w-[min(460px,94vw)] flex flex-col gap-2`}
        >
          {pianoSnap.isPlaying && !pianoOpen && (
            <div className="bg-[#14110E]/95 border border-[#D4AF37]/45 rounded-2xl px-4 py-2 shadow-2xl flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => {
                  setCollapsedToBubble(false);
                  setPianoOpen(true);
                }}
                className="flex items-center gap-2.5 min-w-0 text-left flex-1"
              >
                <Music className="w-4 h-4 text-[#D4AF37] animate-pulse shrink-0" />
                <div className="min-w-0">
                  <p className="text-xs font-medium text-[#F5EFE4] truncate">{pianoSnap.songTitle}</p>
                  <p className="text-[10px] text-[#A39A8B] truncate">Castle Grand Piano</p>
                </div>
              </button>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => pianoAudioEngine.togglePresetPause()}
                  className="min-h-[34px] min-w-[34px] rounded-xl bg-[#D4AF37] text-[#0A0A0A] flex items-center justify-center"
                  aria-label="Pause piano"
                >
                  <Pause className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => pianoAudioEngine.stopPreset(true)}
                  className="min-h-[34px] min-w-[34px] rounded-xl bg-[#1D1813] border border-white/15 text-[#EAE2D3] flex items-center justify-center"
                  aria-label="Stop piano"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}

          {statueSnap.isPlaying && !statueOpen && (
            <div className="bg-[#14110E]/95 border border-[#D4AF37]/45 rounded-2xl px-4 py-2 shadow-2xl flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => {
                  setCollapsedToBubble(false);
                  setStatueOpen(true);
                }}
                className="flex items-center gap-2.5 min-w-0 text-left flex-1"
              >
                <Music2 className="w-4 h-4 text-[#D4AF37] animate-pulse shrink-0" />
                <div className="min-w-0">
                  <p className="text-xs font-medium text-[#F5EFE4] truncate">
                    {statueSnap.currentTrack.title}
                  </p>
                  <p className="text-[10px] text-[#A39A8B] truncate">The Violin Statue</p>
                </div>
              </button>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => statueAudioEngine.prev()}
                  className="min-h-[34px] min-w-[34px] rounded-xl bg-[#1D1813] border border-white/15 text-[#EAE2D3] flex items-center justify-center"
                  aria-label="Previous statue track"
                >
                  <SkipBack className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => statueAudioEngine.togglePlay()}
                  className="min-h-[34px] min-w-[34px] rounded-xl bg-[#D4AF37] text-[#0A0A0A] flex items-center justify-center"
                  aria-label="Pause statue"
                >
                  <Pause className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => statueAudioEngine.next()}
                  className="min-h-[34px] min-w-[34px] rounded-xl bg-[#1D1813] border border-white/15 text-[#EAE2D3] flex items-center justify-center"
                  aria-label="Next statue track"
                >
                  <SkipForward className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => statueAudioEngine.stop()}
                  className="min-h-[34px] min-w-[34px] rounded-xl bg-[#1D1813] border border-white/15 text-[#EAE2D3] flex items-center justify-center"
                  aria-label="Stop statue"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}

          {isAdmin && carSnap.isPlaying && carSnap.currentTrack && !toothlessOpen && (
            <div className="bg-[#14110E]/95 border border-[#D4AF37]/45 rounded-2xl px-4 py-2 shadow-2xl flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => {
                  setCollapsedToBubble(false);
                  setActiveCarModalId(carSnap.activeCarId);
                  setToothlessOpen(true);
                }}
                className="flex items-center gap-2.5 min-w-0 text-left flex-1"
              >
                <Disc3 className="w-4 h-4 text-[#D4AF37] animate-spin shrink-0" />
                <div className="min-w-0">
                  <p className="text-xs font-medium text-[#F5EFE4] truncate">
                    {carSnap.currentTrack.title}
                  </p>
                  <p className="text-[10px] text-[#A39A8B] truncate">
                    {CAR_LABELS[carSnap.activeCarId]} Sound System
                  </p>
                </div>
              </button>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => universalCarAudioEngine.prevTrack()}
                  className="min-h-[34px] min-w-[34px] rounded-xl bg-[#1D1813] border border-white/15 text-[#EAE2D3] flex items-center justify-center"
                  aria-label="Previous car track"
                >
                  <SkipBack className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => universalCarAudioEngine.togglePlayPause()}
                  className="min-h-[34px] min-w-[34px] rounded-xl bg-[#D4AF37] text-[#0A0A0A] flex items-center justify-center"
                  aria-label="Pause car music"
                >
                  <Pause className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => universalCarAudioEngine.nextTrack()}
                  className="min-h-[34px] min-w-[34px] rounded-xl bg-[#1D1813] border border-white/15 text-[#EAE2D3] flex items-center justify-center"
                  aria-label="Next car track"
                >
                  <SkipForward className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => universalCarAudioEngine.stop()}
                  className="min-h-[34px] min-w-[34px] rounded-xl bg-[#1D1813] border border-white/15 text-[#EAE2D3] flex items-center justify-center"
                  aria-label="Stop car music"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Modals & Drawers (mounted on demand; Gramophone stays mounted when a YouTube track is active) */}
      <Suspense fallback={null}>
        {libraryOpen && (
          <LibraryReader
            open={libraryOpen}
            books={allBooks}
            initialBookId={libraryBookId}
            isAdmin={isAdmin}
            onClose={() => {
              setLibraryOpen(false);
              setLibraryBookId(null);
            }}
            onUploadBook={handleUploadBook}
            onDeleteUploadedBook={handleDeleteUploadedBook}
          />
        )}

        {(gramophoneOpen || currentTrack?.kind === 'youtube') && (
          <GramophonePanel
            open={gramophoneOpen}
            onClose={() => setGramophoneOpen(false)}
            playlist={playlist}
            currentTrack={currentTrack}
            isPlaying={isPlaying}
            volume={volume}
            moodGallery={moodGallery}
            onPlayTrack={handlePlayTrack}
            onSyncPlayingState={(playing) => setIsPlaying(playing)}
            onTogglePlay={() => {
              if (!currentTrack && playlist[0]) {
                handlePlayTrack(playlist[0]);
              } else {
                setIsPlaying((p) => !p);
              }
            }}
            onNext={handleNextTrack}
            onPrev={handlePrevTrack}
            onVolumeChange={setVolume}
            onAddTracks={(tracks) => setPlaylist((prev) => [...tracks, ...prev])}
            onDeleteTrack={(id) => {
              setPlaylist((prev) => {
                const target = prev.find((t) => t.id === id);
                if (target?.audioUrl?.startsWith('blob:')) {
                  URL.revokeObjectURL(target.audioUrl);
                }
                return prev.filter((t) => t.id !== id);
              });
              if (currentTrack?.id === id) {
                setIsPlaying(false);
                setCurrentTrack(null);
              }
            }}
            onAddMoodPictures={(urls) => setMoodGallery((prev) => [...urls, ...prev])}
          />
        )}

        {pianoOpen && <PianoPanel open={pianoOpen} onClose={() => setPianoOpen(false)} />}

        {statueOpen && <ViolinStatuePanel open={statueOpen} onClose={() => setStatueOpen(false)} />}

        {toothlessOpen && (
          <ToothlessViewerModal
            open={toothlessOpen}
            initialCarId={activeCarModalId}
            isAdmin={isAdmin}
            onClose={() => setToothlessOpen(false)}
          />
        )}

        {secretDrawerOpen && (
          <SecretDrawerModal
            open={secretDrawerOpen}
            isAdmin={isAdmin}
            onUnlockAdmin={handleUnlockAdmin}
            onClose={() => setSecretDrawerOpen(false)}
          />
        )}

        {guestbookOpen && (
          <GuestbookModal open={guestbookOpen} onClose={() => setGuestbookOpen(false)} />
        )}

        {modalTab !== null && (
          <DebugAndReportModal
            openTab={modalTab}
            onClose={() => setModalTab(null)}
            onChangeTab={(t) => setModalTab(t)}
            isAdmin={isAdmin}
            onUnlockAdmin={handleUnlockAdmin}
            onLockAdmin={handleLockAdmin}
            voiceSettings={voiceSettings}
            onUpdateVoiceSettings={setVoiceSettings}
            lowPowerMode={lowPowerMode}
            onToggleLowPower={() => setLowPowerMode((v) => !v)}
            triniMode={triniMode}
            onToggleTriniMode={() => setTriniMode((v) => !v)}
            musicAutoplay={musicAutoplay}
            onToggleMusicAutoplay={() => setMusicAutoplay((v) => !v)}
            onReplayTutorial={() => setShowTutorial(true)}
            onCollapseToBubble={() => {
              setBubbleClosed(false);
              setCollapsedToBubble(true);
              setBubbleStatusLog('Minimized');
            }}
            savedDrawingsCount={gallery.length}
            cartAddsCount={cartAddsCount}
            bugReports={bugReports}
            onAddBugReport={(r) => setBugReports((prev) => [r, ...prev])}
            aiBackendConnected={aiBackendConnected}
            paymentProfiles={paymentProfiles}
            onSavePaymentProfiles={handleSavePaymentProfiles}
            theme={theme}
            onChangeTheme={handleChangeTheme}
            onOpenSeasonalAdmin={() => {
              setGiftTreeStartTab('admin');
              setGiftTreeOpen(true);
            }}
          />
        )}
      </Suspense>

      <CartDrawer
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        items={cart}
        onUpdateQty={handleUpdateQty}
        onRemoveItem={handleRemoveItem}
        paymentProfiles={paymentProfiles}
      />

      {/* Always-on Draggable App Icon Bubble Companion */}
      <FloatingBuddy
        collapsedToBubble={collapsedToBubble}
        bubbleClosed={bubbleClosed}
        onSetCollapsedToBubble={setCollapsedToBubble}
        onCloseBubble={() => setBubbleClosed(true)}
        onRequestAdminUnlock={() => setAdminPinOpen(true)}
        voiceSettings={voiceSettings}
        triniMode={triniMode}
      />

      {exploreCastleOpen && (
        <Suspense fallback={null}>
          <ExploreCastlePortal
            onReturn={handleReturnFromExploreCastle}
            seasonalEvents={outsideSeasonalPayload}
          />
        </Suspense>
      )}

      {giftTreeOpen && (
        <Suspense fallback={null}>
          <GiftTreeModal
            open={giftTreeOpen}
            onClose={() => setGiftTreeOpen(false)}
            events={seasonalEvents}
            visibleEvents={visibleSeasonalEvents}
            activeEventId={activeSeasonalEventId}
            onSelectEvent={setActiveSeasonalEventId}
            trees={giftTrees}
            gifts={seasonalGifts}
            logs={seasonalLogs}
            pens={pens}
            isAdmin={isAdmin}
            startTab={giftTreeStartTab}
            onUpdateTreeConfig={handleUpdateTreeConfig}
            onAddGift={handleAddGift}
            onRemoveGift={handleRemoveGift}
            onMarkGift={handleMarkGift}
            onSetVisibility={handleSetSeasonVisibility}
            onToggleFlag={handleToggleSeasonFlag}
            onCloneEvent={handleCloneSeasonEvent}
            onInspectPen={(pen) => {
              setActivePen(pen);
              setGiftTreeOpen(false);
              setSection('pen3d');
            }}
          />
        </Suspense>
      )}

      {castleToast && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-[85] px-4 py-2 rounded-xl bg-[#16333B]/95 border border-[#D9A93C] text-[#FFE2A6] text-xs font-semibold shadow-2xl pointer-events-none">
          {castleToast}
        </div>
      )}

      {adminPinOpen && (
        <div
          className="fixed inset-0 z-[90] bg-black/82 flex items-center justify-center p-4"
          onClick={() => setAdminPinOpen(false)}
        >
          <div onClick={(e) => e.stopPropagation()}>
            <AdminPinPad
              compact
              headingOverride="Enter Passcode"
              onSuccess={() => {
                handleUnlockAdmin();
                setAdminPinOpen(false);
              }}
              onCancel={() => setAdminPinOpen(false)}
            />
          </div>
        </div>
      )}
      <PwaUpdateBanner />
    </div>
  );
}
