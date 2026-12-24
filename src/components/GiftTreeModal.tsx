import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  Check,
  Copy,
  Flag,
  Gift,
  Lock,
  Mic,
  Music,
  Palette,
  PartyPopper,
  Pause,
  PenTool,
  Play,
  ShieldCheck,
  Sparkles,
  Square,
  Trash2,
  Trees,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { PenModel } from '../types';
import {
  SEASON_SKINS,
  TREE_COLOR_OPTIONS,
  TREE_LIGHT_OPTIONS,
  TREE_TOPPER_OPTIONS,
  WRAPPING_OPTIONS,
  getCountdownInfo,
  isUnlockDateReached,
  type EventVisibility,
  type GiftItem,
  type GiftTreeConfig,
  type GiftType,
  type GiftWrapping,
  type SeasonType,
  type SeasonalAuditLog,
  type SeasonalEventConfig,
  type TreeColorId,
  type TreeLightsId,
  type TreeTopperId,
} from '../seasonal/seasonalTypes';
import { seasonalAudio } from '../seasonal/seasonalAudio';
import { getSenderToken, getTreeShareUrl, uploadGiftMedia } from '../seasonal/seasonalService';
import { buildGiftTreeMesh, type GiftTreeAssembly } from '../three/buildGiftTreeMesh';
import { SeasonalAdminPanel } from './SeasonalAdminPanel';
import { ArtworkLightbox } from './ArtworkLightbox';
import {
  VIRESH_ARTWORKS,
  advanceBirthdayArtworkCycle,
  type VireshArtwork,
} from '../data/vireshArtworks';

type ModalSubTab = 'tree' | 'leave' | 'opened' | 'admin';

interface GiftTreeModalProps {
  open: boolean;
  onClose: () => void;
  events: SeasonalEventConfig[];
  visibleEvents: SeasonalEventConfig[];
  activeEventId: string;
  onSelectEvent: (eventId: string) => void;
  trees: Record<string, GiftTreeConfig>;
  gifts: GiftItem[];
  logs: SeasonalAuditLog[];
  pens: PenModel[];
  isAdmin: boolean;
  startTab?: ModalSubTab;
  onUpdateTreeConfig: (code: string, patch: Partial<GiftTreeConfig>) => void;
  onAddGift: (gift: Omit<GiftItem, 'id' | 'senderToken' | 'opened' | 'reported' | 'createdAt'>) => Promise<void>;
  onRemoveGift: (giftId: string, reason: string) => Promise<void>;
  onMarkGift: (giftId: string, patch: Partial<Pick<GiftItem, 'opened' | 'reported'>>) => Promise<void>;
  onSetVisibility: (eventId: string, visibility: EventVisibility) => void;
  onToggleFlag: (eventId: string, field: 'overrideActive' | 'unlockOverride') => void;
  onCloneEvent: (sourceId: string, overrides: { type: SeasonType; title: string; unlockDate: string }) => void;
  onInspectPen: (pen: PenModel) => void;
}

const GIFT_TYPE_OPTIONS: Array<{ id: GiftType; label: string }> = [
  { id: 'text', label: 'Note' },
  { id: 'poem', label: 'Poem' },
  { id: 'photo', label: 'Photo' },
  { id: 'video', label: 'Video (≤30s)' },
  { id: 'voice', label: 'Voice (≤60s)' },
  { id: 'music', label: 'Music' },
  { id: 'pen', label: 'Fountain Pen' },
];

export const GiftTreeModal: React.FC<GiftTreeModalProps> = ({
  open,
  onClose,
  events,
  visibleEvents,
  activeEventId,
  onSelectEvent,
  trees,
  gifts,
  logs,
  pens,
  isAdmin,
  startTab = 'tree',
  onUpdateTreeConfig,
  onAddGift,
  onRemoveGift,
  onMarkGift,
  onSetVisibility,
  onToggleFlag,
  onCloneEvent,
  onInspectPen,
}) => {
  const [subTab, setSubTab] = useState<ModalSubTab>(startTab);
  const [muted, setMuted] = useState(() => seasonalAudio.isMuted());
  const [showCustomize, setShowCustomize] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  // Unwrap theater state
  const [unwrapQueue, setUnwrapQueue] = useState<GiftItem[]>([]);
  const [unwrapIndex, setUnwrapIndex] = useState(0);
  const [unwrapRevealed, setUnwrapRevealed] = useState(false);
  const [fullscreenMedia, setFullscreenMedia] = useState<{ url: string; kind: 'photo' | 'video'; title: string } | null>(null);
  const [birthdayArtModal, setBirthdayArtModal] = useState<{
    artwork: VireshArtwork;
    unwrap: boolean;
  } | null>(null);

  // Audio playback / visualizer state
  const [playingGiftId, setPlayingGiftId] = useState<string | null>(null);
  const [vizBars, setVizBars] = useState<number[]>(() => Array(16).fill(0.14));
  const audioElRef = useRef<HTMLAudioElement | null>(null);

  // Poem line-by-line reveal
  const [poemLinesShown, setPoemLinesShown] = useState(0);

  // Leave-a-gift wizard state
  const [senderName, setSenderName] = useState('');
  const [giftType, setGiftType] = useState<GiftType>('text');
  const [giftTitle, setGiftTitle] = useState('');
  const [giftText, setGiftText] = useState('');
  const [giftHint, setGiftHint] = useState('');
  const [wrapping, setWrapping] = useState<GiftWrapping>('gold');
  const [selectedPenId, setSelectedPenId] = useState(pens[0]?.id || 'ombre-claire');
  const [mediaFile, setMediaFile] = useState<File | null>(null);
  const [mediaError, setMediaError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitOk, setSubmitOk] = useState<string | null>(null);

  // Voice recorder state
  const [recording, setRecording] = useState(false);
  const [recordSec, setRecordSec] = useState(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordChunksRef = useRef<Blob[]>([]);
  const recordTimerRef = useRef<number | null>(null);

  // 3D Viewer refs
  const mountRef = useRef<HTMLDivElement | null>(null);
  const treeAsmRef = useRef<GiftTreeAssembly | null>(null);
  const dragRef = useRef<{ active: boolean; lastX: number; startX: number; startY: number; rotY: number }>({
    active: false,
    lastX: 0,
    startX: 0,
    startY: 0,
    rotY: 0,
  });

  useEffect(() => {
    setSubTab(startTab);
  }, [startTab, open]);

  useEffect(() => {
    if (!isAdmin || !open) {
      setBirthdayArtModal(null);
    }
  }, [isAdmin, open]);

  const activeEvent = useMemo(() => {
    return (
      events.find((e) => e.id === activeEventId) ||
      visibleEvents[0] ||
      events[0]
    );
  }, [events, visibleEvents, activeEventId]);

  const activeTree: GiftTreeConfig | undefined = activeEvent
    ? trees[activeEvent.treeCode]
    : undefined;

  const isParked = activeEvent?.visibility === 'parked';
  const isBirthday = activeEvent?.type === 'birthday';
  const skin = activeEvent ? SEASON_SKINS[activeEvent.type] : SEASON_SKINS.christmas;

  const treeGifts = useMemo(
    () => (activeEvent ? gifts.filter((g) => g.treeCode === activeEvent.treeCode) : []),
    [gifts, activeEvent]
  );
  const openedGifts = useMemo(() => treeGifts.filter((g) => g.opened), [treeGifts]);
  const unlocked = activeEvent
    ? isUnlockDateReached(activeEvent.unlockDate, activeEvent.unlockOverride)
    : false;
  const countdown = activeEvent ? getCountdownInfo(activeEvent.unlockDate) : null;
  const mySenderToken = getSenderToken();

  // Start / stop ambient seasonal lute/chime
  useEffect(() => {
    if (!open || isParked) {
      seasonalAudio.stopAll();
      return;
    }
    if (!muted) seasonalAudio.playAmbientChime(isBirthday);
    return () => {
      seasonalAudio.stopAll();
    };
  }, [open, isBirthday, isParked, muted]);

  // Stop voice recorder on unmount
  useEffect(() => {
    return () => {
      if (recordTimerRef.current) window.clearInterval(recordTimerRef.current);
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
    };
  }, []);

  // Visualizer loop when playing Dual Blades synth track
  useEffect(() => {
    if (!playingGiftId) return;
    const id = window.setInterval(() => {
      setVizBars(seasonalAudio.getVisualizerBars(16));
    }, 90);
    return () => window.clearInterval(id);
  }, [playingGiftId]);

  const activeUnwrapGift = unwrapQueue[unwrapIndex] || null;

  // Poem slow line-by-line reveal when unwrapped
  useEffect(() => {
    if (!activeUnwrapGift || !unwrapRevealed || activeUnwrapGift.giftType !== 'poem') {
      setPoemLinesShown(0);
      return;
    }
    const totalLines = (activeUnwrapGift.textContent || '').split('\n').length;
    setPoemLinesShown(1);
    const id = window.setInterval(() => {
      setPoemLinesShown((prev) => {
        if (prev >= totalLines) {
          window.clearInterval(id);
          return prev;
        }
        return prev + 1;
      });
    }, 520);
    return () => window.clearInterval(id);
  }, [activeUnwrapGift, unwrapRevealed]);

  // Isolated 3D Rotatable Tree Viewer
  useEffect(() => {
    if (!open || !activeTree || isParked || subTab !== 'tree') return;
    const container = mountRef.current;
    if (!container) return;

    const width = Math.max(260, container.clientWidth);
    const height = Math.max(280, container.clientHeight);
    const scene = new THREE.Scene();

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 40);
    camera.position.set(0, 1.35, 3.15);
    camera.lookAt(0, 0.92, 0);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const hemi = new THREE.HemisphereLight(isBirthday ? 0xf5d0fe : 0xdbeafe, 0x261d14, 0.9);
    const key = new THREE.DirectionalLight(0xfff1d6, 1.5);
    key.position.set(2.5, 4.2, 3.2);
    const rim = new THREE.DirectionalLight(isBirthday ? 0xf472b6 : 0x2dd4bf, 0.9);
    rim.position.set(-2.6, 2.0, -2.5);
    scene.add(hemi, key, rim);

    const showBirthdayArt = isBirthday && isAdmin;
    const asm = buildGiftTreeMesh(activeTree, {
      giftCount: treeGifts.length,
      wrappings: treeGifts.map((g) => g.wrapping),
      unlocked,
      scale: 1.05,
      isAdmin: showBirthdayArt,
      artworks: showBirthdayArt ? VIRESH_ARTWORKS : [],
    });
    asm.group.rotation.y = dragRef.current.rotY;
    scene.add(asm.group);
    treeAsmRef.current = asm;

    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    const handleTap = (e: PointerEvent) => {
      if (!showBirthdayArt) return;
      const moved = Math.hypot(
        e.clientX - dragRef.current.startX,
        e.clientY - dragRef.current.startY
      );
      if (moved > 6) return;
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);
      const targets: THREE.Object3D[] = [...asm.artHitMeshes];
      if (asm.birthdayPresentHitMesh) targets.push(asm.birthdayPresentHitMesh);
      if (targets.length === 0) return;
      const hits = raycaster.intersectObjects(targets, false);
      if (hits.length === 0) return;
      const artHit = hits.find((h) => h.object.userData?.action === 'birthday-art');
      const presentHit = hits.find((h) => h.object.userData?.action === 'birthday-present');
      if (artHit) {
        const found = VIRESH_ARTWORKS.find((a) => a.id === artHit.object.userData?.artId);
        if (found) setBirthdayArtModal({ artwork: found, unwrap: false });
      } else if (presentHit) {
        const nextArt = advanceBirthdayArtworkCycle();
        setBirthdayArtModal({ artwork: nextArt, unwrap: true });
      }
    };
    renderer.domElement.addEventListener('pointerup', handleTap);

    const handleResize = () => {
      if (!container) return;
      const w = Math.max(240, container.clientWidth);
      const h = Math.max(260, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    const clock = new THREE.Clock();
    let rafId = 0;
    let disposed = false;
    const tick = () => {
      if (disposed) return;
      const t = clock.getElapsedTime();
      if (!dragRef.current.active) {
        dragRef.current.rotY += 0.004;
      }
      asm.group.rotation.y = dragRef.current.rotY;
      asm.update(t);
      renderer.render(scene, camera);
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);

    return () => {
      disposed = true;
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
      renderer.domElement.removeEventListener('pointerup', handleTap);
      asm.dispose();
      treeAsmRef.current = null;
      renderer.renderLists.dispose();
      renderer.dispose();
      container.innerHTML = '';
    };
  }, [
    open,
    subTab,
    isParked,
    isBirthday,
    isAdmin,
    activeTree?.code,
    activeTree?.treeColor,
    activeTree?.topper,
    activeTree?.lights,
    treeGifts.length,
    unlocked,
  ]);

  if (!open || !activeEvent || !activeTree) return null;

  const handleToggleMute = () => {
    const nextMuted = seasonalAudio.toggleMute();
    setMuted(nextMuted);
    if (!nextMuted && !isParked) seasonalAudio.playAmbientChime(isBirthday);
  };

  const handleCopyShareLink = () => {
    const url = getTreeShareUrl(activeTree.code);
    navigator.clipboard?.writeText(url).catch(() => {});
    setCopiedLink(true);
    window.setTimeout(() => setCopiedLink(false), 2400);
  };

  const handleStartUnwrap = () => {
    if (!unlocked || treeGifts.length === 0) return;
    seasonalAudio.playUnlockFanfare(isBirthday);
    const unopened = treeGifts.filter((g) => !g.opened);
    const queue = unopened.length > 0 ? unopened : treeGifts;
    setUnwrapQueue(queue);
    setUnwrapIndex(0);
    setUnwrapRevealed(false);
  };

  const handleRevealCurrent = async () => {
    if (!activeUnwrapGift) return;
    setUnwrapRevealed(true);
    seasonalAudio.playUnlockFanfare(isBirthday);
    if (!activeUnwrapGift.opened) {
      await onMarkGift(activeUnwrapGift.id, { opened: true });
    }
  };

  const handlePlayMusicGift = (gift: GiftItem) => {
    if (playingGiftId === gift.id) {
      seasonalAudio.stopAll();
      audioElRef.current?.pause();
      setPlayingGiftId(null);
      return;
    }
    if (gift.isPresetDualBlades) {
      setPlayingGiftId(gift.id);
      seasonalAudio.playDualBladesTrack(() => setPlayingGiftId(null));
      return;
    }
    if (gift.mediaUrl && audioElRef.current) {
      seasonalAudio.stopAll();
      audioElRef.current.src = gift.mediaUrl;
      audioElRef.current.play().catch(() => {});
      setPlayingGiftId(gift.id);
    }
  };

  const handleFilePick = (file: File | null, type: GiftType) => {
    setMediaError(null);
    if (!file) {
      setMediaFile(null);
      return;
    }
    if (type === 'photo' && !file.type.startsWith('image/')) {
      setMediaError('Please select an image file (JPG, PNG, or WebP).');
      return;
    }
    if (type === 'music' && !file.type.startsWith('audio/')) {
      setMediaError('Please select an MP3 or WAV audio file.');
      return;
    }
    if (type === 'video') {
      if (!file.type.startsWith('video/')) {
        setMediaError('Please select a video file.');
        return;
      }
      const url = URL.createObjectURL(file);
      const vid = document.createElement('video');
      vid.preload = 'metadata';
      vid.onloadedmetadata = () => {
        URL.revokeObjectURL(url);
        if (vid.duration > 30.5) {
          setMediaError('Video must be 30 seconds or shorter.');
          setMediaFile(null);
        } else {
          setMediaFile(file);
        }
      };
      vid.onerror = () => {
        URL.revokeObjectURL(url);
        setMediaFile(file);
      };
      vid.src = url;
      return;
    }
    setMediaFile(file);
  };

  const handleStartRecording = async () => {
    setMediaError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mr = new MediaRecorder(stream);
      recordChunksRef.current = [];
      mr.ondataavailable = (ev) => {
        if (ev.data.size > 0) recordChunksRef.current.push(ev.data);
      };
      mr.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(recordChunksRef.current, { type: mr.mimeType || 'audio/webm' });
        const file = new File([blob], `voice-${Date.now()}.webm`, { type: blob.type });
        setMediaFile(file);
      };
      mr.start();
      mediaRecorderRef.current = mr;
      setRecording(true);
      setRecordSec(0);
      recordTimerRef.current = window.setInterval(() => {
        setRecordSec((s) => {
          if (s >= 59) {
            mr.stop();
            setRecording(false);
            if (recordTimerRef.current) window.clearInterval(recordTimerRef.current);
            return 60;
          }
          return s + 1;
        });
      }, 1000);
    } catch {
      setMediaError('Microphone unavailable. You can upload an audio file instead.');
    }
  };

  const handleStopRecording = () => {
    if (recordTimerRef.current) window.clearInterval(recordTimerRef.current);
    setRecording(false);
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
  };

  const handleSubmitGift = async (e: React.FormEvent) => {
    e.preventDefault();
    setMediaError(null);
    setSubmitOk(null);
    const cleanName = senderName.trim();
    if (!cleanName) {
      setMediaError('Please enter your name (no email needed).');
      return;
    }
    if ((giftType === 'text' || giftType === 'poem') && !giftText.trim()) {
      setMediaError('Please write your message before wrapping.');
      return;
    }
    if ((giftType === 'photo' || giftType === 'video' || giftType === 'voice') && !mediaFile) {
      setMediaError(`Please attach or record your ${giftType} before wrapping.`);
      return;
    }

    setSubmitting(true);
    try {
      let mediaUrl: string | undefined;
      let mediaMime: string | undefined;
      if (mediaFile) {
        const up = await uploadGiftMedia(activeTree.code, `g-${Date.now()}`, mediaFile);
        mediaUrl = up.url;
        mediaMime = up.mime;
      }
      const chosenPen = pens.find((p) => p.id === selectedPenId);
      await onAddGift({
        treeCode: activeTree.code,
        giftType,
        senderName: cleanName.slice(0, 40),
        wrapping,
        hint: giftHint.trim().slice(0, 80) || undefined,
        unlockDate: activeEvent.unlockDate,
        title:
          giftTitle.trim().slice(0, 80) ||
          (giftType === 'pen' && chosenPen ? chosenPen.name : `${giftType.toUpperCase()} from ${cleanName}`),
        textContent: giftType === 'pen' ? chosenPen?.description : giftText.trim().slice(0, 4000) || undefined,
        mediaUrl,
        mediaMime,
        penId: giftType === 'pen' ? selectedPenId : undefined,
        isPresetDualBlades: giftType === 'music' && !mediaFile,
        durationSec: giftType === 'voice' ? recordSec : undefined,
      });
      setGiftTitle('');
      setGiftText('');
      setGiftHint('');
      setMediaFile(null);
      setRecordSec(0);
      setSubmitOk(`Wrapped under ${activeTree.name}! Unlocks on ${countdown?.formattedDate || activeEvent.unlockDate}.`);
      setSubTab('tree');
    } catch (err) {
      setMediaError(err instanceof Error ? err.message : 'Could not save gift.');
    } finally {
      setSubmitting(false);
    }
  };

  const renderGiftContent = (gift: GiftItem) => {
    const linkedPen = gift.penId ? pens.find((p) => p.id === gift.penId) : undefined;
    if (gift.giftType === 'poem') {
      const lines = (gift.textContent || '').split('\n');
      const count = unwrapRevealed && activeUnwrapGift?.id === gift.id ? poemLinesShown : lines.length;
      return (
        <div className="bg-[#18130D] border border-[#D4AF37]/35 rounded-2xl p-5 font-serif-display text-base sm:text-lg leading-relaxed text-[#F7EEDB] space-y-1">
          {lines.slice(0, count).map((line, idx) => (
            <p key={idx} className={line.trim() === '' ? 'h-3' : idx === 0 ? 'text-[#EBD078] text-xl font-semibold mb-2' : ''}>
              {line}
            </p>
          ))}
        </div>
      );
    }
    if (gift.giftType === 'music' || gift.giftType === 'voice') {
      const isPlayingThis = playingGiftId === gift.id;
      return (
        <div className="bg-[#11191D] border border-[#2DD4BF]/35 rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="font-semibold text-sm text-[#F7F1E6]">{gift.title}</p>
              <p className="text-xs text-[#9AB8B4]">
                {gift.isPresetDualBlades
                  ? 'Dual Blades Track · Synthesized Ambient Lute & Chimes'
                  : gift.giftType === 'voice'
                    ? `Voice Note${gift.durationSec ? ` (${gift.durationSec}s)` : ''}`
                    : 'Uploaded Music Track'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => handlePlayMusicGift(gift)}
              className="min-h-[42px] px-4 rounded-xl bg-[#2DD4BF] text-[#0A0A0A] text-xs font-semibold flex items-center gap-1.5"
            >
              {isPlayingThis ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              <span>{isPlayingThis ? 'Pause' : 'Play'}</span>
            </button>
          </div>
          <div className="h-14 flex items-end justify-center gap-1.5">
            {vizBars.map((h, i) => (
              <div
                key={i}
                className="w-2 rounded-t transition-all duration-100"
                style={{
                  height: `${isPlayingThis ? Math.round(h * 100) : 14 + (i % 4) * 8}%`,
                  background: isBirthday
                    ? i % 2 === 0 ? '#F472B6' : '#38BDF8'
                    : i % 2 === 0 ? '#2DD4BF' : '#D9A93C',
                }}
              />
            ))}
          </div>
          {gift.textContent && <p className="text-xs text-[#C9BFB0]">{gift.textContent}</p>}
        </div>
      );
    }
    if (gift.giftType === 'photo' && gift.mediaUrl) {
      return (
        <div className="space-y-2">
          <button
            type="button"
            onClick={() => setFullscreenMedia({ url: gift.mediaUrl!, kind: 'photo', title: gift.title })}
            className="block w-full rounded-2xl overflow-hidden border border-[#D4AF37]/35"
          >
            <img src={gift.mediaUrl} alt={gift.title} className="w-full max-h-72 object-cover" />
          </button>
          {gift.textContent && <p className="text-xs text-[#D8CEBE]">{gift.textContent}</p>}
        </div>
      );
    }
    if (gift.giftType === 'video' && gift.mediaUrl) {
      return (
        <div className="space-y-2">
          <video src={gift.mediaUrl} controls className="w-full max-h-72 rounded-2xl border border-[#D4AF37]/35 bg-black" />
          <button
            type="button"
            onClick={() => setFullscreenMedia({ url: gift.mediaUrl!, kind: 'video', title: gift.title })}
            className="text-xs text-[#2DD4BF] underline"
          >
            Open Full Screen
          </button>
        </div>
      );
    }
    if (gift.giftType === 'pen' && linkedPen) {
      return (
        <div className="bg-[#18130D] border border-[#D4AF37]/40 rounded-2xl p-5 space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs uppercase tracking-[0.14em] text-[#D4AF37]">Fountain Pen Gift</p>
              <p className="font-serif-display text-2xl text-[#F7F1E6]">{linkedPen.name}</p>
              <p className="text-xs text-[#B8AFA0]">{linkedPen.nibSize} · ${linkedPen.priceTTD.toLocaleString()} TTD</p>
            </div>
            <PenTool className="w-6 h-6 text-[#D4AF37] shrink-0" />
          </div>
          <p className="text-xs text-[#D8CEBE]">{linkedPen.description}</p>
          <button
            type="button"
            onClick={() => onInspectPen(linkedPen)}
            className="min-h-[40px] px-4 rounded-xl bg-[#D4AF37] text-[#0A0A0A] text-xs font-semibold"
          >
            Inspect Pen in 3D
          </button>
        </div>
      );
    }
    return (
      <div className="bg-[#18130D] border border-[#D4AF37]/35 rounded-2xl p-5 text-sm text-[#F5EFE4] whitespace-pre-wrap leading-relaxed">
        {gift.textContent || 'A warm gift wrapped with love.'}
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-[75] bg-black/82 flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
      <audio ref={audioElRef} onEnded={() => setPlayingGiftId(null)} className="hidden" />

      <div
        className="w-full max-w-4xl rounded-3xl border border-[#D4AF37]/45 shadow-2xl overflow-hidden flex flex-col max-h-[92dvh]"
        style={{ background: skin.bgGradient }}
      >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 sm:px-6 py-3.5 border-b border-white/10 bg-black/35">
          <div className="flex items-center gap-2.5 min-w-0">
            {isBirthday ? (
              <PartyPopper className="w-5 h-5 text-[#F472B6] shrink-0" />
            ) : (
              <Trees className="w-5 h-5 text-[#2DD4BF] shrink-0" />
            )}
            <div className="min-w-0">
              <h2 className="font-serif-display text-lg sm:text-2xl text-[#F7F1E6] truncate">
                {activeTree.name}
              </h2>
              <p className="text-[11px] text-[#B8AFA0]">
                {isBirthday ? 'Birthday Surprise · Dec 24' : 'Seasonal Gift Tree · Dec 25, 2026'}
                {activeEvent.visibility === 'admin-only' && ' · Admin-Only Preview'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {/* Combined mode switcher when both trees are visible */}
            {visibleEvents.length > 1 && (
              <div className="hidden sm:flex items-center rounded-xl bg-black/45 border border-white/10 p-0.5 mr-1">
                {visibleEvents.map((ev) => (
                  <button
                    key={ev.id}
                    type="button"
                    onClick={() => {
                      onSelectEvent(ev.id);
                      setUnwrapQueue([]);
                    }}
                    className={`min-h-[32px] px-2.5 rounded-lg text-[11px] font-medium transition ${
                      ev.id === activeEvent.id
                        ? ev.type === 'birthday'
                          ? 'bg-[#F472B6] text-[#0A0A0A]'
                          : 'bg-[#2DD4BF] text-[#0A0A0A]'
                        : 'text-[#CFC5B6]'
                    }`}
                  >
                    {ev.title}
                  </button>
                ))}
              </div>
            )}

            <button
              type="button"
              onClick={handleToggleMute}
              className="min-h-[38px] min-w-[38px] rounded-xl bg-black/40 border border-white/15 text-[#F5EFE4] flex items-center justify-center"
              aria-label={muted ? 'Unmute seasonal chimes' : 'Mute seasonal chimes'}
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4 text-[#D4AF37]" />}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[38px] min-w-[38px] rounded-xl bg-black/40 border border-white/15 text-[#F5EFE4] flex items-center justify-center"
              aria-label="Close Gift Tree"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Mobile Combined Mode Switcher */}
        {visibleEvents.length > 1 && (
          <div className="sm:hidden flex gap-1.5 px-4 pt-2.5 bg-black/25">
            {visibleEvents.map((ev) => (
              <button
                key={ev.id}
                type="button"
                onClick={() => {
                  onSelectEvent(ev.id);
                  setUnwrapQueue([]);
                }}
                className={`flex-1 min-h-[34px] rounded-lg text-[11px] font-semibold ${
                  ev.id === activeEvent.id
                    ? ev.type === 'birthday' ? 'bg-[#F472B6] text-[#0A0A0A]' : 'bg-[#2DD4BF] text-[#0A0A0A]'
                    : 'bg-black/40 text-[#CFC5B6] border border-white/10'
                }`}
              >
                {ev.title}
              </button>
            ))}
          </div>
        )}

        {/* Parked Screen for non-admin share link visitors */}
        {isParked && !isAdmin ? (
          <div className="p-10 text-center space-y-3">
            <Trees className="w-10 h-10 text-[#8F877A] mx-auto" />
            <h3 className="font-serif-display text-2xl text-[#F7F1E6]">
              This event is parked, come back soon
            </h3>
            <p className="text-xs text-[#A99E8D] max-w-sm mx-auto">
              All wrapped gifts and memories stay safely preserved for the next celebration.
            </p>
          </div>
        ) : (
          <>
            {/* Sub-Tabs */}
            <div className="flex flex-wrap items-center gap-1.5 px-4 sm:px-6 py-2.5 border-b border-white/10 bg-black/25">
              {(
                [
                  { id: 'tree', label: 'Tree', Icon: Trees },
                  { id: 'leave', label: 'Leave a Gift', Icon: Gift },
                  { id: 'opened', label: `Opened (${openedGifts.length})`, Icon: Sparkles },
                  ...(isAdmin ? [{ id: 'admin' as const, label: 'Admin', Icon: ShieldCheck }] : []),
                ] as const
              ).map(({ id, label, Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setSubTab(id)}
                  className={`min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-medium flex items-center gap-1.5 transition ${
                    subTab === id
                      ? isBirthday
                        ? 'bg-[#F472B6] text-[#0A0A0A]'
                        : 'bg-[#D4AF37] text-[#0A0A0A]'
                      : 'bg-black/35 text-[#D8CEBE] hover:text-white border border-white/10'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{label}</span>
                </button>
              ))}
            </div>

            {/* Body */}
            <div className="p-4 sm:p-6 pb-8 overflow-y-auto overscroll-contain space-y-5 flex-1 min-h-0">
              {subTab === 'tree' && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                  {/* 3D Rotatable Tree Stage */}
                  <div className="lg:col-span-6 relative rounded-2xl border border-white/15 bg-black/35 overflow-hidden">
                    <div
                      ref={mountRef}
                      onPointerDown={(e) => {
                        dragRef.current.active = true;
                        dragRef.current.lastX = e.clientX;
                        dragRef.current.startX = e.clientX;
                        dragRef.current.startY = e.clientY;
                      }}
                      onPointerMove={(e) => {
                        if (!dragRef.current.active) return;
                        dragRef.current.rotY += (e.clientX - dragRef.current.lastX) * 0.012;
                        dragRef.current.lastX = e.clientX;
                      }}
                      onPointerUp={() => { dragRef.current.active = false; }}
                      onPointerCancel={() => { dragRef.current.active = false; }}
                      onPointerLeave={() => { dragRef.current.active = false; }}
                      className="w-full h-[320px] sm:h-[360px] cursor-grab active:cursor-grabbing touch-pan-y"
                    />
                    {/* Lightweight ambient sparkle dots */}
                    <div className="pointer-events-none absolute top-2.5 left-3 text-[10px] uppercase tracking-[0.14em] text-[#EBD078]/80 bg-black/45 px-2.5 py-1 rounded-lg border border-white/10">
                      Drag to rotate 3D tree
                    </div>
                    <div className="pointer-events-none absolute bottom-2.5 right-3 text-[11px] font-mono-tabular text-[#F5EFE4] bg-black/55 px-2.5 py-1 rounded-lg border border-white/10">
                      {treeGifts.length} wrapped gift{treeGifts.length === 1 ? '' : 's'}
                    </div>
                  </div>

                  {/* Right Column: Countdown, Open Gifts, Share, Customize, Senders */}
                  <div className="lg:col-span-6 space-y-4">
                    <div className="rounded-2xl border border-[#D4AF37]/35 bg-black/40 p-4 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-xs font-semibold text-[#EBD078]">
                          {unlocked ? <Sparkles className="w-4 h-4 text-[#2DD4BF]" /> : <Lock className="w-4 h-4 text-[#D4AF37]" />}
                          <span>{unlocked ? 'Gifts Ready to Open!' : countdown?.label}</span>
                        </div>
                        {!unlocked && countdown && (
                          <span className="text-[11px] font-mono-tabular text-[#B8AFA0]">
                            {countdown.days}d {countdown.hours}h {countdown.minutes}m
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap gap-2">
                        {isBirthday && isAdmin && (
                          <button
                            type="button"
                            onClick={() => {
                              const nextArt = advanceBirthdayArtworkCycle();
                              setBirthdayArtModal({ artwork: nextArt, unwrap: true });
                            }}
                            className="min-h-[42px] px-4 rounded-xl bg-gradient-to-r from-[#F472B6] to-[#D4AF37] text-[#0A0A0A] text-xs font-bold flex items-center gap-1.5 shadow-lg"
                          >
                            <Gift className="w-4 h-4" />
                            <span>Unwrap Birthday Artwork</span>
                          </button>
                        )}
                        {unlocked && treeGifts.length > 0 && (
                          <button
                            type="button"
                            onClick={handleStartUnwrap}
                            className="min-h-[42px] px-4 rounded-xl bg-gradient-to-r from-[#D4AF37] to-[#2DD4BF] text-[#0A0A0A] text-xs font-bold flex items-center gap-1.5 shadow-lg"
                          >
                            <Gift className="w-4 h-4" />
                            <span>Open Gifts One-by-One</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setSubTab('leave')}
                          className="min-h-[42px] px-4 rounded-xl bg-[#D4AF37] text-[#0A0A0A] text-xs font-semibold flex items-center gap-1.5"
                        >
                          <Gift className="w-4 h-4" />
                          <span>Leave a Gift</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setShowCustomize((v) => !v)}
                          className="min-h-[42px] px-3.5 rounded-xl bg-black/40 border border-white/15 text-[#F5EFE4] text-xs flex items-center gap-1.5"
                        >
                          <Palette className="w-3.5 h-3.5 text-[#D4AF37]" />
                          <span>Make Your Tree</span>
                        </button>
                        <button
                          type="button"
                          onClick={handleCopyShareLink}
                          className="min-h-[42px] px-3.5 rounded-xl bg-black/40 border border-white/15 text-[#EBD078] text-xs flex items-center gap-1.5"
                        >
                          {copiedLink ? <Check className="w-3.5 h-3.5 text-[#2DD4BF]" /> : <Copy className="w-3.5 h-3.5" />}
                          <span>{copiedLink ? 'Link Copied' : 'Share Link'}</span>
                        </button>
                      </div>
                      <p className="text-[11px] text-[#9E9484] font-mono-tabular truncate">
                        Private link: /tree/{activeTree.code}
                      </p>
                    </div>

                    {/* Make Your Tree Customizer */}
                    {showCustomize && (
                      <div className="rounded-2xl border border-[#2DD4BF]/35 bg-black/45 p-4 space-y-3">
                        <p className="text-xs font-semibold text-[#2DD4BF]">Customize Your Tree</p>
                        <div>
                          <label className="block text-[11px] text-[#B8AFA0] mb-1">Tree Name</label>
                          <input
                            type="text"
                            value={activeTree.name}
                            onChange={(e) => onUpdateTreeConfig(activeTree.code, { name: e.target.value.slice(0, 60) })}
                            className="w-full min-h-[38px] px-3 rounded-lg bg-[#0E0C0A] border border-white/15 text-xs text-[#F5EFE4]"
                          />
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                          <div>
                            <label className="block text-[11px] text-[#B8AFA0] mb-1">Tree Color</label>
                            <select
                              value={activeTree.treeColor}
                              onChange={(e) => onUpdateTreeConfig(activeTree.code, { treeColor: e.target.value as TreeColorId })}
                              className="w-full min-h-[36px] px-2 rounded-lg bg-[#0E0C0A] border border-white/15 text-xs text-[#F5EFE4]"
                            >
                              {TREE_COLOR_OPTIONS.map((o) => (
                                <option key={o.id} value={o.id}>{o.label}</option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label className="block text-[11px] text-[#B8AFA0] mb-1">Topper</label>
                            <select
                              value={activeTree.topper}
                              onChange={(e) => onUpdateTreeConfig(activeTree.code, { topper: e.target.value as TreeTopperId })}
                              className="w-full min-h-[36px] px-2 rounded-lg bg-[#0E0C0A] border border-white/15 text-xs text-[#F5EFE4]"
                            >
                              {TREE_TOPPER_OPTIONS.map((o) => (
                                <option key={o.id} value={o.id}>{o.label}</option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label className="block text-[11px] text-[#B8AFA0] mb-1">Lights</label>
                            <select
                              value={activeTree.lights}
                              onChange={(e) => onUpdateTreeConfig(activeTree.code, { lights: e.target.value as TreeLightsId })}
                              className="w-full min-h-[36px] px-2 rounded-lg bg-[#0E0C0A] border border-white/15 text-xs text-[#F5EFE4]"
                            >
                              {TREE_LIGHT_OPTIONS.map((o) => (
                                <option key={o.id} value={o.id}>{o.label}</option>
                              ))}
                            </select>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Gifts List — strictly hides content before unlock! */}
                    <div className="space-y-2">
                      <p className="text-[11px] uppercase tracking-[0.14em] text-[#D4AF37]">
                        Gifts Under the Tree ({treeGifts.length})
                      </p>
                      {treeGifts.length === 0 ? (
                        <p className="text-xs text-[#9E9484] rounded-xl bg-black/30 border border-white/10 p-4">
                          No gifts wrapped yet. Be the first to leave one!
                        </p>
                      ) : (
                        <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                          {treeGifts.map((g) => {
                            const wrap = WRAPPING_OPTIONS.find((w) => w.id === g.wrapping) || WRAPPING_OPTIONS[0];
                            const canSenderDelete = !unlocked && g.senderToken === mySenderToken;
                            return (
                              <div
                                key={g.id}
                                className="rounded-xl bg-black/40 border border-white/10 px-3.5 py-2.5 flex items-center justify-between gap-2"
                              >
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <div className={`w-8 h-8 rounded-lg bg-gradient-to-br ${wrap.cssBg} flex items-center justify-center shrink-0`}>
                                    {unlocked && g.opened ? (
                                      <Sparkles className="w-4 h-4 text-[#0A0A0A]" />
                                    ) : (
                                      <Lock className="w-3.5 h-3.5 text-[#0A0A0A]" />
                                    )}
                                  </div>
                                  <div className="min-w-0">
                                    <p className="text-xs font-semibold text-[#F5EFE4] truncate">
                                      From {g.senderName}
                                      {unlocked ? ` · ${g.title}` : ' · Sealed Gift'}
                                    </p>
                                    <p className="text-[11px] text-[#9E9484] truncate">
                                      {g.hint ? `Hint: ${g.hint}` : `${wrap.label} wrap`}
                                    </p>
                                  </div>
                                </div>

                                <div className="flex items-center gap-1 shrink-0">
                                  {unlocked && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setUnwrapQueue([g]);
                                        setUnwrapIndex(0);
                                        setUnwrapRevealed(false);
                                      }}
                                      className="px-2.5 py-1 rounded-lg bg-[#2DD4BF]/20 border border-[#2DD4BF]/40 text-[11px] text-[#2DD4BF]"
                                    >
                                      {g.opened ? 'Replay' : 'Open'}
                                    </button>
                                  )}
                                  {isAdmin && (
                                    <button
                                      type="button"
                                      onClick={() => onMarkGift(g.id, { reported: !g.reported })}
                                      title="Report / flag gift"
                                      className={`p-1.5 rounded-lg border text-[11px] ${
                                        g.reported
                                          ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                                          : 'border-white/10 text-[#9E9484] hover:text-amber-300'
                                      }`}
                                    >
                                      <Flag className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                  {(canSenderDelete || isAdmin) && (
                                    <button
                                      type="button"
                                      onClick={() => onRemoveGift(g.id, isAdmin ? 'admin-removed' : 'sender-pre-unlock')}
                                      title="Delete gift"
                                      className="p-1.5 rounded-lg border border-white/10 text-[#9E9484] hover:text-red-400"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* Leave a Gift Wizard (7 Gift Types, Name Only, No Email) */}
              {subTab === 'leave' && (
                <form onSubmit={handleSubmitGift} className="max-w-2xl mx-auto space-y-4">
                  <div className="space-y-1">
                    <h3 className="font-serif-display text-2xl text-[#F7F1E6]">Wrap a Gift for {activeTree.name}</h3>
                    <p className="text-xs text-[#A99E8D]">
                      Name only — no email required. Content stays locked until {countdown?.formattedDate || activeEvent.unlockDate}.
                    </p>
                  </div>

                  {mediaError && (
                    <div className="rounded-xl bg-red-950/60 border border-red-500/45 px-3.5 py-2.5 text-xs text-red-200">
                      {mediaError}
                    </div>
                  )}
                  {submitOk && (
                    <div className="rounded-xl bg-emerald-950/60 border border-emerald-400/45 px-3.5 py-2.5 text-xs text-emerald-200">
                      {submitOk}
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs text-[#CFC5B6] mb-1">Your Name</label>
                      <input
                        type="text"
                        required
                        value={senderName}
                        onChange={(e) => setSenderName(e.target.value)}
                        placeholder="e.g. Alex"
                        className="w-full min-h-[42px] px-3 rounded-xl bg-black/45 border border-white/15 text-xs text-[#F5EFE4]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-[#CFC5B6] mb-1">Gift Title (optional)</label>
                      <input
                        type="text"
                        value={giftTitle}
                        onChange={(e) => setGiftTitle(e.target.value)}
                        placeholder="e.g. Winter Wish"
                        className="w-full min-h-[42px] px-3 rounded-xl bg-black/45 border border-white/15 text-xs text-[#F5EFE4]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs text-[#CFC5B6] mb-1.5">Gift Type</label>
                    <div className="flex flex-wrap gap-1.5">
                      {GIFT_TYPE_OPTIONS.map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => {
                            setGiftType(t.id);
                            setMediaFile(null);
                            setMediaError(null);
                          }}
                          className={`min-h-[34px] px-3 rounded-xl text-xs font-medium border transition ${
                            giftType === t.id
                              ? 'bg-[#D4AF37] text-[#0A0A0A] border-[#D4AF37]'
                              : 'bg-black/35 text-[#D8CEBE] border-white/15'
                          }`}
                        >
                          {t.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {(giftType === 'text' || giftType === 'poem') && (
                    <div>
                      <label className="block text-xs text-[#CFC5B6] mb-1">
                        {giftType === 'poem' ? 'Poem (line by line reveal on unlock)' : 'Message'}
                      </label>
                      <textarea
                        rows={5}
                        required
                        value={giftText}
                        onChange={(e) => setGiftText(e.target.value)}
                        placeholder={giftType === 'poem' ? 'Write your poem...' : 'Write your heartfelt note...'}
                        className="w-full px-3 py-2.5 rounded-xl bg-black/45 border border-white/15 text-xs text-[#F5EFE4]"
                      />
                    </div>
                  )}

                  {giftType === 'photo' && (
                    <div className="space-y-1.5">
                      <label className="block text-xs text-[#CFC5B6]">Upload Photo (max 5 MB)</label>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => handleFilePick(e.target.files?.[0] || null, 'photo')}
                        className="text-xs text-[#D8CEBE]"
                      />
                    </div>
                  )}

                  {giftType === 'video' && (
                    <div className="space-y-1.5">
                      <label className="block text-xs text-[#CFC5B6]">Upload Video (≤30 sec, max 25 MB)</label>
                      <input
                        type="file"
                        accept="video/*"
                        onChange={(e) => handleFilePick(e.target.files?.[0] || null, 'video')}
                        className="text-xs text-[#D8CEBE]"
                      />
                    </div>
                  )}

                  {giftType === 'voice' && (
                    <div className="rounded-xl bg-black/35 border border-white/15 p-3.5 space-y-2.5">
                      <div className="flex flex-wrap items-center gap-2">
                        {!recording ? (
                          <button
                            type="button"
                            onClick={handleStartRecording}
                            className="min-h-[38px] px-3.5 rounded-lg bg-[#2DD4BF] text-[#0A0A0A] text-xs font-semibold flex items-center gap-1.5"
                          >
                            <Mic className="w-3.5 h-3.5" />
                            <span>Record Voice (≤60s)</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={handleStopRecording}
                            className="min-h-[38px] px-3.5 rounded-lg bg-red-500 text-white text-xs font-semibold flex items-center gap-1.5"
                          >
                            <Square className="w-3.5 h-3.5" />
                            <span>Stop ({recordSec}s)</span>
                          </button>
                        )}
                        <input
                          type="file"
                          accept="audio/*"
                          onChange={(e) => handleFilePick(e.target.files?.[0] || null, 'voice')}
                          className="text-[11px] text-[#B8AFA0]"
                        />
                      </div>
                      {mediaFile && <p className="text-[11px] text-emerald-300">Ready: {mediaFile.name}</p>}
                    </div>
                  )}

                  {giftType === 'music' && (
                    <div className="rounded-xl bg-black/35 border border-white/15 p-3.5 space-y-2">
                      <label className="block text-xs text-[#CFC5B6] flex items-center gap-1.5">
                        <Music className="w-3.5 h-3.5 text-[#2DD4BF]" />
                        <span>Upload MP3/WAV (or leave blank to gift the Dual Blades Synth Track)</span>
                      </label>
                      <input
                        type="file"
                        accept="audio/mpeg,audio/wav,audio/*"
                        onChange={(e) => handleFilePick(e.target.files?.[0] || null, 'music')}
                        className="text-xs text-[#D8CEBE]"
                      />
                    </div>
                  )}

                  {giftType === 'pen' && (
                    <div>
                      <label className="block text-xs text-[#CFC5B6] mb-1">Choose Fountain Pen from Studio</label>
                      <select
                        value={selectedPenId}
                        onChange={(e) => setSelectedPenId(e.target.value)}
                        className="w-full min-h-[42px] px-3 rounded-xl bg-black/45 border border-white/15 text-xs text-[#F5EFE4]"
                      >
                        {pens.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name} — ${p.priceTTD.toLocaleString()} TTD
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs text-[#CFC5B6] mb-1.5">Wrapping</label>
                      <div className="flex flex-wrap gap-1.5">
                        {WRAPPING_OPTIONS.map((w) => (
                          <button
                            key={w.id}
                            type="button"
                            onClick={() => setWrapping(w.id)}
                            className={`min-h-[34px] px-3 rounded-xl text-xs font-medium border bg-gradient-to-br ${w.cssBg} text-[#0A0A0A] ${
                              wrapping === w.id ? 'border-white ring-2 ring-white/50' : 'border-transparent opacity-80'
                            }`}
                          >
                            {w.label}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs text-[#CFC5B6] mb-1">Optional Hint</label>
                      <input
                        type="text"
                        value={giftHint}
                        onChange={(e) => setGiftHint(e.target.value)}
                        placeholder="e.g. Open by candlelight"
                        className="w-full min-h-[40px] px-3 rounded-xl bg-black/45 border border-white/15 text-xs text-[#F5EFE4]"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="min-h-[44px] px-6 rounded-xl bg-[#D4AF37] text-[#0A0A0A] text-xs font-bold hover:bg-[#E7C658] disabled:opacity-60"
                  >
                    {submitting ? 'Wrapping Gift...' : 'Wrap & Lock Gift Under Tree'}
                  </button>
                </form>
              )}

              {/* Replayable Opened Gifts Gallery */}
              {subTab === 'opened' && (
                <div className="space-y-4">
                  {openedGifts.length === 0 ? (
                    <div className="text-center py-10 space-y-2 text-[#A99E8D]">
                      <Lock className="w-7 h-7 mx-auto text-[#D4AF37]" />
                      <p className="text-sm text-[#F5EFE4]">No gifts opened yet.</p>
                      <p className="text-xs">
                        {unlocked
                          ? 'Tap "Open Gifts One-by-One" on the Tree tab to unwrap!'
                          : `Gifts stay sealed until ${countdown?.formattedDate || activeEvent.unlockDate}.`}
                      </p>
                    </div>
                  ) : (
                    openedGifts.map((g) => (
                      <div key={g.id} className="rounded-2xl bg-black/40 border border-[#D4AF37]/30 p-4 space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <p className="font-serif-display text-xl text-[#EBD078]">{g.title}</p>
                            <p className="text-xs text-[#A99E8D]">From {g.senderName} · {g.giftType.toUpperCase()}</p>
                          </div>
                        </div>
                        {renderGiftContent(g)}
                      </div>
                    ))
                  )}
                </div>
              )}

              {/* Admin Seasonal Engine Panel */}
              {subTab === 'admin' && isAdmin && (
                <SeasonalAdminPanel
                  events={events}
                  trees={trees}
                  gifts={gifts}
                  logs={logs}
                  onSetVisibility={onSetVisibility}
                  onToggleFlag={onToggleFlag}
                  onCloneEvent={onCloneEvent}
                  onOpenEventTree={(id) => {
                    onSelectEvent(id);
                    setSubTab('tree');
                  }}
                />
              )}
            </div>
          </>
        )}
      </div>

      {/* One-by-One Unwrap Theater Overlay */}
      {activeUnwrapGift && (
        <div className="fixed inset-0 z-[85] bg-black/90 flex items-center justify-center p-4">
          <div className="w-full max-w-xl rounded-3xl border border-[#D4AF37]/55 bg-[#120F0C] p-6 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between">
              <p className="text-xs font-mono-tabular text-[#D4AF37]">
                Gift {unwrapIndex + 1} of {unwrapQueue.length} · From {activeUnwrapGift.senderName}
              </p>
              <button
                type="button"
                onClick={() => {
                  seasonalAudio.stopAll();
                  setPlayingGiftId(null);
                  setUnwrapQueue([]);
                }}
                className="p-1.5 rounded-lg border border-white/15 text-[#F5EFE4]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {!unwrapRevealed ? (
              <div className="py-10 text-center space-y-5">
                <div className="w-24 h-24 mx-auto rounded-2xl bg-gradient-to-br from-[#D9A93C] to-[#157F7A] flex items-center justify-center shadow-2xl animate-pulse">
                  <Gift className="w-12 h-12 text-[#0A0A0A]" />
                </div>
                <div className="space-y-1">
                  <h3 className="font-serif-display text-2xl text-[#F7F1E6]">A Gift from {activeUnwrapGift.senderName}</h3>
                  {activeUnwrapGift.hint && (
                    <p className="text-xs italic text-[#EBD078]">&ldquo;{activeUnwrapGift.hint}&rdquo;</p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={handleRevealCurrent}
                  className="min-h-[46px] px-7 rounded-xl bg-[#D4AF37] text-[#0A0A0A] text-sm font-bold hover:bg-[#E7C658]"
                >
                  Unwrap Gift
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                <h3 className="font-serif-display text-2xl text-[#EBD078]">{activeUnwrapGift.title}</h3>
                {renderGiftContent(activeUnwrapGift)}
                <div className="flex justify-end gap-2 pt-2">
                  {unwrapIndex + 1 < unwrapQueue.length ? (
                    <button
                      type="button"
                      onClick={() => {
                        seasonalAudio.stopAll();
                        setPlayingGiftId(null);
                        setUnwrapIndex((i) => i + 1);
                        setUnwrapRevealed(false);
                      }}
                      className="min-h-[42px] px-5 rounded-xl bg-[#2DD4BF] text-[#0A0A0A] text-xs font-bold"
                    >
                      Next Gift →
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        seasonalAudio.stopAll();
                        setPlayingGiftId(null);
                        setUnwrapQueue([]);
                        setSubTab('opened');
                      }}
                      className="min-h-[42px] px-5 rounded-xl bg-[#D4AF37] text-[#0A0A0A] text-xs font-bold"
                    >
                      View Opened Gallery
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Fullscreen Photo / Video Viewer */}
      {fullscreenMedia && (
        <div
          className="fixed inset-0 z-[95] bg-black/95 flex flex-col items-center justify-center p-4 gap-3"
          onClick={() => setFullscreenMedia(null)}
        >
          <p className="text-sm text-[#EBD078] font-serif-display">{fullscreenMedia.title}</p>
          {fullscreenMedia.kind === 'photo' ? (
            <img src={fullscreenMedia.url} alt={fullscreenMedia.title} className="max-w-full max-h-[80vh] rounded-xl" />
          ) : (
            <video src={fullscreenMedia.url} controls autoPlay className="max-w-full max-h-[80vh] rounded-xl" />
          )}
          <button
            type="button"
            onClick={() => setFullscreenMedia(null)}
            className="min-h-[40px] px-4 rounded-xl bg-[#D4AF37] text-[#0A0A0A] text-xs font-semibold"
          >
            Close
          </button>
        </div>
      )}

      <ArtworkLightbox
        artwork={birthdayArtModal?.artwork ?? null}
        isAdmin={isAdmin && isBirthday}
        unwrapReveal={Boolean(birthdayArtModal?.unwrap)}
        onClose={() => setBirthdayArtModal(null)}
      />
    </div>
  );
};
