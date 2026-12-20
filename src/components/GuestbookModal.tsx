import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { BookOpen, Eraser, Feather, Type, X } from 'lucide-react';
import { buildPenAssembly } from '../three/buildPenMesh';

// TODO: CLOUD SYNC LATER

const STORAGE_KEY = 'velumiratio_guestbook_entries';

export type GuestbookWriteMode = 'type' | 'draw3d';

export interface GuestbookEntry {
  id: string;
  name: string;
  mode: GuestbookWriteMode;
  textMessage?: string;
  sketchDataUrl?: string;
  inkColor: string;
  timestamp: string; // immutable auto-generated date + time
}

const INK_CHOICES = [
  { label: 'Black Baccara Rose', hex: '#3A020D' },
  { label: 'Baccara Velvet', hex: '#5C0A1A' },
  { label: 'Obsidian Ink', hex: '#141210' },
  { label: 'Antique Gold', hex: '#9C7D26' },
];

interface GuestbookModalProps {
  open: boolean;
  onClose: () => void;
}

export const GuestbookModal: React.FC<GuestbookModalProps> = ({ open, onClose }) => {
  const [view, setView] = useState<'cover' | 'write' | 'entries'>('cover');
  const [writeMode, setWriteMode] = useState<GuestbookWriteMode>('draw3d');
  const [guestName, setGuestName] = useState('');
  const [message, setMessage] = useState('');
  const [inkHex, setInkHex] = useState('#3A020D');
  const [entries, setEntries] = useState<GuestbookEntry[]>([]);
  const [statusNote, setStatusNote] = useState<string | null>(null);

  const pageWrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const penOverlayRef = useRef<HTMLDivElement>(null);

  const drawingRef = useRef(false);
  const hasInkRef = useRef(false);
  const lastPtRef = useRef<{ x: number; y: number } | null>(null);

  // Normalized page coordinates [0..1] for the live 3D fountain pen tip on top of the page
  const penTargetRef = useRef({
    nx: 0.36,
    ny: 0.42,
    touching: false,
    tiltX: 0,
    tiltY: 0,
  });

  // Load entries locally (// TODO: CLOUD SYNC LATER)
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as GuestbookEntry[];
        if (Array.isArray(parsed)) setEntries(parsed);
      }
    } catch {
      // Ignore parse errors
    }
  }, []);

  useEffect(() => {
    if (open) {
      setView('cover');
      setStatusNote(null);
    }
  }, [open]);

  const clearCanvas = () => {
    const c = canvasRef.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.fillStyle = '#F3EAD5';
    ctx.fillRect(0, 0, c.width, c.height);
    // Faint parchment writing lines
    ctx.strokeStyle = 'rgba(139, 109, 53, 0.24)';
    ctx.lineWidth = 1;
    for (let y = 44; y < c.height; y += 36) {
      ctx.beginPath();
      ctx.moveTo(24, y);
      ctx.lineTo(c.width - 24, y);
      ctx.stroke();
    }
    hasInkRef.current = false;
  };

  useEffect(() => {
    if (open && view === 'write' && writeMode === 'draw3d') {
      requestAnimationFrame(clearCanvas);
    }
  }, [open, view, writeMode]);

  // Mount the REAL existing 3D fountain pen model (buildPenAssembly) directly ON TOP of the parchment page
  useEffect(() => {
    if (!open || view !== 'write' || writeMode !== 'draw3d') return;
    const host = penOverlayRef.current;
    if (!host) return;

    let rafId = 0;
    let renderer: THREE.WebGLRenderer | null = null;
    let penAsm: ReturnType<typeof buildPenAssembly> | null = null;

    const getSize = () => ({
      w: Math.max(240, host.clientWidth || 720),
      h: Math.max(180, host.clientHeight || 260),
    });

    try {
      const { w, h } = getSize();
      const aspect = w / h;
      const viewHalfH = 1.65;
      const viewHalfW = viewHalfH * aspect;

      const scene = new THREE.Scene();

      // Orthographic camera mapped 1:1 to the parchment canvas plane (z = 0)
      // so the 3D nib tip touches the exact pixel where the user draws!
      const camera = new THREE.OrthographicCamera(
        -viewHalfW,
        viewHalfW,
        viewHalfH,
        -viewHalfH,
        0.1,
        30
      );
      camera.position.set(0, 0, 8);
      camera.lookAt(0, 0, 0);

      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(w, h);
      renderer.setClearColor(0x000000, 0);
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.25;
      host.innerHTML = '';
      renderer.domElement.style.cssText = 'width:100%;height:100%;display:block;pointer-events:none;';
      host.appendChild(renderer.domElement);

      // Warm studio illumination so the gold nib & obsidian lacquer gleam clearly on parchment
      scene.add(new THREE.HemisphereLight(0xfff5e0, 0x3b2a1e, 1.45));
      const keyLight = new THREE.DirectionalLight(0xfff0d0, 2.4);
      keyLight.position.set(3.5, 4.5, 6);
      scene.add(keyLight);
      const rimLight = new THREE.DirectionalLight(0xf6cf7e, 1.5);
      rimLight.position.set(-4, -2, 4);
      scene.add(rimLight);

      // Reuse the EXISTING Ombre Claire 3D fountain pen model from src/three/buildPenMesh.ts!
      penAsm = buildPenAssembly({
        bodyColor: '#161414',
        nibColor: 'gold',
        trimColor: 'gold',
        bodyShape: 'rounded',
        lengthMm: 144,
        skipTransmission: true,
      });
      penAsm.capGroup.visible = false; // Uncapped for writing!

      // Shift model so local origin (0, 0, 0) is the EXACT iridium nib tip point!
      // In buildPenAssembly, nibGroup sits at y=0.70 and iridium tip sits at y=0.728, z=0.052 -> (0, 1.428, 0.052)
      const penInner = new THREE.Group();
      penAsm.root.position.set(0, -1.428, -0.052);
      penInner.add(penAsm.root);

      // Natural right-handed calligraphy tilt rising UP-RIGHT toward the viewer (+X, +Y, +Z),
      // so the tip points directly DOWN into the parchment surface at (0, 0, 0)
      const penTiltGroup = new THREE.Group();
      penTiltGroup.rotation.set(0.42, -0.18, -2.42);
      penTiltGroup.add(penInner);

      const penPivot = new THREE.Group();
      const miniScale = 0.62;
      penPivot.scale.setScalar(miniScale);
      penPivot.add(penTiltGroup);

      // Subtle contact shadow dot under the nib tip so you clearly read when tip lifts vs touches page!
      const nibShadowGeo = new THREE.CircleGeometry(0.085, 20);
      const nibShadowMat = new THREE.MeshBasicMaterial({
        color: 0x24140b,
        transparent: true,
        opacity: 0.36,
        depthWrite: false,
      });
      const nibShadow = new THREE.Mesh(nibShadowGeo, nibShadowMat);
      nibShadow.position.set(0, 0, 0.005);
      scene.add(nibShadow);

      scene.add(penPivot);

      let curX = (penTargetRef.current.nx * 2 - 1) * viewHalfW;
      let curY = (1 - penTargetRef.current.ny * 2) * viewHalfH;
      let curZ = 0.16;
      let curTiltX = 0;
      let curTiltY = 0;

      const handleResize = () => {
        if (!renderer || !host) return;
        const sz = getSize();
        const a = sz.w / sz.h;
        camera.left = -viewHalfH * a;
        camera.right = viewHalfH * a;
        camera.top = viewHalfH;
        camera.bottom = -viewHalfH;
        camera.updateProjectionMatrix();
        renderer.setSize(sz.w, sz.h);
      };
      window.addEventListener('resize', handleResize);

      let prevTime = performance.now();
      const renderLoop = (now: number) => {
        rafId = requestAnimationFrame(renderLoop);
        const dt = Math.min(0.05, Math.max(0.001, (now - prevTime) / 1000));
        prevTime = now;

        const tgt = penTargetRef.current;
        const curHalfW = camera.right;
        // Clamp strictly inside the visible page bounds so the pen never leaves the page
        const nx = THREE.MathUtils.clamp(tgt.nx, 0.04, 0.94);
        const ny = THREE.MathUtils.clamp(tgt.ny, 0.08, 0.94);
        const tx = (nx * 2 - 1) * curHalfW;
        const ty = (1 - ny * 2) * viewHalfH;
        const tz = tgt.touching ? 0.0 : 0.18 + Math.sin(now * 0.0032) * 0.03;

        const followSpeed = tgt.touching ? 34 : 14;
        curX = THREE.MathUtils.damp(curX, tx, followSpeed, dt);
        curY = THREE.MathUtils.damp(curY, ty, followSpeed, dt);
        curZ = THREE.MathUtils.damp(curZ, tz, 18, dt);

        curTiltX = THREE.MathUtils.damp(curTiltX, tgt.tiltX, 14, dt);
        curTiltY = THREE.MathUtils.damp(curTiltY, tgt.tiltY, 14, dt);

        penPivot.position.set(curX, curY, curZ);
        penTiltGroup.rotation.set(
          0.42 + curTiltY * 0.16,
          -0.18 + curTiltX * 0.18,
          -2.42 - curTiltX * 0.22
        );

        nibShadow.position.set(curX + curZ * 0.18, curY - curZ * 0.18, 0.005);
        const shadowScale = tgt.touching ? 0.72 : 1.18 + curZ * 0.5;
        nibShadow.scale.setScalar(shadowScale);
        nibShadowMat.opacity = tgt.touching ? 0.34 : 0.18;

        renderer?.render(scene, camera);
      };
      rafId = requestAnimationFrame(renderLoop);

      return () => {
        cancelAnimationFrame(rafId);
        window.removeEventListener('resize', handleResize);
        nibShadowGeo.dispose();
        nibShadowMat.dispose();
        penAsm?.dispose();
        renderer?.dispose();
        if (host) host.innerHTML = '';
      };
    } catch {
      return () => {
        cancelAnimationFrame(rafId);
        penAsm?.dispose();
        renderer?.dispose();
      };
    }
  }, [open, view, writeMode]);

  const getCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const c = canvasRef.current;
    if (!c) return { x: 0, y: 0, nx: 0.5, ny: 0.5 };
    const r = c.getBoundingClientRect();
    const nx = Math.max(0, Math.min(1, (e.clientX - r.left) / Math.max(1, r.width)));
    const ny = Math.max(0, Math.min(1, (e.clientY - r.top) / Math.max(1, r.height)));
    return {
      x: nx * c.width,
      y: ny * c.height,
      nx,
      ny,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const c = canvasRef.current;
    const ctx = c?.getContext('2d');
    if (!c || !ctx) return;
    try {
      c.setPointerCapture(e.pointerId);
    } catch {
      // Ignore
    }
    const pt = getCanvasPoint(e);
    drawingRef.current = true;
    hasInkRef.current = true;
    lastPtRef.current = { x: pt.x, y: pt.y };

    penTargetRef.current = {
      nx: pt.nx,
      ny: pt.ny,
      touching: true,
      tiltX: 0,
      tiltY: 0,
    };

    // Place a crisp initial fountain ink dot right beneath the nib tip
    ctx.fillStyle = inkHex;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, 2.2, 0, Math.PI * 2);
    ctx.fill();
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pt = getCanvasPoint(e);
    const prev = lastPtRef.current;

    if (!drawingRef.current || !prev) {
      // Track hover smoothly so the mini 3D pen stays poised over the cursor/finger
      penTargetRef.current = {
        ...penTargetRef.current,
        nx: pt.nx,
        ny: pt.ny,
        touching: false,
        tiltX: 0,
        tiltY: 0,
      };
      return;
    }

    const c = canvasRef.current;
    const ctx = c?.getContext('2d');
    if (!c || !ctx) return;

    const dx = pt.x - prev.x;
    const dy = pt.y - prev.y;
    const dist = Math.hypot(dx, dy);
    // Natural calligraphic nib flex: slower stroke = fuller wet line, fast flick = crisp hairline
    const w = Math.max(1.8, Math.min(6.4, 5.2 - dist * 0.14));

    ctx.strokeStyle = inkHex;
    ctx.lineWidth = w;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(prev.x, prev.y);
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();

    penTargetRef.current = {
      nx: pt.nx,
      ny: pt.ny,
      touching: true,
      tiltX: Math.max(-1, Math.min(1, dx / 18)),
      tiltY: Math.max(-1, Math.min(1, dy / 18)),
    };

    lastPtRef.current = { x: pt.x, y: pt.y };
  };

  const handlePointerUp = () => {
    drawingRef.current = false;
    lastPtRef.current = null;
    penTargetRef.current = {
      ...penTargetRef.current,
      touching: false,
      tiltX: 0,
      tiltY: 0,
    };
  };

  const handleSignBook = () => {
    const cleanName = guestName.trim();
    if (!cleanName) {
      setStatusNote('Please enter your Name before sealing your entry.');
      return;
    }
    if (writeMode === 'type' && !message.trim()) {
      setStatusNote('Please write a message to inscribe into the Guestbook.');
      return;
    }
    if (writeMode === 'draw3d' && !hasInkRef.current) {
      setStatusNote('Please write or sign on the page with the 3D fountain pen first.');
      return;
    }

    // Immutable auto-generated Date + Time timestamp
    const immutableTimestamp = new Date().toLocaleString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });

    const newEntry: GuestbookEntry = {
      id: `gb-${Date.now()}`,
      name: cleanName,
      mode: writeMode,
      inkColor: inkHex,
      timestamp: immutableTimestamp,
      textMessage: writeMode === 'type' ? message.trim() : undefined,
      sketchDataUrl:
        writeMode === 'draw3d' ? canvasRef.current?.toDataURL('image/png') : undefined,
    };

    const next = [newEntry, ...entries];
    setEntries(next);
    // TODO: CLOUD SYNC LATER
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Storage quota fallback
    }
    setGuestName('');
    setMessage('');
    hasInkRef.current = false;
    setStatusNote('Entry sealed with an immutable timestamp.');
    setView('entries');
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-2 sm:p-5 overflow-y-auto">
      <div className="w-full max-w-4xl bg-[#160D0D] border-2 border-[#D4AF37]/60 rounded-2xl shadow-2xl overflow-hidden my-auto animate-page-turn">
        {/* Top Ornate Bar */}
        <div className="flex items-center justify-between gap-3 px-4 sm:px-6 py-3.5 bg-[#0D0707] border-b border-[#D4AF37]/30">
          <div className="flex items-center gap-2.5">
            <BookOpen className="w-5 h-5 text-[#D4AF37]" />
            <div>
              <h2 className="font-serif-display text-xl sm:text-2xl text-[#F3DFA0] font-semibold">
                The Ancient Guestbook
              </h2>
              <p className="text-[11px] text-[#C8B9A0]">
                Velumiratio&apos;s Castle · Saved locally (cloud sync later)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[38px] px-3 rounded-xl bg-[#241614] border border-[#D4AF37]/35 text-xs text-[#F3DFA0] flex items-center gap-1.5 hover:border-[#D4AF37]"
          >
            <X className="w-4 h-4" />
            <span>Close Book + Exit</span>
          </button>
        </div>

        {/* Cover / Entry Selection */}
        {view === 'cover' && (
          <div className="p-6 sm:p-10 text-center space-y-6 bg-gradient-to-b from-[#23070C] via-[#180609] to-[#110808]">
            <div className="mx-auto w-24 h-24 rounded-full border-2 border-[#D4AF37]/70 bg-[#1A0508] flex items-center justify-center shadow-inner">
              <span className="font-serif-display text-6xl font-bold text-[#F3DFA0]">W</span>
            </div>
            <div className="space-y-2 max-w-md mx-auto">
              <h3 className="font-calligraphy text-5xl text-[#F3DFA0]">
                Liber Hospitum
              </h3>
              <p className="text-xs sm:text-sm text-[#D6C9B4] leading-relaxed">
                Leave your mark inside Velumiratio&apos;s Castle in Black Baccara Rose ink. Every inscription is sealed with an automatic, immutable timestamp.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => setView('write')}
                className="min-h-[46px] px-6 rounded-xl bg-[#D4AF37] text-[#0A0A0A] font-semibold text-sm flex items-center gap-2 hover:bg-[#E7C658]"
              >
                <Feather className="w-4 h-4" />
                <span>Write</span>
              </button>
              <button
                type="button"
                onClick={() => setView('entries')}
                className="min-h-[46px] px-6 rounded-xl bg-[#1D1213] border border-[#D4AF37]/45 text-[#F3DFA0] font-semibold text-sm hover:border-[#D4AF37]"
              >
                View Entries ({entries.length})
              </button>
              <button
                type="button"
                onClick={onClose}
                className="min-h-[46px] px-5 rounded-xl bg-[#151110] border border-white/15 text-[#CFC5B6] text-sm hover:border-white/35"
              >
                Close Book + Exit
              </button>
            </div>
          </div>
        )}

        {/* Write View (ONLY 2 MODES: Write in 3D & Type) */}
        {view === 'write' && (
          <div className="p-4 sm:p-6 space-y-4 bg-[#1B1210] max-h-[78vh] overflow-y-auto">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setWriteMode('draw3d')}
                  className={`min-h-[38px] px-3.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 border ${
                    writeMode === 'draw3d'
                      ? 'bg-[#D4AF37] text-[#0A0A0A] border-[#D4AF37]'
                      : 'bg-[#261B18] text-[#E6DAC6] border-white/15'
                  }`}
                >
                  <Feather className="w-3.5 h-3.5" />
                  <span>Write in 3D</span>
                </button>
                <button
                  type="button"
                  onClick={() => setWriteMode('type')}
                  className={`min-h-[38px] px-3.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 border ${
                    writeMode === 'type'
                      ? 'bg-[#D4AF37] text-[#0A0A0A] border-[#D4AF37]'
                      : 'bg-[#261B18] text-[#E6DAC6] border-white/15'
                  }`}
                >
                  <Type className="w-3.5 h-3.5" />
                  <span>Type</span>
                </button>
              </div>
              <button
                type="button"
                onClick={() => setView('entries')}
                className="text-xs text-[#EBD078] underline"
              >
                View Entries ({entries.length})
              </button>
            </div>

            {/* Guest Name + Ink Choice */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] text-[#EBD078] block mb-1">Your Name *</label>
                <input
                  type="text"
                  placeholder="Enter your name..."
                  value={guestName}
                  onChange={(e) => setGuestName(e.target.value)}
                  className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#F3EAD5] text-[#2B0C0E] placeholder:text-[#7A6355] border border-[#9C7D26] font-serif-display text-base font-semibold"
                />
              </div>
              <div>
                <label className="text-[11px] text-[#EBD078] block mb-1">Fountain Ink</label>
                <div className="flex flex-wrap gap-2">
                  {INK_CHOICES.map((c) => (
                    <button
                      key={c.hex}
                      type="button"
                      onClick={() => setInkHex(c.hex)}
                      className={`min-h-[42px] px-3 rounded-xl text-[11px] flex items-center gap-1.5 border ${
                        inkHex === c.hex
                          ? 'border-[#D4AF37] bg-[#2D1F1B] text-[#F3DFA0]'
                          : 'border-white/10 bg-[#1F1613] text-[#CFC5B6]'
                      }`}
                    >
                      <span
                        className="w-3.5 h-3.5 rounded-full border border-white/30"
                        style={{ backgroundColor: c.hex }}
                      />
                      <span>{c.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Parchment Input Surface */}
            {writeMode === 'type' ? (
              <textarea
                rows={6}
                placeholder="Write your inscription for Velumiratio's Castle..."
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                style={{ color: inkHex }}
                className="w-full p-4 rounded-xl bg-[#F3EAD5] border-2 border-[#9C7D26] font-calligraphy text-3xl leading-snug placeholder:text-[#7A6355] placeholder:font-serif-display placeholder:text-lg focus:outline-none"
              />
            ) : (
              <div className="space-y-2">
                <div
                  ref={pageWrapRef}
                  className="relative rounded-xl overflow-hidden border-2 border-[#9C7D26] shadow-inner bg-[#F3EAD5] select-none"
                >
                  <canvas
                    ref={canvasRef}
                    width={760}
                    height={300}
                    onPointerDown={handlePointerDown}
                    onPointerMove={handlePointerMove}
                    onPointerUp={handlePointerUp}
                    onPointerLeave={handlePointerUp}
                    onPointerCancel={handlePointerUp}
                    className="relative z-10 w-full h-[250px] sm:h-[300px] touch-none cursor-none block"
                  />
                  {/* Live mini 3D Ombre Claire Fountain Pen rendered strictly ON TOP of the parchment page */}
                  <div
                    ref={penOverlayRef}
                    className="absolute inset-0 z-20 pointer-events-none"
                    aria-hidden="true"
                  />
                </div>
                <div className="flex items-center justify-between text-[11px] text-[#C8B9A0]">
                  <span>
                    Move &amp; write on the page — the 3D Ombre Claire fountain pen follows every stroke in real time.
                  </span>
                  <button
                    type="button"
                    onClick={clearCanvas}
                    className="flex items-center gap-1 text-[#EBD078] hover:underline shrink-0"
                  >
                    <Eraser className="w-3.5 h-3.5" />
                    <span>Clear Page</span>
                  </button>
                </div>
              </div>
            )}

            <p className="text-[11px] text-[#A99E8D]">
              Date &amp; Time are auto-stamped immutably when you seal your entry.
            </p>

            {statusNote && (
              <p className="text-xs text-[#F3DFA0] bg-[#3A020D]/70 border border-[#D4AF37]/40 rounded-lg px-3 py-2">
                {statusNote}
              </p>
            )}

            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                onClick={handleSignBook}
                className="min-h-[44px] px-6 rounded-xl bg-[#D4AF37] text-[#0A0A0A] font-semibold text-sm hover:bg-[#E7C658]"
              >
                Save to Guestbook
              </button>
              <button
                type="button"
                onClick={() => setView('cover')}
                className="min-h-[44px] px-4 rounded-xl bg-[#241A17] border border-white/15 text-xs text-[#EAE2D3]"
              >
                Back to Cover
              </button>
            </div>
          </div>
        )}

        {/* Entries View */}
        {view === 'entries' && (
          <div className="p-4 sm:p-6 bg-[#1B1210] space-y-4 max-h-[74vh] overflow-y-auto">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-[#EBD078]">
                {entries.length} {entries.length === 1 ? 'inscription' : 'inscriptions'} recorded
              </p>
              <button
                type="button"
                onClick={() => setView('write')}
                className="min-h-[38px] px-4 rounded-xl bg-[#D4AF37] text-[#0A0A0A] text-xs font-semibold flex items-center gap-1.5"
              >
                <Feather className="w-3.5 h-3.5" />
                <span>Sign Guestbook</span>
              </button>
            </div>

            {statusNote && (
              <p className="text-xs text-[#F3DFA0] bg-[#3A020D]/60 border border-[#D4AF37]/35 rounded-lg px-3 py-2">
                {statusNote}
              </p>
            )}

            {entries.length === 0 ? (
              <div className="rounded-xl bg-[#F3EAD5] border-2 border-[#9C7D26] p-8 text-center">
                <p className="font-calligraphy text-4xl text-[#3A020D]">
                  Be the first to inscribe your name.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {entries.map((entry) => (
                  <div
                    key={entry.id}
                    className="rounded-xl bg-[#F3EAD5] border-2 border-[#9C7D26] p-4 sm:p-5 space-y-2 shadow-md"
                  >
                    <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#9C7D26]/40 pb-2">
                      <span
                        className="font-calligraphy text-3xl sm:text-4xl"
                        style={{ color: entry.inkColor || '#3A020D' }}
                      >
                        {entry.name}
                      </span>
                      <span className="font-mono-tabular text-[11px] text-[#6B543D]">
                        {entry.timestamp}
                      </span>
                    </div>
                    {entry.textMessage && (
                      <p
                        className="font-calligraphy text-2xl sm:text-3xl leading-snug whitespace-pre-wrap"
                        style={{ color: entry.inkColor || '#3A020D' }}
                      >
                        {entry.textMessage}
                      </p>
                    )}
                    {entry.sketchDataUrl && (
                      <img
                        src={entry.sketchDataUrl}
                        alt={`Guestbook signature by ${entry.name}`}
                        className="w-full max-h-[220px] object-contain rounded-lg border border-[#9C7D26]/30 bg-[#F3EAD5]"
                      />
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
