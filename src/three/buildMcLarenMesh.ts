import * as THREE from 'three';
import { attachWavelordPlatesToVehicle } from './buildLicensePlate';
import {
  computeUniversalLightOutput,
  createGlassLensBeamRig,
  createLensInnerGlowTexture,
  createSoftFloorLandingTexture,
  createUniversalFloorGlowTexture,
  GlassLensBeamRig,
  UNIVERSAL_BEAT_PALETTE,
} from './buildUniversalCarLights';

export interface McLarenPaintOption {
  id: string;
  label: string;
  hex: string;
  underglowHex: number;
}

export const MCLAREN_PAINT_OPTIONS: McLarenPaintOption[] = [
  { id: 'teal', label: 'Tokyo Cyan', hex: '#00C2D1', underglowHex: 0x00e5ff },
  { id: 'purple', label: 'Deep Purple', hex: '#5D1E96', underglowHex: 0xb042ff },
  { id: 'black', label: 'Midnight Black', hex: '#0E1015', underglowHex: 0x00d9ff },
  { id: 'baccara', label: 'Baccara Red', hex: '#5C0A1A', underglowHex: 0xff2458 },
];

export interface McLarenAssembly {
  group: THREE.Group;
  hitBox: THREE.Mesh;
  roofHit: THREE.Mesh;
  leftDoorHit: THREE.Mesh;
  rightDoorHit: THREE.Mesh;
  headlightsHit: THREE.Group;
  leftDoorPivot: THREE.Group;
  rightDoorPivot: THREE.Group;
  setPaintColor: (hex: string, underglowHex?: number) => void;
  setDoorsOpen: (open: boolean) => void;
  setLeftDoorOpen: (open: boolean) => void;
  setRightDoorOpen: (open: boolean) => void;
  setRoofOpen: (open: boolean) => void;
  isRoofAnimating: () => boolean;
  setHeadlightsOn: (on: boolean) => void;
  setUnderglowOn: (on: boolean) => void;
  setUnderglowBrightness: (level: number) => void;
  setHeadrestTvVisible: (visible: boolean) => void;
  triggerTalkShow: () => void;
  updateAnimation: (dt: number, beatEnergy?: number, reactiveMode?: boolean) => void;
  dispose: () => void;
}

/* ==========================================================================
   CANVAS PROCEDURAL TEXTURES (Zero external 404s)
   ========================================================================== */

function createHoneycombMeshTexture(repeatX = 4, repeatY = 2): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#06070a';
    ctx.fillRect(0, 0, 256, 128);
    ctx.strokeStyle = '#2c3038';
    ctx.lineWidth = 2.2;
    const stepX = 16;
    const stepY = 12;
    for (let y = -stepY; y < 140; y += stepY) {
      const off = Math.round(y / stepY) % 2 === 0 ? 0 : stepX / 2;
      for (let x = -stepX; x < 272; x += stepX) {
        ctx.beginPath();
        ctx.moveTo(x + off + 4, y);
        ctx.lineTo(x + off + 12, y);
        ctx.lineTo(x + off + 16, y + 6);
        ctx.lineTo(x + off + 12, y + 12);
        ctx.lineTo(x + off + 4, y + 12);
        ctx.lineTo(x + off, y + 6);
        ctx.closePath();
        ctx.stroke();
      }
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  return tex;
}

function createCarbonWeaveTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#0f1115';
    ctx.fillRect(0, 0, 128, 128);
    const s = 8;
    for (let y = 0; y < 128; y += s) {
      for (let x = 0; x < 128; x += s) {
        const even = ((x + y) / s) % 2 === 0;
        ctx.fillStyle = even ? '#1a1e24' : '#0b0d11';
        ctx.fillRect(x, y, s, s);
        if (even) {
          ctx.fillStyle = 'rgba(255,255,255,0.06)';
          ctx.fillRect(x, y, s, 2);
        }
      }
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  return tex;
}

function createDigitalClusterTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 96;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#05080d';
    ctx.fillRect(0, 0, 256, 96);
    ctx.strokeStyle = '#1f2937';
    ctx.lineWidth = 2;
    ctx.strokeRect(4, 4, 248, 88);

    // Track tachometer sweep bar
    const grad = ctx.createLinearGradient(24, 0, 232, 0);
    grad.addColorStop(0.0, '#00e5ff');
    grad.addColorStop(0.65, '#ff8800');
    grad.addColorStop(1.0, '#ff2244');
    ctx.fillStyle = grad;
    ctx.fillRect(24, 18, 182, 10);

    // Speed readout
    ctx.fillStyle = '#e5f9ff';
    ctx.font = 'bold 34px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('720', 128, 64);
    ctx.fillStyle = '#ff6a00';
    ctx.font = 'bold 11px sans-serif';
    ctx.fillText('TRACK · N', 128, 81);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createWBadgeTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#0c0d10';
    ctx.beginPath();
    ctx.arc(64, 64, 58, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#d4af37';
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.fillStyle = '#f5e2a0';
    ctx.font = 'bold 54px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('W', 64, 68);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createMcLarenBadgeTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 256, 64);
    ctx.fillStyle = '#14171c';
    ctx.fillRect(10, 10, 236, 44);
    ctx.strokeStyle = '#9aa3b0';
    ctx.lineWidth = 3;
    ctx.strokeRect(10, 10, 236, 44);
    // Sleek speed-swoosh emblem
    ctx.fillStyle = '#ff6a00';
    ctx.beginPath();
    ctx.moveTo(42, 42);
    ctx.quadraticCurveTo(96, 16, 146, 22);
    ctx.quadraticCurveTo(92, 28, 56, 44);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#f3f6fa';
    ctx.font = 'bold 18px sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('720S', 160, 33);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/* ==========================================================================
   PARAMETRIC LOFTED CURVED BODY HELPERS (Real McLaren 720S Spider Proportions)
   +Z = forward, +Y = up, y = 0 = ground plane
   Real dims: L = 4.54m (z ∈ [-2.26, +2.28]), W = 1.93m (±0.965m), H = 1.19m
   Wheelbase: 2.67m → Front zF = +1.36, Rear zR = -1.31
   Staggered wheels: Front R = 0.335m, Rear R = 0.355m
   ========================================================================== */

const FRONT_Z = 1.36;
const REAR_Z = -1.31;
const WHEEL_FRONT_R = 0.354;
const WHEEL_REAR_R = 0.374;
const ARCH_FRONT_R = 0.376;
const ARCH_REAR_R = 0.398;

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/** Smooth plan-view half-width envelope matching real 720S Spider teardrop hips */
function halfWidthAt(z: number): number {
  if (z >= 0.45) {
    // Swept sculpted nose tapering aggressively past front wheel arches
    const t = clamp((z - 0.45) / (2.28 - 0.45), 0, 1);
    const fenderFlare = 0.056 * Math.exp(-Math.pow((z - FRONT_Z) / 0.44, 2));
    return 0.915 - 0.255 * Math.pow(t, 2.35) + fenderFlare;
  } else if (z >= -0.35) {
    // Sculpted waist pinched softly between wheels
    const t = clamp((0.45 - z) / 0.80, 0, 1);
    return 0.915 - 0.015 * Math.sin(t * Math.PI);
  } else {
    // Dramatic wide flared rear haunches tapering cleanly to rear fascia
    const t = clamp((-0.35 - z) / (2.26 - 0.35), 0, 1);
    const rearFlare = 0.068 * Math.exp(-Math.pow((z - REAR_Z) / 0.56, 2));
    return 0.915 + 0.018 * Math.sin(t * Math.PI * 0.72) - 0.215 * Math.pow(t, 2.8) + rearFlare;
  }
}

/** Real wheel-arch cutout along lower body skirt (NO bolted-on pontoon fenders!) */
function bottomYAt(z: number): number {
  let y = 0.135;
  if (z > 1.72) {
    y += 0.03 * smoothstep(1.72, 2.28, z);
  }
  if (z < -1.78) {
    y += 0.08 * smoothstep(-1.78, -2.26, z);
  }
  const df = z - FRONT_Z;
  if (Math.abs(df) < ARCH_FRONT_R) {
    y = Math.max(y, WHEEL_FRONT_R + Math.sqrt(ARCH_FRONT_R * ARCH_FRONT_R - df * df));
  }
  const dr = z - REAR_Z;
  if (Math.abs(dr) < ARCH_REAR_R) {
    y = Math.max(y, WHEEL_REAR_R + Math.sqrt(ARCH_REAR_R * ARCH_REAR_R - dr * dr));
  }
  return y;
}

/** Beltline height along the outer upper fender/door shoulder */
function beltlineYAt(z: number): number {
  if (z >= 0.76) {
    // Long low nose diving gracefully from cowl (0.765) down to sharp tip (0.40)
    const t = clamp((z - 0.76) / (2.28 - 0.76), 0, 1);
    const frontCrown = 0.095 * Math.exp(-Math.pow((z - FRONT_Z) / 0.54, 2));
    return 0.765 - 0.365 * Math.pow(t, 1.85) + frontCrown;
  } else if (z >= -0.35) {
    // Low door beltline along open Spider cockpit
    const t = clamp((0.76 - z) / 1.11, 0, 1);
    return 0.765 + 0.025 * t;
  } else {
    // Muscular rising supercar haunch cresting over rear wheels then dropping to rear deck
    const t = clamp((-0.35 - z) / (2.26 - 0.35), 0, 1);
    const rearCrown = 0.098 * Math.exp(-Math.pow((z - (REAR_Z + 0.14)) / 0.62, 2));
    return 0.79 + 0.075 * Math.sin(t * Math.PI * 0.72) - 0.125 * Math.pow(t, 2.7) + rearCrown;
  }
}

/** Centerline hood height (lower than front fenders for classic 720S sculpted valley!) */
function hoodCenterYAt(z: number): number {
  const t = clamp((z - 0.72) / (2.28 - 0.72), 0, 1);
  return 0.745 - 0.355 * Math.pow(t, 1.68);
}

/** Signature 720S deep sculpted aerodynamic side channel indentation behind front wheel */
function sideChannelIndentAt(z: number, t: number): number {
  if (z < -1.12 || z > 0.98) return 0;
  // Sweeps gracefully inward along the door flank and deep into the rear quarter intake
  const zMask = smoothstep(-1.12, -0.78, z) * (1 - smoothstep(0.62, 0.98, z));
  // Diagonal band running slightly lower near front wheel, rising toward rear intake
  const bandCenter = 0.56 - 0.09 * smoothstep(-0.75, 0.7, z);
  const tMask = Math.exp(-Math.pow((t - bandCenter) / 0.25, 2));
  const rearBoost = 1 + 0.85 * smoothstep(0.05, -0.72, z);
  return 0.072 * zMask * tMask * rearBoost;
}

/** Outward lofted surface builder with verified winding order */
function buildLoftedGrid(
  rows: number,
  cols: number,
  pointFn: (u: number, v: number) => [number, number, number],
  flipWinding = false
): THREE.BufferGeometry {
  const positions = new Float32Array((rows + 1) * (cols + 1) * 3);
  const uvs = new Float32Array((rows + 1) * (cols + 1) * 2);
  let p = 0;
  let uvIdx = 0;
  for (let i = 0; i <= rows; i++) {
    const u = i / rows;
    for (let j = 0; j <= cols; j++) {
      const v = j / cols;
      const [x, y, z] = pointFn(u, v);
      positions[p++] = x;
      positions[p++] = y;
      positions[p++] = z;
      uvs[uvIdx++] = u;
      uvs[uvIdx++] = v;
    }
  }
  const indices: number[] = [];
  const stride = cols + 1;
  for (let i = 0; i < rows; i++) {
    for (let j = 0; j < cols; j++) {
      const a = i * stride + j;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      if (flipWinding) {
        indices.push(a, b, c, b, d, c);
      } else {
        indices.push(a, c, b, b, c, d);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Curved body-side loft with wheel arch cutouts & signature 720S sculpted door air channel */
function buildCurvedSidePanel(
  side: 1 | -1,
  zMin: number,
  zMax: number,
  zSteps: number,
  vSteps: number,
  useChannel = true,
  rollUnder = true
): THREE.BufferGeometry {
  const flip = side === -1;
  return buildLoftedGrid(
    zSteps,
    vSteps,
    (u, v) => {
      const z = zMin + (zMax - zMin) * u;
      const yBot = bottomYAt(z);
      const yTop = beltlineYAt(z);
      const y = yBot + (yTop - yBot) * v;
      const hw = halfWidthAt(z);
      // Smooth supercar tumblehome & sculpted lower rocker tuck
      const bellyOut = Math.sin(Math.pow(v, 0.85) * Math.PI) * 0.046;
      const topTuck = Math.pow(v, 2.3) * 0.095;
      const rockerTuck = rollUnder ? Math.pow(1 - v, 2.6) * 0.055 : 0;
      const channel = useChannel ? sideChannelIndentAt(z, v) : 0;
      // Subtle eye-socket crease fade near nose tip
      const noseTuck = z > 1.78 ? smoothstep(1.78, 2.28, z) * 0.032 * v : 0;
      const xMag = Math.max(0.18, hw + bellyOut - topTuck - rockerTuck - channel - noseTuck);
      return [side * xMag, y, z];
    },
    flip
  );
}

/** Inner dark sculpted wheel-well liner arching tightly around tire */
function buildWheelArchLiner(
  side: 1 | -1,
  zCenter: number,
  yCenter: number,
  radius: number,
  depthX: number
): THREE.BufferGeometry {
  const outerX = side * (halfWidthAt(zCenter) - 0.025);
  const innerX = side * (halfWidthAt(zCenter) - depthX);
  return buildLoftedGrid(
    22,
    2,
    (u, v) => {
      const ang = -0.18 * Math.PI + u * (1.36 * Math.PI);
      const z = zCenter + Math.cos(ang) * radius;
      const y = Math.max(0.11, yCenter + Math.sin(ang) * radius);
      const x = outerX + (innerX - outerX) * v;
      return [x, y, z];
    },
    side === 1
  );
}

/** Exact hood height helper shared by hood loft AND flush sunk-in eye-socket headlights */
function hoodSurfaceY(absS: number, z: number): number {
  const yCenter = hoodCenterYAt(z);
  const yEdge = beltlineYAt(z);
  const fenderBlend = Math.pow(absS, 2.1);
  let y = yCenter + (yEdge - yCenter) * fenderBlend;
  const ridge = 0.016 * Math.exp(-Math.pow((absS - 0.54) / 0.14, 2)) * (1 - smoothstep(1.88, 2.28, z));
  y += ridge;
  const noseCrown = 0.012 * (1 - absS * absS) * (1 - smoothstep(1.9, 2.28, z));
  y += noseCrown;
  const noseDrop = smoothstep(2.04, 2.28, z) * 0.072;
  y -= noseDrop;
  return y;
}

/** Exact front hood corner X coordinate at (absS, z) */
function hoodCornerX(side: 1 | -1, absS: number, z: number): number {
  const edgeHw = halfWidthAt(z) - 0.095 - (z > 1.78 ? smoothstep(1.78, 2.28, z) * 0.032 : 0);
  return side * absS * edgeHw;
}

/** Smooth, unbroken, sculpted front hood + low sharp nose (ZERO jagged holes, ZERO dents!) */
function buildHoodAndNoseSurface(): THREE.BufferGeometry {
  const zMin = 0.72;
  const zMax = 2.28;
  return buildLoftedGrid(
    44,
    38,
    (u, v) => {
      const z = zMin + (zMax - zMin) * u;
      const s = v * 2 - 1;
      const absS = Math.abs(s);
      const x = hoodCornerX(s < 0 ? -1 : 1, absS, z);
      const y = hoodSurfaceY(absS, z);
      return [x, y, z];
    },
    true
  );
}

/**
 * Shared exact McLaren 720S eye-socket teardrop shape patch flush on the smooth nose.
 * `yLift` raises cleanly above the painted hood; `bulge` adds convex optical glass curvature.
 */
function buildEyeSocketPatch(
  side: 1 | -1,
  yLift: number,
  bulge = 0,
  widthScale = 1.0
): THREE.BufferGeometry {
  return buildLoftedGrid(
    24,
    12,
    (u, v) => {
      const absS = clamp(0.40 + u * 0.56, 0.40, 0.96);
      const t = u;
      const zCenter = 2.185 - Math.pow(t, 1.08) * 0.315;
      const halfZ = (0.012 + 0.106 * Math.sin(Math.pow(t, 0.72) * Math.PI)) * widthScale;
      const w = v * 2 - 1; // -1 rear lip .. +1 front lip
      const z = clamp(zCenter + w * halfZ, 1.74, 2.265);
      const x = hoodCornerX(side, absS, z);
      const dome = Math.pow(Math.max(0, Math.sin(t * Math.PI)), 0.7) * Math.pow(Math.max(0, 1 - w * w), 0.75);
      const y = hoodSurfaceY(absS, z) + yLift + bulge * dome;
      return [x, y, z + bulge * 0.25 * dome];
    },
    side === 1
  );
}

/** Sharp low sculpted front bumper fascia (no bulbous chin poking through plate!) */
function buildFrontBumperWrap(): THREE.BufferGeometry {
  return buildLoftedGrid(
    16,
    32,
    (u, v) => {
      const s = v * 2 - 1;
      const absS = Math.abs(s);
      const yBot = 0.136 + 0.018 * Math.pow(absS, 2.0);
      const yTop = hoodSurfaceY(absS, 2.28);
      const y = yBot + (yTop - yBot) * u;

      const edgeHw = halfWidthAt(2.28) - 0.055 * u - 0.055 * Math.pow(1 - u, 1.8);
      const x = s * edgeHw;

      // Crisp sharp wedge nose sweep (never bulbous past z = 2.27!)
      const wrapBack = Math.pow(absS, 1.85) * 0.25;
      const noseLean = (1 - u) * 0.025;
      const z = 2.245 + noseLean - wrapBack;
      return [x, y, z];
    },
    true
  );
}

/** Rear engine deck & upper tail surrounding flying buttresses + mesh vents */
function buildRearDeckSurface(): THREE.BufferGeometry {
  const zMin = -2.24;
  const zMax = -0.35;
  return buildLoftedGrid(
    30,
    26,
    (u, v) => {
      const z = zMin + (zMax - zMin) * u;
      const s = v * 2 - 1;
      const absS = Math.abs(s);
      const edgeHw = halfWidthAt(z) - 0.095;
      const x = s * edgeHw;
      const yEdge = beltlineYAt(z);
      // Recessed center engine bay cove between muscular flared rear haunches
      const bayMask = smoothstep(-2.08, -1.68, z) * (1 - smoothstep(-0.72, -0.35, z));
      const bayDip = 0.075 * (1 - smoothstep(0.28, 0.72, absS)) * bayMask;
      const centerCrown = 0.018 * (1 - absS * absS);
      return [x, yEdge + centerCrown - bayDip, z];
    },
    false
  );
}

/** Clean recessed rear fascia backing (strictly behind grille mesh — ZERO bulge through rear!) */
function buildRearTailSurround(): THREE.BufferGeometry {
  return buildLoftedGrid(
    12,
    28,
    (u, v) => {
      const s = v * 2 - 1;
      const absS = Math.abs(s);
      const yBot = 0.165 + 0.025 * Math.pow(absS, 2.0);
      const yTop = beltlineYAt(-2.24) + 0.014 * (1 - absS * absS);
      const y = yBot + (yTop - yBot) * u;
      const hw = halfWidthAt(-2.24) - 0.08 * u;
      const x = s * hw;
      // Flush outer corners, safely tucked FORWARD (positive Z) so grille & plate never clip!
      const z = -2.205 + Math.pow(absS, 2.2) * 0.12;
      return [x, y, z];
    },
    false
  );
}

/** Low-profile curved tire profile using LatheGeometry (flush with y = 0!) */
function createTireLatheGeometry(outerR: number, width: number): THREE.LatheGeometry {
  const halfW = width * 0.5;
  const innerR = outerR * 0.715;
  const shoulderR = outerR - 0.016;
  const pts = [
    new THREE.Vector2(innerR, -halfW + 0.012),
    new THREE.Vector2(innerR + 0.02, -halfW),
    new THREE.Vector2(shoulderR, -halfW + 0.008),
    new THREE.Vector2(outerR, -halfW + 0.032),
    new THREE.Vector2(outerR, halfW - 0.032),
    new THREE.Vector2(shoulderR, halfW - 0.008),
    new THREE.Vector2(innerR + 0.02, halfW),
    new THREE.Vector2(innerR, halfW - 0.012),
    new THREE.Vector2(innerR, -halfW + 0.012),
  ];
  const geo = new THREE.LatheGeometry(pts, 40);
  geo.rotateZ(Math.PI / 2); // Tire rolls around X axis
  geo.computeVertexNormals();
  return geo;
}

/** Sculpted contoured supercar bucket seat */
function buildBucketSeatGeometry(): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  s.moveTo(-0.22, 0.0);
  s.lineTo(0.24, 0.0);
  s.quadraticCurveTo(0.27, 0.08, 0.16, 0.14);
  s.lineTo(-0.08, 0.16);
  // Reclined back bolster rising up into integrated racing headrest
  s.lineTo(-0.28, 0.78);
  s.quadraticCurveTo(-0.30, 0.90, -0.21, 0.90);
  s.quadraticCurveTo(-0.13, 0.88, -0.14, 0.72);
  s.lineTo(-0.04, 0.24);
  s.quadraticCurveTo(-0.08, 0.14, -0.22, 0.0);
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.34,
    bevelEnabled: true,
    bevelThickness: 0.048,
    bevelSize: 0.026,
    bevelSegments: 4,
    curveSegments: 14,
  });
  geo.translate(0, 0, -0.17);
  geo.rotateY(-Math.PI / 2); // seat faces +Z
  geo.computeVertexNormals();
  return geo;
}

/** Sleek LOW aerodynamic Spider flying buttress fin (flush with rear deck — NOT tall pillars!) */
function buildFlyingButtressGeometry(): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  s.moveTo(-1.58, 0.77);
  s.bezierCurveTo(-1.18, 0.90, -0.78, 0.93, -0.44, 0.92);
  s.lineTo(-0.36, 0.80);
  s.lineTo(-1.50, 0.75);
  s.closePath();

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.065,
    bevelEnabled: true,
    bevelThickness: 0.022,
    bevelSize: 0.016,
    bevelSegments: 3,
    curveSegments: 16,
  });
  geo.translate(0, 0, -0.0325);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/** Open 10-spoke twin-Y black forged supercar wheel with visible Papaya Orange brake caliper */
function createMcLarenForgedWheel(
  radius: number,
  width: number,
  isLeft: boolean,
  materials: {
    tireMat: THREE.MeshStandardMaterial;
    rimMat: THREE.MeshStandardMaterial;
    rotorMat: THREE.MeshStandardMaterial;
    caliperMat: THREE.MeshStandardMaterial;
    hubBadgeMat: THREE.MeshStandardMaterial;
  }
): THREE.Group {
  const g = new THREE.Group();
  const outSign = isLeft ? -1 : 1;

  // Curved low-profile tire sitting flush on ground
  const tire = new THREE.Mesh(createTireLatheGeometry(radius, width), materials.tireMat);
  tire.castShadow = true;
  tire.receiveShadow = true;
  g.add(tire);

  const rimR = radius * 0.725;
  // Open hollow outer rim barrel (NOT a solid disc!)
  const barrel = new THREE.Mesh(
    new THREE.CylinderGeometry(rimR, rimR, width * 0.88, 36, 1, true),
    materials.rimMat
  );
  barrel.rotation.z = Math.PI / 2;
  g.add(barrel);

  // Machined metallic outer lip ring
  const lip = new THREE.Mesh(
    new THREE.TorusGeometry(rimR - 0.008, 0.014, 12, 36),
    materials.rimMat
  );
  lip.rotation.y = Math.PI / 2;
  lip.position.x = outSign * (width * 0.44);
  g.add(lip);

  // Brushed silver cross-drilled carbon-ceramic brake rotor behind open spokes
  const rotorR = rimR * 0.80;
  const rotor = new THREE.Mesh(
    new THREE.CylinderGeometry(rotorR, rotorR, 0.028, 32),
    materials.rotorMat
  );
  rotor.rotation.z = Math.PI / 2;
  rotor.position.x = outSign * (width * 0.07);
  g.add(rotor);

  // Dark inner rotor hat
  const hat = new THREE.Mesh(
    new THREE.CylinderGeometry(rotorR * 0.42, rotorR * 0.42, 0.036, 20),
    materials.rimMat
  );
  hat.rotation.z = Math.PI / 2;
  hat.position.x = outSign * (width * 0.08);
  g.add(hat);

  // Vibrant McLaren Papaya Orange 6-piston brake caliper (clearly visible through open spokes!)
  const caliper = new THREE.Mesh(
    new THREE.BoxGeometry(0.068, rotorR * 0.62, rotorR * 0.44),
    materials.caliperMat
  );
  caliper.position.set(outSign * (width * 0.14), 0.02, -rotorR * 0.64);
  g.add(caliper);

  // 10 crisp THIN radial black forged alloy spokes (ZERO triangle/star misalignment!)
  const spokeCount = 10;
  const spokeFaceX = outSign * (width * 0.30);
  const spokeLen = rimR * 0.92;
  const midR = rimR * 0.50;
  for (let i = 0; i < spokeCount; i++) {
    const ang = (i / spokeCount) * Math.PI * 2;
    const spoke = new THREE.Mesh(
      new THREE.BoxGeometry(0.020, spokeLen, 0.015),
      materials.rimMat
    );
    // R_x(ang) * (0,1,0) = (0, cos(ang), sin(ang)) → exact radial spoke!
    spoke.position.set(
      spokeFaceX,
      Math.cos(ang) * midR,
      Math.sin(ang) * midR
    );
    spoke.rotation.x = ang;
    g.add(spoke);
  }

  // Center-lock hub & W cap badge
  const hub = new THREE.Mesh(
    new THREE.CylinderGeometry(0.056, 0.066, 0.045, 20),
    materials.rimMat
  );
  hub.rotation.z = Math.PI / 2;
  hub.position.x = outSign * (width * 0.32);
  g.add(hub);

  const badge = new THREE.Mesh(
    new THREE.CircleGeometry(0.036, 20),
    materials.hubBadgeMat
  );
  badge.rotation.y = isLeft ? -Math.PI / 2 : Math.PI / 2;
  badge.position.x = outSign * (width * 0.345);
  g.add(badge);

  return g;
}

/* ==========================================================================
   MAIN BUILDER — REAL-LIFE CURVED McLAREN 720S SPIDER
   ========================================================================== */

export function buildMcLarenMesh(options?: {
  scale?: number;
  withLightCones?: boolean;
  initialColorHex?: string;
  initialUnderglowHex?: number;
}): McLarenAssembly {
  const scale = options?.scale ?? 1;
  const withLightCones = options?.withLightCones ?? false;

  const group = new THREE.Group();
  group.name = 'mclaren-720s-spider';

  const bodyRoot = new THREE.Group();
  group.add(bodyRoot);

  // Procedural Canvas textures (zero 404s)
  const honeycombTex = createHoneycombMeshTexture(4, 2);
  const engineVentTex = createHoneycombMeshTexture(6, 3);
  const carbonTex = createCarbonWeaveTexture();
  const clusterTex = createDigitalClusterTexture();
  const wBadgeTex = createWBadgeTexture();
  const floorGlowTex = createUniversalFloorGlowTexture();
  const innerGlowTex = createLensInnerGlowTexture();
  const floorLandingTex = createSoftFloorLandingTexture();
  const badge720Tex = createMcLarenBadgeTexture();

  // ---- PBR Materials (Tokyo Cyan Clearcoat, Carbon Fiber, Glass, Papaya Calipers) ----
  const paintMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(options?.initialColorHex ?? '#00C2D1'),
    metalness: 0.56,
    roughness: 0.16,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    reflectivity: 0.95,
    side: THREE.DoubleSide,
  });

  const carbonMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: carbonTex,
    roughness: 0.34,
    metalness: 0.35,
    clearcoat: 0.72,
    clearcoatRoughness: 0.18,
  });

  const glossBlackMat = new THREE.MeshPhysicalMaterial({
    color: 0x0b0c10,
    roughness: 0.18,
    metalness: 0.55,
    clearcoat: 0.95,
    clearcoatRoughness: 0.08,
  });

  const matteDarkMat = new THREE.MeshStandardMaterial({
    color: 0x090a0d,
    roughness: 0.85,
    metalness: 0.12,
    side: THREE.DoubleSide,
  });

  const honeycombMat = new THREE.MeshStandardMaterial({
    color: 0x22262e,
    map: honeycombTex,
    roughness: 0.9,
    metalness: 0.14,
    side: THREE.DoubleSide,
  });

  const engineMeshMat = new THREE.MeshStandardMaterial({
    color: 0x1b1f26,
    map: engineVentTex,
    roughness: 0.92,
    metalness: 0.12,
    side: THREE.DoubleSide,
  });

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0e1820,
    metalness: 0.12,
    roughness: 0.04,
    transparent: true,
    opacity: 0.44,
    clearcoat: 1.0,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const exhaustMat = new THREE.MeshStandardMaterial({
    color: 0xc2c9d2,
    metalness: 0.92,
    roughness: 0.2,
  });

  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x0f1014,
    roughness: 0.78,
    metalness: 0.05,
  });

  const rimMat = new THREE.MeshStandardMaterial({
    color: 0x14161b,
    metalness: 0.78,
    roughness: 0.28,
  });

  const rotorMat = new THREE.MeshStandardMaterial({
    color: 0xc8ced8,
    metalness: 0.9,
    roughness: 0.26,
  });

  // Signature McLaren Papaya Orange calipers!
  const caliperMat = new THREE.MeshStandardMaterial({
    color: 0xff6a00,
    metalness: 0.42,
    roughness: 0.24,
  });

  const hubBadgeMat = new THREE.MeshStandardMaterial({
    map: wBadgeTex,
    roughness: 0.28,
    metalness: 0.62,
  });

  const leatherMat = new THREE.MeshStandardMaterial({
    color: 0x141418,
    roughness: 0.72,
    metalness: 0.08,
  });

  const stitchMat = new THREE.MeshStandardMaterial({
    color: 0xff6a00,
    roughness: 0.42,
    metalness: 0.22,
  });

  // STEADY headlights & LED blades behind clear glass lens (dark when OFF, bright crisp white when ON — NEVER flash!)
  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0x1a202a,
    emissive: 0xfff8ee,
    emissiveIntensity: 0.0,
    roughness: 0.06,
    metalness: 0.25,
  });
  const drlBladeMat = new THREE.MeshStandardMaterial({
    color: 0x7b8696,
    emissive: 0xffffff,
    emissiveIntensity: 0.0,
    roughness: 0.12,
    metalness: 0.18,
  });

  // STEADY taillights (NEVER flash/pulse with music)
  const taillightMat = new THREE.MeshStandardMaterial({
    color: 0x980814,
    emissive: 0xff1628,
    emissiveIntensity: 0.14,
    roughness: 0.14,
    metalness: 0.18,
  });

  // Underglow ONLY ("Show Lights") — gentle beat breathing when music plays
  const initialGlowHex = options?.initialUnderglowHex ?? 0x00e5ff;
  const activeGlowColor = new THREE.Color(initialGlowHex);
  const underglowStripMat = new THREE.MeshStandardMaterial({
    color: initialGlowHex,
    emissive: initialGlowHex,
    emissiveIntensity: 1.0,
    roughness: 0.2,
  });

  const floorGlowMat = new THREE.MeshBasicMaterial({
    map: floorGlowTex,
    color: initialGlowHex,
    transparent: true,
    opacity: 0.22,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const clusterMat = new THREE.MeshStandardMaterial({
    map: clusterTex,
    emissiveMap: clusterTex,
    emissive: 0xffffff,
    emissiveIntensity: 0.72,
    roughness: 0.25,
  });

  const badge720Mat = new THREE.MeshStandardMaterial({
    map: badge720Tex,
    transparent: true,
    roughness: 0.24,
    metalness: 0.65,
  });

  /* --------------------------------------------------------------------------
     1. CONTINUOUS SCULPTED LOFTED BODY SHELL (NO BOXY SLABS, NO PONTOONS!)
     -------------------------------------------------------------------------- */
  const leftFrontQuarter = new THREE.Mesh(
    buildCurvedSidePanel(-1, 0.56, 2.26, 24, 14, true, true),
    paintMat
  );
  leftFrontQuarter.castShadow = true;
  leftFrontQuarter.receiveShadow = true;
  bodyRoot.add(leftFrontQuarter);

  const rightFrontQuarter = new THREE.Mesh(
    buildCurvedSidePanel(1, 0.56, 2.26, 24, 14, true, true),
    paintMat
  );
  rightFrontQuarter.castShadow = true;
  rightFrontQuarter.receiveShadow = true;
  bodyRoot.add(rightFrontQuarter);

  const leftRearQuarter = new THREE.Mesh(
    buildCurvedSidePanel(-1, -2.24, -0.58, 26, 14, true, true),
    paintMat
  );
  leftRearQuarter.castShadow = true;
  leftRearQuarter.receiveShadow = true;
  bodyRoot.add(leftRearQuarter);

  const rightRearQuarter = new THREE.Mesh(
    buildCurvedSidePanel(1, -2.24, -0.58, 26, 14, true, true),
    paintMat
  );
  rightRearQuarter.castShadow = true;
  rightRearQuarter.receiveShadow = true;
  bodyRoot.add(rightRearQuarter);

  // Sculpted curved recessed side intake channel flowing cleanly into rear haunch (NO flat black box!)
  [-1, 1].forEach((side) => {
    const s = side as 1 | -1;
    const intakeGeo = buildLoftedGrid(
      18,
      10,
      (u, v) => {
        const z = -0.84 + u * 1.18;
        const tEnv = Math.sin(Math.pow(u, 0.72) * Math.PI);
        const vCenter = 0.56 - 0.10 * smoothstep(-0.75, 0.34, z);
        const vSpan = 0.18 * tEnv;
        const vv = clamp(vCenter + (v * 2 - 1) * vSpan, 0.24, 0.84);
        const yBot = bottomYAt(z);
        const yTop = beltlineYAt(z);
        const y = yBot + (yTop - yBot) * vv;
        const hw = halfWidthAt(z);
        const bellyOut = Math.sin(Math.pow(vv, 0.85) * Math.PI) * 0.046;
        const topTuck = Math.pow(vv, 2.3) * 0.095;
        const rockerTuck = Math.pow(1 - vv, 2.6) * 0.055;
        const channel = sideChannelIndentAt(z, vv);
        const depthBias = 0.008 * Math.sin(v * Math.PI) * tEnv;
        const xMag = Math.max(0.18, hw + bellyOut - topTuck - rockerTuck - channel + depthBias * 0.35 - 0.003);
        return [s * xMag, y, z];
      },
      s === -1
    );
    bodyRoot.add(new THREE.Mesh(intakeGeo, matteDarkMat));
  });

  // Sculpted hood + nose valley surface (clean, smooth, unbroken — zero smiley seam or protruding ducts!)
  const hood = new THREE.Mesh(buildHoodAndNoseSurface(), paintMat);
  hood.castShadow = true;
  hood.receiveShadow = true;
  bodyRoot.add(hood);

  // Nose tip 720S emblem
  const noseBadge = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.042), badge720Mat);
  noseBadge.position.set(0, 0.445, 2.09);
  noseBadge.rotation.x = -1.24;
  bodyRoot.add(noseBadge);

  // Curved front bumper wrap + twin lower intakes + carbon splitter
  const frontBumper = new THREE.Mesh(buildFrontBumperWrap(), paintMat);
  frontBumper.castShadow = true;
  frontBumper.receiveShadow = true;
  bodyRoot.add(frontBumper);

  // Sharp low carbon-black front splitter lip projecting cleanly at bottom of nose
  const splitterShape = new THREE.Shape();
  splitterShape.moveTo(-0.84, 1.78);
  splitterShape.quadraticCurveTo(-0.62, 2.30, 0, 2.355);
  splitterShape.quadraticCurveTo(0.62, 2.30, 0.84, 1.78);
  splitterShape.lineTo(-0.84, 1.78);
  const splitterGeo = new THREE.ExtrudeGeometry(splitterShape, {
    depth: 0.024,
    bevelEnabled: true,
    bevelThickness: 0.006,
    bevelSize: 0.010,
    bevelSegments: 2,
  });
  splitterGeo.rotateX(Math.PI / 2);
  const frontSplitter = new THREE.Mesh(splitterGeo, glossBlackMat);
  frontSplitter.position.y = 0.14;
  bodyRoot.add(frontSplitter);

  // Twin sculpted dark bumper corner intakes (Photo 1 aggressive chin!)
  [-1, 1].forEach((side) => {
    const cornerIntake = new THREE.Mesh(
      new THREE.SphereGeometry(0.19, 18, 12),
      matteDarkMat
    );
    cornerIntake.scale.set(1.25, 0.42, 0.48);
    cornerIntake.position.set(side * 0.47, 0.228, 2.13);
    cornerIntake.rotation.y = side * -0.34;
    bodyRoot.add(cornerIntake);

    // Subtle body-colored horizontal splitter vane inside intake
    const vane = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.018, 0.08), carbonMat);
    vane.position.set(side * 0.49, 0.215, 2.16);
    vane.rotation.y = side * -0.34;
    bodyRoot.add(vane);
  });

  // Lower central radiator dark mouth
  const centerIntake = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.075, 0.08), honeycombMat);
  centerIntake.position.set(0, 0.185, 2.23);
  bodyRoot.add(centerIntake);

  // Sculpted rear deck & tail surround
  const rearDeck = new THREE.Mesh(buildRearDeckSurface(), paintMat);
  rearDeck.castShadow = true;
  rearDeck.receiveShadow = true;
  bodyRoot.add(rearDeck);

  const rearSurround = new THREE.Mesh(buildRearTailSurround(), paintMat);
  rearSurround.castShadow = true;
  bodyRoot.add(rearSurround);

  // Dark inner wheel well arch liners (tight seal behind staggered wheels)
  [-1, 1].forEach((side) => {
    bodyRoot.add(
      new THREE.Mesh(
        buildWheelArchLiner(side as 1 | -1, FRONT_Z, WHEEL_FRONT_R, ARCH_FRONT_R - 0.008, 0.34),
        matteDarkMat
      )
    );
    bodyRoot.add(
      new THREE.Mesh(
        buildWheelArchLiner(side as 1 | -1, REAR_Z, WHEEL_REAR_R, ARCH_REAR_R - 0.008, 0.38),
        matteDarkMat
      )
    );
  });

  // Solid dark undertray chassis floor + low carbon side sill skirts
  const undertray = new THREE.Mesh(new THREE.BoxGeometry(1.54, 0.055, 3.88), matteDarkMat);
  undertray.position.set(0, 0.135, 0.01);
  bodyRoot.add(undertray);

  [-1, 1].forEach((side) => {
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.032, 1.88), carbonMat);
    skirt.position.set(side * 0.875, 0.138, 0.02);
    bodyRoot.add(skirt);

    // Side winglet flick right ahead of rear wheel
    const flick = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.12, 0.16), carbonMat);
    flick.position.set(side * 0.915, 0.19, -0.84);
    bodyRoot.add(flick);

    // Gloss-black side sill trim visible when dihedral doors swing UP!
    const sillInner = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.10, 1.18), carbonMat);
    sillInner.position.set(side * 0.72, 0.25, -0.02);
    bodyRoot.add(sillInner);
  });

  /* --------------------------------------------------------------------------
     2. AUTHENTIC McLAREN 720S SPIDER "GLASSES" CLEAR GLASS LENS HEADLIGHTS
        Clear curved optical glass lens flush on smooth nose — visible 3D bulb +
        vertical LED DRL blade inside — light beams start EXACTLY at glass center!
     -------------------------------------------------------------------------- */
  const headlightsHit = new THREE.Group();
  bodyRoot.add(headlightsHit);

  const beamRigs: GlassLensBeamRig[] = [];
  const floorLandingPoolMat = new THREE.MeshBasicMaterial({
    map: floorLandingTex,
    color: 0xfff8ee,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const socketBackingMat = new THREE.MeshStandardMaterial({
    color: 0x6e7a8c,
    roughness: 0.15,
    metalness: 0.90,
    side: THREE.DoubleSide,
  });
  const smokedCoverMat = new THREE.MeshPhysicalMaterial({
    color: 0xe8f4ff,
    transparent: true,
    opacity: 0.28,
    roughness: 0.02,
    metalness: 0.08,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    reflectivity: 1.0,
    ior: 1.52,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const projectorHousingMat = new THREE.MeshStandardMaterial({
    color: 0xd0d8e4,
    roughness: 0.14,
    metalness: 0.94,
  });
  const projectorDomeMat = new THREE.MeshPhysicalMaterial({
    color: 0x9ab8d8,
    transparent: true,
    opacity: 0.34,
    roughness: 0.03,
    metalness: 0.12,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    depthWrite: false,
  });

  [-1, 1].forEach((side) => {
    const s = side as 1 | -1;
    const podGroup = new THREE.Group();
    podGroup.name = s === -1 ? 'mclaren-headlight-left' : 'mclaren-headlight-right';
    bodyRoot.add(podGroup);

    // 1. Smooth metallic dark-chrome reflector backing seated flush on smooth cyan nose (NO jagged hole!)
    const socketBacking = new THREE.Mesh(
      buildEyeSocketPatch(s, 0.004, -0.002, 1.0),
      socketBackingMat
    );
    socketBacking.renderOrder = 1;
    podGroup.add(socketBacking);

    // 2. Sleek gloss-black "glasses frame" perimeter rim wrapping the exact smooth 720S eye-socket
    const rimPts: THREE.Vector3[] = [];
    for (let i = 0; i <= 14; i++) {
      const t = i / 14;
      const absS = 0.40 + t * 0.56;
      const zC = 2.185 - Math.pow(t, 1.08) * 0.315;
      const hZ = 0.012 + 0.106 * Math.sin(Math.pow(t, 0.72) * Math.PI);
      const z = clamp(zC + hZ * 0.98, 1.74, 2.265);
      rimPts.push(new THREE.Vector3(hoodCornerX(s, absS, z), hoodSurfaceY(absS, z) + 0.007, z));
    }
    for (let i = 14; i >= 0; i--) {
      const t = i / 14;
      const absS = 0.40 + t * 0.56;
      const zC = 2.185 - Math.pow(t, 1.08) * 0.315;
      const hZ = 0.012 + 0.106 * Math.sin(Math.pow(t, 0.72) * Math.PI);
      const z = clamp(zC - hZ * 0.98, 1.74, 2.265);
      rimPts.push(new THREE.Vector3(hoodCornerX(s, absS, z), hoodSurfaceY(absS, z) + 0.007, z));
    }
    const socketRim = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rimPts, true), 44, 0.0044, 8, true),
      glossBlackMat
    );
    socketRim.renderOrder = 2;
    podGroup.add(socketRim);

    // 3. Visible 3D round projector bulb centered inside the clear glass eye-socket!
    const pT = 0.44;
    const pAbsS = 0.40 + pT * 0.56;
    const pZc = 2.185 - Math.pow(pT, 1.08) * 0.315 + 0.012;
    const bx = hoodCornerX(s, pAbsS, pZc);
    const by = hoodSurfaceY(pAbsS, pZc) + 0.018;
    const bz = pZc;

    const projGroup = new THREE.Group();
    projGroup.position.set(bx, by, bz);
    projGroup.rotation.y = s * 0.30;
    projGroup.rotation.x = -0.28;

    const projRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.029, 0.0052, 10, 24),
      projectorHousingMat
    );
    projRing.renderOrder = 3;
    projGroup.add(projRing);

    const projBarrel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.028, 0.022, 0.016, 18),
      socketBackingMat
    );
    projBarrel.rotation.x = Math.PI / 2;
    projBarrel.position.z = -0.006;
    projBarrel.renderOrder = 2;
    projGroup.add(projBarrel);

    const projBulbCore = new THREE.Mesh(
      new THREE.CircleGeometry(0.021, 20),
      headlightMat
    );
    projBulbCore.position.z = 0.002;
    projBulbCore.renderOrder = 3;
    projGroup.add(projBulbCore);

    const projGlassDome = new THREE.Mesh(
      new THREE.SphereGeometry(0.022, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.5),
      projectorDomeMat
    );
    projGlassDome.rotation.x = Math.PI / 2;
    projGlassDome.scale.set(1, 1, 0.55);
    projGlassDome.position.z = 0.002;
    projGlassDome.renderOrder = 4;
    projGroup.add(projGlassDome);

    podGroup.add(projGroup);

    // 4. Signature McLaren 720S vertical/angled slim LED DRL blade cutting cleanly inside the outer socket!
    const vertBladePts: THREE.Vector3[] = [];
    const vT = 0.72;
    const vAbsS = 0.40 + vT * 0.56;
    const vZc = 2.185 - Math.pow(vT, 1.08) * 0.315;
    const vHz = 0.012 + 0.106 * Math.sin(Math.pow(vT, 0.72) * Math.PI);
    for (let i = 0; i <= 6; i++) {
      const w = -0.62 + (i / 6) * 1.24;
      const z = clamp(vZc + w * vHz, 1.76, 2.25);
      const tShift = vAbsS - (i / 6) * 0.04;
      const x = hoodCornerX(s, tShift, z);
      const y = hoodSurfaceY(tShift, z) + 0.016;
      vertBladePts.push(new THREE.Vector3(x, y, z + 0.004));
    }
    const verticalLedBlade = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(vertBladePts), 14, 0.0072, 8, false),
      drlBladeMat
    );
    verticalLedBlade.renderOrder = 3;
    podGroup.add(verticalLedBlade);

    // Lower slim horizontal DRL edge blade running forward beneath the projector inside the glass
    const lowerBladePts: THREE.Vector3[] = [];
    for (let i = 0; i <= 10; i++) {
      const t = 0.14 + (i / 10) * 0.58;
      const absS = 0.40 + t * 0.56;
      const zC = 2.185 - Math.pow(t, 1.08) * 0.315;
      const hZ = 0.012 + 0.106 * Math.sin(Math.pow(t, 0.72) * Math.PI);
      const z = clamp(zC + hZ * 0.64, 1.76, 2.255);
      const x = hoodCornerX(s, absS, z);
      const y = hoodSurfaceY(absS, z) + 0.015;
      lowerBladePts.push(new THREE.Vector3(x, y, z + 0.004));
    }
    const lowerLedBlade = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(lowerBladePts), 18, 0.0058, 8, false),
      drlBladeMat
    );
    lowerLedBlade.renderOrder = 3;
    podGroup.add(lowerLedBlade);

    // 5. Clear, curved, glossy optical GLASS lens cover ("glasses lens") enclosing the bulb & blades!
    const lensCover = new THREE.Mesh(
      buildEyeSocketPatch(s, 0.009, 0.022, 0.99),
      smokedCoverMat
    );
    lensCover.renderOrder = 6;
    podGroup.add(lensCover);

    // Flush subtle outer amber corner reflector tucked along outer fender skirt
    const marker = new THREE.Mesh(
      new THREE.BoxGeometry(0.010, 0.018, 0.095),
      new THREE.MeshStandardMaterial({ color: 0xff7700, emissive: 0xff4400, emissiveIntensity: 0.18, roughness: 0.22 })
    );
    marker.position.set(s * 0.865, 0.445, 1.76);
    marker.rotation.y = s * -0.18;
    bodyRoot.add(marker);

    // Tight separated invisible Mesh hitbox strictly covering this glass eye-socket lens only
    const hlHitBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.20, 0.38),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hlHitBox.position.set(s * 0.58, 0.43, 2.02);
    hlHitBox.userData = { action: 'car-headlights', carId: 'mclaren' };
    headlightsHit.add(hlHitBox);

    // 6. Beam origin anchored EXACTLY at the center of this glass lens projector bulb, pointing straight forward & 5° down!
    const rig = createGlassLensBeamRig({
      parentGroup: podGroup,
      floorHost: bodyRoot,
      lensLocalPos: new THREE.Vector3(bx, by + 0.002, bz + 0.018),
      shaftStartRadius: 0.028,
      shaftEndRadius: 0.30,
      shaftLength: 3.8,
      angleDownRad: (5 * Math.PI) / 180,
      poolDist: 2.25,
      poolWidth: 1.28,
      poolLength: 3.4,
      floorY: 0.014,
      yawOutward: s * 0.04,
      innerGlowTex,
      floorLandingTex,
      floorPoolMat: floorLandingPoolMat,
      withLightCones,
    });
    beamRigs.push(rig);
  });

  /* --------------------------------------------------------------------------
     3. CLEAN SUPERCAR REAR — SLIM FULL-WIDTH LED, LOW DIFFUSER, CENTER EXHAUST
        (ZERO cartoon face, ZERO white circles up high, ZERO purple bulge!)
     -------------------------------------------------------------------------- */
  // Flat matte-black honeycomb rear mesh panel cleanly in front of rear backing
  const rearGrille = new THREE.Mesh(new THREE.PlaneGeometry(1.44, 0.42), honeycombMat);
  rearGrille.position.set(0, 0.56, -2.238);
  rearGrille.rotation.y = Math.PI;
  bodyRoot.add(rearGrille);

  // Clean gloss-black bezel frame capping top of rear grille
  const rearTopTrim = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.036, 0.06), glossBlackMat);
  rearTopTrim.position.set(0, 0.745, -2.225);
  bodyRoot.add(rearTopTrim);

  // 1 SLIM, CONTINUOUS, FULL-WIDTH RED LED TAILLIGHT LINE across the rear (steady, NEVER flashes!)
  const fullTailCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.73, 0.695, -2.185),
    new THREE.Vector3(-0.46, 0.70, -2.238),
    new THREE.Vector3(0.0, 0.70, -2.248),
    new THREE.Vector3(0.46, 0.70, -2.238),
    new THREE.Vector3(0.73, 0.695, -2.185),
  ]);
  const fullTailBlade = new THREE.Mesh(
    new THREE.TubeGeometry(fullTailCurve, 32, 0.011, 8, false),
    taillightMat
  );
  bodyRoot.add(fullTailBlade);

  // Aggressive LOW black rear diffuser with 6 vertical aero fins
  const diffuserBase = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.19, 0.24), glossBlackMat);
  diffuserBase.position.set(0, 0.225, -2.19);
  diffuserBase.rotation.x = 0.20;
  bodyRoot.add(diffuserBase);

  [-0.58, -0.36, -0.22, 0.22, 0.36, 0.58].forEach((fx) => {
    const strake = new THREE.Mesh(new THREE.BoxGeometry(0.020, 0.19, 0.28), carbonMat);
    strake.position.set(fx, 0.215, -2.205);
    strake.rotation.x = 0.20;
    bodyRoot.add(strake);
  });

  // DUAL ROUND EXHAUSTS — CENTERED, LOW, INSIDE THE BLACK DIFFUSER!
  [-0.105, 0.105].forEach((ex) => {
    const pipeOuter = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.046, 0.14, 24), exhaustMat);
    pipeOuter.rotation.x = Math.PI / 2;
    pipeOuter.position.set(ex, 0.235, -2.275);
    bodyRoot.add(pipeOuter);

    const pipeBore = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.148, 20), matteDarkMat);
    pipeBore.rotation.x = Math.PI / 2;
    pipeBore.position.set(ex, 0.235, -2.28);
    bodyRoot.add(pipeBore);
  });

  // Wide curved sculpted Active Rear Wing / Airbrake on twin slim dark struts
  const wingGeo = buildLoftedGrid(
    24,
    8,
    (u, v) => {
      const s = u * 2 - 1;
      const absS = Math.abs(s);
      const x = s * 0.78;
      const arcY = 0.895 - 0.038 * Math.pow(absS, 1.9);
      const arcZ = -2.11 + 0.105 * Math.pow(absS, 1.8);
      const chord = (v - 0.5) * (0.26 - 0.045 * absS);
      const airfoilY = Math.sin(v * Math.PI) * 0.018 - chord * 0.11;
      return [x, arcY + airfoilY, arcZ + chord];
    },
    false
  );
  const rearWing = new THREE.Mesh(wingGeo, paintMat);
  rearWing.castShadow = true;
  bodyRoot.add(rearWing);

  [-0.36, 0.36].forEach((sx) => {
    const strut = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.14, 0.10), glossBlackMat);
    strut.position.set(sx, 0.81, -2.04);
    strut.rotation.x = 0.34;
    bodyRoot.add(strut);
  });

  // Small crisp centered WAVELORD 2255 license plates completely clear of both front & rear panels!
  attachWavelordPlatesToVehicle(bodyRoot, [0, 0.265, 2.292], [0, 0.455, -2.256], {
    width: 0.38,
    height: 0.165,
    frontTiltX: -0.05,
    rearTiltX: 0.0,
  });

  /* --------------------------------------------------------------------------
     4. LOW RAKED SUPERCAR WINDSHIELD, CLEAN CARBON REAR DECK & SMALL ROLL HOOPS
     -------------------------------------------------------------------------- */
  // Thin sleek gloss-black A-pillars sharply raked back (low supercar roofline!)
  [-1, 1].forEach((side) => {
    const pillarPts = [
      new THREE.Vector3(side * 0.77, 0.74, 0.96),
      new THREE.Vector3(side * 0.70, 0.915, 0.56),
      new THREE.Vector3(side * 0.61, 1.06, 0.14),
    ];
    const pillar = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pillarPts), 16, 0.019, 10, false),
      glossBlackMat
    );
    bodyRoot.add(pillar);
  });

  const headerCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.61, 1.06, 0.14),
    new THREE.Vector3(-0.28, 1.08, 0.185),
    new THREE.Vector3(0, 1.086, 0.20),
    new THREE.Vector3(0.28, 1.08, 0.185),
    new THREE.Vector3(0.61, 1.06, 0.14),
  ]);
  const headerBar = new THREE.Mesh(
    new THREE.TubeGeometry(headerCurve, 22, 0.019, 10, false),
    glossBlackMat
  );
  bodyRoot.add(headerBar);

  // Sleek sharply raked tinted optical windshield
  const wsGeo = buildLoftedGrid(
    20,
    10,
    (u, v) => {
      const s = u * 2 - 1;
      const halfBot = 0.76;
      const halfTop = 0.61;
      const hw = halfBot + (halfTop - halfBot) * v;
      const x = s * hw;
      const y = 0.74 + (1.072 - 0.74) * v + (1 - s * s) * 0.014;
      const zBot = 0.96 + (1 - s * s) * 0.12;
      const zTop = 0.14 + (1 - s * s) * 0.06;
      const z = zBot + (zTop - zBot) * v;
      return [x, y, z];
    },
    false
  );
  const windshield = new THREE.Mesh(wsGeo, glassMat);
  bodyRoot.add(windshield);

  // Interior rear-view mirror cleanly tucked inside low windshield header
  const rvMirrorStem = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.055, 8), matteDarkMat);
  rvMirrorStem.position.set(0, 1.045, 0.20);
  bodyRoot.add(rvMirrorStem);
  const rvMirror = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.036, 0.020), glossBlackMat);
  rvMirror.position.set(0, 1.015, 0.21);
  bodyRoot.add(rvMirror);

  // Low sleek Spider aero buttress fins hugging flush into rear deck (NOT thick pillars!)
  const buttressGeo = buildFlyingButtressGeometry();
  [-0.56, 0.56].forEach((bx) => {
    const buttress = new THREE.Mesh(buttressGeo, glossBlackMat);
    buttress.position.set(bx, 0, 0);
    bodyRoot.add(buttress);
  });

  // 2 SMALL thin black roll hoops behind the seats
  [-0.36, 0.36].forEach((hx) => {
    const hoop = new THREE.Mesh(
      new THREE.TorusGeometry(0.092, 0.017, 10, 20, Math.PI),
      glossBlackMat
    );
    hoop.position.set(hx, 0.80, -0.44);
    hoop.rotation.x = -0.16;
    bodyRoot.add(hoop);
  });

  // Low flush dark matte carbon/mesh engine cover across rear deck (ZERO white glare!)
  const engineDeck = new THREE.Mesh(new THREE.PlaneGeometry(0.96, 1.24), engineMeshMat);
  engineDeck.rotation.x = -Math.PI / 2 - 0.035;
  engineDeck.position.set(0, 0.80, -1.24);
  bodyRoot.add(engineDeck);

  // Subtle dark engine bay trim louver bars resting flush on rear mesh
  [-0.18, 0.18].forEach((vx) => {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.012, 0.86), carbonMat);
    slat.position.set(vx, 0.808, -1.24);
    slat.rotation.x = -0.035;
    bodyRoot.add(slat);
  });

  // Hinged rear tonneau deck hatch (lifts smoothly up during Spider roof open/close!)
  const tonneauPivot = new THREE.Group();
  tonneauPivot.name = 'mclaren-tonneau-pivot';
  tonneauPivot.position.set(0, 0.805, -1.36);
  bodyRoot.add(tonneauPivot);

  const tonneauHatch = new THREE.Mesh(
    new THREE.BoxGeometry(0.98, 0.024, 0.84),
    carbonMat
  );
  tonneauHatch.position.set(0, 0.008, 0.42);
  tonneauHatch.castShadow = true;
  tonneauPivot.add(tonneauHatch);

  // Subtle dark trim strip along front lip of tonneau hatch
  const tonneauLip = new THREE.Mesh(
    new THREE.BoxGeometry(0.98, 0.018, 0.04),
    glossBlackMat
  );
  tonneauLip.position.set(0, 0.012, 0.82);
  tonneauPivot.add(tonneauLip);

  // Interactive Retractable Carbon-Fibre Spider Hard-Top Roof
  // Exact coupe closed coordinates: front edge locks flush to windshield header (y=1.086 center / 1.06 corners, z=0.20 / 0.14)
  // Rear edge sweeps back cleanly to z=-0.52 behind seats & over rollover hoops!
  const roofPivot = new THREE.Group();
  roofPivot.name = 'mclaren-spider-roof-pivot';
  bodyRoot.add(roofPivot);

  // Rich dark woven carbon-fiber top skin (normals STRICTLY UPWARD +Y, DoubleSide for safety!)
  const roofCarbonMat = new THREE.MeshPhysicalMaterial({
    color: 0x3b4048,
    map: carbonTex,
    roughness: 0.30,
    metalness: 0.45,
    clearcoat: 0.85,
    clearcoatRoughness: 0.14,
    side: THREE.DoubleSide,
  });

  // Top sculpted curved carbon roof panel (local coordinates centered around roof center at z = -0.16, y = 1.04)
  const buildRoofSkin = (yOff: number, flip: boolean) =>
    buildLoftedGrid(
      20,
      14,
      (u, v) => {
        const s = u * 2 - 1; // -1 left .. +1 right
        // v = 0 rear (-0.36) .. v = 1 front header (+0.34)
        const hw = 0.59 + 0.02 * v;
        const x = s * hw;
        const archX = (1 - s * s) * 0.028;
        const archZ = Math.sin(v * Math.PI) * 0.020;
        const frontSlope = (1 - v) * -0.055; // gently slopes down toward rear buttresses
        const y = 0.012 + archX + archZ + frontSlope + yOff;
        // Front edge curves forward (+0.06) to hug the windshield header bar seamlessly
        const frontCurve = v * (1 - s * s) * 0.06;
        const z = -0.34 + v * 0.68 + frontCurve;
        return [x, y, z];
      },
      flip
    );

  // Outer glossy carbon-fiber roof panel (u=+X, v=+Z -> flip=true => normal UP +Y!)
  const roofPanelTop = new THREE.Mesh(buildRoofSkin(0.012, true), roofCarbonMat);
  roofPanelTop.castShadow = true;
  roofPanelTop.receiveShadow = true;
  roofPivot.add(roofPanelTop);

  // Dark headliner underside so cabin interior looks finished when roof is closed
  const roofPanelUnder = new THREE.Mesh(buildRoofSkin(-0.012, false), leatherMat);
  roofPivot.add(roofPanelUnder);

  // Solid side roof rails joining top carbon panel to windshield header corners & buttresses
  [-1, 1].forEach((s) => {
    const railCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(s * 0.59, -0.048, -0.34),
      new THREE.Vector3(s * 0.60, 0.008, 0.0),
      new THREE.Vector3(s * 0.61, 0.018, 0.31),
    ]);
    const rail = new THREE.Mesh(
      new THREE.TubeGeometry(railCurve, 18, 0.022, 8, false),
      glossBlackMat
    );
    roofPivot.add(rail);
  });

  // Front gloss-black latch header seal bar locking flush to windshield top bar
  const roofFrontBarCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.61, 0.018, 0.31),
    new THREE.Vector3(-0.30, 0.036, 0.365),
    new THREE.Vector3(0, 0.044, 0.382),
    new THREE.Vector3(0.30, 0.036, 0.365),
    new THREE.Vector3(0.61, 0.018, 0.31),
  ]);
  const roofFrontBar = new THREE.Mesh(
    new THREE.TubeGeometry(roofFrontBarCurve, 22, 0.020, 8, false),
    glossBlackMat
  );
  roofPivot.add(roofFrontBar);

  // Rear tinted glass window panel attached to rear edge of carbon roof (tucks away when opening)
  const rearGlassPivot = new THREE.Group();
  rearGlassPivot.position.set(0, -0.042, -0.33);
  roofPivot.add(rearGlassPivot);
  const rearCabinGlass = new THREE.Mesh(
    new THREE.BoxGeometry(0.92, 0.22, 0.016),
    glassMat
  );
  rearCabinGlass.position.set(0, -0.10, -0.04);
  rearCabinGlass.rotation.x = 0.28;
  rearGlassPivot.add(rearCabinGlass);

  // Click target strictly over the cabin roof / cockpit for toggling Spider roof directly
  const roofHit = new THREE.Mesh(
    new THREE.BoxGeometry(1.18, 0.30, 0.82),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  roofHit.position.set(0, 0.94, -0.22);
  roofHit.userData = { action: 'car-roof', carId: 'mclaren' };
  bodyRoot.add(roofHit);

  /* --------------------------------------------------------------------------
     5. SCULPTED OPEN-TOP INTERIOR (Buckets, Digital Cluster, Wheel, Console)
     -------------------------------------------------------------------------- */
  const cabinFloor = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.05, 1.38), matteDarkMat);
  cabinFloor.position.set(0, 0.21, 0.05);
  bodyRoot.add(cabinFloor);

  const bulkhead = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.58, 0.08), leatherMat);
  bulkhead.position.set(0, 0.50, -0.46);
  bodyRoot.add(bulkhead);

  const seatGeo = buildBucketSeatGeometry();
  const seatGroups: THREE.Group[] = [];
  [-0.36, 0.36].forEach((sx) => {
    const seatGroup = new THREE.Group();
    seatGroup.position.set(sx, 0.22, -0.12);
    // Resting scale keeps headrest top at y ≈ 0.92 — cleanly BELOW closed roof underside (y ≈ 1.05)!
    seatGroup.scale.set(0.96, 0.78, 0.96);
    bodyRoot.add(seatGroup);
    seatGroups.push(seatGroup);

    const seat = new THREE.Mesh(seatGeo, leatherMat);
    seatGroup.add(seat);

    // Signature McLaren Papaya Orange shoulder accent strips move together with each seat
    [-0.10, 0.10].forEach((ox) => {
      const accent = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.42, 0.025), stitchMat);
      accent.position.set(ox, 0.42, -0.14);
      accent.rotation.x = -0.28;
      seatGroup.add(accent);
    });
  });

  // Tucked low wrap-around dashboard + digital cluster (never pokes through hood!)
  const dash = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.18, 0.30), leatherMat);
  dash.position.set(0, 0.64, 0.44);
  dash.rotation.x = 0.08;
  bodyRoot.add(dash);

  const dashTrim = new THREE.Mesh(new THREE.BoxGeometry(1.30, 0.012, 0.020), stitchMat);
  dashTrim.position.set(0, 0.70, 0.29);
  bodyRoot.add(dashTrim);

  // Driver's digital instrument cluster (left-hand drive!)
  const cluster = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.095), clusterMat);
  cluster.position.set(-0.36, 0.68, 0.285);
  cluster.rotation.y = Math.PI;
  cluster.rotation.x = 0.14;
  bodyRoot.add(cluster);

  // Angled portrait center infotainment tablet
  const tablet = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.19, 0.020), glossBlackMat);
  tablet.position.set(0, 0.58, 0.34);
  tablet.rotation.x = -0.34;
  bodyRoot.add(tablet);

  // Sculpted center tunnel console
  const consoleBox = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.88), carbonMat);
  consoleBox.position.set(0, 0.33, 0.02);
  bodyRoot.add(consoleBox);

  // Admin-only subtle headrest / cabin TV screen (hidden when Admin is locked!)
  const headrestTvGroup = new THREE.Group();
  headrestTvGroup.position.set(0, 0.74, -0.35);
  headrestTvGroup.rotation.x = -0.10;
  headrestTvGroup.visible = false;
  const tvMount = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.10, 0.04), glossBlackMat);
  tvMount.position.set(0, -0.09, -0.02);
  headrestTvGroup.add(tvMount);
  const tvBezel = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.19, 0.022),
    new THREE.MeshStandardMaterial({ color: 0x101216, roughness: 0.25, metalness: 0.72 })
  );
  headrestTvGroup.add(tvBezel);
  const tvGoldTrim = new THREE.Mesh(
    new THREE.BoxGeometry(0.33, 0.20, 0.012),
    new THREE.MeshStandardMaterial({ color: 0xd4af37, roughness: 0.3, metalness: 0.85 })
  );
  tvGoldTrim.position.z = -0.008;
  headrestTvGroup.add(tvGoldTrim);
  const tvScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.29, 0.16),
    new THREE.MeshStandardMaterial({
      color: 0x0b1622,
      emissive: 0x1e3a5f,
      emissiveIntensity: 0.65,
      roughness: 0.12,
      metalness: 0.25,
    })
  );
  tvScreen.position.z = 0.012;
  headrestTvGroup.add(tvScreen);
  bodyRoot.add(headrestTvGroup);

  // Flat-bottom 3-spoke forged racing steering wheel facing driver (-X)
  const wheelPivot = new THREE.Group();
  wheelPivot.position.set(-0.36, 0.675, 0.21);
  wheelPivot.rotation.x = -0.30;
  bodyRoot.add(wheelPivot);

  const swRim = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.018, 12, 32), leatherMat);
  wheelPivot.add(swRim);

  const swTopMark = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.026, 0.024), stitchMat);
  swTopMark.position.y = 0.145;
  wheelPivot.add(swTopMark);

  const swHub = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.032, 16), carbonMat);
  swHub.rotation.x = Math.PI / 2;
  wheelPivot.add(swHub);

  [0, Math.PI * 0.5, -Math.PI * 0.5].forEach((ang) => {
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.13, 0.016), glossBlackMat);
    spoke.position.set(Math.sin(ang) * 0.068, -Math.cos(ang) * 0.068, -0.008);
    spoke.rotation.z = ang;
    wheelPivot.add(spoke);
  });

  // Steady soft warm cabin dome light (NEVER flashes with music!)
  const interiorDomeLight = new THREE.PointLight(0xffe8c8, 0.16, 2.8, 1.8);
  interiorDomeLight.position.set(0, 0.96, -0.02);
  bodyRoot.add(interiorDomeLight);

  /* --------------------------------------------------------------------------
     6. TRUE DIHEDRAL BUTTERFLY DOORS (Hinge at front-top A-pillar, swing UP + OUT!)
     -------------------------------------------------------------------------- */
  const buildDihedralDoor = (side: 1 | -1) => {
    const sideName = side === -1 ? 'left' : 'right';
    const hx = side * 0.785;
    const hy = 0.715;
    const hz = 0.585;

    // Exact front-top A-pillar dihedral hinge pivot (zero offset at closed angle = 0!)
    const pivot = new THREE.Group();
    pivot.position.set(hx, hy, hz);
    bodyRoot.add(pivot);

    const doorOffset = new THREE.Group();
    doorOffset.position.set(-hx, -hy, -hz);
    pivot.add(doorOffset);

    // Flush curved lofted door skin sharing exact body equations!
    const doorSkin = new THREE.Mesh(
      buildCurvedSidePanel(side, -0.58, 0.56, 18, 14, true, true),
      paintMat
    );
    doorSkin.castShadow = true;
    doorSkin.receiveShadow = true;
    doorOffset.add(doorSkin);

    // Interior carbon/leather door card + papaya orange stitch strip
    const doorCard = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.44, 1.06), leatherMat);
    doorCard.position.set(side * 0.76, 0.49, -0.01);
    doorOffset.add(doorCard);

    const cardAccent = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.018, 0.86), stitchMat);
    cardAccent.position.set(side * 0.76, 0.58, -0.02);
    doorOffset.add(cardAccent);

    // Small sculpted aero wing mirror attached FIRMLY to upper door corner (zero floating!)
    const stalk = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.024, 0.048), glossBlackMat);
    stalk.position.set(side * 0.815, 0.72, 0.50);
    stalk.rotation.z = side * 0.28;
    doorOffset.add(stalk);

    const mirrorHousing = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.052, 0.078), glossBlackMat);
    mirrorHousing.position.set(side * 0.885, 0.752, 0.49);
    mirrorHousing.rotation.y = side * -0.18;
    doorOffset.add(mirrorHousing);

    const mirrorCap = new THREE.Mesh(new THREE.SphereGeometry(0.044, 16, 12), glossBlackMat);
    mirrorCap.scale.set(1.38, 0.62, 0.92);
    mirrorCap.position.set(side * 0.892, 0.758, 0.495);
    doorOffset.add(mirrorCap);

    // Invisible click hitbox covering each door
    const doorHit = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.62, 1.18),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    doorHit.position.set(side * 0.84, 0.48, -0.01);
    doorHit.userData = { action: 'car-door', side: sideName, carId: 'mclaren' };
    doorOffset.add(doorHit);

    const axis = new THREE.Vector3(side * 0.38, -0.35, 0.85).normalize();
    return { pivot, doorHit, axis };
  };

  const leftDoor = buildDihedralDoor(-1);
  const rightDoor = buildDihedralDoor(1);

  /* --------------------------------------------------------------------------
     7. STAGGERED OPEN MULTI-SPOKE BLACK FORGED WHEELS + ORANGE CALIPERS
     -------------------------------------------------------------------------- */
  const wheelMats = { tireMat, rimMat, rotorMat, caliperMat, hubBadgeMat };
  const wheelConfigs: Array<{ pos: [number, number, number]; r: number; w: number; left: boolean }> = [
    { pos: [-0.815, WHEEL_FRONT_R, FRONT_Z], r: WHEEL_FRONT_R, w: 0.245, left: true },
    { pos: [0.815, WHEEL_FRONT_R, FRONT_Z], r: WHEEL_FRONT_R, w: 0.245, left: false },
    { pos: [-0.835, WHEEL_REAR_R, REAR_Z], r: WHEEL_REAR_R, w: 0.295, left: true },
    { pos: [0.835, WHEEL_REAR_R, REAR_Z], r: WHEEL_REAR_R, w: 0.295, left: false },
  ];
  wheelConfigs.forEach(({ pos, r, w, left }) => {
    const wheel = createMcLarenForgedWheel(r, w, left, wheelMats);
    wheel.position.set(...pos);
    bodyRoot.add(wheel);
  });

  /* --------------------------------------------------------------------------
     8. CLEAN UNDERGLOW ("SHOW LIGHTS") + STEADY FORWARD HEADLIGHT GROUND POOLS
        ZERO solid purple rectangles! ZERO giant floating grey cones!
     -------------------------------------------------------------------------- */
  const stripPositions: Array<{ size: [number, number, number]; pos: [number, number, number] }> = [
    { size: [0.032, 0.016, 1.88], pos: [-0.79, 0.115, 0.02] },
    { size: [0.032, 0.016, 1.88], pos: [0.79, 0.115, 0.02] },
    { size: [1.12, 0.016, 0.032], pos: [0, 0.115, 1.82] },
    { size: [1.12, 0.016, 0.032], pos: [0, 0.115, -1.86] },
  ];
  stripPositions.forEach(({ size, pos }) => {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(...size), underglowStripMat);
    strip.position.set(...pos);
    bodyRoot.add(strip);
  });

  // Soft radial transparent AdditiveBlending floor underglow spill (NO hard rectangle!)
  const floorGlowPlane = new THREE.Mesh(new THREE.PlaneGeometry(2.65, 4.95), floorGlowMat);
  floorGlowPlane.rotation.x = -Math.PI / 2;
  floorGlowPlane.position.y = 0.012;
  bodyRoot.add(floorGlowPlane);

  const edgeGlowLights: THREE.PointLight[] = [];
  if (withLightCones) {
    [
      [-0.95, 0.16, 0.0],
      [0.95, 0.16, 0.0],
    ].forEach(([lx, ly, lz]) => {
      const pl = new THREE.PointLight(initialGlowHex, 0.35, 3.2, 2.0);
      pl.position.set(lx, ly, lz);
      bodyRoot.add(pl);
      edgeGlowLights.push(pl);
    });
  }

  // (Glass-origin headlight beams, inner halos, spotlights, and soft elliptical floor pools are attached directly inside each eye-socket lens above.)

  // Outer invisible bounding hitBox for opening the McLaren viewer from the Drawing Desk
  const hitBox = new THREE.Mesh(
    new THREE.BoxGeometry(2.15, 1.28, 4.72),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitBox.position.set(0, 0.64, 0.02);
  hitBox.userData = { action: 'car-open', carId: 'mclaren' };
  bodyRoot.add(hitBox);

  group.scale.setScalar(scale);

  /* --------------------------------------------------------------------------
     9. STATE & SMOOTH KINEMATICS (Safe modulo & clamped dt!)
     -------------------------------------------------------------------------- */
  let targetLeftDoor = 0;
  let targetRightDoor = 0;
  let currentLeftDoor = 0;
  let currentRightDoor = 0;
  // Spider top defaults OPEN (folded down into tonneau deck matching real photos!)
  let targetRoofOpen = 1;
  let currentRoofOpen = 1;
  let headlightsOn = false;
  let underglowOn = true;
  let underglowBrightness = 0.72;
  let talkFlash = 0;
  let beatColorPhase = 0;
  const _cycleColor = new THREE.Color();

  const setPaintColor = (hex: string, underglowHex?: number) => {
    paintMat.color.set(hex);
    if (underglowHex !== undefined) {
      activeGlowColor.setHex(underglowHex);
    }
  };

  const setLeftDoorOpen = (open: boolean) => {
    targetLeftDoor = open ? 1 : 0;
  };
  const setRightDoorOpen = (open: boolean) => {
    targetRightDoor = open ? 1 : 0;
  };
  const setDoorsOpen = (open: boolean) => {
    targetLeftDoor = open ? 1 : 0;
    targetRightDoor = open ? 1 : 0;
  };
  const setRoofOpen = (open: boolean) => {
    const next = open ? 1 : 0;
    // Ignore double-taps while the 4-step roof choreography is actively running
    if (Math.abs(targetRoofOpen - currentRoofOpen) > 0.0005 && next !== targetRoofOpen) {
      return;
    }
    targetRoofOpen = next;
  };
  const isRoofAnimating = () => Math.abs(targetRoofOpen - currentRoofOpen) > 0.0005;
  const setHeadlightsOn = (on: boolean) => {
    headlightsOn = on;
  };
  const setUnderglowOn = (on: boolean) => {
    underglowOn = on;
  };
  const setUnderglowBrightness = (level: number) => {
    underglowBrightness = clamp(level, 0, 1.5);
  };
  const triggerTalkShow = () => {
    talkFlash = 1.0;
  };

  const applyRoofPose = (openFrac: number) => {
    const p = clamp(openFrac, 0, 1); // 0 = CLOSED coupe roof sealed on windshield, 1 = OPEN hidden inside rear deck
    const ease = (t: number) => {
      const c = clamp(t, 0, 1);
      return c * c * (3 - 2 * c);
    };

    // EXACT 4-STEP RETRACTABLE HARDTOP PATH (~2.8s total):
    // OPEN (0 -> 1):
    //   Step 1 (0.00 -> 0.18, ~0.50s): Seats lower, scale down slightly & tilt back for full clearance
    //   Step 2 (0.18 -> 0.56, ~1.06s): Tonneau hatch lifts up; roof lifts HIGH (+0.22m arc) & glides BACK behind seats
    //   Step 3 (0.56 -> 0.82, ~0.73s): Roof folds DOWN flat into rear deck bay & hides; tonneau hatch closes flush
    //   Step 4 (0.82 -> 1.00, ~0.50s): Seats rise smoothly back UP to normal height
    // CLOSE (1 -> 0): exact reverse!

    // 1. Seats lower during [0.00..0.18], stay fully lowered throughout roof transit [0.18..0.82], rise back [0.82..1.00]
    let seatDown = 0;
    if (p < 0.18) {
      seatDown = ease(p / 0.18);
    } else if (p <= 0.82) {
      seatDown = 1;
    } else {
      seatDown = 1 - ease((p - 0.82) / 0.18);
    }
    const sScaleY = THREE.MathUtils.lerp(0.78, 0.46, seatDown);
    const sPosY = THREE.MathUtils.lerp(0.22, 0.17, seatDown);
    const sRotX = -0.22 * seatDown;
    seatGroups.forEach((sg) => {
      sg.scale.set(0.96, sScaleY, 0.96);
      sg.position.y = sPosY;
      sg.rotation.x = sRotX;
    });

    // 2. Rear tonneau deck hatch lifts open before roof arrives & closes flush once roof is stowed/latched
    let hatchFrac = 0;
    if (p < 0.18) {
      hatchFrac = 0;
    } else if (p < 0.32) {
      hatchFrac = ease((p - 0.18) / 0.14);
    } else if (p <= 0.72) {
      hatchFrac = 1;
    } else if (p < 0.84) {
      hatchFrac = 1 - ease((p - 0.72) / 0.12);
    } else {
      hatchFrac = 0;
    }
    tonneauPivot.rotation.x = hatchFrac * 0.62;

    // 3. Roof travel strictly separated into:
    //    - Slide arc (Step 2: 0.18 -> 0.56): lifts UP + arcs HIGH backward to z = -0.92 (completely behind seats & roll hoops!)
    //    - Stow drop (Step 3: 0.56 -> 0.80): tilts & folds straight DOWN into rear deck bay behind seats, hidden at p >= 0.78
    if (p <= 0.18) {
      // Locked flush on windshield header & rear buttresses (zero floating, zero gap!)
      roofPivot.visible = true;
      roofPivot.position.set(0, 1.045, -0.17);
      roofPivot.rotation.x = 0;
      roofPivot.scale.set(1, 1, 1);
      rearGlassPivot.rotation.x = 0;
      rearGlassPivot.visible = true;
    } else if (p < 0.56) {
      const t = ease((p - 0.18) / 0.38);
      const liftArc = Math.sin(t * Math.PI) * 0.22; // generous high arc clearing seats, roll hoops & windshield!
      roofPivot.visible = true;
      roofPivot.position.set(
        0,
        1.045 + t * 0.04 + liftArc,
        -0.17 - t * 0.75
      );
      roofPivot.rotation.x = -t * 0.22;
      roofPivot.scale.set(
        1 - t * 0.06,
        1 - t * 0.06,
        1 - t * 0.10
      );
      rearGlassPivot.rotation.x = t * 0.95;
      rearGlassPivot.visible = true;
    } else if (p < 0.80) {
      const t = ease((p - 0.56) / 0.24);
      roofPivot.visible = p < 0.78;
      roofPivot.position.set(
        0,
        1.085 - t * 0.44,
        -0.92 - t * 0.18
      );
      roofPivot.rotation.x = -0.22 - t * 0.34;
      roofPivot.scale.set(
        0.94 - t * 0.14,
        0.94 - t * 0.24,
        0.90 - t * 0.22
      );
      rearGlassPivot.rotation.x = 0.95 + t * 0.45;
      rearGlassPivot.visible = t < 0.45;
    } else {
      // Fully stowed flat & hidden inside rear deck — ZERO floating roof panel over cabin!
      roofPivot.visible = false;
      roofPivot.position.set(0, 0.645, -1.10);
      roofPivot.rotation.x = -0.56;
      roofPivot.scale.set(0.80, 0.70, 0.68);
      rearGlassPivot.visible = false;
    }
  };

  // Start roof pose matching initial state (defaults OPEN hidden in rear deck!)
  applyRoofPose(currentRoofOpen);

  const updateAnimation = (dt: number, beatEnergy = 0, reactiveMode = false) => {
    const safeDt = Number.isFinite(dt) && dt > 0 ? Math.min(0.05, dt) : 0;
    const safeBeat = Number.isFinite(beatEnergy) ? clamp(beatEnergy, 0, 1) : 0;

    // Smooth ~2.0s dihedral butterfly door motion (UP + OUT around exact A-pillar axis!)
    currentLeftDoor = THREE.MathUtils.damp(currentLeftDoor, targetLeftDoor, 2.8, safeDt);
    currentRightDoor = THREE.MathUtils.damp(currentRightDoor, targetRightDoor, 2.8, safeDt);
    const maxDihedralRad = 1.18; // ~68 degrees upward butterfly sweep!
    leftDoor.pivot.quaternion.setFromAxisAngle(leftDoor.axis, -currentLeftDoor * maxDihedralRad);
    rightDoor.pivot.quaternion.setFromAxisAngle(rightDoor.axis, currentRightDoor * maxDihedralRad);

    // Guaranteed full completion ~2.8-second 4-step retractable carbon-fiber Spider roof animation!
    const roofSpeed = 1 / 2.8;
    if (Math.abs(targetRoofOpen - currentRoofOpen) > 0.0005) {
      const dir = Math.sign(targetRoofOpen - currentRoofOpen);
      currentRoofOpen = clamp(currentRoofOpen + dir * roofSpeed * safeDt, 0, 1);
      if (
        (dir > 0 && currentRoofOpen >= targetRoofOpen) ||
        (dir < 0 && currentRoofOpen <= targetRoofOpen) ||
        Math.abs(targetRoofOpen - currentRoofOpen) <= 0.001
      ) {
        currentRoofOpen = targetRoofOpen;
      }
      applyRoofPose(currentRoofOpen);
    }

    if (talkFlash > 0) {
      talkFlash = Math.max(0, talkFlash - safeDt * 1.45);
    }

    const doorOpenFrac = Math.max(currentLeftDoor, currentRightDoor);
    const out = computeUniversalLightOutput({
      headlightsOn,
      underglowOn,
      underglowBrightness,
      doorOpenFrac,
      beatEnergy: safeBeat,
      reactiveMode,
      talkFlash,
      baseGlowHex: activeGlowColor.getHex(),
    });

    // 1. STEADY lights (clear tinted glass when OFF, crisp white LED + glass-origin volumetric beam when ON — NEVER flash/pulse!)
    headlightMat.color.setHex(headlightsOn ? 0xffffff : 0x2a3342);
    headlightMat.emissiveIntensity = headlightsOn ? 4.5 : 0.0;
    drlBladeMat.color.setHex(headlightsOn ? 0xffffff : 0xbac4d4);
    drlBladeMat.emissiveIntensity = headlightsOn ? 3.8 : 0.0;
    smokedCoverMat.color.setHex(headlightsOn ? 0xffffff : 0xe8f4ff);
    smokedCoverMat.opacity = headlightsOn ? 0.19 : 0.28;
    taillightMat.emissiveIntensity = out.taillightIntensity;
    interiorDomeLight.intensity = out.interiorIntensity;
    floorLandingPoolMat.opacity = headlightsOn ? 0.58 : 0;
    beamRigs.forEach((rig) => rig.setIntensity(headlightsOn));

    // 2. Underglow ONLY ("Show Lights") gently breathes with music across turquoise/purple/teal/blue
    const pulse = reactiveMode ? safeBeat : 0;
    if (reactiveMode && pulse > 0.04) {
      const len = UNIVERSAL_BEAT_PALETTE.length;
      beatColorPhase = (((beatColorPhase + safeDt * (0.42 + pulse * 1.8)) % len) + len) % len;
      const i0 = Math.floor(beatColorPhase) % len;
      const i1 = (i0 + 1) % len;
      const frac = beatColorPhase - Math.floor(beatColorPhase);
      const c0 = UNIVERSAL_BEAT_PALETTE[i0] ?? UNIVERSAL_BEAT_PALETTE[0];
      const c1 = UNIVERSAL_BEAT_PALETTE[i1] ?? UNIVERSAL_BEAT_PALETTE[0];
      _cycleColor.copy(c0).lerp(c1, frac);
      underglowStripMat.color.copy(_cycleColor);
      underglowStripMat.emissive.copy(_cycleColor);
      floorGlowMat.color.copy(_cycleColor);
      edgeGlowLights.forEach((l) => l.color.copy(_cycleColor));
    } else {
      const solidGlow = activeGlowColor.getHex();
      underglowStripMat.color.setHex(solidGlow);
      underglowStripMat.emissive.setHex(solidGlow);
      floorGlowMat.color.setHex(solidGlow);
      edgeGlowLights.forEach((l) => l.color.setHex(solidGlow));
    }

    underglowStripMat.emissiveIntensity = out.glowStripIntensity;
    floorGlowMat.opacity = out.floorGlowOpacity;
    edgeGlowLights.forEach((l) => {
      l.intensity = out.edgeLightIntensity;
    });
  };

  const dispose = () => {
    honeycombTex.dispose();
    engineVentTex.dispose();
    carbonTex.dispose();
    clusterTex.dispose();
    wBadgeTex.dispose();
    floorGlowTex.dispose();
    innerGlowTex.dispose();
    floorLandingTex.dispose();
    badge720Tex.dispose();
    group.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.geometry?.dispose();
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        mats.forEach((m) => m?.dispose?.());
      }
    });
  };

  return {
    group,
    hitBox,
    roofHit,
    leftDoorHit: leftDoor.doorHit,
    rightDoorHit: rightDoor.doorHit,
    headlightsHit,
    leftDoorPivot: leftDoor.pivot,
    rightDoorPivot: rightDoor.pivot,
    setPaintColor,
    setDoorsOpen,
    setLeftDoorOpen,
    setRightDoorOpen,
    setRoofOpen,
    isRoofAnimating,
    setHeadlightsOn,
    setUnderglowOn,
    setUnderglowBrightness,
    setHeadrestTvVisible: (visible: boolean) => {
      headrestTvGroup.visible = visible;
    },
    triggerTalkShow,
    updateAnimation,
    dispose,
  };
}
