import React, { Suspense, lazy, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  BookOpen,
  CarFront,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock,
  Compass,
  Disc3,
  DoorOpen,
  Eye,
  Film,
  Image as ImageIcon,
  Lightbulb,
  Maximize2,
  Minimize2,
  Moon,
  Music,
  Music2,
  PackageOpen,
  PartyPopper,
  PenTool,
  Play,
  RefreshCw,
  Rotate3d,
  ShoppingBag,
  Sparkles,
  Sun,
  Sunrise,
  Trees,
  X,
} from 'lucide-react';
import {
  drawCoverCrop,
  formatVideoDuration,
  getEffectivePortraitItem,
  loadVaultSnapshot,
  setSelectedPortraitId,
  subscribeVaultChanges,
  type DrawerMediaItem,
} from '../utils/drawerMediaVault';
import {
  createWaveLordBumpCanvas,
  createWaveLordCoverCanvas,
  WAVE_LORD_POETRY_BOOK_ID,
} from '../data/waveLordPoetry';
import type { LibraryBook, PenModel } from '../types';
import {
  applyStudioEnvironment,
  buildPenAssembly,
  createPersianRugTexture,
  createWoodGrainTexture,
  detectSoftwareWebGL,
} from '../three/buildPenMesh';
import { buildInteractiveBookMesh, type Book3DAssembly } from '../three/buildBookMesh';
import { buildGrandPianoMesh } from '../three/buildPianoMesh';
import { buildViolinStatueMesh } from '../three/buildStatueMesh';
import { buildMcLarenMesh, MCLAREN_PAINT_OPTIONS } from '../three/buildMcLarenMesh';
import { buildMiataMesh, MIATA_PAINT_OPTIONS } from '../three/buildMiataMesh';
import { buildToothlessMesh } from '../three/buildToothlessMesh';
import { universalCarAudioEngine, type CarId } from '../utils/carUniversalAudio';
import {
  buildGardenOutsideMesh,
  buildGuestbookStand,
  buildWritersTableScene,
  createFeatherQuillTexture,
} from '../three/buildSanctumProps';
import { buildCigarLounge, type CigarLoungeAssembly } from '../three/buildCigarLounge';
import { buildBellsCabinet, type BellsCabinetAssembly } from '../three/buildBellsCabinet';
import { loadLocalConfig } from '../bells/bellsFirebaseService';
import { LoungeInfoModal } from './LoungeInfoModal';
import {
  CIGAR_CUTTER_INFO,
  type BottleInfo,
  type CigarInfo,
  type LoungeModalPayload,
} from '../data/loungeCatalog';
import { addDebugLog, setThreePerfStatus, setThreeStatus } from '../utils/errorLogger';
import type { CastleTheme } from '../utils/themeManager';
import { buildGiftTreeMesh, type GiftTreeAssembly } from '../three/buildGiftTreeMesh';
import type { GiftTreeConfig, GiftWrapping, SeasonalEventConfig } from '../seasonal/seasonalTypes';
import { ArtworkLightbox } from './ArtworkLightbox';
import {
  VIRESH_ARTWORKS,
  advanceBirthdayArtworkCycle,
  type VireshArtwork,
} from '../data/vireshArtworks';

const BellsOfVelumiratioModal = lazy(() =>
  import('./BellsOfVelumiratioModal').then((m) => ({ default: m.BellsOfVelumiratioModal }))
);

type DenTarget =
  | 'overview'
  | 'table'
  | 'bookshelf'
  | 'desk'
  | 'gramophone'
  | 'piano'
  | 'statue'
  | 'window'
  | 'guestbook'
  | 'bells'
  | 'lounge';
type TimePreset = 'auto' | 'day' | 'evening' | 'night';
type ResolvedAtmosphere = 'day' | 'evening' | 'night';

interface VirtualDen3DProps {
  isActive?: boolean;
  pens: PenModel[];
  books: LibraryBook[];
  lowPowerMode: boolean;
  theme?: CastleTheme;
  isMusicPlaying: boolean;
  isPianoPlaying?: boolean;
  isStatuePlaying?: boolean;
  isModalOpen?: boolean;
  isSecretDrawerOpen?: boolean;
  onSelectPenForInspector: (pen: PenModel) => void;
  onAddToCart: (pen: PenModel) => void;
  onOpenBookshelf: (bookId?: string) => void;
  onOpenDrawingDesk: () => void;
  onOpenGramophone: () => void;
  onOpenPiano?: () => void;
  onOpenStatue?: () => void;
  onOpenToothless?: () => void;
  onOpenCar?: (carId: CarId) => void;
  onOpenSecretDrawer?: () => void;
  onOpenGuestbook?: () => void;
  onOpenExploreCastle?: () => void;
  exploreCastleCoins?: number;
  visibleSeasonalTrees?: Array<{
    event: SeasonalEventConfig;
    tree: GiftTreeConfig;
    wrappings: GiftWrapping[];
    unlocked: boolean;
  }>;
  onOpenGiftTree?: (eventId: string) => void;
  isAdmin?: boolean;
  onUnlockAdmin?: () => void;
  onLockAdmin?: () => void;
  denPosterSrc: string;
}

const CAMERA_PRESETS: Record<
  DenTarget,
  { pos: [number, number, number]; look: [number, number, number] }
> = {
  overview: { pos: [0, 2.38, 4.52], look: [0, 1.32, -1.2] },
  table: { pos: [0, 2.04, 2.12], look: [0, 0.94, 0.1] },
  bookshelf: { pos: [0, 2.02, -2.35], look: [0, 2.02, -4.65] },
  desk: { pos: [1.65, 1.82, 1.85], look: [3.55, 0.88, 0.55] },
  gramophone: { pos: [-1.55, 1.88, -1.35], look: [-3.55, 1.18, -3.35] },
  piano: { pos: [-1.45, 1.78, 3.60], look: [-3.85, 0.96, 3.60] },
  statue: { pos: [2.05, 1.85, -2.55], look: [3.18, 1.48, -4.38] },
  window: { pos: [-3.85, 2.42, -0.3], look: [-13.5, -1.0, -0.3] },
  guestbook: { pos: [-1.55, 1.80, 2.05], look: [-3.65, 1.05, 2.05] },
  bells: { pos: [2.65, 1.72, 2.66], look: [5.00, 1.48, 2.66] },
  lounge: { pos: [1.72, 1.24, -0.78], look: [2.46, 0.56, -1.84] },
};

const OBSTACLES_XZ = [
  // Center mahogany shop table (untouched)
  { minX: -1.98, maxX: 1.98, minZ: -1.02, maxZ: 1.2, maxY: 1.75 },
  // Drawing desk + stool (right, untouched)
  { minX: 2.52, maxX: 4.72, minZ: -0.68, maxZ: 1.78, maxY: 1.65 },
  // Leather couch (back-right, untouched)
  { minX: 3.0, maxX: 4.72, minZ: -3.48, maxZ: -0.75, maxY: 1.55 },
  // Gramophone corner table (back-left, untouched)
  { minX: -4.62, maxX: -2.75, minZ: -4.42, maxZ: -2.6, maxY: 1.85 },
  // Grand Piano (left wall quiet zone facing +X, away from Bar + Bells)
  { minX: -4.92, maxX: -2.28, minZ: 2.86, maxZ: 4.34, maxY: 1.75 },
  // Roman Violin Statue + Pedestal (next to Bookshelf, untouched)
  { minX: 2.55, maxX: 3.82, minZ: -4.98, maxZ: -3.78, maxY: 2.65 },
  // Guestbook Pedestal (left quiet zone beside Piano, clear of middle walkway)
  { minX: -4.08, maxX: -3.22, minZ: 1.62, maxZ: 2.48, maxY: 1.55 },
  // Cigar Lounge Coffee Table + Humidor (untouched)
  { minX: 2.08, maxX: 2.84, minZ: -2.9, maxZ: -1.34, maxY: 0.95 },
  // Castle Rum Section / Mini Bar + stools (Drawing Table right wall, aligned beside Bells, facing -X)
  { minX: 4.18, maxX: 5.36, minZ: 3.29, maxZ: 4.91, maxY: 1.95 },
  // Bells of Velumiratio upright cabinet (Drawing Table right wall, aligned beside Bar, facing -X)
  { minX: 4.58, maxX: 5.38, minZ: 2.18, maxZ: 3.14, maxY: 2.45 },
];

interface AtmospherePalette {
  bg: number;
  fog: number;
  fogDensity: number;
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  keyColor: number;
  keyIntensity: number;
  windowColor: number;
  windowIntensity: number;
  sconceColor: number;
  sconceIntensity: number;
  beamColor: number;
  beamOpacity: number;
}

const ATMOSPHERE_PALETTES: Record<ResolvedAtmosphere, AtmospherePalette> = {
  day: {
    bg: 0x16110d,
    fog: 0x18120d,
    fogDensity: 0.021,
    hemiSky: 0xf4e4cb,
    hemiGround: 0x3b2416,
    hemiIntensity: 1.06,
    keyColor: 0xfff0d6,
    keyIntensity: 1.95,
    windowColor: 0xfff0d4,
    windowIntensity: 3.4,
    sconceColor: 0xffb85c,
    sconceIntensity: 1.35,
    beamColor: 0xffecc8,
    beamOpacity: 0.13,
  },
  evening: {
    bg: 0x120b09,
    fog: 0x150c0a,
    fogDensity: 0.028,
    hemiSky: 0xd48a62,
    hemiGround: 0x2d1810,
    hemiIntensity: 0.86,
    keyColor: 0xffc378,
    keyIntensity: 1.85,
    windowColor: 0xff8d4d,
    windowIntensity: 2.85,
    sconceColor: 0xffaa44,
    sconceIntensity: 2.25,
    beamColor: 0xffab66,
    beamOpacity: 0.14,
  },
  night: {
    bg: 0x0a0706,
    fog: 0x0d0807,
    fogDensity: 0.032,
    hemiSky: 0x8f664a,
    hemiGround: 0x26150e,
    hemiIntensity: 0.72,
    keyColor: 0xffc878,
    keyIntensity: 1.85,
    windowColor: 0xd9a875,
    windowIntensity: 2.15,
    sconceColor: 0xffb24f,
    sconceIntensity: 2.65,
    beamColor: 0xebb978,
    beamOpacity: 0.11,
  },
};

const DARK_GOTHIC_PALETTE: AtmospherePalette = {
  bg: 0x050508,
  fog: 0x08070f,
  fogDensity: 0.030,
  hemiSky: 0x453a66,
  hemiGround: 0x160f0e,
  hemiIntensity: 0.64,
  keyColor: 0xffd27a,
  keyIntensity: 1.72,
  windowColor: 0x46b8cc,
  windowIntensity: 2.65,
  sconceColor: 0xffc158,
  sconceIntensity: 2.95,
  beamColor: 0x72d8e4,
  beamOpacity: 0.13,
};

function resolveTimeAtmosphere(preset: TimePreset, date = new Date()): ResolvedAtmosphere {
  if (preset !== 'auto') return preset;
  const hour = date.getHours();
  if (hour >= 6 && hour < 17) return 'day';
  if (hour >= 17 && hour < 20) return 'evening';
  return 'night';
}

function createRadialShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 62);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.36)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createStonePlasterTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#1b1411';
  ctx.fillRect(0, 0, 256, 256);

  // Subtle gothic plaster stone variation & aged patina
  for (let i = 0; i < 420; i++) {
    const x = (i * 73) % 256;
    const y = (i * 137) % 256;
    const w = 10 + (i % 18);
    const h = 8 + (i % 14);
    ctx.fillStyle = i % 2 === 0 ? 'rgba(42, 31, 24, 0.22)' : 'rgba(8, 6, 5, 0.26)';
    ctx.fillRect(x, y, w, h);
  }
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.22)';
  ctx.lineWidth = 1;
  for (let row = 0; row < 256; row += 64) {
    ctx.beginPath();
    ctx.moveTo(0, row);
    ctx.lineTo(256, row);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  return tex;
}

function drawSkyWindowCanvas(canvas: HTMLCanvasElement, mood: ResolvedAtmosphere) {
  const w = canvas.width;
  const h = canvas.height;
  const ctx = canvas.getContext('2d')!;
  const skyGrad = ctx.createLinearGradient(0, 0, 0, h);

  if (mood === 'day') {
    skyGrad.addColorStop(0, '#5a8ec9');
    skyGrad.addColorStop(0.48, '#9ec4ea');
    skyGrad.addColorStop(0.84, '#f3dec2');
    skyGrad.addColorStop(1, '#d9ba93');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, w, h);

    // Warm sun & soft daylight clouds
    const sunGrad = ctx.createRadialGradient(w * 0.65, h * 0.28, 6, w * 0.65, h * 0.28, 72);
    sunGrad.addColorStop(0, 'rgba(255, 252, 232, 0.96)');
    sunGrad.addColorStop(0.4, 'rgba(255, 232, 180, 0.45)');
    sunGrad.addColorStop(1, 'rgba(255, 232, 180, 0)');
    ctx.fillStyle = sunGrad;
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = 'rgba(255, 250, 240, 0.42)';
    [
      [48, 120, 44, 14],
      [148, 150, 56, 16],
      [96, 200, 52, 13],
    ].forEach(([cx, cy, rx, ry]) => {
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
    });
  } else if (mood === 'evening') {
    skyGrad.addColorStop(0, '#221738');
    skyGrad.addColorStop(0.38, '#5f2947');
    skyGrad.addColorStop(0.72, '#c85a38');
    skyGrad.addColorStop(1, '#f4b05c');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, w, h);

    const sunGrad = ctx.createRadialGradient(w * 0.5, h * 0.72, 6, w * 0.5, h * 0.72, 74);
    sunGrad.addColorStop(0, 'rgba(255, 224, 148, 0.95)');
    sunGrad.addColorStop(0.5, 'rgba(244, 120, 64, 0.48)');
    sunGrad.addColorStop(1, 'rgba(244, 120, 64, 0)');
    ctx.fillStyle = sunGrad;
    ctx.fillRect(0, 0, w, h);
  } else {
    skyGrad.addColorStop(0, '#070b18');
    skyGrad.addColorStop(0.55, '#101b36');
    skyGrad.addColorStop(1, '#1d2d4e');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, w, h);

    // Moon halo & stars
    const moonGrad = ctx.createRadialGradient(w * 0.62, h * 0.25, 4, w * 0.62, h * 0.25, 62);
    moonGrad.addColorStop(0, 'rgba(240, 246, 255, 0.96)');
    moonGrad.addColorStop(0.32, 'rgba(170, 202, 248, 0.38)');
    moonGrad.addColorStop(1, 'rgba(120, 160, 220, 0)');
    ctx.fillStyle = moonGrad;
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = '#edf3ff';
    ctx.beginPath();
    ctx.arc(w * 0.62, h * 0.25, 16, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(235, 242, 255, 0.8)';
    [
      [34, 58, 1.4],
      [78, 92, 1.2],
      [182, 64, 1.5],
      [214, 118, 1.1],
      [52, 162, 1.3],
      [130, 44, 1.1],
      [196, 174, 1.4],
      [94, 210, 1.0],
    ].forEach(([sx, sy, r]) => {
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  // Distant gothic castle battlements along bottom horizon
  ctx.fillStyle = mood === 'day' ? 'rgba(28, 24, 30, 0.72)' : 'rgba(10, 8, 12, 0.88)';
  ctx.beginPath();
  ctx.moveTo(0, h);
  ctx.lineTo(0, h - 42);
  ctx.lineTo(28, h - 42);
  ctx.lineTo(28, h - 78);
  ctx.lineTo(42, h - 108);
  ctx.lineTo(56, h - 78);
  ctx.lineTo(56, h - 50);
  ctx.lineTo(106, h - 50);
  ctx.lineTo(106, h - 68);
  ctx.lineTo(126, h - 68);
  ctx.lineTo(126, h - 46);
  ctx.lineTo(188, h - 46);
  ctx.lineTo(188, h - 88);
  ctx.lineTo(206, h - 122);
  ctx.lineTo(224, h - 88);
  ctx.lineTo(224, h - 44);
  ctx.lineTo(w, h - 44);
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fill();
}

function createTapestryCrestTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 320;
  const ctx = canvas.getContext('2d')!;
  const bg = ctx.createLinearGradient(0, 0, 0, 320);
  bg.addColorStop(0, '#3e0e16');
  bg.addColorStop(0.5, '#26080d');
  bg.addColorStop(1, '#140407');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 256, 320);

  ctx.strokeStyle = '#d4af37';
  ctx.lineWidth = 5;
  ctx.strokeRect(12, 12, 232, 296);
  ctx.lineWidth = 1.5;
  ctx.strokeRect(20, 20, 216, 280);

  // Crown & Gothic W Crest
  ctx.strokeStyle = '#ebd078';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(76, 108);
  ctx.lineTo(96, 172);
  ctx.lineTo(128, 124);
  ctx.lineTo(160, 172);
  ctx.lineTo(180, 108);
  ctx.stroke();

  // Castle spires underneath
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(64, 240);
  ctx.lineTo(192, 240);
  ctx.moveTo(86, 240);
  ctx.lineTo(86, 208);
  ctx.lineTo(98, 194);
  ctx.lineTo(110, 208);
  ctx.lineTo(110, 240);
  ctx.moveTo(116, 240);
  ctx.lineTo(116, 198);
  ctx.lineTo(128, 182);
  ctx.lineTo(140, 198);
  ctx.lineTo(140, 240);
  ctx.moveTo(146, 240);
  ctx.lineTo(146, 208);
  ctx.lineTo(158, 194);
  ctx.lineTo(170, 208);
  ctx.lineTo(170, 240);
  ctx.stroke();

  ctx.fillStyle = '#d4af37';
  ctx.font = 'bold 14px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText("VELUMIRATIO'S CASTLE", 128, 274);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createArchWindowShapeGeometry(width: number, rectHeight: number): THREE.ShapeGeometry {
  const halfW = width / 2;
  const shape = new THREE.Shape();
  shape.moveTo(-halfW, 0);
  shape.lineTo(halfW, 0);
  shape.lineTo(halfW, rectHeight);
  shape.absarc(0, rectHeight, halfW, 0, Math.PI, false);
  shape.lineTo(-halfW, 0);
  const geom = new THREE.ShapeGeometry(shape, 20);
  // Normalize UVs across [0..1]
  const pos = geom.attributes.position;
  const uv = geom.attributes.uv;
  const totalH = rectHeight + halfW;
  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i);
    const py = pos.getY(i);
    uv.setXY(i, (px + halfW) / width, py / totalH);
  }
  uv.needsUpdate = true;
  return geom;
}

function computeResponsiveDenFov(aspect: number): number {
  if (!Number.isFinite(aspect) || aspect <= 0) return 54;
  if (aspect >= 1) return 52;
  return Math.min(72, 52 + (1 - aspect) * 34);
}

function clampAndCollideRoom(v: THREE.Vector3) {
  v.x = THREE.MathUtils.clamp(v.x, -4.45, 4.45);
  v.y = THREE.MathUtils.clamp(v.y, 1.08, 4.1);
  v.z = THREE.MathUtils.clamp(v.z, -3.92, 4.45);

  for (const box of OBSTACLES_XZ) {
    if (v.y < box.maxY && v.x > box.minX && v.x < box.maxX && v.z > box.minZ && v.z < box.maxZ) {
      const dxLeft = v.x - box.minX;
      const dxRight = box.maxX - v.x;
      const dzBack = v.z - box.minZ;
      const dzFront = box.maxZ - v.z;
      const m = Math.min(dxLeft, dxRight, dzBack, dzFront);
      if (m === dxLeft) v.x = box.minX;
      else if (m === dxRight) v.x = box.maxX;
      else if (m === dzBack) v.z = box.minZ;
      else v.z = box.maxZ;
    }
  }
}

const _dirTmp = new THREE.Vector3();

function lookToYawPitch(from: THREE.Vector3, to: THREE.Vector3): { yaw: number; pitch: number } {
  _dirTmp.subVectors(to, from);
  if (_dirTmp.lengthSq() < 1e-6) return { yaw: 0, pitch: 0 };
  _dirTmp.normalize();
  const yaw = Math.atan2(-_dirTmp.x, -_dirTmp.z);
  const pitch = Math.asin(THREE.MathUtils.clamp(_dirTmp.y, -0.92, 0.92));
  return { yaw, pitch };
}

export const VirtualDen3D: React.FC<VirtualDen3DProps> = ({
  isActive = true,
  pens,
  books,
  lowPowerMode,
  theme = 'light-original',
  isMusicPlaying,
  isPianoPlaying = false,
  isStatuePlaying = false,
  isModalOpen = false,
  isSecretDrawerOpen = false,
  onSelectPenForInspector,
  onAddToCart,
  onOpenBookshelf,
  onOpenDrawingDesk,
  onOpenGramophone,
  onOpenPiano,
  onOpenStatue,
  onOpenToothless,
  onOpenCar,
  onOpenSecretDrawer,
  onOpenGuestbook,
  onOpenExploreCastle,
  exploreCastleCoins = 0,
  visibleSeasonalTrees = [],
  onOpenGiftTree,
  isAdmin = false,
  onUnlockAdmin,
  onLockAdmin,
  denPosterSrc,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const rootStageRef = useRef<HTMLDivElement>(null);
  const [activeZone, setActiveZone] = useState<DenTarget>('overview');
  const [selectedTablePen, setSelectedTablePen] = useState<PenModel | null>(null);
  const [deskPromptOpen, setDeskPromptOpen] = useState(false);
  const [toothlessCardOpen, setToothlessCardOpen] = useState(false);
  const [toothlessUiSnap, setToothlessUiSnap] = useState(() => universalCarAudioEngine.getSnapshot().cars.toothless);
  const [hoveredBook, setHoveredBook] = useState<LibraryBook | null>(null);
  const [pullingBook, setPullingBook] = useState<LibraryBook | null>(null);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [lookMode, setLookMode] = useState<'free360' | 'orbit'>('free360');
  const [timePreset, setTimePreset] = useState<TimePreset>('auto');
  const [resolvedAtmosphere, setResolvedAtmosphere] = useState<ResolvedAtmosphere>(() =>
    resolveTimeAtmosphere('auto')
  );
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [webglFailed, setWebglFailed] = useState(false);
  const [contextLost, setContextLost] = useState(false);
  const [sceneEpoch, setSceneEpoch] = useState(0);

  const desiredPresetRef = useRef<DenTarget | null>('overview');
  const lookModeRef = useRef<'free360' | 'orbit'>('free360');
  const syncModeRequestedRef = useRef<'free360' | 'orbit' | null>(null);
  const timePresetRef = useRef<TimePreset>('auto');
  timePresetRef.current = timePreset;
  const resolvedMoodRef = useRef<ResolvedAtmosphere>(resolveTimeAtmosphere('auto'));
  resolvedMoodRef.current = resolvedAtmosphere;

  const themeRef = useRef<CastleTheme>(theme);
  themeRef.current = theme;

  const isMusicPlayingRef = useRef(isMusicPlaying);
  isMusicPlayingRef.current = isMusicPlaying;

  const isPianoPlayingRef = useRef(isPianoPlaying);
  isPianoPlayingRef.current = isPianoPlaying;

  const isStatuePlayingRef = useRef(isStatuePlaying);
  isStatuePlayingRef.current = isStatuePlaying;

  const isModalOpenRef = useRef(isModalOpen);
  isModalOpenRef.current = isModalOpen;

  const isActiveRef = useRef(isActive);
  isActiveRef.current = isActive;

  const syncSizeRef = useRef<(() => void) | null>(null);
  useEffect(() => {
    if (isActive) {
      window.setTimeout(() => syncSizeRef.current?.(), 30);
    }
  }, [isActive]);

  const isSecretDrawerOpenRef = useRef(isSecretDrawerOpen);
  isSecretDrawerOpenRef.current = isSecretDrawerOpen;

  const isAdminRef = useRef(isAdmin);
  isAdminRef.current = Boolean(isAdmin);

  const [memorialOpen, setMemorialOpen] = useState(false);
  const [vaultItems, setVaultItems] = useState<DrawerMediaItem[]>([]);
  const [vaultUrls, setVaultUrls] = useState<Record<string, string>>({});
  const [portraitId, setPortraitId] = useState<string>('');
  const [memorialVideoPlaying, setMemorialVideoPlaying] = useState(false);
  const memorialSwipeStartXRef = useRef<number | null>(null);
  const [birthdayArtModal, setBirthdayArtModal] = useState<{
    artwork: VireshArtwork;
    unwrap: boolean;
  } | null>(null);

  useEffect(() => {
    if (!isAdmin) {
      setMemorialOpen(false);
      setMemorialVideoPlaying(false);
      setBirthdayArtModal(null);
      return;
    }
    let cancelled = false;
    const syncVault = async () => {
      try {
        const snap = await loadVaultSnapshot();
        if (cancelled) return;
        setVaultItems(snap.items);
        setVaultUrls(snap.urls);
        setPortraitId(snap.selectedPortraitId);
      } catch {
        // Keep current state
      }
    };
    void syncVault();
    const unsub = subscribeVaultChanges(() => {
      void syncVault();
    });
    return () => {
      cancelled = true;
      unsub();
    };
  }, [isAdmin]);

  useEffect(() => {
    return universalCarAudioEngine.subscribe((s) => {
      setToothlessUiSnap(s.cars.toothless);
    });
  }, []);

  useEffect(() => {
    if (!memorialOpen) {
      setMemorialVideoPlaying(false);
    }
  }, [memorialOpen, portraitId]);

  const hoveredBookIdRef = useRef<string | null>(null);
  const pullingBookIdRef = useRef<string | null>(null);
  const pullTimerRef = useRef<number | null>(null);

  const [loungeModal, setLoungeModal] = useState<LoungeModalPayload | null>(null);
  const cigarLoungeRef = useRef<CigarLoungeAssembly | null>(null);
  const [bellsOpen, setBellsOpen] = useState(false);
  const bellsCabinetRef = useRef<BellsCabinetAssembly | null>(null);
  const seasonalTreeGroupRef = useRef<THREE.Group | null>(null);
  const seasonalTreeClickablesRef = useRef<THREE.Object3D[] | null>(null);
  const seasonalTreeAsmsRef = useRef<GiftTreeAssembly[]>([]);
  const visibleSeasonalTreesRef = useRef(visibleSeasonalTrees);
  visibleSeasonalTreesRef.current = visibleSeasonalTrees;

  const moveInputRef = useRef({ forward: 0, strafe: 0 });

  const callbacksRef = useRef({
    onOpenBookshelf,
    onOpenDrawingDesk,
    onOpenGramophone,
    onOpenPiano,
    onOpenStatue,
    onOpenToothless,
    onOpenCar,
    onOpenSecretDrawer,
    onOpenGuestbook,
    onOpenExploreCastle,
    onOpenGiftTree,
  });
  callbacksRef.current = {
    onOpenBookshelf,
    onOpenDrawingDesk,
    onOpenGramophone,
    onOpenPiano,
    onOpenStatue,
    onOpenToothless,
    onOpenCar,
    onOpenSecretDrawer,
    onOpenGuestbook,
    onOpenExploreCastle,
    onOpenGiftTree,
  };

  const pensRef = useRef(pens);
  pensRef.current = pens;

  const booksRef = useRef(books);
  booksRef.current = books;

  // Keep Auto time-of-day synced with local device clock
  useEffect(() => {
    const syncClock = () => {
      const next = resolveTimeAtmosphere(timePreset);
      setResolvedAtmosphere(next);
    };
    syncClock();
    if (timePreset !== 'auto') return;
    const id = window.setInterval(syncClock, 20_000);
    return () => clearInterval(id);
  }, [timePreset]);

  const cycleTimePreset = () => {
    const order: TimePreset[] = ['auto', 'day', 'evening', 'night'];
    const next = order[(order.indexOf(timePreset) + 1) % order.length];
    setTimePreset(next);
    setResolvedAtmosphere(resolveTimeAtmosphere(next));
  };

  const jumpTo = (zone: DenTarget) => {
    setActiveZone(zone);
    desiredPresetRef.current = zone;
    if (zone !== 'table') setSelectedTablePen(null);
    if (zone !== 'desk') setDeskPromptOpen(false);
    if (zone !== 'lounge') setToothlessCardOpen(false);
  };

  const handleToggleLookMode = () => {
    const next: 'free360' | 'orbit' = lookMode === 'free360' ? 'orbit' : 'free360';
    syncModeRequestedRef.current = next;
    lookModeRef.current = next;
    setLookMode(next);
  };

  const toggleVRFullscreen = async () => {
    try {
      if (!document.fullscreenElement && rootStageRef.current) {
        await rootStageRef.current.requestFullscreen();
        setIsFullscreen(true);
      } else if (document.fullscreenElement) {
        await document.exitFullscreen();
        setIsFullscreen(false);
      }
    } catch {
      setIsFullscreen((v) => !v);
    }
  };

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  useEffect(() => {
    const container = containerRef.current;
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
      });
    } catch (err) {
      setWebglFailed(true);
      setThreeStatus('Failed');
      addDebugLog('error', 'VirtualDen3D', err instanceof Error ? err.message : 'WebGL unavailable');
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

    const initW = Math.max(1, container.clientWidth || 360);
    const initH = Math.max(1, container.clientHeight || 480);
    const aspect = initW / initH;
    renderer.setSize(initW, initH);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);
    renderer.domElement.style.touchAction = 'none';

    const initialMood = resolvedMoodRef.current;
    const initPalette = ATMOSPHERE_PALETTES[initialMood];

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(initPalette.bg);
    const fog = new THREE.FogExp2(initPalette.fog, initPalette.fogDensity);
    scene.fog = fog;

    const envTex = applyStudioEnvironment(renderer, scene);

    const camera = new THREE.PerspectiveCamera(computeResponsiveDenFov(aspect), aspect, 0.1, 60);
    camera.rotation.order = 'YXZ';
    camera.up.set(0, 1, 0);
    camera.position.set(...CAMERA_PRESETS.overview.pos);

    const initLook = lookToYawPitch(
      camera.position,
      new THREE.Vector3(...CAMERA_PRESETS.overview.look)
    );
    let camYaw = initLook.yaw;
    let camPitch = initLook.pitch;
    let targetYaw = camYaw;
    let targetPitch = camPitch;
    const orbitPivot = new THREE.Vector3(...CAMERA_PRESETS.overview.look);
    let orbitRadius = camera.position.distanceTo(orbitPivot);

    const disposables: Array<{ dispose: () => void }> = [];
    const track = <T extends { dispose: () => void }>(d: T): T => {
      disposables.push(d);
      return d;
    };

    // LIGHTING (Budgeted: 1 shadow-casting DirectionalLight + 3 warm/natural PointLights + Hemisphere)
    const hemi = new THREE.HemisphereLight(
      initPalette.hemiSky,
      initPalette.hemiGround,
      initPalette.hemiIntensity
    );
    scene.add(hemi);

    const chandelierLight = new THREE.DirectionalLight(initPalette.keyColor, initPalette.keyIntensity);
    chandelierLight.position.set(1.5, 4.9, 1.8);
    chandelierLight.castShadow = !isSoftwareGl;
    const shadowSize = isCoarsePointer ? 512 : 1024;
    chandelierLight.shadow.mapSize.set(shadowSize, shadowSize);
    chandelierLight.shadow.camera.left = -6;
    chandelierLight.shadow.camera.right = 6;
    chandelierLight.shadow.camera.top = 6;
    chandelierLight.shadow.camera.bottom = -6;
    chandelierLight.shadow.bias = -0.0005;
    scene.add(chandelierLight);

    const bankerLampLight = new THREE.PointLight(0xffb84d, 2.2, 7.5, 1.5);
    bankerLampLight.position.set(-1.1, 1.65, -0.2);
    scene.add(bankerLampLight);

    const shelfSconceLight = new THREE.PointLight(
      initPalette.sconceColor,
      initPalette.sconceIntensity,
      8.5,
      1.4
    );
    shelfSconceLight.position.set(0, 3.65, -3.45);
    scene.add(shelfSconceLight);

    const windowMoonLight = new THREE.PointLight(
      initPalette.windowColor,
      initPalette.windowIntensity,
      10,
      1.35
    );
    windowMoonLight.position.set(-4.1, 2.75, -0.3);
    scene.add(windowMoonLight);

    const deskCandleLight = new THREE.PointLight(
      initPalette.sconceColor,
      initPalette.sconceIntensity * 0.72,
      6.5,
      1.5
    );
    deskCandleLight.position.set(3.55, 1.5, 0.75);
    scene.add(deskCandleLight);

    // SHARED TEXTURES & MATERIALS
    const shadowTex = track(createRadialShadowTexture());
    const makeContactShadow = (w: number, d: number, x: number, y: number, z: number) => {
      const mat = track(
        new THREE.MeshBasicMaterial({
          map: shadowTex,
          transparent: true,
          opacity: 0.78,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -1,
        })
      );
      const plane = new THREE.Mesh(track(new THREE.PlaneGeometry(w, d)), mat);
      plane.rotation.x = -Math.PI / 2;
      plane.position.set(x, y, z);
      scene.add(plane);
      return plane;
    };

    const woodTex = track(createWoodGrainTexture('#26150D', '#0E0704'));
    woodTex.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
    const wallStoneTex = track(createStonePlasterTexture());

    const floorMat = track(
      new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.54, metalness: 0.08 })
    );
    const floor = new THREE.Mesh(track(new THREE.PlaneGeometry(14, 12)), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    const rugTex = track(createPersianRugTexture());
    const rugMat = track(new THREE.MeshStandardMaterial({ map: rugTex, roughness: 0.9 }));
    const rug = new THREE.Mesh(track(new THREE.PlaneGeometry(5.8, 4.4)), rugMat);
    rug.rotation.x = -Math.PI / 2;
    rug.position.set(0, 0.018, 0.15);
    rug.receiveShadow = true;
    scene.add(rug);

    const wallMat = track(
      new THREE.MeshStandardMaterial({
        map: wallStoneTex,
        color: 0x462c24,
        roughness: 0.86,
        metalness: 0.05,
      })
    );
    const darkWoodMat = track(
      new THREE.MeshStandardMaterial({
        map: woodTex,
        color: 0x5c3624,
        roughness: 0.44,
        metalness: 0.1,
      })
    );
    const deepCabinetMat = track(
      new THREE.MeshStandardMaterial({ color: 0x130b07, roughness: 0.72, metalness: 0.06 })
    );
    const goldMat = track(
      new THREE.MeshStandardMaterial({ color: 0xd4af37, roughness: 0.22, metalness: 0.92 })
    );
    const ironMat = track(
      new THREE.MeshStandardMaterial({ color: 0x1a191b, roughness: 0.42, metalness: 0.78 })
    );
    const leatherMat = track(
      new THREE.MeshStandardMaterial({ color: 0x451218, roughness: 0.52, metalness: 0.08 })
    );
    const velvetMat = track(
      new THREE.MeshStandardMaterial({ color: 0x3b0d14, roughness: 0.85, metalness: 0.04 })
    );
    const flameMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xffd27d,
        emissive: 0xff9b28,
        emissiveIntensity: 2.2,
        roughness: 0.2,
      })
    );

    // FULL 4-WALL ENCLOSED GOTHIC DEN + WAINSCOTING + COFFERED CEILING
    const backWall = new THREE.Mesh(track(new THREE.BoxGeometry(14, 5.5, 0.25)), wallMat);
    backWall.position.set(0, 2.75, -5.2);
    backWall.receiveShadow = true;
    scene.add(backWall);

    const frontWall = new THREE.Mesh(track(new THREE.BoxGeometry(14, 5.5, 0.25)), wallMat);
    frontWall.position.set(0, 2.75, 5.2);
    scene.add(frontWall);

    // Split left wall around the arched window opening (z in [-1.18, 0.58], y in [1.16, 4.18])
    // so the real 3D Italian estate garden outside is cleanly visible!
    const leftWallBack = new THREE.Mesh(track(new THREE.BoxGeometry(0.25, 5.5, 4.82)), wallMat);
    leftWallBack.position.set(-5.4, 2.75, -3.59);
    leftWallBack.receiveShadow = true;
    scene.add(leftWallBack);

    const leftWallFront = new THREE.Mesh(track(new THREE.BoxGeometry(0.25, 5.5, 5.42)), wallMat);
    leftWallFront.position.set(-5.4, 2.75, 3.29);
    leftWallFront.receiveShadow = true;
    scene.add(leftWallFront);

    const leftWallBottom = new THREE.Mesh(track(new THREE.BoxGeometry(0.25, 1.16, 1.76)), wallMat);
    leftWallBottom.position.set(-5.4, 0.58, -0.3);
    leftWallBottom.receiveShadow = true;
    scene.add(leftWallBottom);

    const leftWallTop = new THREE.Mesh(track(new THREE.BoxGeometry(0.25, 1.32, 1.76)), wallMat);
    leftWallTop.position.set(-5.4, 4.84, -0.3);
    scene.add(leftWallTop);

    const rightWall = new THREE.Mesh(track(new THREE.BoxGeometry(0.25, 5.5, 12)), wallMat);
    rightWall.position.set(5.4, 2.75, 0);
    rightWall.receiveShadow = true;
    scene.add(rightWall);

    // Grounded Mahogany Wainscoting, Dado Rail & Antique Gold Trim on all 4 walls
    const addWainscotWall = (w: number, d: number, x: number, z: number, trimOffsetX: number, trimOffsetZ: number) => {
      const panel = new THREE.Mesh(track(new THREE.BoxGeometry(w, 1.06, d)), deepCabinetMat);
      panel.position.set(x, 0.53, z);
      scene.add(panel);
      const rail = new THREE.Mesh(track(new THREE.BoxGeometry(w + 0.02, 0.07, d + 0.02)), darkWoodMat);
      rail.position.set(x + trimOffsetX, 1.08, z + trimOffsetZ);
      scene.add(rail);
      const goldDado = new THREE.Mesh(
        track(new THREE.BoxGeometry(w + 0.03, 0.026, d + 0.03)),
        goldMat
      );
      goldDado.position.set(x + trimOffsetX, 1.12, z + trimOffsetZ);
      scene.add(goldDado);
      const goldCrown = new THREE.Mesh(
        track(new THREE.BoxGeometry(w + 0.04, 0.036, d + 0.04)),
        goldMat
      );
      goldCrown.position.set(x + trimOffsetX, 5.05, z + trimOffsetZ);
      scene.add(goldCrown);
      const crownBeam = new THREE.Mesh(
        track(new THREE.BoxGeometry(w + 0.06, 0.14, d + 0.06)),
        darkWoodMat
      );
      crownBeam.position.set(x + trimOffsetX, 5.14, z + trimOffsetZ);
      scene.add(crownBeam);
      const base = new THREE.Mesh(track(new THREE.BoxGeometry(w + 0.02, 0.12, d + 0.02)), darkWoodMat);
      base.position.set(x + trimOffsetX, 0.06, z + trimOffsetZ);
      scene.add(base);
    };
    addWainscotWall(10.8, 0.08, 0, -5.04, 0, 0.01);
    addWainscotWall(10.8, 0.08, 0, 5.04, 0, -0.01);
    addWainscotWall(0.08, 10.4, -5.24, 0, 0.01, 0);
    addWainscotWall(0.08, 10.4, 5.24, 0, -0.01, 0);

    // Entrance Door on Front Wall
    const doorFrame = new THREE.Mesh(track(new THREE.BoxGeometry(2.3, 3.6, 0.16)), darkWoodMat);
    doorFrame.position.set(0, 1.8, 5.02);
    scene.add(doorFrame);
    const doorGoldTrim = new THREE.Mesh(track(new THREE.BoxGeometry(2.38, 3.66, 0.06)), goldMat);
    doorGoldTrim.position.set(0, 1.8, 4.96);
    scene.add(doorGoldTrim);
    const doorPanel = new THREE.Mesh(
      track(new THREE.BoxGeometry(2.05, 3.4, 0.12)),
      track(new THREE.MeshStandardMaterial({ color: 0x24130b, roughness: 0.65 }))
    );
    doorPanel.position.set(0, 1.72, 4.98);
    doorPanel.userData = { action: 'grounds-portal' };
    scene.add(doorPanel);
    [-0.22, 0.22].forEach((rx) => {
      const ring = new THREE.Mesh(track(new THREE.TorusGeometry(0.08, 0.018, 10, 24)), goldMat);
      ring.position.set(rx, 1.48, 4.89);
      ring.userData = { action: 'grounds-portal' };
      scene.add(ring);
    });

    // Brass & teal portal plaque above entrance door inviting guests outside to Explore Castle
    const plaqueCanvas = document.createElement('canvas');
    plaqueCanvas.width = 512;
    plaqueCanvas.height = 128;
    const pCtx = plaqueCanvas.getContext('2d');
    if (pCtx) {
      pCtx.fillStyle = '#0e242a';
      pCtx.fillRect(0, 0, 512, 128);
      pCtx.strokeStyle = '#d4af37';
      pCtx.lineWidth = 8;
      pCtx.strokeRect(6, 6, 500, 116);
      pCtx.strokeStyle = '#2dd4bf';
      pCtx.lineWidth = 2;
      pCtx.strokeRect(16, 16, 480, 96);
      pCtx.fillStyle = '#f4dfa0';
      pCtx.font = 'bold 34px Georgia, serif';
      pCtx.textAlign = 'center';
      pCtx.fillText('EXPLORE CASTLE', 256, 64);
      pCtx.fillStyle = '#5eead4';
      pCtx.font = '20px Georgia, serif';
      pCtx.fillText('Tap Door to Step Outside', 256, 96);
    }
    const plaqueTex = track(new THREE.CanvasTexture(plaqueCanvas));
    plaqueTex.colorSpace = THREE.SRGBColorSpace;
    const groundsPlaque = new THREE.Mesh(
      track(new THREE.PlaneGeometry(1.52, 0.38)),
      track(new THREE.MeshBasicMaterial({ map: plaqueTex }))
    );
    groundsPlaque.position.set(0, 2.58, 4.91);
    groundsPlaque.rotation.y = Math.PI;
    groundsPlaque.userData = { action: 'grounds-portal' };
    scene.add(groundsPlaque);

    // Ceiling & Beams + Grand Connected 10-Arm Velumiratio Castle Chandelier
    const ceiling = new THREE.Mesh(track(new THREE.PlaneGeometry(12, 11.5)), deepCabinetMat);
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.set(0, 5.25, 0);
    scene.add(ceiling);

    [-2.5, 0, 2.5].forEach((bz) => {
      const beam = new THREE.Mesh(track(new THREE.BoxGeometry(10.8, 0.18, 0.26)), darkWoodMat);
      beam.position.set(0, 5.14, bz);
      scene.add(beam);
    });

    const chandGroup = new THREE.Group();
    const crystalMat = track(
      new THREE.MeshPhysicalMaterial({
        color: 0xfff8eb,
        emissive: 0xffcf82,
        emissiveIntensity: 0.28,
        transparent: true,
        opacity: 0.82,
        roughness: 0.06,
        metalness: 0.14,
      })
    );
    const wickMat = track(new THREE.MeshStandardMaterial({ color: 0x1b1410, roughness: 0.9 }));
    const flameCoreMat = track(
      new THREE.MeshBasicMaterial({ color: 0xfff9db })
    );
    const waxMat = track(new THREE.MeshStandardMaterial({ color: 0xf4ead2, roughness: 0.72 }));

    // Ceiling Medallion / Canopy anchored flush to the beam bottom (y = 5.05..5.10)
    const canopyTop = new THREE.Mesh(track(new THREE.CylinderGeometry(0.28, 0.24, 0.05, 24)), goldMat);
    canopyTop.position.set(0, 5.05, 0);
    chandGroup.add(canopyTop);
    const canopyRim = new THREE.Mesh(track(new THREE.TorusGeometry(0.24, 0.022, 10, 28)), goldMat);
    canopyRim.rotation.x = Math.PI / 2;
    canopyRim.position.set(0, 5.02, 0);
    chandGroup.add(canopyRim);
    const canopyDrop = new THREE.Mesh(track(new THREE.CylinderGeometry(0.11, 0.055, 0.09, 16)), goldMat);
    canopyDrop.position.set(0, 4.98, 0);
    chandGroup.add(canopyDrop);

    // Continuous heavy center rod + interlocking brass chain links (y = 4.54..4.98)
    const chandRod = new THREE.Mesh(track(new THREE.CylinderGeometry(0.028, 0.028, 0.48, 12)), goldMat);
    chandRod.position.set(0, 4.76, 0);
    chandGroup.add(chandRod);
    const chainGeo = track(new THREE.TorusGeometry(0.042, 0.011, 8, 16));
    for (let li = 0; li < 6; li++) {
      const link = new THREE.Mesh(chainGeo, goldMat);
      link.scale.set(0.75, 1.25, 1);
      link.position.set(0, 4.93 - li * 0.072, 0);
      link.rotation.y = li % 2 === 0 ? 0 : Math.PI / 2;
      chandGroup.add(link);
    }

    // Ornate Sculpted Central Hub / Baluster Stem (y = 3.58..4.58)
    const hubPts = [
      new THREE.Vector2(0.0, 3.58),
      new THREE.Vector2(0.085, 3.60),
      new THREE.Vector2(0.115, 3.66),
      new THREE.Vector2(0.06, 3.72),
      new THREE.Vector2(0.145, 3.82),
      new THREE.Vector2(0.165, 3.90),
      new THREE.Vector2(0.115, 3.99),
      new THREE.Vector2(0.075, 4.08),
      new THREE.Vector2(0.105, 4.22),
      new THREE.Vector2(0.072, 4.35),
      new THREE.Vector2(0.125, 4.44),
      new THREE.Vector2(0.065, 4.52),
      new THREE.Vector2(0.045, 4.58),
      new THREE.Vector2(0.0, 4.58),
    ];
    const hubMesh = new THREE.Mesh(track(new THREE.LatheGeometry(hubPts, 28)), goldMat);
    chandGroup.add(hubMesh);

    // Bottom Crystal Finial anchored directly under hub base (y = 3.58 -> 3.30)
    const finialCap = new THREE.Mesh(track(new THREE.CylinderGeometry(0.065, 0.032, 0.055, 14)), goldMat);
    finialCap.position.set(0, 3.555, 0);
    chandGroup.add(finialCap);
    const finialStem = new THREE.Mesh(track(new THREE.CylinderGeometry(0.012, 0.012, 0.08, 8)), goldMat);
    finialStem.position.set(0, 3.50, 0);
    chandGroup.add(finialStem);
    const finialCrystal = new THREE.Mesh(track(new THREE.OctahedronGeometry(0.095, 0)), crystalMat);
    finialCrystal.scale.set(0.75, 1.55, 0.75);
    finialCrystal.position.set(0, 3.39, 0);
    chandGroup.add(finialCrystal);

    // Outer Tier Ring (r = 1.06, y = 4.02) + Filigree Sub-Rings + Upper Crown Ring (r = 0.44, y = 4.44)
    const outerRadius = 1.06;
    const outerY = 4.02;
    const crownRadius = 0.44;
    const crownY = 4.44;

    const chandRing = new THREE.Mesh(
      track(new THREE.TorusGeometry(outerRadius, 0.036, 14, 56)),
      goldMat
    );
    chandRing.rotation.x = Math.PI / 2;
    chandRing.position.set(0, outerY, 0);
    chandGroup.add(chandRing);

    const chandInnerRing = new THREE.Mesh(
      track(new THREE.TorusGeometry(outerRadius - 0.065, 0.015, 10, 48)),
      goldMat
    );
    chandInnerRing.rotation.x = Math.PI / 2;
    chandInnerRing.position.set(0, outerY + 0.015, 0);
    chandGroup.add(chandInnerRing);

    const chandLowerRing = new THREE.Mesh(
      track(new THREE.TorusGeometry(outerRadius, 0.016, 10, 48)),
      goldMat
    );
    chandLowerRing.rotation.x = Math.PI / 2;
    chandLowerRing.position.set(0, outerY - 0.06, 0);
    chandGroup.add(chandLowerRing);

    const crownRing = new THREE.Mesh(
      track(new THREE.TorusGeometry(crownRadius, 0.022, 12, 36)),
      goldMat
    );
    crownRing.rotation.x = Math.PI / 2;
    crownRing.position.set(0, crownY, 0);
    chandGroup.add(crownRing);

    // Shared geometries for the 10 arms, candles, bobeches, and crystals
    const flameMeshes: THREE.Mesh[] = [];
    const cupGeo = track(new THREE.CylinderGeometry(0.065, 0.034, 0.032, 14));
    const saucerGeo = track(new THREE.TorusGeometry(0.066, 0.008, 8, 16));
    const collarGeo = track(new THREE.CylinderGeometry(0.036, 0.036, 0.05, 12));
    const candleGeo = track(new THREE.CylinderGeometry(0.024, 0.026, 0.19, 12));
    const wickGeo = track(new THREE.CylinderGeometry(0.003, 0.003, 0.024, 6));
    const flameGeo = track(new THREE.ConeGeometry(0.022, 0.072, 10));
    const flameCoreGeo = track(new THREE.ConeGeometry(0.011, 0.044, 8));
    const dropWireGeo = track(new THREE.CylinderGeometry(0.005, 0.005, 0.075, 6));
    const prismGeo = track(new THREE.OctahedronGeometry(0.036, 0));
    const beadGeo = track(new THREE.OctahedronGeometry(0.019, 0));
    const spokeCount = 10;

    for (let i = 0; i < spokeCount; i++) {
      const ang = (i / spokeCount) * Math.PI * 2;
      const cosA = Math.cos(ang);
      const sinA = Math.sin(ang);
      const nextAng = ((i + 1) / spokeCount) * Math.PI * 2;
      const midAng = ang + Math.PI / spokeCount;

      // Primary curved S-scroll spoke connecting central hub directly to outer ring + candle bobeche
      const armCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(cosA * 0.125, 3.88, sinA * 0.125),
        new THREE.Vector3(cosA * 0.36, 3.74, sinA * 0.36),
        new THREE.Vector3(cosA * 0.68, 3.78, sinA * 0.68),
        new THREE.Vector3(cosA * 0.94, 3.92, sinA * 0.94),
        new THREE.Vector3(cosA * outerRadius, outerY, sinA * outerRadius),
        new THREE.Vector3(cosA * (outerRadius + 0.06), outerY + 0.04, sinA * (outerRadius + 0.06)),
      ]);
      const armMesh = new THREE.Mesh(
        track(new THREE.TubeGeometry(armCurve, 22, 0.018, 8, false)),
        goldMat
      );
      chandGroup.add(armMesh);

      // Upper curved scroll support connecting central hub collar -> crown ring -> outer ring
      const upperCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(cosA * 0.095, crownY, sinA * 0.095),
        new THREE.Vector3(cosA * crownRadius, crownY, sinA * crownRadius),
        new THREE.Vector3(cosA * 0.72, 4.30, sinA * 0.72),
        new THREE.Vector3(cosA * (outerRadius - 0.03), outerY + 0.025, sinA * (outerRadius - 0.03)),
      ]);
      const upperArm = new THREE.Mesh(
        track(new THREE.TubeGeometry(upperCurve, 18, 0.012, 7, false)),
        goldMat
      );
      chandGroup.add(upperArm);

      // Gold collar joining the spoke to the outer ring + lower tie strut
      const collar = new THREE.Mesh(collarGeo, goldMat);
      collar.position.set(cosA * outerRadius, outerY - 0.025, sinA * outerRadius);
      chandGroup.add(collar);

      // Candle bobeche cup flush on top of spoke end
      const cx = cosA * (outerRadius + 0.06);
      const cz = sinA * (outerRadius + 0.06);
      const cup = new THREE.Mesh(cupGeo, goldMat);
      cup.position.set(cx, outerY + 0.056, cz);
      chandGroup.add(cup);
      const saucer = new THREE.Mesh(saucerGeo, goldMat);
      saucer.rotation.x = Math.PI / 2;
      saucer.position.set(cx, outerY + 0.072, cz);
      chandGroup.add(saucer);

      // Beeswax Candle, Wick & Flickering Layered Flame
      const candle = new THREE.Mesh(candleGeo, waxMat);
      candle.position.set(cx, outerY + 0.165, cz);
      chandGroup.add(candle);
      const wick = new THREE.Mesh(wickGeo, wickMat);
      wick.position.set(cx, outerY + 0.27, cz);
      chandGroup.add(wick);
      const flame = new THREE.Mesh(flameGeo, flameMat);
      flame.position.set(cx, outerY + 0.312, cz);
      chandGroup.add(flame);
      flameMeshes.push(flame);
      const flameCore = new THREE.Mesh(flameCoreGeo, flameCoreMat);
      flameCore.position.set(cx, outerY + 0.30, cz);
      chandGroup.add(flameCore);

      // Faceted hanging crystal drop beneath each candle arm
      const dropWire = new THREE.Mesh(dropWireGeo, goldMat);
      dropWire.position.set(cx, outerY - 0.005, cz);
      chandGroup.add(dropWire);
      const prism = new THREE.Mesh(prismGeo, crystalMat);
      prism.scale.set(0.8, 1.85, 0.8);
      prism.position.set(cx, outerY - 0.105, cz);
      chandGroup.add(prism);

      // Secondary hanging crystal drop along mid outer ring
      const mx = Math.cos(midAng) * outerRadius;
      const mz = Math.sin(midAng) * outerRadius;
      const midWire = new THREE.Mesh(dropWireGeo, goldMat);
      midWire.position.set(mx, outerY - 0.095, mz);
      chandGroup.add(midWire);
      const midPrism = new THREE.Mesh(prismGeo, crystalMat);
      midPrism.scale.set(0.7, 1.5, 0.7);
      midPrism.position.set(mx, outerY - 0.185, mz);
      chandGroup.add(midPrism);

      // Crystal garland swag draped between adjacent outer ring candle hubs
      const swagCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(cosA * outerRadius, outerY - 0.055, sinA * outerRadius),
        new THREE.Vector3(mx, outerY - 0.20, mz),
        new THREE.Vector3(Math.cos(nextAng) * outerRadius, outerY - 0.055, Math.sin(nextAng) * outerRadius),
      ]);
      const swagPts = swagCurve.getPoints(6);
      for (let bi = 1; bi < swagPts.length - 1; bi++) {
        const bead = new THREE.Mesh(beadGeo, crystalMat);
        bead.position.copy(swagPts[bi]);
        chandGroup.add(bead);
      }

      // Inner crystal bead chain sloping from crown ring to outer ring
      const innerSwag = new THREE.CatmullRomCurve3([
        new THREE.Vector3(cosA * crownRadius, crownY - 0.02, sinA * crownRadius),
        new THREE.Vector3(cosA * 0.74, 4.10, sinA * 0.74),
        new THREE.Vector3(cosA * outerRadius, outerY + 0.01, sinA * outerRadius),
      ]);
      const iPts = innerSwag.getPoints(5);
      for (let bi = 1; bi < iPts.length - 1; bi++) {
        const bead = new THREE.Mesh(beadGeo, crystalMat);
        bead.scale.setScalar(0.82);
        bead.position.copy(iPts[bi]);
        chandGroup.add(bead);
      }
    }

    // Warm Golden Hall PointLight radiating from the lit chandelier downward
    const chandGlowLight = new THREE.PointLight(0xffcb74, 3.8, 13.5, 1.25);
    chandGlowLight.position.set(0, 3.92, 0);
    chandGroup.add(chandGlowLight);
    scene.add(chandGroup);

    // AUTHENTIC GOTHIC ARCHED WINDOW WITH MULLIONS, SILL, DRAPES & DYNAMIC SKY BACKDROP
    const windowGroup = new THREE.Group();
    const winZ = -0.3;
    const winSillY = 1.16;

    // Real 3D Exterior Italian Estate Garden visible outside the arched window
    const gardenAsm = buildGardenOutsideMesh();
    gardenAsm.setMood(initialMood, themeRef.current === 'dark-gothic');
    scene.add(gardenAsm.group);

    // Keep lightweight sky canvas ref for mood tracking compatibility
    const skyCanvas = document.createElement('canvas');
    skyCanvas.width = 64;
    skyCanvas.height = 64;
    const skyTex = track(new THREE.CanvasTexture(skyCanvas));

    // Carved Wooden Sill & Jamb Pilasters + Gothic Hood Arch
    const winSill = new THREE.Mesh(track(new THREE.BoxGeometry(0.32, 0.09, 2.18)), darkWoodMat);
    winSill.position.set(-5.13, winSillY - 0.03, winZ);
    windowGroup.add(winSill);

    [-0.92, 0.92].forEach((dz) => {
      const jamb = new THREE.Mesh(track(new THREE.BoxGeometry(0.22, 2.22, 0.15)), darkWoodMat);
      jamb.position.set(-5.16, winSillY + 1.09, winZ + dz);
      windowGroup.add(jamb);
    });

    const archFrame = new THREE.Mesh(
      track(new THREE.TorusGeometry(0.92, 0.085, 10, 28, Math.PI)),
      darkWoodMat
    );
    archFrame.rotation.y = Math.PI / 2;
    archFrame.position.set(-5.16, winSillY + 2.15, winZ);
    windowGroup.add(archFrame);

    // Wrought-iron mullions & cross-transoms
    const centerMullion = new THREE.Mesh(track(new THREE.BoxGeometry(0.04, 2.98, 0.05)), ironMat);
    centerMullion.position.set(-5.18, winSillY + 1.5, winZ);
    windowGroup.add(centerMullion);

    [-0.44, 0.44].forEach((dz) => {
      const subBar = new THREE.Mesh(track(new THREE.BoxGeometry(0.03, 2.68, 0.035)), ironMat);
      subBar.position.set(-5.18, winSillY + 1.35, winZ + dz);
      windowGroup.add(subBar);
    });

    [0.72, 1.44, 2.14].forEach((dy) => {
      const transom = new THREE.Mesh(track(new THREE.BoxGeometry(0.04, 0.045, 1.72)), ironMat);
      transom.position.set(-5.18, winSillY + dy, winZ);
      windowGroup.add(transom);
    });

    // Burgundy Velvet Curtain Drapes + Brass Rod
    const curtainRod = new THREE.Mesh(track(new THREE.CylinderGeometry(0.028, 0.028, 2.65, 12)), goldMat);
    curtainRod.rotation.x = Math.PI / 2;
    curtainRod.position.set(-5.02, 4.38, winZ);
    windowGroup.add(curtainRod);

    [-1.12, 1.12].forEach((dz) => {
      const finial = new THREE.Mesh(track(new THREE.SphereGeometry(0.06, 12, 12)), goldMat);
      finial.position.set(-5.02, 4.38, winZ + dz * 1.18);
      windowGroup.add(finial);

      const drape = new THREE.Mesh(track(new THREE.CylinderGeometry(0.16, 0.22, 3.25, 12)), velvetMat);
      drape.scale.set(0.55, 1, 1);
      drape.position.set(-5.06, 2.75, winZ + dz);
      windowGroup.add(drape);
    });

    // Single clean transparent window glass pane (no tilted beam plane, no double panes, no floating shard artifact!)
    const windowGlassMat = track(
      new THREE.MeshPhysicalMaterial({
        color: 0xeef5fc,
        transparent: true,
        opacity: 0.085,
        roughness: 0.06,
        metalness: 0.0,
        depthWrite: false,
      })
    );
    const windowGlassPane = new THREE.Mesh(
      track(new THREE.PlaneGeometry(1.74, 2.2)),
      windowGlassMat
    );
    windowGlassPane.rotation.y = Math.PI / 2;
    windowGlassPane.position.set(-5.18, winSillY + 1.1, winZ);
    windowGroup.add(windowGlassPane);

    // Arched upper fanlight glass (single flat semi-circle matching arch frame)
    const archGlassPane = new THREE.Mesh(
      track(new THREE.CircleGeometry(0.88, 24, 0, Math.PI)),
      windowGlassMat
    );
    archGlassPane.rotation.y = Math.PI / 2;
    archGlassPane.position.set(-5.18, winSillY + 2.15, winZ);
    windowGroup.add(archGlassPane);
    scene.add(windowGroup);

    // WALL SCONCES (Flanking Bookcase & Couch) + FRAMED VELUMIRATIO TAPESTRY ON RIGHT WALL
    const buildWallSconce = (x: number, y: number, z: number, rotY: number) => {
      const g = new THREE.Group();
      g.position.set(x, y, z);
      g.rotation.y = rotY;
      const plate = new THREE.Mesh(track(new THREE.BoxGeometry(0.16, 0.34, 0.03)), goldMat);
      g.add(plate);
      const arm = new THREE.Mesh(track(new THREE.BoxGeometry(0.04, 0.04, 0.2)), goldMat);
      arm.position.set(0, -0.05, 0.1);
      g.add(arm);
      const candle = new THREE.Mesh(track(new THREE.CylinderGeometry(0.025, 0.025, 0.16, 10)), waxMat);
      candle.position.set(0, 0.04, 0.18);
      g.add(candle);
      const flame = new THREE.Mesh(track(new THREE.ConeGeometry(0.02, 0.055, 8)), flameMat);
      flame.position.set(0, 0.15, 0.18);
      g.add(flame);
      flameMeshes.push(flame);
      scene.add(g);
    };
    buildWallSconce(-2.95, 2.65, -5.06, 0);
    buildWallSconce(2.95, 2.65, -5.06, 0);
    buildWallSconce(5.22, 2.65, -3.45, -Math.PI / 2);
    buildWallSconce(5.22, 2.65, -0.75, -Math.PI / 2);

    // Ornate Gold-Framed Velumiratio's Castle Engraving above Royal Chesterfield Couch (4:3 etching)
    const engravingGroup = new THREE.Group();
    engravingGroup.position.set(5.26, 2.58, -2.1);
    engravingGroup.rotation.y = -Math.PI / 2;

    const artW = 2.16;
    const artH = 1.62;
    const frameW = 2.42;
    const frameH = 1.88;

    const engravingTex = track(
      new THREE.TextureLoader().load('/src/assets/images/castle_engraving_poster_1797799489406.jpg')
    );
    engravingTex.colorSpace = THREE.SRGBColorSpace;
    engravingTex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());

    // Mahogany backing plate sitting flush against the right wall
    const engBacking = new THREE.Mesh(
      track(new THREE.BoxGeometry(frameW, frameH, 0.05)),
      darkWoodMat
    );
    engBacking.position.set(0, 0, -0.005);
    engravingGroup.add(engBacking);

    // Dark recessed mat board behind inner gold fillet
    const engMatBoard = new THREE.Mesh(
      track(new THREE.BoxGeometry(artW + 0.12, artH + 0.12, 0.015)),
      deepCabinetMat
    );
    engMatBoard.position.set(0, 0, 0.024);
    engravingGroup.add(engMatBoard);

    // Stepped outer gold molding bars
    const outerBarThick = 0.08;
    const outerBarDepth = 0.055;
    const topOuterBar = new THREE.Mesh(
      track(new THREE.BoxGeometry(frameW + 0.04, outerBarThick, outerBarDepth)),
      goldMat
    );
    topOuterBar.position.set(0, frameH / 2 - outerBarThick / 2, 0.032);
    engravingGroup.add(topOuterBar);
    const botOuterBar = topOuterBar.clone();
    botOuterBar.position.y = -(frameH / 2 - outerBarThick / 2);
    engravingGroup.add(botOuterBar);
    const leftOuterBar = new THREE.Mesh(
      track(new THREE.BoxGeometry(outerBarThick, frameH, outerBarDepth)),
      goldMat
    );
    leftOuterBar.position.set(-(frameW / 2 - outerBarThick / 2), 0, 0.032);
    engravingGroup.add(leftOuterBar);
    const rightOuterBar = leftOuterBar.clone();
    rightOuterBar.position.x = frameW / 2 - outerBarThick / 2;
    engravingGroup.add(rightOuterBar);

    // Inner gold fillet lip directly hugging the castle etching
    const filletT = 0.028;
    const filletD = 0.026;
    const topFillet = new THREE.Mesh(
      track(new THREE.BoxGeometry(artW + filletT * 2, filletT, filletD)),
      goldMat
    );
    topFillet.position.set(0, artH / 2 + filletT / 2, 0.038);
    engravingGroup.add(topFillet);
    const botFillet = topFillet.clone();
    botFillet.position.y = -(artH / 2 + filletT / 2);
    engravingGroup.add(botFillet);
    const leftFillet = new THREE.Mesh(
      track(new THREE.BoxGeometry(filletT, artH, filletD)),
      goldMat
    );
    leftFillet.position.set(-(artW / 2 + filletT / 2), 0, 0.038);
    engravingGroup.add(leftFillet);
    const rightFillet = leftFillet.clone();
    rightFillet.position.x = artW / 2 + filletT / 2;
    engravingGroup.add(rightFillet);

    // Ornate corner gold rosettes + top crest medallion
    const cornerRosetteGeo = track(new THREE.SphereGeometry(0.056, 14, 12));
    [
      [-frameW / 2 + 0.04, frameH / 2 - 0.04],
      [frameW / 2 - 0.04, frameH / 2 - 0.04],
      [-frameW / 2 + 0.04, -frameH / 2 + 0.04],
      [frameW / 2 - 0.04, -frameH / 2 + 0.04],
    ].forEach(([rx, ry]) => {
      const rosette = new THREE.Mesh(cornerRosetteGeo, goldMat);
      rosette.scale.set(1, 1, 0.45);
      rosette.position.set(rx, ry, 0.062);
      engravingGroup.add(rosette);
    });
    const topCrest = new THREE.Mesh(track(new THREE.CylinderGeometry(0.095, 0.13, 0.06, 16)), goldMat);
    topCrest.rotation.x = Math.PI / 2;
    topCrest.scale.set(1.25, 0.55, 0.85);
    topCrest.position.set(0, frameH / 2 + 0.015, 0.048);
    engravingGroup.add(topCrest);

    // Castle etching plane
    const engravingArt = new THREE.Mesh(
      track(new THREE.PlaneGeometry(artW, artH)),
      track(
        new THREE.MeshStandardMaterial({
          map: engravingTex,
          roughness: 0.62,
          metalness: 0.04,
        })
      )
    );
    engravingArt.position.set(0, 0, 0.036);
    engravingGroup.add(engravingArt);
    scene.add(engravingGroup);

    // ADMIN-ONLY MEMORIAL PHOTO FRAME (right beside castle engraving, same height, matching dark wood / gold trim)
    // Completely hidden when Admin is locked (no hint, no empty hook). Respectful & still.
    const memorialGroup = new THREE.Group();
    memorialGroup.position.set(5.26, 2.58, -4.22);
    memorialGroup.rotation.y = -Math.PI / 2;
    memorialGroup.visible = Boolean(isAdminRef.current);

    const memFrameW = 1.46;
    const memFrameH = frameH; // exact same height as castle engraving (1.88)
    const memArtW = 1.20;
    const memArtH = artH; // exact same art height as castle engraving (1.62)

    const memBacking = new THREE.Mesh(
      track(new THREE.BoxGeometry(memFrameW, memFrameH, 0.05)),
      darkWoodMat
    );
    memBacking.position.set(0, 0, -0.005);
    memorialGroup.add(memBacking);

    const memMatBoard = new THREE.Mesh(
      track(new THREE.BoxGeometry(memArtW + 0.12, memArtH + 0.12, 0.015)),
      deepCabinetMat
    );
    memMatBoard.position.set(0, 0, 0.024);
    memorialGroup.add(memMatBoard);

    const memTopOuter = new THREE.Mesh(
      track(new THREE.BoxGeometry(memFrameW + 0.04, outerBarThick, outerBarDepth)),
      goldMat
    );
    memTopOuter.position.set(0, memFrameH / 2 - outerBarThick / 2, 0.032);
    memorialGroup.add(memTopOuter);
    const memBotOuter = memTopOuter.clone();
    memBotOuter.position.y = -(memFrameH / 2 - outerBarThick / 2);
    memorialGroup.add(memBotOuter);
    const memLeftOuter = new THREE.Mesh(
      track(new THREE.BoxGeometry(outerBarThick, memFrameH, outerBarDepth)),
      goldMat
    );
    memLeftOuter.position.set(-(memFrameW / 2 - outerBarThick / 2), 0, 0.032);
    memorialGroup.add(memLeftOuter);
    const memRightOuter = memLeftOuter.clone();
    memRightOuter.position.x = memFrameW / 2 - outerBarThick / 2;
    memorialGroup.add(memRightOuter);

    const memTopFillet = new THREE.Mesh(
      track(new THREE.BoxGeometry(memArtW + filletT * 2, filletT, filletD)),
      goldMat
    );
    memTopFillet.position.set(0, memArtH / 2 + filletT / 2, 0.038);
    memorialGroup.add(memTopFillet);
    const memBotFillet = memTopFillet.clone();
    memBotFillet.position.y = -(memArtH / 2 + filletT / 2);
    memorialGroup.add(memBotFillet);
    const memLeftFillet = new THREE.Mesh(
      track(new THREE.BoxGeometry(filletT, memArtH, filletD)),
      goldMat
    );
    memLeftFillet.position.set(-(memArtW / 2 + filletT / 2), 0, 0.038);
    memorialGroup.add(memLeftFillet);
    const memRightFillet = memLeftFillet.clone();
    memRightFillet.position.x = memArtW / 2 + filletT / 2;
    memorialGroup.add(memRightFillet);

    [
      [-memFrameW / 2 + 0.04, memFrameH / 2 - 0.04],
      [memFrameW / 2 - 0.04, memFrameH / 2 - 0.04],
      [-memFrameW / 2 + 0.04, -memFrameH / 2 + 0.04],
      [memFrameW / 2 - 0.04, -memFrameH / 2 + 0.04],
    ].forEach(([rx, ry]) => {
      const rosette = new THREE.Mesh(cornerRosetteGeo, goldMat);
      rosette.scale.set(1, 1, 0.45);
      rosette.position.set(rx, ry, 0.062);
      memorialGroup.add(rosette);
    });
    const memCrest = new THREE.Mesh(track(new THREE.CylinderGeometry(0.095, 0.13, 0.06, 16)), goldMat);
    memCrest.rotation.x = Math.PI / 2;
    memCrest.scale.set(1.25, 0.55, 0.85);
    memCrest.position.set(0, memFrameH / 2 + 0.015, 0.048);
    memorialGroup.add(memCrest);

    // Respectful dark charcoal/gold placeholder canvas ("In Loving Memory" / "Photo coming soon")
    const memCanvas = document.createElement('canvas');
    memCanvas.width = 512;
    memCanvas.height = 688;
    const memCtx = memCanvas.getContext('2d');
    if (memCtx) {
      const bgGrad = memCtx.createLinearGradient(0, 0, 0, 688);
      bgGrad.addColorStop(0, '#181513');
      bgGrad.addColorStop(0.5, '#12100e');
      bgGrad.addColorStop(1, '#0c0a09');
      memCtx.fillStyle = bgGrad;
      memCtx.fillRect(0, 0, 512, 688);

      memCtx.strokeStyle = 'rgba(212, 175, 55, 0.45)';
      memCtx.lineWidth = 3;
      memCtx.strokeRect(28, 28, 456, 632);
      memCtx.strokeStyle = 'rgba(212, 175, 55, 0.2)';
      memCtx.lineWidth = 1.5;
      memCtx.strokeRect(42, 42, 428, 604);

      memCtx.fillStyle = '#e7d5a8';
      memCtx.font = 'italic 38px Georgia, serif';
      memCtx.textAlign = 'center';
      memCtx.fillText('In Loving Memory', 256, 336);

      memCtx.fillStyle = 'rgba(231, 213, 168, 0.55)';
      memCtx.font = '18px Georgia, serif';
      memCtx.fillText('Photo coming soon', 256, 382);

      memCtx.strokeStyle = 'rgba(212, 175, 55, 0.35)';
      memCtx.lineWidth = 1;
      memCtx.beginPath();
      memCtx.moveTo(190, 412);
      memCtx.lineTo(322, 412);
      memCtx.stroke();
    }
    const memorialPlaceholderTex = track(new THREE.CanvasTexture(memCanvas));
    memorialPlaceholderTex.colorSpace = THREE.SRGBColorSpace;
    const memorialArtMat = track(
      new THREE.MeshStandardMaterial({
        map: memorialPlaceholderTex,
        roughness: 0.68,
        metalness: 0.04,
      })
    );

    // Reuse ONE persistent 512x688 CanvasTexture for the memorial wall portrait (zero GPU leak across switches!)
    let renderToken = 0;

    const renderMemorialCanvasFromImage = (
      img: HTMLImageElement,
      isVideo: boolean
    ) => {
      if (!memCtx) return;
      const cw = memCanvas.width;
      const ch = memCanvas.height;

      memCtx.fillStyle = '#0c0a09';
      memCtx.fillRect(0, 0, cw, ch);
      drawCoverCrop(
        memCtx,
        img,
        img.naturalWidth || img.width,
        img.naturalHeight || img.height,
        cw,
        ch,
        0.28
      );

      if (isVideo) {
        memCtx.fillStyle = 'rgba(0, 0, 0, 0.28)';
        memCtx.fillRect(0, 0, cw, ch);
        memCtx.beginPath();
        memCtx.arc(cw / 2, ch / 2, 50, 0, Math.PI * 2);
        memCtx.fillStyle = 'rgba(12, 10, 9, 0.72)';
        memCtx.fill();
        memCtx.lineWidth = 3.5;
        memCtx.strokeStyle = 'rgba(212, 175, 55, 0.9)';
        memCtx.stroke();

        memCtx.beginPath();
        memCtx.moveTo(cw / 2 - 14, ch / 2 - 22);
        memCtx.lineTo(cw / 2 + 22, ch / 2);
        memCtx.lineTo(cw / 2 - 14, ch / 2 + 22);
        memCtx.closePath();
        memCtx.fillStyle = '#f3dfa0';
        memCtx.fill();
      }

      memorialPlaceholderTex.needsUpdate = true;
      memorialArtMat.map = memorialPlaceholderTex;
      memorialArtMat.needsUpdate = true;
    };

    const renderMemorialVideoFallback = (title: string) => {
      if (!memCtx) return;
      const cw = memCanvas.width;
      const ch = memCanvas.height;
      memCtx.fillStyle = '#12100e';
      memCtx.fillRect(0, 0, cw, ch);
      memCtx.strokeStyle = 'rgba(212, 175, 55, 0.45)';
      memCtx.lineWidth = 3;
      memCtx.strokeRect(28, 28, cw - 56, ch - 56);

      memCtx.beginPath();
      memCtx.arc(cw / 2, ch / 2 - 18, 56, 0, Math.PI * 2);
      memCtx.fillStyle = 'rgba(212, 175, 55, 0.14)';
      memCtx.fill();
      memCtx.lineWidth = 3.5;
      memCtx.strokeStyle = 'rgba(212, 175, 55, 0.85)';
      memCtx.stroke();

      memCtx.beginPath();
      memCtx.moveTo(cw / 2 - 16, ch / 2 - 42);
      memCtx.lineTo(cw / 2 + 24, ch / 2 - 18);
      memCtx.lineTo(cw / 2 - 16, ch / 2 + 6);
      memCtx.closePath();
      memCtx.fillStyle = '#f3dfa0';
      memCtx.fill();

      memCtx.fillStyle = '#e7d5a8';
      memCtx.font = 'italic 26px Georgia, serif';
      memCtx.textAlign = 'center';
      memCtx.fillText(title.slice(0, 26), cw / 2, ch / 2 + 78);
      memCtx.font = '15px Georgia, serif';
      memCtx.fillStyle = 'rgba(231, 213, 168, 0.65)';
      memCtx.fillText('Tap to play video', cw / 2, ch / 2 + 112);

      memorialPlaceholderTex.needsUpdate = true;
      memorialArtMat.map = memorialPlaceholderTex;
      memorialArtMat.needsUpdate = true;
    };

    const syncMemorialWallTexture = async () => {
      if (!isAdminRef.current) return;
      const token = ++renderToken;
      try {
        const snap = await loadVaultSnapshot();
        if (disposed || token !== renderToken) return;
        const active = getEffectivePortraitItem(snap.items, snap.selectedPortraitId);
        if (!active) return;
        const imgSrc =
          active.kind === 'video'
            ? active.thumbDataUrl || ''
            : snap.urls[active.id] || active.src || '';

        if (!imgSrc) {
          if (active.kind === 'video') {
            renderMemorialVideoFallback(active.name);
          }
          return;
        }

        const memImg = new Image();
        memImg.onload = () => {
          if (disposed || token !== renderToken) return;
          renderMemorialCanvasFromImage(memImg, active.kind === 'video');
        };
        memImg.onerror = () => {
          if (disposed || token !== renderToken) return;
          if (active.kind === 'video') {
            renderMemorialVideoFallback(active.name);
          }
        };
        memImg.src = imgSrc;
      } catch {
        // Keep current texture gracefully
      }
    };

    let memorialLoadedForAdmin = false;
    if (isAdminRef.current) {
      memorialLoadedForAdmin = true;
      void syncMemorialWallTexture();
    }
    const unsubMemorialVault = subscribeVaultChanges(() => {
      memorialLoadedForAdmin = true;
      void syncMemorialWallTexture();
    });

    const memorialArt = new THREE.Mesh(
      track(new THREE.PlaneGeometry(memArtW, memArtH)),
      memorialArtMat
    );
    memorialArt.position.set(0, 0, 0.036);
    memorialGroup.add(memorialArt);

    const memorialHit = new THREE.Mesh(
      track(new THREE.PlaneGeometry(memFrameW, memFrameH)),
      track(new THREE.MeshBasicMaterial({ visible: false }))
    );
    memorialHit.position.set(0, 0, 0.06);
    memorialHit.userData = { action: 'memorial-photo' };
    memorialGroup.add(memorialHit);
    scene.add(memorialGroup);

    // CENTER SHOP TABLE (Grounded with Plinth Feet, Brass Ferrules, Apron & H-Stretcher)
    makeContactShadow(4.1, 2.4, 0, 0.022, 0.1);
    const tableGroup = new THREE.Group();
    const tableTop = new THREE.Mesh(track(new THREE.BoxGeometry(3.55, 0.13, 1.88)), darkWoodMat);
    tableTop.position.set(0, 0.88, 0.1);
    tableTop.castShadow = true;
    tableTop.receiveShadow = true;
    tableGroup.add(tableTop);

    const tableApron = new THREE.Mesh(track(new THREE.BoxGeometry(3.26, 0.11, 1.62)), deepCabinetMat);
    tableApron.position.set(0, 0.77, 0.1);
    tableGroup.add(tableApron);

    [-0.85, 0.85].forEach((px) => {
      const pull = new THREE.Mesh(track(new THREE.SphereGeometry(0.028, 10, 10)), goldMat);
      pull.position.set(px, 0.77, 0.92);
      tableGroup.add(pull);
    });

    // Center table apron pulls (decorative only — table tap does NOTHING for the private drawer)

    const legGeo = track(new THREE.CylinderGeometry(0.08, 0.055, 0.78, 16));
    const footPlinthGeo = track(new THREE.BoxGeometry(0.18, 0.06, 0.18));
    const ferruleGeo = track(new THREE.CylinderGeometry(0.064, 0.064, 0.04, 14));
    [
      [-1.45, -0.62],
      [1.45, -0.62],
      [-1.45, 0.82],
      [1.45, 0.82],
    ].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(legGeo, darkWoodMat);
      leg.position.set(lx, 0.44, lz);
      leg.castShadow = true;
      tableGroup.add(leg);

      const foot = new THREE.Mesh(footPlinthGeo, darkWoodMat);
      foot.position.set(lx, 0.045, lz);
      tableGroup.add(foot);

      const ferrule = new THREE.Mesh(ferruleGeo, goldMat);
      ferrule.position.set(lx, 0.09, lz);
      tableGroup.add(ferrule);
    });

    // H-Stretcher rails connecting table legs cleanly
    [-1.45, 1.45].forEach((sx) => {
      const sideRail = new THREE.Mesh(track(new THREE.BoxGeometry(0.06, 0.055, 1.44)), darkWoodMat);
      sideRail.position.set(sx, 0.18, 0.1);
      tableGroup.add(sideRail);
    });
    const centerStretcher = new THREE.Mesh(track(new THREE.BoxGeometry(2.9, 0.055, 0.065)), darkWoodMat);
    centerStretcher.position.set(0, 0.18, 0.1);
    tableGroup.add(centerStretcher);

    const trayBase = new THREE.Mesh(
      track(new THREE.BoxGeometry(2.1, 0.04, 0.95)),
      track(new THREE.MeshStandardMaterial({ color: 0x100c0b, roughness: 0.9 }))
    );
    trayBase.position.set(0.15, 0.97, 0.15);
    tableGroup.add(trayBase);

    const trayRim = new THREE.Mesh(track(new THREE.BoxGeometry(2.16, 0.03, 1.01)), goldMat);
    trayRim.position.set(0.15, 0.958, 0.15);
    tableGroup.add(trayRim);

    const lampBase = new THREE.Mesh(track(new THREE.CylinderGeometry(0.18, 0.22, 0.05, 24)), goldMat);
    lampBase.position.set(-1.25, 0.97, -0.35);
    tableGroup.add(lampBase);
    const lampStem = new THREE.Mesh(track(new THREE.CylinderGeometry(0.025, 0.025, 0.55, 16)), goldMat);
    lampStem.position.set(-1.25, 1.25, -0.35);
    tableGroup.add(lampStem);
    const lampShade = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.14, 0.22, 0.2, 20, 1, false, 0, Math.PI)),
      track(
        new THREE.MeshStandardMaterial({
          color: 0x164a2e,
          roughness: 0.3,
          emissive: 0x26591e,
          emissiveIntensity: 0.4,
        })
      )
    );
    lampShade.rotation.z = Math.PI / 2;
    lampShade.position.set(-1.18, 1.52, -0.35);
    tableGroup.add(lampShade);

    const inkwellGlass = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.18, 0.14, 0.18)),
      track(new THREE.MeshPhysicalMaterial({ color: 0x1a1518, roughness: 0.1, metalness: 0.2, clearcoat: 1.0 }))
    );
    inkwellGlass.position.set(-1.15, 1.02, 0.35);
    tableGroup.add(inkwellGlass);
    const inkwellCap = new THREE.Mesh(track(new THREE.CylinderGeometry(0.055, 0.055, 0.05, 16)), goldMat);
    inkwellCap.position.set(-1.15, 1.11, 0.35);
    tableGroup.add(inkwellCap);
    scene.add(tableGroup);

    // ADMIN-ONLY SPECIAL TOME: WAVE LORD POETRY (hidden on table in Guest Mode, visible & tappable in Admin Mode)
    // EXACT ORIGINAL SIZE UNCHANGED (0.34 × 0.072 × 0.46), moved left+forward clear of rose vase, quill/ink pot, and pens
    const waveLordBookGroup = new THREE.Group();
    waveLordBookGroup.name = 'wavelord-poetry-table-tome';
    waveLordBookGroup.position.set(-1.52, 0.945 + 0.036, 0.78);
    waveLordBookGroup.rotation.y = 0.12;
    waveLordBookGroup.visible = Boolean(isAdminRef.current);

    let wlFrontTex!: THREE.CanvasTexture;
    let wlFrontBumpTex!: THREE.CanvasTexture;
    const wlFrontCanvas = createWaveLordCoverCanvas('front', () => {
      wlFrontTex.needsUpdate = true;
      const updatedBump = createWaveLordBumpCanvas('front', wlFrontCanvas);
      wlFrontBumpTex.image = updatedBump;
      wlFrontBumpTex.needsUpdate = true;
    });
    wlFrontTex = track(new THREE.CanvasTexture(wlFrontCanvas));
    wlFrontTex.colorSpace = THREE.SRGBColorSpace;
    wlFrontTex.anisotropy = 4;
    wlFrontBumpTex = track(new THREE.CanvasTexture(createWaveLordBumpCanvas('front', wlFrontCanvas)));

    let wlBackTex!: THREE.CanvasTexture;
    let wlBackBumpTex!: THREE.CanvasTexture;
    const wlBackCanvas = createWaveLordCoverCanvas('back', () => {
      wlBackTex.needsUpdate = true;
      const updatedBump = createWaveLordBumpCanvas('back', wlBackCanvas);
      wlBackBumpTex.image = updatedBump;
      wlBackBumpTex.needsUpdate = true;
    });
    wlBackTex = track(new THREE.CanvasTexture(wlBackCanvas));
    wlBackTex.colorSpace = THREE.SRGBColorSpace;
    wlBackTex.anisotropy = 4;
    wlBackBumpTex = track(new THREE.CanvasTexture(createWaveLordBumpCanvas('back', wlBackCanvas)));

    const wlSpineCanvas = createWaveLordCoverCanvas('spine');
    const wlSpineTex = track(new THREE.CanvasTexture(wlSpineCanvas));
    wlSpineTex.colorSpace = THREE.SRGBColorSpace;
    wlSpineTex.center.set(0.5, 0.5);
    wlSpineTex.rotation = Math.PI / 2;
    wlSpineTex.anisotropy = 4;
    const wlSpineBumpTex = track(new THREE.CanvasTexture(createWaveLordBumpCanvas('spine', wlSpineCanvas)));
    wlSpineBumpTex.center.set(0.5, 0.5);
    wlSpineBumpTex.rotation = Math.PI / 2;

    const wlPageCanvas = document.createElement('canvas');
    wlPageCanvas.width = 256;
    wlPageCanvas.height = 64;
    const wlPageCtx = wlPageCanvas.getContext('2d');
    if (wlPageCtx) {
      wlPageCtx.fillStyle = '#E8D9B5';
      wlPageCtx.fillRect(0, 0, 256, 64);
      for (let py = 0; py < 64; py += 3) {
        wlPageCtx.fillStyle = py % 6 === 0 ? 'rgba(130,96,36,0.28)' : 'rgba(255,248,225,0.3)';
        wlPageCtx.fillRect(0, py, 256, 1.5);
      }
      wlPageCtx.fillStyle = 'rgba(212,175,55,0.26)';
      wlPageCtx.fillRect(0, 0, 256, 64);
    }
    const wlPageTex = track(new THREE.CanvasTexture(wlPageCanvas));
    wlPageTex.colorSpace = THREE.SRGBColorSpace;

    const wlPageMat = track(
      new THREE.MeshStandardMaterial({ map: wlPageTex, roughness: 0.55, metalness: 0.35 })
    );
    const wlSpineMat = track(
      new THREE.MeshPhysicalMaterial({
        map: wlSpineTex,
        bumpMap: wlSpineBumpTex,
        bumpScale: 0.014,
        roughness: 0.3,
        metalness: 0.32,
        clearcoat: 0.45,
      })
    );
    const wlFrontMat = track(
      new THREE.MeshPhysicalMaterial({
        map: wlFrontTex,
        bumpMap: wlFrontBumpTex,
        bumpScale: 0.016,
        roughness: 0.28,
        metalness: 0.38,
        clearcoat: 0.52,
        clearcoatRoughness: 0.25,
      })
    );
    const wlBackMat = track(
      new THREE.MeshPhysicalMaterial({
        map: wlBackTex,
        bumpMap: wlBackBumpTex,
        bumpScale: 0.014,
        roughness: 0.3,
        metalness: 0.34,
        clearcoat: 0.48,
      })
    );
    const wlLeatherEdgeMat = track(
      new THREE.MeshPhysicalMaterial({ color: 0x06101c, roughness: 0.36, metalness: 0.28, clearcoat: 0.4 })
    );

    // Gilded parchment page block recessed slightly inside overhanging hardcover boards
    const wlPageBlock = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.324, 0.056, 0.438)),
      wlPageMat
    );
    wlPageBlock.position.set(0.004, 0, 0);
    wlPageBlock.castShadow = true;
    wlPageBlock.receiveShadow = true;
    waveLordBookGroup.add(wlPageBlock);

    // Top hardcover board (Front Cover — unique Wave Lord Poetry art + BOTH Latin titles)
    const wlTopBoard = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.34, 0.008, 0.46)),
      [wlLeatherEdgeMat, wlLeatherEdgeMat, wlFrontMat, wlLeatherEdgeMat, wlLeatherEdgeMat, wlLeatherEdgeMat]
    );
    wlTopBoard.position.set(0, 0.032, 0);
    wlTopBoard.castShadow = true;
    wlTopBoard.receiveShadow = true;
    waveLordBookGroup.add(wlTopBoard);

    // Bottom hardcover board (Back Cover — BOTH Latin titles + author & Triptych note)
    const wlBotBoard = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.34, 0.008, 0.46)),
      [wlLeatherEdgeMat, wlLeatherEdgeMat, wlLeatherEdgeMat, wlBackMat, wlLeatherEdgeMat, wlLeatherEdgeMat]
    );
    wlBotBoard.position.set(0, -0.032, 0);
    wlBotBoard.receiveShadow = true;
    waveLordBookGroup.add(wlBotBoard);

    // Rounded-look gold-stamped spine
    const wlSpine = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.014, 0.072, 0.46)),
      [wlLeatherEdgeMat, wlSpineMat, wlLeatherEdgeMat, wlLeatherEdgeMat, wlLeatherEdgeMat, wlLeatherEdgeMat]
    );
    wlSpine.position.set(-0.17, 0, 0);
    wlSpine.castShadow = true;
    waveLordBookGroup.add(wlSpine);

    // Subtle gold satin bookmark ribbon peeking from bottom edge
    const wlRibbon = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.018, 0.003, 0.068)),
      goldMat
    );
    wlRibbon.position.set(0.02, -0.018, 0.242);
    wlRibbon.rotation.y = 0.14;
    waveLordBookGroup.add(wlRibbon);

    const wlBookHit = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.42, 0.14, 0.52)),
      track(new THREE.MeshBasicMaterial({ visible: false }))
    );
    wlBookHit.userData = { action: 'wavelord-poetry' };
    waveLordBookGroup.add(wlBookHit);
    scene.add(waveLordBookGroup);

    // PENS ON TABLE — realistic fountain pen scale (<1/3 table length), lying flat inside velvet tray
    const clickables: THREE.Object3D[] = [];
    clickables.push(memorialHit, wlBookHit);
    const penAssemblies: Array<{ dispose: () => void }> = [];
    const displayedPens = pensRef.current.slice(0, 6);
    displayedPens.forEach((p, idx) => {
      const asm = buildPenAssembly({ ...p, isSoftwareGl, skipTransmission: true });
      penAssemblies.push(asm);
      const penContainer = new THREE.Group();
      asm.root.scale.setScalar(0.095);
      asm.root.rotation.x = Math.PI / 2;
      asm.root.rotation.z = 0.08;
      penContainer.add(asm.root);

      const cols = 3;
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      // Neatly spaced flat inside the left/center velvet tray, never blocking car or Latin book
      penContainer.position.set(-0.56 + col * 0.42, 1.008, -0.04 + row * 0.34);

      const hitBox = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.24, 0.12, 0.36)),
        track(new THREE.MeshBasicMaterial({ visible: false }))
      );
      hitBox.userData = { action: 'pen', pen: p };
      penContainer.add(hitBox);
      clickables.push(hitBox);
      scene.add(penContainer);
    });

    // HIGH-QUALITY GOTHIC MAHOGANY BOOKCASE + INTERACTIVE PULL-OUT FOLIOS
    const shelfGroup = new THREE.Group();
    const shelfZ = -4.65;

    const backPanel = new THREE.Mesh(
      track(new THREE.BoxGeometry(4.65, 3.85, 0.08)),
      deepCabinetMat
    );
    backPanel.position.set(0, 1.95, shelfZ - 0.25);
    backPanel.receiveShadow = true;
    shelfGroup.add(backPanel);

    [-2.25, 0, 2.25].forEach((px, pIdx) => {
      const pilaster = new THREE.Mesh(
        track(new THREE.BoxGeometry(pIdx === 1 ? 0.14 : 0.24, 3.9, 0.56)),
        darkWoodMat
      );
      pilaster.position.set(px, 1.95, shelfZ);
      pilaster.castShadow = true;
      pilaster.receiveShadow = true;
      shelfGroup.add(pilaster);

      const capTrim = new THREE.Mesh(
        track(new THREE.BoxGeometry(pIdx === 1 ? 0.16 : 0.27, 0.05, 0.58)),
        goldMat
      );
      capTrim.position.set(px, 3.82, shelfZ + 0.01);
      shelfGroup.add(capTrim);
    });

    const basePlinth = new THREE.Mesh(
      track(new THREE.BoxGeometry(4.82, 0.34, 0.64)),
      darkWoodMat
    );
    basePlinth.position.set(0, 0.17, shelfZ + 0.03);
    shelfGroup.add(basePlinth);

    const crownCornice = new THREE.Mesh(
      track(new THREE.BoxGeometry(4.92, 0.22, 0.66)),
      darkWoodMat
    );
    crownCornice.position.set(0, 3.95, shelfZ + 0.04);
    shelfGroup.add(crownCornice);

    const crownGoldTrim = new THREE.Mesh(
      track(new THREE.BoxGeometry(4.86, 0.035, 0.67)),
      goldMat
    );
    crownGoldTrim.position.set(0, 3.84, shelfZ + 0.04);
    shelfGroup.add(crownGoldTrim);

    const sconceBar = new THREE.Mesh(track(new THREE.CylinderGeometry(0.025, 0.025, 1.2, 16)), goldMat);
    sconceBar.rotation.z = Math.PI / 2;
    sconceBar.position.set(0, 3.88, shelfZ + 0.56);
    shelfGroup.add(sconceBar);

    const sconceArm = new THREE.Mesh(track(new THREE.BoxGeometry(0.08, 0.05, 0.32)), goldMat);
    sconceArm.position.set(0, 3.92, shelfZ + 0.42);
    shelfGroup.add(sconceArm);

    const shelfYs = [0.65, 1.45, 2.28, 3.08];
    shelfYs.forEach((sy) => {
      const plank = new THREE.Mesh(
        track(new THREE.BoxGeometry(4.42, 0.075, 0.54)),
        darkWoodMat
      );
      plank.position.set(0, sy, shelfZ + 0.01);
      plank.castShadow = true;
      plank.receiveShadow = true;
      shelfGroup.add(plank);

      const brassLip = new THREE.Mesh(
        track(new THREE.BoxGeometry(4.38, 0.016, 0.02)),
        goldMat
      );
      brassLip.position.set(0, sy, shelfZ + 0.28);
      shelfGroup.add(brassLip);
    });

    const fillerGeo = track(new THREE.BoxGeometry(0.085, 0.39, 0.28));
    const fillerMat = track(new THREE.MeshStandardMaterial({ roughness: 0.68, metalness: 0.1 }));
    const fillerPositions: Array<{ x: number; y: number; color: number; tilt?: number }> = [];
    const fillerPalette = [0x1c1917, 0x3f1016, 0x281b12, 0x162420, 0x352613];
    [3.08].forEach((sy, rIdx) => {
      for (let i = 0; i < 16; i++) {
        if (i === 7 || i === 8) continue;
        fillerPositions.push({
          x: -1.96 + i * 0.26,
          y: sy + 0.23,
          color: fillerPalette[(i + rIdx) % fillerPalette.length],
          tilt: i === 14 ? 0.18 : 0,
        });
      }
    });
    const instancedFillers = new THREE.InstancedMesh(fillerGeo, fillerMat, fillerPositions.length);
    const dummy = new THREE.Object3D();
    fillerPositions.forEach((fp, i) => {
      dummy.position.set(fp.x, fp.y, shelfZ + 0.04);
      dummy.rotation.set(0, 0, fp.tilt || 0);
      dummy.scale.set(1, 0.9 + (i % 3) * 0.08, 1);
      dummy.updateMatrix();
      instancedFillers.setMatrixAt(i, dummy.matrix);
      instancedFillers.setColorAt(i, new THREE.Color(fp.color));
    });
    instancedFillers.instanceMatrix.needsUpdate = true;
    if (instancedFillers.instanceColor) instancedFillers.instanceColor.needsUpdate = true;
    instancedFillers.computeBoundingSphere();
    shelfGroup.add(instancedFillers);

    const interactiveBooks: Book3DAssembly[] = [];
    const showcaseBooks = booksRef.current.slice(0, 20);
    const bookSlots = [
      // Upper shelf (y = 2.54) — 6 books
      { x: -1.75, y: 2.54 },
      { x: -1.3, y: 2.54 },
      { x: -0.85, y: 2.54 },
      { x: 0.55, y: 2.54 },
      { x: 1.0, y: 2.54 },
      { x: 1.45, y: 2.54 },
      // Middle shelf (y = 1.71) — 6 books
      { x: -1.75, y: 1.71 },
      { x: -1.3, y: 1.71 },
      { x: -0.85, y: 1.71 },
      { x: 0.55, y: 1.71 },
      { x: 1.0, y: 1.71 },
      { x: 1.45, y: 1.71 },
      // Lower shelf (y = 0.88) — 8 books (fits all 19 public books!)
      { x: -1.85, y: 0.88 },
      { x: -1.42, y: 0.88 },
      { x: -0.99, y: 0.88 },
      { x: -0.56, y: 0.88 },
      { x: 0.52, y: 0.88 },
      { x: 0.95, y: 0.88 },
      { x: 1.38, y: 0.88 },
      { x: 1.81, y: 0.88 },
    ];

    showcaseBooks.forEach((bk, idx) => {
      const slot = bookSlots[idx % bookSlots.length];
      const bookAsm = buildInteractiveBookMesh(bk, 0.115, 0.44, 0.31);
      bookAsm.basePos.set(slot.x, slot.y, shelfZ + 0.11);
      bookAsm.group.position.copy(bookAsm.basePos);
      bookAsm.baseRotY = slot.x < 0 ? 0.16 : -0.16;
      bookAsm.group.rotation.y = bookAsm.baseRotY;

      bookAsm.hitMesh.userData = { action: 'book', book: bk };
      clickables.push(bookAsm.hitMesh);
      interactiveBooks.push(bookAsm);
      shelfGroup.add(bookAsm.group);
    });

    [-0.42, 1.85].forEach((bx) => {
      const bookend = new THREE.Mesh(track(new THREE.BoxGeometry(0.06, 0.24, 0.24)), goldMat);
      bookend.position.set(bx, 2.44, shelfZ + 0.08);
      shelfGroup.add(bookend);
    });

    const shelfBackHit = new THREE.Mesh(
      track(new THREE.BoxGeometry(4.6, 3.8, 0.15)),
      track(new THREE.MeshBasicMaterial({ visible: false }))
    );
    shelfBackHit.position.set(0, 1.95, shelfZ - 0.12);
    shelfBackHit.userData = { action: 'bookshelf' };
    clickables.push(shelfBackHit);
    shelfGroup.add(shelfBackHit);

    scene.add(shelfGroup);

    // ANTIQUE VINTAGE GRAMOPHONE ON PROPER 4-LEGGED WOODEN STAND (Back-Left Corner — Grounded, Zero Wall Clip)
    makeContactShadow(1.45, 1.45, -3.55, 0.008, -3.35);
    const gramGroup = new THREE.Group();
    gramGroup.position.set(-3.55, 0, -3.35);
    gramGroup.rotation.y = 0.78; // Facing cleanly diagonally into the room away from both walls

    // 4-legged mahogany gramophone cabinet stand seated flush at y = 0
    const gramStandTop = new THREE.Mesh(track(new THREE.BoxGeometry(0.78, 0.06, 0.78)), darkWoodMat);
    gramStandTop.position.y = 0.80;
    gramStandTop.castShadow = true;
    gramStandTop.receiveShadow = true;
    gramGroup.add(gramStandTop);

    const gramStandApron = new THREE.Mesh(track(new THREE.BoxGeometry(0.68, 0.09, 0.68)), deepCabinetMat);
    gramStandApron.position.y = 0.73;
    gramGroup.add(gramStandApron);

    const gramStandTrim = new THREE.Mesh(track(new THREE.BoxGeometry(0.79, 0.018, 0.79)), goldMat);
    gramStandTrim.position.y = 0.79;
    gramGroup.add(gramStandTrim);

    // Lower display shelf for vinyl record sleeves
    const gramShelf = new THREE.Mesh(track(new THREE.BoxGeometry(0.64, 0.036, 0.64)), darkWoodMat);
    gramShelf.position.y = 0.24;
    gramShelf.receiveShadow = true;
    gramGroup.add(gramShelf);

    // Vintage vinyl sleeve stack resting flat on lower shelf
    const sleeveColors = [0x3b1018, 0x1c2530, 0x2e2318];
    sleeveColors.forEach((sc, idx) => {
      const sleeve = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.36, 0.016, 0.36)),
        track(new THREE.MeshStandardMaterial({ color: sc, roughness: 0.75 }))
      );
      sleeve.position.set(-0.04, 0.268 + idx * 0.017, 0.02);
      sleeve.rotation.y = (idx - 1) * 0.14;
      gramGroup.add(sleeve);
    });

    // 4 turned tapered legs with square plinth feet seated strictly at y = 0 + brass ferrules
    const gLegGeo = track(new THREE.CylinderGeometry(0.036, 0.024, 0.71, 14));
    const gFootGeo = track(new THREE.BoxGeometry(0.075, 0.04, 0.075));
    const gFerruleGeo = track(new THREE.CylinderGeometry(0.03, 0.028, 0.03, 12));
    [
      [-0.31, -0.31],
      [0.31, -0.31],
      [-0.31, 0.31],
      [0.31, 0.31],
    ].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(gLegGeo, darkWoodMat);
      leg.position.set(lx, 0.395, lz);
      leg.castShadow = true;
      gramGroup.add(leg);
      const foot = new THREE.Mesh(gFootGeo, darkWoodMat);
      foot.position.set(lx, 0.02, lz);
      gramGroup.add(foot);
      const ferrule = new THREE.Mesh(gFerruleGeo, goldMat);
      ferrule.position.set(lx, 0.055, lz);
      gramGroup.add(ferrule);
    });

    // Detailed mahogany gramophone motor box resting flat on stand top (y = 0.83)
    const gramBaseMolding = new THREE.Mesh(track(new THREE.BoxGeometry(0.60, 0.03, 0.60)), darkWoodMat);
    gramBaseMolding.position.y = 0.845;
    gramGroup.add(gramBaseMolding);

    const gramBox = new THREE.Mesh(track(new THREE.BoxGeometry(0.54, 0.21, 0.54)), darkWoodMat);
    gramBox.position.y = 0.96;
    gramBox.castShadow = true;
    gramGroup.add(gramBox);

    const gramTopTrim = new THREE.Mesh(track(new THREE.BoxGeometry(0.57, 0.024, 0.57)), goldMat);
    gramTopTrim.position.y = 1.072;
    gramGroup.add(gramTopTrim);

    // Ornate brass front speed plaque
    const gramPlaque = new THREE.Mesh(track(new THREE.BoxGeometry(0.14, 0.06, 0.015)), goldMat);
    gramPlaque.position.set(0, 0.96, 0.275);
    gramGroup.add(gramPlaque);

    // Side brass wind-up crank handle with wooden grip knob
    const crankAxle = new THREE.Mesh(track(new THREE.CylinderGeometry(0.011, 0.011, 0.11, 10)), goldMat);
    crankAxle.rotation.z = Math.PI / 2;
    crankAxle.position.set(0.32, 0.95, 0.02);
    gramGroup.add(crankAxle);
    const crankArm = new THREE.Mesh(track(new THREE.BoxGeometry(0.018, 0.12, 0.018)), goldMat);
    crankArm.position.set(0.37, 0.90, 0.02);
    gramGroup.add(crankArm);
    const crankKnob = new THREE.Mesh(track(new THREE.CylinderGeometry(0.018, 0.016, 0.075, 10)), deepCabinetMat);
    crankKnob.rotation.z = Math.PI / 2;
    crankKnob.position.set(0.41, 0.85, 0.02);
    gramGroup.add(crankKnob);

    // Brass Turntable Platter + Green Felt + Spinning Black Vinyl Disc
    const platterRim = new THREE.Mesh(track(new THREE.CylinderGeometry(0.24, 0.24, 0.022, 32)), goldMat);
    platterRim.position.set(0, 1.095, 0.02);
    gramGroup.add(platterRim);

    const platterFelt = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.228, 0.228, 0.008, 32)),
      track(new THREE.MeshStandardMaterial({ color: 0x184227, roughness: 0.92 }))
    );
    platterFelt.position.set(0, 1.109, 0.02);
    gramGroup.add(platterFelt);

    const vinylGroup = new THREE.Group();
    vinylGroup.position.set(0, 1.119, 0.02);
    const vinylDisc = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.215, 0.215, 0.012, 32)),
      track(new THREE.MeshPhysicalMaterial({ color: 0x0b0b0c, roughness: 0.22, clearcoat: 0.95 }))
    );
    vinylGroup.add(vinylDisc);
    const vinylLabel = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.068, 0.068, 0.015, 24)),
      track(new THREE.MeshStandardMaterial({ color: 0x7c1c26, roughness: 0.4 }))
    );
    vinylGroup.add(vinylLabel);
    const spindle = new THREE.Mesh(track(new THREE.CylinderGeometry(0.01, 0.01, 0.045, 12)), goldMat);
    spindle.position.y = 0.02;
    vinylGroup.add(spindle);
    gramGroup.add(vinylGroup);

    const hornGlowMat = track(
      new THREE.MeshPhysicalMaterial({
        color: 0xd4af37,
        metalness: 0.94,
        roughness: 0.16,
        emissive: 0x9c7216,
        emissiveIntensity: 0.1,
        side: THREE.DoubleSide,
      })
    );

    // Cast brass rear mounting bracket supporting the curved tonearm & horn gooseneck
    const backBracket = new THREE.Mesh(track(new THREE.BoxGeometry(0.09, 0.20, 0.08)), hornGlowMat);
    backBracket.position.set(0, 1.16, -0.26);
    gramGroup.add(backBracket);

    // Curved brass tonearm + reproducer soundbox needle resting on vinyl
    const toneCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 1.24, -0.24),
      new THREE.Vector3(0.08, 1.21, -0.14),
      new THREE.Vector3(0.14, 1.17, -0.02),
      new THREE.Vector3(0.13, 1.14, 0.09),
    ]);
    const toneArm = new THREE.Mesh(
      track(new THREE.TubeGeometry(toneCurve, 18, 0.013, 10, false)),
      hornGlowMat
    );
    gramGroup.add(toneArm);
    const soundbox = new THREE.Mesh(track(new THREE.CylinderGeometry(0.032, 0.032, 0.018, 16)), hornGlowMat);
    soundbox.rotation.x = Math.PI / 2;
    soundbox.position.set(0.13, 1.145, 0.095);
    gramGroup.add(soundbox);

    // Sweeping Curved Brass Horn Gooseneck + Large Flared Morning-Glory Bell facing FORWARD (+Z)
    const gooseneckCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 1.22, -0.25),
      new THREE.Vector3(0, 1.44, -0.32),
      new THREE.Vector3(0, 1.66, -0.24),
      new THREE.Vector3(0, 1.72, -0.06),
    ]);
    const gooseneck = new THREE.Mesh(
      track(new THREE.TubeGeometry(gooseneckCurve, 22, 0.032, 14, false)),
      hornGlowMat
    );
    gooseneck.castShadow = true;
    gramGroup.add(gooseneck);

    // Curved flared antique brass horn bell (LatheGeometry, facing cleanly FORWARD into room!)
    const bellPoints: THREE.Vector2[] = [];
    for (let i = 0; i <= 14; i++) {
      const t = i / 14;
      const r = 0.032 + Math.pow(t, 2.15) * 0.34;
      const y = t * 0.56;
      bellPoints.push(new THREE.Vector2(r, y));
    }
    const hornBell = new THREE.Mesh(track(new THREE.LatheGeometry(bellPoints, 32)), hornGlowMat);
    hornBell.position.set(0, 1.71, -0.07);
    hornBell.rotation.x = Math.PI / 2 - 0.24; // Flared forward & gently angled upward
    hornBell.castShadow = true;
    gramGroup.add(hornBell);

    const hornRim = new THREE.Mesh(track(new THREE.TorusGeometry(0.372, 0.012, 10, 36)), goldMat);
    hornRim.position.set(0, 1.844, 0.474);
    hornRim.rotation.x = -0.24;
    gramGroup.add(hornRim);

    const notePtsGeo = track(new THREE.BufferGeometry());
    const noteCount = 14;
    const notePositions = new Float32Array(noteCount * 3);
    for (let i = 0; i < noteCount; i++) {
      notePositions[i * 3] = (Math.random() - 0.5) * 0.55;
      notePositions[i * 3 + 1] = 1.85 + (i / noteCount) * 0.95;
      notePositions[i * 3 + 2] = 0.35 + (Math.random() - 0.5) * 0.4;
    }
    notePtsGeo.setAttribute('position', new THREE.BufferAttribute(notePositions, 3));
    const notePtsMat = track(
      new THREE.PointsMaterial({
        color: 0xf4d572,
        size: 0.065,
        transparent: true,
        opacity: 0.0,
      })
    );
    const noteParticles = new THREE.Points(notePtsGeo, notePtsMat);
    gramGroup.add(noteParticles);

    const gramHit = new THREE.Mesh(
      track(new THREE.BoxGeometry(1.05, 2.05, 1.15)),
      track(new THREE.MeshBasicMaterial({ visible: false }))
    );
    gramHit.position.set(0, 1.05, 0.06);
    gramHit.userData = { action: 'gramophone' };
    clickables.push(gramHit);
    gramGroup.add(gramHit);
    scene.add(gramGroup);

    // RIGHT SIDE: LUXURIOUS BURGUNDY VELVET CHESTERFIELD / ROYAL COUCH
    makeContactShadow(1.75, 2.9, 3.82, 0.008, -2.1);
    const couchGroup = new THREE.Group();
    const royalVelvetMat = track(
      new THREE.MeshPhysicalMaterial({
        color: 0x4b0a16,
        roughness: 0.84,
        metalness: 0.03,
        sheen: 0.82,
        sheenRoughness: 0.52,
        sheenColor: new THREE.Color(0xa62a42),
      })
    );
    const tuftRecessMat = track(
      new THREE.MeshStandardMaterial({ color: 0x22040a, roughness: 0.92, metalness: 0.04 })
    );

    // 4 Turned Gold Legs seated flush at y = 0 (height 0.15)
    const turnedLegPts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.034, 0.0),
      new THREE.Vector2(0.038, 0.025),
      new THREE.Vector2(0.028, 0.055),
      new THREE.Vector2(0.052, 0.09),
      new THREE.Vector2(0.04, 0.125),
      new THREE.Vector2(0.056, 0.15),
      new THREE.Vector2(0.0, 0.15),
    ];
    const goldLegGeo = track(new THREE.LatheGeometry(turnedLegPts, 16));
    [
      [3.32, -3.22],
      [4.30, -3.22],
      [3.32, -0.98],
      [4.30, -0.98],
      [3.81, -2.1],
    ].forEach(([fx, fz]) => {
      const leg = new THREE.Mesh(goldLegGeo, goldMat);
      leg.position.set(fx, 0, fz);
      leg.castShadow = true;
      couchGroup.add(leg);
    });

    // Mahogany + Gold-Trimmed Plinth Base
    const couchBase = new THREE.Mesh(track(new THREE.BoxGeometry(1.12, 0.14, 2.46)), darkWoodMat);
    couchBase.position.set(3.82, 0.22, -2.1);
    couchBase.castShadow = true;
    couchBase.receiveShadow = true;
    couchGroup.add(couchBase);

    const baseGoldTrim = new THREE.Mesh(track(new THREE.BoxGeometry(1.15, 0.022, 2.49)), goldMat);
    baseGoldTrim.position.set(3.82, 0.16, -2.1);
    couchGroup.add(baseGoldTrim);

    // Lower velvet front apron with antique brass nailhead trim
    const frontApron = new THREE.Mesh(track(new THREE.BoxGeometry(0.14, 0.12, 2.18)), royalVelvetMat);
    frontApron.position.set(3.32, 0.26, -2.1);
    couchGroup.add(frontApron);

    const studGeo = track(new THREE.SphereGeometry(0.011, 8, 6));
    for (let sz = -3.14; sz <= -1.06; sz += 0.095) {
      const stud = new THREE.Mesh(studGeo, goldMat);
      stud.position.set(3.252, 0.225, sz);
      couchGroup.add(stud);
    }

    // 3 Plush Rounded Velvet Seat Cushions + Gold Piping Accents
    [-2.80, -2.10, -1.40].forEach((cz) => {
      const cushBody = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.84, 0.17, 0.67)),
        royalVelvetMat
      );
      cushBody.position.set(3.73, 0.375, cz);
      cushBody.castShadow = true;
      cushBody.receiveShadow = true;
      couchGroup.add(cushBody);

      const cushRollFront = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.085, 0.085, 0.67, 16)),
        royalVelvetMat
      );
      cushRollFront.rotation.x = Math.PI / 2;
      cushRollFront.position.set(3.31, 0.375, cz);
      cushRollFront.castShadow = true;
      couchGroup.add(cushRollFront);

      const cushTopDome = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.79, 0.036, 0.62)),
        royalVelvetMat
      );
      cushTopDome.position.set(3.73, 0.465, cz);
      couchGroup.add(cushTopDome);
    });

    // High Diamond-Tufted Chesterfield Backrest
    const backCore = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.26, 0.84, 2.38)),
      royalVelvetMat
    );
    backCore.position.set(4.24, 0.69, -2.1);
    backCore.castShadow = true;
    couchGroup.add(backCore);

    // Rounded thick velvet top crest rail running full width
    const backTopRoll = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.145, 0.145, 2.46, 20)),
      royalVelvetMat
    );
    backTopRoll.rotation.x = Math.PI / 2;
    backTopRoll.position.set(4.24, 1.07, -2.1);
    backTopRoll.castShadow = true;
    couchGroup.add(backTopRoll);

    // Decorative gold top crest strip centered behind back roll
    const backGoldBar = new THREE.Mesh(track(new THREE.BoxGeometry(0.03, 0.035, 1.2)), goldMat);
    backGoldBar.position.set(4.24, 1.215, -2.1);
    couchGroup.add(backGoldBar);

    // Diamond-tufted velvet puffs, recessed dimples & buttons on backrest front face
    const puffGeo = track(new THREE.OctahedronGeometry(0.11, 1));
    const dimpleGeo = track(new THREE.CylinderGeometry(0.022, 0.016, 0.022, 10));
    const btnGeo = track(new THREE.SphereGeometry(0.014, 8, 8));
    const tuftRows = [
      { y: 0.94, count: 9, zStart: -3.02, zStep: 0.23 },
      { y: 0.77, count: 8, zStart: -2.905, zStep: 0.23 },
      { y: 0.60, count: 9, zStart: -3.02, zStep: 0.23 },
    ];
    tuftRows.forEach((row) => {
      for (let i = 0; i < row.count; i++) {
        const tz = row.zStart + i * row.zStep;
        const dimple = new THREE.Mesh(dimpleGeo, tuftRecessMat);
        dimple.rotation.z = Math.PI / 2;
        dimple.position.set(4.115, row.y, tz);
        couchGroup.add(dimple);

        const btn = new THREE.Mesh(btnGeo, goldMat);
        btn.position.set(4.104, row.y, tz);
        couchGroup.add(btn);

        if (i < row.count - 1) {
          const puff = new THREE.Mesh(puffGeo, royalVelvetMat);
          puff.scale.set(0.45, 0.85, 0.98);
          puff.position.set(4.108, row.y, tz + row.zStep / 2);
          couchGroup.add(puff);
        }
      }
    });

    // Lush Rolled Chesterfield Arms with Gold Nailhead Stud Rings
    [-3.24, -0.96].forEach((az) => {
      const armBaseWall = new THREE.Mesh(
        track(new THREE.BoxGeometry(1.06, 0.56, 0.22)),
        royalVelvetMat
      );
      armBaseWall.position.set(3.81, 0.52, az);
      armBaseWall.castShadow = true;
      couchGroup.add(armBaseWall);

      const armRoll = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.155, 0.155, 1.08, 22)),
        royalVelvetMat
      );
      armRoll.rotation.z = Math.PI / 2;
      armRoll.position.set(3.81, 0.78, az);
      armRoll.castShadow = true;
      couchGroup.add(armRoll);

      // Gold nailhead arc framing the front face of each rolled arm
      const capCenterZ = az;
      for (let ai = 0; ai < 11; ai++) {
        const theta = -0.2 + (ai / 10) * (Math.PI + 0.4);
        const stud = new THREE.Mesh(studGeo, goldMat);
        stud.position.set(
          3.268,
          0.78 + Math.sin(theta) * 0.145,
          capCenterZ + Math.cos(theta) * 0.145
        );
        couchGroup.add(stud);
      }
      // Vertical stud line down front arm edge
      for (let sy = 0.30; sy <= 0.66; sy += 0.09) {
        const vStud = new THREE.Mesh(studGeo, goldMat);
        vStud.position.set(3.268, sy, az + (az < -2 ? -0.10 : 0.10));
        couchGroup.add(vStud);
      }
    });

    // Two Royal Velvet Bolster Pillows with Gold Braid Rings & Tassels
    const bolsterGeo = track(new THREE.CylinderGeometry(0.115, 0.115, 0.58, 18));
    const braidGeo = track(new THREE.TorusGeometry(0.116, 0.012, 8, 20));
    const tasselGeo = track(new THREE.ConeGeometry(0.026, 0.075, 10));
    [
      { z: -2.93, rotY: 0.16 },
      { z: -1.27, rotY: -0.16 },
    ].forEach(({ z, rotY }) => {
      const bGroup = new THREE.Group();
      bGroup.position.set(3.76, 0.56, z);
      bGroup.rotation.y = rotY;
      const bBody = new THREE.Mesh(bolsterGeo, royalVelvetMat);
      bBody.rotation.z = Math.PI / 2;
      bBody.castShadow = true;
      bGroup.add(bBody);
      [-0.24, 0.24].forEach((bx) => {
        const braid = new THREE.Mesh(braidGeo, goldMat);
        braid.rotation.y = Math.PI / 2;
        braid.position.set(bx, 0, 0);
        bGroup.add(braid);
        const capBtn = new THREE.Mesh(btnGeo, goldMat);
        capBtn.position.set(bx > 0 ? bx + 0.055 : bx - 0.055, 0, 0);
        bGroup.add(capBtn);
        const tassel = new THREE.Mesh(tasselGeo, goldMat);
        tassel.position.set(bx > 0 ? bx + 0.07 : bx - 0.07, -0.055, 0);
        bGroup.add(tassel);
      });
      couchGroup.add(bGroup);
    });
    scene.add(couchGroup);

    // RIGHT SIDE: GROUNDED DRAWING DESK + STOOL + WRITING PROPS
    makeContactShadow(2.25, 2.45, 3.45, 0.008, 0.55);
    const deskGroup = new THREE.Group();

    const deskTop = new THREE.Mesh(track(new THREE.BoxGeometry(1.42, 0.09, 1.94)), darkWoodMat);
    deskTop.position.set(3.6, 0.82, 0.55);
    deskTop.castShadow = true;
    deskTop.receiveShadow = true;
    deskGroup.add(deskTop);

    const deskApron = new THREE.Mesh(track(new THREE.BoxGeometry(1.22, 0.13, 1.72)), deepCabinetMat);
    deskApron.position.set(3.6, 0.71, 0.55);
    deskGroup.add(deskApron);

    // VISIBLE SLIDING PRIVATE DRAWER facing the chair/stool (-X side of desk) with Gold "W" Handle!
    const deskDrawerGroup = new THREE.Group();
    deskDrawerGroup.name = 'desk-private-drawer';
    const drawerBaseX = 0;
    deskDrawerGroup.position.set(drawerBaseX, 0, 0);

    // Drawer recessed wooden box body that glides outward when opened
    const drawerBox = new THREE.Mesh(track(new THREE.BoxGeometry(0.56, 0.095, 0.96)), darkWoodMat);
    drawerBox.position.set(3.26, 0.708, 0.55);
    deskDrawerGroup.add(drawerBox);

    // Visible raised carved drawer front face on -X side of desk apron facing chair
    const drawerFront = new THREE.Mesh(track(new THREE.BoxGeometry(0.036, 0.116, 1.04)), darkWoodMat);
    drawerFront.position.set(2.976, 0.71, 0.55);
    drawerFront.castShadow = true;
    deskDrawerGroup.add(drawerFront);

    const drawerGoldBorder = new THREE.Mesh(track(new THREE.BoxGeometry(0.04, 0.10, 0.98)), goldMat);
    drawerGoldBorder.position.set(2.972, 0.71, 0.55);
    deskDrawerGroup.add(drawerGoldBorder);

    const drawerInnerPanel = new THREE.Mesh(track(new THREE.BoxGeometry(0.042, 0.084, 0.94)), deepCabinetMat);
    drawerInnerPanel.position.set(2.970, 0.71, 0.55);
    deskDrawerGroup.add(drawerInnerPanel);

    // Sculpted 3D GOLD "W" HANDLE centered on drawer front facing chair (-X)
    const wHandleGroup = new THREE.Group();
    wHandleGroup.name = 'desk-drawer-w-handle';
    wHandleGroup.position.set(2.922, 0.71, 0.55);

    const wHandleMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xe5bf46,
        emissive: 0x70530a,
        emissiveIntensity: 0.25,
        metalness: 0.95,
        roughness: 0.18,
      })
    );
    // Two gold standoff mounts attaching the W handle firmly to the drawer front
    [-0.085, 0.085].forEach((sz) => {
      const mount = new THREE.Mesh(track(new THREE.CylinderGeometry(0.011, 0.011, 0.042, 10)), wHandleMat);
      mount.rotation.z = Math.PI / 2;
      mount.position.set(0.021, 0.008, sz);
      wHandleGroup.add(mount);
    });
    // 4 crisp strokes forming the bold letter "W" in YZ plane facing -X
    const wBarGeo = track(new THREE.BoxGeometry(0.018, 0.072, 0.018));
    (
      [
        [0.068, 0.26],
        [0.024, -0.26],
        [-0.024, 0.26],
        [-0.068, -0.26],
      ] as Array<[number, number]>
    ).forEach(([wz, rotX]) => {
      const stroke = new THREE.Mesh(wBarGeo, wHandleMat);
      stroke.position.set(0, 0, wz);
      stroke.rotation.x = rotX;
      wHandleGroup.add(stroke);
    });

    // Dedicated clickable hitbox strictly on the Gold W Handle (tapping table or desk does NOT open drawer!)
    const wHandleHit = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.14, 0.18, 0.34)),
      track(new THREE.MeshBasicMaterial({ visible: false }))
    );
    wHandleHit.position.set(0, 0, 0);
    wHandleHit.userData = { action: 'secret-drawer' };
    wHandleGroup.add(wHandleHit);
    clickables.push(wHandleHit);

    deskDrawerGroup.add(wHandleGroup);
    deskGroup.add(deskDrawerGroup);

    // 4 Full Grounded Desk Legs with Square Plinth Feet flush on y = 0 + Brass Ferrules + Stretchers
    const deskLegGeo = track(new THREE.CylinderGeometry(0.055, 0.04, 0.72, 14));
    const deskFootGeo = track(new THREE.BoxGeometry(0.12, 0.05, 0.12));
    [
      [3.04, -0.25],
      [4.16, -0.25],
      [3.04, 1.35],
      [4.16, 1.35],
    ].forEach(([dx, dz]) => {
      const leg = new THREE.Mesh(deskLegGeo, darkWoodMat);
      leg.position.set(dx, 0.41, dz);
      leg.castShadow = true;
      deskGroup.add(leg);

      const foot = new THREE.Mesh(deskFootGeo, darkWoodMat);
      foot.position.set(dx, 0.025, dz);
      deskGroup.add(foot);

      const cuff = new THREE.Mesh(track(new THREE.CylinderGeometry(0.048, 0.048, 0.035, 12)), goldMat);
      cuff.position.set(dx, 0.068, dz);
      deskGroup.add(cuff);
    });

    // Desk H-stretchers
    [-0.25, 1.35].forEach((sz) => {
      const bar = new THREE.Mesh(track(new THREE.BoxGeometry(1.12, 0.045, 0.05)), darkWoodMat);
      bar.position.set(3.6, 0.16, sz);
      deskGroup.add(bar);
    });
    const deskLongBar = new THREE.Mesh(track(new THREE.BoxGeometry(0.05, 0.045, 1.6)), darkWoodMat);
    deskLongBar.position.set(3.85, 0.16, 0.55);
    deskGroup.add(deskLongBar);

    // Parchment, Brass Candle-stand, Ink Bottle & Quill/Pen on Desk
    const parchmentPaper = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.68, 0.015, 0.92)),
      track(new THREE.MeshStandardMaterial({ color: 0xf2ead9, roughness: 0.92 }))
    );
    parchmentPaper.position.set(3.48, 0.873, 0.55);
    deskGroup.add(parchmentPaper);

    const deskInkwell = new THREE.Mesh(track(new THREE.CylinderGeometry(0.06, 0.07, 0.09, 12)), goldMat);
    deskInkwell.position.set(3.84, 0.91, 0.08);
    deskGroup.add(deskInkwell);

    const deskFeatherTex = track(createFeatherQuillTexture());
    const deskQuillGroup = new THREE.Group();
    deskQuillGroup.position.set(3.52, 0.892, 0.42);
    deskQuillGroup.rotation.set(0, 0.45, Math.PI / 2 - 0.08);
    const dqShaft = new THREE.Mesh(track(new THREE.CylinderGeometry(0.003, 0.006, 0.30, 8)), track(new THREE.MeshStandardMaterial({ color: 0xf4ecdc, roughness: 0.4 })));
    deskQuillGroup.add(dqShaft);
    const dqVane = new THREE.Mesh(
      track(new THREE.PlaneGeometry(0.088, 0.24)),
      track(new THREE.MeshStandardMaterial({ map: deskFeatherTex, alphaTest: 0.22, transparent: true, roughness: 0.85, side: THREE.DoubleSide }))
    );
    dqVane.position.set(0, 0.06, 0);
    dqVane.rotation.y = Math.PI / 2;
    deskQuillGroup.add(dqVane);
    deskGroup.add(deskQuillGroup);

    const deskCandleDish = new THREE.Mesh(track(new THREE.CylinderGeometry(0.09, 0.1, 0.025, 16)), goldMat);
    deskCandleDish.position.set(3.88, 0.88, 1.15);
    deskGroup.add(deskCandleDish);
    const deskCandleWax = new THREE.Mesh(track(new THREE.CylinderGeometry(0.03, 0.035, 0.18, 12)), waxMat);
    deskCandleWax.position.set(3.88, 0.98, 1.15);
    deskGroup.add(deskCandleWax);
    const deskCandleFlame = new THREE.Mesh(track(new THREE.ConeGeometry(0.022, 0.06, 8)), flameMat);
    deskCandleFlame.position.set(3.88, 1.1, 1.15);
    deskGroup.add(deskCandleFlame);
    flameMeshes.push(deskCandleFlame);

    // Grounded Wooden Writing Stool tucked by the Desk (flush at y = 0)
    const stoolX = 2.66;
    const stoolZ = 0.55;
    const stoolSeat = new THREE.Mesh(track(new THREE.CylinderGeometry(0.24, 0.25, 0.06, 18)), darkWoodMat);
    stoolSeat.position.set(stoolX, 0.46, stoolZ);
    deskGroup.add(stoolSeat);
    const stoolCushion = new THREE.Mesh(track(new THREE.CylinderGeometry(0.22, 0.23, 0.05, 18)), leatherMat);
    stoolCushion.position.set(stoolX, 0.51, stoolZ);
    deskGroup.add(stoolCushion);
    const stoolLegGeo = track(new THREE.CylinderGeometry(0.028, 0.022, 0.45, 10));
    [
      [-0.14, -0.14],
      [0.14, -0.14],
      [-0.14, 0.14],
      [0.14, 0.14],
    ].forEach(([ox, oz]) => {
      const sLeg = new THREE.Mesh(stoolLegGeo, darkWoodMat);
      sLeg.position.set(stoolX + ox, 0.225, stoolZ + oz);
      deskGroup.add(sLeg);
    });

    // Desk click hitbox strictly covers the parchment writing area so it NEVER blocks the gold W drawer handle below OR McLaren on the front desk corner
    const deskHit = new THREE.Mesh(
      track(new THREE.BoxGeometry(1.42, 0.36, 1.32)),
      track(new THREE.MeshBasicMaterial({ visible: false }))
    );
    deskHit.position.set(3.6, 1.02, 0.82);
    deskHit.userData = { action: 'desk' };
    clickables.push(deskHit);
    deskGroup.add(deskHit);
    scene.add(deskGroup);

    // LEFT WALL (QUIET ZONE, AWAY FROM BAR + BELLS): PLAYABLE 88-KEY BLACK GRAND PIANO
    const pianoStatueAniso = Math.min(renderer.capabilities.getMaxAnisotropy?.() || 4, 8);
    makeContactShadow(2.8, 2.0, -3.85, 0.008, 3.60);
    const pianoAsm = buildGrandPianoMesh(pianoStatueAniso);
    pianoAsm.group.position.set(-3.85, 0, 3.60);
    pianoAsm.group.rotation.y = -Math.PI / 2; // Keyboard & bench face +X into the room
    clickables.push(pianoAsm.hitMesh);
    scene.add(pianoAsm.group);

    // NEXT TO BOOKSHELF (EMPTY SPACE): ROMAN LADY / ANGEL STATUE WITH VIOLIN
    makeContactShadow(1.3, 1.3, 3.18, 0.008, -4.38);
    const statueAsm = buildViolinStatueMesh(pianoStatueAniso);
    statueAsm.group.position.set(3.18, 0, -4.38);
    statueAsm.group.rotation.y = -0.32;
    clickables.push(statueAsm.hitMesh);
    scene.add(statueAsm.group);

    // WRITER'S TABLE: BLACK BACCARA ROSE INK SCENE, CIGAR, WHISKEY, LATIN BOOK & CHAIR
    const writersSceneAsm = buildWritersTableScene();
    writersSceneAsm.group.traverse((obj) => {
      if (obj.userData?.action === 'book') {
        clickables.push(obj as THREE.Mesh);
      }
    });
    scene.add(writersSceneAsm.group);

    // MAZDA MIATA MX-5 ND ON OPEN RIGHT END OF MAIN TABLE (where McLaren was!)
    const miataAsm = buildMiataMesh({ scale: 0.138, withLightCones: false, hitTagPrefix: 'den-miata' });
    miataAsm.group.position.set(1.5, 0.945, 0.08);
    miataAsm.group.rotation.y = -0.22;
    clickables.push(
      miataAsm.roofHit,
      miataAsm.leftDoorHit,
      miataAsm.rightDoorHit,
      ...miataAsm.headlightsHit.children,
      miataAsm.hitBox
    );
    scene.add(miataAsm.group);

    // McLAREN 720S MOVED OFF MAIN TABLE -> ONTO DRAWING DESK (front-left corner, clear of parchment & inkwell)
    const mclarenAsm = buildMcLarenMesh({ scale: 0.105, withLightCones: false });
    mclarenAsm.group.position.set(3.38, 0.867, -0.14);
    mclarenAsm.group.rotation.y = -Math.PI * 0.36;
    clickables.push(
      mclarenAsm.roofHit,
      mclarenAsm.leftDoorHit,
      mclarenAsm.rightDoorHit,
      ...mclarenAsm.headlightsHit.children,
      mclarenAsm.hitBox
    );
    scene.add(mclarenAsm.group);

    // TOOTHLESS (RESTORED SHOWROOM GLOSS BLACK MAZDA 6) ON CIGAR LOUNGE TABLE BESIDE CIGAR HUMIDOR BOX
    const toothlessTableShadow = makeContactShadow(0.24, 0.48, 2.47, 0.481, -1.60);
    toothlessTableShadow.rotation.order = 'YXZ';
    toothlessTableShadow.rotation.y = -Math.PI * 0.40;
    const toothlessAsm = buildToothlessMesh({ scale: 0.088, withLightCones: false, hitTagPrefix: 'den-toothless' });
    toothlessAsm.group.position.set(2.47, 0.48, -1.60);
    toothlessAsm.group.rotation.y = -Math.PI * 0.40;
    clickables.push(
      toothlessAsm.leftDoorHit,
      toothlessAsm.rightDoorHit,
      toothlessAsm.bonnetHit,
      toothlessAsm.bootHit,
      ...toothlessAsm.headlightsHit.children,
      toothlessAsm.hitBox
    );
    scene.add(toothlessAsm.group);

    const lastCarTalkId: Record<CarId, number> = {
      miata: universalCarAudioEngine.getSnapshot().cars.miata.talkPulseId,
      mclaren: universalCarAudioEngine.getSnapshot().cars.mclaren.talkPulseId,
      toothless: universalCarAudioEngine.getSnapshot().cars.toothless.talkPulseId,
    };

    // ANCIENT TOME GUESTBOOK STAND (left quiet zone beside Piano — Piano + Guestbook together)
    makeContactShadow(0.92, 0.82, -3.65, 0.008, 2.05);
    const guestbookAsm = buildGuestbookStand();
    guestbookAsm.group.position.set(-3.65, 0, 2.05);
    guestbookAsm.group.rotation.y = Math.PI / 2;
    clickables.push(guestbookAsm.hitMesh);
    clickables.push(doorPanel, groundsPlaque);
    scene.add(guestbookAsm.group);

    // CIGAR LOUNGE (Coffee Table + Humidor untouched) & RUM SECTION / MINI BAR (Drawing Table right wall beside Bells)
    makeContactShadow(0.86, 1.62, 2.46, 0.008, -2.12);
    makeContactShadow(0.92, 1.82, 4.85, 0.008, 4.10);
    const cigarLoungeAsm = buildCigarLounge();
    cigarLoungeAsm.setDarkGothic(themeRef.current === 'dark-gothic');
    clickables.push(...cigarLoungeAsm.clickables);
    scene.add(cigarLoungeAsm.loungeTableGroup);
    scene.add(cigarLoungeAsm.miniBarGroup);
    cigarLoungeRef.current = cigarLoungeAsm;

    // BELLS OF VELUMIRATIO 3D CABINET (Drawing Table right wall beside Bar, facing -X, dedicated spotlight, clear front)
    makeContactShadow(0.86, 1.12, 4.96, 0.008, 2.66);
    const bellsAsm = buildBellsCabinet(loadLocalConfig());
    bellsAsm.setDarkGothic(themeRef.current === 'dark-gothic');
    clickables.push(bellsAsm.hitMesh);
    scene.add(bellsAsm.group);
    bellsCabinetRef.current = bellsAsm;

    const bellsSpot = new THREE.SpotLight(0xffe7b3, 12, 9.5, Math.PI / 5.2, 0.55, 1.4);
    bellsSpot.position.set(3.35, 4.25, 2.66);
    bellsSpot.target.position.set(5.00, 1.48, 2.66);
    scene.add(bellsSpot, bellsSpot.target);

    // SEASONAL GIFT TREE(S) — Zone 1: Back-left corner by window, compact footprint, clear of walkway
    const seasonalGroup = new THREE.Group();
    scene.add(seasonalGroup);
    seasonalTreeGroupRef.current = seasonalGroup;
    seasonalTreeClickablesRef.current = clickables;

    const rebuildInlineTrees = () => {
      seasonalTreeAsmsRef.current.forEach((asm) => {
        const idx = clickables.indexOf(asm.hitMesh);
        if (idx >= 0) clickables.splice(idx, 1);
        asm.artHitMeshes.forEach((mesh) => {
          const aIdx = clickables.indexOf(mesh);
          if (aIdx >= 0) clickables.splice(aIdx, 1);
        });
        if (asm.birthdayPresentHitMesh) {
          const pIdx = clickables.indexOf(asm.birthdayPresentHitMesh);
          if (pIdx >= 0) clickables.splice(pIdx, 1);
        }
        seasonalGroup.remove(asm.group);
        asm.dispose();
      });
      seasonalTreeAsmsRef.current = [];

      const adminUnlocked = Boolean(isAdminRef.current);
      const items = visibleSeasonalTreesRef.current.slice(0, 2);
      items.forEach((item) => {
        const asm = buildGiftTreeMesh(item.tree, {
          giftCount: item.wrappings.length,
          wrappings: item.wrappings,
          unlocked: item.unlocked,
          scale: items.length > 1 ? 0.58 : 0.66,
          compact: true,
          isAdmin: adminUnlocked,
          artworks: adminUnlocked ? VIRESH_ARTWORKS : [],
        });
        // Christmas = Back-left corner by window; Birthday = Back-right corner (>9m apart, never overlapping or in middle)
        if (item.event.type === 'christmas') {
          asm.group.position.set(-4.55, 0, -1.85);
        } else {
          asm.group.position.set(4.55, 0, -4.35);
        }
        asm.hitMesh.userData = { action: 'seasonal-tree', eventId: item.event.id };
        seasonalGroup.add(asm.group);
        clickables.push(asm.hitMesh);
        if (adminUnlocked) {
          asm.artHitMeshes.forEach((mesh) => clickables.push(mesh));
          if (asm.birthdayPresentHitMesh) {
            clickables.push(asm.birthdayPresentHitMesh);
          }
        }
        seasonalTreeAsmsRef.current.push(asm);
      });
    };
    rebuildInlineTrees();
    seasonalGroup.userData.rebuild = rebuildInlineTrees;

    // Avoid blocking main thread with synchronous full-scene shader pre-compilation on mount;
    // WebGL compiles visible shaders naturally on the first animation frame.

    // KEYBOARD MOVEMENT (WASD / Arrows)
    const keysDown = new Set<string>();
    const clearAllInputs = () => {
      keysDown.clear();
      moveInputRef.current.forward = 0;
      moveInputRef.current.strafe = 0;
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      keysDown.add(e.key.toLowerCase());
      desiredPresetRef.current = null;
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysDown.delete(e.key.toLowerCase());
    };
    const onWindowBlur = () => {
      clearAllInputs();
    };
    const onVisibilityChange = () => {
      if (document.hidden) clearAllInputs();
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onWindowBlur);
    document.addEventListener('visibilitychange', onVisibilityChange);

    // CUSTOM 360° LOOK + PINCH/WHEEL WALK + RAYCAST CLICK HANDLERS
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const activePointers = new Map<number, { x: number; y: number }>();
    let isDraggingLook = false;
    let dragPointerId: number | null = null;
    let lastDragX = 0;
    let lastDragY = 0;
    let downX = 0;
    let downY = 0;
    let lastPinchDist = 0;
    let lastHoverRaycast = 0;
    const _pinchFwd = new THREE.Vector3();
    const _wheelFwd = new THREE.Vector3();

    const updateHover = (clientX: number, clientY: number) => {
      const now = performance.now();
      if (now - lastHoverRaycast < 45) return;
      lastHoverRaycast = now;

      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const wHits = raycaster.intersectObject(wHandleHit, false);
      if (wHits.length > 0) {
        wHandleMat.emissiveIntensity = 0.85;
        renderer.domElement.style.cursor = 'pointer';
        return;
      }
      wHandleMat.emissiveIntensity = 0.25;
      const bookHits = raycaster.intersectObjects(
        interactiveBooks.map((b) => b.hitMesh),
        false
      );
      if (bookHits.length > 0) {
        const bk = bookHits[0].object.userData.book as LibraryBook;
        if (hoveredBookIdRef.current !== bk.id) {
          hoveredBookIdRef.current = bk.id;
          setHoveredBook(bk);
        }
        renderer.domElement.style.cursor = 'pointer';
      } else {
        if (hoveredBookIdRef.current !== null) {
          hoveredBookIdRef.current = null;
          setHoveredBook(null);
        }
        renderer.domElement.style.cursor = 'grab';
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      try {
        renderer.domElement.setPointerCapture(e.pointerId);
      } catch {
        // Ignore if capture unsupported
      }

      if (activePointers.size === 1) {
        isDraggingLook = true;
        dragPointerId = e.pointerId;
        downX = e.clientX;
        downY = e.clientY;
        lastDragX = e.clientX;
        lastDragY = e.clientY;
      } else if (activePointers.size === 2) {
        isDraggingLook = false;
        dragPointerId = null;
        const pts = Array.from(activePointers.values());
        lastPinchDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (activePointers.has(e.pointerId)) {
        activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      }

      if (activePointers.size === 2) {
        desiredPresetRef.current = null;
        const pts = Array.from(activePointers.values());
        const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        const delta = dist - lastPinchDist;
        lastPinchDist = dist;
        if (Math.abs(delta) > 0.5) {
          _pinchFwd.set(0, 0, -1).applyEuler(camera.rotation);
          _pinchFwd.y = 0;
          if (_pinchFwd.lengthSq() > 0.001) _pinchFwd.normalize();
          camera.position.addScaledVector(_pinchFwd, delta * 0.015);
          clampAndCollideRoom(camera.position);
          if (lookModeRef.current === 'orbit') {
            orbitRadius = THREE.MathUtils.clamp(orbitRadius - delta * 0.012, 1.3, 5.2);
          }
        }
        return;
      }

      if (isDraggingLook && e.pointerId === dragPointerId && activePointers.size === 1) {
        const dx = e.clientX - lastDragX;
        const dy = e.clientY - lastDragY;
        lastDragX = e.clientX;
        lastDragY = e.clientY;
        if (Math.abs(dx) + Math.abs(dy) > 0.5) {
          desiredPresetRef.current = null;
          const sensitivity = 0.0048;
          targetYaw += dx * sensitivity;
          const pitchMin = lookModeRef.current === 'orbit' ? -0.82 : -1.05;
          const pitchMax = lookModeRef.current === 'orbit' ? 0.72 : 1.05;
          targetPitch = THREE.MathUtils.clamp(targetPitch + dy * sensitivity, pitchMin, pitchMax);
        }
      } else if (e.pointerType === 'mouse' || e.pointerType === 'pen') {
        updateHover(e.clientX, e.clientY);
      }
    };

    const releasePointer = (e: PointerEvent) => {
      activePointers.delete(e.pointerId);
      try {
        if (renderer.domElement.hasPointerCapture(e.pointerId)) {
          renderer.domElement.releasePointerCapture(e.pointerId);
        }
      } catch {
        // Ignore
      }
    };

    const onPointerCancel = (e: PointerEvent) => {
      releasePointer(e);
      if (e.pointerId === dragPointerId) {
        isDraggingLook = false;
        dragPointerId = null;
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      const wasTracked = isDraggingLook && e.pointerId === dragPointerId;
      releasePointer(e);
      if (e.pointerId === dragPointerId) {
        isDraggingLook = false;
        dragPointerId = null;
      }

      if (!wasTracked) return;
      const dist = Math.hypot(e.clientX - downX, e.clientY - downY);
      if (dist > 9) return;

      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      raycaster.setFromCamera(pointer, camera);
      const rawHits = raycaster.intersectObjects(clickables, false);
      const hits = rawHits.filter((h) => {
        const act = h.object.userData?.action;
        if (
          act === 'memorial-photo' ||
          act === 'birthday-art' ||
          act === 'birthday-present' ||
          act === 'wavelord-poetry'
        ) {
          return isAdminRef.current;
        }
        return true;
      });
      if (hits.length > 0) {
        // Prioritize explicit gold W handle, lounge items, birthday artwork ornaments/present, and car interactive parts
        const drawerHit = hits.find((h) => h.object.userData?.action === 'secret-drawer');
        const birthdayArtHit = isAdminRef.current
          ? hits.find((h) => h.object.userData?.action === 'birthday-art')
          : undefined;
        const birthdayPresentHit = isAdminRef.current
          ? hits.find((h) => h.object.userData?.action === 'birthday-present')
          : undefined;
        const humidorCurrentlyOpen = cigarLoungeAsm.isHumidorOpen();
        const loungeItemHit = hits.find((h) => {
          const act = h.object.userData?.action;
          return (
            (humidorCurrentlyOpen && act === 'lounge-cigar') ||
            act === 'lounge-cutter' ||
            act === 'lounge-bottle'
          );
        });
        const loungeHumidorHit = hits.find((h) => h.object.userData?.action === 'lounge-humidor');
        const bellsHit = hits.find((h) => h.object.userData?.action === 'bells-cabinet');
        const carPartHit = hits.find((h) => {
          const act = h.object.userData?.action;
          return (
            act === 'car-roof' ||
            act === 'car-door' ||
            act === 'car-headlights' ||
            act === 'car-bonnet' ||
            act === 'car-boot'
          );
        });
        const carOpenHit = hits.find((h) => h.object.userData?.action === 'car-open');
        const data = (
          drawerHit ??
          birthdayArtHit ??
          birthdayPresentHit ??
          bellsHit ??
          loungeItemHit ??
          loungeHumidorHit ??
          carPartHit ??
          carOpenHit ??
          hits[0]
        ).object.userData;
        if (data.action === 'book' && data.book) {
          const bk = data.book as LibraryBook;
          hoveredBookIdRef.current = bk.id;
          pullingBookIdRef.current = bk.id;
          desiredPresetRef.current = null;
          setHoveredBook(bk);
          setPullingBook(bk);
          setActiveZone('bookshelf');
          setDeskPromptOpen(false);
          addDebugLog('info', 'VirtualDen3D', `Pulling folio off shelf: ${bk.title}`);

          if (pullTimerRef.current) clearTimeout(pullTimerRef.current);
          pullTimerRef.current = window.setTimeout(() => {
            pullingBookIdRef.current = null;
            setPullingBook(null);
            callbacksRef.current.onOpenBookshelf(bk.id);
          }, 760);
        } else if (data.action === 'pen' && data.pen) {
          setSelectedTablePen(data.pen);
          setDeskPromptOpen(false);
          setActiveZone('table');
          desiredPresetRef.current = 'table';
          addDebugLog('info', 'VirtualDen3D', `Selected pen on table: ${data.pen.name}`);
        } else if (data.action === 'bookshelf') {
          setSelectedTablePen(null);
          setDeskPromptOpen(false);
          setActiveZone('bookshelf');
          desiredPresetRef.current = 'bookshelf';
        } else if (data.action === 'desk') {
          setSelectedTablePen(null);
          setActiveZone('desk');
          desiredPresetRef.current = 'desk';
          setDeskPromptOpen(true);
        } else if (data.action === 'gramophone') {
          setSelectedTablePen(null);
          setDeskPromptOpen(false);
          setActiveZone('gramophone');
          desiredPresetRef.current = 'gramophone';
          callbacksRef.current.onOpenGramophone();
        } else if (data.action === 'piano') {
          setSelectedTablePen(null);
          setDeskPromptOpen(false);
          setActiveZone('piano');
          desiredPresetRef.current = 'piano';
          callbacksRef.current.onOpenPiano?.();
        } else if (data.action === 'book' && data.bookId) {
          const targetBk = booksRef.current.find((b) => b.id === data.bookId);
          callbacksRef.current.onOpenBookshelf(targetBk ? targetBk.id : String(data.bookId));
        } else if (data.action === 'car-roof' && (data.carId === 'miata' || data.carId === 'mclaren')) {
          universalCarAudioEngine.toggleRoof(data.carId);
        } else if (data.action === 'car-bonnet' && data.carId === 'toothless') {
          universalCarAudioEngine.toggleBonnet('toothless');
          setSelectedTablePen(null);
          setDeskPromptOpen(false);
          setToothlessCardOpen(true);
        } else if (data.action === 'car-boot' && data.carId === 'toothless') {
          universalCarAudioEngine.toggleBoot('toothless');
          setSelectedTablePen(null);
          setDeskPromptOpen(false);
          setToothlessCardOpen(true);
        } else if (
          data.action === 'car-door' &&
          (data.carId === 'miata' || data.carId === 'mclaren' || data.carId === 'toothless') &&
          (data.side === 'left' || data.side === 'right')
        ) {
          universalCarAudioEngine.toggleDoor(data.carId, data.side);
          if (data.carId === 'toothless') {
            setSelectedTablePen(null);
            setDeskPromptOpen(false);
            setToothlessCardOpen(true);
          }
        } else if (
          data.action === 'car-headlights' &&
          (data.carId === 'miata' || data.carId === 'mclaren' || data.carId === 'toothless')
        ) {
          universalCarAudioEngine.toggleHeadlights(data.carId);
          if (data.carId === 'toothless') {
            setSelectedTablePen(null);
            setDeskPromptOpen(false);
            setToothlessCardOpen(true);
          }
        } else if (
          data.action === 'car-open' &&
          data.carId === 'toothless'
        ) {
          // Keep Toothless right on the table & open/toggle doors, bonnet & boot in place!
          setSelectedTablePen(null);
          setDeskPromptOpen(false);
          setToothlessCardOpen(true);
          universalCarAudioEngine.selectCar('toothless');
          const cur = universalCarAudioEngine.getSnapshot().cars.toothless;
          const anyOpen = cur.leftDoorOpen || cur.rightDoorOpen || cur.bonnetOpen || cur.bootOpen;
          universalCarAudioEngine.updateCarState('toothless', {
            leftDoorOpen: !anyOpen,
            rightDoorOpen: !anyOpen,
            bonnetOpen: !anyOpen,
            bootOpen: !anyOpen,
          });
        } else if (
          data.action === 'car-open' &&
          (data.carId === 'miata' || data.carId === 'mclaren')
        ) {
          setSelectedTablePen(null);
          setDeskPromptOpen(false);
          universalCarAudioEngine.selectCar(data.carId);
          if (callbacksRef.current.onOpenCar) {
            callbacksRef.current.onOpenCar(data.carId);
          } else {
            callbacksRef.current.onOpenToothless?.();
          }
        } else if (data.action === 'toothless') {
          setSelectedTablePen(null);
          setDeskPromptOpen(false);
          setToothlessCardOpen(true);
          universalCarAudioEngine.selectCar('toothless');
          const cur = universalCarAudioEngine.getSnapshot().cars.toothless;
          const anyOpen = cur.leftDoorOpen || cur.rightDoorOpen || cur.bonnetOpen || cur.bootOpen;
          universalCarAudioEngine.updateCarState('toothless', {
            leftDoorOpen: !anyOpen,
            rightDoorOpen: !anyOpen,
            bonnetOpen: !anyOpen,
            bootOpen: !anyOpen,
          });
        } else if (data.action === 'secret-drawer') {
          // Clicking the visible gold W handle slides the drawer smoothly open/shut & opens archive/PIN modal
          callbacksRef.current.onOpenSecretDrawer?.();
        } else if (data.action === 'guestbook') {
          setSelectedTablePen(null);
          setDeskPromptOpen(false);
          setActiveZone('guestbook');
          desiredPresetRef.current = 'guestbook';
          callbacksRef.current.onOpenGuestbook?.();
        } else if (data.action === 'grounds-portal') {
          setSelectedTablePen(null);
          setDeskPromptOpen(false);
          callbacksRef.current.onOpenExploreCastle?.();
        } else if (data.action === 'statue') {
          setSelectedTablePen(null);
          setDeskPromptOpen(false);
          setActiveZone('statue');
          desiredPresetRef.current = 'statue';
          callbacksRef.current.onOpenStatue?.();
        } else if (data.action === 'lounge-humidor') {
          setSelectedTablePen(null);
          setDeskPromptOpen(false);
          cigarLoungeAsm.toggleHumidor();
        } else if (data.action === 'lounge-cigar' && data.cigar) {
          const cigar = data.cigar as CigarInfo;
          setSelectedTablePen(null);
          setDeskPromptOpen(false);
          cigarLoungeAsm.setSelectedCigarId(cigar.id);
          setLoungeModal({ kind: 'cigar', data: cigar });
        } else if (data.action === 'lounge-cutter') {
          setSelectedTablePen(null);
          setDeskPromptOpen(false);
          cigarLoungeAsm.triggerCutterSnip();
          setLoungeModal(CIGAR_CUTTER_INFO);
        } else if (data.action === 'lounge-bottle' && data.bottle) {
          const bottle = data.bottle as BottleInfo;
          setSelectedTablePen(null);
          setDeskPromptOpen(false);
          setLoungeModal({ kind: 'bottle', data: bottle });
        } else if (data.action === 'bells-cabinet') {
          setSelectedTablePen(null);
          setDeskPromptOpen(false);
          setActiveZone('bells');
          desiredPresetRef.current = 'bells';
          setBellsOpen(true);
        } else if (data.action === 'seasonal-tree' && typeof data.eventId === 'string') {
          setSelectedTablePen(null);
          setDeskPromptOpen(false);
          callbacksRef.current.onOpenGiftTree?.(data.eventId);
        } else if (data.action === 'birthday-art' && isAdminRef.current) {
          const found = VIRESH_ARTWORKS.find((a) => a.id === data.artId);
          if (found) {
            setSelectedTablePen(null);
            setDeskPromptOpen(false);
            setBirthdayArtModal({ artwork: found, unwrap: false });
          }
        } else if (data.action === 'birthday-present' && isAdminRef.current) {
          setSelectedTablePen(null);
          setDeskPromptOpen(false);
          const nextArt = advanceBirthdayArtworkCycle();
          setBirthdayArtModal({ artwork: nextArt, unwrap: true });
        } else if (data.action === 'memorial-photo' && isAdminRef.current) {
          setSelectedTablePen(null);
          setDeskPromptOpen(false);
          setMemorialOpen(true);
        } else if (data.action === 'wavelord-poetry' && isAdminRef.current) {
          setSelectedTablePen(null);
          setDeskPromptOpen(false);
          callbacksRef.current.onOpenBookshelf(WAVE_LORD_POETRY_BOOK_ID);
        }
      }
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      desiredPresetRef.current = null;
      _wheelFwd.set(0, 0, -1).applyEuler(camera.rotation);
      _wheelFwd.y = 0;
      if (_wheelFwd.lengthSq() > 0.001) _wheelFwd.normalize();
      camera.position.addScaledVector(_wheelFwd, -e.deltaY * 0.0035);
      clampAndCollideRoom(camera.position);
      if (lookModeRef.current === 'orbit') {
        orbitRadius = THREE.MathUtils.clamp(orbitRadius + e.deltaY * 0.003, 1.3, 5.2);
      }
    };

    let frameId = 0;
    let disposed = false;
    let contextIsLost = false;
    let drawnSkyMood: ResolvedAtmosphere = initialMood;
    let drawnGothicTheme = themeRef.current === 'dark-gothic';
    let elapsedAtmos = 0;

    let autoLowApplied = isSoftwareGl;
    let wasModalPaused = false;
    let fpsSampleFrames = 0;
    let fpsSampleElapsed = 0;
    let lowFpsStreakSec = 0;
    let lastLoggedFpsTime = 0;
    setThreePerfStatus(isSoftwareGl ? 'Low' : 'Auto', null);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      contextIsLost = true;
      setContextLost(true);
      setThreeStatus('Failed');
      addDebugLog('error', 'VirtualDen3D', 'WebGL context lost — paused safely. Tap Reload to restore.');
    };

    const onContextRestored = () => {
      // Do NOT auto-restart loop — wait for user tap on Reload button
      addDebugLog('info', 'VirtualDen3D', 'WebGL context restored by browser — waiting for user tap to reload');
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('pointercancel', onPointerCancel);
    renderer.domElement.addEventListener('wheel', onWheel, { passive: false });
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    setThreeStatus('Loaded');
    addDebugLog('info', 'VirtualDen3D', 'Antique Gothic Den rendered with Day/Evening/Night atmosphere');

    const clock = new THREE.Clock();
    const _targetPos = new THREE.Vector3();
    const _targetLook = new THREE.Vector3();
    const _fwd = new THREE.Vector3();
    const _right = new THREE.Vector3();
    const _syncLook = new THREE.Vector3();
    const _cBg = new THREE.Color();
    const _cFog = new THREE.Color();
    const _cHemiSky = new THREE.Color();
    const _cHemiGnd = new THREE.Color();
    const _cKey = new THREE.Color();
    const _cWin = new THREE.Color();
    const _cSconce = new THREE.Color();
    const _cWall = new THREE.Color();
    const _cCrystal = new THREE.Color();
    const _cCrystalPurple = new THREE.Color(0x7c3aed);
    const _cCrystalTeal = new THREE.Color(0x06b6d4);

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

      // Pause 3D rendering completely while Room is hidden/inactive OR any modal/drawer/car preview is open
      if (!isActiveRef.current || isModalOpenRef.current || document.hidden) {
        wasModalPaused = true;
        fpsSampleFrames = 0;
        fpsSampleElapsed = 0;
        lowFpsStreakSec = 0;
        frameId = window.setTimeout(tick, 220);
        return;
      }

      if (isAdminRef.current && !memorialLoadedForAdmin) {
        memorialLoadedForAdmin = true;
        void syncMemorialWallTexture();
      }

      const rawDt = clock.getDelta();
      const dt = wasModalPaused ? 0.016 : Math.min(rawDt, 0.1);
      wasModalPaused = false;

      // FPS Guard: if active FPS stays < 28 for 3 continuous seconds, drop to Low quality in-place (zero restart!)
      if (!isSoftwareGl && rawDt > 0 && rawDt < 0.5) {
        fpsSampleFrames += 1;
        fpsSampleElapsed += rawDt;
        if (fpsSampleElapsed >= 0.5) {
          const fps = Math.round(fpsSampleFrames / fpsSampleElapsed);
          const nowMs = performance.now();
          if (fps < 28) {
            lowFpsStreakSec += fpsSampleElapsed;
          } else {
            lowFpsStreakSec = 0;
          }
          if (!autoLowApplied && lowFpsStreakSec >= 3.0) {
            autoLowApplied = true;
            renderer.setPixelRatio(1);
            renderer.shadowMap.enabled = false;
            chandelierLight.castShadow = false;
            setThreePerfStatus('Auto Low', fps);
            addDebugLog(
              'warn',
              'VirtualDen3D',
              `FPS guard triggered (${fps} FPS for 3s) — auto-dropped to Low quality without restart`
            );
          } else if (nowMs - lastLoggedFpsTime > 1500) {
            lastLoggedFpsTime = nowMs;
            setThreePerfStatus(autoLowApplied ? 'Auto Low' : 'Auto', fps);
          }
          fpsSampleFrames = 0;
          fpsSampleElapsed = 0;
        }
      }

      elapsedAtmos += dt;

      // Time-of-Day Sky Backdrop + Smooth Lighting Interpolation
      const activeMood = resolvedMoodRef.current;
      const isGothic = themeRef.current === 'dark-gothic';
      if (activeMood !== drawnSkyMood || isGothic !== drawnGothicTheme) {
        drawnSkyMood = activeMood;
        drawnGothicTheme = isGothic;
        gardenAsm.setMood(activeMood, isGothic);
        cigarLoungeAsm.setDarkGothic(isGothic);
        bellsAsm.setDarkGothic(isGothic);
      }
      gardenAsm.update(elapsedAtmos);
      cigarLoungeAsm.update(elapsedAtmos, dt);
      bellsAsm.update(elapsedAtmos);
      memorialGroup.visible = Boolean(isAdminRef.current);
      waveLordBookGroup.visible = Boolean(isAdminRef.current);
      for (let ti = 0; ti < seasonalTreeAsmsRef.current.length; ti++) {
        seasonalTreeAsmsRef.current[ti].update(elapsedAtmos);
      }
      writersSceneAsm.emberLight.intensity =
        0.28 + Math.sin(elapsedAtmos * 4.2) * 0.08 + Math.cos(elapsedAtmos * 9.1) * 0.04;

      const pal = isGothic ? DARK_GOTHIC_PALETTE : ATMOSPHERE_PALETTES[activeMood];
      const lerpAlpha = Math.min(1, dt * 3.2);
      if (scene.background instanceof THREE.Color) {
        scene.background.lerp(_cBg.setHex(pal.bg), lerpAlpha);
      }
      fog.color.lerp(_cFog.setHex(pal.fog), lerpAlpha);
      fog.density = THREE.MathUtils.damp(fog.density, pal.fogDensity, 3.2, dt);

      hemi.color.lerp(_cHemiSky.setHex(pal.hemiSky), lerpAlpha);
      hemi.groundColor.lerp(_cHemiGnd.setHex(pal.hemiGround), lerpAlpha);
      hemi.intensity = THREE.MathUtils.damp(hemi.intensity, pal.hemiIntensity, 3.2, dt);

      chandelierLight.color.lerp(_cKey.setHex(pal.keyColor), lerpAlpha);
      chandelierLight.intensity = THREE.MathUtils.damp(chandelierLight.intensity, pal.keyIntensity, 3.2, dt);

      // Theme-reactive walls (almost black-charcoal stone in Dark Gothic vs warm stone in Original)
      wallMat.color.lerp(_cWall.setHex(isGothic ? 0x1b1821 : 0x462c24), lerpAlpha);
      goldMat.roughness = THREE.MathUtils.damp(goldMat.roughness, isGothic ? 0.17 : 0.22, 3.2, dt);

      // Chandelier glow & crystal magic shimmer (purple + turquoise in Dark Gothic, warm gold in Original)
      const targetChandGlow = isGothic ? 5.25 : 3.8;
      chandGlowLight.intensity = THREE.MathUtils.damp(chandGlowLight.intensity, targetChandGlow, 3.2, dt);
      if (isGothic) {
        const crystalMix = 0.5 + 0.5 * Math.sin(elapsedAtmos * 0.85);
        _cCrystal.copy(_cCrystalPurple).lerp(_cCrystalTeal, crystalMix);
        crystalMat.emissive.lerp(_cCrystal, lerpAlpha);
        crystalMat.emissiveIntensity = THREE.MathUtils.damp(crystalMat.emissiveIntensity, 0.44, 3.2, dt);
      } else {
        crystalMat.emissive.lerp(_cCrystal.setHex(0xffcf82), lerpAlpha);
        crystalMat.emissiveIntensity = THREE.MathUtils.damp(crystalMat.emissiveIntensity, 0.28, 3.2, dt);
      }

      windowMoonLight.color.lerp(_cWin.setHex(pal.windowColor), lerpAlpha);
      windowMoonLight.intensity = THREE.MathUtils.damp(windowMoonLight.intensity, pal.windowIntensity, 3.2, dt);

      const candleFlicker = 1 + Math.sin(elapsedAtmos * 6.4) * 0.045 + Math.cos(elapsedAtmos * 11.2) * 0.025;
      shelfSconceLight.color.lerp(_cSconce.setHex(pal.sconceColor), lerpAlpha);
      shelfSconceLight.intensity = THREE.MathUtils.damp(
        shelfSconceLight.intensity,
        pal.sconceIntensity * candleFlicker,
        5,
        dt
      );
      deskCandleLight.color.copy(shelfSconceLight.color);
      deskCandleLight.intensity = pal.sconceIntensity * 0.72 * candleFlicker;

      // Smoothly slide visible Desk Private Drawer open/shut along -X axis
      const targetDrawerSlide = isSecretDrawerOpenRef.current ? -0.34 : 0;
      deskDrawerGroup.position.x = THREE.MathUtils.damp(
        deskDrawerGroup.position.x,
        targetDrawerSlide,
        7.5,
        dt
      );

      // Gentle candle flame shimmer
      flameMat.emissiveIntensity = 1.95 + Math.sin(elapsedAtmos * 8.5) * 0.35;
      for (let i = 0; i < flameMeshes.length; i++) {
        flameMeshes[i].scale.y = 0.94 + Math.sin(elapsedAtmos * 9.5 + i * 1.4) * 0.12;
      }

      // Seamless mode switch without camera jump
      if (syncModeRequestedRef.current) {
        const req = syncModeRequestedRef.current;
        syncModeRequestedRef.current = null;
        desiredPresetRef.current = null;
        if (req === 'orbit') {
          _syncLook.set(0, 0, -1).applyEuler(camera.rotation);
          orbitPivot.copy(camera.position).addScaledVector(_syncLook, 2.3);
          orbitPivot.x = THREE.MathUtils.clamp(orbitPivot.x, -4.0, 4.0);
          orbitPivot.y = THREE.MathUtils.clamp(orbitPivot.y, 0.8, 3.2);
          orbitPivot.z = THREE.MathUtils.clamp(orbitPivot.z, -4.4, 4.0);
          orbitRadius = THREE.MathUtils.clamp(camera.position.distanceTo(orbitPivot), 1.3, 4.8);
          const orient = lookToYawPitch(orbitPivot, camera.position);
          camYaw = targetYaw = Math.atan2(
            camera.position.x - orbitPivot.x,
            camera.position.z - orbitPivot.z
          );
          camPitch = targetPitch = THREE.MathUtils.clamp(-orient.pitch, -0.82, 0.72);
        } else {
          const orient = lookToYawPitch(camera.position, orbitPivot);
          camYaw = targetYaw = orient.yaw;
          camPitch = targetPitch = orient.pitch;
        }
      }

      // Smooth Interactive Books: Hover slide + Graceful Pull-Out & Present
      for (const bAsm of interactiveBooks) {
        const isHovered = hoveredBookIdRef.current === bAsm.book.id;
        const isPulling = pullingBookIdRef.current === bAsm.book.id;

        bAsm.hoverAmount = THREE.MathUtils.damp(bAsm.hoverAmount, isHovered ? 1 : 0, 8, dt);
        bAsm.pullAmount = THREE.MathUtils.damp(bAsm.pullAmount, isPulling ? 1 : 0, 5.4, dt);

        bAsm.group.position.z =
          bAsm.basePos.z + bAsm.hoverAmount * 0.14 + bAsm.pullAmount * 0.72;
        bAsm.group.position.y =
          bAsm.basePos.y + bAsm.hoverAmount * 0.03 + bAsm.pullAmount * 0.12;
        bAsm.group.rotation.y = THREE.MathUtils.lerp(
          bAsm.baseRotY,
          bAsm.baseRotY + 0.75,
          bAsm.pullAmount
        );
        bAsm.group.rotation.x = THREE.MathUtils.lerp(0, -0.22, bAsm.pullAmount);
        bAsm.coverMat.emissiveIntensity = bAsm.hoverAmount * 0.45 + bAsm.pullAmount * 0.75;
      }

      // Animate Gramophone when music plays
      if (isMusicPlayingRef.current) {
        vinylGroup.rotation.y += dt * 2.8;
        hornGlowMat.emissiveIntensity = THREE.MathUtils.damp(hornGlowMat.emissiveIntensity, 0.55, 5, dt);
        notePtsMat.opacity = THREE.MathUtils.damp(notePtsMat.opacity, 0.9, 5, dt);
        const posAttr = notePtsGeo.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < noteCount; i++) {
          let ny = posAttr.getY(i) + dt * 0.42;
          if (ny > 2.85) ny = 1.65;
          posAttr.setY(i, ny);
        }
        posAttr.needsUpdate = true;
      } else {
        hornGlowMat.emissiveIntensity = THREE.MathUtils.damp(hornGlowMat.emissiveIntensity, 0.08, 5, dt);
        notePtsMat.opacity = THREE.MathUtils.damp(notePtsMat.opacity, 0.0, 5, dt);
      }

      // Animate Grand Piano gold harp glow & sparkles when playing
      if (isPianoPlayingRef.current) {
        pianoAsm.musicGlowMat.emissiveIntensity = THREE.MathUtils.damp(
          pianoAsm.musicGlowMat.emissiveIntensity,
          0.55,
          5,
          dt
        );
        pianoAsm.notePtsMat.opacity = THREE.MathUtils.damp(pianoAsm.notePtsMat.opacity, 0.9, 5, dt);
        const pAttr = pianoAsm.notePtsGeo.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < pAttr.count; i++) {
          let py = pAttr.getY(i) + dt * 0.42;
          if (py > 2.35) py = 1.05;
          pAttr.setY(i, py);
        }
        pAttr.needsUpdate = true;
      } else {
        pianoAsm.musicGlowMat.emissiveIntensity = THREE.MathUtils.damp(
          pianoAsm.musicGlowMat.emissiveIntensity,
          0.04,
          5,
          dt
        );
        pianoAsm.notePtsMat.opacity = THREE.MathUtils.damp(pianoAsm.notePtsMat.opacity, 0.0, 5, dt);
      }

      // Animate Roman Statue + Violin soft gold glow & sparkles when classical music plays
      if (isStatuePlayingRef.current) {
        statueAsm.marbleMat.emissiveIntensity = THREE.MathUtils.damp(
          statueAsm.marbleMat.emissiveIntensity,
          0.22,
          5,
          dt
        );
        statueAsm.violinGlowMat.emissiveIntensity = THREE.MathUtils.damp(
          statueAsm.violinGlowMat.emissiveIntensity,
          0.72,
          5,
          dt
        );
        statueAsm.notePtsMat.opacity = THREE.MathUtils.damp(statueAsm.notePtsMat.opacity, 0.9, 5, dt);
        const sAttr = statueAsm.notePtsGeo.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < sAttr.count; i++) {
          let sy = sAttr.getY(i) + dt * 0.44;
          if (sy > 2.68) sy = 1.48;
          sAttr.setY(i, sy);
        }
        sAttr.needsUpdate = true;
      } else {
        statueAsm.marbleMat.emissiveIntensity = THREE.MathUtils.damp(
          statueAsm.marbleMat.emissiveIntensity,
          0.0,
          5,
          dt
        );
        statueAsm.violinGlowMat.emissiveIntensity = THREE.MathUtils.damp(
          statueAsm.violinGlowMat.emissiveIntensity,
          0.02,
          5,
          dt
        );
        statueAsm.notePtsMat.opacity = THREE.MathUtils.damp(statueAsm.notePtsMat.opacity, 0.0, 5, dt);
      }

      // Live Universal Car Music + Lights sync for BOTH Miata MX-5 (Main Table) & McLaren 720S (Drawing Desk)
      const carSnapLive = universalCarAudioEngine.getSnapshot();
      const miataState = carSnapLive.cars.miata;
      const miataPaint =
        MIATA_PAINT_OPTIONS.find((p) => p.id === miataState.paintId) ?? MIATA_PAINT_OPTIONS[0];
      miataAsm.setPaintColor(miataPaint);
      miataAsm.setLeftDoorOpen(miataState.leftDoorOpen);
      miataAsm.setRightDoorOpen(miataState.rightDoorOpen);
      miataAsm.setRoofOpen(miataState.roofOpen);
      miataAsm.setHeadlightsOn(miataState.headlightsOn);
      miataAsm.setUnderglowOn(miataState.underglowOn);
      miataAsm.setUnderglowBrightness(miataState.underglowBrightness);
      miataAsm.setHeadrestTvVisible(Boolean(isAdminRef.current));
      if (miataState.talkPulseId !== lastCarTalkId.miata) {
        lastCarTalkId.miata = miataState.talkPulseId;
        miataAsm.triggerTalkShow();
      }
      const miataBeat = universalCarAudioEngine.getBeatEnergy('miata', dt);
      miataAsm.updateAnimation(
        dt,
        miataBeat,
        carSnapLive.musicReactive && carSnapLive.isPlaying && carSnapLive.activeCarId === 'miata'
      );

      const mclarenState = carSnapLive.cars.mclaren;
      const mclarenPaint =
        MCLAREN_PAINT_OPTIONS.find((p) => p.id === mclarenState.paintId) ?? MCLAREN_PAINT_OPTIONS[0];
      mclarenAsm.setPaintColor(mclarenPaint.hex, mclarenPaint.underglowHex);
      mclarenAsm.setLeftDoorOpen(mclarenState.leftDoorOpen);
      mclarenAsm.setRightDoorOpen(mclarenState.rightDoorOpen);
      mclarenAsm.setRoofOpen(mclarenState.roofOpen);
      mclarenAsm.setHeadlightsOn(mclarenState.headlightsOn);
      mclarenAsm.setUnderglowOn(mclarenState.underglowOn);
      mclarenAsm.setUnderglowBrightness(mclarenState.underglowBrightness);
      mclarenAsm.setHeadrestTvVisible(Boolean(isAdminRef.current));
      if (mclarenState.talkPulseId !== lastCarTalkId.mclaren) {
        lastCarTalkId.mclaren = mclarenState.talkPulseId;
        mclarenAsm.triggerTalkShow();
      }
      const mclarenBeat = universalCarAudioEngine.getBeatEnergy('mclaren', dt);
      mclarenAsm.updateAnimation(
        dt,
        mclarenBeat,
        carSnapLive.musicReactive && carSnapLive.isPlaying && carSnapLive.activeCarId === 'mclaren'
      );

      const toothlessState = carSnapLive.cars.toothless;
      toothlessAsm.setLeftDoorOpen(toothlessState.leftDoorOpen);
      toothlessAsm.setRightDoorOpen(toothlessState.rightDoorOpen);
      toothlessAsm.setBonnetOpen(toothlessState.bonnetOpen);
      toothlessAsm.setBootOpen(toothlessState.bootOpen);
      toothlessAsm.setHeadlightsOn(toothlessState.headlightsOn);
      toothlessAsm.setUnderglowOn(toothlessState.underglowOn);
      toothlessAsm.setUnderglowBrightness(toothlessState.underglowBrightness);
      if (toothlessState.talkPulseId !== lastCarTalkId.toothless) {
        lastCarTalkId.toothless = toothlessState.talkPulseId;
        toothlessAsm.triggerTalkShow();
      }
      const toothlessBeat = universalCarAudioEngine.getBeatEnergy('toothless', dt);
      toothlessAsm.updateAnimation(
        dt,
        toothlessBeat,
        carSnapLive.musicReactive && carSnapLive.isPlaying && carSnapLive.activeCarId === 'toothless'
      );

      // Smooth Preset Glide or Walk D-Pad + WASD/Arrows
      const presetKey = desiredPresetRef.current;
      if (presetKey) {
        const p = CAMERA_PRESETS[presetKey];
        _targetPos.set(...p.pos);
        _targetLook.set(...p.look);
        camera.position.x = THREE.MathUtils.damp(camera.position.x, _targetPos.x, 5.5, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, _targetPos.y, 5.5, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, _targetPos.z, 5.5, dt);

        const desiredOrient = lookToYawPitch(camera.position, _targetLook);
        const yawDiff = Math.atan2(
          Math.sin(desiredOrient.yaw - targetYaw),
          Math.cos(desiredOrient.yaw - targetYaw)
        );
        targetYaw += yawDiff * Math.min(1, dt * 6);
        targetPitch = THREE.MathUtils.damp(targetPitch, desiredOrient.pitch, 6, dt);
        orbitPivot.lerp(_targetLook, Math.min(1, dt * 6));
        orbitRadius = camera.position.distanceTo(orbitPivot);

        if (camera.position.distanceTo(_targetPos) < 0.04 && Math.abs(yawDiff) < 0.02) {
          desiredPresetRef.current = null;
        }
      } else {
        let fwdMove = moveInputRef.current.forward;
        let strMove = moveInputRef.current.strafe;
        if (keysDown.has('w') || keysDown.has('arrowup')) fwdMove += 1;
        if (keysDown.has('s') || keysDown.has('arrowdown')) fwdMove -= 1;
        if (keysDown.has('d') || keysDown.has('arrowright')) strMove += 1;
        if (keysDown.has('a') || keysDown.has('arrowleft')) strMove -= 1;

        if (fwdMove !== 0 || strMove !== 0) {
          const speed = 2.6 * dt;
          if (lookModeRef.current === 'orbit') {
            camera.getWorldDirection(_fwd);
            _fwd.y = 0;
            if (_fwd.lengthSq() > 0.001) _fwd.normalize();
          } else {
            _fwd.set(-Math.sin(camYaw), 0, -Math.cos(camYaw)).normalize();
          }
          _right.set(-_fwd.z, 0, _fwd.x).normalize();

          const prevX = camera.position.x;
          const prevZ = camera.position.z;
          camera.position.addScaledVector(_fwd, fwdMove * speed);
          camera.position.addScaledVector(_right, strMove * speed);
          clampAndCollideRoom(camera.position);

          const movedX = camera.position.x - prevX;
          const movedZ = camera.position.z - prevZ;
          orbitPivot.x = THREE.MathUtils.clamp(orbitPivot.x + movedX, -4.0, 4.0);
          orbitPivot.z = THREE.MathUtils.clamp(orbitPivot.z + movedZ, -4.4, 4.0);
        }
      }

      camYaw = THREE.MathUtils.damp(camYaw, targetYaw, 14, dt);
      camPitch = THREE.MathUtils.damp(camPitch, targetPitch, 14, dt);

      if (lookModeRef.current === 'orbit' && !desiredPresetRef.current) {
        const cosP = Math.cos(camPitch);
        const offsetX = Math.sin(camYaw) * cosP * orbitRadius;
        const offsetY = -Math.sin(camPitch) * orbitRadius;
        const offsetZ = Math.cos(camYaw) * cosP * orbitRadius;
        camera.position.set(
          orbitPivot.x + offsetX,
          orbitPivot.y + offsetY,
          orbitPivot.z + offsetZ
        );
        clampAndCollideRoom(camera.position);
        camera.lookAt(orbitPivot);
      } else {
        camera.rotation.y = camYaw;
        camera.rotation.x = camPitch;
        camera.rotation.z = 0;
      }

      try {
        renderer.render(scene, camera);
      } catch (err) {
        contextIsLost = true;
        setContextLost(true);
        setThreeStatus('Failed');
        addDebugLog(
          'error',
          'VirtualDen3D',
          err instanceof Error ? `Render paused safely: ${err.message}` : 'Render paused safely'
        );
        return;
      }

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    tick();

    const syncSize = () => {
      if (!container || !isActiveRef.current) return;
      const cw = container.clientWidth;
      const ch = container.clientHeight;
      if (cw <= 0 || ch <= 0) return;
      const nextAspect = cw / ch;
      camera.fov = computeResponsiveDenFov(nextAspect);
      camera.aspect = nextAspect;
      camera.updateProjectionMatrix();
      renderer.setSize(cw, ch);
    };
    syncSizeRef.current = syncSize;

    const resizeObserver =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(syncSize) : null;
    resizeObserver?.observe(container);
    window.addEventListener('resize', syncSize);

    return () => {
      disposed = true;
      unsubMemorialVault();
      if (pullTimerRef.current) clearTimeout(pullTimerRef.current);
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver?.disconnect();
      window.removeEventListener('resize', syncSize);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onWindowBlur);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointercancel', onPointerCancel);
      renderer.domElement.removeEventListener('wheel', onWheel);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      penAssemblies.forEach((a) => a.dispose());
      interactiveBooks.forEach((b) => b.dispose());
      pianoAsm.dispose();
      statueAsm.dispose();
      writersSceneAsm.dispose();
      miataAsm.dispose();
      mclarenAsm.dispose();
      toothlessAsm.dispose();
      guestbookAsm.dispose();
      cigarLoungeAsm.dispose();
      cigarLoungeRef.current = null;
      bellsAsm.dispose();
      bellsCabinetRef.current = null;
      seasonalTreeAsmsRef.current.forEach((asm) => asm.dispose());
      seasonalTreeAsmsRef.current = [];
      seasonalTreeGroupRef.current = null;
      seasonalTreeClickablesRef.current = null;
      gardenAsm.dispose();
      disposables.forEach((d) => d.dispose());
      envTex.dispose();
      renderer.renderLists.dispose();
      syncSizeRef.current = null;
      renderer.dispose();
    };
  }, [lowPowerMode, sceneEpoch]);

  // Live-sync inline 3D Seasonal Tree(s) whenever visibility, style, gifts, unlock, or Admin state changes
  useEffect(() => {
    const grp = seasonalTreeGroupRef.current;
    if (grp && typeof grp.userData.rebuild === 'function') {
      grp.userData.rebuild();
    }
  }, [visibleSeasonalTrees, isAdmin]);

  const setWalk = (forward: number, strafe: number) => {
    desiredPresetRef.current = null;
    moveInputRef.current.forward = forward;
    moveInputRef.current.strafe = strafe;
  };

  const renderTimeIcon = () => {
    if (timePreset === 'auto') return <Clock className="w-3.5 h-3.5" />;
    if (resolvedAtmosphere === 'day') return <Sun className="w-3.5 h-3.5" />;
    if (resolvedAtmosphere === 'evening') return <Sunrise className="w-3.5 h-3.5" />;
    return <Moon className="w-3.5 h-3.5" />;
  };

  const timeLabel =
    timePreset === 'auto'
      ? `Auto · ${resolvedAtmosphere.charAt(0).toUpperCase() + resolvedAtmosphere.slice(1)}`
      : resolvedAtmosphere.charAt(0).toUpperCase() + resolvedAtmosphere.slice(1);

  return (
    <div
      ref={rootStageRef}
      className="relative w-full h-[calc(100dvh-108px)] sm:h-[calc(100dvh-116px)] min-h-[450px] bg-[#090706] overflow-hidden border-y border-[#D4AF37]/25 select-none"
    >
      {/* Top Bar */}
      <div className="absolute top-2.5 sm:top-4 left-2.5 sm:left-4 right-2.5 sm:right-4 z-10 flex items-start justify-between gap-2 pointer-events-none">
        <div className="pointer-events-auto bg-[#0C0A08]/88 border border-[#D4AF37]/30 rounded-xl px-3 py-1.5 sm:px-4 sm:py-2.5 max-w-[48%] sm:max-w-md">
          <p className="text-[10px] sm:text-[11px] uppercase tracking-[0.14em] text-[#D4AF37] truncate">
            Velumiratio&apos;s Castle · The Sanctum
          </p>
          <p className="hidden sm:block text-xs text-[#D6CCBC]">
            Drag to look 360° · Walk with pad/pinch · Tap any book on the shelf to pull &amp; open.
          </p>
          <p className="sm:hidden text-[11px] text-[#D6CCBC] truncate">
            Drag to turn 360° · Tap books or pens
          </p>
        </div>

        <div className="pointer-events-auto flex items-center gap-1.5 flex-wrap justify-end">
          <button
            type="button"
            onClick={cycleTimePreset}
            className="min-h-[36px] sm:min-h-[42px] px-2.5 sm:px-3 py-1.5 rounded-xl bg-[#16120E]/90 border border-[#D4AF37]/40 text-[11px] sm:text-xs text-[#F3DFA0] hover:border-[#D4AF37] flex items-center gap-1 transition whitespace-nowrap"
            title="Cycle Time of Day (Auto Local Clock, Day, Evening, Night)"
          >
            {renderTimeIcon()}
            <span>{timeLabel}</span>
          </button>

          <button
            type="button"
            onClick={handleToggleLookMode}
            className="min-h-[36px] sm:min-h-[42px] px-2.5 sm:px-3 py-1.5 rounded-xl bg-[#16120E]/90 border border-[#D4AF37]/40 text-[11px] sm:text-xs text-[#F3DFA0] hover:border-[#D4AF37] flex items-center gap-1 transition whitespace-nowrap"
            title="Switch between 360° First-Person Look and Orbit Mode"
          >
            {lookMode === 'free360' ? <Eye className="w-3.5 h-3.5" /> : <Rotate3d className="w-3.5 h-3.5" />}
            <span>{lookMode === 'free360' ? '360° Look' : 'Orbit'}</span>
          </button>

          <button
            type="button"
            onClick={toggleVRFullscreen}
            className="min-h-[36px] sm:min-h-[42px] px-2.5 sm:px-3 py-1.5 rounded-xl bg-[#16120E]/90 border border-[#D4AF37]/40 text-[11px] sm:text-xs text-[#F3DFA0] hover:border-[#D4AF37] flex items-center gap-1 transition whitespace-nowrap"
          >
            {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">{isFullscreen ? 'Exit VR' : 'VR View'}</span>
          </button>
        </div>
      </div>

      {/* WebGL Context Loss Recovery Overlay (no auto-restart loop) */}
      {contextLost && !webglFailed && (
        <div className="absolute inset-0 z-30 bg-[#0A0908]/92 flex flex-col items-center justify-center p-6 text-center gap-3">
          <p className="font-serif-display text-2xl text-[#EBD078]">
            If 3D crashes, tap Reload
          </p>
          <p className="text-xs text-[#C7BCAE] max-w-xs">
            Graphics memory paused safely with no auto-restart loop. Tap below to restore the Sanctum right where you are.
          </p>
          <button
            type="button"
            onClick={() => {
              setContextLost(false);
              setThreeStatus('Loaded');
              setSceneEpoch((n) => n + 1);
            }}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-[#D4AF37] text-[#0A0A0A] font-semibold text-xs flex items-center gap-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Reload 3D Room</span>
          </button>
        </div>
      )}

      {/* Hovered / Pulling Book Banner */}
      {(pullingBook || hoveredBook) && (
        <div className="absolute top-16 sm:top-20 left-1/2 -translate-x-1/2 z-20 pointer-events-none bg-[#15110C]/95 border border-[#D4AF37]/60 rounded-xl px-3.5 py-1.5 text-center shadow-xl max-w-[90vw]">
          <p className="text-[11px] sm:text-xs font-semibold text-[#F4DFA0] truncate">
            {pullingBook
              ? `Pulling "${pullingBook.title}" off the shelf…`
              : `${hoveredBook?.title} — ${hoveredBook?.author}`}
          </p>
          {!pullingBook && (
            <p className="text-[10px] text-[#C7BCAE]">Tap to pull folio off the shelf &amp; open</p>
          )}
        </div>
      )}

      {/* Subtle Walk / Step Closer Pad (Bottom Right above dock) */}
      {!webglFailed && (
        <div
          onContextMenu={(e) => e.preventDefault()}
          className="absolute bottom-20 sm:bottom-24 right-2.5 sm:right-4 z-20 grid grid-cols-3 gap-1 bg-[#120F0C]/85 border border-[#D4AF37]/30 rounded-xl p-1 shadow-xl select-none touch-none"
        >
          <div />
          <button
            type="button"
            onPointerDown={() => setWalk(1, 0)}
            onPointerUp={() => setWalk(0, 0)}
            onPointerLeave={() => setWalk(0, 0)}
            onPointerCancel={() => setWalk(0, 0)}
            onContextMenu={(e) => e.preventDefault()}
            className="w-8 h-8 rounded-lg bg-[#1D1813] text-[#F4DFA0] flex items-center justify-center active:bg-[#D4AF37] active:text-[#0A0A0A] touch-none select-none"
            aria-label="Walk forward"
          >
            <ArrowUp className="w-3.5 h-3.5" />
          </button>
          <div />
          <button
            type="button"
            onPointerDown={() => setWalk(0, -1)}
            onPointerUp={() => setWalk(0, 0)}
            onPointerLeave={() => setWalk(0, 0)}
            onPointerCancel={() => setWalk(0, 0)}
            onContextMenu={(e) => e.preventDefault()}
            className="w-8 h-8 rounded-lg bg-[#1D1813] text-[#F4DFA0] flex items-center justify-center active:bg-[#D4AF37] active:text-[#0A0A0A] touch-none select-none"
            aria-label="Step left"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onPointerDown={() => setWalk(-1, 0)}
            onPointerUp={() => setWalk(0, 0)}
            onPointerLeave={() => setWalk(0, 0)}
            onPointerCancel={() => setWalk(0, 0)}
            onContextMenu={(e) => e.preventDefault()}
            className="w-8 h-8 rounded-lg bg-[#1D1813] text-[#F4DFA0] flex items-center justify-center active:bg-[#D4AF37] active:text-[#0A0A0A] touch-none select-none"
            aria-label="Walk backward"
          >
            <ArrowDown className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onPointerDown={() => setWalk(0, 1)}
            onPointerUp={() => setWalk(0, 0)}
            onPointerLeave={() => setWalk(0, 0)}
            onPointerCancel={() => setWalk(0, 0)}
            onContextMenu={(e) => e.preventDefault()}
            className="w-8 h-8 rounded-lg bg-[#1D1813] text-[#F4DFA0] flex items-center justify-center active:bg-[#D4AF37] active:text-[#0A0A0A] touch-none select-none"
            aria-label="Step right"
          >
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* 3D Canvas or Poster */}
      {webglFailed ? (
        <div className="relative w-full h-full">
          <img
            src={denPosterSrc}
            alt="Velumiratio's Castle Gothic Library Den"
            className="w-full h-full object-cover opacity-55"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0A0A0A] via-[#0A0A0A]/45 to-transparent flex flex-col items-center justify-center p-6 text-center">
            <h3 className="font-serif-display text-2xl sm:text-3xl text-[#F5EFE4]">
              Velumiratio&apos;s Castle · The Sanctum
            </h3>
            <p className="text-xs sm:text-sm text-[#CEC4B4] max-w-md mt-2">
              Use the navigation dock below to inspect pens on the mahogany table, read classics, draw, or spin records at the Gramophone.
            </p>
          </div>
        </div>
      ) : (
        <div ref={containerRef} className="w-full h-full cursor-grab active:cursor-grabbing" />
      )}

      {/* Selected Table Pen Overlay */}
      {selectedTablePen && (
        <div className="absolute top-16 sm:top-24 left-3 right-3 sm:left-4 sm:right-auto sm:w-96 z-20 bg-[#120F0D]/95 border border-[#D4AF37]/50 rounded-2xl p-3.5 sm:p-4 shadow-2xl">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-[10px] sm:text-[11px] uppercase tracking-wider text-[#D4AF37]">
                On the Table · {selectedTablePen.nibSize}
              </p>
              <h3 className="font-serif-display text-xl sm:text-2xl text-[#F7F1E6] font-semibold">
                {selectedTablePen.name}
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setSelectedTablePen(null)}
              className="text-xs text-[#A39A8B] hover:text-white px-2 py-1"
            >
              Close
            </button>
          </div>
          <p className="font-mono-tabular text-xs sm:text-sm text-[#EBD078] mt-1">
            ${selectedTablePen.priceTTD.toLocaleString()} TTD ·{' '}
            {selectedTablePen.nibColor === 'gold' ? '18k Gold Nib' : 'Silver Nib'}
          </p>
          <p className="text-xs text-[#C7BCAE] mt-1.5 leading-relaxed line-clamp-2 sm:line-clamp-none">
            {selectedTablePen.description}
          </p>
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              onClick={() => onSelectPenForInspector(selectedTablePen)}
              className="min-h-[38px] sm:min-h-[42px] flex-1 px-3 py-1.5 rounded-xl bg-[#D4AF37] text-[#0A0A0A] font-semibold text-xs flex items-center justify-center gap-1.5 hover:bg-[#E7C658] transition"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Inspect 3D</span>
            </button>
            <button
              type="button"
              onClick={() => onAddToCart(selectedTablePen)}
              className="min-h-[38px] sm:min-h-[42px] flex-1 px-3 py-1.5 rounded-xl bg-[#241B14] border border-[#D4AF37]/50 text-[#F4E3AE] font-medium text-xs flex items-center justify-center gap-1.5 hover:bg-[#31241A] transition"
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              <span>Add to Bag</span>
            </button>
          </div>
        </div>
      )}

      {/* Contextual Drawing Desk Card */}
      {deskPromptOpen && !selectedTablePen && (
        <div className="absolute top-16 sm:top-24 left-3 right-3 sm:left-4 sm:right-auto sm:w-96 z-20 bg-[#120F0D]/95 border border-[#D4AF37]/50 rounded-2xl p-3.5 sm:p-4 shadow-2xl">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-[10px] sm:text-[11px] uppercase tracking-wider text-[#D4AF37]">
                Writing Station
              </p>
              <h3 className="font-serif-display text-xl sm:text-2xl text-[#F7F1E6] font-semibold">
                The Castle Drawing Desk
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setDeskPromptOpen(false)}
              className="text-xs text-[#A39A8B] hover:text-white px-2 py-1"
            >
              Close
            </button>
          </div>
          <p className="text-xs text-[#C7BCAE] mt-1.5 leading-relaxed">
            Step into the 2D Fountain Ink Studio with parchment sheets &amp; layers, or test 3D desk writing inside the 3D Pen Inspector.
          </p>
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              onClick={() => {
                setDeskPromptOpen(false);
                onOpenDrawingDesk();
              }}
              className="min-h-[38px] sm:min-h-[42px] flex-1 px-3 py-1.5 rounded-xl bg-[#D4AF37] text-[#0A0A0A] font-semibold text-xs flex items-center justify-center gap-1.5 hover:bg-[#E7C658] transition"
            >
              <PenTool className="w-3.5 h-3.5" />
              <span>Open Drawing Studio</span>
            </button>
            <button
              type="button"
              onClick={() => setDeskPromptOpen(false)}
              className="min-h-[38px] sm:min-h-[42px] px-3 py-1.5 rounded-xl bg-[#241B14] border border-[#D4AF37]/40 text-[#F4E3AE] font-medium text-xs"
            >
              Stay in Sanctum
            </button>
          </div>
        </div>
      )}

      {/* In-Place Toothless Lounge Table Controls (car stays on table beside Cigar Box!) */}
      {toothlessCardOpen && !selectedTablePen && !deskPromptOpen && (
        <div className="absolute top-16 sm:top-24 left-3 right-3 sm:left-4 sm:right-auto sm:w-[400px] z-20 bg-[#120F0D]/95 border border-[#D4AF37]/50 rounded-2xl p-3.5 sm:p-4 shadow-2xl">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-[10px] sm:text-[11px] uppercase tracking-wider text-[#D4AF37]">
                Cigar Lounge Table · Mazda 6 Sedan
              </p>
              <h3 className="font-serif-display text-lg sm:text-xl text-[#F7F1E6] font-semibold">
                Toothless — Showroom Black
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setToothlessCardOpen(false)}
              className="text-xs text-[#A39A8B] hover:text-white px-2 py-1"
            >
              Close
            </button>
          </div>
          <div className="mt-2.5 grid grid-cols-4 gap-1.5">
            <button
              type="button"
              onClick={() => universalCarAudioEngine.toggleDoors('toothless')}
              className={`min-h-[34px] px-2 py-1 rounded-lg text-[11px] font-medium flex items-center justify-center gap-1 border transition ${
                toothlessUiSnap.leftDoorOpen || toothlessUiSnap.rightDoorOpen
                  ? 'bg-[#D4AF37] text-[#0A0A0A] border-[#D4AF37]'
                  : 'bg-[#1B1714] text-[#EAE2D3] border-[#D4AF37]/30 hover:border-[#D4AF37]'
              }`}
            >
              <DoorOpen className="w-3 h-3" />
              <span>Doors</span>
            </button>
            <button
              type="button"
              onClick={() => universalCarAudioEngine.toggleBonnet('toothless')}
              className={`min-h-[34px] px-2 py-1 rounded-lg text-[11px] font-medium flex items-center justify-center gap-1 border transition ${
                toothlessUiSnap.bonnetOpen
                  ? 'bg-[#D4AF37] text-[#0A0A0A] border-[#D4AF37]'
                  : 'bg-[#1B1714] text-[#EAE2D3] border-[#D4AF37]/30 hover:border-[#D4AF37]'
              }`}
            >
              <ChevronUp className="w-3 h-3" />
              <span>Bonnet</span>
            </button>
            <button
              type="button"
              onClick={() => universalCarAudioEngine.toggleBoot('toothless')}
              className={`min-h-[34px] px-2 py-1 rounded-lg text-[11px] font-medium flex items-center justify-center gap-1 border transition ${
                toothlessUiSnap.bootOpen
                  ? 'bg-[#D4AF37] text-[#0A0A0A] border-[#D4AF37]'
                  : 'bg-[#1B1714] text-[#EAE2D3] border-[#D4AF37]/30 hover:border-[#D4AF37]'
              }`}
            >
              <PackageOpen className="w-3 h-3" />
              <span>Boot</span>
            </button>
            <button
              type="button"
              onClick={() => universalCarAudioEngine.toggleHeadlights('toothless')}
              className={`min-h-[34px] px-2 py-1 rounded-lg text-[11px] font-medium flex items-center justify-center gap-1 border transition ${
                toothlessUiSnap.headlightsOn
                  ? 'bg-[#38BDF8] text-[#071520] border-[#38BDF8]'
                  : 'bg-[#1B1714] text-[#EAE2D3] border-[#D4AF37]/30 hover:border-[#D4AF37]'
              }`}
            >
              <Lightbulb className="w-3 h-3" />
              <span>Lights</span>
            </button>
          </div>
          <div className="mt-2.5 flex gap-2">
            <button
              type="button"
              onClick={() => {
                if (typeof window !== 'undefined') {
                  (window as unknown as { __openCarPhotosTab?: boolean }).__openCarPhotosTab = true;
                }
                if (callbacksRef.current.onOpenCar) {
                  callbacksRef.current.onOpenCar('toothless');
                } else {
                  callbacksRef.current.onOpenToothless?.();
                }
              }}
              className="min-h-[36px] flex-1 px-3 py-1.5 rounded-xl bg-[#D4AF37] text-[#0A0A0A] font-semibold text-xs flex items-center justify-center gap-1.5 hover:bg-[#E7C658] transition"
            >
              <ImageIcon className="w-3.5 h-3.5" />
              <span>Photos</span>
            </button>
            <button
              type="button"
              onClick={() => {
                if (typeof window !== 'undefined') {
                  (window as unknown as { __openCarPhotosTab?: boolean }).__openCarPhotosTab = false;
                }
                if (callbacksRef.current.onOpenCar) {
                  callbacksRef.current.onOpenCar('toothless');
                } else {
                  callbacksRef.current.onOpenToothless?.();
                }
              }}
              className="min-h-[36px] flex-1 px-3 py-1.5 rounded-xl bg-[#241B14] border border-[#D4AF37]/50 text-[#F4E3AE] font-medium text-xs flex items-center justify-center gap-1.5 hover:bg-[#31241A] transition"
            >
              <CarFront className="w-3.5 h-3.5" />
              <span>3D Garage</span>
            </button>
          </div>
        </div>
      )}

      {/* Collapsible Bottom Dock */}
      <div className="absolute bottom-2.5 sm:bottom-4 left-1/2 -translate-x-1/2 z-20 w-[min(940px,96vw)] flex flex-col items-center">
        <div className="flex items-center gap-1.5 mb-1">
          <button
            type="button"
            onClick={() => setDockCollapsed((v) => !v)}
            className="px-2.5 py-1 rounded-t-lg bg-[#14110E] border border-b-0 border-[#D4AF37]/30 text-[10px] sm:text-[11px] text-[#D4AF37] flex items-center gap-1 hover:bg-[#1E1914]"
          >
            {dockCollapsed ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
            <span>{dockCollapsed ? 'Room Nav' : 'Hide Nav'}</span>
          </button>
          {onOpenExploreCastle && (
            <button
              type="button"
              onClick={onOpenExploreCastle}
              className="px-2.5 py-1 rounded-t-lg bg-[#16333B] border border-b-0 border-[#D9A93C]/70 text-[10px] sm:text-[11px] font-semibold text-[#FFE2A6] flex items-center gap-1 hover:bg-[#1D3F49] transition"
            >
              <DoorOpen className="w-3 h-3 text-[#2DD4BF]" />
              <span>Explore Castle</span>
              {exploreCastleCoins > 0 && (
                <span className="ml-1 text-[#FFD34D] font-mono-tabular">
                  · {exploreCastleCoins}
                </span>
              )}
            </button>
          )}
          {activeZone === 'bookshelf' && (
            <button
              type="button"
              onClick={() => onOpenBookshelf()}
              className="px-2.5 py-1 rounded-t-lg bg-[#D4AF37] text-[#0A0A0A] font-semibold text-[10px] sm:text-[11px] flex items-center gap-1"
            >
              <BookOpen className="w-3 h-3" />
              <span>Full Shelf / Upload PDF</span>
            </button>
          )}
        </div>

        {!dockCollapsed && (
          <div className="w-full bg-[#12100E]/95 border border-[#D4AF37]/35 rounded-2xl p-1.5 sm:p-2.5 shadow-2xl flex flex-nowrap sm:flex-wrap items-center sm:justify-center gap-1.5 sm:gap-2 overflow-x-auto">
            <button
              type="button"
              onClick={() => jumpTo('overview')}
              className={`min-h-[36px] sm:min-h-[42px] px-2.5 sm:px-3 py-1.5 rounded-xl text-[11px] sm:text-xs font-medium flex items-center gap-1.5 border transition whitespace-nowrap shrink-0 ${
                activeZone === 'overview'
                  ? 'bg-[#D4AF37] text-[#0A0A0A] border-[#D4AF37]'
                  : 'bg-[#1B1714] text-[#EAE2D3] border-[#D4AF37]/25 hover:border-[#D4AF37]'
              }`}
            >
              <Compass className="w-3.5 h-3.5" />
              <span>Center 360°</span>
            </button>

            <button
              type="button"
              onClick={() => {
                jumpTo('table');
                setSelectedTablePen(pens[0] ?? null);
              }}
              className={`min-h-[36px] sm:min-h-[42px] px-2.5 sm:px-3 py-1.5 rounded-xl text-[11px] sm:text-xs font-medium flex items-center gap-1.5 border transition whitespace-nowrap shrink-0 ${
                activeZone === 'table'
                  ? 'bg-[#D4AF37] text-[#0A0A0A] border-[#D4AF37]'
                  : 'bg-[#1B1714] text-[#EAE2D3] border-[#D4AF37]/25 hover:border-[#D4AF37]'
              }`}
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              <span>Table Shop</span>
            </button>

            <button
              type="button"
              onClick={() => {
                jumpTo('lounge');
                setToothlessCardOpen(true);
              }}
              className={`min-h-[36px] sm:min-h-[42px] px-2.5 sm:px-3 py-1.5 rounded-xl text-[11px] sm:text-xs font-medium flex items-center gap-1.5 border transition whitespace-nowrap shrink-0 ${
                activeZone === 'lounge'
                  ? 'bg-[#D4AF37] text-[#0A0A0A] border-[#D4AF37]'
                  : 'bg-[#1B1714] text-[#EAE2D3] border-[#D4AF37]/25 hover:border-[#D4AF37]'
              }`}
            >
              <CarFront className="w-3.5 h-3.5" />
              <span>Cigar Lounge</span>
            </button>

            <button
              type="button"
              onClick={() => jumpTo('bookshelf')}
              className={`min-h-[36px] sm:min-h-[42px] px-2.5 sm:px-3 py-1.5 rounded-xl text-[11px] sm:text-xs font-medium flex items-center gap-1.5 border transition whitespace-nowrap shrink-0 ${
                activeZone === 'bookshelf'
                  ? 'bg-[#D4AF37] text-[#0A0A0A] border-[#D4AF37]'
                  : 'bg-[#1B1714] text-[#EAE2D3] border-[#D4AF37]/25 hover:border-[#D4AF37]'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>Go to Bookshelf</span>
            </button>

            <button
              type="button"
              onClick={() => {
                jumpTo('desk');
                onOpenDrawingDesk();
              }}
              className={`min-h-[36px] sm:min-h-[42px] px-2.5 sm:px-3 py-1.5 rounded-xl text-[11px] sm:text-xs font-medium flex items-center gap-1.5 border transition whitespace-nowrap shrink-0 ${
                activeZone === 'desk'
                  ? 'bg-[#D4AF37] text-[#0A0A0A] border-[#D4AF37]'
                  : 'bg-[#1B1714] text-[#EAE2D3] border-[#D4AF37]/25 hover:border-[#D4AF37]'
              }`}
            >
              <PenTool className="w-3.5 h-3.5" />
              <span>Draw Desk</span>
            </button>

            <button
              type="button"
              onClick={() => {
                jumpTo('gramophone');
                onOpenGramophone();
              }}
              className={`min-h-[36px] sm:min-h-[42px] px-2.5 sm:px-3 py-1.5 rounded-xl text-[11px] sm:text-xs font-medium flex items-center gap-1.5 border transition whitespace-nowrap shrink-0 ${
                activeZone === 'gramophone'
                  ? 'bg-[#D4AF37] text-[#0A0A0A] border-[#D4AF37]'
                  : 'bg-[#1B1714] text-[#EAE2D3] border-[#D4AF37]/25 hover:border-[#D4AF37]'
              }`}
            >
              <Disc3 className={`w-3.5 h-3.5 ${isMusicPlaying ? 'animate-spin' : ''}`} />
              <span>Gramophone</span>
            </button>

            <button
              type="button"
              onClick={() => {
                jumpTo('piano');
                onOpenPiano?.();
              }}
              className={`min-h-[36px] sm:min-h-[42px] px-2.5 sm:px-3 py-1.5 rounded-xl text-[11px] sm:text-xs font-medium flex items-center gap-1.5 border transition whitespace-nowrap shrink-0 ${
                activeZone === 'piano'
                  ? 'bg-[#D4AF37] text-[#0A0A0A] border-[#D4AF37]'
                  : 'bg-[#1B1714] text-[#EAE2D3] border-[#D4AF37]/25 hover:border-[#D4AF37]'
              }`}
            >
              <Music className={`w-3.5 h-3.5 ${isPianoPlaying ? 'animate-pulse' : ''}`} />
              <span>Grand Piano</span>
            </button>

            <button
              type="button"
              onClick={() => {
                jumpTo('statue');
                onOpenStatue?.();
              }}
              className={`min-h-[36px] sm:min-h-[42px] px-2.5 sm:px-3 py-1.5 rounded-xl text-[11px] sm:text-xs font-medium flex items-center gap-1.5 border transition whitespace-nowrap shrink-0 ${
                activeZone === 'statue'
                  ? 'bg-[#D4AF37] text-[#0A0A0A] border-[#D4AF37]'
                  : 'bg-[#1B1714] text-[#EAE2D3] border-[#D4AF37]/25 hover:border-[#D4AF37]'
              }`}
            >
              <Music2 className={`w-3.5 h-3.5 ${isStatuePlaying ? 'animate-pulse' : ''}`} />
              <span>Violin Statue</span>
            </button>

            <button
              type="button"
              onClick={() => jumpTo('window')}
              className={`min-h-[36px] sm:min-h-[42px] px-2.5 sm:px-3 py-1.5 rounded-xl text-[11px] sm:text-xs font-medium flex items-center gap-1.5 border transition whitespace-nowrap shrink-0 ${
                activeZone === 'window'
                  ? 'bg-[#D4AF37] text-[#0A0A0A] border-[#D4AF37]'
                  : 'bg-[#1B1714] text-[#EAE2D3] border-[#D4AF37]/25 hover:border-[#D4AF37]'
              }`}
            >
              <Compass className="w-3.5 h-3.5" />
              <span>Garden View</span>
            </button>

            {onOpenExploreCastle && (
              <button
                type="button"
                onClick={onOpenExploreCastle}
                className="min-h-[36px] sm:min-h-[42px] px-2.5 sm:px-3 py-1.5 rounded-xl text-[11px] sm:text-xs font-semibold flex items-center gap-1.5 border bg-[#16333B] text-[#FFE2A6] border-[#D9A93C]/70 hover:bg-[#1D3F49] transition whitespace-nowrap shrink-0"
              >
                <DoorOpen className="w-3.5 h-3.5 text-[#2DD4BF]" />
                <span>Explore Castle</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                jumpTo('guestbook');
                onOpenGuestbook?.();
              }}
              className={`min-h-[36px] sm:min-h-[42px] px-2.5 sm:px-3 py-1.5 rounded-xl text-[11px] sm:text-xs font-medium flex items-center gap-1.5 border transition whitespace-nowrap shrink-0 ${
                activeZone === 'guestbook'
                  ? 'bg-[#D4AF37] text-[#0A0A0A] border-[#D4AF37]'
                  : 'bg-[#1B1714] text-[#EAE2D3] border-[#D4AF37]/25 hover:border-[#D4AF37]'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>Guestbook</span>
            </button>

            <button
              type="button"
              onClick={() => {
                jumpTo('bells');
                setBellsOpen(true);
              }}
              className={`min-h-[36px] sm:min-h-[42px] px-2.5 sm:px-3 py-1.5 rounded-xl text-[11px] sm:text-xs font-medium flex items-center gap-1.5 border transition whitespace-nowrap shrink-0 ${
                activeZone === 'bells'
                  ? 'bg-[#14B8A6] text-[#052320] border-[#5EEAD4]'
                  : 'bg-[#0C1D1C] text-[#5EEAD4] border-[#2DD4BF]/40 hover:border-[#2DD4BF]'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Bells Game</span>
            </button>

            {onOpenGiftTree &&
              visibleSeasonalTrees.map((item) => {
                const isBday = item.event.type === 'birthday';
                const Icon = isBday ? PartyPopper : Trees;
                return (
                  <button
                    key={item.event.id}
                    type="button"
                    onClick={() => onOpenGiftTree(item.event.id)}
                    className={`min-h-[36px] sm:min-h-[42px] px-2.5 sm:px-3 py-1.5 rounded-xl text-[11px] sm:text-xs font-semibold flex items-center gap-1.5 border transition whitespace-nowrap shrink-0 ${
                      isBday
                        ? 'bg-[#261438] text-[#FBCFE8] border-[#F472B6]/60 hover:bg-[#331B4C]'
                        : 'bg-[#0F2622] text-[#99F6E4] border-[#2DD4BF]/60 hover:bg-[#15352F]'
                    }`}
                  >
                    <Icon className={`w-3.5 h-3.5 ${isBday ? 'text-[#F472B6]' : 'text-[#2DD4BF]'}`} />
                    <span>{item.event.title}</span>
                  </button>
                );
              })}
          </div>
        )}
      </div>

      <LoungeInfoModal
        payload={loungeModal}
        onClose={() => {
          setLoungeModal(null);
          cigarLoungeRef.current?.setSelectedCigarId(null);
        }}
      />

      {bellsOpen && (
        <Suspense fallback={null}>
          <BellsOfVelumiratioModal
            open={bellsOpen}
            isAdmin={isAdmin}
            onUnlockAdmin={onUnlockAdmin}
            onLockAdmin={onLockAdmin}
            onClose={() => setBellsOpen(false)}
            onConfigSync={(cfg) => bellsCabinetRef.current?.updateConfigDisplay(cfg)}
          />
        </Suspense>
      )}

      {/* Admin-only respectful enlarged Memorial Portrait viewer — linked to Drawer Media Vault */}
      {isAdmin &&
        memorialOpen &&
        (() => {
          const activePortrait = getEffectivePortraitItem(vaultItems, portraitId);
          const activeIndex = activePortrait
            ? vaultItems.findIndex((i) => i.id === activePortrait.id)
            : -1;
          const activeUrl = activePortrait
            ? vaultUrls[activePortrait.id] || activePortrait.src || ''
            : '';
          const canCycle = vaultItems.length > 1;
          const stepPortrait = (delta: -1 | 1) => {
            if (!canCycle || activeIndex < 0) return;
            const nextIdx = (activeIndex + delta + vaultItems.length) % vaultItems.length;
            const nextItem = vaultItems[nextIdx];
            setMemorialVideoPlaying(false);
            setPortraitId(nextItem.id);
            void setSelectedPortraitId(nextItem.id);
          };

          return (
            <div
              className="fixed inset-0 z-50 bg-black/92 flex items-center justify-center p-3 sm:p-5"
              onClick={() => setMemorialOpen(false)}
            >
              <div
                className="relative w-full max-w-lg bg-[#12100E] border border-[#D4AF37]/50 rounded-xl p-4 sm:p-5 shadow-2xl flex flex-col max-h-[92dvh]"
                onClick={(e) => e.stopPropagation()}
                onTouchStart={(e) => {
                  memorialSwipeStartXRef.current = e.touches[0]?.clientX ?? null;
                }}
                onTouchEnd={(e) => {
                  const startX = memorialSwipeStartXRef.current;
                  memorialSwipeStartXRef.current = null;
                  if (startX === null || !canCycle) return;
                  const endX = e.changedTouches[0]?.clientX;
                  if (typeof endX !== 'number') return;
                  const dx = endX - startX;
                  if (Math.abs(dx) > 48) {
                    stepPortrait(dx < 0 ? 1 : -1);
                  }
                }}
              >
                <button
                  type="button"
                  onClick={() => setMemorialOpen(false)}
                  className="absolute top-3 right-3 z-20 w-9 h-9 rounded-full bg-[#1C1814] border border-[#D4AF37]/40 text-[#EAE2D3] flex items-center justify-center hover:border-[#D4AF37]"
                  aria-label="Close"
                >
                  <X className="w-4 h-4" />
                </button>

                <div className="relative border-2 border-[#D4AF37]/50 bg-[#0C0A09] aspect-[3/4] max-h-[68dvh] w-full flex items-center justify-center overflow-hidden rounded">
                  {activePortrait ? (
                    activePortrait.kind === 'video' ? (
                      memorialVideoPlaying && activeUrl ? (
                        <video
                          key={activePortrait.id}
                          src={activeUrl}
                          poster={activePortrait.thumbDataUrl}
                          controls
                          playsInline
                          autoPlay
                          className="w-full h-full object-contain bg-black"
                        />
                      ) : (
                        <button
                          type="button"
                          onClick={() => setMemorialVideoPlaying(true)}
                          className="w-full h-full relative flex items-center justify-center bg-[#0C0A09] group"
                          aria-label={`Play video ${activePortrait.name}`}
                        >
                          {activePortrait.thumbDataUrl ? (
                            <img
                              src={activePortrait.thumbDataUrl}
                              alt={activePortrait.name}
                              className="w-full h-full object-contain"
                            />
                          ) : (
                            <div className="flex flex-col items-center gap-2 text-[#E7D5A8]/80">
                              <Film className="w-12 h-12" />
                              <span className="text-xs">Video Memory</span>
                            </div>
                          )}
                          <div className="absolute inset-0 bg-black/25 group-hover:bg-black/35 flex flex-col items-center justify-center gap-2 transition">
                            <div className="w-16 h-16 rounded-full bg-black/75 border-2 border-[#D4AF37] flex items-center justify-center shadow-xl">
                              <Play className="w-7 h-7 text-[#F3DFA0] fill-[#F3DFA0] ml-1" />
                            </div>
                            <span className="px-3 py-1 rounded-full bg-black/75 border border-[#D4AF37]/40 text-[11px] text-[#F3DFA0] font-medium">
                              Tap to play · {formatVideoDuration(activePortrait.durationSec)}
                            </span>
                          </div>
                        </button>
                      )
                    ) : activeUrl ? (
                      <img
                        key={activePortrait.id}
                        src={activeUrl}
                        alt={activePortrait.name}
                        className="w-full h-full object-contain bg-[#0C0A09]"
                      />
                    ) : (
                      <div className="text-center px-6 py-8 border border-[#D4AF37]/25 m-4 flex flex-col items-center justify-center flex-1 h-[calc(100%-2rem)]">
                        <p className="font-serif-display italic text-2xl text-[#E7D5A8]">
                          In Loving Memory
                        </p>
                        <p className="text-xs text-[#E7D5A8]/55 mt-2">Photo unavailable</p>
                      </div>
                    )
                  ) : (
                    <div className="text-center px-6 py-8 border border-[#D4AF37]/25 m-4 flex flex-col items-center justify-center flex-1 h-[calc(100%-2rem)]">
                      <p className="font-serif-display italic text-2xl text-[#E7D5A8]">
                        In Loving Memory
                      </p>
                      <p className="text-xs text-[#E7D5A8]/55 mt-2">
                        Add photos or videos inside the Private Drawer
                      </p>
                      <div className="w-16 h-px bg-[#D4AF37]/30 mt-5" />
                    </div>
                  )}

                  {/* Left / Right toggle arrows */}
                  {canCycle && (
                    <>
                      <button
                        type="button"
                        onClick={() => stepPortrait(-1)}
                        className="absolute left-2 top-1/2 -translate-y-1/2 z-10 w-10 h-10 rounded-full bg-black/70 border border-[#D4AF37]/50 text-[#F5EFE4] flex items-center justify-center hover:border-[#D4AF37]"
                        aria-label="Previous portrait"
                      >
                        <ChevronLeft className="w-5 h-5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => stepPortrait(1)}
                        className="absolute right-2 top-1/2 -translate-y-1/2 z-10 w-10 h-10 rounded-full bg-black/70 border border-[#D4AF37]/50 text-[#F5EFE4] flex items-center justify-center hover:border-[#D4AF37]"
                        aria-label="Next portrait"
                      >
                        <ChevronRight className="w-5 h-5" />
                      </button>
                    </>
                  )}
                </div>

                <div className="mt-3.5 text-center space-y-1">
                  <p className="font-serif-display italic text-xl text-[#E7D5A8]">
                    In Loving Memory
                  </p>
                  {activePortrait && (
                    <p className="text-sm text-[#F5EFE4] font-medium truncate">
                      {activePortrait.name}
                    </p>
                  )}
                  {canCycle && activeIndex >= 0 && (
                    <p className="text-[11px] text-[#BFB5A6]">
                      {activeIndex + 1} / {vaultItems.length} · Swipe or tap &lt; &gt; to change
                      (stays saved)
                    </p>
                  )}
                </div>
              </div>
            </div>
          );
        })()}

      <ArtworkLightbox
        artwork={birthdayArtModal?.artwork ?? null}
        isAdmin={Boolean(isAdmin)}
        unwrapReveal={Boolean(birthdayArtModal?.unwrap)}
        onClose={() => setBirthdayArtModal(null)}
      />
    </div>
  );
};
