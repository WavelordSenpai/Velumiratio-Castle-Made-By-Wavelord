import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  ChevronDown,
  ChevronUp,
  Download,
  Eraser,
  Eye,
  Feather,
  Layers,
  Lock,
  LockOpen,
  Palette,
  PenTool,
  RefreshCw,
  RotateCcw,
  ShoppingBag,
  Undo2,
} from 'lucide-react';
import type { NibColor, PenModel, SavedDrawing } from '../types';
import {
  applyStudioEnvironment,
  buildPenAssembly,
  createWoodGrainTexture,
  detectSoftwareWebGL,
  type PenAssembly,
} from '../three/buildPenMesh';
import { addDebugLog, setThreeStatus } from '../utils/errorLogger';

interface PenStudio3DProps {
  pen: PenModel;
  onAddToCart: (pen: PenModel) => void;
  onTryToDraw: (pen: PenModel, activeBodyColor: string, activeNibColor: NibColor) => void;
  onSaveToGallery?: (drawing: SavedDrawing) => void;
  lowPowerMode: boolean;
}

const FINISH_SWATCHES = [
  { label: 'Default', hex: '' },
  { label: 'Obsidian', hex: '#121214' },
  { label: 'Oxblood', hex: '#541019' },
  { label: 'Emerald', hex: '#0F2D21' },
];

const TABLE_INK_SWATCHES = [
  { label: 'Obsidian', hex: '#141210' },
  { label: 'Black Baccara Rose', hex: '#3A020D' },
  { label: 'Baccara Velvet', hex: '#5C0A1A' },
  { label: 'Baccara Sheen', hex: '#67032D' },
  { label: 'Blood Ink', hex: '#6E1420' },
  { label: 'Gold Leaf', hex: '#B8891E' },
  { label: 'Indigo', hex: '#1A2647' },
  { label: 'Emerald', hex: '#134033' },
];

const NIB_WIDTHS = [
  { label: 'EF', scale: 0.65 },
  { label: 'F', scale: 1.0 },
  { label: 'M', scale: 1.45 },
  { label: 'Flex', scale: 2.0 },
];

function computeResponsivePenFov(aspect: number): number {
  if (aspect >= 1) return 38;
  return Math.min(54, 38 + (1 - aspect) * 28);
}

function computeCameraHome(aspect: number, writeMode: boolean): [number, number, number] {
  if (writeMode) {
    return aspect < 0.85 ? [0, 0.72, 2.28] : [0.18, 0.58, 1.95];
  }
  if (aspect < 0.85) return [2.75, 1.45, 4.15];
  if (aspect < 1.15) return [2.55, 1.4, 3.65];
  return [2.4, 1.35, 3.3];
}

export const PenStudio3D: React.FC<PenStudio3DProps> = ({
  pen,
  onAddToCart,
  onTryToDraw,
  onSaveToGallery,
  lowPowerMode,
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const [exploded, setExploded] = useState(false);
  const [capOn, setCapOn] = useState(false);
  const [write3DMode, setWrite3DMode] = useState(false);
  const [orbitInWriteMode, setOrbitInWriteMode] = useState(false);
  const [tableInkHex, setTableInkHex] = useState('#141210');
  const [nibScale, setNibScale] = useState(1.0);
  const [nibColor, setNibColor] = useState<NibColor>(pen.nibColor);
  const [bodyOverride, setBodyOverride] = useState<string>('');
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [webglError, setWebglError] = useState<string | null>(null);
  const [contextLost, setContextLost] = useState(false);
  const [sceneEpoch, setSceneEpoch] = useState(0);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const [canUndo3D, setCanUndo3D] = useState(false);

  const explodedRef = useRef(exploded);
  const capOnRef = useRef(capOn);
  const write3DModeRef = useRef(write3DMode);
  const orbitInWriteRef = useRef(orbitInWriteMode);
  const tableInkHexRef = useRef(tableInkHex);
  const nibScaleRef = useRef(nibScale);

  explodedRef.current = exploded;
  capOnRef.current = capOn;
  write3DModeRef.current = write3DMode;
  orbitInWriteRef.current = orbitInWriteMode;
  tableInkHexRef.current = tableInkHex;
  nibScaleRef.current = nibScale;

  const activeBodyColor = bodyOverride || pen.bodyColor;

  useEffect(() => {
    setNibColor(pen.nibColor);
    setBodyOverride('');
    setExploded(false);
    setCapOn(false);
  }, [pen.id, pen.nibColor]);

  const sceneRef = useRef<THREE.Scene | null>(null);
  const penAssemblyRef = useRef<PenAssembly | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const parchmentCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const parchmentTextureRef = useRef<THREE.CanvasTexture | null>(null);
  const parchmentDirtyRef = useRef(false);
  const parchmentUndoRef = useRef<ImageData[]>([]);
  const penTipMarkerRef = useRef<THREE.Object3D | null>(null);

  const paintBaseParchment = (ctx: CanvasRenderingContext2D, w: number, h: number) => {
    const bgGrad = ctx.createLinearGradient(0, 0, w, h);
    bgGrad.addColorStop(0, '#F7F0DC');
    bgGrad.addColorStop(0.5, '#F2E7CD');
    bgGrad.addColorStop(1, '#EADBB8');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    // Subtle cotton-rag laid lines
    ctx.fillStyle = 'rgba(92, 62, 26, 0.032)';
    for (let y = 0; y < h; y += 12) {
      ctx.fillRect(0, y, w, 1);
    }

    // Fine gilt double border
    ctx.strokeStyle = 'rgba(175, 134, 42, 0.42)';
    ctx.lineWidth = 4;
    ctx.strokeRect(24, 24, w - 48, h - 48);
    ctx.strokeStyle = 'rgba(175, 134, 42, 0.2)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(34, 34, w - 68, h - 68);

    ctx.fillStyle = 'rgba(130, 98, 30, 0.5)';
    ctx.font = 'italic 26px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText("Velumiratio's Castle — Calligraphy Parchment", w / 2, 74);
  };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isCoarsePointer =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(pointer: coarse)')?.matches;
    const isSoftwareGl = detectSoftwareWebGL() || lowPowerMode;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: isCoarsePointer ? 'default' : 'high-performance',
        alpha: true,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'WebGL initialization failed';
      setWebglError(msg);
      setThreeStatus('Failed');
      addDebugLog('error', 'PenStudio3D', msg);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setPixelRatio(
      isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, isCoarsePointer ? 1.5 : 2)
    );
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const width = Math.max(1, container.clientWidth || 360);
    const height = Math.max(1, container.clientHeight || 420);
    const aspect = width / height;
    renderer.setSize(width, height);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);
    renderer.domElement.style.touchAction = 'none';
    rendererRef.current = renderer;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#090807');
    scene.fog = new THREE.FogExp2('#090807', 0.055);
    sceneRef.current = scene;

    const envTex = applyStudioEnvironment(renderer, scene);

    const camera = new THREE.PerspectiveCamera(computeResponsivePenFov(aspect), aspect, 0.1, 100);
    camera.position.set(...computeCameraHome(aspect, write3DModeRef.current));
    cameraRef.current = camera;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.enablePan = false;
    controls.minDistance = write3DModeRef.current ? 1.15 : 1.4;
    controls.maxDistance = 9.5;
    controls.maxPolarAngle = write3DModeRef.current ? Math.PI * 0.46 : Math.PI * 0.92;
    controls.target.set(0, write3DModeRef.current ? -1.64 : 0.05, 0);
    controlsRef.current = controls;

    // 3-Point Warm/Cool Studio Rig
    const hemi = new THREE.HemisphereLight(0x8aa2c8, 0x24160e, 0.68);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xffdfb0, 2.1);
    keyLight.position.set(4, 6, 4);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xd4af37, 1.2);
    rimLight.position.set(-4, 3, -3);
    scene.add(rimLight);

    // 1. Inspect Mode Velvet Plinth
    const plinthGroup = new THREE.Group();
    const plinthGeo = new THREE.CylinderGeometry(1.55, 1.68, 0.12, 48);
    const plinthMat = new THREE.MeshStandardMaterial({
      color: 0x16110e,
      roughness: 0.78,
      metalness: 0.12,
    });
    const plinth = new THREE.Mesh(plinthGeo, plinthMat);
    plinth.position.y = -2.35;
    plinth.receiveShadow = true;
    plinthGroup.add(plinth);

    const goldTrimGeo = new THREE.TorusGeometry(1.56, 0.012, 12, 64);
    const goldTrimMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.92, roughness: 0.2 });
    const goldTrimRing = new THREE.Mesh(goldTrimGeo, goldTrimMat);
    goldTrimRing.rotation.x = Math.PI / 2;
    goldTrimRing.position.y = -2.29;
    plinthGroup.add(goldTrimRing);
    scene.add(plinthGroup);

    // 2. Write-in-3D Mahogany Table + Live High-Res Parchment Sheet + Gold Inkwell
    const writingDeskGroup = new THREE.Group();
    writingDeskGroup.visible = write3DModeRef.current;

    const woodTex = createWoodGrainTexture('#311B11', '#140905');
    const deskTopGeo = new THREE.BoxGeometry(5.6, 0.22, 4.2);
    const deskTopMat = new THREE.MeshStandardMaterial({
      map: woodTex,
      roughness: 0.45,
      metalness: 0.1,
    });
    const deskTop = new THREE.Mesh(deskTopGeo, deskTopMat);
    deskTop.position.set(0, -1.78, 0);
    deskTop.receiveShadow = true;
    writingDeskGroup.add(deskTop);

    const deskTrimGeo = new THREE.BoxGeometry(5.68, 0.04, 4.28);
    const deskTrim = new THREE.Mesh(deskTrimGeo, goldTrimMat);
    deskTrim.position.set(0, -1.70, 0);
    writingDeskGroup.add(deskTrim);

    // High-DPI Parchment Canvas Texture (mipmaps disabled for zero-stall 3D ink uploads)
    const pCanvas = document.createElement('canvas');
    pCanvas.width = isCoarsePointer ? 1024 : 1408;
    pCanvas.height = isCoarsePointer ? 768 : 1056;
    const pCtx = pCanvas.getContext('2d')!;
    paintBaseParchment(pCtx, pCanvas.width, pCanvas.height);
    parchmentCanvasRef.current = pCanvas;

    const pTex = new THREE.CanvasTexture(pCanvas);
    pTex.colorSpace = THREE.SRGBColorSpace;
    pTex.generateMipmaps = false;
    pTex.minFilter = THREE.LinearFilter;
    pTex.magFilter = THREE.LinearFilter;
    pTex.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
    parchmentTextureRef.current = pTex;

    const parchmentY = -1.66;
    const paperW = 3.1;
    const paperH = 2.32;
    const parchmentGeo = new THREE.PlaneGeometry(paperW, paperH);
    const parchmentMat = new THREE.MeshStandardMaterial({
      map: pTex,
      roughness: 0.9,
      metalness: 0.02,
    });
    const parchmentMesh = new THREE.Mesh(parchmentGeo, parchmentMat);
    parchmentMesh.rotation.x = -Math.PI / 2;
    parchmentMesh.position.set(0, parchmentY, 0.08);
    parchmentMesh.receiveShadow = true;
    writingDeskGroup.add(parchmentMesh);

    const inkBottleGeo = new THREE.BoxGeometry(0.28, 0.22, 0.28);
    const inkBottleMat = new THREE.MeshPhysicalMaterial({
      color: 0x161215,
      roughness: 0.1,
      metalness: 0.2,
      clearcoat: 1,
    });
    const inkBottle = new THREE.Mesh(inkBottleGeo, inkBottleMat);
    inkBottle.position.set(-1.78, -1.56, -0.82);
    inkBottle.castShadow = true;
    writingDeskGroup.add(inkBottle);

    const inkCapGeo = new THREE.CylinderGeometry(0.085, 0.085, 0.07, 18);
    const inkCap = new THREE.Mesh(inkCapGeo, goldTrimMat);
    inkCap.position.set(-1.78, -1.42, -0.82);
    writingDeskGroup.add(inkCap);

    scene.add(writingDeskGroup);

    // 3D Writing Interaction State with Quadratic Bezier + Calligraphy Nib Stamp
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let isStrokeActive = false;
    type StrokeSample = { x: number; y: number; t: number; r: number };
    let ptsBuffer: StrokeSample[] = [];
    let lastDrawPt: StrokeSample | null = null;
    let lastMidPt: { x: number; y: number; r: number } | null = null;
    const penTargetWorld = new THREE.Vector3(0, parchmentY, 0.12);
    const penCurrentWorld = new THREE.Vector3(0, parchmentY + 0.12, 0.12);
    const penHoverLift = { value: 0.12 };

    const getPaperHit = (clientX: number, clientY: number) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObject(parchmentMesh, false);
      if (hits.length === 0) return null;
      return hits[0];
    };

    const stampCalligraphyNib = (
      ctx: CanvasRenderingContext2D,
      cx: number,
      cy: number,
      radius: number
    ) => {
      // Fountain pen iridium nib oval angled at -35 deg for natural thick/thin line variation
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-0.61);
      // Soft outer ink capillary halo
      ctx.globalAlpha = 0.22;
      ctx.beginPath();
      ctx.ellipse(0, 0, radius * 1.22, radius * 0.68, 0, 0, Math.PI * 2);
      ctx.fill();
      // Crisp deep ink core
      ctx.globalAlpha = 0.94;
      ctx.beginPath();
      ctx.ellipse(0, 0, radius, radius * 0.56, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    const drawInkStroke = (uvX: number, uvY: number, isStart: boolean, pressureHint = 1) => {
      const canvas = parchmentCanvasRef.current;
      const tex = parchmentTextureRef.current;
      if (!canvas || !tex) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const rawX = uvX * canvas.width;
      const rawY = (1 - uvY) * canvas.height;
      const now = performance.now();
      const scale = nibScaleRef.current;

      ctx.fillStyle = tableInkHexRef.current;

      if (isStart || !lastDrawPt) {
        const r = Math.max(2.2, 4.2 * scale * pressureHint);
        stampCalligraphyNib(ctx, rawX, rawY, r);
        const pt: StrokeSample = { x: rawX, y: rawY, t: now, r };
        ptsBuffer = [pt];
        lastDrawPt = pt;
        lastMidPt = { x: rawX, y: rawY, r };
        parchmentDirtyRef.current = true;
        return;
      }

      // Exponential Moving Average smoothing eliminates pointer jitter
      const sx = lastDrawPt.x * 0.35 + rawX * 0.65;
      const sy = lastDrawPt.y * 0.35 + rawY * 0.65;
      const dist = Math.hypot(sx - lastDrawPt.x, sy - lastDrawPt.y);
      if (dist < 1.2) return;

      const dtMs = Math.max(1, now - lastDrawPt.t);
      const velocity = dist / dtMs;
      // Slower deliberate sweeps = lush thicker ink; swift flourishes = crisp hairline
      const speedFactor = Math.max(0.42, Math.min(1.5, 1.25 - velocity * 0.28));
      const targetR = 4.5 * scale * speedFactor * pressureHint;
      const smoothR = lastDrawPt.r * 0.62 + targetR * 0.38;

      const currPt: StrokeSample = { x: sx, y: sy, t: now, r: smoothR };
      ptsBuffer.push(currPt);

      if (ptsBuffer.length >= 2 && lastMidPt) {
        const pPrev = ptsBuffer[ptsBuffer.length - 2];
        const nextMid = {
          x: (pPrev.x + currPt.x) * 0.5,
          y: (pPrev.y + currPt.y) * 0.5,
          r: (pPrev.r + currPt.r) * 0.5,
        };

        const segLen =
          Math.hypot(pPrev.x - lastMidPt.x, pPrev.y - lastMidPt.y) +
          Math.hypot(nextMid.x - pPrev.x, nextMid.y - pPrev.y);
        const steps = Math.max(4, Math.ceil(segLen / 1.4));
        for (let i = 1; i <= steps; i++) {
          const t = i / steps;
          const omt = 1 - t;
          const bx = omt * omt * lastMidPt.x + 2 * omt * t * pPrev.x + t * t * nextMid.x;
          const by = omt * omt * lastMidPt.y + 2 * omt * t * pPrev.y + t * t * nextMid.y;
          const br = lastMidPt.r + (nextMid.r - lastMidPt.r) * t;
          stampCalligraphyNib(ctx, bx, by, br);
        }
        lastMidPt = nextMid;
      }

      lastDrawPt = currPt;
      parchmentDirtyRef.current = true;
    };

    const finishInkStroke = () => {
      const canvas = parchmentCanvasRef.current;
      if (canvas && lastDrawPt && lastMidPt) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.fillStyle = tableInkHexRef.current;
          const segLen = Math.hypot(lastDrawPt.x - lastMidPt.x, lastDrawPt.y - lastMidPt.y);
          const steps = Math.max(2, Math.ceil(segLen / 1.5));
          for (let i = 1; i <= steps; i++) {
            const t = i / steps;
            const bx = lastMidPt.x + (lastDrawPt.x - lastMidPt.x) * t;
            const by = lastMidPt.y + (lastDrawPt.y - lastMidPt.y) * t;
            stampCalligraphyNib(ctx, bx, by, lastDrawPt.r);
          }
          parchmentDirtyRef.current = true;
        }
      }
      ptsBuffer = [];
      lastDrawPt = null;
      lastMidPt = null;
    };

    const pushParchmentUndo = () => {
      const canvas = parchmentCanvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      const snap = ctx.getImageData(0, 0, canvas.width, canvas.height);
      parchmentUndoRef.current = [...parchmentUndoRef.current.slice(-11), snap];
      setCanUndo3D(true);
    };

    const onPointerDown = (e: PointerEvent) => {
      if (!write3DModeRef.current || orbitInWriteRef.current) return;
      if (!e.isPrimary) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      const hit = getPaperHit(e.clientX, e.clientY);
      if (!hit || !hit.uv) return;
      pushParchmentUndo();
      isStrokeActive = true;
      penHoverLift.value = 0;
      penTargetWorld.set(hit.point.x, parchmentY, hit.point.z);
      const pHint = e.pressure > 0 && e.pressure !== 0.5 ? 0.7 + e.pressure * 0.6 : 1;
      drawInkStroke(hit.uv.x, hit.uv.y, true, pHint);
      try {
        renderer.domElement.setPointerCapture(e.pointerId);
      } catch {
        // Ignore
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!write3DModeRef.current || !e.isPrimary) return;
      const hit = getPaperHit(e.clientX, e.clientY);
      if (hit && hit.uv) {
        penTargetWorld.set(hit.point.x, parchmentY, hit.point.z);
        if (isStrokeActive && !orbitInWriteRef.current) {
          penHoverLift.value = 0;
          const pHint = e.pressure > 0 && e.pressure !== 0.5 ? 0.7 + e.pressure * 0.6 : 1;
          drawInkStroke(hit.uv.x, hit.uv.y, false, pHint);
        }
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (isStrokeActive) {
        isStrokeActive = false;
        finishInkStroke();
        penHoverLift.value = 0.11;
        try {
          if (renderer.domElement.hasPointerCapture(e.pointerId)) {
            renderer.domElement.releasePointerCapture(e.pointerId);
          }
        } catch {
          // Ignore
        }
      }
    };

    const onWindowBlur = () => {
      if (isStrokeActive) {
        isStrokeActive = false;
        finishInkStroke();
        penHoverLift.value = 0.11;
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('pointercancel', onPointerUp);
    window.addEventListener('blur', onWindowBlur);

    let frameId = 0;
    let disposed = false;
    let contextIsLost = false;

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      contextIsLost = true;
      setContextLost(true);
      addDebugLog('warn', 'PenStudio3D', 'WebGL context lost, awaiting restore');
    };

    const handleContextRestored = () => {
      contextIsLost = false;
      setContextLost(false);
      addDebugLog('info', 'PenStudio3D', 'WebGL context restored cleanly');
      if (!disposed) {
        frameId = requestAnimationFrame(tick);
      }
    };

    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

    setThreeStatus('Loaded');
    addDebugLog('info', 'PenStudio3D', `Loaded 3D inspector + smooth 3D calligraphy writer for ${pen.name}`);

    const clock = new THREE.Clock();
    let explodeFactor = 0;
    let capFactor = 0;
    const _tipPos = new THREE.Vector3();

    function afterDraw(cb: () => void) {
      if (disposed || contextIsLost) return;
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || !gl.fenceSync) {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      if (!sync) {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      gl.flush();
      const poll = () => {
        if (disposed || contextIsLost) return;
        const state = gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    const tick = () => {
      if (disposed || contextIsLost) return;
      const dt = Math.min(clock.getDelta(), 0.1);
      const isWriting = write3DModeRef.current;

      // Coalesce parchment CanvasTexture GPU upload to max once per animation frame
      if (parchmentDirtyRef.current && parchmentTextureRef.current) {
        parchmentTextureRef.current.needsUpdate = true;
        parchmentDirtyRef.current = false;
      }

      plinthGroup.visible = !isWriting;
      writingDeskGroup.visible = isWriting;
      controls.enabled = !isWriting || orbitInWriteRef.current;

      const asm = penAssemblyRef.current;
      if (asm) {
        if (isWriting) {
          asm.barrelGroup.position.set(0, 0, 0);
          asm.converterGroup.position.set(0, 0, 0);
          asm.sectionGroup.position.set(0, 0, 0);
          asm.feedGroup.position.set(0, 0, 0);
          asm.nibGroup.position.set(0, 0, 0);
          asm.capGroup.position.set(1.15, -0.95, -0.45);
          asm.capGroup.rotation.set(Math.PI / 2, 0, 0.35);

          const desiredTipY = parchmentY + (isStrokeActive ? 0.002 : penHoverLift.value);
          const prevX = penCurrentWorld.x;
          const prevZ = penCurrentWorld.z;
          penCurrentWorld.x = THREE.MathUtils.damp(penCurrentWorld.x, penTargetWorld.x, 38, dt);
          penCurrentWorld.y = THREE.MathUtils.damp(penCurrentWorld.y, desiredTipY, 26, dt);
          penCurrentWorld.z = THREE.MathUtils.damp(penCurrentWorld.z, penTargetWorld.z, 38, dt);

          const vx = (penCurrentWorld.x - prevX) / Math.max(dt, 0.004);
          const vz = (penCurrentWorld.z - prevZ) / Math.max(dt, 0.004);
          const tiltZ = THREE.MathUtils.clamp(-vx * 0.04, -0.18, 0.18);
          const tiltX = THREE.MathUtils.clamp(vz * 0.035, -0.14, 0.14);

          asm.root.scale.setScalar(0.55);
          asm.root.rotation.set(Math.PI * 0.74 + tiltX, 0.25, -0.22 + tiltZ);

          if (penTipMarkerRef.current) {
            asm.root.position.set(0, 0, 0);
            asm.root.updateMatrixWorld(true);
            penTipMarkerRef.current.getWorldPosition(_tipPos);
            asm.root.position.set(
              penCurrentWorld.x - _tipPos.x,
              penCurrentWorld.y - _tipPos.y,
              penCurrentWorld.z - _tipPos.z
            );
          }
        } else {
          asm.root.scale.setScalar(1);
          asm.root.position.set(0, 0, 0);
          asm.root.rotation.x = 0;
          asm.root.rotation.z = -0.32;
          asm.root.rotation.y += dt * 0.25;

          const targetExplode = explodedRef.current ? 1 : 0;
          const targetCap = capOnRef.current ? 1 : 0;

          explodeFactor = THREE.MathUtils.damp(explodeFactor, targetExplode, 7, dt);
          capFactor = THREE.MathUtils.damp(capFactor, targetCap, 8, dt);

          asm.barrelGroup.position.y = THREE.MathUtils.lerp(0, -0.75, explodeFactor);
          asm.converterGroup.position.y = THREE.MathUtils.lerp(0, -0.18, explodeFactor);
          asm.sectionGroup.position.y = THREE.MathUtils.lerp(0, 0.35, explodeFactor);
          asm.feedGroup.position.y = THREE.MathUtils.lerp(0, 0.78, explodeFactor);
          asm.nibGroup.position.y = THREE.MathUtils.lerp(0, 1.12, explodeFactor);

          if (explodeFactor > 0.05) {
            asm.capGroup.position.set(
              THREE.MathUtils.lerp(0.85 * (1 - capFactor), 0, explodeFactor),
              THREE.MathUtils.lerp(0, 1.85, explodeFactor),
              0
            );
            asm.capGroup.rotation.set(0, 0, THREE.MathUtils.lerp(0.14 * (1 - capFactor), 0, explodeFactor));
          } else {
            asm.capGroup.position.set(
              THREE.MathUtils.lerp(0.85, 0, capFactor),
              THREE.MathUtils.lerp(-1.1, 0.08, capFactor),
              THREE.MathUtils.lerp(0.18, 0, capFactor)
            );
            asm.capGroup.rotation.set(0, 0, THREE.MathUtils.lerp(0.18, 0, capFactor));
          }
        }
      }

      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    tick();

    const handleResize = () => {
      if (!container) return;
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      const nextAspect = w / h;
      camera.fov = computeResponsivePenFov(nextAspect);
      camera.aspect = nextAspect;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const resizeObserver =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(handleResize) : null;
    resizeObserver?.observe(container);
    window.addEventListener('resize', handleResize);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver?.disconnect();
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('blur', onWindowBlur);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointercancel', onPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);
      if (penAssemblyRef.current) {
        scene.remove(penAssemblyRef.current.root);
        penAssemblyRef.current.dispose();
        penAssemblyRef.current = null;
      }
      plinthGeo.dispose();
      plinthMat.dispose();
      goldTrimGeo.dispose();
      goldTrimMat.dispose();
      deskTopGeo.dispose();
      deskTopMat.dispose();
      deskTrimGeo.dispose();
      woodTex.dispose();
      parchmentGeo.dispose();
      parchmentMat.dispose();
      pTex.dispose();
      inkBottleGeo.dispose();
      inkBottleMat.dispose();
      inkCapGeo.dispose();
      envTex.dispose();
      controls.dispose();
      renderer.renderLists.dispose();
      renderer.dispose();
    };
  }, [lowPowerMode, sceneEpoch]);

  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;
    if (penAssemblyRef.current) {
      scene.remove(penAssemblyRef.current.root);
      penAssemblyRef.current.dispose();
    }
    const isCoarsePointer =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(pointer: coarse)')?.matches;
    const isSoftwareGl = detectSoftwareWebGL() || lowPowerMode;
    const assembly = buildPenAssembly({
      ...pen,
      bodyColor: activeBodyColor,
      nibColor,
      trimColor: nibColor,
      isSoftwareGl,
      skipTransmission: isCoarsePointer || isSoftwareGl,
    });
    const tipMarker = new THREE.Object3D();
    tipMarker.position.set(0, 1.43, 0.052);
    assembly.nibGroup.add(tipMarker);
    penTipMarkerRef.current = tipMarker;

    scene.add(assembly.root);
    penAssemblyRef.current = assembly;
  }, [pen, activeBodyColor, nibColor, lowPowerMode, sceneEpoch]);

  useEffect(() => {
    if (!cameraRef.current || !controlsRef.current || !mountRef.current) return;
    const w = Math.max(1, mountRef.current.clientWidth || 360);
    const h = Math.max(1, mountRef.current.clientHeight || 420);
    const aspect = w / h;
    cameraRef.current.fov = computeResponsivePenFov(aspect);
    cameraRef.current.updateProjectionMatrix();
    cameraRef.current.position.set(...computeCameraHome(aspect, write3DMode));
    controlsRef.current.minDistance = write3DMode ? 1.15 : 1.4;
    controlsRef.current.maxPolarAngle = write3DMode ? Math.PI * 0.46 : Math.PI * 0.92;
    controlsRef.current.target.set(0, write3DMode ? -1.64 : 0.05, 0);
    controlsRef.current.update();
  }, [write3DMode]);

  const resetCamera = () => {
    if (cameraRef.current && controlsRef.current && mountRef.current) {
      const w = Math.max(1, mountRef.current.clientWidth || 360);
      const h = Math.max(1, mountRef.current.clientHeight || 420);
      const aspect = w / h;
      cameraRef.current.fov = computeResponsivePenFov(aspect);
      cameraRef.current.updateProjectionMatrix();
      cameraRef.current.position.set(...computeCameraHome(aspect, write3DMode));
      controlsRef.current.target.set(0, write3DMode ? -1.64 : 0.05, 0);
      controlsRef.current.update();
    }
  };

  const undoParchmentStroke = () => {
    const canvas = parchmentCanvasRef.current;
    const tex = parchmentTextureRef.current;
    if (!canvas || !tex || parchmentUndoRef.current.length === 0) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const prev = parchmentUndoRef.current.pop()!;
    ctx.putImageData(prev, 0, 0);
    tex.needsUpdate = true;
    setCanUndo3D(parchmentUndoRef.current.length > 0);
  };

  const clearParchment = () => {
    const canvas = parchmentCanvasRef.current;
    const tex = parchmentTextureRef.current;
    if (!canvas || !tex) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const snap = ctx.getImageData(0, 0, canvas.width, canvas.height);
    parchmentUndoRef.current = [...parchmentUndoRef.current.slice(-11), snap];
    setCanUndo3D(true);
    paintBaseParchment(ctx, canvas.width, canvas.height);
    tex.needsUpdate = true;
  };

  const saveParchmentPng = () => {
    const canvas = parchmentCanvasRef.current;
    if (!canvas) return;
    const dataUrl = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `velumiratio-3d-desk-${Date.now()}.png`;
    a.click();

    if (onSaveToGallery) {
      onSaveToGallery({
        id: `draw3d-${Date.now()}`,
        title: `3D Table Note (${pen.name})`,
        penName: pen.name,
        nibColor,
        dataUrl,
        createdAt: new Date().toLocaleString(),
      });
    }
    setSaveNotice('Saved 3D parchment drawing to device & My Gallery!');
    setTimeout(() => setSaveNotice(null), 3200);
  };

  return (
    <section className="relative w-full h-[calc(100dvh-146px)] sm:h-[calc(100dvh-156px)] min-h-[440px] bg-[#090807] overflow-hidden border-t border-b border-[#D4AF37]/20">
      {/* Top Minimal Spec Header */}
      <div className="absolute top-2.5 sm:top-4 left-2.5 sm:left-4 right-2.5 sm:right-4 z-10 flex items-start justify-between gap-2 pointer-events-none">
        <div className="pointer-events-auto bg-[#0D0B09]/88 border border-[#D4AF37]/30 rounded-xl px-3 py-1.5 sm:px-4 sm:py-2.5 max-w-[66%] sm:max-w-md">
          <div className="flex items-center gap-1.5 text-[10px] sm:text-xs text-[#D4AF37]">
            <span className="truncate">
              {write3DMode ? '3D Desk Writing Active' : pen.isDefault ? 'Flagship Edition' : 'Artisan Pen'}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-tabular shrink-0">${pen.priceTTD.toLocaleString()} TTD</span>
          </div>
          <h2 className="font-serif-display text-base sm:text-2xl text-[#F5EFE4] font-semibold leading-tight mt-0.5 truncate">
            {pen.name}
          </h2>
          <p className="hidden sm:block text-xs text-[#A99E8D] mt-1">
            {write3DMode
              ? 'Drag directly across the 3D parchment sheet to write with the live 3D fountain pen.'
              : pen.subtitle}
          </p>
        </div>

        <div className="pointer-events-auto flex items-center gap-1.5">
          <button
            onClick={() => {
              setWrite3DMode((w) => !w);
              setOrbitInWriteMode(false);
            }}
            className={`min-h-[36px] sm:min-h-[42px] px-2.5 sm:px-3.5 py-1.5 rounded-xl text-[11px] sm:text-xs font-semibold flex items-center gap-1.5 border transition whitespace-nowrap ${
              write3DMode
                ? 'bg-[#D4AF37] text-[#0A0A0A] border-[#D4AF37]'
                : 'bg-[#1D1711]/95 text-[#F4DFA0] border-[#D4AF37]/50 hover:border-[#D4AF37]'
            }`}
          >
            {write3DMode ? <Eye className="w-3.5 h-3.5" /> : <Feather className="w-3.5 h-3.5" />}
            <span>{write3DMode ? 'Inspect Pen' : 'Write in 3D'}</span>
          </button>

          <button
            onClick={resetCamera}
            className="min-h-[36px] sm:min-h-[42px] px-2.5 sm:px-3 py-1.5 rounded-xl bg-[#15120F]/90 border border-[#D4AF37]/30 text-[11px] sm:text-xs text-[#EAE2D3] hover:border-[#D4AF37] flex items-center gap-1 transition"
            title="Reset 3D View"
          >
            <RotateCcw className="w-3.5 h-3.5 text-[#D4AF37]" />
            <span className="hidden sm:inline">Reset</span>
          </button>
        </div>
      </div>

      {saveNotice && (
        <div className="absolute top-16 left-1/2 -translate-x-1/2 z-20 bg-[#19140E]/95 border border-[#D4AF37] rounded-xl px-3.5 py-1.5 text-xs text-[#F4DFA0] shadow-xl">
          {saveNotice}
        </div>
      )}

      {/* Exploded Anatomy Callout Strip */}
      {exploded && !write3DMode && (
        <div className="absolute top-28 left-4 z-10 pointer-events-none hidden md:flex flex-col gap-1.5 text-[11px] font-mono-tabular text-[#EBD078] bg-[#0D0B09]/80 border border-[#D4AF37]/25 rounded-lg px-3 py-2.5">
          <span>01. Cap &amp; Finial Clip</span>
          <span>02. Engraved {nibColor === 'gold' ? '18k Gold' : 'Rhodium Silver'} Nib</span>
          <span>03. Finned Ebonite Feed</span>
          <span>04. Contoured Grip Section</span>
          <span>05. Piston Ink Converter</span>
          <span>06. Hand-Turned Lacquer Barrel</span>
        </div>
      )}

      {contextLost && !webglError && (
        <div className="absolute inset-0 z-30 bg-[#0A0908]/90 flex flex-col items-center justify-center p-6 text-center gap-3">
          <p className="font-serif-display text-2xl text-[#EBD078]">
            Restoring 3D Pen Studio...
          </p>
          <button
            type="button"
            onClick={() => {
              setContextLost(false);
              setSceneEpoch((n) => n + 1);
            }}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-[#D4AF37] text-[#0A0A0A] font-semibold text-xs flex items-center gap-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Restore 3D View</span>
          </button>
        </div>
      )}

      {/* WebGL Canvas Mount */}
      {webglError ? (
        <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center">
          <img
            src="/icon.png"
            alt={pen.name}
            className="w-28 h-28 sm:w-36 sm:h-36 rounded-2xl border border-[#D4AF37]/40 object-cover mb-4"
          />
          <p className="text-xs sm:text-sm text-[#EAE2D3] max-w-md">
            3D acceleration is unavailable on this browser context ({webglError}). You can still test this pen in the 2D Drawing Studio.
          </p>
        </div>
      ) : (
        <div
          ref={mountRef}
          className={`w-full h-full ${
            write3DMode && !orbitInWriteMode ? 'cursor-crosshair' : 'cursor-grab active:cursor-grabbing'
          }`}
        />
      )}

      {/* Collapsible Compact Control Dock */}
      <div className="absolute bottom-2.5 sm:bottom-4 left-1/2 -translate-x-1/2 z-20 w-[min(920px,96vw)] flex flex-col items-center">
        <button
          onClick={() => setDockCollapsed((c) => !c)}
          className="mb-1 px-2.5 py-1 rounded-t-lg bg-[#14110E] border border-b-0 border-[#D4AF37]/30 text-[10px] sm:text-[11px] text-[#D4AF37] flex items-center gap-1 hover:bg-[#1E1914] transition"
        >
          {dockCollapsed ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
          <span>{dockCollapsed ? 'Controls' : 'Hide Controls'}</span>
        </button>

        {!dockCollapsed && (
          <div className="w-full bg-[#12100E]/95 border border-[#D4AF37]/35 rounded-2xl p-2 sm:p-3 shadow-2xl flex flex-col gap-2">
            {write3DMode ? (
              /* 3D Table Writing Controls */
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 overflow-x-auto">
                  <button
                    onClick={() => setOrbitInWriteMode((v) => !v)}
                    className={`min-h-[36px] px-3 py-1.5 rounded-xl text-[11px] sm:text-xs font-medium border whitespace-nowrap ${
                      orbitInWriteMode
                        ? 'bg-[#D4AF37] text-[#0A0A0A] border-[#D4AF37]'
                        : 'bg-[#1C1814] text-[#EAE2D3] border-[#D4AF37]/30'
                    }`}
                  >
                    {orbitInWriteMode ? 'Switch to Write' : 'Orbit Desk Angle'}
                  </button>

                  {TABLE_INK_SWATCHES.map((sw) => (
                    <button
                      key={sw.hex}
                      onClick={() => setTableInkHex(sw.hex)}
                      title={sw.label}
                      className={`w-7 h-7 rounded-full border-2 shrink-0 ${
                        tableInkHex === sw.hex ? 'border-[#D4AF37] scale-110' : 'border-white/25'
                      }`}
                      style={{ backgroundColor: sw.hex }}
                    />
                  ))}

                  <div className="flex items-center bg-[#1A1612] border border-[#D4AF37]/25 rounded-lg p-0.5 ml-1 shrink-0">
                    {NIB_WIDTHS.map((nw) => (
                      <button
                        key={nw.label}
                        type="button"
                        onClick={() => setNibScale(nw.scale)}
                        className={`px-2 py-1 rounded text-[10px] font-mono-tabular transition ${
                          nibScale === nw.scale
                            ? 'bg-[#D4AF37] text-[#0A0A0A] font-semibold'
                            : 'text-[#BDB2A1] hover:text-white'
                        }`}
                      >
                        {nw.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={undoParchmentStroke}
                    disabled={!canUndo3D}
                    className="min-h-[36px] px-2.5 py-1.5 rounded-xl bg-[#1C1814] border border-white/15 text-[11px] sm:text-xs text-[#EAE2D3] disabled:opacity-40 flex items-center gap-1"
                  >
                    <Undo2 className="w-3.5 h-3.5 text-[#D4AF37]" />
                    <span>Undo</span>
                  </button>
                  <button
                    type="button"
                    onClick={clearParchment}
                    className="min-h-[36px] px-2.5 py-1.5 rounded-xl bg-[#2B1014] border border-[#6B1D24] text-[11px] sm:text-xs text-[#F4D0D4] flex items-center gap-1"
                  >
                    <Eraser className="w-3.5 h-3.5" />
                    <span>Clear</span>
                  </button>
                  <button
                    type="button"
                    onClick={saveParchmentPng}
                    className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[#D4AF37] text-[#0A0A0A] font-semibold text-[11px] sm:text-xs flex items-center gap-1"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Save</span>
                  </button>
                </div>
              </div>
            ) : (
              /* Standard 3D Inspect Controls */
              <>
                <div className="flex flex-nowrap sm:flex-wrap items-center sm:justify-between gap-1.5 sm:gap-2 overflow-x-auto pb-0.5 sm:pb-0">
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      onClick={() => setExploded((v) => !v)}
                      className={`min-h-[36px] sm:min-h-[42px] px-2.5 sm:px-3.5 py-1.5 rounded-xl text-[11px] sm:text-xs font-medium flex items-center gap-1 border transition whitespace-nowrap ${
                        exploded
                          ? 'bg-[#D4AF37] text-[#0A0A0A] border-[#D4AF37]'
                          : 'bg-[#1C1814] text-[#EAE2D3] border-[#D4AF37]/30 hover:border-[#D4AF37]'
                      }`}
                    >
                      <Layers className="w-3.5 h-3.5" />
                      <span>{exploded ? 'Reassemble' : 'Disassemble'}</span>
                    </button>

                    <button
                      onClick={() => {
                        setExploded(false);
                        setCapOn((v) => !v);
                      }}
                      className={`min-h-[36px] sm:min-h-[42px] px-2.5 sm:px-3.5 py-1.5 rounded-xl text-[11px] sm:text-xs font-medium flex items-center gap-1 border transition whitespace-nowrap ${
                        capOn
                          ? 'bg-[#D4AF37]/20 text-[#F3D778] border-[#D4AF37]'
                          : 'bg-[#1C1814] text-[#EAE2D3] border-[#D4AF37]/30 hover:border-[#D4AF37]'
                      }`}
                    >
                      {capOn ? <Lock className="w-3.5 h-3.5" /> : <LockOpen className="w-3.5 h-3.5" />}
                      <span>{capOn ? 'Cap Off' : 'Cap On'}</span>
                    </button>

                    <div className="flex items-center bg-[#1A1612] border border-[#D4AF37]/25 rounded-xl p-0.5">
                      <button
                        onClick={() => setNibColor('gold')}
                        className={`min-h-[32px] sm:min-h-[34px] px-2.5 py-1 rounded-lg text-[11px] sm:text-xs font-medium transition whitespace-nowrap ${
                          nibColor === 'gold'
                            ? 'bg-[#D4AF37] text-[#0A0A0A]'
                            : 'text-[#BDB2A1] hover:text-white'
                        }`}
                      >
                        Gold
                      </button>
                      <button
                        onClick={() => setNibColor('silver')}
                        className={`min-h-[32px] sm:min-h-[34px] px-2.5 py-1 rounded-lg text-[11px] sm:text-xs font-medium transition whitespace-nowrap ${
                          nibColor === 'silver'
                            ? 'bg-[#D8DEE6] text-[#0A0A0A]'
                            : 'text-[#BDB2A1] hover:text-white'
                        }`}
                      >
                        Silver
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      onClick={() => onTryToDraw(pen, activeBodyColor, nibColor)}
                      className="min-h-[36px] sm:min-h-[42px] px-3 sm:px-4 py-1.5 rounded-xl bg-[#D4AF37] text-[#0A0A0A] font-semibold text-[11px] sm:text-xs flex items-center gap-1.5 hover:bg-[#E4C252] transition whitespace-nowrap"
                    >
                      <PenTool className="w-3.5 h-3.5" />
                      <span>2D Studio</span>
                    </button>
                    <button
                      onClick={() =>
                        onAddToCart({
                          ...pen,
                          bodyColor: activeBodyColor,
                          nibColor,
                        })
                      }
                      className="min-h-[36px] sm:min-h-[42px] px-3 sm:px-4 py-1.5 rounded-xl bg-[#241A12] border border-[#D4AF37]/50 text-[#F2DF9F] font-medium text-[11px] sm:text-xs flex items-center gap-1.5 hover:bg-[#322318] transition whitespace-nowrap"
                    >
                      <ShoppingBag className="w-3.5 h-3.5" />
                      <span>Add Bag</span>
                    </button>
                  </div>
                </div>

                {/* Finish Color Swatches */}
                <div className="flex items-center gap-1.5 pt-1.5 border-t border-[#D4AF37]/15 overflow-x-auto">
                  <span className="text-[10px] sm:text-[11px] text-[#A99E8D] flex items-center gap-1 mr-0.5 shrink-0">
                    <Palette className="w-3 h-3 text-[#D4AF37]" />
                    Finish:
                  </span>
                  {FINISH_SWATCHES.map((sw) => {
                    const isSelected = bodyOverride === sw.hex;
                    return (
                      <button
                        key={sw.label}
                        onClick={() => setBodyOverride(sw.hex)}
                        className={`min-h-[30px] px-2 py-0.5 rounded-lg text-[10px] sm:text-[11px] border flex items-center gap-1.5 transition whitespace-nowrap shrink-0 ${
                          isSelected
                            ? 'border-[#D4AF37] bg-[#D4AF37]/15 text-[#F6E4A4]'
                            : 'border-white/10 bg-[#1A1714] text-[#C8BEB0] hover:border-[#D4AF37]/40'
                        }`}
                      >
                        <span
                          className="w-2.5 h-2.5 rounded-full border border-white/25 inline-block"
                          style={{ backgroundColor: sw.hex || pen.bodyColor }}
                        />
                        <span>{sw.label}</span>
                      </button>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </section>
  );
};
