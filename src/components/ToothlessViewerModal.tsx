import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  DoorOpen,
  Image as ImageIcon,
  Lightbulb,
  MessageSquare,
  Music,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  X,
} from 'lucide-react';
import {
  buildMcLarenMesh,
  MCLAREN_PAINT_OPTIONS,
  type McLarenAssembly,
} from '../three/buildMcLarenMesh';

interface ToothlessViewerModalProps {
  open: boolean;
  onClose: () => void;
}

const FEATURED_CAR_MP3 = {
  id: 'hislerim',
  title: 'Serhat Durmuş — Hislerim (ft. Zerrin)',
  src: '/assets/aistudio/Serhat_Durmus_-_Hislerim__ft._Zerrin__262034ec.mp3',
};

const PLACEHOLDER_TUNES = [
  { id: 'night-drive', title: 'Midnight Cruise (Placeholder)', bpm: 92, freqs: [110, 130.8, 164.8, 146.8] },
  { id: 'trini-bass', title: 'Port of Spain Drift (Placeholder)', bpm: 108, freqs: [98, 123.5, 146.8, 130.8] },
  { id: 'baccara-noir', title: 'Black Baccara Noir (Placeholder)', bpm: 78, freqs: [82.4, 110, 123.5, 98] },
];

const PLACEHOLDER_PHOTOS = [
  { id: 1, title: 'McLaren 720S Front — Teal Blue', img: '/assets/aistudio/images-4_0f7bccff.jpeg' },
  { id: 2, title: 'McLaren 720S Side Profile', img: '/assets/aistudio/images-2_74be8c02.jpeg' },
  { id: 3, title: 'McLaren Dihedral Doors Open', img: '/assets/aistudio/images-3_62b84f07.jpeg' },
  { id: 4, title: 'McLaren Rear Diffuser & Spoiler', img: '/assets/aistudio/images-1_45b7c0e0.jpeg' },
];

export const ToothlessViewerModal: React.FC<ToothlessViewerModalProps> = ({ open, onClose }) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const assemblyRef = useRef<McLarenAssembly | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);

  const [paintId, setPaintId] = useState(MCLAREN_PAINT_OPTIONS[0].id);
  const [doorsOpen, setDoorsOpen] = useState(false);
  const [headlightsOn, setHeadlightsOn] = useState(false);
  const [underglowOn, setUnderglowOn] = useState(true);
  const [underglowBrightness, setUnderglowBrightness] = useState(0.72);
  const [musicReactive, setMusicReactive] = useState(true);
  const [showPhotos, setShowPhotos] = useState(false);
  const [playingTuneId, setPlayingTuneId] = useState<string | null>(null);
  const [volume, setVolume] = useState(0.8);
  const [audioError, setAudioError] = useState<string | null>(null);
  const [talkStatus, setTalkStatus] = useState<string | null>(null);

  const musicReactiveRef = useRef(musicReactive);
  musicReactiveRef.current = musicReactive;
  const playingTuneIdRef = useRef<string | null>(playingTuneId);
  playingTuneIdRef.current = playingTuneId;

  // Isolated audio engine + AnalyserNode for real-time beat-reactive lights
  const mp3AudioRef = useRef<HTMLAudioElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const mediaSourceCreatedRef = useRef(false);
  const freqDataRef = useRef<Uint8Array<ArrayBuffer> | null>(null);
  const synthBeatPulseRef = useRef(0);
  const tuneTimerRef = useRef<number | null>(null);

  const ensureAudioContext = (): AudioContext | null => {
    try {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!audioCtxRef.current) {
        audioCtxRef.current = new AC();
      }
      const ctx = audioCtxRef.current;
      if (ctx.state === 'suspended') {
        void ctx.resume();
      }
      if (!analyserRef.current) {
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 128;
        analyser.smoothingTimeConstant = 0.72;
        analyser.connect(ctx.destination);
        analyserRef.current = analyser;
        freqDataRef.current = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));
      }
      return ctx;
    } catch {
      return null;
    }
  };

  const connectMp3ToAnalyser = () => {
    const el = mp3AudioRef.current;
    if (!el || mediaSourceCreatedRef.current) return;
    const ctx = ensureAudioContext();
    if (!ctx || !analyserRef.current) return;
    try {
      const srcNode = ctx.createMediaElementSource(el);
      srcNode.connect(analyserRef.current);
      mediaSourceCreatedRef.current = true;
    } catch {
      // Fallback gracefully if already connected or restricted
    }
  };

  const stopMusic = () => {
    if (tuneTimerRef.current) {
      window.clearInterval(tuneTimerRef.current);
      tuneTimerRef.current = null;
    }
    if (mp3AudioRef.current) {
      mp3AudioRef.current.pause();
    }
    synthBeatPulseRef.current = 0;
    setPlayingTuneId(null);
  };

  const toggleFeaturedMp3 = () => {
    setAudioError(null);
    if (playingTuneId === FEATURED_CAR_MP3.id) {
      stopMusic();
      return;
    }
    stopMusic();
    const el = mp3AudioRef.current;
    if (!el) return;
    ensureAudioContext();
    connectMp3ToAnalyser();
    el.volume = volume;
    const playPromise = el.play();
    if (playPromise && typeof playPromise.then === 'function') {
      playPromise
        .then(() => setPlayingTuneId(FEATURED_CAR_MP3.id))
        .catch(() => {
          setAudioError('Tap again to allow audio playback in your browser.');
          setPlayingTuneId(null);
        });
    } else {
      setPlayingTuneId(FEATURED_CAR_MP3.id);
    }
  };

  const toggleTune = (tune: (typeof PLACEHOLDER_TUNES)[number]) => {
    setAudioError(null);
    if (playingTuneId === tune.id) {
      stopMusic();
      return;
    }
    stopMusic();
    const ctx = ensureAudioContext();
    if (!ctx || !analyserRef.current) return;
    const analyser = analyserRef.current;
    let step = 0;
    const playNote = () => {
      if (!audioCtxRef.current) return;
      const c = audioCtxRef.current;
      const now = c.currentTime;
      const f = tune.freqs[step % tune.freqs.length];
      step += 1;
      synthBeatPulseRef.current = 1.0;

      const osc = c.createOscillator();
      const sub = c.createOscillator();
      const filter = c.createBiquadFilter();
      const gain = c.createGain();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, now);
      sub.type = 'sine';
      sub.frequency.setValueAtTime(f * 0.5, now);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(420, now);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(0.11 * Math.max(0.1, volume), now + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.55);

      osc.connect(filter);
      sub.connect(filter);
      filter.connect(gain);
      gain.connect(analyser);

      osc.start(now);
      sub.start(now);
      osc.stop(now + 0.6);
      sub.stop(now + 0.6);
    };
    playNote();
    const intervalMs = Math.round((60 / tune.bpm) * 1000);
    tuneTimerRef.current = window.setInterval(playNote, intervalMs);
    setPlayingTuneId(tune.id);
  };

  // [Talk To Car]: friendly dual-tone supercar horn/chirp + double headlight flash light show!
  const handleTalkToCar = () => {
    assemblyRef.current?.triggerTalkShow();
    setTalkStatus('McLaren responded! *beep-beep* ✨');
    window.setTimeout(() => setTalkStatus(null), 2200);

    const ctx = ensureAudioContext();
    if (!ctx) return;
    const playChirp = (offset: number, f1: number, f2: number) => {
      const now = ctx.currentTime + offset;
      [f1, f2].forEach((freq) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now);
        g.gain.setValueAtTime(0.001, now);
        g.gain.exponentialRampToValueAtTime(0.11, now + 0.02);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.18);
      });
    };
    playChirp(0.0, 440, 554.37);
    playChirp(0.24, 523.25, 659.25);
  };

  useEffect(() => {
    if (!open) {
      stopMusic();
      setDoorsOpen(false);
      setHeadlightsOn(false);
      setShowPhotos(false);
      setTalkStatus(null);
    }
  }, [open]);

  useEffect(() => {
    if (mp3AudioRef.current) {
      mp3AudioRef.current.volume = volume;
    }
  }, [volume]);

  useEffect(() => {
    return () => {
      stopMusic();
      audioCtxRef.current?.close?.().catch(() => {});
    };
  }, []);

  useEffect(() => {
    assemblyRef.current?.setDoorsOpen(doorsOpen);
  }, [doorsOpen]);

  useEffect(() => {
    assemblyRef.current?.setHeadlightsOn(headlightsOn);
  }, [headlightsOn]);

  useEffect(() => {
    assemblyRef.current?.setUnderglowOn(underglowOn);
  }, [underglowOn]);

  useEffect(() => {
    assemblyRef.current?.setUnderglowBrightness(underglowBrightness);
  }, [underglowBrightness]);

  useEffect(() => {
    const opt = MCLAREN_PAINT_OPTIONS.find((p) => p.id === paintId);
    if (opt) {
      assemblyRef.current?.setPaintColor(opt.hex, opt.underglowHex);
    }
  }, [paintId]);

  useEffect(() => {
    if (!open) return;
    const host = mountRef.current;
    if (!host) return;

    const width = host.clientWidth || 720;
    const height = host.clientHeight || 420;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x090a0d);
    scene.fog = new THREE.Fog(0x090a0d, 13, 28);

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 60);
    camera.position.set(4.85, 2.05, 5.15);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.32;
    host.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.minDistance = 1.35;
    controls.maxDistance = 12;
    controls.maxPolarAngle = Math.PI * 0.495;
    controls.target.set(0, 0.58, 0);
    controls.update();
    controlsRef.current = controls;

    // Showroom studio lighting
    const keyLight = new THREE.DirectionalLight(0xfff6e5, 2.4);
    keyLight.position.set(5.5, 8.5, 6);
    keyLight.castShadow = true;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x00d9ff, 1.1);
    rimLight.position.set(-6, 4.5, -5);
    scene.add(rimLight);

    const fillLight = new THREE.HemisphereLight(0xdff6ff, 0x16141a, 0.88);
    scene.add(fillLight);

    const spot = new THREE.SpotLight(0xffffff, 2.6, 20, Math.PI / 3, 0.42, 1.1);
    spot.position.set(0, 6.5, 0.5);
    scene.add(spot);

    // Matte satin obsidian turntable floor with gold trim ring (diffuses horizontal underglow softly)
    const floor = new THREE.Mesh(
      new THREE.CylinderGeometry(4.3, 4.5, 0.12, 64),
      new THREE.MeshStandardMaterial({ color: 0x111216, roughness: 0.44, metalness: 0.28 })
    );
    floor.position.y = -0.06;
    floor.receiveShadow = true;
    scene.add(floor);

    const goldRing = new THREE.Mesh(
      new THREE.TorusGeometry(3.9, 0.025, 12, 96),
      new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.9, roughness: 0.2 })
    );
    goldRing.rotation.x = Math.PI / 2;
    goldRing.position.y = 0.005;
    scene.add(goldRing);

    const activeOpt =
      MCLAREN_PAINT_OPTIONS.find((p) => p.id === paintId) ?? MCLAREN_PAINT_OPTIONS[0];
    const assembly = buildMcLarenMesh({
      scale: 1.0,
      withLightCones: true,
      initialColorHex: activeOpt.hex,
      initialUnderglowHex: activeOpt.underglowHex,
    });
    assembly.setDoorsOpen(doorsOpen);
    assembly.setHeadlightsOn(headlightsOn);
    assembly.setUnderglowOn(underglowOn);
    assembly.setUnderglowBrightness(underglowBrightness);
    assembly.group.scale.setScalar(0.75);
    scene.add(assembly.group);
    assemblyRef.current = assembly;

    let raf = 0;
    let last = performance.now();
    let enterProgress = 0;

    const animate = (now: number) => {
      raf = requestAnimationFrame(animate);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      if (enterProgress < 1) {
        enterProgress = Math.min(1, enterProgress + dt * 2.4);
        const eased = 1 - Math.pow(1 - enterProgress, 3);
        assembly.group.scale.setScalar(0.75 + eased * 0.25);
      }

      // Compute real-time beat energy (0..1) from Web Audio AnalyserNode
      let beatEnergy = 0;
      if (musicReactiveRef.current && playingTuneIdRef.current) {
        if (analyserRef.current && freqDataRef.current) {
          analyserRef.current.getByteFrequencyData(freqDataRef.current);
          let bassSum = 0;
          const bins = Math.min(12, freqDataRef.current.length);
          for (let i = 0; i < bins; i++) {
            bassSum += freqDataRef.current[i];
          }
          const avg = bassSum / (bins * 255);
          beatEnergy = Math.min(1, Math.pow(avg * 1.45, 1.35));
        }
        // Blend fallback pulse for synth tunes
        if (synthBeatPulseRef.current > 0.01) {
          beatEnergy = Math.max(beatEnergy, synthBeatPulseRef.current);
          synthBeatPulseRef.current = Math.max(0, synthBeatPulseRef.current - dt * 2.8);
        }
      }

      assembly.updateAnimation(dt, beatEnergy, musicReactiveRef.current && Boolean(playingTuneIdRef.current));
      controls.update();
      renderer.render(scene, camera);
    };
    raf = requestAnimationFrame(animate);

    const onResize = () => {
      const w = host.clientWidth || 720;
      const h = host.clientHeight || 420;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    return () => {
      window.removeEventListener('resize', onResize);
      cancelAnimationFrame(raf);
      controls.dispose();
      assembly.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === host) {
        host.removeChild(renderer.domElement);
      }
      assemblyRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/88 flex items-center justify-center p-2 sm:p-5 overflow-y-auto">
      <div className="w-full max-w-4xl bg-[#100D0B] border border-[#D4AF37]/50 rounded-2xl shadow-2xl overflow-hidden my-auto animate-page-turn">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 sm:px-6 py-3.5 border-b border-[#D4AF37]/25 bg-[#0A0807]">
          <div className="min-w-0">
            <h2 className="font-serif-display text-xl sm:text-2xl text-[#F5EFE4] font-semibold truncate">
              McLaren 720S — WAVELORD 2255
            </h2>
            <p className="text-[11px] sm:text-xs text-[#EBD078] truncate">
              Dihedral Butterfly Doors · Music-Reactive Lights · Front &amp; Rear Plates
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              stopMusic();
              onClose();
            }}
            className="min-h-[40px] min-w-[40px] rounded-xl bg-[#1C1713] border border-[#D4AF37]/30 text-[#EAE2D3] flex items-center justify-center hover:border-[#D4AF37] shrink-0"
            aria-label="Close McLaren Viewer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 3D Viewport */}
        {!showPhotos ? (
          <div className="relative w-full h-[340px] sm:h-[430px] bg-[#090A0D]">
            <div ref={mountRef} className="w-full h-full touch-none" />
            <div className="pointer-events-none absolute top-3 left-3 bg-black/70 border border-[#D4AF37]/30 rounded-lg px-3 py-1 text-[11px] text-[#EBD078]">
              Drag to orbit 360° · Pinch / Scroll to zoom
            </div>
            {talkStatus && (
              <div className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 bg-[#0C0E12]/90 border border-[#00E5FF]/60 rounded-xl px-4 py-1.5 text-xs font-semibold text-[#C7F9FF] shadow-xl">
                {talkStatus}
              </div>
            )}
            <button
              type="button"
              onClick={() => {
                if (cameraRef.current && controlsRef.current) {
                  cameraRef.current.position.set(4.85, 2.05, 5.15);
                  controlsRef.current.target.set(0, 0.58, 0);
                  controlsRef.current.update();
                }
              }}
              className="absolute top-3 right-3 min-h-[34px] px-2.5 py-1 rounded-lg bg-black/75 border border-white/15 text-[11px] text-[#EAE2D3] flex items-center gap-1 hover:border-[#D4AF37]"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>
          </div>
        ) : (
          <div className="p-4 sm:p-6 bg-[#0E0B09] space-y-4 max-h-[430px] overflow-y-auto">
            <div className="flex items-center justify-between">
              <p className="text-xs text-[#EBD078] font-medium">
                McLaren 720S Reference Gallery (Toothless Mazda coming later as Car #2)
              </p>
              <button
                type="button"
                onClick={() => setShowPhotos(false)}
                className="text-xs text-[#D4AF37] underline"
              >
                Back to 3D Car
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {PLACEHOLDER_PHOTOS.map((p) => (
                <div
                  key={p.id}
                  className="rounded-xl bg-[#1A1614] border border-[#D4AF37]/30 overflow-hidden"
                >
                  <img
                    src={p.img}
                    alt={p.title}
                    className="w-full aspect-[16/10] object-cover"
                  />
                  <p className="px-3 py-2 text-[11px] font-medium text-[#EAE2D3]">{p.title}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Controls Panel */}
        <div className="p-4 sm:p-5 bg-[#120F0C] border-t border-[#D4AF37]/20 space-y-3">
          {/* Paint Colour Switcher */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] uppercase tracking-[0.14em] text-[#D4AF37] mr-1">
              Paint:
            </span>
            {MCLAREN_PAINT_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setPaintId(opt.id)}
                className={`min-h-[36px] px-3 py-1 rounded-xl text-[11px] font-semibold flex items-center gap-1.5 border transition ${
                  paintId === opt.id
                    ? 'border-[#D4AF37] bg-[#241C16] text-[#F5EFE4]'
                    : 'border-white/15 bg-[#171310] text-[#CFC5B6] hover:border-[#D4AF37]/50'
                }`}
              >
                <span
                  className="w-3.5 h-3.5 rounded-full border border-white/40"
                  style={{ backgroundColor: opt.hex }}
                />
                <span>{opt.label}</span>
              </button>
            ))}
          </div>

          {/* Doors, Lights, Underglow, Music Reactive, Talk To Car, Photos */}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setDoorsOpen((v) => !v)}
              className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 border transition ${
                doorsOpen
                  ? 'bg-[#D4AF37] text-[#0A0A0A] border-[#D4AF37]'
                  : 'bg-[#1D1813] text-[#F3DFA0] border-[#D4AF37]/35 hover:border-[#D4AF37]'
              }`}
            >
              <DoorOpen className="w-4 h-4" />
              <span>{doorsOpen ? 'Close Doors' : 'Open Doors'}</span>
            </button>

            <button
              type="button"
              onClick={() => setHeadlightsOn((v) => !v)}
              className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 border transition ${
                headlightsOn
                  ? 'bg-[#F5E092] text-[#0A0A0A] border-[#F5E092]'
                  : 'bg-[#1D1813] text-[#F3DFA0] border-[#D4AF37]/35 hover:border-[#D4AF37]'
              }`}
            >
              <Lightbulb className="w-4 h-4" />
              <span>{headlightsOn ? 'Headlights ON' : 'Headlights OFF'}</span>
            </button>

            <button
              type="button"
              onClick={() => setUnderglowOn((v) => !v)}
              className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 border transition ${
                underglowOn
                  ? 'bg-[#009BB5] text-[#041418] border-[#00E5FF]'
                  : 'bg-[#1D1813] text-[#CFC5B6] border-white/15 hover:border-[#00E5FF]/60'
              }`}
            >
              <Sparkles className="w-4 h-4" />
              <span>{underglowOn ? 'Underglow ON' : 'Underglow OFF'}</span>
            </button>

            <label className="min-h-[40px] px-3 py-1.5 rounded-xl bg-[#171310] border border-white/15 flex items-center gap-2 text-[11px] text-[#CFC5B6]">
              <span className="text-[#EBD078] font-medium whitespace-nowrap">
                Underglow Brightness:
              </span>
              <input
                type="range"
                min={0.35}
                max={1.2}
                step={0.05}
                value={underglowBrightness}
                onChange={(e) => setUnderglowBrightness(Number(e.target.value))}
                className="w-20 accent-[#00E5FF]"
                aria-label="Underglow Brightness"
              />
              <span className="w-11 text-[10px] text-[#9EF3FF] font-mono-tabular">
                {underglowBrightness < 0.58 ? 'Low' : underglowBrightness < 0.92 ? 'Med' : 'High'}
              </span>
            </label>

            <button
              type="button"
              onClick={() => setMusicReactive((v) => !v)}
              className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 border transition ${
                musicReactive
                  ? 'bg-[#5D1E96] text-[#F5EFE4] border-[#C084FC]'
                  : 'bg-[#1D1813] text-[#CFC5B6] border-white/15 hover:border-[#C084FC]/60'
              }`}
            >
              <span>🎵 Car Responds To Music: {musicReactive ? 'ON' : 'OFF'}</span>
            </button>

            <button
              type="button"
              onClick={handleTalkToCar}
              className="min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 border bg-[#1B2228] text-[#9EF3FF] border-[#00E5FF]/45 hover:border-[#00E5FF] transition"
            >
              <MessageSquare className="w-4 h-4" />
              <span>Talk To Car</span>
            </button>

            <button
              type="button"
              onClick={() => setShowPhotos((v) => !v)}
              className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 border transition ${
                showPhotos
                  ? 'bg-[#3A020D] text-[#F5EFE4] border-[#D4AF37]/60'
                  : 'bg-[#1D1813] text-[#EAE2D3] border-white/15 hover:border-[#D4AF37]'
              }`}
            >
              <ImageIcon className="w-4 h-4" />
              <span>{showPhotos ? 'Explore 3D' : 'View Photos'}</span>
            </button>
          </div>

          {/* McLaren Sound System */}
          <div className="pt-2 border-t border-white/10 space-y-2.5">
            <audio
              ref={mp3AudioRef}
              src={FEATURED_CAR_MP3.src}
              preload="metadata"
              loop
              onEnded={() => setPlayingTuneId(null)}
              onError={() => {
                setAudioError('Could not load Hislerim MP3 audio.');
                setPlayingTuneId(null);
              }}
              className="hidden"
            />

            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[11px] uppercase tracking-[0.14em] text-[#D4AF37] flex items-center gap-1.5">
                <Music className="w-3.5 h-3.5" />
                <span>McLaren Sound System</span>
              </p>
              <label className="flex items-center gap-2 text-[11px] text-[#CFC5B6]">
                <span>Vol</span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={volume}
                  onChange={(e) => setVolume(Number(e.target.value))}
                  className="w-20 accent-[#D4AF37]"
                  aria-label="McLaren Sound System volume"
                />
              </label>
            </div>

            {audioError && <p className="text-[11px] text-[#F5C2C7]">{audioError}</p>}

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={toggleFeaturedMp3}
                className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 border transition ${
                  playingTuneId === FEATURED_CAR_MP3.id
                    ? 'bg-[#D4AF37] border-[#D4AF37] text-[#0A0A0A]'
                    : 'bg-[#3A020D] border-[#D4AF37]/60 text-[#F3DFA0] hover:border-[#D4AF37]'
                }`}
              >
                {playingTuneId === FEATURED_CAR_MP3.id ? (
                  <Pause className="w-3.5 h-3.5" />
                ) : (
                  <Play className="w-3.5 h-3.5" />
                )}
                <span>{FEATURED_CAR_MP3.title}</span>
              </button>

              {PLACEHOLDER_TUNES.map((tune) => {
                const active = playingTuneId === tune.id;
                return (
                  <button
                    key={tune.id}
                    type="button"
                    onClick={() => toggleTune(tune)}
                    className={`min-h-[36px] px-3 py-1.5 rounded-lg text-[11px] flex items-center gap-1.5 border transition ${
                      active
                        ? 'bg-[#3A020D] border-[#D4AF37] text-[#F3DFA0]'
                        : 'bg-[#191512] border-white/10 text-[#CFC5B6] hover:border-[#D4AF37]/50'
                    }`}
                  >
                    {active ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                    <span>{tune.title}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
