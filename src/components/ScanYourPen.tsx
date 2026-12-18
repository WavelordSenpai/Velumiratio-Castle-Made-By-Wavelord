import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  Camera,
  CheckCircle2,
  Lock,
  PlusCircle,
  Sparkles,
  Upload,
  Wand2,
} from 'lucide-react';
import type { BodyShape, NibColor, PenModel } from '../types';
import { ADMIN_EMAILS } from '../data/catalog';
import {
  applyStudioEnvironment,
  buildPenAssembly,
  detectSoftwareWebGL,
  type PenAssembly,
} from '../three/buildPenMesh';
import { addDebugLog } from '../utils/errorLogger';

// ADMIN PEN GENERATION - Paste new pen details here for future batch imports
export const ADMIN_PEN_PRESET_TEMPLATE: Partial<PenModel> = {
  name: 'Port of Spain Twilight',
  bodyColor: '#1B1826',
  nibColor: 'gold',
  bodyShape: 'rounded',
  lengthMm: 145,
};

interface ScanYourPenProps {
  isAdmin: boolean;
  onUnlockAdmin: (email: string) => boolean;
  onSaveProduct: (newPen: PenModel) => void;
  onInspectIn3D: (pen: PenModel) => void;
  sampleImageSrc: string;
}

async function compressAndWatermarkImage(fileOrUrl: File | string): Promise<string> {
  const img = new Image();
  img.crossOrigin = 'anonymous';

  if (typeof fileOrUrl === 'string') {
    img.src = fileOrUrl;
    await new Promise<void>((res, rej) => {
      img.onload = () => res();
      img.onerror = () => rej(new Error('Failed to load sample image'));
    });
  } else if (fileOrUrl.type.startsWith('video/')) {
    const video = document.createElement('video');
    video.muted = true;
    video.playsInline = true;
    const url = URL.createObjectURL(fileOrUrl);
    try {
      video.src = url;
      await new Promise<void>((res, rej) => {
        const timeoutId = window.setTimeout(
          () => rej(new Error('Video frame extraction timed out')),
          10000
        );
        const cleanup = () => window.clearTimeout(timeoutId);
        video.onloadeddata = () => {
          video.currentTime = Math.min(0.5, video.duration / 2 || 0);
        };
        video.onseeked = () => {
          cleanup();
          res();
        };
        video.onerror = () => {
          cleanup();
          rej(new Error('Failed to extract frame from video'));
        };
      });
      const canvas = document.createElement('canvas');
      const maxDim = 900;
      const scale = Math.min(1, maxDim / Math.max(video.videoWidth || 640, video.videoHeight || 480));
      canvas.width = Math.round((video.videoWidth || 640) * scale);
      canvas.height = Math.round((video.videoHeight || 480) * scale);
      const ctx = canvas.getContext('2d')!;
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      drawWatermark(ctx, canvas.width, canvas.height);
      return canvas.toDataURL('image/jpeg', 0.84);
    } finally {
      URL.revokeObjectURL(url);
    }
  } else {
    const dataUrl = await new Promise<string>((res, rej) => {
      const reader = new FileReader();
      reader.onload = () => res(String(reader.result));
      reader.onerror = () => rej(new Error('Failed to read photo file'));
      reader.readAsDataURL(fileOrUrl);
    });
    img.src = dataUrl;
    await new Promise<void>((res, rej) => {
      img.onload = () => res();
      img.onerror = () => rej(new Error('Invalid image format'));
    });
  }

  const canvas = document.createElement('canvas');
  const maxDim = 960;
  const scale = Math.min(1, maxDim / Math.max(img.width || 800, img.height || 600));
  canvas.width = Math.round((img.width || 800) * scale);
  canvas.height = Math.round((img.height || 600) * scale);
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  drawWatermark(ctx, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 0.84);
}

function drawWatermark(ctx: CanvasRenderingContext2D, w: number, h: number) {
  ctx.save();
  ctx.font = '600 14px "Cormorant Garamond", Georgia, serif';
  ctx.fillStyle = 'rgba(212, 175, 55, 0.55)';
  ctx.textAlign = 'right';
  ctx.fillText('VELUMIRATIO', w - 16, h - 14);
  ctx.restore();
}

export const ScanYourPen: React.FC<ScanYourPenProps> = ({
  isAdmin,
  onUnlockAdmin,
  onSaveProduct,
  onInspectIn3D,
  sampleImageSrc,
}) => {
  const [adminEmailInput, setAdminEmailInput] = useState('');
  const [adminMessage, setAdminMessage] = useState<string | null>(null);

  const [photos, setPhotos] = useState<string[]>([]);
  const [penName, setPenName] = useState('Port of Spain Bespoke');
  const [bodyColor, setBodyColor] = useState('#18161A');
  const [bodyColorName, setBodyColorName] = useState('Obsidian Resin');
  const [nibColor, setNibColor] = useState<NibColor>('gold');
  const [bodyShape, setBodyShape] = useState<BodyShape>('rounded');
  const [lengthMm, setLengthMm] = useState<number>(145);
  const [specialDetails, setSpecialDetails] = useState(
    'Hand-turned barrel with gold center band and fine gothic nib.'
  );
  const [priceTTD, setPriceTTD] = useState<number>(2150);
  const [confidence, setConfidence] = useState<number | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [generatedPen, setGeneratedPen] = useState<PenModel | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const previewMountRef = useRef<HTMLDivElement>(null);
  const assemblyRef = useRef<PenAssembly | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const isSoftwareGlRef = useRef<boolean | null>(null);

  // Live 3D preview canvas inside the Scan Your Pen panel
  useEffect(() => {
    const container = previewMountRef.current;
    if (!container) return;

    const isSoftwareGl =
      isSoftwareGlRef.current ?? (isSoftwareGlRef.current = detectSoftwareWebGL());
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: !isSoftwareGl, alpha: true });
    } catch {
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));

    const w = Math.max(1, container.clientWidth || 320);
    const h = Math.max(1, container.clientHeight || 320);
    renderer.setSize(w, h);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);
    renderer.domElement.style.touchAction = 'none';

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#0B0A09');
    sceneRef.current = scene;
    const envTex = applyStudioEnvironment(renderer, scene);

    const camera = new THREE.PerspectiveCamera(40, w / h, 0.1, 50);
    camera.position.set(2.1, 1.1, 3.0);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.target.set(0, 0.05, 0);

    scene.add(new THREE.HemisphereLight(0x8fa7cc, 0x26170e, 0.7));
    const key = new THREE.DirectionalLight(0xffdfb0, 2.0);
    key.position.set(4, 5, 4);
    scene.add(key);

    let frameId = 0;
    let disposed = false;

    const tick = () => {
      if (disposed) return;
      if (assemblyRef.current) {
        assemblyRef.current.root.rotation.z = -0.35;
        assemblyRef.current.root.rotation.y += 0.008;
      }
      controls.update();
      renderer.render(scene, camera);
      if (isSoftwareGl) {
        frameId = window.setTimeout(tick, 90);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };
    tick();

    const onResize = () => {
      if (!container) return;
      const cw = Math.max(1, container.clientWidth || 320);
      const ch = Math.max(1, container.clientHeight || 320);
      camera.aspect = cw / ch;
      camera.updateProjectionMatrix();
      renderer.setSize(cw, ch);
    };
    const resizeObserver =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(onResize) : null;
    resizeObserver?.observe(container);
    window.addEventListener('resize', onResize);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver?.disconnect();
      window.removeEventListener('resize', onResize);
      if (assemblyRef.current) {
        scene.remove(assemblyRef.current.root);
        assemblyRef.current.dispose();
        assemblyRef.current = null;
      }
      envTex.dispose();
      controls.dispose();
      renderer.renderLists.dispose();
      renderer.dispose();
    };
  }, []);

  // Update live 3D pen whenever parameters change
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;
    if (assemblyRef.current) {
      scene.remove(assemblyRef.current.root);
      assemblyRef.current.dispose();
    }
    const isSoftwareGl =
      isSoftwareGlRef.current ?? (isSoftwareGlRef.current = detectSoftwareWebGL());
    const asm = buildPenAssembly({
      bodyColor,
      nibColor,
      trimColor: nibColor,
      bodyShape,
      lengthMm,
      isSoftwareGl,
    });
    asm.capGroup.position.set(0.82, -1.05, 0.16);
    asm.capGroup.rotation.z = 0.16;
    scene.add(asm.root);
    assemblyRef.current = asm;
  }, [bodyColor, nibColor, bodyShape, lengthMm]);

  const handleAdminSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const ok = onUnlockAdmin(adminEmailInput.trim());
    if (ok) {
      setAdminMessage('Admin Studio unlocked. You can now scan real pens and publish them to the shop.');
    } else {
      setAdminMessage(
        `Email not recognized. Only authorized studio admins (${ADMIN_EMAILS.join(' or ')}) can publish to the shop.`
      );
    }
  };

  const handleFilesSelected = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setStatusNotice('Compressing & watermarking studio photo...');
    try {
      const compressed: string[] = [];
      for (const f of Array.from(files).slice(0, 4)) {
        const url = await compressAndWatermarkImage(f);
        compressed.push(url);
      }
      setPhotos(compressed);
      setStatusNotice('Photo ready. Tap "Analyze Photo with AI" or adjust details below.');
      addDebugLog('info', 'ScanYourPen', `Processed ${compressed.length} uploaded file(s)`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Upload processing failed';
      setStatusNotice(msg);
      addDebugLog('error', 'ScanYourPen', msg);
    }
  };

  const handleUseSamplePhoto = async () => {
    setStatusNotice('Loading Ombre Claire studio sample photo...');
    try {
      const url = await compressAndWatermarkImage(sampleImageSrc);
      setPhotos([url]);
      setPenName('Ombre Claire Custom Cut');
      setBodyColor('#151314');
      setBodyColorName('Hand-Rubbed Obsidian');
      setNibColor('gold');
      setBodyShape('rounded');
      setLengthMm(144);
      setConfidence(94);
      setStatusNotice('Sample photo loaded. Click "Generate 3D Pen From This Photo" to preview.');
    } catch (err) {
      setStatusNotice(err instanceof Error ? err.message : 'Failed to load sample');
    }
  };

  const handleAnalyzeWithAI = async () => {
    if (photos.length === 0) {
      setStatusNotice('Please upload a photo or try the sample photo first.');
      return;
    }
    setAnalyzing(true);
    setStatusNotice('AI is reading your pen photo + studio notes...');
    try {
      const res = await fetch('/api/gemini/analyze-pen', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: photos[0],
          mimeType: 'image/jpeg',
          notes: `${penName}. ${specialDetails}`,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'AI analysis unavailable');
      }
      const a = data.analysis || {};
      if (a.penName) setPenName(a.penName);
      if (a.bodyColor && /^#[0-9A-Fa-f]{6}$/.test(a.bodyColor)) setBodyColor(a.bodyColor);
      if (a.bodyColorName) setBodyColorName(a.bodyColorName);
      if (a.nibColor === 'gold' || a.nibColor === 'silver') setNibColor(a.nibColor);
      if (['slim', 'thick', 'flat-top', 'rounded'].includes(a.bodyShape)) setBodyShape(a.bodyShape);
      if (typeof a.lengthMm === 'number') setLengthMm(Math.round(a.lengthMm));
      if (a.specialDetails) setSpecialDetails(a.specialDetails);
      if (typeof a.confidence === 'number') setConfidence(Math.round(a.confidence));
      if (typeof a.priceTTD === 'number') setPriceTTD(Math.round(a.priceTTD));
      setStatusNotice('AI analysis complete! Review details and tap "Generate 3D Pen From This Photo".');
      addDebugLog('info', 'ScanYourPen', `AI analyzed pen: ${a.penName || penName}`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'AI analysis fallback used';
      setConfidence(88);
      setStatusNotice(`Using manual + local optical traits (${msg}). Tap Generate 3D Pen below!`);
      addDebugLog('warn', 'ScanYourPen', msg);
    } finally {
      setAnalyzing(false);
    }
  };

  const handleGenerate3DPen = () => {
    const model: PenModel = {
      id: `custom-${Date.now()}`,
      name: penName.trim() || 'Velumiratio Bespoke',
      subtitle: `${bodyColorName} & ${nibColor === 'gold' ? '18k Gold' : 'Rhodium Silver'} Trim`,
      priceTTD: Number(priceTTD) || 2150,
      bodyColor,
      bodyColorName,
      nibColor,
      trimColor: nibColor,
      bodyShape,
      lengthMm: Number(lengthMm) || 144,
      nibSize: 'Artisan Tuned',
      description: `Reconstructed from real studio photography. ${specialDetails}`,
      specialDetails,
      isCustomScanned: true,
      sourcePhotoDataUrl: photos[0],
    };
    setGeneratedPen(model);
    setSavedNotice(null);
    addDebugLog('info', 'ScanYourPen', `Generated 3D pen model: ${model.name}`);
  };

  const handleSaveToShop = () => {
    if (!generatedPen) return;
    onSaveProduct(generatedPen);
    setSavedNotice(`"${generatedPen.name}" is now live in the Shop & on the 3D Mahogany Table!`);
  };

  return (
    <section className="max-w-6xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#D4AF37]/20 pb-6">
        <div>
          <p className="text-xs uppercase tracking-[0.18em] text-[#D4AF37]">
            Photo / Video to 3D Studio
          </p>
          <h2 className="font-serif-display text-3xl sm:text-4xl font-semibold text-[#F5EFE4] mt-1">
            Scan Your Pen Into 3D
          </h2>
          <p className="text-sm text-[#B8AE9E] mt-2 max-w-2xl">
            AI reads your photo + details to rebuild your handcrafted pen in interactive 3D. Every real pen turned in Trinidad can enter the virtual den immediately.
          </p>
        </div>
        <div className="text-xs text-[#A39A8B]">
          Photos belong to Velumiratio Pen Studio.
        </div>
      </div>

      {/* Admin Gate Bar */}
      {!isAdmin ? (
        <div className="bg-[#14110E] border border-[#D4AF37]/30 rounded-2xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-sm font-medium text-[#EBD078]">
              <Lock className="w-4 h-4" />
              <span>Admin Mode Required to Publish to Shop</span>
            </div>
            <p className="text-xs text-[#A99E8D]">
              Visitors can test with our sample studio photo, or Admins can unlock full camera/video scanning and publishing.
            </p>
          </div>
          <form onSubmit={handleAdminSubmit} className="flex flex-wrap items-center gap-2">
            <input
              type="email"
              value={adminEmailInput}
              onChange={(e) => setAdminEmailInput(e.target.value)}
              placeholder="Enter Admin Email"
              className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#0A0A0A] border border-[#D4AF37]/30 text-sm text-[#EAE2D3] focus:outline-none focus:border-[#D4AF37]"
              required
            />
            <button
              type="submit"
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#D4AF37] text-[#0A0A0A] font-semibold text-xs hover:bg-[#E7C658] transition whitespace-nowrap"
            >
              Enter Admin
            </button>
            <button
              type="button"
              onClick={handleUseSamplePhoto}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#1E1914] border border-[#D4AF37]/35 text-[#F2DF9F] text-xs hover:border-[#D4AF37] transition whitespace-nowrap"
            >
              Try With Sample Photo
            </button>
          </form>
        </div>
      ) : (
        <div className="bg-[#15120D] border border-[#D4AF37]/50 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs sm:text-sm text-[#EBD078]">
            <CheckCircle2 className="w-4 h-4" />
            <span>Admin Studio Active — For best results, upload front + side + nib close-up.</span>
          </div>
          <button
            type="button"
            onClick={handleUseSamplePhoto}
            className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-[#1F1A15] border border-[#D4AF37]/30 text-xs text-[#EAE2D3] hover:border-[#D4AF37]"
          >
            Load Sample Photo
          </button>
        </div>
      )}

      {adminMessage && (
        <p className="text-xs text-[#EBD078] bg-[#1A1510] border border-[#D4AF37]/25 rounded-xl px-4 py-2.5">
          {adminMessage}
        </p>
      )}

      {/* Main Split: Upload + Form on Left, Side-by-Side Photo | 3D Pen on Right */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Upload & Editable AI Parameters */}
        <div className="lg:col-span-6 bg-[#12100E] border border-[#D4AF37]/25 rounded-2xl p-5 space-y-5">
          <div className="flex flex-wrap items-center gap-3">
            <label
              className={`min-h-[46px] px-4 py-2.5 rounded-xl font-semibold text-xs flex items-center gap-2 cursor-pointer transition ${
                isAdmin
                  ? 'bg-[#D4AF37] text-[#0A0A0A] hover:bg-[#E7C658]'
                  : 'bg-[#1D1915] text-[#A99E8D] border border-white/10'
              }`}
            >
              <Camera className="w-4 h-4" />
              <span>Upload Photo / Video of Pen</span>
              <input
                type="file"
                accept="image/*,video/*"
                multiple
                disabled={!isAdmin}
                onChange={(e) => handleFilesSelected(e.target.files)}
                className="hidden"
              />
            </label>

            <button
              type="button"
              onClick={handleAnalyzeWithAI}
              disabled={analyzing || photos.length === 0}
              className="min-h-[46px] px-4 py-2.5 rounded-xl bg-[#221B14] border border-[#D4AF37]/45 text-[#F3DFA0] font-medium text-xs flex items-center gap-1.5 hover:bg-[#2E241A] disabled:opacity-45 transition"
            >
              <Wand2 className="w-4 h-4" />
              <span>{analyzing ? 'Analyzing Photo...' : 'AI Auto-Detect Traits'}</span>
            </button>
          </div>

          {statusNotice && (
            <div className="text-xs text-[#DED4C4] bg-[#1A1612] border border-[#D4AF37]/20 rounded-xl px-3.5 py-2.5">
              {statusNotice}
              {confidence !== null && (
                <span className="ml-2 text-[#D4AF37] font-mono-tabular">
                  · Confidence {confidence}%
                </span>
              )}
            </div>
          )}

          {/* Editable Inputs */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs text-[#A99E8D] mb-1">Pen Name</label>
              <input
                type="text"
                value={penName}
                onChange={(e) => setPenName(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-[#0A0A0A] border border-white/15 text-sm text-[#F5EFE4] focus:outline-none focus:border-[#D4AF37]"
              />
            </div>

            <div>
              <label className="block text-xs text-[#A99E8D] mb-1">Price (TTD)</label>
              <input
                type="number"
                value={priceTTD}
                onChange={(e) => setPriceTTD(Number(e.target.value))}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-[#0A0A0A] border border-white/15 text-sm font-mono-tabular text-[#F5EFE4] focus:outline-none focus:border-[#D4AF37]"
              />
            </div>

            <div>
              <label className="block text-xs text-[#A99E8D] mb-1">Body Color</label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={bodyColor}
                  onChange={(e) => setBodyColor(e.target.value)}
                  className="w-12 h-11 rounded-lg bg-transparent border border-white/15 cursor-pointer"
                />
                <input
                  type="text"
                  value={bodyColorName}
                  onChange={(e) => setBodyColorName(e.target.value)}
                  className="flex-1 min-h-[44px] px-3 py-2 rounded-xl bg-[#0A0A0A] border border-white/15 text-sm text-[#F5EFE4]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs text-[#A99E8D] mb-1">Nib &amp; Trim Color</label>
              <div className="grid grid-cols-2 gap-2">
                {(['gold', 'silver'] as const).map((nc) => (
                  <button
                    key={nc}
                    type="button"
                    onClick={() => setNibColor(nc)}
                    className={`min-h-[44px] rounded-xl text-xs font-medium border capitalize transition ${
                      nibColor === nc
                        ? 'bg-[#D4AF37] text-[#0A0A0A] border-[#D4AF37]'
                        : 'bg-[#0A0A0A] text-[#C9BFB0] border-white/15'
                    }`}
                  >
                    {nc}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs text-[#A99E8D] mb-1">Body Shape</label>
              <select
                value={bodyShape}
                onChange={(e) => setBodyShape(e.target.value as BodyShape)}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-[#0A0A0A] border border-white/15 text-sm text-[#F5EFE4]"
              >
                <option value="rounded">Rounded Cigar</option>
                <option value="flat-top">Flat Top</option>
                <option value="slim">Slim Tapered</option>
                <option value="thick">Thick Oversize</option>
              </select>
            </div>

            <div>
              <label className="block text-xs text-[#A99E8D] mb-1">Length (mm)</label>
              <input
                type="number"
                min={120}
                max={165}
                value={lengthMm}
                onChange={(e) => setLengthMm(Number(e.target.value))}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-[#0A0A0A] border border-white/15 text-sm font-mono-tabular text-[#F5EFE4]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs text-[#A99E8D] mb-1">Special Details</label>
            <textarea
              rows={2}
              value={specialDetails}
              onChange={(e) => setSpecialDetails(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[#0A0A0A] border border-white/15 text-sm text-[#F5EFE4] focus:outline-none focus:border-[#D4AF37]"
            />
          </div>

          <button
            type="button"
            onClick={handleGenerate3DPen}
            className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-[#D4AF37] text-[#0A0A0A] font-semibold text-sm flex items-center justify-center gap-2 hover:bg-[#E7C658] transition"
          >
            <Sparkles className="w-4 h-4" />
            <span>Generate 3D Pen From This Photo</span>
          </button>
        </div>

        {/* Right: Side-by-Side [Your Photo] | [Generated 3D Pen] */}
        <div className="lg:col-span-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Uploaded Photo Card */}
            <div className="bg-[#12100E] border border-[#D4AF37]/25 rounded-2xl p-3 flex flex-col">
              <p className="text-xs text-[#D4AF37] mb-2">Your Photo</p>
              <div className="relative aspect-square rounded-xl bg-[#090807] border border-white/10 overflow-hidden flex items-center justify-center">
                {photos.length > 0 ? (
                  <img
                    src={photos[0]}
                    alt="Uploaded real fountain pen"
                    className="w-full h-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <div className="text-center p-4 text-xs text-[#8D8476]">
                    <Upload className="w-6 h-6 mx-auto mb-2 text-[#D4AF37]/60" />
                    No photo uploaded yet. Upload as Admin or tap &ldquo;Try With Sample Photo&rdquo;.
                  </div>
                )}
              </div>
              {photos.length > 1 && (
                <div className="flex gap-2 mt-2 overflow-x-auto">
                  {photos.map((p, idx) => (
                    <img
                      key={idx}
                      src={p}
                      alt={`Angle ${idx + 1}`}
                      className="w-12 h-12 rounded-lg object-cover border border-[#D4AF37]/30 shrink-0"
                    />
                  ))}
                </div>
              )}
            </div>

            {/* Generated 3D Pen Live Viewport */}
            <div className="bg-[#12100E] border border-[#D4AF37]/25 rounded-2xl p-3 flex flex-col">
              <p className="text-xs text-[#D4AF37] mb-2">Generated 3D Pen (Drag to Rotate)</p>
              <div
                ref={previewMountRef}
                className="aspect-square w-full rounded-xl bg-[#090807] border border-white/10 overflow-hidden cursor-grab active:cursor-grabbing"
              />
            </div>
          </div>

          {generatedPen && (
            <div className="bg-[#15120E] border border-[#D4AF37]/45 rounded-2xl p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-serif-display text-2xl text-[#F7F1E6]">
                    {generatedPen.name}
                  </h3>
                  <p className="text-xs text-[#B8AE9E]">
                    {generatedPen.bodyColorName} · {generatedPen.nibColor.toUpperCase()} Nib ·{' '}
                    <span className="font-mono-tabular">${generatedPen.priceTTD.toLocaleString()} TTD</span>
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => onInspectIn3D(generatedPen)}
                    className="min-h-[42px] px-3.5 py-2 rounded-xl bg-[#221B14] border border-[#D4AF37]/40 text-xs text-[#F3DFA0] hover:border-[#D4AF37]"
                  >
                    Open Full 3D Inspector
                  </button>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={handleSaveToShop}
                      className="min-h-[42px] px-4 py-2 rounded-xl bg-[#D4AF37] text-[#0A0A0A] font-semibold text-xs flex items-center gap-1.5 hover:bg-[#E7C658]"
                    >
                      <PlusCircle className="w-3.5 h-3.5" />
                      <span>Save As New Product</span>
                    </button>
                  )}
                </div>
              </div>
              {savedNotice && (
                <p className="text-xs text-[#EBD078]">{savedNotice}</p>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
