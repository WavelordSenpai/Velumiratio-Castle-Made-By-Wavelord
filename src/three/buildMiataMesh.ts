import * as THREE from 'three';
import { attachUmeshPlatesToVehicle } from './buildLicensePlate';
import {
  computeUniversalLightOutput,
  createGlassLensBeamRig,
  createLensInnerGlowTexture,
  createSoftFloorLandingTexture,
  createUniversalFloorGlowTexture,
  GlassLensBeamRig,
  UNIVERSAL_BEAT_PALETTE,
} from './buildUniversalCarLights';

export interface MiataPaintOption {
  id: 'soul-red' | 'deep-purple';
  label: string;
  hex: string;
  stitchHex: number;
  caliperHex: number;
  underglowHex: number;
}

export const MIATA_PAINT_OPTIONS: MiataPaintOption[] = [
  {
    id: 'soul-red',
    label: 'Soul Red Crystal Metallic',
    hex: '#A60D1E',
    stitchHex: 0xd92638,
    caliperHex: 0xc21426,
    underglowHex: 0x00b8a9,
  },
  {
    id: 'deep-purple',
    label: 'Deep Purple',
    hex: '#461C69',
    stitchHex: 0xa855f7,
    caliperHex: 0x7e22ce,
    underglowHex: 0x7c3aed,
  },
];

export interface MiataAssembly {
  group: THREE.Group;
  hitBox: THREE.Mesh;
  roofHit: THREE.Mesh;
  leftDoorHit: THREE.Mesh;
  rightDoorHit: THREE.Mesh;
  headlightsHit: THREE.Group;
  leftDoorPivot: THREE.Group;
  rightDoorPivot: THREE.Group;
  setPaintColor: (opt: MiataPaintOption) => void;
  setLeftDoorOpen: (open: boolean) => void;
  setRightDoorOpen: (open: boolean) => void;
  setDoorsOpen: (open: boolean) => void;
  setRoofOpen: (open: boolean) => void;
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

function createSoftTopCanvasTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#18181b';
    ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 4) {
      ctx.fillStyle = y % 8 === 0 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.08)';
      ctx.fillRect(0, y, 256, 2);
    }
    for (let x = 0; x < 256; x += 4) {
      ctx.fillStyle = x % 8 === 0 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.06)';
      ctx.fillRect(x, 0, 2, 256);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createHoneycombGrilleTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#070709';
    ctx.fillRect(0, 0, 256, 128);
    ctx.strokeStyle = '#25272d';
    ctx.lineWidth = 2;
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
    // Subtle horizontal slat shadow depth matching real ND grille
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    for (let y = 18; y < 120; y += 22) {
      ctx.fillRect(0, y, 256, 4);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createGaugeClusterTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 96;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#08090c';
    ctx.fillRect(0, 0, 256, 96);
    const pods = [
      { cx: 52, r: 24, label: 'TEMP' },
      { cx: 128, r: 34, label: 'RPM' },
      { cx: 204, r: 26, label: 'KM/H' },
    ];
    pods.forEach((p, idx) => {
      ctx.strokeStyle = '#6f7480';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.cx, 48, p.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#121318';
      ctx.fill();
      // Subtle crisp ticks
      ctx.strokeStyle = idx === 1 ? '#f8fafc' : '#cbd5e1';
      ctx.lineWidth = 1.6;
      for (let t = 0; t <= 8; t++) {
        const a = Math.PI * 0.75 + (t / 8) * Math.PI * 1.5;
        ctx.beginPath();
        ctx.moveTo(p.cx + Math.cos(a) * (p.r - 7), 48 + Math.sin(a) * (p.r - 7));
        ctx.lineTo(p.cx + Math.cos(a) * (p.r - 2), 48 + Math.sin(a) * (p.r - 2));
        ctx.stroke();
      }
      // Red needle
      ctx.strokeStyle = idx === 1 ? '#ef4444' : '#f1f5f9';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(p.cx, 48);
      const na = idx === 1 ? -0.45 : -2.1;
      ctx.lineTo(p.cx + Math.cos(na) * (p.r - 9), 48 + Math.sin(na) * (p.r - 9));
      ctx.stroke();
      ctx.fillStyle = '#94a3b8';
      ctx.font = 'bold 7px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(p.label, p.cx, 48 + p.r * 0.55);
    });
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createMX5BadgeTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 256, 64);
    ctx.fillStyle = '#f1f5f9';
    ctx.shadowColor = 'rgba(0,0,0,0.65)';
    ctx.shadowBlur = 4;
    ctx.font = 'italic 700 44px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('MX-5', 128, 34);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/* ==========================================================================
   PARAMETRIC MAZDA MX-5 ND BODY SCULPTING (Real Curvy Kodo Curves!)
   ========================================================================== */

const FRONT_AXLE_Z = 1.18;
const REAR_AXLE_Z = -1.13;
const WHEEL_RADIUS = 0.312;
const ARCH_RADIUS = 0.358;

function sampleCurveTable(z: number, pts: ReadonlyArray<[number, number]>): number {
  if (z >= pts[0][0]) return pts[0][1];
  const last = pts[pts.length - 1];
  if (z <= last[0]) return last[1];
  for (let i = 0; i < pts.length - 1; i++) {
    const [z0, v0] = pts[i];
    const [z1, v1] = pts[i + 1];
    if (z <= z0 && z >= z1) {
      const t = (z0 - z) / (z0 - z1);
      // Smooth Hermite blend (smoothstep) for zero sharp box creases
      const s = t * t * (3 - 2 * t);
      return v0 + (v1 - v0) * s;
    }
  }
  return last[1];
}

// Plan view half-width: tapered rounded nose -> swollen front arches -> pinched door waist -> muscular rear haunches -> rounded tail
const HALF_WIDTH_TABLE: ReadonlyArray<[number, number]> = [
  [1.96, 0.24],
  [1.88, 0.56],
  [1.72, 0.75],
  [1.50, 0.825],
  [1.18, 0.865], // Front wheel arch swell
  [0.72, 0.835],
  [0.12, 0.808], // Coke-bottle waist pinch at doors
  [-0.52, 0.838],
  [-1.13, 0.878], // Iconic muscular rear haunch swell
  [-1.58, 0.805],
  [-1.80, 0.655],
  [-1.92, 0.36],
  [-1.95, 0.16],
];

// Beltline / upper shoulder height along car length (Kodo swoop!)
const BELTLINE_Y_TABLE: ReadonlyArray<[number, number]> = [
  [1.96, 0.42],
  [1.86, 0.53],
  [1.64, 0.67],
  [1.42, 0.74],
  [1.18, 0.775], // Proud front fender crest above front wheel
  [0.64, 0.752], // Windshield cowl
  [0.08, 0.718], // Graceful door dip
  [-0.55, 0.778], // Haunch kick-up
  [-1.13, 0.840], // High rounded rear fender crest
  [-1.55, 0.798],
  [-1.80, 0.745],
  [-1.93, 0.665],
];

// Center hood & front nose profile (slopes gracefully all the way down to nose tip!)
const CENTER_HOOD_Y_TABLE: ReadonlyArray<[number, number]> = [
  [1.96, 0.425],
  [1.86, 0.545],
  [1.66, 0.645],
  [1.36, 0.705],
  [1.00, 0.742],
  [0.54, 0.768],
];

// Center rear trunk deck profile
const CENTER_DECK_Y_TABLE: ReadonlyArray<[number, number]> = [
  [-0.86, 0.765],
  [-1.15, 0.805],
  [-1.52, 0.785],
  [-1.78, 0.742],
  [-1.90, 0.695],
  [-1.95, 0.625],
];

function evalHalfWidth(z: number): number {
  return sampleCurveTable(z, HALF_WIDTH_TABLE);
}

function evalBeltlineY(z: number): number {
  return sampleCurveTable(z, BELTLINE_Y_TABLE);
}

function evalBottomY(z: number): number {
  let yBase = 0.155;
  if (z > 1.55) {
    yBase = 0.155 + THREE.MathUtils.smoothstep(z, 1.55, 1.96) * 0.04;
  } else if (z < -1.55) {
    yBase = 0.155 + THREE.MathUtils.smoothstep(-z, 1.55, 1.95) * 0.095;
  }
  const df = Math.abs(z - FRONT_AXLE_Z);
  if (df < ARCH_RADIUS) {
    const archY = WHEEL_RADIUS + Math.sqrt(Math.max(0, ARCH_RADIUS * ARCH_RADIUS - df * df));
    return Math.max(yBase, archY);
  }
  const dr = Math.abs(z - REAR_AXLE_Z);
  if (dr < ARCH_RADIUS) {
    const archY = WHEEL_RADIUS + Math.sqrt(Math.max(0, ARCH_RADIUS * ARCH_RADIUS - dr * dr));
    return Math.max(yBase, archY);
  }
  return yBase;
}

/**
 * Evaluates exact vertical height of the front hood + sculpted outer fender humps at (x, z).
 * Ensures headlights, Mazda emblem, and nose curves sit 100% FLUSH on the surface!
 */
function evalHoodSurfaceY(x: number, z: number): number {
  const hw = Math.max(0.05, evalHalfWidth(z));
  const u = Math.min(1, Math.abs(x) / hw); // 0 center .. 1 outer edge
  const centerY = sampleCurveTable(z, CENTER_HOOD_Y_TABLE);
  const edgeY = evalBeltlineY(z);
  // Smooth, clean, sculpted ND hood — zero dimples, lumps, or headlight humps near the nose
  const frontFade = 1 - THREE.MathUtils.smoothstep(z, 1.12, 1.88);
  const dome = Math.exp(-u * u * 6.5) * 0.012 * frontFade;
  const fenderCrown =
    Math.exp(-Math.pow((u - 0.74) / 0.24, 2)) *
    0.022 *
    (1 - THREE.MathUtils.smoothstep(z, 1.12, 1.72));
  const rollDown = Math.pow(Math.max(0, u - 0.84) / 0.16, 2) * 0.026;
  return THREE.MathUtils.lerp(centerY, edgeY, Math.pow(u, 1.55)) + dome + fenderCrown - rollDown;
}

function evalRearDeckY(x: number, z: number): number {
  const hw = Math.max(0.05, evalHalfWidth(z));
  const u = Math.min(1, Math.abs(x) / hw);
  const centerY = sampleCurveTable(z, CENTER_DECK_Y_TABLE);
  const edgeY = evalBeltlineY(z);
  const hump = Math.exp(-Math.pow((u - 0.72) / 0.24, 2)) * 0.032;
  const rollDown = Math.pow(Math.max(0, u - 0.84) / 0.16, 2) * 0.03;
  return THREE.MathUtils.lerp(centerY, edgeY, Math.pow(u, 1.6)) + hump - rollDown;
}

/**
 * Builds a smooth indexed BufferGeometry surface from a 2D grid of Vector3 points.
 * Always computes smooth vertex normals so metallic clearcoat reflects seamlessly.
 */
function buildLoftedGrid(
  rows: THREE.Vector3[][],
  flipWinding = false
): THREE.BufferGeometry {
  const numRows = rows.length;
  const numCols = rows[0].length;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let r = 0; r < numRows; r++) {
    const v = numRows > 1 ? r / (numRows - 1) : 0;
    for (let c = 0; c < numCols; c++) {
      const p = rows[r][c];
      positions.push(p.x, p.y, p.z);
      uvs.push(numCols > 1 ? c / (numCols - 1) : 0, v);
    }
  }

  for (let r = 0; r < numRows - 1; r++) {
    for (let c = 0; c < numCols - 1; c++) {
      const a = r * numCols + c;
      const b = a + 1;
      const d = (r + 1) * numCols + c;
      const e = d + 1;
      if (flipWinding) {
        indices.push(a, b, d, b, e, d);
      } else {
        indices.push(a, d, b, b, d, e);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds one curved outer body side panel (with full convex bulge, crisp Kodo shoulder,
 * curved wheel arch cutouts, and rolled top fender crown) over zStart -> zEnd.
 */
function buildCurvedSidePanel(
  side: -1 | 1,
  zStart: number,
  zEnd: number,
  zSteps: number
): THREE.BufferGeometry {
  const rows: THREE.Vector3[][] = [];
  for (let i = 0; i <= zSteps; i++) {
    const t = i / zSteps;
    const z = THREE.MathUtils.lerp(zStart, zEnd, t);
    const hw = evalHalfWidth(z);
    const yBot = evalBottomY(z);
    const yTop = evalBeltlineY(z);
    const h = Math.max(0.06, yTop - yBot);

    // Subtle wheel-arch lip flare right above front & rear wheels
    const df = Math.abs(z - FRONT_AXLE_Z);
    const dr = Math.abs(z - REAR_AXLE_Z);
    const archFlare =
      0.022 * Math.max(
        df < ARCH_RADIUS + 0.08 ? Math.cos((Math.min(df, ARCH_RADIUS + 0.08) / (ARCH_RADIUS + 0.08)) * (Math.PI / 2)) : 0,
        dr < ARCH_RADIUS + 0.08 ? Math.cos((Math.min(dr, ARCH_RADIUS + 0.08) / (ARCH_RADIUS + 0.08)) * (Math.PI / 2)) : 0
      );

    // 7-point rounded vertical section from lower rocker/arch lip up to inner fender top edge
    const ring: THREE.Vector3[] = [];
    const profile: ReadonlyArray<[number, number]> = [
      [0.00, -0.055], // tucked inner rocker lip
      [0.08, 0.008 + archFlare * 0.85], // crisp arch lip
      [0.28, 0.042 + archFlare * 0.7], // lower convex belly
      [0.54, 0.056 + archFlare * 0.35], // full sculpted door/fender bulge
      [0.78, 0.032], // tumblehome curving softly inward
      [0.93, -0.012], // shoulder rounding into hood/deck
      [1.00, -0.072], // rolled inner deck/cowl edge
    ];

    for (const [yf, xOff] of profile) {
      ring.push(new THREE.Vector3(side * (hw + xOff), yBot + h * yf, z));
    }
    rows.push(ring);
  }
  // Right side (+1) and left side (-1) normals strictly outward (+X / -X) for glossy clearcoat reflections
  return buildLoftedGrid(rows, side === 1);
}

/** Exact shared smooth bonnet-to-bumper seam contour (0 gap, 0 bend, 0 pinched corners!) */
function evalFrontSeamPoint(u: number): [number, number, number] {
  const au = Math.abs(u);
  const x = u * 0.785;
  const z = 1.965 - Math.pow(au, 2.05) * 0.36;
  const y = THREE.MathUtils.lerp(0.455, 0.665, Math.pow(au, 1.48));
  return [x, y, z];
}

/** Exact curved front bumper base coordinates sharing exact top vertices with bonnet seam */
function evalFrontBumperPoint(u: number, v: number): [number, number, number] {
  const au = Math.abs(u);
  const [topX, topY, topZ] = evalFrontSeamPoint(u);
  const botX = u * 0.755;
  const botY = 0.172 + au * au * 0.016;
  const botZ = 1.982 - Math.pow(au, 2.0) * 0.36;
  const x = THREE.MathUtils.lerp(botX, topX, v);
  const y = THREE.MathUtils.lerp(botY, topY, v);
  const noseBelly = Math.sin(v * Math.PI) * 0.032 * (1 - au * 0.30);
  const z = THREE.MathUtils.lerp(botZ, topZ, v) + noseBelly;
  return [x, y, z];
}

/**
 * Slim, sharp, swept-back Mazda Miata MX-5 ND headlight bounds at normalized horizontal au in [0.40, 0.90].
 * Positioned cleanly below the bonnet edge so zero red paint ever crosses the glass lens.
 */
function miataHeadlightSpan(au: number): { t: number; vMin: number; vMax: number; vCenter: number } | null {
  const auMin = 0.40;
  const auMax = 0.90;
  if (au < auMin || au > auMax) return null;
  const t = (au - auMin) / (auMax - auMin); // 0 = sharp inner tip aiming toward Mazda badge, 1 = outer fender corner
  const vCenter = 0.72 + t * 0.092;
  const vHalf = 0.016 + 0.116 * Math.pow(Math.sin(Math.pow(t, 0.74) * Math.PI), 0.74);
  return { t, vMin: vCenter - vHalf, vMax: Math.min(0.915, vCenter + vHalf), vCenter };
}

/** Exact outward unit normal of the smooth outer front bumper reference surface */
function evalFrontBumperNormal(u: number, v: number): THREE.Vector3 {
  const epsU = 0.014;
  const epsV = 0.016;
  const pU1 = evalFrontBumperPoint(Math.min(0.99, Math.max(-0.99, u + epsU)), v);
  const pU0 = evalFrontBumperPoint(Math.min(0.99, Math.max(-0.99, u - epsU)), v);
  const pV1 = evalFrontBumperPoint(u, Math.min(0.99, v + epsV));
  const pV0 = evalFrontBumperPoint(u, Math.max(0.01, v - epsV));
  const du = new THREE.Vector3(pU1[0] - pU0[0], pU1[1] - pU0[1], pU1[2] - pU0[2]);
  const dv = new THREE.Vector3(pV1[0] - pV0[0], pV1[1] - pV0[1], pV1[2] - pV0[2]);
  const n = new THREE.Vector3().crossVectors(du, dv).normalize();
  if (n.z < 0) n.negate();
  return n;
}

/**
 * Signed shape mask for the real ND Mazda MX-5 center Kodo lower grille opening.
 * Returns normalized distance inside opening: 0 outside, >0 smoothly ramped inside [0..1].
 */
function evalKodoGrilleMask(u: number, v: number): number {
  const au = Math.abs(u);
  // Real ND inverted pentagonal / smiling trapezoid sitting LOW beneath the bumper nose & emblem
  const vTop = 0.625 - Math.pow(au / 0.56, 2.2) * 0.055;
  const vBot = 0.085 + Math.pow(au / 0.56, 2.6) * 0.025;
  const halfW = THREE.MathUtils.lerp(0.495, 0.555, THREE.MathUtils.clamp((v - vBot) / Math.max(0.05, vTop - vBot), 0, 1));
  const uEdge = halfW - au;
  const vTopEdge = vTop - v;
  const vBotEdge = v - vBot;
  const minDist = Math.min(uEdge, vTopEdge, vBotEdge);
  if (minDist <= 0) return 0;
  return THREE.MathUtils.smoothstep(minDist, 0, 0.052);
}

/**
 * Sleek angled outer side air-curtain intake opening mask (symmetrical Left = Right).
 * Positioned outboard of the main Kodo grille in the lower bumper cheeks.
 */
function evalSideIntakeBounds(au: number): { vMin: number; vMax: number } | null {
  if (au < 0.635 || au > 0.905) return null;
  const t = (au - 0.635) / (0.905 - 0.635); // 0 inner edge -> 1 outer fender corner
  // Dynamic Kodo swept wedge opening: taller angled inner mouth tapering crisply outward
  const vCenter = THREE.MathUtils.lerp(0.285, 0.365, t);
  const halfH = THREE.MathUtils.lerp(0.118, 0.086, Math.pow(t, 0.95)) * Math.sin(Math.pow(t, 0.45) * Math.PI * 0.92 + 0.14);
  return { vMin: Math.max(0.12, vCenter - halfH), vMax: Math.min(0.56, vCenter + halfH) };
}

function evalSideIntakeMask(u: number, v: number): number {
  const au = Math.abs(u);
  const sp = evalSideIntakeBounds(au);
  if (!sp) return 0;
  const uEdge = Math.min(au - 0.635, 0.905 - au);
  const vEdge = Math.min(v - sp.vMin, sp.vMax - v);
  const minDist = Math.min(uEdge, vEdge * 1.15);
  if (minDist <= 0) return 0;
  return THREE.MathUtils.smoothstep(minDist, 0, 0.036);
}

/**
 * Smooth sculpted front bumper shell WITH genuinely recessed Kodo grille & side air-intake pockets.
 * Leaves top seam (v=1), outer edges (|u|=1), and bottom chin (v=0) 100% flush with zero gaps!
 */
function buildFrontBumperWrap(): THREE.BufferGeometry {
  const rows: THREE.Vector3[][] = [];
  const uSteps = 72;
  const vSteps = 26;

  for (let vi = 0; vi <= vSteps; vi++) {
    const v = vi / vSteps; // 0 bottom chin -> 1 top nose lip meeting hood shutline
    const row: THREE.Vector3[] = [];
    for (let ui = 0; ui <= uSteps; ui++) {
      const u = (ui / uSteps) * 2 - 1; // -1 left .. +1 right
      const [x, y, z] = evalFrontBumperPoint(u, v);
      const n = evalFrontBumperNormal(u, v);

      // Recess main Kodo grille pocket smoothly inward (-0.052m) & side air intakes (-0.036m)
      const gMask = evalKodoGrilleMask(u, v);
      const sMask = evalSideIntakeMask(u, v);
      const recess = Math.max(gMask * 0.052, sMask * 0.036);

      // Subtle molded Soul Red aero ridge framing the bumper cheeks beside the grille
      const cheekRidge =
        Math.exp(-Math.pow((Math.abs(u) - 0.60) / 0.045, 2)) *
        Math.sin(THREE.MathUtils.clamp((v - 0.08) / 0.56, 0, 1) * Math.PI) *
        0.008;

      const offset = cheekRidge - recess;
      row.push(new THREE.Vector3(x + n.x * offset, y + n.y * offset, z + n.z * offset));
    }
    rows.push(row);
  }
  return buildLoftedGrid(rows, true);
}

/**
 * Seals the vertical seam between the front bumper outer edge (u = ±1) and the curved
 * front fender leading edge (z = 1.61) with a smooth rounded Soul Red corner wrap (0mm gap).
 */
function buildFrontCornerSeamBridge(side: -1 | 1): THREE.BufferGeometry {
  const vSteps = 20;
  const tSteps = 8;
  const fenderZ = 1.61;
  const hw = evalHalfWidth(fenderZ);
  const yBot = evalBottomY(fenderZ);
  const yTop = evalBeltlineY(fenderZ);
  const h = Math.max(0.06, yTop - yBot);

  // Match exact archFlare term used inside buildCurvedSidePanel at z = 1.61!
  const df = Math.abs(fenderZ - FRONT_AXLE_Z);
  const archFlare =
    0.022 * (df < ARCH_RADIUS + 0.08 ? Math.cos((Math.min(df, ARCH_RADIUS + 0.08) / (ARCH_RADIUS + 0.08)) * (Math.PI / 2)) : 0);

  const profile: ReadonlyArray<[number, number]> = [
    [0.00, -0.055],
    [0.08, 0.008 + archFlare * 0.85],
    [0.28, 0.042 + archFlare * 0.7],
    [0.54, 0.056 + archFlare * 0.35],
    [0.78, 0.032],
    [0.93, -0.012],
    [1.00, -0.072],
  ];

  const sampleProfileX = (yf: number): number => {
    const clamped = THREE.MathUtils.clamp(yf, 0, 1);
    for (let i = 0; i < profile.length - 1; i++) {
      const [y0, x0] = profile[i];
      const [y1, x1] = profile[i + 1];
      if (clamped >= y0 && clamped <= y1) {
        const k = (clamped - y0) / (y1 - y0);
        return side * (hw + THREE.MathUtils.lerp(x0, x1, k));
      }
    }
    return side * (hw + profile[profile.length - 1][1]);
  };

  const rows: THREE.Vector3[][] = [];
  for (let vi = 0; vi <= vSteps; vi++) {
    const v = vi / vSteps;
    const [bx, by, bz] = evalFrontBumperPoint(side, v);
    const fx = sampleProfileX(v);
    const fy = yBot + h * v;
    const row: THREE.Vector3[] = [];
    for (let ti = 0; ti <= tSteps; ti++) {
      const t = ti / tSteps;
      const smooth = t * t * (3 - 2 * t);
      const bulge = Math.sin(t * Math.PI) * 0.006;
      const x = THREE.MathUtils.lerp(bx, fx, smooth) + side * bulge;
      const y = THREE.MathUtils.lerp(by, fy, smooth);
      // Slight backward tuck past z = 1.61 inside the fender so seam reads as 1 continuous panel
      const targetZ = fenderZ - (ti === tSteps ? 0.045 : 0.0);
      const z = THREE.MathUtils.lerp(bz, targetZ, Math.pow(t, 1.2)) + bulge * 0.35;
      row.push(new THREE.Vector3(x, y, z));
    }
    rows.push(row);
  }
  return buildLoftedGrid(rows, side === 1);
}

/**
 * Builds a slim curved contour surface strictly matching the ND headlight "glasses" shape.
 * Supports convex optical lens curvature via `bulge` (0 = flat to bumper, >0 = smooth curved glass dome).
 */
function buildMiataHeadlightPatch(
  side: -1 | 1,
  zOffset: number,
  shrink = 0,
  bulge = 0
): THREE.BufferGeometry {
  const tSteps = 24;
  const vSteps = 10;
  const rows: THREE.Vector3[][] = [];
  const auMin = 0.40 + shrink * 0.03;
  const auMax = 0.90 - shrink * 0.03;

  for (let vi = 0; vi <= vSteps; vi++) {
    const vf = vi / vSteps; // 0 bottom edge -> 1 top edge
    const vDome = Math.sin(vf * Math.PI);
    const row: THREE.Vector3[] = [];
    for (let ti = 0; ti <= tSteps; ti++) {
      const tf = ti / tSteps;
      const tDome = Math.sin(tf * Math.PI);
      const au = THREE.MathUtils.lerp(auMin, auMax, tf);
      const span = miataHeadlightSpan(au) ?? { t: tf, vMin: 0.80, vMax: 0.82, vCenter: 0.81 };
      const mid = (span.vMin + span.vMax) * 0.5;
      const half = (span.vMax - span.vMin) * 0.5 * (1 - shrink * 0.12);
      const v = THREE.MathUtils.lerp(mid - half, mid + half, vf);
      const [x, y, zBase] = evalFrontBumperPoint(side * au, v);
      const out = zOffset + bulge * Math.pow(tDome, 0.72) * Math.pow(vDome, 0.75);
      row.push(new THREE.Vector3(x + side * out * 0.34 * au, y, zBase + out));
    }
    rows.push(row);
  }
  // Face strictly outward (+Z)
  return buildLoftedGrid(rows, side === 1);
}

/**
 * Builds the smooth wrapped rounded rear bumper shell curving gracefully across the tail.
 */
function buildRearBumperWrap(): THREE.BufferGeometry {
  const rows: THREE.Vector3[][] = [];
  const uSteps = 28;
  const vSteps = 8;

  for (let vi = 0; vi <= vSteps; vi++) {
    const v = vi / vSteps; // 0 lower diffuser rim -> 1 trunk deck lip
    const row: THREE.Vector3[] = [];
    for (let ui = 0; ui <= uSteps; ui++) {
      const u = (ui / uSteps) * 2 - 1;
      const au = Math.abs(u);
      const maxX = 0.79;
      const x = u * maxX;
      const zCurve = -1.94 + Math.pow(au, 2.15) * 0.34;
      const botY = 0.235 + au * 0.015;
      const topY = evalRearDeckY(x, Math.max(-1.93, zCurve)) + 0.004;
      const y = THREE.MathUtils.lerp(botY, topY, v);
      const tailBelly = Math.sin(v * Math.PI) * 0.052 * (1 - au * 0.3);
      row.push(new THREE.Vector3(x, y, zCurve - tailBelly));
    }
    rows.push(row);
  }
  return buildLoftedGrid(rows, false);
}

/**
 * Builds the smooth, solid, straight showroom-grade ND bonnet locking flush
 * vertex-for-vertex onto the top edge of the front bumper (ZERO holes, ZERO bends!).
 */
function buildHoodAndNoseSurface(): THREE.BufferGeometry {
  const zSteps = 26;
  const xSteps = 44; // matches front bumper uSteps for exact vertex alignment!
  const rows: THREE.Vector3[][] = [];
  for (let zi = 0; zi <= zSteps; zi++) {
    const zFrac = zi / zSteps;
    const row: THREE.Vector3[] = [];
    for (let xi = 0; xi <= xSteps; xi++) {
      const u = (xi / xSteps) * 2 - 1;
      const au = Math.abs(u);
      const cowlHw = evalHalfWidth(0.54) * 0.96;
      const cowlX = u * cowlHw;
      const cowlZ = 0.54;
      const cowlY = evalHoodSurfaceY(cowlX, cowlZ);
      const [seamX, seamY, seamZ] = evalFrontSeamPoint(u);

      const x = THREE.MathUtils.lerp(cowlX, seamX, zFrac);
      const z = THREE.MathUtils.lerp(cowlZ, seamZ, zFrac);
      // Smooth continuous gentle convex arch from windshield cowl straight down to nose tip
      const arch = Math.sin(zFrac * Math.PI) * (0.048 + 0.022 * (1 - au * au));
      const y = THREE.MathUtils.lerp(cowlY, seamY, Math.pow(zFrac, 1.06)) + arch;
      row.push(new THREE.Vector3(x, y, z));
    }
    rows.push(row);
  }
  return buildLoftedGrid(rows, false);
}

/**
 * Builds the rounded rear trunk deck connecting both curved rear haunches.
 */
function buildRearDeckSurface(): THREE.BufferGeometry {
  const zSteps = 14;
  const xSteps = 22;
  const rows: THREE.Vector3[][] = [];
  for (let zi = 0; zi <= zSteps; zi++) {
    const z = THREE.MathUtils.lerp(-1.93, -0.84, zi / zSteps);
    const hw = evalHalfWidth(z);
    const row: THREE.Vector3[] = [];
    for (let xi = 0; xi <= xSteps; xi++) {
      const u = (xi / xSteps) * 2 - 1;
      const x = u * hw * 0.96;
      row.push(new THREE.Vector3(x, evalRearDeckY(x, z), z));
    }
    rows.push(row);
  }
  return buildLoftedGrid(rows, false);
}

/**
 * Builds curved Mazda MX-5 ND sport bucket seat (bolstered side wings + curved backrest + rounded headrest).
 */
function buildSculptedSeat(
  leatherMat: THREE.Material,
  alcantaraMat: THREE.Material,
  stitchMat: THREE.Material
): THREE.Group {
  const seat = new THREE.Group();

  // Contoured seat cushion base
  const baseShape = new THREE.Shape();
  baseShape.moveTo(-0.22, -0.20);
  baseShape.quadraticCurveTo(-0.25, 0.0, -0.21, 0.22);
  baseShape.quadraticCurveTo(0.0, 0.26, 0.21, 0.22);
  baseShape.quadraticCurveTo(0.25, 0.0, 0.22, -0.20);
  baseShape.quadraticCurveTo(0.0, -0.23, -0.22, -0.20);
  const baseGeo = new THREE.ExtrudeGeometry(baseShape, {
    depth: 0.095,
    bevelEnabled: true,
    bevelThickness: 0.032,
    bevelSize: 0.025,
    bevelSegments: 4,
    curveSegments: 14,
  });
  baseGeo.rotateX(Math.PI / 2);
  baseGeo.computeVertexNormals();
  const baseMesh = new THREE.Mesh(baseGeo, leatherMat);
  baseMesh.position.set(0, 0.11, 0.05);
  seat.add(baseMesh);

  // Raised left & right thigh bolsters
  [-0.19, 0.19].forEach((bx) => {
    const bolster = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.34, 6, 12), leatherMat);
    bolster.rotation.x = Math.PI / 2 - 0.08;
    bolster.position.set(bx, 0.145, 0.06);
    bolster.scale.set(0.88, 1.0, 1.0);
    seat.add(bolster);
  });

  // Inner suede/alcantara seat center pad + stitched rib
  const centerPad = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.032, 0.36), alcantaraMat);
  centerPad.position.set(0, 0.14, 0.05);
  seat.add(centerPad);

  // Sculpted curved reclined backrest
  const backGroup = new THREE.Group();
  backGroup.position.set(0, 0.12, -0.15);
  backGroup.rotation.x = -0.26;

  const backShape = new THREE.Shape();
  backShape.moveTo(-0.19, 0.0);
  backShape.bezierCurveTo(-0.26, 0.18, -0.24, 0.44, -0.16, 0.56);
  backShape.quadraticCurveTo(0.0, 0.62, 0.16, 0.56);
  backShape.bezierCurveTo(0.24, 0.44, 0.26, 0.18, 0.19, 0.0);
  backShape.closePath();

  const backGeo = new THREE.ExtrudeGeometry(backShape, {
    depth: 0.075,
    bevelEnabled: true,
    bevelThickness: 0.035,
    bevelSize: 0.025,
    bevelSegments: 4,
    curveSegments: 16,
  });
  backGeo.translate(0, 0, -0.038);
  backGeo.computeVertexNormals();
  const backMesh = new THREE.Mesh(backGeo, leatherMat);
  backGroup.add(backMesh);

  // Curved shoulder side bolsters on backrest
  [-0.20, 0.20].forEach((bx) => {
    const sBolster = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.36, 6, 12), leatherMat);
    sBolster.position.set(bx, 0.27, 0.055);
    sBolster.rotation.z = bx > 0 ? 0.10 : -0.10;
    sBolster.scale.set(0.85, 1.0, 0.92);
    backGroup.add(sBolster);
  });

  // Inner backrest suede inset + delicate vertical contrast stitch piping
  const backInset = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.44, 0.028), alcantaraMat);
  backInset.position.set(0, 0.28, 0.068);
  backGroup.add(backInset);
  [-0.115, 0.115].forEach((sx) => {
    const seam = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.42, 6), stitchMat);
    seam.position.set(sx, 0.28, 0.082);
    backGroup.add(seam);
  });

  // Smooth rounded integrated sport headrest
  const headrest = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.09, 8, 16), leatherMat);
  headrest.rotation.z = Math.PI / 2;
  headrest.scale.set(1.0, 1.0, 0.72);
  headrest.position.set(0, 0.65, 0.015);
  backGroup.add(headrest);

  // Subtle headrest collar ring
  const headStitch = new THREE.Mesh(new THREE.TorusGeometry(0.082, 0.004, 6, 18), stitchMat);
  headStitch.position.set(0, 0.65, 0.058);
  headStitch.scale.set(1.25, 0.85, 0.5);
  backGroup.add(headStitch);

  seat.add(backGroup);
  return seat;
}

/**
 * Builds realistic low-profile tire profile via LatheGeometry (curved sidewall bulge).
 */
function createCurvedTireGeometry(): THREE.LatheGeometry {
  const pts = [
    new THREE.Vector2(0.212, -0.105),
    new THREE.Vector2(0.258, -0.116),
    new THREE.Vector2(0.295, -0.110),
    new THREE.Vector2(0.312, -0.088),
    new THREE.Vector2(0.312, 0.088),
    new THREE.Vector2(0.295, 0.110),
    new THREE.Vector2(0.258, 0.116),
    new THREE.Vector2(0.212, 0.105),
    new THREE.Vector2(0.212, -0.105),
  ];
  const geo = new THREE.LatheGeometry(pts, 36);
  geo.rotateZ(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/* ==========================================================================
   MAIN BUILDER: MAZDA MIATA MX-5 ND (Sculpted, Curvy, Real-Life Fidelity)
   ========================================================================== */

export function buildMiataMesh(options?: {
  scale?: number;
  withLightCones?: boolean;
  initialPaint?: MiataPaintOption;
  hitTagPrefix?: string;
}): MiataAssembly {
  const scale = options?.scale ?? 1.0;
  const withLightCones = options?.withLightCones ?? false;
  const paint = options?.initialPaint ?? MIATA_PAINT_OPTIONS[0];

  const group = new THREE.Group();
  group.name = 'mazda-miata-mx5-nd';
  group.scale.setScalar(scale);

  // --- Shared Procedural Textures ---
  const canvasRoofTex = createSoftTopCanvasTexture();
  const grilleTex = createHoneycombGrilleTexture();
  const gaugeTex = createGaugeClusterTexture();
  const mx5BadgeTex = createMX5BadgeTexture();
  const floorGlowTex = createUniversalFloorGlowTexture();
  const innerGlowTex = createLensInnerGlowTexture();
  const floorLandingTex = createSoftFloorLandingTexture();

  // --- PBR Materials ---
  const bodyPaintMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(paint.hex),
    metalness: 0.62,
    roughness: 0.18,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    reflectivity: 0.95,
    side: THREE.DoubleSide,
  });
  const underbodyMat = new THREE.MeshStandardMaterial({
    color: 0x0b0b0e,
    roughness: 0.88,
    metalness: 0.15,
  });
  const glossBlackMat = new THREE.MeshPhysicalMaterial({
    color: 0x0c0d11,
    roughness: 0.16,
    metalness: 0.48,
    clearcoat: 0.9,
  });
  const matteBlackMat = new THREE.MeshStandardMaterial({
    color: 0x16171c,
    roughness: 0.72,
    metalness: 0.12,
  });
  const leatherMat = new THREE.MeshPhysicalMaterial({
    color: 0x1b1c22,
    roughness: 0.56,
    metalness: 0.06,
    sheen: 0.28,
    sheenRoughness: 0.65,
    sheenColor: new THREE.Color(0x3a3d46),
  });
  const alcantaraMat = new THREE.MeshStandardMaterial({
    color: 0x121318,
    roughness: 0.92,
    metalness: 0.02,
  });
  const stitchMat = new THREE.MeshStandardMaterial({
    color: paint.stitchHex,
    roughness: 0.52,
    metalness: 0.1,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xdfe4ea,
    roughness: 0.12,
    metalness: 0.96,
  });
  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x15161a,
    roughness: 0.86,
    metalness: 0.05,
  });
  // Gunmetal satin alloy so all 10 spokes read crisply against dark shadow AND bright showroom!
  const rimMat = new THREE.MeshStandardMaterial({
    color: 0x363943,
    roughness: 0.24,
    metalness: 0.88,
  });
  const rotorMat = new THREE.MeshStandardMaterial({
    color: 0xbac0ca,
    roughness: 0.28,
    metalness: 0.92,
  });
  const caliperMat = new THREE.MeshStandardMaterial({
    color: paint.caliperHex,
    roughness: 0.3,
    metalness: 0.45,
  });
  const windshieldMat = new THREE.MeshPhysicalMaterial({
    color: 0xcbe3ee,
    transparent: true,
    opacity: 0.28,
    roughness: 0.05,
    metalness: 0.12,
    clearcoat: 1.0,
    depthWrite: false,
  });
  const softTopMat = new THREE.MeshStandardMaterial({
    map: canvasRoofTex,
    color: 0x1f2026,
    roughness: 0.92,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });
  const rearGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x141a20,
    transparent: true,
    opacity: 0.72,
    roughness: 0.08,
    metalness: 0.25,
    side: THREE.DoubleSide,
  });

  // Steady Headlight, DRL & Taillight materials — clear glass lens "glasses" over visible 3D bulb + LED DRL
  const headlightHousingMat = new THREE.MeshStandardMaterial({
    color: 0x1b2029,
    roughness: 0.24,
    metalness: 0.72,
    side: THREE.DoubleSide,
  });
  // Bright satin brushed chrome reflector strictly for front headlights behind clear glass (NO black holes/mouths!)
  const headlightReflectorMat = new THREE.MeshStandardMaterial({
    color: 0x7c8899,
    roughness: 0.15,
    metalness: 0.90,
    side: THREE.DoubleSide,
  });
  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0x2a3342,
    emissive: new THREE.Color(0xfff7e6),
    emissiveIntensity: 0.0,
    roughness: 0.06,
    metalness: 0.25,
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
  const drlMat = new THREE.MeshStandardMaterial({
    color: 0xbac4d4,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0.0,
    roughness: 0.12,
    metalness: 0.18,
  });
  const headlightLensMat = new THREE.MeshPhysicalMaterial({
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
  const fogLightMat = new THREE.MeshStandardMaterial({
    color: 0x111318,
    emissive: new THREE.Color(0xffe8b6),
    emissiveIntensity: 0.0,
    roughness: 0.12,
  });
  const taillightMat = new THREE.MeshStandardMaterial({
    color: 0xd91024,
    emissive: new THREE.Color(0xff1e2d),
    emissiveIntensity: 0.34,
    roughness: 0.14,
    metalness: 0.18,
  });
  const dashAccentMat = new THREE.MeshStandardMaterial({
    color: 0x1a1c22,
    emissive: new THREE.Color(paint.underglowHex),
    emissiveIntensity: 0.12,
    roughness: 0.4,
  });

  // --- 1. CHASSIS FLOOR PAN & DARK INNER WHEEL-WELL TUBS ---
  const floorPan = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.09, 3.36), underbodyMat);
  floorPan.position.set(0, 0.18, 0.02);
  floorPan.castShadow = true;
  floorPan.receiveShadow = true;
  group.add(floorPan);

  // Dark inner arch liners behind every wheel so arches have true recessed depth from all angles
  // Front liners slightly inset & narrower so dark liner never peeks at the front bumper/fender corner
  const frontLinerGeo = new THREE.CylinderGeometry(ARCH_RADIUS - 0.022, ARCH_RADIUS - 0.022, 0.26, 24, 1, true, 0, Math.PI);
  const rearLinerGeo = new THREE.CylinderGeometry(ARCH_RADIUS - 0.012, ARCH_RADIUS - 0.012, 0.30, 24, 1, true, 0, Math.PI);
  const linerPositions: Array<[number, number, number, boolean]> = [
    [-0.655, WHEEL_RADIUS, FRONT_AXLE_Z, true],
    [0.655, WHEEL_RADIUS, FRONT_AXLE_Z, true],
    [-0.695, WHEEL_RADIUS, REAR_AXLE_Z, false],
    [0.695, WHEEL_RADIUS, REAR_AXLE_Z, false],
  ];
  const linerMat = new THREE.MeshStandardMaterial({
    color: 0x09090c,
    roughness: 0.94,
    side: THREE.DoubleSide,
  });
  linerPositions.forEach(([lx, ly, lz, isFront]) => {
    const liner = new THREE.Mesh(isFront ? frontLinerGeo : rearLinerGeo, linerMat);
    liner.rotation.z = Math.PI / 2; // axis along X, half-arch covers top (+Y) cleanly over wheel!
    liner.position.set(lx, ly, lz);
    group.add(liner);

    // Inner flat vertical bulkhead behind wheel so you never see through the engine bay / trunk
    const bulkhead = new THREE.Mesh(
      new THREE.CircleGeometry(isFront ? ARCH_RADIUS - 0.016 : ARCH_RADIUS - 0.008, 22),
      linerMat
    );
    bulkhead.rotation.y = lx > 0 ? Math.PI / 2 : -Math.PI / 2;
    bulkhead.position.set(lx - Math.sign(lx) * (isFront ? 0.12 : 0.14), ly, lz);
    group.add(bulkhead);
  });

  // --- 2. CURVY SCULPTED PARAMETRIC ND BODY SHELL ---
  // Smooth continuous hood & swept fender humps sloping down to low smiling nose
  const hoodMesh = new THREE.Mesh(buildHoodAndNoseSurface(), bodyPaintMat);
  hoodMesh.castShadow = true;
  hoodMesh.receiveShadow = true;
  group.add(hoodMesh);

  // Left & Right curved front fenders (trimmed strictly to z = 1.61 so fenders NEVER overhang bumper or headlights!)
  ([-1, 1] as const).forEach((side) => {
    const fFender = new THREE.Mesh(buildCurvedSidePanel(side, 0.52, 1.61, 22), bodyPaintMat);
    fFender.castShadow = true;
    fFender.receiveShadow = true;
    group.add(fFender);

    // Smooth curved rocker side skirt joining front and rear wheel arches
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.055, 1.56), matteBlackMat);
    skirt.position.set(side * 0.785, 0.155, 0.025);
    group.add(skirt);

    // Crisp Kodo fender badge / side repeater indicator near front arch trailing edge
    const sideMarker = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.02, 0.075), chromeMat);
    sideMarker.position.set(side * 0.875, 0.55, 0.72);
    group.add(sideMarker);
  });

  // Curved wrapped front bumper fascia + seamless front fender-to-bumper corner bridges
  const frontBumper = new THREE.Mesh(buildFrontBumperWrap(), bodyPaintMat);
  frontBumper.castShadow = true;
  frontBumper.receiveShadow = true;
  group.add(frontBumper);

  ([-1, 1] as const).forEach((side) => {
    const cornerBridge = new THREE.Mesh(buildFrontCornerSeamBridge(side), bodyPaintMat);
    cornerBridge.castShadow = true;
    cornerBridge.receiveShadow = true;
    group.add(cornerBridge);
  });

  // Left & Right curved muscular rear quarter haunches (with real carved wheel arch cutouts!)
  ([-1, 1] as const).forEach((side) => {
    const rQuarter = new THREE.Mesh(buildCurvedSidePanel(side, -1.94, -0.52, 24), bodyPaintMat);
    rQuarter.castShadow = true;
    rQuarter.receiveShadow = true;
    group.add(rQuarter);
  });

  // Rounded rear deck + wrapped rear bumper fascia
  const rearDeck = new THREE.Mesh(buildRearDeckSurface(), bodyPaintMat);
  rearDeck.castShadow = true;
  rearDeck.receiveShadow = true;
  group.add(rearDeck);

  const rearBumper = new THREE.Mesh(buildRearBumperWrap(), bodyPaintMat);
  rearBumper.castShadow = true;
  rearBumper.receiveShadow = true;
  group.add(rearBumper);

  // Subtle curved gloss-black ducktail lip spoiler hugging the rear deck edge flush
  const spoilerCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.56, 0.728, -1.78),
    new THREE.Vector3(-0.28, 0.718, -1.875),
    new THREE.Vector3(0.0, 0.714, -1.898),
    new THREE.Vector3(0.28, 0.718, -1.875),
    new THREE.Vector3(0.56, 0.728, -1.78),
  ]);
  const spoiler = new THREE.Mesh(new THREE.TubeGeometry(spoilerCurve, 24, 0.024, 8, false), glossBlackMat);
  spoiler.castShadow = true;
  group.add(spoiler);

  // --- 3. EXPOSED FRONT DETAILS: RECESSED KODO GRILLE, PROUD MAZDA LOGO, FLUSH HEADLIGHTS, DEFINED SIDE INTAKES ---
  // Tight dark bonnet-to-bumper shutline flange backing so ZERO daylight gap appears at front seam
  const noseBackingRows: THREE.Vector3[][] = [];
  for (let vi = 0; vi <= 1; vi++) {
    const row: THREE.Vector3[] = [];
    for (let ui = 0; ui <= 24; ui++) {
      const u = (ui / 24) * 2 - 1;
      const [sx, sy, sz] = evalFrontSeamPoint(u);
      row.push(new THREE.Vector3(sx * 0.992, sy - (vi === 0 ? 0.022 : 0.0), sz - (vi === 0 ? 0.028 : 0.008)));
    }
    noseBackingRows.push(row);
  }
  group.add(new THREE.Mesh(buildLoftedGrid(noseBackingRows, true), underbodyMat));

  // Front lower chin floor pan sealing bottom of front bumper solidly to main floorPan (0mm underside gap!)
  const chinPanRows: THREE.Vector3[][] = [];
  for (let vi = 0; vi <= 1; vi++) {
    const row: THREE.Vector3[] = [];
    for (let ui = 0; ui <= 24; ui++) {
      const u = (ui / 24) * 2 - 1;
      const [bx, by, bz] = evalFrontBumperPoint(u, 0.0);
      row.push(new THREE.Vector3(bx, vi === 0 ? 0.168 : by + 0.004, vi === 0 ? 1.56 : bz - 0.005));
    }
    chinPanRows.push(row);
  }
  group.add(new THREE.Mesh(buildLoftedGrid(chinPanRows, false), underbodyMat));

  // A. RECESSED CONTOUR-WRAPPED KODO HONEYCOMB GRILLE (sits INSIDE carved bumper pocket, BEHIND emblem & nose!)
  const mainGrilleTex = grilleTex.clone();
  mainGrilleTex.repeat.set(3.4, 1.8);
  mainGrilleTex.needsUpdate = true;
  const mainGrilleMat = new THREE.MeshStandardMaterial({
    map: mainGrilleTex,
    color: 0x3b3f4a,
    roughness: 0.58,
    metalness: 0.30,
    side: THREE.DoubleSide,
  });

  const kodoGrilleRows: THREE.Vector3[][] = [];
  const kodoCols = 32;
  const kodoRows = 12;
  for (let r = 0; r <= kodoRows; r++) {
    const vf = r / kodoRows;
    const row: THREE.Vector3[] = [];
    for (let c = 0; c <= kodoCols; c++) {
      const u = THREE.MathUtils.lerp(-0.545, 0.545, c / kodoCols);
      const au = Math.abs(u);
      const vTop = 0.618 - Math.pow(au / 0.56, 2.2) * 0.055;
      const vBot = 0.092 + Math.pow(au / 0.56, 2.6) * 0.025;
      const v = THREE.MathUtils.lerp(vBot, vTop, vf);
      const [bx, by, bz] = evalFrontBumperPoint(u, v);
      const n = evalFrontBumperNormal(u, v);
      // Recessed -0.036m BEHIND outer bumper surface & logo!
      row.push(new THREE.Vector3(bx - n.x * 0.036, by - n.y * 0.036, bz - n.z * 0.036));
    }
    kodoGrilleRows.push(row);
  }
  const recessedGrilleMesh = new THREE.Mesh(buildLoftedGrid(kodoGrilleRows, true), mainGrilleMat);
  group.add(recessedGrilleMesh);

  // 3 Curved horizontal gloss-black aero slats RECESSED inside the grille cavity (-0.026m, still BEHIND front face!)
  [0.21, 0.35, 0.49].forEach((sv, sIdx) => {
    const uSpan = sIdx === 0 ? 0.475 : 0.515;
    const slatPts: THREE.Vector3[] = [];
    for (let i = 0; i <= 20; i++) {
      const u = THREE.MathUtils.lerp(-uSpan, uSpan, i / 20);
      const [bx, by, bz] = evalFrontBumperPoint(u, sv);
      const n = evalFrontBumperNormal(u, sv);
      slatPts.push(new THREE.Vector3(bx - n.x * 0.025, by - n.y * 0.025, bz - n.z * 0.025));
    }
    group.add(
      new THREE.Mesh(
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3(slatPts), 24, 0.0068, 8, false),
        glossBlackMat
      )
    );
  });

  // Thin flush gloss-black bezel lining the inner lip of the carved Kodo opening (recessed -0.006m)
  const kodoBezelPts: THREE.Vector3[] = [];
  for (let i = 0; i <= 18; i++) {
    const u = THREE.MathUtils.lerp(-0.52, 0.52, i / 18);
    const au = Math.abs(u);
    const vTop = 0.620 - Math.pow(au / 0.56, 2.2) * 0.055;
    const [bx, by, bz] = evalFrontBumperPoint(u, vTop);
    const n = evalFrontBumperNormal(u, vTop);
    kodoBezelPts.push(new THREE.Vector3(bx - n.x * 0.006, by - n.y * 0.006, bz - n.z * 0.006));
  }
  for (let i = 18; i >= 0; i--) {
    const u = THREE.MathUtils.lerp(-0.48, 0.48, i / 18);
    const au = Math.abs(u);
    const vBot = 0.090 + Math.pow(au / 0.56, 2.6) * 0.025;
    const [bx, by, bz] = evalFrontBumperPoint(u, vBot);
    const n = evalFrontBumperNormal(u, vBot);
    kodoBezelPts.push(new THREE.Vector3(bx - n.x * 0.006, by - n.y * 0.006, bz - n.z * 0.006));
  }
  group.add(
    new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(kodoBezelPts, true), 48, 0.0075, 8, true),
      glossBlackMat
    )
  );

  // Low gloss-black front splitter lip hugging chin cleanly
  const splitterCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.76, 0.155, 1.64),
    new THREE.Vector3(-0.48, 0.155, 1.92),
    new THREE.Vector3(0.0, 0.155, 1.995),
    new THREE.Vector3(0.48, 0.155, 1.92),
    new THREE.Vector3(0.76, 0.155, 1.64),
  ]);
  const frontSplitter = new THREE.Mesh(new THREE.TubeGeometry(splitterCurve, 26, 0.021, 8, false), glossBlackMat);
  frontSplitter.scale.set(1, 0.56, 1.0);
  frontSplitter.position.y = 0.072;
  group.add(frontSplitter);

  // B. PROUD, UNOBSTRUCTED CHROME MAZDA FLYING-M EMBLEM on upper Soul Red nose (IN FRONT OF & ABOVE grille!)
  const makeEmblem = () => {
    const e = new THREE.Group();
    const backing = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.006, 24), glossBlackMat);
    backing.rotation.x = Math.PI / 2;
    backing.scale.set(1.24, 0.92, 1.0);
    e.add(backing);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.050, 0.0082, 10, 26), chromeMat);
    ring.scale.set(1.24, 0.92, 0.78);
    ring.position.z = 0.003;
    e.add(ring);
    [-1, 1].forEach((s) => {
      const outerWing = new THREE.Mesh(new THREE.CapsuleGeometry(0.0046, 0.030, 6, 8), chromeMat);
      outerWing.position.set(s * 0.039, 0.003, 0.005);
      outerWing.rotation.z = s * 0.34;
      e.add(outerWing);
      const innerV = new THREE.Mesh(new THREE.CapsuleGeometry(0.0046, 0.038, 6, 8), chromeMat);
      innerV.position.set(s * 0.017, 0.004, 0.005);
      innerV.rotation.z = -s * 0.78;
      e.add(innerV);
    });
    return e;
  };
  const [embX, embY, embZ] = evalFrontBumperPoint(0, 0.825);
  const embN = evalFrontBumperNormal(0, 0.825);
  const frontEmblem = makeEmblem();
  frontEmblem.position.set(embX + embN.x * 0.009, embY + embN.y * 0.009, embZ + embN.z * 0.009);
  frontEmblem.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), embN);
  group.add(frontEmblem);

  // Flush, slim, swept-back ND "glasses" clear glass lens headlights + glass-origin volumetric beams
  const headlightsHit = new THREE.Group();
  headlightsHit.name = 'miata-headlights-hit';
  const beamRigs: GlassLensBeamRig[] = [];

  const groundPoolMat = new THREE.MeshBasicMaterial({
    color: 0xfff8ec,
    map: floorLandingTex,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  // Dedicated honeycomb mesh material for recessed side air intakes
  const sideIntakeTex = grilleTex.clone();
  sideIntakeTex.repeat.set(1.6, 1.3);
  sideIntakeTex.needsUpdate = true;
  const sideIntakeMeshMat = new THREE.MeshStandardMaterial({
    map: sideIntakeTex,
    color: 0x454b58,
    roughness: 0.56,
    metalness: 0.34,
    side: THREE.DoubleSide,
  });

  ([-1, 1] as const).forEach((side) => {
    const podGroup = new THREE.Group();
    podGroup.name = side === -1 ? 'miata-headlight-left' : 'miata-headlight-right';
    group.add(podGroup);

    // 1. Bright satin brushed-chrome reflector backing seated TIGHT & FLUSH onto curved Soul Red body (0mm gap!)
    const backing = new THREE.Mesh(
      buildMiataHeadlightPatch(side, 0.002, 0, 0.002),
      headlightReflectorMat
    );
    backing.renderOrder = 1;
    podGroup.add(backing);

    // 2. Ultra-slim satin gunmetal gasket seal frame sealing headlight perimeter flush to bumper + fender
    const trimPts: THREE.Vector3[] = [];
    for (let i = 0; i <= 14; i++) {
      const au = THREE.MathUtils.lerp(0.40, 0.90, i / 14);
      const sp = miataHeadlightSpan(au);
      if (!sp) continue;
      const [bx, by, bz] = evalFrontBumperPoint(side * au, sp.vMax);
      const bn = evalFrontBumperNormal(side * au, sp.vMax);
      trimPts.push(new THREE.Vector3(bx + bn.x * 0.004, by + bn.y * 0.004, bz + bn.z * 0.004));
    }
    for (let i = 14; i >= 0; i--) {
      const au = THREE.MathUtils.lerp(0.40, 0.90, i / 14);
      const sp = miataHeadlightSpan(au);
      if (!sp) continue;
      const [bx, by, bz] = evalFrontBumperPoint(side * au, sp.vMin);
      const bn = evalFrontBumperNormal(side * au, sp.vMin);
      trimPts.push(new THREE.Vector3(bx + bn.x * 0.004, by + bn.y * 0.004, bz + bn.z * 0.004));
    }
    if (trimPts.length >= 4) {
      const trimRim = new THREE.Mesh(
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3(trimPts, true), 40, 0.0042, 8, true),
        headlightHousingMat
      );
      trimRim.renderOrder = 2;
      podGroup.add(trimRim);
    }

    // 3. Visible 3D round projector bulb centered inside behind the clear glass lens
    const projAu = 0.64;
    const projSpan = miataHeadlightSpan(projAu)!;
    const [px, py, pz] = evalFrontBumperPoint(side * projAu, projSpan.vCenter + 0.005);
    const pn = evalFrontBumperNormal(side * projAu, projSpan.vCenter + 0.005);
    const projectorGroup = new THREE.Group();
    projectorGroup.position.set(px + pn.x * 0.009, py + pn.y * 0.009, pz + pn.z * 0.009);
    projectorGroup.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), pn);

    const projShroud = new THREE.Mesh(
      new THREE.TorusGeometry(0.029, 0.0055, 10, 24),
      chromeMat
    );
    projShroud.renderOrder = 3;
    projectorGroup.add(projShroud);

    const projBowl = new THREE.Mesh(
      new THREE.CylinderGeometry(0.028, 0.022, 0.016, 18),
      headlightHousingMat
    );
    projBowl.rotation.x = Math.PI / 2;
    projBowl.position.z = -0.006;
    projBowl.renderOrder = 2;
    projectorGroup.add(projBowl);

    const projBulbCore = new THREE.Mesh(
      new THREE.CircleGeometry(0.021, 20),
      headlightMat
    );
    projBulbCore.position.z = 0.001;
    projBulbCore.renderOrder = 3;
    projectorGroup.add(projBulbCore);

    // Mini glossy convex projector lens dome sitting right in front of the LED bulb
    const projGlassDome = new THREE.Mesh(
      new THREE.SphereGeometry(0.022, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.5),
      projectorDomeMat
    );
    projGlassDome.rotation.x = Math.PI / 2;
    projGlassDome.scale.set(1, 1, 0.55);
    projGlassDome.position.z = 0.001;
    projGlassDome.renderOrder = 4;
    projectorGroup.add(projGlassDome);

    // Subtle secondary inner chrome reflector fin pointing toward Mazda badge
    const innerFin = new THREE.Mesh(new THREE.BoxGeometry(0.070, 0.007, 0.009), chromeMat);
    innerFin.position.set(-side * 0.072, -0.005, -0.001);
    innerFin.rotation.z = side * 0.14;
    innerFin.renderOrder = 3;
    projectorGroup.add(innerFin);

    podGroup.add(projectorGroup);

    // 4. Signature ND L-shaped white LED DRL optical strip visibly seated behind the glass
    const drlPts: THREE.Vector3[] = [];
    const outerAu = 0.84;
    const outerSp = miataHeadlightSpan(outerAu)!;
    [0.86, 0.54, 0.22].forEach((vf) => {
      const v = THREE.MathUtils.lerp(outerSp.vMin, outerSp.vMax, vf);
      const [dx, dy, dz] = evalFrontBumperPoint(side * outerAu, v);
      const dn = evalFrontBumperNormal(side * outerAu, v);
      drlPts.push(new THREE.Vector3(dx + dn.x * 0.009, dy + dn.y * 0.009, dz + dn.z * 0.009));
    });
    [0.77, 0.67, 0.56, 0.46].forEach((au) => {
      const sp = miataHeadlightSpan(au)!;
      const v = THREE.MathUtils.lerp(sp.vMin, sp.vMax, 0.20);
      const [dx, dy, dz] = evalFrontBumperPoint(side * au, v);
      const dn = evalFrontBumperNormal(side * au, v);
      drlPts.push(new THREE.Vector3(dx + dn.x * 0.009, dy + dn.y * 0.009, dz + dn.z * 0.009));
    });
    const drlStrip = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(drlPts), 24, 0.0068, 8, false),
      drlMat
    );
    drlStrip.renderOrder = 3;
    podGroup.add(drlStrip);

    // 5. Clear, curved, glossy optical GLASS lens cover enclosing the bulb & DRL flush against gasket!
    const lensCover = new THREE.Mesh(
      buildMiataHeadlightPatch(side, 0.005, 0.004, 0.021),
      headlightLensMat
    );
    lensCover.renderOrder = 6;
    podGroup.add(lensCover);

    // 6. DEFINED SYMMETRICAL RECESSED SIDE AIR INTAKES (Real ND Mesh + Molded Rim + Horizontal Fin + DRL Accent!)
    const intakeMeshRows: THREE.Vector3[][] = [];
    const intakeBackRows: THREE.Vector3[][] = [];
    const intakeFinPts: THREE.Vector3[] = [];
    const rimLoopPts: THREE.Vector3[] = [];

    for (let vi = 0; vi <= 8; vi++) {
      const vf = vi / 8;
      const mRow: THREE.Vector3[] = [];
      const bRow: THREE.Vector3[] = [];
      for (let ti = 0; ti <= 12; ti++) {
        const tf = ti / 12;
        const au = THREE.MathUtils.lerp(0.642, 0.898, tf);
        const sp = evalSideIntakeBounds(au)!;
        const v = THREE.MathUtils.lerp(sp.vMin + 0.006, sp.vMax - 0.006, vf);
        const [ix, iy, iz] = evalFrontBumperPoint(side * au, v);
        const inrm = evalFrontBumperNormal(side * au, v);
        // Honeycomb mesh recessed inside pocket (-0.018m); solid dark cavity behind mesh (-0.028m)
        mRow.push(new THREE.Vector3(ix - inrm.x * 0.018, iy - inrm.y * 0.018, iz - inrm.z * 0.018));
        bRow.push(new THREE.Vector3(ix - inrm.x * 0.028, iy - inrm.y * 0.028, iz - inrm.z * 0.028));
      }
      intakeMeshRows.push(mRow);
      intakeBackRows.push(bRow);
    }

    // Add solid dark backing cavity & visible textured honeycomb mesh
    group.add(new THREE.Mesh(buildLoftedGrid(intakeBackRows, side === 1), underbodyMat));
    group.add(new THREE.Mesh(buildLoftedGrid(intakeMeshRows, side === 1), sideIntakeMeshMat));

    // Sculpted horizontal aero splitter vane bisecting the intake with 3D depth!
    for (let i = 0; i <= 10; i++) {
      const au = THREE.MathUtils.lerp(0.648, 0.890, i / 10);
      const sp = evalSideIntakeBounds(au)!;
      const vMid = (sp.vMin + sp.vMax) * 0.48;
      const [fx, fy, fz] = evalFrontBumperPoint(side * au, vMid);
      const fn = evalFrontBumperNormal(side * au, vMid);
      intakeFinPts.push(new THREE.Vector3(fx - fn.x * 0.010, fy - fn.y * 0.010, fz - fn.z * 0.010));
    }
    group.add(
      new THREE.Mesh(
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3(intakeFinPts), 16, 0.0055, 8, false),
        glossBlackMat
      )
    );

    // Subtle vertical outer-corner ND accent LED DRL bar tucked cleanly inside intake pocket
    const dBarPts: THREE.Vector3[] = [];
    [0.24, 0.52, 0.78].forEach((vf) => {
      const au = 0.838;
      const sp = evalSideIntakeBounds(au)!;
      const v = THREE.MathUtils.lerp(sp.vMin, sp.vMax, vf);
      const [dx, dy, dz] = evalFrontBumperPoint(side * au, v);
      const dn = evalFrontBumperNormal(side * au, v);
      dBarPts.push(new THREE.Vector3(dx - dn.x * 0.009, dy - dn.y * 0.009, dz - dn.z * 0.009));
    });
    group.add(
      new THREE.Mesh(
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3(dBarPts), 8, 0.0046, 8, false),
        drlMat
      )
    );

    // Crisp gloss-black outer intake housing rim uniting mesh recess cleanly to Soul Red bumper border!
    for (let i = 0; i <= 12; i++) {
      const au = THREE.MathUtils.lerp(0.640, 0.900, i / 12);
      const sp = evalSideIntakeBounds(au)!;
      const [rx, ry, rz] = evalFrontBumperPoint(side * au, sp.vMax);
      const rn = evalFrontBumperNormal(side * au, sp.vMax);
      rimLoopPts.push(new THREE.Vector3(rx - rn.x * 0.002, ry - rn.y * 0.002, rz - rn.z * 0.002));
    }
    for (let i = 12; i >= 0; i--) {
      const au = THREE.MathUtils.lerp(0.640, 0.900, i / 12);
      const sp = evalSideIntakeBounds(au)!;
      const [rx, ry, rz] = evalFrontBumperPoint(side * au, sp.vMin);
      const rn = evalFrontBumperNormal(side * au, sp.vMin);
      rimLoopPts.push(new THREE.Vector3(rx - rn.x * 0.002, ry - rn.y * 0.002, rz - rn.z * 0.002));
    }
    group.add(
      new THREE.Mesh(
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rimLoopPts, true), 36, 0.0055, 8, true),
        glossBlackMat
      )
    );

    // 7. Tight separated clickable hitbox strictly covering this glass headlight lens
    const hit = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.16, 0.26),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hit.position.set(px, py, pz + 0.028);
    hit.rotation.y = side * 0.38;
    hit.userData = { action: 'car-headlights', carId: 'miata' };
    headlightsHit.add(hit);

    // 8. Beam origin anchored EXACTLY at the center of this glass lens!
    const lensCenter = new THREE.Vector3(px + side * 0.009, py, pz + 0.032);
    const rig = createGlassLensBeamRig({
      parentGroup: podGroup,
      floorHost: group,
      lensLocalPos: lensCenter,
      shaftStartRadius: 0.026,
      shaftEndRadius: 0.34,
      shaftLength: 2.65,
      floorY: 0.014,
      yawOutward: side * 0.04,
      innerGlowTex,
      floorLandingTex,
      floorPoolMat: groundPoolMat,
      withLightCones,
    });
    beamRigs.push(rig);
  });
  group.add(headlightsHit);

  // --- 4. EXPOSED REAR DETAILS: ROUND+BLADE TAILLIGHTS, MX-5 BADGE, DUAL EXHAUST, DIFFUSER ---
  ([-1, 1] as const).forEach((side) => {
    const tl = new THREE.Group();
    // Flush on exact curved rear corner surface at x = ±0.535, angled tangent to trunk curve
    tl.position.set(side * 0.535, 0.635, -1.812);
    tl.rotation.y = Math.PI - side * 0.44;

    // Dark recessed slim oval tail bezel nestled into the rear panel
    const bezel = new THREE.Mesh(new THREE.SphereGeometry(0.084, 16, 12), headlightHousingMat);
    bezel.scale.set(1.02, 0.90, 0.20);
    tl.add(bezel);

    // Signature ND glowing round outer LED ring
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.064, 0.014, 10, 26), taillightMat);
    ring.position.set(0, 0, 0.018);
    tl.add(ring);

    // Inner dark reflector dot
    const innerDot = new THREE.Mesh(new THREE.CircleGeometry(0.034, 14), headlightHousingMat);
    innerDot.position.set(0, 0, 0.020);
    tl.add(innerDot);

    // Sleek horizontal INWARD LED blade sweeping cleanly toward the center emblem (never jutting outward!)
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.028, 0.020), taillightMat);
    blade.position.set(side * 0.145, 0.004, 0.014);
    blade.rotation.y = -side * 0.06;
    tl.add(blade);

    group.add(tl);

    // Rear lower side brake reflector vent flush on curved rear corner
    const refl = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.022, 0.020), taillightMat);
    refl.position.set(side * 0.585, 0.30, -1.772);
    refl.rotation.y = -side * 0.42;
    group.add(refl);
  });

  // High-mount third brake strip on trunk deck lip
  const thirdBrake = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.018, 0.02), taillightMat);
  thirdBrake.position.set(0, 0.708, -1.925);
  group.add(thirdBrake);

  // Rear Mazda-style emblem & crisp MX-5 metallic badge proud on rounded tail
  const rearEmblem = makeEmblem();
  rearEmblem.rotation.y = Math.PI;
  rearEmblem.scale.setScalar(0.88);
  rearEmblem.position.set(0, 0.63, -1.958);
  group.add(rearEmblem);

  const mx5Badge = new THREE.Mesh(
    new THREE.PlaneGeometry(0.21, 0.056),
    new THREE.MeshBasicMaterial({ map: mx5BadgeTex, transparent: true })
  );
  mx5Badge.position.set(-0.30, 0.625, -1.916);
  mx5Badge.rotation.y = Math.PI - 0.18;
  group.add(mx5Badge);

  // Curved matte-black lower rear diffuser wrapping bottom edge of bumper
  const diffuserCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.62, 0.24, -1.82),
    new THREE.Vector3(-0.32, 0.23, -1.93),
    new THREE.Vector3(0.0, 0.228, -1.96),
    new THREE.Vector3(0.32, 0.23, -1.93),
    new THREE.Vector3(0.62, 0.24, -1.82),
  ]);
  const diffuser = new THREE.Mesh(new THREE.TubeGeometry(diffuserCurve, 22, 0.048, 8, false), matteBlackMat);
  diffuser.scale.set(1, 1.18, 1.0);
  diffuser.position.y = -0.02;
  group.add(diffuser);

  // Dual gleaming chrome exhaust tips (right rear side, hollow dark inner bores)
  [0.34, 0.44].forEach((ex) => {
    const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.038, 0.16, 18), chromeMat);
    tip.rotation.x = Math.PI / 2;
    tip.position.set(ex, 0.235, -1.935);
    group.add(tip);
    const bore = new THREE.Mesh(new THREE.CircleGeometry(0.028, 16), underbodyMat);
    bore.rotation.y = Math.PI;
    bore.position.set(ex, 0.235, -2.017);
    group.add(bore);
  });

  // Short flexible rear radio antenna matching ND real photos
  const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.009, 0.34, 6), matteBlackMat);
  antenna.position.set(-0.61, 0.94, -1.55);
  antenna.rotation.x = -0.22;
  group.add(antenna);

  // --- 5. WINDSHIELD FRAME, ROLLOVER HOOPS & SCULPTED OPEN-TOP INTERIOR ---
  const windshieldGroup = new THREE.Group();
  ([-1, 1] as const).forEach((side) => {
    const aPillar = new THREE.Mesh(new THREE.CapsuleGeometry(0.034, 0.62, 6, 12), glossBlackMat);
    aPillar.position.set(side * 0.64, 0.95, 0.41);
    aPillar.rotation.x = -0.58;
    aPillar.rotation.z = side * 0.14;
    aPillar.castShadow = true;
    windshieldGroup.add(aPillar);
  });
  const wsHeader = new THREE.Mesh(new THREE.CapsuleGeometry(0.028, 1.18, 6, 12), glossBlackMat);
  wsHeader.rotation.z = Math.PI / 2;
  wsHeader.position.set(0, 1.185, 0.25);
  windshieldGroup.add(wsHeader);

  const wsGlass = new THREE.Mesh(new THREE.PlaneGeometry(1.22, 0.60), windshieldMat);
  wsGlass.position.set(0, 0.96, 0.41);
  wsGlass.rotation.x = -0.58;
  windshieldGroup.add(wsGlass);
  // Subtle interior rearview mirror
  const rvMirror = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.042, 0.032), glossBlackMat);
  rvMirror.position.set(0, 1.10, 0.28);
  windshieldGroup.add(rvMirror);
  group.add(windshieldGroup);

  // Twin gloss-black rollover hoops + mesh wind deflector behind seats
  ([-0.33, 0.33] as const).forEach((hx) => {
    const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.128, 0.028, 10, 22, Math.PI), glossBlackMat);
    hoop.position.set(hx, 0.78, -0.78);
    hoop.castShadow = true;
    group.add(hoop);
    [-0.128, 0.128].forEach((ox) => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.028, 0.18, 10), glossBlackMat);
      leg.position.set(hx + ox, 0.70, -0.78);
      group.add(leg);
    });
  });
  const windDeflector = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.15), windshieldMat);
  windDeflector.position.set(0, 0.81, -0.79);
  group.add(windDeflector);

  // Interior Cabin Group (visible cleanly with roof DOWN or doors OPEN!)
  const interiorGroup = new THREE.Group();
  const cabinFloor = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.04, 1.38), alcantaraMat);
  cabinFloor.position.set(0, 0.24, -0.08);
  interiorGroup.add(cabinFloor);

  // Curved rear cockpit bulkhead behind seats separating cabin from soft-top well
  const rearBulkhead = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.44, 0.08), leatherMat);
  rearBulkhead.position.set(0, 0.50, -0.82);
  interiorGroup.add(rearBulkhead);

  // 2 Sculpted Black Leather ND Sport Bucket Seats (zero grey boxes!)
  [-0.33, 0.33].forEach((sx) => {
    const seat = buildSculptedSeat(leatherMat, alcantaraMat, stitchMat);
    seat.position.set(sx, 0.23, -0.22);
    interiorGroup.add(seat);
  });

  // Admin-only subtle headrest / cabin TV screen (hidden when Admin is locked!)
  const headrestTvGroup = new THREE.Group();
  headrestTvGroup.position.set(0, 0.78, -0.60);
  headrestTvGroup.rotation.x = -0.10;
  headrestTvGroup.visible = false;
  const tvMount = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.12, 0.036), glossBlackMat);
  tvMount.position.set(0, -0.10, -0.02);
  headrestTvGroup.add(tvMount);
  const tvBezel = new THREE.Mesh(
    new THREE.BoxGeometry(0.30, 0.175, 0.020),
    new THREE.MeshStandardMaterial({ color: 0x101216, roughness: 0.25, metalness: 0.72 })
  );
  headrestTvGroup.add(tvBezel);
  const tvGoldTrim = new THREE.Mesh(
    new THREE.BoxGeometry(0.31, 0.185, 0.012),
    new THREE.MeshStandardMaterial({ color: 0xd4af37, roughness: 0.3, metalness: 0.85 })
  );
  tvGoldTrim.position.z = -0.008;
  headrestTvGroup.add(tvGoldTrim);
  const tvScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.27, 0.145),
    new THREE.MeshStandardMaterial({
      color: 0x0b1622,
      emissive: 0x1e3a5f,
      emissiveIntensity: 0.65,
      roughness: 0.12,
      metalness: 0.25,
    })
  );
  tvScreen.position.z = 0.011;
  headrestTvGroup.add(tvScreen);
  interiorGroup.add(headrestTvGroup);

  // Curved sweeping Dashboard Cowl spanning smoothly door-to-door
  const dashCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.72, 0.67, 0.42),
    new THREE.Vector3(-0.36, 0.695, 0.49),
    new THREE.Vector3(0.0, 0.705, 0.50),
    new THREE.Vector3(0.36, 0.695, 0.49),
    new THREE.Vector3(0.72, 0.67, 0.42),
  ]);
  const dashMain = new THREE.Mesh(new THREE.TubeGeometry(dashCurve, 26, 0.105, 10, false), leatherMat);
  dashMain.scale.set(1, 0.85, 1.35);
  dashMain.position.set(0, 0.11, -0.17);
  interiorGroup.add(dashMain);

  // Curved lower dashboard apron
  const dashLower = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.22, 0.24), alcantaraMat);
  dashLower.position.set(0, 0.49, 0.46);
  interiorGroup.add(dashLower);

  // Subtle dashboard trim strip accent matching interior stitch / underglow theme
  const dashTrim = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.014, 0.018), dashAccentMat);
  dashTrim.position.set(0, 0.63, 0.35);
  interiorGroup.add(dashTrim);

  // 3 Round Chrome-Ringed Air Vents facing cabin
  [-0.50, -0.02, 0.50].forEach((vx) => {
    const vent = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.0055, 8, 18), chromeMat);
    vent.position.set(vx, 0.66, 0.35);
    interiorGroup.add(vent);
    const ventCore = new THREE.Mesh(new THREE.CircleGeometry(0.031, 12), underbodyMat);
    ventCore.rotation.y = Math.PI;
    ventCore.position.set(vx, 0.66, 0.348);
    interiorGroup.add(ventCore);
  });

  // Instrument Binnacle Hood + 3-Pod Gauge Cluster facing rearward cleanly toward driver!
  const binnacle = new THREE.Mesh(new THREE.CapsuleGeometry(0.095, 0.16, 6, 12), leatherMat);
  binnacle.rotation.z = Math.PI / 2;
  binnacle.position.set(0.33, 0.72, 0.34);
  binnacle.scale.set(0.7, 1.0, 0.9);
  interiorGroup.add(binnacle);

  const gaugeScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.24, 0.09),
    new THREE.MeshBasicMaterial({ map: gaugeTex })
  );
  gaugeScreen.rotation.y = Math.PI; // Facing rearward into cabin!
  gaugeScreen.position.set(0.33, 0.715, 0.258);
  interiorGroup.add(gaugeScreen);

  // Slim MZD Connect Floating Display centered on top of dashboard (dark glossy bezel facing cabin!)
  const mzdBezel = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.11, 0.018), glossBlackMat);
  mzdBezel.position.set(0, 0.795, 0.39);
  interiorGroup.add(mzdBezel);
  const mzdGlass = new THREE.Mesh(
    new THREE.PlaneGeometry(0.195, 0.088),
    new THREE.MeshStandardMaterial({
      color: 0x0e1420,
      emissive: new THREE.Color(0x132038),
      emissiveIntensity: 0.45,
      roughness: 0.14,
      metalness: 0.3,
    })
  );
  mzdGlass.rotation.y = Math.PI; // Facing driver/passenger — NO blue box visible from front!
  mzdGlass.position.set(0, 0.795, 0.379);
  interiorGroup.add(mzdGlass);

  // Sculpted 3-Spoke Round Leather Sport Steering Wheel (RHD matching real ND Photo 2!)
  const wheelGroup = new THREE.Group();
  wheelGroup.position.set(0.33, 0.695, 0.18);
  wheelGroup.rotation.x = -0.34;

  const steeringRim = new THREE.Mesh(new THREE.TorusGeometry(0.155, 0.018, 12, 32), leatherMat);
  wheelGroup.add(steeringRim);
  const steeringBoss = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.062, 0.044, 18), leatherMat);
  steeringBoss.rotation.x = Math.PI / 2;
  wheelGroup.add(steeringBoss);
  const steeringBadge = new THREE.Mesh(new THREE.TorusGeometry(0.02, 0.003, 6, 14), chromeMat);
  steeringBadge.position.z = -0.023;
  wheelGroup.add(steeringBadge);

  // 3 sculpted spokes (left, right, bottom)
  [
    { x: -0.082, y: 0.01, rz: -0.1, w: 0.12 },
    { x: 0.082, y: 0.01, rz: 0.1, w: 0.12 },
    { x: 0, y: -0.082, rz: Math.PI / 2, w: 0.11 },
  ].forEach((sp) => {
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(sp.w, 0.024, 0.016), rimMat);
    spoke.position.set(sp.x, sp.y, -0.005);
    spoke.rotation.z = sp.rz;
    wheelGroup.add(spoke);
  });
  const colShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.038, 0.22, 12), matteBlackMat);
  colShaft.rotation.x = Math.PI / 2;
  colShaft.position.z = 0.11;
  wheelGroup.add(colShaft);
  interiorGroup.add(wheelGroup);

  // Sculpted Center Tunnel Console + Stitched Shift Boot + Round Shift Knob + Handbrake
  const consoleBase = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.26, 0.96), leatherMat);
  consoleBase.position.set(0, 0.37, -0.04);
  interiorGroup.add(consoleBase);
  const consoleTop = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.72, 6, 12), alcantaraMat);
  consoleTop.rotation.x = Math.PI / 2;
  consoleTop.scale.set(1.0, 1.0, 0.32);
  consoleTop.position.set(0, 0.505, -0.02);
  interiorGroup.add(consoleTop);

  // Shifter ring + leather boot + chrome/leather knob
  const shiftRing = new THREE.Mesh(new THREE.TorusGeometry(0.048, 0.007, 8, 18), chromeMat);
  shiftRing.rotation.x = Math.PI / 2;
  shiftRing.position.set(0, 0.528, 0.12);
  interiorGroup.add(shiftRing);
  const shiftBoot = new THREE.Mesh(new THREE.ConeGeometry(0.046, 0.095, 14), leatherMat);
  shiftBoot.position.set(0, 0.565, 0.12);
  interiorGroup.add(shiftBoot);
  const shiftKnob = new THREE.Mesh(new THREE.SphereGeometry(0.028, 14, 12), glossBlackMat);
  shiftKnob.position.set(0, 0.625, 0.12);
  interiorGroup.add(shiftKnob);

  // Angled handbrake lever beside console
  const handbrake = new THREE.Mesh(new THREE.CapsuleGeometry(0.014, 0.18, 6, 10), leatherMat);
  handbrake.rotation.x = Math.PI / 2 - 0.28;
  handbrake.position.set(-0.075, 0.55, -0.08);
  interiorGroup.add(handbrake);

  // Soft steady interior dome light (NEVER flashes with music!)
  const interiorDomeLight = new THREE.PointLight(0xffe6c2, 0.16, 2.5, 2.0);
  interiorDomeLight.position.set(0, 0.96, 0.05);
  interiorGroup.add(interiorDomeLight);

  group.add(interiorGroup);

  // --- 6. FRONT-HINGED CURVED SCULPTED DOORS (100% flush with body curves!) ---
  const buildDoor = (side: -1 | 1, sideName: 'left' | 'right') => {
    const hingeZ = 0.53;
    const hingeX = side * evalHalfWidth(hingeZ);
    const pivot = new THREE.Group();
    pivot.name = `miata-${sideName}-door-pivot`;
    pivot.position.set(hingeX, 0, hingeZ);

    // Outer door skin generated using EXACT same parametric curve formula as fenders, shifted to local hinge frame!
    const skinGeo = buildCurvedSidePanel(side, -0.53, hingeZ, 16);
    skinGeo.translate(-hingeX, 0, -hingeZ);
    const skin = new THREE.Mesh(skinGeo, bodyPaintMat);
    skin.castShadow = true;
    skin.receiveShadow = true;
    pivot.add(skin);

    // Interior contoured black leather door card + armrest + stitch piping
    const doorCard = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.48, 0.98), leatherMat);
    doorCard.position.set(-side * 0.055, 0.47, -0.52);
    pivot.add(doorCard);
    const armrest = new THREE.Mesh(new THREE.CapsuleGeometry(0.028, 0.36, 6, 10), alcantaraMat);
    armrest.rotation.x = Math.PI / 2;
    armrest.position.set(-side * 0.082, 0.50, -0.50);
    pivot.add(armrest);
    const doorStitch = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.012, 0.80), stitchMat);
    doorStitch.position.set(-side * 0.082, 0.62, -0.52);
    pivot.add(doorStitch);

    // Flush silver/chrome ND exterior door handle
    const handleRecess = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 8), matteBlackMat);
    handleRecess.scale.set(0.32, 0.62, 1.55);
    handleRecess.position.set(side * 0.025, 0.635, -0.84);
    pivot.add(handleRecess);
    const silverHandle = new THREE.Mesh(new THREE.CapsuleGeometry(0.013, 0.115, 6, 10), chromeMat);
    silverHandle.rotation.x = Math.PI / 2;
    silverHandle.position.set(side * 0.048, 0.635, -0.84);
    pivot.add(silverHandle);

    // Sculpted gloss-black aerodynamic side mirror
    const mirrorStalk = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.022, 0.085, 8), glossBlackMat);
    mirrorStalk.rotation.z = side * 0.85;
    mirrorStalk.position.set(side * 0.055, 0.725, -0.22);
    pivot.add(mirrorStalk);
    const mirrorCap = new THREE.Mesh(new THREE.SphereGeometry(0.068, 16, 12), glossBlackMat);
    mirrorCap.scale.set(1.24, 0.76, 0.84);
    mirrorCap.position.set(side * 0.125, 0.758, -0.24);
    mirrorCap.castShadow = true;
    pivot.add(mirrorCap);
    const mirrorGlass = new THREE.Mesh(new THREE.CircleGeometry(0.044, 14), chromeMat);
    mirrorGlass.rotation.y = Math.PI;
    mirrorGlass.scale.set(1.22, 0.76, 1);
    mirrorGlass.position.set(side * 0.125, 0.758, -0.296);
    pivot.add(mirrorGlass);

    // Clickable invisible hitbox parented to door pivot
    const doorHit = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.62, 1.06),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    doorHit.position.set(side * 0.03, 0.48, -0.52);
    doorHit.userData = { action: 'car-door', side: sideName, carId: 'miata' };
    pivot.add(doorHit);

    group.add(pivot);
    return { pivot, doorHit };
  };

  const leftDoor = buildDoor(-1, 'left');
  const rightDoor = buildDoor(1, 'right');

  // --- 7. REAL-LIFE 3-SECTION Z-FOLDING MANUAL SOFT-TOP CONVERTIBLE ROOF (~3.0s) ---
  const L3 = 0.38;
  const L2 = 0.56;
  const L1 = 0.53;

  const rearBowPivot = new THREE.Group();
  rearBowPivot.name = 'miata-roof-rear-pivot';
  group.add(rearBowPivot);

  const s3Deck = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.028, L3), softTopMat);
  s3Deck.position.set(0, 0, L3 * 0.5);
  s3Deck.castShadow = true;
  rearBowPivot.add(s3Deck);

  [-0.57, 0.57].forEach((sx) => {
    const sail = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.042, L3 + 0.04), softTopMat);
    sail.position.set(sx, -0.008, L3 * 0.5);
    rearBowPivot.add(sail);
  });

  const rearWin = new THREE.Mesh(new THREE.PlaneGeometry(0.68, L3 * 0.62), rearGlassMat);
  rearWin.rotation.x = -Math.PI / 2;
  rearWin.position.set(0, 0.016, L3 * 0.5);
  rearBowPivot.add(rearWin);

  const bBowBar = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 1.18, 10), matteBlackMat);
  bBowBar.rotation.z = Math.PI / 2;
  bBowBar.position.set(0, -0.016, L3);
  rearBowPivot.add(bBowBar);

  const midBowPivot = new THREE.Group();
  midBowPivot.name = 'miata-roof-mid-pivot';
  midBowPivot.position.set(0, 0, L3);
  rearBowPivot.add(midBowPivot);

  const s2Crown = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.032, L2), softTopMat);
  s2Crown.position.set(0, 0, L2 * 0.5);
  s2Crown.castShadow = true;
  midBowPivot.add(s2Crown);

  [0.18, 0.38].forEach((rz) => {
    const rib = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1.22, 8), softTopMat);
    rib.rotation.z = Math.PI / 2;
    rib.position.set(0, 0.014, rz);
    midBowPivot.add(rib);
  });

  const frontBowPivot = new THREE.Group();
  frontBowPivot.name = 'miata-roof-front-pivot';
  frontBowPivot.position.set(0, 0, L2);
  midBowPivot.add(frontBowPivot);

  const s1Front = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.034, L1), softTopMat);
  s1Front.position.set(0, 0, L1 * 0.5);
  s1Front.castShadow = true;
  frontBowPivot.add(s1Front);

  const latchBar = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.044, 0.065), glossBlackMat);
  latchBar.position.set(0, -0.008, L1 - 0.01);
  frontBowPivot.add(latchBar);
  const latchHandle = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.02, 0.05), chromeMat);
  latchHandle.position.set(0, -0.028, L1 - 0.05);
  frontBowPivot.add(latchHandle);

  const roofHit = new THREE.Mesh(
    new THREE.BoxGeometry(1.36, 0.24, L2 + L1 * 0.65),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  roofHit.position.set(0, 0.04, L2 * 0.72);
  roofHit.userData = { action: 'car-roof', carId: 'miata' };
  midBowPivot.add(roofHit);

  const applyRoofPose = (rawT: number) => {
    const t = THREE.MathUtils.clamp(rawT, 0, 1);
    const unlatch = THREE.MathUtils.smoothstep(t, 0, 0.22);
    const fold = THREE.MathUtils.smoothstep(t, 0.14, 0.84);
    const stow = THREE.MathUtils.smoothstep(t, 0.52, 1.0);

    rearBowPivot.position.set(
      0,
      THREE.MathUtils.lerp(0.81, 0.67, stow),
      THREE.MathUtils.lerp(-0.98, -1.01, stow)
    );

    const worldRear = THREE.MathUtils.lerp(-1.16, -3.02, fold);
    const worldMid = THREE.MathUtils.lerp(-0.06, 0.02, fold) - 0.14 * Math.sin(fold * Math.PI);
    const frontUnlatchLift = -0.58 * unlatch * (1 - stow);
    const worldFront =
      THREE.MathUtils.lerp(0.05, -3.08, Math.pow(fold, 1.05)) + frontUnlatchLift * (1 - fold);

    rearBowPivot.rotation.x = worldRear;
    midBowPivot.rotation.x = worldMid - worldRear;
    frontBowPivot.rotation.x = worldFront - worldMid;
  };
  applyRoofPose(0);

  // --- 8. REAL 10-SPOKE GUNMETAL-BLACK ALLOY WHEELS + SILVER BRAKE DISCS ---
  const wheelCoords: Array<[number, number, number]> = [
    [-0.755, WHEEL_RADIUS, FRONT_AXLE_Z],
    [0.755, WHEEL_RADIUS, FRONT_AXLE_Z],
    [-0.768, WHEEL_RADIUS, REAR_AXLE_Z],
    [0.768, WHEEL_RADIUS, REAR_AXLE_Z],
  ];
  const tireGeo = createCurvedTireGeometry();
  const rimLipGeo = new THREE.TorusGeometry(0.212, 0.015, 10, 32);
  const innerBarrelGeo = new THREE.CylinderGeometry(0.198, 0.198, 0.18, 28, 1, true);
  const rotorGeo = new THREE.CylinderGeometry(0.162, 0.162, 0.024, 24);
  const spokeGeo = new THREE.BoxGeometry(0.018, 0.185, 0.022);
  const hubGeo = new THREE.CylinderGeometry(0.044, 0.048, 0.045, 18);

  wheelCoords.forEach(([wx, wy, wz]) => {
    const sign = Math.sign(wx);
    const wGroup = new THREE.Group();
    wGroup.position.set(wx, wy, wz);

    // Sculpted rubber tire (exact radius WHEEL_RADIUS = 0.312 -> flush on ground!)
    const tire = new THREE.Mesh(tireGeo, tireMat);
    tire.castShadow = true;
    tire.receiveShadow = true;
    wGroup.add(tire);

    // Open-ended satin gunmetal outer barrel (NOT a solid black disc!)
    const barrel = new THREE.Mesh(innerBarrelGeo, rimMat);
    barrel.rotation.z = Math.PI / 2;
    barrel.position.x = -sign * 0.01;
    wGroup.add(barrel);

    // Machined outer alloy rim lip ring
    const lip = new THREE.Mesh(rimLipGeo, rimMat);
    lip.rotation.y = Math.PI / 2;
    lip.position.x = sign * 0.095;
    wGroup.add(lip);

    // Bright brushed-silver steel brake rotor disc visible through the open spokes!
    const rotor = new THREE.Mesh(rotorGeo, rotorMat);
    rotor.rotation.z = Math.PI / 2;
    rotor.position.x = sign * 0.028;
    wGroup.add(rotor);

    // Sport brake caliper (contrasting red / purple)
    const caliper = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.125, 0.072), caliperMat);
    caliper.position.set(sign * 0.036, 0.035, -0.098);
    wGroup.add(caliper);

    // 10 distinct split Y-spoke alloy arms radiating cleanly from center hub to outer lip
    for (let i = 0; i < 10; i++) {
      const ang = (i / 10) * Math.PI * 2;
      const spoke = new THREE.Mesh(spokeGeo, rimMat);
      const rMid = 0.118;
      spoke.position.set(
        sign * 0.088,
        Math.cos(ang) * rMid,
        Math.sin(ang) * rMid
      );
      spoke.rotation.x = ang;
      // Subtle concave dish angle
      spoke.rotation.z = sign * 0.11;
      wGroup.add(spoke);
    }

    // Raised center hub + bright silver lug ring + center cap
    const hub = new THREE.Mesh(hubGeo, rimMat);
    hub.rotation.z = Math.PI / 2;
    hub.position.x = sign * 0.082;
    wGroup.add(hub);

    const cap = new THREE.Mesh(new THREE.CircleGeometry(0.028, 16), chromeMat);
    cap.rotation.y = sign > 0 ? Math.PI / 2 : -Math.PI / 2;
    cap.position.x = sign * 0.106;
    wGroup.add(cap);

    for (let li = 0; li < 4; li++) {
      const la = (li / 4) * Math.PI * 2 + 0.35;
      const lug = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.015, 6), chromeMat);
      lug.rotation.z = Math.PI / 2;
      lug.position.set(sign * 0.102, Math.cos(la) * 0.038, Math.sin(la) * 0.038);
      wGroup.add(lug);
    }

    group.add(wGroup);
  });

  // --- 9. SUBTLE HORIZONTAL UNDERGLOW STRIPS (ONLY these sync to music!) ---
  const underglowStripMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(paint.underglowHex),
    emissive: new THREE.Color(paint.underglowHex),
    emissiveIntensity: 0,
    roughness: 0.25,
    metalness: 0.2,
  });

  [-0.72, 0.72].forEach((sx) => {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.016, 1.48), underglowStripMat);
    strip.position.set(sx, 0.142, 0.02);
    group.add(strip);
  });
  const frontUnder = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.014, 0.022), underglowStripMat);
  frontUnder.position.set(0, 0.142, 1.72);
  group.add(frontUnder);
  const rearUnder = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.014, 0.022), underglowStripMat);
  rearUnder.position.set(0, 0.142, -1.72);
  group.add(rearUnder);

  // Soft wide subtle radial floor glow spill (never vertical beams or harsh blobs!)
  const floorGlowMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(paint.underglowHex),
    map: floorGlowTex,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const addFloorGlow = (w: number, d: number, x: number, z: number, rotZ = 0) => {
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(w, d), floorGlowMat);
    plane.rotation.x = -Math.PI / 2;
    plane.rotation.z = rotZ;
    plane.position.set(x, 0.006, z);
    group.add(plane);
  };
  addFloorGlow(0.75, 2.15, -0.70, 0.02);
  addFloorGlow(0.75, 2.15, 0.70, 0.02);
  addFloorGlow(0.65, 1.62, 0, 1.70, Math.PI / 2);
  addFloorGlow(0.65, 1.62, 0, -1.70, Math.PI / 2);

  const edgeGlowLights: THREE.PointLight[] = [];
  [-0.58, 0.58].forEach((lx) => {
    const pl = new THREE.PointLight(paint.underglowHex, 0, 2.8, 2.0);
    pl.position.set(lx, 0.10, 0.02);
    group.add(pl);
    edgeGlowLights.push(pl);
  });

  // --- 10. FRONT & REAR UMESH 61566 LICENSE PLATES (Miata only — flat, flush, centered BELOW logo!) ---
  attachUmeshPlatesToVehicle(
    group,
    [0, 0.252, 1.988],
    [0, 0.39, -2.004],
    { width: 0.36, height: 0.138, frontTiltX: -0.05 }
  );

  // Main generous raycast hitbox for opening Miata Inspector
  const hitBox = new THREE.Mesh(
    new THREE.BoxGeometry(1.92, 1.24, 4.10),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitBox.position.set(0, 0.62, 0);
  hitBox.userData = { action: 'car-open', carId: 'miata', label: 'Mazda Miata MX-5 ND' };
  group.add(hitBox);

  // --- Interactive Animation State ---
  const MAX_DOOR_ANGLE = 1.06;
  let targetLeftDoor = 0;
  let currentLeftDoor = 0;
  let targetRightDoor = 0;
  let currentRightDoor = 0;

  let targetRoofProgress = 0;
  let currentRoofProgress = 0;
  const ROOF_ANIM_DURATION_SEC = 3.0;

  let headlightsOn = false;
  let underglowOn = true;
  let underglowBrightness = 0.72;
  let baseGlowHex = paint.underglowHex;
  const activeGlowColor = new THREE.Color(paint.underglowHex);
  const _cycleColor = new THREE.Color();
  let talkTimer = 0;
  let beatColorPhase = 0;

  const setPaintColor = (opt: MiataPaintOption) => {
    bodyPaintMat.color.set(opt.hex);
    stitchMat.color.setHex(opt.stitchHex);
    caliperMat.color.setHex(opt.caliperHex);
    baseGlowHex = opt.underglowHex;
    activeGlowColor.setHex(opt.underglowHex);
    underglowStripMat.color.copy(activeGlowColor);
    underglowStripMat.emissive.copy(activeGlowColor);
    floorGlowMat.color.copy(activeGlowColor);
    edgeGlowLights.forEach((l) => l.color.copy(activeGlowColor));
    dashAccentMat.emissive.copy(activeGlowColor);
  };

  const updateAnimation = (dt: number, beatEnergy = 0, reactiveMode = false) => {
    // Smooth outward front-hinged door swings
    const doorStep = Math.min(1, dt * 6.5);
    currentLeftDoor += (targetLeftDoor - currentLeftDoor) * doorStep;
    currentRightDoor += (targetRightDoor - currentRightDoor) * doorStep;
    leftDoor.pivot.rotation.y = currentLeftDoor;
    rightDoor.pivot.rotation.y = -currentRightDoor;

    // Smooth ~3.0-second real-time folding soft-top animation
    if (Math.abs(targetRoofProgress - currentRoofProgress) > 0.0005) {
      const dir = Math.sign(targetRoofProgress - currentRoofProgress);
      currentRoofProgress = THREE.MathUtils.clamp(
        currentRoofProgress + (dir * dt) / ROOF_ANIM_DURATION_SEC,
        0,
        1
      );
      applyRoofPose(currentRoofProgress);
    }

    // Subtle Talk-to-Car shimmer on UNDERGLOW ONLY (never flashes headlights!)
    let talkFlash = 0;
    if (talkTimer > 0) {
      talkTimer = Math.max(0, talkTimer - dt);
      talkFlash = Math.sin((talkTimer / 1.4) * Math.PI);
    }

    const doorOpenFrac = Math.max(currentLeftDoor, currentRightDoor) / MAX_DOOR_ANGLE;
    const out = computeUniversalLightOutput({
      headlightsOn,
      underglowOn,
      underglowBrightness,
      doorOpenFrac,
      beatEnergy,
      reactiveMode,
      talkFlash,
      baseGlowHex,
    });

    // ONLY Underglow gently breathes & drifts across purple/teal/blue when Music Lights ON + music playing
    const safeDt = Number.isFinite(dt) && dt > 0 ? Math.min(0.1, dt) : 0;
    const safeBeat = Number.isFinite(beatEnergy) ? Math.max(0, Math.min(1, beatEnergy)) : 0;
    if (reactiveMode && underglowOn && safeBeat > 0.03) {
      const len = UNIVERSAL_BEAT_PALETTE.length;
      beatColorPhase = (((beatColorPhase + safeDt * (0.28 + safeBeat * 0.55)) % len) + len) % len;
      const i0 = Math.floor(beatColorPhase) % len;
      const i1 = (i0 + 1) % len;
      const c0 = UNIVERSAL_BEAT_PALETTE[i0] ?? UNIVERSAL_BEAT_PALETTE[0];
      const c1 = UNIVERSAL_BEAT_PALETTE[i1] ?? UNIVERSAL_BEAT_PALETTE[0];
      _cycleColor.copy(c0).lerp(c1, beatColorPhase - Math.floor(beatColorPhase));
      underglowStripMat.color.copy(_cycleColor);
      underglowStripMat.emissive.copy(_cycleColor);
      floorGlowMat.color.copy(_cycleColor);
      edgeGlowLights.forEach((l) => l.color.copy(_cycleColor));
      dashAccentMat.emissive.copy(_cycleColor);
    } else {
      // Smooth steady soft color when paused or Music Lights OFF
      underglowStripMat.color.setHex(baseGlowHex);
      underglowStripMat.emissive.setHex(baseGlowHex);
      floorGlowMat.color.setHex(baseGlowHex);
      edgeGlowLights.forEach((l) => l.color.setHex(baseGlowHex));
      dashAccentMat.emissive.setHex(baseGlowHex);
    }

    // STEADY headlights, clear glass lens & LED DRL (dark when OFF, bright crisp white when ON — NEVER pulse or flash!)
    headlightMat.color.setHex(headlightsOn ? 0xffffff : 0x2a3342);
    headlightMat.emissiveIntensity = headlightsOn ? 4.5 : 0.0;
    drlMat.color.setHex(headlightsOn ? 0xffffff : 0xbac4d4);
    drlMat.emissiveIntensity = headlightsOn ? 3.8 : 0.0;
    headlightLensMat.color.setHex(headlightsOn ? 0xffffff : 0xe8f4ff);
    headlightLensMat.opacity = headlightsOn ? 0.19 : 0.28;
    fogLightMat.emissiveIntensity = 0;
    taillightMat.emissiveIntensity = out.taillightIntensity;
    interiorDomeLight.intensity = out.interiorIntensity;
    dashAccentMat.emissiveIntensity = 0.12;

    // Glass-origin beam cone + inner lens halo + spotlight + soft elliptical floor landing pool
    groundPoolMat.opacity = headlightsOn ? 0.34 : 0;
    beamRigs.forEach((rig) => rig.setIntensity(headlightsOn));

    // Underglow intensity ONLY follows beat
    underglowStripMat.emissiveIntensity = out.glowStripIntensity;
    floorGlowMat.opacity = out.floorGlowOpacity;
    edgeGlowLights.forEach((l) => {
      l.intensity = out.edgeLightIntensity;
    });
  };

  const dispose = () => {
    canvasRoofTex.dispose();
    grilleTex.dispose();
    mainGrilleTex.dispose();
    sideIntakeTex.dispose();
    gaugeTex.dispose();
    mx5BadgeTex.dispose();
    floorGlowTex.dispose();
    innerGlowTex.dispose();
    floorLandingTex.dispose();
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
    setLeftDoorOpen: (open: boolean) => {
      targetLeftDoor = open ? MAX_DOOR_ANGLE : 0;
    },
    setRightDoorOpen: (open: boolean) => {
      targetRightDoor = open ? MAX_DOOR_ANGLE : 0;
    },
    setDoorsOpen: (open: boolean) => {
      targetLeftDoor = open ? MAX_DOOR_ANGLE : 0;
      targetRightDoor = open ? MAX_DOOR_ANGLE : 0;
    },
    setRoofOpen: (open: boolean) => {
      targetRoofProgress = open ? 1 : 0;
    },
    setHeadlightsOn: (on: boolean) => {
      headlightsOn = on;
    },
    setUnderglowOn: (on: boolean) => {
      underglowOn = on;
    },
    setUnderglowBrightness: (level: number) => {
      underglowBrightness = THREE.MathUtils.clamp(level, 0.15, 1.35);
    },
    setHeadrestTvVisible: (visible: boolean) => {
      headrestTvGroup.visible = visible;
    },
    triggerTalkShow: () => {
      talkTimer = 1.4;
    },
    updateAnimation,
    dispose,
  };
}
