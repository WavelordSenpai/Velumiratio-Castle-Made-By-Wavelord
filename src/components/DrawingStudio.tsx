import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Download,
  Eraser,
  Eye,
  EyeOff,
  Layers,
  PaintBucket,
  PenTool,
  Pencil,
  Plus,
  Redo2,
  Trash2,
  Undo2,
  ZoomIn,
  ZoomOut,
  Brush,
} from 'lucide-react';
import type { DrawingLayer, NibColor, SavedDrawing } from '../types';
import { addDebugLog, setDrawingStatus } from '../utils/errorLogger';

type DrawTool = 'fountain' | 'brush' | 'pencil' | 'eraser' | 'fill';

interface DrawingStudioProps {
  activePenName: string;
  activeNibColor: NibColor;
  initialInkColor?: string;
  onSaveToGallery: (drawing: SavedDrawing) => void;
}

const INK_SWATCHES = [
  { name: 'Obsidian Ink', hex: '#141210' },
  { name: 'Black Baccara Rose Ink', hex: '#3A020D' },
  { name: 'Baccara Velvet (#5C0A1A)', hex: '#5C0A1A' },
  { name: 'Baccara Sheen (#67032D)', hex: '#67032D' },
  { name: 'Oxblood Red', hex: '#6E1420' },
  { name: 'Antique Gold', hex: '#B8891E' },
  { name: 'Midnight Indigo', hex: '#1A2647' },
  { name: 'Sepia Umber', hex: '#4F3420' },
  { name: 'Caribbean Emerald', hex: '#134033' },
];

const CANVAS_W = 1000;
const CANVAS_H = 720;

interface HistorySnapshot {
  layers: DrawingLayer[];
  activeLayerId: string;
  pixels: Map<string, ImageData>;
}

export const DrawingStudio: React.FC<DrawingStudioProps> = ({
  activePenName,
  activeNibColor,
  initialInkColor = '#141210',
  onSaveToGallery,
}) => {
  const displayCanvasRef = useRef<HTMLCanvasElement>(null);
  const layerCanvasesRef = useRef<Map<string, HTMLCanvasElement>>(new Map());
  const historyRef = useRef<HistorySnapshot[]>([]);
  const historyIdxRef = useRef<number>(-1);
  const toastTimerRef = useRef<number | null>(null);

  const [tool, setTool] = useState<DrawTool>('fountain');
  const [color, setColor] = useState(initialInkColor);
  const [brushSize, setBrushSize] = useState(5);
  const [opacity, setOpacity] = useState(0.95);
  const [zoom, setZoom] = useState(1);
  const [darkPaper, setDarkPaper] = useState(false);

  const [layers, setLayers] = useState<DrawingLayer[]>([
    { id: 'layer-1', name: 'Ink Sheet 1', visible: true, opacity: 1 },
  ]);
  const [activeLayerId, setActiveLayerId] = useState('layer-1');
  const [saveToast, setSaveToast] = useState<string | null>(null);
  const [historyMeta, setHistoryMeta] = useState({ canUndo: false, canRedo: false });

  // Sync ink color if user switches pens via "Try With This Pen To Draw"
  useEffect(() => {
    setColor(initialInkColor);
  }, [initialInkColor]);

  // Pointer tracking for variable-width fountain pen stroke
  const isDrawingRef = useRef(false);
  const lastPtRef = useRef<{ x: number; y: number; t: number; w: number } | null>(null);

  const getOrCreateLayerCanvas = useCallback((id: string) => {
    let c = layerCanvasesRef.current.get(id);
    if (!c) {
      c = document.createElement('canvas');
      c.width = CANVAS_W;
      c.height = CANVAS_H;
      layerCanvasesRef.current.set(id, c);
    }
    return c;
  }, []);

  const compositeAllLayers = useCallback(
    (overrideLayers?: DrawingLayer[]) => {
      const out = displayCanvasRef.current;
      if (!out) return;
      const ctx = out.getContext('2d');
      if (!ctx) return;

      // 1. Paper Texture Background
      ctx.save();
      ctx.fillStyle = darkPaper ? '#141210' : '#F6F1E6';
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

      // Subtle cotton-rag grain
      ctx.fillStyle = darkPaper ? 'rgba(212,175,55,0.02)' : 'rgba(60,40,20,0.025)';
      for (let y = 0; y < CANVAS_H; y += 6) {
        ctx.fillRect(0, y, CANVAS_W, 1);
      }
      ctx.restore();

      // 2. Draw visible layers bottom-to-top
      (overrideLayers ?? layers).forEach((layer) => {
        if (!layer.visible) return;
        const lc = layerCanvasesRef.current.get(layer.id);
        if (lc) {
          ctx.save();
          ctx.globalAlpha = layer.opacity;
          ctx.drawImage(lc, 0, 0);
          ctx.restore();
        }
      });
    },
    [darkPaper, layers]
  );

  const syncHistoryFlags = useCallback(() => {
    setHistoryMeta({
      canUndo: historyIdxRef.current > 0,
      canRedo: historyIdxRef.current < historyRef.current.length - 1,
    });
  }, []);

  const pushHistorySnapshot = useCallback(
    (snapshotLayers?: DrawingLayer[], snapshotActiveId?: string) => {
      const targetLayers = snapshotLayers ?? layers;
      const pixels = new Map<string, ImageData>();
      targetLayers.forEach((l) => {
        const lc = getOrCreateLayerCanvas(l.id);
        const lctx = lc.getContext('2d')!;
        pixels.set(l.id, lctx.getImageData(0, 0, CANVAS_W, CANVAS_H));
      });
      const nextStack = historyRef.current.slice(0, historyIdxRef.current + 1);
      nextStack.push({
        layers: targetLayers.map((l) => ({ ...l })),
        activeLayerId: snapshotActiveId ?? activeLayerId,
        pixels,
      });
      if (nextStack.length > 25) nextStack.shift();
      historyRef.current = nextStack;
      historyIdxRef.current = nextStack.length - 1;
      syncHistoryFlags();
    },
    [activeLayerId, getOrCreateLayerCanvas, layers, syncHistoryFlags]
  );

  useEffect(() => {
    getOrCreateLayerCanvas('layer-1');
    if (historyRef.current.length === 0) {
      pushHistorySnapshot();
    }
    compositeAllLayers();
    setDrawingStatus('Ready');
  }, [compositeAllLayers, getOrCreateLayerCanvas, pushHistorySnapshot]);

  useEffect(() => {
    const onBlur = () => {
      if (isDrawingRef.current) {
        isDrawingRef.current = false;
        lastPtRef.current = null;
        pushHistorySnapshot();
      }
    };
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('blur', onBlur);
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, [pushHistorySnapshot]);

  const restoreHistoryAt = (idx: number) => {
    const snap = historyRef.current[idx];
    if (!snap) return;
    historyIdxRef.current = idx;
    const restoredLayers = snap.layers.map((l) => ({ ...l }));
    setLayers(restoredLayers);
    setActiveLayerId(snap.activeLayerId);
    snap.pixels.forEach((imgData, id) => {
      const lc = getOrCreateLayerCanvas(id);
      lc.getContext('2d')!.putImageData(imgData, 0, 0);
    });
    compositeAllLayers(restoredLayers);
    syncHistoryFlags();
  };

  const handleUndo = () => {
    if (historyIdxRef.current > 0) {
      restoreHistoryAt(historyIdxRef.current - 1);
    }
  };

  const handleRedo = () => {
    if (historyIdxRef.current < historyRef.current.length - 1) {
      restoreHistoryAt(historyIdxRef.current + 1);
    }
  };

  const getCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = displayCanvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * CANVAS_W;
    const y = ((e.clientY - rect.top) / rect.height) * CANVAS_H;
    return { x, y };
  };

  const floodFillAt = (startX: number, startY: number) => {
    const lc = getOrCreateLayerCanvas(activeLayerId);
    const ctx = lc.getContext('2d')!;
    const sx = Math.floor(startX);
    const sy = Math.floor(startY);
    if (sx < 0 || sy < 0 || sx >= CANVAS_W || sy >= CANVAS_H) return;

    const img = ctx.getImageData(0, 0, CANVAS_W, CANVAS_H);
    const data = img.data;

    // Parse target fill hex
    const hex = color.replace('#', '');
    const fillR = parseInt(hex.slice(0, 2), 16) || 0;
    const fillG = parseInt(hex.slice(2, 4), 16) || 0;
    const fillB = parseInt(hex.slice(4, 6), 16) || 0;
    const fillA = Math.round(opacity * 255);

    const idx0 = (sy * CANVAS_W + sx) * 4;
    const tr = data[idx0];
    const tg = data[idx0 + 1];
    const tb = data[idx0 + 2];
    const ta = data[idx0 + 3];

    if (tr === fillR && tg === fillG && tb === fillB && Math.abs(ta - fillA) < 8) return;

    const match = (pos: number) =>
      Math.abs(data[pos] - tr) < 28 &&
      Math.abs(data[pos + 1] - tg) < 28 &&
      Math.abs(data[pos + 2] - tb) < 28 &&
      Math.abs(data[pos + 3] - ta) < 28;

    const stack: number[] = [sx, sy];
    const visited = new Uint8Array(CANVAS_W * CANVAS_H);

    while (stack.length > 0) {
      const y = stack.pop()!;
      const x = stack.pop()!;
      const pIdx = y * CANVAS_W + x;
      if (visited[pIdx]) continue;
      visited[pIdx] = 1;

      const dIdx = pIdx * 4;
      if (!match(dIdx)) continue;

      data[dIdx] = fillR;
      data[dIdx + 1] = fillG;
      data[dIdx + 2] = fillB;
      data[dIdx + 3] = fillA;

      if (x > 0) stack.push(x - 1, y);
      if (x < CANVAS_W - 1) stack.push(x + 1, y);
      if (y > 0) stack.push(x, y - 1);
      if (y < CANVAS_H - 1) stack.push(x, y + 1);
    }

    ctx.putImageData(img, 0, 0);
    compositeAllLayers();
    pushHistorySnapshot();
  };

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!e.isPrimary) return;
    e.preventDefault();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore
    }
    const { x, y } = getCanvasPoint(e);

    if (tool === 'fill') {
      floodFillAt(x, y);
      return;
    }

    isDrawingRef.current = true;
    const pressure = e.pressure > 0 && e.pressure !== 0.5 ? e.pressure : 1;
    const baseWidth = brushSize * pressure;
    lastPtRef.current = { x, y, t: performance.now(), w: baseWidth };

    // Draw initial ink dot
    const lc = getOrCreateLayerCanvas(activeLayerId);
    const ctx = lc.getContext('2d')!;
    ctx.save();
    ctx.globalCompositeOperation = tool === 'eraser' ? 'destination-out' : 'source-over';
    ctx.globalAlpha = tool === 'eraser' ? 1 : opacity;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, Math.max(0.8, baseWidth * 0.45), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    compositeAllLayers();
  };

  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current || !lastPtRef.current || !e.isPrimary) return;
    e.preventDefault();

    const { x, y } = getCanvasPoint(e);
    const now = performance.now();
    const prev = lastPtRef.current;
    const dist = Math.hypot(x - prev.x, y - prev.y);
    const dt = Math.max(1, now - prev.t);
    const velocity = dist / dt; // px per ms

    const lc = getOrCreateLayerCanvas(activeLayerId);
    const ctx = lc.getContext('2d')!;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const pressure = e.pressure > 0 && e.pressure !== 0.5 ? e.pressure : 1;
    let strokeWidth = brushSize * pressure;

    if (tool === 'fountain') {
      // Variable-width ink: thicker on slow strokes, thinner on fast strokes!
      const speedFactor = Math.max(0.32, Math.min(1.65, 1.35 - velocity * 0.48));
      const targetW = brushSize * speedFactor * pressure;
      strokeWidth = prev.w * 0.55 + targetW * 0.45;
      ctx.globalAlpha = Math.max(0.4, opacity * (0.85 + speedFactor * 0.12));
      ctx.strokeStyle = color;
    } else if (tool === 'pencil') {
      strokeWidth = Math.max(1, brushSize * 0.45);
      ctx.globalAlpha = opacity * 0.55;
      ctx.strokeStyle = color;
    } else if (tool === 'eraser') {
      strokeWidth = brushSize * 2.2;
      ctx.globalCompositeOperation = 'destination-out';
      ctx.globalAlpha = 1;
      ctx.strokeStyle = '#000';
    } else {
      ctx.globalAlpha = opacity;
      ctx.strokeStyle = color;
    }

    ctx.lineWidth = Math.max(0.8, strokeWidth);
    ctx.beginPath();
    ctx.moveTo(prev.x, prev.y);
    ctx.lineTo(x, y);
    ctx.stroke();

    // Subtle chisel nib edge for Fountain Pen
    if (tool === 'fountain') {
      ctx.lineWidth = Math.max(0.6, strokeWidth * 0.35);
      ctx.globalAlpha = opacity * 0.35;
      ctx.beginPath();
      ctx.moveTo(prev.x + 1.4, prev.y - 1.4);
      ctx.lineTo(x + 1.4, y - 1.4);
      ctx.stroke();
    }

    ctx.restore();
    lastPtRef.current = { x, y, t: now, w: strokeWidth };
    compositeAllLayers();
  };

  const onPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;
    lastPtRef.current = null;
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore
    }
    pushHistorySnapshot();
  };

  const handleClearLayer = () => {
    const lc = getOrCreateLayerCanvas(activeLayerId);
    lc.getContext('2d')!.clearRect(0, 0, CANVAS_W, CANVAS_H);
    compositeAllLayers();
    pushHistorySnapshot();
  };

  const handleAddLayer = () => {
    const id = `layer-${Date.now()}`;
    getOrCreateLayerCanvas(id);
    const nextLayers: DrawingLayer[] = [
      ...layers,
      { id, name: `Ink Sheet ${layers.length + 1}`, visible: true, opacity: 1 },
    ];
    setLayers(nextLayers);
    setActiveLayerId(id);
    pushHistorySnapshot(nextLayers, id);
  };

  const handleDeleteLayer = (id: string) => {
    if (layers.length <= 1) return;
    const remaining = layers.filter((l) => l.id !== id);
    const nextActive = activeLayerId === id ? remaining[remaining.length - 1].id : activeLayerId;
    setLayers(remaining);
    setActiveLayerId(nextActive);
    compositeAllLayers(remaining);
    pushHistorySnapshot(remaining, nextActive);
  };

  const handleExportDrawing = () => {
    compositeAllLayers();
    const out = displayCanvasRef.current;
    if (!out) return;
    const dataUrl = out.toDataURL('image/png');

    // Download PNG file
    const link = document.createElement('a');
    link.download = `velumiratio-drawing-${Date.now()}.png`;
    link.href = dataUrl;
    link.click();

    // Save to My Gallery
    onSaveToGallery({
      id: `draw-${Date.now()}`,
      title: `Study with ${activePenName}`,
      penName: activePenName,
      nibColor: activeNibColor,
      dataUrl,
      createdAt: new Date().toLocaleString(),
    });
    setSaveToast('Drawing downloaded & saved to My Gallery!');
    addDebugLog('info', 'DrawingStudio', `Exported drawing with ${activePenName}`);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setSaveToast(null), 3500);
  };

  return (
    <section className="max-w-7xl mx-auto px-2.5 sm:px-6 py-3 sm:py-6 space-y-3 sm:space-y-4">
      {/* Active 3D Pen Banner */}
      <div className="bg-[#15120E] border border-[#D4AF37]/40 rounded-2xl px-3.5 py-2.5 sm:px-4 sm:py-3 flex flex-wrap items-center justify-between gap-2.5">
        <div className="min-w-0">
          <p className="text-[10px] sm:text-[11px] uppercase tracking-[0.16em] text-[#D4AF37]">
            Extractable Ink &amp; Calligraphy Studio
          </p>
          <p className="text-xs sm:text-sm font-medium text-[#F5EFE4] truncate">
            Drawing with: <span className="text-[#EBD078]">Velumiratio {activePenName}</span> —{' '}
            <span className="capitalize">{activeNibColor} Nib</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setDarkPaper((v) => !v)}
            className="min-h-[36px] sm:min-h-[40px] px-2.5 sm:px-3 py-1 rounded-xl bg-[#1E1914] border border-[#D4AF37]/30 text-[11px] sm:text-xs text-[#EAE2D3] hover:border-[#D4AF37]"
          >
            {darkPaper ? 'Ivory Paper' : 'Obsidian Paper'}
          </button>
          <button
            type="button"
            onClick={handleExportDrawing}
            className="min-h-[36px] sm:min-h-[40px] px-3 sm:px-4 py-1.5 rounded-xl bg-[#D4AF37] text-[#0A0A0A] font-semibold text-[11px] sm:text-xs flex items-center gap-1.5 hover:bg-[#E7C658] transition"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Save &amp; Take Drawing</span>
          </button>
        </div>
      </div>

      {saveToast && (
        <div className="text-xs text-[#EBD078] bg-[#1A1510] border border-[#D4AF37]/40 rounded-xl px-4 py-2">
          {saveToast}
        </div>
      )}

      {/* Gothic Workspace: Left Toolbar | Center Canvas | Right Ink & Layers */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 sm:gap-4 items-start">
        {/* Left Toolbar (Single horizontal scroll row on mobile, vertical column on desktop) */}
        <div className="lg:col-span-2 bg-[#12100E] border border-[#D4AF37]/25 rounded-2xl p-2 sm:p-3 flex flex-row lg:flex-col gap-1.5 sm:gap-2 overflow-x-auto">
          {(
            [
              { id: 'fountain', label: 'Fountain', Icon: PenTool },
              { id: 'brush', label: 'Brush', Icon: Brush },
              { id: 'pencil', label: 'Pencil', Icon: Pencil },
              { id: 'eraser', label: 'Eraser', Icon: Eraser },
              { id: 'fill', label: 'Fill', Icon: PaintBucket },
            ] as const
          ).map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setTool(id)}
              className={`min-h-[36px] sm:min-h-[42px] shrink-0 lg:shrink px-2.5 sm:px-3 py-1.5 rounded-xl text-[11px] sm:text-xs font-medium flex items-center gap-1.5 border transition whitespace-nowrap ${
                tool === id
                  ? 'bg-[#D4AF37] text-[#0A0A0A] border-[#D4AF37]'
                  : 'bg-[#191512] text-[#D8CEBE] border-white/10 hover:border-[#D4AF37]/40'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span>{label}</span>
            </button>
          ))}

          <div className="w-full h-px bg-[#D4AF37]/15 my-1 hidden lg:block" />

          <div className="flex lg:grid lg:grid-cols-2 gap-1.5 sm:gap-2 shrink-0 lg:w-full">
            <button
              type="button"
              onClick={handleUndo}
              disabled={!historyMeta.canUndo}
              className="min-h-[36px] sm:min-h-[40px] px-2.5 py-1.5 rounded-xl bg-[#191512] border border-white/10 text-[11px] sm:text-xs text-[#EAE2D3] flex items-center justify-center gap-1 hover:border-[#D4AF37] disabled:opacity-40 whitespace-nowrap"
            >
              <Undo2 className="w-3.5 h-3.5" />
              <span>Undo</span>
            </button>
            <button
              type="button"
              onClick={handleRedo}
              disabled={!historyMeta.canRedo}
              className="min-h-[36px] sm:min-h-[40px] px-2.5 py-1.5 rounded-xl bg-[#191512] border border-white/10 text-[11px] sm:text-xs text-[#EAE2D3] flex items-center justify-center gap-1 hover:border-[#D4AF37] disabled:opacity-40 whitespace-nowrap"
            >
              <Redo2 className="w-3.5 h-3.5" />
              <span>Redo</span>
            </button>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(2, Number((z + 0.25).toFixed(2))))}
              className="min-h-[36px] sm:min-h-[40px] px-2.5 py-1.5 rounded-xl bg-[#191512] border border-white/10 text-[11px] sm:text-xs text-[#EAE2D3] flex items-center justify-center gap-1 whitespace-nowrap"
            >
              <ZoomIn className="w-3.5 h-3.5" />
              <span>+</span>
            </button>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.75, Number((z - 0.25).toFixed(2))))}
              className="min-h-[36px] sm:min-h-[40px] px-2.5 py-1.5 rounded-xl bg-[#191512] border border-white/10 text-[11px] sm:text-xs text-[#EAE2D3] flex items-center justify-center gap-1 whitespace-nowrap"
            >
              <ZoomOut className="w-3.5 h-3.5" />
              <span>-</span>
            </button>
          </div>

          <button
            type="button"
            onClick={handleClearLayer}
            className="min-h-[36px] sm:min-h-[40px] shrink-0 lg:w-full px-3 py-1.5 rounded-xl bg-[#2B1014] border border-[#6B1D24] text-[11px] sm:text-xs text-[#F4D0D4] hover:bg-[#3A151B] whitespace-nowrap"
          >
            Clear Layer
          </button>
        </div>

        {/* Center Paper Canvas */}
        <div className="lg:col-span-7 bg-[#0E0C0A] border border-[#D4AF37]/30 rounded-2xl p-2 sm:p-3 overflow-auto flex items-center justify-center min-h-[270px] sm:min-h-[460px]">
          <div
            style={{
              transform: `scale(${zoom})`,
              transformOrigin: 'center center',
            }}
            className="transition-transform duration-150 shadow-2xl"
          >
            <canvas
              ref={displayCanvasRef}
              width={CANVAS_W}
              height={CANVAS_H}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerUp}
              style={{ touchAction: 'none' }}
              className="w-full max-w-[780px] h-auto rounded-lg border border-[#D4AF37]/35 cursor-crosshair block"
            />
          </div>
        </div>

        {/* Right Controls: Ink Colors, Sliders, Layers */}
        <div className="lg:col-span-3 bg-[#12100E] border border-[#D4AF37]/25 rounded-2xl p-4 space-y-5">
          <div>
            <p className="text-xs text-[#D4AF37] mb-2">Ink Wells &amp; Color</p>
            <div className="flex flex-wrap gap-2 items-center">
              {INK_SWATCHES.map((sw) => (
                <button
                  key={sw.hex}
                  type="button"
                  title={sw.name}
                  onClick={() => setColor(sw.hex)}
                  className={`w-9 h-9 rounded-full border-2 transition ${
                    color.toLowerCase() === sw.hex.toLowerCase()
                      ? 'border-[#D4AF37] scale-110'
                      : 'border-white/20'
                  }`}
                  style={{ backgroundColor: sw.hex }}
                />
              ))}
              <input
                type="color"
                value={color}
                onChange={(e) => setColor(e.target.value)}
                aria-label="Custom ink color"
                className="w-9 h-9 rounded-full overflow-hidden border border-[#D4AF37]/40 cursor-pointer bg-transparent"
              />
            </div>
          </div>

          <div className="space-y-3">
            <div>
              <div className="flex justify-between text-xs text-[#C9BFB0] mb-1">
                <span>Nib / Brush Size</span>
                <span className="font-mono-tabular">{brushSize}px</span>
              </div>
              <input
                type="range"
                min={1}
                max={32}
                value={brushSize}
                onChange={(e) => setBrushSize(Number(e.target.value))}
                className="w-full accent-[#D4AF37]"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs text-[#C9BFB0] mb-1">
                <span>Ink Opacity</span>
                <span className="font-mono-tabular">{Math.round(opacity * 100)}%</span>
              </div>
              <input
                type="range"
                min={0.1}
                max={1}
                step={0.05}
                value={opacity}
                onChange={(e) => setOpacity(Number(e.target.value))}
                className="w-full accent-[#D4AF37]"
              />
            </div>
          </div>

          {/* Layers Panel */}
          <div className="border-t border-[#D4AF37]/20 pt-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs text-[#D4AF37] flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5" />
                Layers ({layers.length})
              </span>
              <button
                type="button"
                onClick={handleAddLayer}
                className="min-h-[34px] px-2.5 py-1 rounded-lg bg-[#1D1814] border border-[#D4AF37]/30 text-xs text-[#F3DFA0] flex items-center gap-1 hover:border-[#D4AF37]"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add</span>
              </button>
            </div>

            <div className="space-y-1.5 max-h-48 overflow-y-auto">
              {[...layers].reverse().map((layer) => (
                <div
                  key={layer.id}
                  onClick={() => setActiveLayerId(layer.id)}
                  className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl border cursor-pointer text-xs transition ${
                    activeLayerId === layer.id
                      ? 'bg-[#D4AF37]/15 border-[#D4AF37] text-[#F5EFE4]'
                      : 'bg-[#181512] border-white/10 text-[#B8AE9E]'
                  }`}
                >
                  <span className="truncate">{layer.name}</span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setLayers((prev) =>
                          prev.map((l) =>
                            l.id === layer.id ? { ...l, visible: !l.visible } : l
                          )
                        );
                      }}
                      className="p-1.5 hover:text-[#D4AF37]"
                      title={layer.visible ? 'Hide layer' : 'Show layer'}
                    >
                      {layer.visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                    </button>
                    {layers.length > 1 && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteLayer(layer.id);
                        }}
                        className="p-1.5 hover:text-red-400"
                        title="Delete layer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
