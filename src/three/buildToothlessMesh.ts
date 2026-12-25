import * as THREE from 'three';
import { attachToothlessPlatesToVehicle } from './buildLicensePlate';
import {
  computeUniversalLightOutput,
  createGlassLensBeamRig,
  createLensInnerGlowTexture,
  createSoftFloorLandingTexture,
  createUniversalFloorGlowTexture,
  UNIVERSAL_BEAT_PALETTE,
  type GlassLensBeamRig,
} from './buildUniversalCarLights';

export interface ToothlessPaintOption {
  id: 'gloss-black';
  label: string;
  hex: string;
  underglowHex: number;
}

export const TOOTHLESS_PAINT_OPTIONS: ToothlessPaintOption[] = [
  {
    id: 'gloss-black',
    label: 'Showroom Obsidian Black',
    hex: '#050609',
    underglowHex: 0x38bdf8,
  },
];

export interface ToothlessAssembly {
  group: THREE.Group;
  hitBox: THREE.Mesh;
  leftDoorHit: THREE.Mesh;
  rightDoorHit: THREE.Mesh;
  bonnetHit: THREE.Mesh;
  bootHit: THREE.Mesh;
  headlightsHit: THREE.Group;
  leftDoorPivot: THREE.Group;
  rightDoorPivot: THREE.Group;
  bonnetPivot: THREE.Group;
  bootPivot: THREE.Group;
  setLeftDoorOpen: (open: boolean) => void;
  setRightDoorOpen: (open: boolean) => void;
  setDoorsOpen: (open: boolean) => void;
  setBonnetOpen: (open: boolean) => void;
  setBootOpen: (open: boolean) => void;
  setHeadlightsOn: (on: boolean) => void;
  setUnderglowOn: (on: boolean) => void;
  setUnderglowBrightness: (level: number) => void;
  triggerTalkShow: () => void;
  updateAnimation: (dt: number, beatEnergy?: number, reactiveMode?: boolean) => void;
  dispose: () => void;
}

/* ==========================================================================
   1ST-GEN MAZDA 6 SEDAN (GG 2003–2007) — C2 CONTINUOUS WATERTIGHT ENGINE
   Real proportions: 4.68m x 1.78m x 1.44m · Wheelbase 2.675m
   Uses true C2 Natural Cubic Splines + arch-decoupled vertical sections so
   clearcoat Obsidian Black paint reflects with zero dents, waves, or ripples.
   ========================================================================== */

const FRONT_AXLE_Z = 1.345;
const REAR_AXLE_Z = -1.330;
const WHEEL_RADIUS = 0.318;
const ARCH_RADIUS = 0.368;

// Exact C2 Natural Cubic Spline builder for ripple-free automotive surfaces
function buildNaturalCubicSpline(
  points: ReadonlyArray<readonly [number, number]>
): (x: number) => number {
  const n = points.length - 1;
  const xs = points.map((p) => p[0]);
  const a = points.map((p) => p[1]);
  const h = new Array<number>(n);
  for (let i = 0; i < n; i++) h[i] = xs[i + 1] - xs[i];

  const alpha = new Array<number>(n + 1).fill(0);
  for (let i = 1; i < n; i++) {
    alpha[i] = (3 / h[i]) * (a[i + 1] - a[i]) - (3 / h[i - 1]) * (a[i] - a[i - 1]);
  }

  const l = new Array<number>(n + 1).fill(1);
  const mu = new Array<number>(n + 1).fill(0);
  const z = new Array<number>(n + 1).fill(0);

  for (let i = 1; i < n; i++) {
    l[i] = 2 * (xs[i + 1] - xs[i - 1]) - h[i - 1] * mu[i - 1];
    mu[i] = h[i] / l[i];
    z[i] = (alpha[i] - h[i - 1] * z[i - 1]) / l[i];
  }

  const c = new Array<number>(n + 1).fill(0);
  const b = new Array<number>(n).fill(0);
  const d = new Array<number>(n).fill(0);

  for (let j = n - 1; j >= 0; j--) {
    c[j] = z[j] - mu[j] * c[j + 1];
    b[j] = (a[j + 1] - a[j]) / h[j] - (h[j] * (c[j + 1] + 2 * c[j])) / 3;
    d[j] = (c[j + 1] - c[j]) / (3 * h[j]);
  }

  return (x: number): number => {
    if (x <= xs[0]) return a[0];
    if (x >= xs[n]) return a[n];
    let lo = 0;
    let hi = n - 1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (x >= xs[mid] && x <= xs[mid + 1]) {
        const dx = x - xs[mid];
        return a[mid] + b[mid] * dx + c[mid] * dx * dx + d[mid] * dx * dx * dx;
      }
      if (x < xs[mid]) hi = mid - 1;
      else lo = mid + 1;
    }
    return a[n];
  };
}

function buildLoftedGrid(
  cols: number,
  rows: number,
  evalPoint: (iu: number, iv: number) => [number, number, number]
): THREE.BufferGeometry {
  const positions: number[] = [];
  const indices: number[] = [];
  for (let r = 0; r <= rows; r++) {
    const iv = r / rows;
    for (let c = 0; c <= cols; c++) {
      const iu = c / cols;
      const [x, y, z] = evalPoint(iu, iv);
      positions.push(x, y, z);
    }
  }
  const stride = cols + 1;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const a = r * stride + c;
      const b = a + 1;
      const d = (r + 1) * stride + c;
      const e = d + 1;
      indices.push(a, b, d);
      indices.push(b, e, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// Smooth C2 half-width spline (wide athletic Mazda 6 stance, rounded front fenders, taut tail)
const evalHalfWidth = buildNaturalCubicSpline([
  [-2.34, 0.48],
  [-2.22, 0.72],
  [-1.96, 0.836],
  [-1.33, 0.888],
  [-0.55, 0.875],
  [0.25, 0.874],
  [1.345, 0.905],
  [1.92, 0.855],
  [2.18, 0.720],
  [2.34, 0.40],
]);

// Smooth C2 beltline height (low athletic nose slope like real GG Mazda 6!)
const evalBeltlineY = buildNaturalCubicSpline([
  [-2.28, 0.942],
  [-1.96, 0.952],
  [-1.46, 0.960],
  [-0.75, 0.935],
  [0.10, 0.905],
  [0.84, 0.878],
  [1.345, 0.838],
  [1.92, 0.772],
  [2.24, 0.668],
]);

// Smooth C2 domed bonnet centerline height (sleek curved slope down into grille — zero dents!)
const evalHoodCenterY = buildNaturalCubicSpline([
  [0.84, 0.916],
  [1.28, 0.888],
  [1.70, 0.832],
  [2.04, 0.752],
  [2.24, 0.662],
]);

// Smooth C2 base rocker height before wheel arch cutout
const evalBaseSillY = buildNaturalCubicSpline([
  [-2.34, 0.252],
  [-1.85, 0.215],
  [-1.05, 0.175],
  [0.0, 0.174],
  [1.05, 0.175],
  [1.85, 0.200],
  [2.34, 0.218],
]);

// Smooth C2 sedan roof profile
const evalRoofY = buildNaturalCubicSpline([
  [-1.46, 0.960],
  [-1.18, 1.185],
  [-0.86, 1.356],
  [-0.45, 1.422],
  [0.0, 1.425],
  [0.34, 1.375],
  [0.60, 1.160],
  [0.85, 0.912],
]);

const evalRoofHalfWidth = buildNaturalCubicSpline([
  [-1.46, 0.715],
  [-0.92, 0.632],
  [-0.30, 0.642],
  [0.32, 0.636],
  [0.85, 0.742],
]);

// Actual bottom edge cutout around circular wheel arches (used ONLY for lower clip!)
function evalBottomCutoutY(z: number): number {
  const baseSill = evalBaseSillY(z);
  const df = Math.abs(z - FRONT_AXLE_Z);
  if (df < ARCH_RADIUS) {
    const h = WHEEL_RADIUS + Math.sqrt(Math.max(0, ARCH_RADIUS * ARCH_RADIUS - df * df));
    return Math.max(baseSill, h);
  }
  const dr = Math.abs(z - REAR_AXLE_Z);
  if (dr < ARCH_RADIUS) {
    const h = WHEEL_RADIUS + Math.sqrt(Math.max(0, ARCH_RADIUS * ARCH_RADIUS - dr * dr));
    return Math.max(baseSill, h);
  }
  return baseSill;
}

// Sculpted side profile: inward lower-door tuck into skirts, convex door belly, continuous shoulder bulge line, smooth tumblehome
function evalSideXFrac(h: number): number {
  const s = THREE.MathUtils.clamp(h, 0, 1);
  let baseFrac: number;
  if (s < 0.20) {
    const t = s / 0.20;
    baseFrac = THREE.MathUtils.lerp(0.840, 0.962, t * t * (3 - 2 * t));
  } else if (s < 0.62) {
    const t = (s - 0.20) / 0.42;
    baseFrac = THREE.MathUtils.lerp(0.962, 1.002, Math.sin(t * Math.PI * 0.5));
  } else {
    const t = (s - 0.62) / 0.38;
    baseFrac = THREE.MathUtils.lerp(1.002, 0.922, t * t * (2.1 - 1.1 * t));
  }
  // Smooth continuous shoulder line bulge running front fender -> door handles -> rear quarter
  const shoulderBulge = Math.exp(-Math.pow((s - 0.77) / 0.13, 2)) * 0.024;
  return baseFrac + shoulderBulge;
}

// Pronounced smooth radial wheel arch flares hugging front & rear wheels cleanly
function evalRadialArchFlare(z: number, y: number): number {
  let flare = 0;
  const rf = Math.hypot(z - FRONT_AXLE_Z, y - WHEEL_RADIUS);
  if (rf < ARCH_RADIUS + 0.110) {
    const f = Math.max(0, 1 - Math.abs(rf - ARCH_RADIUS) / 0.110);
    flare = Math.max(flare, Math.sin(f * Math.PI * 0.5) * 0.030);
  }
  const rr = Math.hypot(z - REAR_AXLE_Z, y - WHEEL_RADIUS);
  if (rr < ARCH_RADIUS + 0.115) {
    const f = Math.max(0, 1 - Math.abs(rr - ARCH_RADIUS) / 0.115);
    flare = Math.max(flare, Math.sin(f * Math.PI * 0.5) * 0.032);
  }
  return flare;
}

// ARCH-DECOUPLED side skin evaluator: zero ripples/dents over front or rear wheels!
function evalSidePointAtY(side: -1 | 1, z: number, y: number): [number, number, number] {
  const yBase = evalBaseSillY(z);
  const yTop = evalBeltlineY(z);
  const h = THREE.MathUtils.clamp((y - yBase) / Math.max(0.05, yTop - yBase), 0, 1);
  const wMax = evalHalfWidth(z);
  const xFrac = evalSideXFrac(h);
  const flare = evalRadialArchFlare(z, y);
  const x = side * (wMax * xFrac + flare);
  return [x, y, z];
}

// Compute exact outward surface normal via finite difference on evalSidePointAtY (for flush gas cap & handles!)
function evalSideNormalAtY(side: -1 | 1, z: number, y: number): THREE.Vector3 {
  const eps = 0.012;
  const pZ1 = evalSidePointAtY(side, z + eps, y);
  const pZ0 = evalSidePointAtY(side, z - eps, y);
  const pY1 = evalSidePointAtY(side, z, y + eps);
  const pY0 = evalSidePointAtY(side, z, y - eps);
  const vz = new THREE.Vector3(pZ1[0] - pZ0[0], pZ1[1] - pZ0[1], pZ1[2] - pZ0[2]);
  const vy = new THREE.Vector3(pY1[0] - pY0[0], pY1[1] - pY0[1], pY1[2] - pY0[2]);
  const n = side === 1 ? new THREE.Vector3().crossVectors(vy, vz) : new THREE.Vector3().crossVectors(vz, vy);
  n.normalize();
  return n;
}

// Curved side panel builder with dense arch-decoupled horizontal bands (mirror-smooth reflections!)
function buildCurvedSidePanel(
  side: -1 | 1,
  zStart: number,
  zEnd: number,
  zSteps = 26,
  ySteps = 14
): THREE.BufferGeometry {
  return buildLoftedGrid(zSteps, ySteps, (iu, iv) => {
    const z = THREE.MathUtils.lerp(zStart, zEnd, iu);
    const yCut = evalBottomCutoutY(z);
    const yTop = evalBeltlineY(z);
    const y = THREE.MathUtils.lerp(yCut, yTop, iv);
    return evalSidePointAtY(side, z, y);
  });
}

// Shared seam Z & corner U coordinates
const Z_FRONT_SEAM = 1.92;
const FRONT_BONNET_CORNER_U = 0.43;

function evalFrontBumperPoint(u: number, v: number): [number, number, number] {
  const au = Math.abs(u);
  const sign: -1 | 1 = u >= 0 ? 1 : -1;

  // Smooth rounded elliptical wrap-around front bumper (NEVER flat rectangle!)
  const theta = au * (Math.PI * 0.5);
  const xBase = sign * Math.sin(theta) * 0.845;
  const zApex = 2.342;
  const zCorner = Z_FRONT_SEAM;
  const zCurve = zCorner + (zApex - zCorner) * Math.pow(Math.max(0, Math.cos(theta)), 1.06);

  // Soft sculptural bumper belly & smooth sloped upper brow flowing into domed bonnet
  const edgeFade = Math.sin(Math.max(0, 1 - au) * Math.PI * 0.5);
  const noseBelly = Math.sin(v * Math.PI) * 0.044 * edgeFade;
  const topRakedBack = -Math.pow(v, 1.75) * 0.095 * edgeFade;
  const z = zCurve + noseBelly + topRakedBack;

  // Exact 0mm weld to front fender edge at Z_FRONT_SEAM!
  const ySeamMin = evalBottomCutoutY(Z_FRONT_SEAM);
  const ySeamMax = evalBeltlineY(Z_FRONT_SEAM);
  const ySeam = THREE.MathUtils.lerp(ySeamMin, ySeamMax, v);
  const [seamX] = evalSidePointAtY(sign, Z_FRONT_SEAM, ySeam);

  // Low rounded nose smile (v=1 -> 0.654 center curving smoothly up to fenders!)
  const yCenter = THREE.MathUtils.lerp(0.205, 0.654, v);
  const cornerBlend = Math.pow(au, 1.45);
  const y = THREE.MathUtils.lerp(yCenter, ySeam, cornerBlend);

  const curveWidthX = sign * evalHalfWidth(Math.min(2.335, z)) * evalSideXFrac(v);
  const midX = THREE.MathUtils.lerp(xBase, curveWidthX, Math.pow(au, 0.55));
  const x = THREE.MathUtils.lerp(midX, seamX, Math.pow(au, 3.0));
  return [x, y, z];
}

// Compute outward-facing unit normal on front fascia (for flush headlights & fog pods!)
function evalFrontBumperNormal(u: number, v: number): THREE.Vector3 {
  const epsU = 0.012;
  const epsV = 0.015;
  const pU1 = evalFrontBumperPoint(Math.min(0.99, Math.max(-0.99, u + epsU)), v);
  const pU0 = evalFrontBumperPoint(Math.min(0.99, Math.max(-0.99, u - epsU)), v);
  const pV1 = evalFrontBumperPoint(u, Math.min(0.99, v + epsV));
  const pV0 = evalFrontBumperPoint(u, Math.max(0.01, v - epsV));
  const du = new THREE.Vector3(pU1[0] - pU0[0], pU1[1] - pU0[1], pU1[2] - pU0[2]);
  const dv = new THREE.Vector3(pV1[0] - pV0[0], pV1[1] - pV0[1], pV1[2] - pV0[2]);
  return new THREE.Vector3().crossVectors(du, dv).normalize();
}

// Smooth outer edge of hinged bonnet from cowl (z = 0.84) to exact bumper corner (u = FRONT_BONNET_CORNER_U)
function evalBonnetEdgePoint(side: -1 | 1, t: number): [number, number, number] {
  const [noseX, noseY, noseZ] = evalFrontBumperPoint(side * FRONT_BONNET_CORNER_U, 1.0);
  const z = THREE.MathUtils.lerp(0.84, noseZ, t);
  const cowlX = evalHalfWidth(0.84) * 0.85;
  const blend = t * t * (3 - 2 * t);
  const x = side * THREE.MathUtils.lerp(cowlX, Math.abs(noseX), blend);
  const beltY = evalBeltlineY(Math.min(2.24, z));
  const y = t > 0.99 ? noseY : THREE.MathUtils.lerp(beltY, noseY, Math.pow(t, 2.8));
  return [x, y, z];
}

// Strictly smooth C2 domed bonnet with elevated center power-ridge arch (sides lower, middle higher, dent-free)
function evalHoodPoint(u: number, t: number): [number, number, number] {
  const au = Math.abs(u);
  const sign: -1 | 1 = u >= 0 ? 1 : -1;
  const [edgeX, edgeY, edgeZ] = evalBonnetEdgePoint(sign, t);
  const [, frontY, frontZ] = evalFrontBumperPoint(u * FRONT_BONNET_CORNER_U, 1.0);
  const z = THREE.MathUtils.lerp(THREE.MathUtils.lerp(0.84, frontZ, t), edgeZ, au * au * 0.18 * (1 - t));
  const x = u * Math.abs(edgeX);
  const splineCenterY = evalHoodCenterY(Math.min(2.24, z));
  const centerY = THREE.MathUtils.lerp(splineCenterY, frontY + 0.004, Math.pow(t, 3.0));
  const archFrac = Math.pow(Math.max(0, 1 - au * au), 1.04);
  const baseDome = 0.030 * Math.sin(Math.min(1, t) * Math.PI * 0.82 + 0.15) * (1 - Math.pow(t, 3.2));
  // Smooth C-infinity center ridge power bulge running windscreen to grille (high middle, lower sides)
  const centerRaise =
    0.048 *
    Math.exp(-Math.pow(au / 0.44, 2)) *
    (0.38 + 0.62 * Math.sin(Math.min(1, t) * Math.PI * 0.84 + 0.12)) *
    (1 - Math.pow(t, 3.3));
  const y = THREE.MathUtils.lerp(edgeY, centerY + baseDome, archFrac) + centerRaise;
  return [x, y, z];
}

function buildFrontBumperWrap(): THREE.BufferGeometry {
  return buildLoftedGrid(48, 20, (iu, iv) => evalFrontBumperPoint(iu * 2 - 1, iv));
}

// Sharp, Pointy, Angular White Lower Front Lip / Aero Splitter + Flared Pointy Side Corner Winglets
function buildWhiteFrontLipGeometry(): THREE.BufferGeometry {
  // Crisp micro-beveled stops yield razor-sharp angular faceted edges with zero degenerate triangles
  const profileStops: ReadonlyArray<readonly [number, number, number]> = [
    [0.0, -0.014, 0.228],
    [0.16, 0.050, 0.215], // Top outer shelf micro-bevel
    [0.19, 0.053, 0.212],
    [0.44, 0.089, 0.186], // Sharp forward splitter nose apex
    [0.48, 0.089, 0.179],
    [0.72, 0.085, 0.146], // Crisp lower corner bevel
    [0.76, 0.081, 0.144],
    [0.92, 0.036, 0.138],
    [1.0, -0.012, 0.142],
  ];
  const cols = 64;
  const rows = profileStops.length - 1;
  const positions: number[] = [];
  const indices: number[] = [];

  for (let r = 0; r <= rows; r++) {
    const [, projBase, yBase] = profileStops[r];
    const isBladeEdge = r >= 1 && r <= 7;
    for (let c = 0; c <= cols; c++) {
      const iu = c / cols;
      const u = iu * 2 - 1;
      const au = Math.abs(u);
      const sign: -1 | 1 = u >= 0 ? 1 : -1;
      const [bx, by, bz] = evalFrontBumperPoint(u, 0.03);

      // Linear V-point forward nose apex at center
      const centerChin = Math.max(0, 1 - au / 0.34) * 0.044;
      // Sharp pointy side winglet flare sticking crisply out around corner (au ~ 0.80) before tucking into wheel arch
      const cornerFlare =
        au <= 0.81
          ? Math.max(0, (au - 0.54) / 0.27) * 0.056
          : Math.max(0, (1.0 - au) / 0.19) * 0.056;

      const proj =
        projBase * (0.48 + 0.52 * (1 - Math.pow(au, 2.2))) +
        (centerChin + cornerFlare) * (isBladeEdge ? 1 : 0.25);

      const rad = Math.hypot(bx, bz - 1.72) || 1;
      const nx = bx / rad;
      const nz = (bz - 1.72) / rad;

      // Side flare winglet tip kicks slightly outward laterally & forms a crisp pointed fin at outer corner
      const sideTipKick = sign * cornerFlare * (isBladeEdge ? 0.92 : 0.2);
      const wingUpKick = cornerFlare * (r >= 1 && r <= 3 ? 0.38 : 0.08);
      const yDip = -centerChin * 0.20 + wingUpKick;
      const yAttach = r === 0 ? by + 0.014 : yBase + yDip;

      positions.push(bx + nx * proj * 0.78 + sideTipKick, yAttach, bz + nz * proj);
    }
  }

  const stride = cols + 1;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const a = r * stride + c;
      const b = a + 1;
      const d = (r + 1) * stride + c;
      const e = d + 1;
      indices.push(a, b, d);
      indices.push(b, e, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// Swept-back Almond / Teardrop Mazda 6 Headlight coordinates (wide grille corner up along fender!)
function toothlessHeadlightSpan(au: number): { vMin: number; vMax: number; vCenter: number } | null {
  if (au < 0.435 || au > 0.955) return null;
  const t = (au - 0.435) / (0.955 - 0.435);
  // Long curved almond teardrop tapering gently into swept upper outer fender tip
  const halfH = 0.036 + 0.132 * Math.sin(Math.pow(t, 0.60) * Math.PI);
  const vCenter = THREE.MathUtils.lerp(0.77, 0.90, Math.pow(t, 0.85));
  return { vMin: Math.max(0.57, vCenter - halfH), vMax: Math.min(0.985, vCenter + halfH), vCenter };
}

function buildToothlessHeadlightPatch(
  side: -1 | 1,
  outset: number,
  tInset = 0,
  domeBoost = 0
): THREE.BufferGeometry {
  return buildLoftedGrid(22, 12, (iu, iv) => {
    const au = THREE.MathUtils.lerp(0.440 + tInset * 0.15, 0.945 - tInset * 0.15, iu);
    const sp = toothlessHeadlightSpan(au) ?? { vMin: 0.74, vMax: 0.92, vCenter: 0.83 };
    const v = THREE.MathUtils.lerp(sp.vMin, sp.vMax, iv);
    const [bx, by, bz] = evalFrontBumperPoint(side * au, v);
    const n = evalFrontBumperNormal(side * au, v);
    const dome = domeBoost * Math.sin(iv * Math.PI) * Math.sin(iu * Math.PI);
    const out = outset + dome;
    return [bx + n.x * out, by + n.y * out, bz + n.z * out];
  });
}

// FLAT, TIGHT, DEFINED MAZDA 6 REAR BUMPER (Photo 2 — zero balloon/swollen curve!)
const Z_REAR_SEAM = -1.96;
const REAR_BOOT_CORNER_U = 0.425;

function evalRearBumperPoint(u: number, v: number): [number, number, number] {
  const au = Math.abs(u);
  const sign: -1 | 1 = u >= 0 ? 1 : -1;

  // Flat broad rear face across center (au <= 0.72), wrapping tightly around quarter corner (au > 0.72)
  const cornerTurn = THREE.MathUtils.smoothstep(au, 0.70, 1.0);
  const flatZCenter = -2.305 + Math.pow(au, 2.2) * 0.042;
  const z = THREE.MathUtils.lerp(flatZCenter, Z_REAR_SEAM, cornerTurn * cornerTurn);

  // Subtle horizontal Mazda 6 bumper step shelf across v in [0.46..0.56], flat lower apron below
  const centerFade = 1 - Math.pow(au, 2.4);
  const shelfRidge = Math.exp(-Math.pow((v - 0.50) / 0.14, 2)) * -0.022 * centerFade;
  const lowerTuck = (1 - Math.min(1, v / 0.45)) * 0.018 * centerFade;
  const zSculpt = z + shelfRidge + lowerTuck;

  // Exact weld to Rear Quarter side skin at Z_REAR_SEAM!
  const ySeamMin = evalBottomCutoutY(Z_REAR_SEAM);
  const ySeamMax = evalBeltlineY(Z_REAR_SEAM);
  const ySeam = THREE.MathUtils.lerp(ySeamMin, ySeamMax, v);
  const [seamX] = evalSidePointAtY(sign, Z_REAR_SEAM, ySeam);

  // Across boot cutout (au <= 0.405), lower bumper sill at y = 0.602;
  // Outboard behind wide tail lights & quarter corners (au >= 0.425), full height y = 0.948!
  const outerShoulderMask = THREE.MathUtils.smoothstep(au, 0.400, 0.428);
  const yTopCenter = THREE.MathUtils.lerp(0.602, 0.948, outerShoulderMask);
  const yCenter = THREE.MathUtils.lerp(0.240, yTopCenter, v);
  const cornerBlend = Math.pow(au, 1.65);
  const y = THREE.MathUtils.lerp(yCenter, ySeam, cornerBlend);

  const flatX = sign * THREE.MathUtils.lerp(0, 0.815, Math.pow(au, 0.88));
  const curveWidthX = sign * evalHalfWidth(Math.max(-2.335, zSculpt)) * evalSideXFrac(v);
  const midX = THREE.MathUtils.lerp(flatX, curveWidthX, Math.pow(au, 0.72));
  const x = THREE.MathUtils.lerp(midX, seamX, Math.pow(au, 3.2));
  return [x, y, zSculpt];
}

function buildRearBumperWrap(): THREE.BufferGeometry {
  return buildLoftedGrid(48, 18, (iu, iv) => evalRearBumperPoint(iu * 2 - 1, iv));
}

// Compute outward-facing unit normal on rear fascia (ensures tail lights NEVER face inward/cull!)
function evalRearBumperNormal(u: number, v: number): THREE.Vector3 {
  const epsU = 0.012;
  const epsV = 0.015;
  const pU1 = evalRearBumperPoint(Math.min(0.99, Math.max(-0.99, u + epsU)), v);
  const pU0 = evalRearBumperPoint(Math.min(0.99, Math.max(-0.99, u - epsU)), v);
  const pV1 = evalRearBumperPoint(u, Math.min(0.99, v + epsV));
  const pV0 = evalRearBumperPoint(u, Math.max(0.01, v - epsV));
  const du = new THREE.Vector3(pU1[0] - pU0[0], pU1[1] - pU0[1], pU1[2] - pU0[2]);
  const dv = new THREE.Vector3(pV1[0] - pV0[0], pV1[1] - pV0[1], pV1[2] - pV0[2]);
  return new THREE.Vector3().crossVectors(dv, du).normalize();
}

// LARGE WIDE WRAP-AROUND TEARDROP ALTEZZA TAIL LIGHTS (Photo 2: taller inner -> sleek outer teardrop)
function toothlessTailSpan(au: number): { vMin: number; vMax: number; vCenter: number } {
  const t = THREE.MathUtils.clamp((au - 0.435) / (0.91 - 0.435), 0, 1);
  // Tall inner/mid span beside trunk recess, tapering gracefully into outer quarter teardrop tip!
  const halfH = THREE.MathUtils.lerp(0.158, 0.078, Math.pow(t, 1.32)) + 0.028 * Math.sin(t * Math.PI);
  const vCenter = THREE.MathUtils.lerp(0.805, 0.855, t);
  return { vMin: Math.max(0.585, vCenter - halfH), vMax: Math.min(0.975, vCenter + halfH), vCenter };
}

function buildToothlessTaillightPatch(side: -1 | 1, outset: number, domeBoost = 0): THREE.BufferGeometry {
  return buildLoftedGrid(20, 12, (iu, iv) => {
    const au = THREE.MathUtils.lerp(0.440, 0.905, iu);
    const sp = toothlessTailSpan(au);
    const v = THREE.MathUtils.lerp(sp.vMin, sp.vMax, iv);
    const [bx, by, bz] = evalRearBumperPoint(side * au, v);
    const n = evalRearBumperNormal(side * au, v);
    const dome = domeBoost * Math.sin(iv * Math.PI) * Math.sin(iu * Math.PI);
    const out = outset + dome;
    return [bx + n.x * out, by + n.y * out, bz + n.z * out];
  });
}

// Shared Boot Deck Surface Equation (welds seamlessly to rear crown corners + raised spoiler!)
function evalBootDeckWorldPoint(u: number, t: number): [number, number, number] {
  const au = Math.abs(u);
  const sign: -1 | 1 = u >= 0 ? 1 : -1;
  const [cornerX, cornerY, cornerZ] = evalRearBumperPoint(sign * REAR_BOOT_CORNER_U, 1.0);
  const frontZ = -1.46;
  const rearEdgeZ = THREE.MathUtils.lerp(-2.275, cornerZ, Math.pow(au, 1.35));
  const z = THREE.MathUtils.lerp(frontZ, rearEdgeZ, t);
  const halfSpan = THREE.MathUtils.lerp(0.715, Math.abs(cornerX) - 0.004, Math.pow(t, 1.04));
  const x = u * halfSpan;
  const yBase = THREE.MathUtils.lerp(0.960, cornerY - 0.002, t);
  const crown = (1 - u * u) * 0.012;
  return [x, yBase + crown, z];
}

function evalBootDropWorldPoint(u: number, tDrop: number): [number, number, number] {
  const [edgeX, edgeY, edgeZ] = evalBootDeckWorldPoint(u, 1.0);
  const [bumperX, , bumperZ] = evalRearBumperPoint(u * 0.405, 1.0);
  return [
    THREE.MathUtils.lerp(edgeX, bumperX, tDrop),
    THREE.MathUtils.lerp(edgeY, 0.604, tDrop),
    THREE.MathUtils.lerp(edgeZ, bumperZ - 0.002, tDrop),
  ];
}

function createCurvedTireGeometry(radius: number, width: number): THREE.BufferGeometry {
  const hw = width * 0.5;
  const rInner = radius * 0.63;
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(rInner, -hw * 0.92),
    new THREE.Vector2(radius * 0.76, -hw * 1.02),
    new THREE.Vector2(radius * 0.93, -hw * 0.98),
    new THREE.Vector2(radius, -hw * 0.80),
    new THREE.Vector2(radius, hw * 0.80),
    new THREE.Vector2(radius * 0.93, hw * 0.98),
    new THREE.Vector2(radius * 0.76, hw * 1.02),
    new THREE.Vector2(rInner, hw * 0.92),
    new THREE.Vector2(rInner, -hw * 0.92),
  ];
  const geo = new THREE.LatheGeometry(pts, 36);
  geo.rotateZ(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

// Contoured Light Beige / Cream Fabric Seat (1st-Gen Mazda 6 GG sporty side bolsters + rib seams)
function buildSculptedCreamSeat(
  creamMat: THREE.Material,
  bolsterMat: THREE.Material,
  seamMat: THREE.Material,
  chromeMat: THREE.Material
): THREE.Group {
  const seat = new THREE.Group();

  // Solid dark steel floor track rails + mounting feet anchoring seat firmly onto cabin carpet
  [-0.145, 0.145].forEach((rx) => {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.068, 0.39), seamMat);
    rail.position.set(rx, -0.008, -0.015);
    seat.add(rail);
  });
  const seatPan = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.032, 0.38), seamMat);
  seatPan.position.set(0, 0.018, -0.015);
  seat.add(seatPan);

  const cushionProfile = new THREE.Shape();
  cushionProfile.moveTo(-0.23, 0.0);
  cushionProfile.quadraticCurveTo(0.0, -0.012, 0.23, 0.014);
  cushionProfile.quadraticCurveTo(0.25, 0.062, 0.22, 0.098);
  cushionProfile.quadraticCurveTo(0.05, 0.092, -0.21, 0.078);
  cushionProfile.closePath();

  const cushionGeo = new THREE.ExtrudeGeometry(cushionProfile, {
    depth: 0.40,
    bevelEnabled: true,
    bevelThickness: 0.026,
    bevelSize: 0.022,
    bevelSegments: 4,
    curveSegments: 14,
  });
  cushionGeo.rotateY(Math.PI / 2);
  cushionGeo.translate(-0.20, 0.022, 0);
  cushionGeo.computeVertexNormals();
  seat.add(new THREE.Mesh(cushionGeo, creamMat));

  // Center ribbed insert pads for visible fabric panel definition
  [-0.08, 0.03, 0.13].forEach((cz) => {
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.011, 0.064), bolsterMat);
    rib.position.set(0, 0.122, cz);
    seat.add(rib);
  });

  [-0.185, 0.185].forEach((bx) => {
    const bolster = new THREE.Mesh(new THREE.CapsuleGeometry(0.042, 0.33, 6, 12), bolsterMat);
    bolster.rotation.x = Math.PI / 2 - 0.06;
    bolster.position.set(bx, 0.10, 0.015);
    seat.add(bolster);
  });

  // Compact realistic 1st-gen Mazda 6 backrest (stays comfortably below beltline/roof!)
  const backGroup = new THREE.Group();
  backGroup.position.set(0, 0.095, -0.185);
  backGroup.rotation.x = -0.18;

  const backProfile = new THREE.Shape();
  backProfile.moveTo(-0.048, 0.0);
  backProfile.lineTo(0.048, 0.0);
  backProfile.quadraticCurveTo(0.062, 0.21, 0.042, 0.425);
  backProfile.quadraticCurveTo(0.0, 0.448, -0.042, 0.425);
  backProfile.quadraticCurveTo(-0.058, 0.21, -0.048, 0.0);

  const backGeo = new THREE.ExtrudeGeometry(backProfile, {
    depth: 0.36,
    bevelEnabled: true,
    bevelThickness: 0.026,
    bevelSize: 0.022,
    bevelSegments: 4,
    curveSegments: 14,
  });
  backGeo.rotateY(Math.PI / 2);
  backGeo.translate(-0.18, 0, 0);
  backGeo.computeVertexNormals();
  backGroup.add(new THREE.Mesh(backGeo, creamMat));

  // Stepped lumbar/shoulder fabric panels
  [0.12, 0.23, 0.34].forEach((ry) => {
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.078, 0.012), bolsterMat);
    rib.position.set(0, ry, 0.054);
    backGroup.add(rib);
  });

  [-0.175, 0.175].forEach((bx) => {
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.040, 0.33, 6, 12), bolsterMat);
    torso.position.set(bx, 0.22, 0.022);
    backGroup.add(torso);
  });

  // Short snug headrest posts + compact proportioned headrest seated tightly on backrest
  [-0.045, 0.045].forEach((sx) => {
    const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.0075, 0.0075, 0.055, 10), chromeMat);
    stalk.position.set(sx, 0.455, 0);
    backGroup.add(stalk);
  });
  const headrest = new THREE.Mesh(new THREE.CapsuleGeometry(0.046, 0.092, 8, 14), bolsterMat);
  headrest.rotation.z = Math.PI / 2;
  headrest.scale.set(1.0, 1.0, 0.68);
  headrest.position.set(0, 0.512, 0.012);
  backGroup.add(headrest);

  seat.add(backGroup);
  return seat;
}

// Full 1st-Gen Mazda 6 60/40 Split Contoured Rear Bench + 2 Rear Headrests
function buildMazda6RearBenchSeat(
  creamMat: THREE.Material,
  bolsterMat: THREE.Material,
  seamMat: THREE.Material,
  chromeMat: THREE.Material
): THREE.Group {
  const bench = new THREE.Group();

  // Solid dark steel floor riser plinth anchoring rear bench directly to cabin carpet (no floating!)
  const benchPlinth = new THREE.Mesh(new THREE.BoxGeometry(1.20, 0.095, 0.46), seamMat);
  benchPlinth.position.set(0, -0.016, -0.02);
  bench.add(benchPlinth);

  // Continuous sculpted rear bench base across cabin (1.24m wide — zero center gap!)
  const baseProfile = new THREE.Shape();
  baseProfile.moveTo(-0.23, 0.0);
  baseProfile.quadraticCurveTo(0.0, -0.008, 0.23, 0.014);
  baseProfile.quadraticCurveTo(0.25, 0.062, 0.22, 0.098);
  baseProfile.quadraticCurveTo(0.04, 0.090, -0.22, 0.078);
  baseProfile.closePath();

  const baseGeo = new THREE.ExtrudeGeometry(baseProfile, {
    depth: 1.18,
    bevelEnabled: true,
    bevelThickness: 0.026,
    bevelSize: 0.022,
    bevelSegments: 4,
    curveSegments: 12,
  });
  baseGeo.rotateY(Math.PI / 2);
  baseGeo.translate(-0.59, 0.022, 0);
  baseGeo.computeVertexNormals();
  bench.add(new THREE.Mesh(baseGeo, creamMat));

  // Outer sculpted bench bolsters + center seat rib panels
  [-0.55, 0.55].forEach((bx) => {
    const outerBolster = new THREE.Mesh(new THREE.CapsuleGeometry(0.044, 0.33, 6, 12), bolsterMat);
    outerBolster.rotation.x = Math.PI / 2 - 0.06;
    outerBolster.position.set(bx, 0.098, 0.015);
    bench.add(outerBolster);
  });
  [-0.36, 0.0, 0.36].forEach((cx) => {
    const pad = new THREE.Mesh(
      new THREE.BoxGeometry(cx === 0 ? 0.24 : 0.29, 0.012, 0.33),
      bolsterMat
    );
    pad.position.set(cx, 0.118, 0.01);
    bench.add(pad);
  });

  // Contoured upright 60/40 rear backrest (proportioned cleanly below rear window line)
  const backGrp = new THREE.Group();
  backGrp.position.set(0, 0.092, -0.19);
  backGrp.rotation.x = -0.17;

  const backShape = new THREE.Shape();
  backShape.moveTo(-0.048, 0.0);
  backShape.lineTo(0.048, 0.0);
  backShape.quadraticCurveTo(0.060, 0.20, 0.042, 0.405);
  backShape.quadraticCurveTo(0.0, 0.428, -0.042, 0.405);
  backShape.quadraticCurveTo(-0.056, 0.20, -0.048, 0.0);

  const backGeo = new THREE.ExtrudeGeometry(backShape, {
    depth: 1.16,
    bevelEnabled: true,
    bevelThickness: 0.026,
    bevelSize: 0.020,
    bevelSegments: 4,
    curveSegments: 12,
  });
  backGeo.rotateY(Math.PI / 2);
  backGeo.translate(-0.58, 0, 0);
  backGeo.computeVertexNormals();
  backGrp.add(new THREE.Mesh(backGeo, creamMat));

  // Center fold-down armrest & 60/40 split seam + outer backrest bolsters
  [-0.54, 0.54].forEach((bx) => {
    const b = new THREE.Mesh(new THREE.CapsuleGeometry(0.042, 0.31, 6, 12), bolsterMat);
    b.position.set(bx, 0.21, 0.022);
    backGrp.add(b);
  });
  const centerArmrest = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.26, 0.028), bolsterMat);
  centerArmrest.position.set(0, 0.20, 0.048);
  backGrp.add(centerArmrest);
  const splitSeam = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.40, 0.022), seamMat);
  splitSeam.position.set(-0.14, 0.20, 0.052);
  backGrp.add(splitSeam);

  // 2 compact sculpted rear headrests snug against rear backrest
  [-0.36, 0.36].forEach((hx) => {
    [-0.042, 0.042].forEach((px) => {
      const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.050, 8), chromeMat);
      stalk.position.set(hx + px, 0.432, 0);
      backGrp.add(stalk);
    });
    const hr = new THREE.Mesh(new THREE.CapsuleGeometry(0.042, 0.084, 8, 12), bolsterMat);
    hr.rotation.z = Math.PI / 2;
    hr.scale.set(1.0, 1.0, 0.66);
    hr.position.set(hx, 0.484, 0.012);
    backGrp.add(hr);
  });

  bench.add(backGrp);
  return bench;
}

// Mazda 6 GG 3-Pod Analog Instrument Cluster Canvas Texture (Tachometer + Speedometer + Amber Center LCD)
function createMazda6GaugeClusterTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 192;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#07080B';
    ctx.fillRect(0, 0, 512, 192);

    const drawDial = (cx: number, cy: number, r: number, needleDeg: number, redZone: boolean) => {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fillStyle = '#0F1218';
      ctx.fill();
      ctx.lineWidth = 5;
      ctx.strokeStyle = '#AEB5C2';
      ctx.stroke();

      for (let i = 0; i <= 10; i++) {
        const ang = (Math.PI * 0.75) + (i / 10) * (Math.PI * 1.5);
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(ang) * (r - 14), cy + Math.sin(ang) * (r - 14));
        ctx.lineTo(cx + Math.cos(ang) * (r - 5), cy + Math.sin(ang) * (r - 5));
        ctx.lineWidth = i >= 8 && redZone ? 3 : 2;
        ctx.strokeStyle = i >= 8 && redZone ? '#EF4444' : '#E5E7EB';
        ctx.stroke();
      }
      // Red illuminated gauge needle
      const na = (needleDeg * Math.PI) / 180;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(na) * (r - 12), cy + Math.sin(na) * (r - 12));
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = '#F97316';
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(cx, cy, 8, 0, Math.PI * 2);
      ctx.fillStyle = '#D1D5DB';
      ctx.fill();
    };

    // Left dial: Tachometer (Rev Counter), Right dial: Speedometer
    drawDial(135, 96, 68, 195, true);
    drawDial(377, 96, 68, 155, false);

    // Center LCD display (PRND + Fuel/Temp + Odometer)
    ctx.fillStyle = '#180B08';
    ctx.fillRect(222, 46, 68, 100);
    ctx.strokeStyle = '#4B5563';
    ctx.lineWidth = 2;
    ctx.strokeRect(222, 46, 68, 100);

    ctx.fillStyle = '#FB923C';
    ctx.font = 'bold 18px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('P', 256, 76);
    ctx.font = '13px monospace';
    ctx.fillText('114k', 256, 104);
    ctx.fillStyle = '#F87171';
    ctx.fillText('F · E', 256, 130);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Mazda 6 GG Signature Titanium-Silver Waterfall Center Audio & Climate Stack
function createMazda6CenterStackTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 384;
  const ctx = c.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, 384);
    grad.addColorStop(0, '#6B7280');
    grad.addColorStop(0.5, '#525864');
    grad.addColorStop(1, '#373C45');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 384);

    // Side dark bezel framing
    ctx.strokeStyle = '#181A1F';
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, 246, 374);

    // Top twin rectangular air vents
    ctx.fillStyle = '#111317';
    ctx.fillRect(26, 22, 94, 52);
    ctx.fillRect(136, 22, 94, 52);
    ctx.strokeStyle = '#374151';
    ctx.lineWidth = 2;
    for (let y = 32; y <= 66; y += 10) {
      ctx.beginPath();
      ctx.moveTo(30, y);
      ctx.lineTo(116, y);
      ctx.moveTo(140, y);
      ctx.lineTo(226, y);
      ctx.stroke();
    }

    // Center amber audio LCD readout + CD slot
    ctx.fillStyle = '#1A0B08';
    ctx.fillRect(42, 94, 172, 34);
    ctx.fillStyle = '#F97316';
    ctx.font = 'bold 14px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('FM1  101.5  CD', 128, 116);

    ctx.fillStyle = '#0B0D10';
    ctx.fillRect(58, 142, 140, 8);

    // Preset radio buttons grid
    ctx.fillStyle = '#252932';
    for (let row = 0; row < 2; row++) {
      for (let col = 0; col < 6; col++) {
        ctx.fillRect(40 + col * 30, 164 + row * 24, 24, 16);
      }
    }

    // Red hazard triangle switch
    ctx.fillStyle = '#DC2626';
    ctx.fillRect(114, 222, 28, 22);

    // 3 Lower Rotary Climate Control Dials (Temp / Mode / Fan)
    [58, 128, 198].forEach((cx) => {
      ctx.beginPath();
      ctx.arc(cx, 294, 26, 0, Math.PI * 2);
      ctx.fillStyle = '#1E222A';
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#9CA3AF';
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx, 294);
      ctx.lineTo(cx, 272);
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#F3F4F6';
      ctx.stroke();
    });
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Contoured Dark Grey Mazda 6 Interior Door Card (Armrest + Window Switches + Handle + Speaker Grille)
function buildDarkGreyDoorCard(
  side: -1 | 1,
  lengthZ: number,
  doorPanelMat: THREE.Material,
  trimMat: THREE.Material,
  darkMat: THREE.Material,
  chromeMat: THREE.Material,
  isFront: boolean
): THREE.Group {
  const card = new THREE.Group();
  const faceDir = -side; // Inward toward cabin center

  // Main dark grey sculpted door panel body
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.43, lengthZ), doorPanelMat);
  card.add(base);

  // Upper dark cushioned window-sill shoulder rail
  const upperRail = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.068, lengthZ * 0.99), trimMat);
  upperRail.position.set(faceDir * 0.005, 0.185, 0);
  card.add(upperRail);

  // Recessed center fabric/leatherette trim insert
  const insert = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.18, lengthZ * 0.78), trimMat);
  insert.position.set(faceDir * 0.016, 0.045, 0);
  card.add(insert);

  // Molded projecting horizontal Armrest + Grab Handle Pod
  const armrestLen = lengthZ * 0.56;
  const armrest = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.052, armrestLen), trimMat);
  armrest.position.set(faceDir * 0.036, -0.025, isFront ? -0.04 : 0);
  card.add(armrest);

  // Power Window Switch Cluster on top of armrest
  const switchBezel = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.014, isFront ? 0.14 : 0.065), darkMat);
  switchBezel.position.set(faceDir * 0.042, 0.004, isFront ? 0.08 : 0.03);
  card.add(switchBezel);

  // Recessed Chrome Inner Door Pull Handle + Lock Pocket
  const handlePocket = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.046, 0.105), darkMat);
  handlePocket.position.set(faceDir * 0.018, 0.115, isFront ? 0.14 : 0.08);
  card.add(handlePocket);
  const chromeLever = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.018, 0.068), chromeMat);
  chromeLever.position.set(faceDir * 0.025, 0.115, isFront ? 0.14 : 0.08);
  card.add(chromeLever);

  // Lower Map Pocket + Round Speaker Grille
  const mapPocket = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.10, lengthZ * 0.52), darkMat);
  mapPocket.position.set(faceDir * 0.020, -0.145, -0.06);
  card.add(mapPocket);

  const spkRim = new THREE.Mesh(new THREE.TorusGeometry(0.056, 0.006, 8, 18), trimMat);
  spkRim.rotation.y = Math.PI / 2;
  spkRim.position.set(faceDir * 0.019, -0.125, isFront ? 0.25 : 0.16);
  card.add(spkRim);
  const spkGrille = new THREE.Mesh(new THREE.CircleGeometry(0.052, 16), darkMat);
  spkGrille.rotation.y = faceDir > 0 ? Math.PI / 2 : -Math.PI / 2;
  spkGrille.position.set(faceDir * 0.021, -0.125, isFront ? 0.25 : 0.16);
  card.add(spkGrille);

  return card;
}

function createHoneycombGrilleTexture(repeatX = 6, repeatY = 3.2): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#030406';
    ctx.fillRect(0, 0, 256, 128);
    ctx.strokeStyle = '#1b1e24';
    ctx.lineWidth = 2.4;
    const stepX = 18;
    const stepY = 14;
    for (let y = -stepY; y < 145; y += stepY) {
      const off = Math.round(y / stepY) % 2 === 0 ? 0 : stepX / 2;
      for (let x = -stepX; x < 276; x += stepX) {
        ctx.beginPath();
        ctx.moveTo(x + off + 4, y);
        ctx.lineTo(x + off + 13, y);
        ctx.lineTo(x + off + 18, y + 7);
        ctx.lineTo(x + off + 13, y + 14);
        ctx.lineTo(x + off + 4, y + 14);
        ctx.lineTo(x + off, y + 7);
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

function createMazda6BadgeTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 384;
  c.height = 96;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 384, 96);
    ctx.fillStyle = '#E5E7EB';
    ctx.font = '700 44px "Plus Jakarta Sans", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('mazda 6', 192, 50);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildToothlessMesh(options?: {
  scale?: number;
  withLightCones?: boolean;
  hitTagPrefix?: string;
}): ToothlessAssembly {
  const scale = options?.scale ?? 1;
  const withLightCones = options?.withLightCones ?? true;
  const tagPrefix = options?.hitTagPrefix ?? 'toothless';

  const group = new THREE.Group();
  group.name = 'toothless-mazda6-showroom';
  group.scale.setScalar(scale);

  const carRoot = new THREE.Group();
  group.add(carRoot);

  const createdTextures: THREE.Texture[] = [];
  const trackTex = <T extends THREE.Texture>(t: T): T => {
    createdTextures.push(t);
    return t;
  };

  // --- Showroom Brand-New Obsidian Black & Trim Materials ---
  // Deep dielectric Obsidian Black base + controlled clearcoat (eliminates silver roof / grey bonnet glare!)
  const showroomBlackMat = new THREE.MeshPhysicalMaterial({
    color: 0x020204,
    metalness: 0.03,
    roughness: 0.22,
    clearcoat: 0.90,
    clearcoatRoughness: 0.07,
    reflectivity: 0.65,
    envMapIntensity: 0.22,
    side: THREE.DoubleSide,
  });

  const whiteAccentMat = new THREE.MeshPhysicalMaterial({
    color: 0xf4f6fa,
    metalness: 0.08,
    roughness: 0.14,
    clearcoat: 0.94,
    clearcoatRoughness: 0.05,
    side: THREE.DoubleSide,
  });

  const darkTrimMat = new THREE.MeshStandardMaterial({
    color: 0x0a0b0e,
    metalness: 0.28,
    roughness: 0.56,
    side: THREE.DoubleSide,
  });

  const linerMat = new THREE.MeshStandardMaterial({
    color: 0x07080a,
    roughness: 0.96,
    side: THREE.DoubleSide,
  });

  const honeycombTex = trackTex(createHoneycombGrilleTexture());
  const grilleMeshMat = new THREE.MeshStandardMaterial({
    map: honeycombTex,
    color: 0x262930,
    roughness: 0.65,
    metalness: 0.25,
    side: THREE.DoubleSide,
  });

  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xe6eaf0,
    metalness: 0.96,
    roughness: 0.10,
    envMapIntensity: 1.65,
  });

  const silverRimMat = new THREE.MeshStandardMaterial({
    color: 0xd4d9e2,
    metalness: 0.92,
    roughness: 0.15,
    envMapIntensity: 1.5,
  });

  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x121317,
    roughness: 0.82,
    metalness: 0.05,
  });

  const brakeDiscMat = new THREE.MeshStandardMaterial({
    color: 0xaeb5c0,
    metalness: 0.86,
    roughness: 0.24,
  });

  const caliperMat = new THREE.MeshStandardMaterial({
    color: 0x4b5563,
    metalness: 0.6,
    roughness: 0.35,
  });

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0d131c,
    metalness: 0.08,
    roughness: 0.05,
    transparent: true,
    opacity: 0.68,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    reflectivity: 0.90,
    envMapIntensity: 0.42,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const headlightClearGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0xf4f9ff,
    metalness: 0.08,
    roughness: 0.02,
    transparent: true,
    opacity: 0.26,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    reflectivity: 1.0,
    ior: 1.52,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const reflectorMat = new THREE.MeshStandardMaterial({
    color: 0xd8dfe8,
    metalness: 0.92,
    roughness: 0.12,
    envMapIntensity: 1.6,
    side: THREE.DoubleSide,
  });

  const creamInteriorMat = new THREE.MeshStandardMaterial({
    color: 0xb7a280,
    roughness: 0.90,
    metalness: 0.01,
    side: THREE.DoubleSide,
  });

  const creamBolsterMat = new THREE.MeshStandardMaterial({
    color: 0xa18b6a,
    roughness: 0.92,
    metalness: 0.01,
  });

  const darkDashMat = new THREE.MeshStandardMaterial({
    color: 0x1a1c21,
    roughness: 0.72,
    metalness: 0.06,
    side: THREE.DoubleSide,
  });

  const doorPanelMat = new THREE.MeshStandardMaterial({
    color: 0x22262e,
    roughness: 0.74,
    metalness: 0.06,
  });

  const titaniumTrimMat = new THREE.MeshStandardMaterial({
    color: 0x7b8391,
    roughness: 0.34,
    metalness: 0.65,
  });

  const engineBayMat = new THREE.MeshStandardMaterial({
    color: 0x14161b,
    metalness: 0.55,
    roughness: 0.5,
  });

  const engineSilverMat = new THREE.MeshStandardMaterial({
    color: 0xc4cad4,
    metalness: 0.88,
    roughness: 0.22,
  });

  const carpetMat = new THREE.MeshStandardMaterial({
    color: 0x121317,
    roughness: 0.94,
    metalness: 0.02,
  });

  const innerGlowTex = trackTex(createLensInnerGlowTexture());
  const floorLandingTex = trackTex(createSoftFloorLandingTexture());
  const underglowTex = trackTex(createUniversalFloorGlowTexture());

  const floorPoolMat = new THREE.MeshBasicMaterial({
    map: floorLandingTex,
    color: 0xfff8ea,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });

  const headlightBulbMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    emissive: new THREE.Color(0xfff9eb),
    emissiveIntensity: 0.24,
    roughness: 0.08,
    metalness: 0.25,
  });

  const amberSignalMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: new THREE.Color(0xd97706),
    emissiveIntensity: 0.16,
    roughness: 0.18,
    metalness: 0.2,
  });

  const tailRoundRedMat = new THREE.MeshStandardMaterial({
    color: 0xd91424,
    emissive: new THREE.Color(0xdc2626),
    emissiveIntensity: 0.52,
    roughness: 0.14,
    metalness: 0.15,
    side: THREE.DoubleSide,
  });

  const rearWindowGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x06080c,
    metalness: 0.08,
    roughness: 0.06,
    transparent: true,
    opacity: 0.84,
    clearcoat: 0.9,
    reflectivity: 0.8,
    envMapIntensity: 0.50,
    side: THREE.DoubleSide,
  });

  const clearLampWhiteMat = new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    emissive: new THREE.Color(0xe2e8f0),
    emissiveIntensity: 0.25,
    roughness: 0.12,
    metalness: 0.45,
    side: THREE.DoubleSide,
  });

  const underglowStripMat = new THREE.MeshBasicMaterial({
    color: TOOTHLESS_PAINT_OPTIONS[0].underglowHex,
    transparent: true,
    opacity: 0,
  });

  const underglowSpillMat = new THREE.MeshBasicMaterial({
    map: underglowTex,
    color: TOOTHLESS_PAINT_OPTIONS[0].underglowHex,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });

  const interiorLight = new THREE.PointLight(0xfff1d6, 0, 2.2);
  interiorLight.position.set(0, 1.16, 0.05);
  carRoot.add(interiorLight);

  /* --------------------------------------------------------------------------
     1. UNDERBODY CHASSIS FLOOR PAN + DARK WHEEL WELL LINERS
     -------------------------------------------------------------------------- */
  const floorPan = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.08, 3.66), linerMat);
  floorPan.position.set(0, 0.20, 0.0);
  floorPan.castShadow = true;
  floorPan.receiveShadow = true;
  carRoot.add(floorPan);

  const linerGeo = new THREE.CylinderGeometry(
    ARCH_RADIUS - 0.012,
    ARCH_RADIUS - 0.012,
    0.27,
    26,
    1,
    true,
    0,
    Math.PI
  );
  const bulkheadGeo = new THREE.CircleGeometry(ARCH_RADIUS - 0.010, 22);
  [
    [-0.70, WHEEL_RADIUS, FRONT_AXLE_Z],
    [0.70, WHEEL_RADIUS, FRONT_AXLE_Z],
    [-0.70, WHEEL_RADIUS, REAR_AXLE_Z],
    [0.70, WHEEL_RADIUS, REAR_AXLE_Z],
  ].forEach(([lx, ly, lz]) => {
    const liner = new THREE.Mesh(linerGeo, linerMat);
    liner.rotation.z = Math.PI / 2;
    liner.position.set(lx, ly, lz);
    carRoot.add(liner);

    const bulkhead = new THREE.Mesh(bulkheadGeo, linerMat);
    bulkhead.rotation.y = lx > 0 ? Math.PI / 2 : -Math.PI / 2;
    bulkhead.position.set(lx - Math.sign(lx) * 0.132, ly, lz);
    carRoot.add(bulkhead);
  });

  /* --------------------------------------------------------------------------
     2. C2 SMOOTH BODY SHELL (FENDERS, CROWNS, REAR DOORS, QUARTERS, GAS COVER)
     -------------------------------------------------------------------------- */
  ([-1, 1] as const).forEach((side) => {
    // A. Front Fender Side Skin (z = 0.76 -> Z_FRONT_SEAM 1.92)
    const frontFender = new THREE.Mesh(
      buildCurvedSidePanel(side, 0.76, Z_FRONT_SEAM, 26, 14),
      showroomBlackMat
    );
    frontFender.castShadow = true;
    frontFender.receiveShadow = true;
    carRoot.add(frontFender);

    // B. Front Fender Upper Crown + Bonnet Channel Flange (0mm weld over FL/FR corners!)
    const frontCrownGeo = buildLoftedGrid(30, 6, (iu, iv) => {
      let outerX: number;
      let outerY: number;
      let outerZ: number;
      let tBonnet: number;
      if (iu <= 0.68) {
        const tf = iu / 0.68;
        const zf = THREE.MathUtils.lerp(0.84, Z_FRONT_SEAM, tf);
        [outerX, outerY, outerZ] = evalSidePointAtY(side, zf, evalBeltlineY(zf));
        tBonnet = THREE.MathUtils.lerp(0, 0.72, tf);
      } else {
        const tn = (iu - 0.68) / 0.32;
        const uB = side * THREE.MathUtils.lerp(1.0, FRONT_BONNET_CORNER_U, tn);
        [outerX, outerY, outerZ] = evalFrontBumperPoint(uB, 1.0);
        tBonnet = THREE.MathUtils.lerp(0.72, 1.0, tn);
      }

      const [innerX, innerY, innerZ] = evalBonnetEdgePoint(side, tBonnet);

      if (iv <= 0.72) {
        const w = iv / 0.72;
        return [
          THREE.MathUtils.lerp(outerX, innerX, w),
          THREE.MathUtils.lerp(outerY, innerY - 0.001, w) + Math.sin(w * Math.PI) * 0.006,
          THREE.MathUtils.lerp(outerZ, innerZ, w),
        ];
      } else {
        const drop = ((iv - 0.72) / 0.28) * 0.068;
        return [innerX - side * 0.008, innerY - drop, innerZ];
      }
    });
    const frontCrown = new THREE.Mesh(frontCrownGeo, showroomBlackMat);
    frontCrown.castShadow = true;
    frontCrown.receiveShadow = true;
    carRoot.add(frontCrown);

    // Side fender oval turn marker flush behind front wheel arch (Photo 3)
    const smY = 0.56;
    const [smX] = evalSidePointAtY(side, 0.92, smY);
    const smN = evalSideNormalAtY(side, 0.92, smY);
    const sideMarker = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.012, 0.034, 4, 8),
      new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.22, metalness: 0.2 })
    );
    sideMarker.rotation.x = Math.PI / 2;
    sideMarker.scale.set(0.42, 1, 1);
    sideMarker.position.set(smX + smN.x * 0.003, smY, 0.92);
    carRoot.add(sideMarker);

    // C. Rear Door Curved Skin (z = -1.10 -> -0.22) + Detailed Dark Grey Inner Door Card
    const rearDoor = new THREE.Mesh(
      buildCurvedSidePanel(side, -1.10, -0.22, 20, 14),
      showroomBlackMat
    );
    rearDoor.castShadow = true;
    rearDoor.receiveShadow = true;
    carRoot.add(rearDoor);

    const rearDoorCard = buildDarkGreyDoorCard(
      side,
      0.78,
      doorPanelMat,
      darkDashMat,
      linerMat,
      chromeMat,
      false
    );
    rearDoorCard.position.set(side * 0.775, 0.57, -0.66);
    carRoot.add(rearDoorCard);

    // Clean vertical door shutlines (razor-thin dark seams bridging front/rear door & quarter edges)
    const shutZList = [-0.22, -1.10];
    shutZList.forEach((sz) => {
      const shutGeo = buildLoftedGrid(1, 10, (_iu, iv) => {
        const y = THREE.MathUtils.lerp(evalBottomCutoutY(sz) + 0.01, evalBeltlineY(sz) - 0.005, iv);
        const [sx] = evalSidePointAtY(side, sz, y);
        return [sx - side * 0.002, y, sz];
      });
      carRoot.add(new THREE.Mesh(shutGeo, darkTrimMat));
    });

    // Glossy BLACK Rear Door Handle flush & normal-aligned (Photo 3)
    const rHy = evalBeltlineY(-0.92) - 0.145;
    const [rHx] = evalSidePointAtY(side, -0.92, rHy);
    const rHn = evalSideNormalAtY(side, -0.92, rHy);
    const rHandleGrp = new THREE.Group();
    rHandleGrp.position.set(rHx + rHn.x * 0.006, rHy + rHn.y * 0.006, -0.92 + rHn.z * 0.006);
    rHandleGrp.quaternion.setFromUnitVectors(new THREE.Vector3(side, 0, 0), rHn);
    const rHandleBar = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.011, 0.115, 6, 10),
      showroomBlackMat
    );
    rHandleBar.rotation.x = Math.PI / 2;
    rHandleBar.scale.set(0.65, 1, 1);
    rHandleGrp.add(rHandleBar);
    carRoot.add(rHandleGrp);

    // D. Rear Quarter Side Haunch (z = Z_REAR_SEAM -1.96 -> -1.10) — ripple-free over rear arch!
    const rearQuarter = new THREE.Mesh(
      buildCurvedSidePanel(side, Z_REAR_SEAM, -1.10, 26, 14),
      showroomBlackMat
    );
    rearQuarter.castShadow = true;
    rearQuarter.receiveShadow = true;
    carRoot.add(rearQuarter);

    // E. Rear Quarter Upper Haunch Deck & Tail Light Shoulder (0mm weld over RL/RR corners!)
    const rearCrownGeo = buildLoftedGrid(26, 6, (iu, iv) => {
      let outerX: number;
      let outerY: number;
      let outerZ: number;
      let tBoot: number;
      if (iu <= 0.34) {
        const tn = iu / 0.34;
        const uB = side * THREE.MathUtils.lerp(REAR_BOOT_CORNER_U, 1.0, tn);
        [outerX, outerY, outerZ] = evalRearBumperPoint(uB, 1.0);
        tBoot = THREE.MathUtils.lerp(1.0, 0.68, tn);
      } else {
        const tq = (iu - 0.34) / 0.66;
        const zq = THREE.MathUtils.lerp(Z_REAR_SEAM, -1.46, tq);
        [outerX, outerY, outerZ] = evalSidePointAtY(side, zq, evalBeltlineY(zq));
        tBoot = THREE.MathUtils.lerp(0.68, 0.0, tq);
      }

      const [bootEdgeX, bootEdgeY, bootEdgeZ] = evalBootDeckWorldPoint(side * 1.0, tBoot);

      if (iv <= 0.72) {
        const w = iv / 0.72;
        return [
          THREE.MathUtils.lerp(outerX, bootEdgeX, w),
          THREE.MathUtils.lerp(outerY, bootEdgeY - 0.001, w) + Math.sin(w * Math.PI) * 0.006,
          THREE.MathUtils.lerp(outerZ, bootEdgeZ, w),
        ];
      } else {
        const drop = ((iv - 0.72) / 0.28) * 0.068;
        return [bootEdgeX - side * 0.008, bootEdgeY - drop, bootEdgeZ];
      }
    });
    const rearCrown = new THREE.Mesh(rearCrownGeo, showroomBlackMat);
    rearCrown.castShadow = true;
    rearCrown.receiveShadow = true;
    carRoot.add(rearCrown);

    // Trunk inner vertical side shutline wall connecting boot gutter down to slam apron (zero gaps at RL/RR!)
    const bootSideWallGeo = buildLoftedGrid(2, 4, (iu, iv) => {
      const [bx, by, bz] = evalBootDeckWorldPoint(side * 1.0, 1.0);
      const [sx, sy, sz] = evalRearBumperPoint(side * REAR_BOOT_CORNER_U, 1.0);
      const [, botY, botZ] = evalBootDropWorldPoint(side * 1.0, 1.0);
      return [
        THREE.MathUtils.lerp(bx, sx, iu) - side * 0.003,
        THREE.MathUtils.lerp(THREE.MathUtils.lerp(by, sy, iu), botY, iv),
        THREE.MathUtils.lerp(THREE.MathUtils.lerp(bz, sz, iu), botZ, iv),
      ];
    });
    carRoot.add(new THREE.Mesh(bootSideWallGeo, darkTrimMat));

    // F. Black Aero Side Skirt hugging lower rocker edge cleanly between front & rear wheel arches (no scale shift!)
    const sideSkirtGeo = buildLoftedGrid(20, 4, (iu, iv) => {
      const z = THREE.MathUtils.lerp(-0.94, 0.95, iu);
      const [rx, ry] = evalSidePointAtY(side, z, evalBaseSillY(z));
      const skirtProfile: ReadonlyArray<readonly [number, number]> = [
        [0.0, 0.015],
        [0.034, 0.008],
        [0.040, -0.022],
        [0.026, -0.032],
        [-0.025, -0.030],
      ];
      const pIdx = Math.min(skirtProfile.length - 1, Math.round(iv * (skirtProfile.length - 1)));
      const [dx, dy] = skirtProfile[pIdx];
      return [rx + side * dx, ry + dy, z];
    });
    const sideSkirt = new THREE.Mesh(sideSkirtGeo, showroomBlackMat);
    sideSkirt.castShadow = true;
    sideSkirt.receiveShadow = true;
    carRoot.add(sideSkirt);

    // Crisp side protective rubbing strip spanning rear door & quarter
    const rubY1 = 0.48;
    const rubY2 = 0.50;
    const [rx1] = evalSidePointAtY(side, -0.24, rubY1);
    const [rx2] = evalSidePointAtY(side, -1.08, rubY2);
    const rubCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(rx1 + side * 0.002, rubY1, -0.24),
      new THREE.Vector3(rx2 + side * 0.002, rubY2, -1.08),
    ]);
    carRoot.add(new THREE.Mesh(new THREE.TubeGeometry(rubCurve, 12, 0.010, 6, false), darkTrimMat));
  });

  // Circular GAS TANK COVER on left rear quarter (-1): DEAD FLAT, TANGENT & FLUSH, closed by default!
  const gasZ = -1.62;
  const gasY = 0.815;
  const [gasX] = evalSidePointAtY(-1, gasZ, gasY);
  const gasNormal = evalSideNormalAtY(-1, gasZ, gasY);
  const gasGroup = new THREE.Group();
  gasGroup.position.set(
    gasX + gasNormal.x * 0.0022,
    gasY + gasNormal.y * 0.0022,
    gasZ + gasNormal.z * 0.0022
  );
  gasGroup.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), gasNormal);

  // Thin even dark circular shutline gap + flat flush body-color cap disc (0 tilt, 0 stick-out)
  const gasRing = new THREE.Mesh(new THREE.RingGeometry(0.067, 0.072, 32), darkTrimMat);
  gasGroup.add(gasRing);
  const gasCap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.067, 0.067, 0.0028, 32),
    showroomBlackMat
  );
  gasCap.rotation.x = Math.PI / 2;
  gasCap.position.z = 0.0004;
  gasGroup.add(gasCap);
  carRoot.add(gasGroup);

  /* --------------------------------------------------------------------------
     3. CURVED FRONT BUMPER + WHITE LOWER FRONT LIP + 5-POINT CHROME V-GRILLE
     -------------------------------------------------------------------------- */
  const frontBumper = new THREE.Mesh(buildFrontBumperWrap(), showroomBlackMat);
  frontBumper.castShadow = true;
  frontBumper.receiveShadow = true;
  carRoot.add(frontBumper);

  // Dark upper slam apron recessed cleanly under lowered sloped bonnet brow
  const frontSlamApron = new THREE.Mesh(
    new THREE.BoxGeometry(0.90, 0.048, 0.14),
    darkTrimMat
  );
  frontSlamApron.position.set(0, 0.612, 2.15);
  carRoot.add(frontSlamApron);

  // Signature THICK ROUNDED WHITE LOWER FRONT LIP / AERO SPLITTER (Real Photo & 4:04!)
  const whiteFrontLip = new THREE.Mesh(buildWhiteFrontLipGeometry(), whiteAccentMat);
  whiteFrontLip.castShadow = true;
  whiteFrontLip.receiveShadow = true;
  carRoot.add(whiteFrontLip);

  // Deep black honeycomb lower air dam curving above white lip
  const lowerGrilleCurveGeo = buildLoftedGrid(24, 6, (iu, iv) => {
    const u = THREE.MathUtils.lerp(-0.56, 0.56, iu);
    const v = THREE.MathUtils.lerp(0.06, 0.34, iv);
    const [bx, by, bz] = evalFrontBumperPoint(u, v);
    const n = evalFrontBumperNormal(u, v);
    return [bx + n.x * 0.005, by + n.y * 0.005, bz + n.z * 0.005];
  });
  carRoot.add(new THREE.Mesh(lowerGrilleCurveGeo, grilleMeshMat));

  // Corner lower fog light openings & clear crystal fog lenses (Real Photo!)
  ([-1, 1] as const).forEach((side) => {
    const [fx, fy, fz] = evalFrontBumperPoint(side * 0.72, 0.24);
    const fn = evalFrontBumperNormal(side * 0.72, 0.24);
    const fogHousing = new THREE.Group();
    fogHousing.position.set(fx - fn.x * 0.002, fy, fz - fn.z * 0.002);
    fogHousing.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), fn);
    const bez = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.054, 0.032, 18), darkTrimMat);
    bez.rotation.x = Math.PI / 2;
    fogHousing.add(bez);
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.034, 18), headlightClearGlassMat);
    lens.position.z = 0.017;
    fogHousing.add(lens);
    carRoot.add(fogHousing);
  });

  // Iconic Mazda 6 WIDE ROUNDED 5-POINT GRILLE (Soft Curved Shield, Thick Top Chrome Wing Bar, Large Flying-M!)
  const upperGrilleMeshGeo = buildLoftedGrid(24, 10, (iu, iv) => {
    const t = iv;
    const halfSpan = THREE.MathUtils.lerp(0.145, 0.425, Math.pow(t, 0.56));
    const u = THREE.MathUtils.lerp(-halfSpan, halfSpan, iu);
    const auNorm = Math.abs(iu * 2 - 1);
    const vBottom = 0.54 + 0.058 * Math.pow(auNorm, 1.6);
    const v = THREE.MathUtils.lerp(vBottom, 0.965, t);
    const [bx, by, bz] = evalFrontBumperPoint(u, v);
    const n = evalFrontBumperNormal(u, v);
    return [bx + n.x * 0.006, by + n.y * 0.006, bz + n.z * 0.006];
  });
  carRoot.add(new THREE.Mesh(upperGrilleMeshGeo, grilleMeshMat));

  // Thick, bold sculpted upper chrome brow bar hugging the curved bonnet nose (ZERO world-space scale shift!)
  const browPts: THREE.Vector3[] = [];
  for (let i = 0; i <= 24; i++) {
    const u = THREE.MathUtils.lerp(-0.428, 0.428, i / 24);
    const [bx, by, bz] = evalFrontBumperPoint(u, 0.965);
    const n = evalFrontBumperNormal(u, 0.965);
    browPts.push(new THREE.Vector3(bx + n.x * 0.015, by + n.y * 0.015, bz + n.z * 0.015));
  }
  const browBar = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(browPts), 28, 0.019, 12, false),
    chromeMat
  );
  carRoot.add(browBar);

  // Soft rounded chrome V/U-surround framing the lower edge of the 5-point grille cleanly into upper brow bar
  const lowerTrimPts: THREE.Vector3[] = [];
  for (let i = 0; i <= 28; i++) {
    const tSigned = (i / 28) * 2 - 1;
    const at = Math.abs(tSigned);
    const u = tSigned * THREE.MathUtils.lerp(0.145, 0.428, Math.pow(at, 0.56));
    const v = 0.54 + 0.425 * Math.pow(at, 2.05);
    const [bx, by, bz] = evalFrontBumperPoint(u, v);
    const n = evalFrontBumperNormal(u, v);
    lowerTrimPts.push(new THREE.Vector3(bx + n.x * 0.011, by + n.y * 0.011, bz + n.z * 0.011));
  }
  carRoot.add(
    new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(lowerTrimPts), 32, 0.0085, 10, false),
      chromeMat
    )
  );

  // Large, Bold Upright Chrome Mazda Flying-M Oval Emblem centered in rounded grille
  const [embX, embY, embZ] = evalFrontBumperPoint(0, 0.77);
  const embN = evalFrontBumperNormal(0, 0.77);
  const frontEmblemGroup = new THREE.Group();
  frontEmblemGroup.position.set(embX + embN.x * 0.018, embY + embN.y * 0.018, embZ + embN.z * 0.018);
  frontEmblemGroup.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), embN);
  const fMedallion = new THREE.Mesh(
    new THREE.CylinderGeometry(0.068, 0.068, 0.006, 28),
    darkTrimMat
  );
  fMedallion.rotation.x = Math.PI / 2;
  fMedallion.scale.set(1.22, 0.94, 1.0);
  frontEmblemGroup.add(fMedallion);
  const eRing = new THREE.Mesh(new THREE.TorusGeometry(0.070, 0.011, 12, 32), chromeMat);
  eRing.scale.set(1.22, 0.94, 0.80);
  eRing.position.z = 0.004;
  frontEmblemGroup.add(eRing);
  [-1, 1].forEach((s) => {
    const fOuterWing = new THREE.Mesh(new THREE.CapsuleGeometry(0.0062, 0.042, 6, 10), chromeMat);
    fOuterWing.position.set(s * 0.054, 0.005, 0.007);
    fOuterWing.rotation.z = s * 0.34;
    frontEmblemGroup.add(fOuterWing);

    const fInnerV = new THREE.Mesh(new THREE.CapsuleGeometry(0.0062, 0.052, 6, 10), chromeMat);
    fInnerV.position.set(s * 0.023, 0.006, 0.007);
    fInnerV.rotation.z = -s * 0.78;
    frontEmblemGroup.add(fInnerV);
  });
  carRoot.add(frontEmblemGroup);

  /* --------------------------------------------------------------------------
     4. SWEPT-BACK ALMOND / TEARDROP HEADLIGHTS WITH CHROME PROJECTORS (Real Photo & 4:03!)
     -------------------------------------------------------------------------- */
  const headlightBeamRigs: GlassLensBeamRig[] = [];
  const headlightsHit = new THREE.Group();
  headlightsHit.name = `${tagPrefix}-headlights-hit`;
  carRoot.add(headlightsHit);

  ([-1, 1] as const).forEach((side) => {
    const podGroup = new THREE.Group();
    carRoot.add(podGroup);

    const backing = new THREE.Mesh(
      buildToothlessHeadlightPatch(side, -0.002, 0.01, 0),
      reflectorMat
    );
    backing.renderOrder = 1;
    podGroup.add(backing);

    // Crisp black perimeter gasket hugging full swept almond/teardrop outline
    const gasketPts: THREE.Vector3[] = [];
    for (let i = 0; i <= 16; i++) {
      const au = THREE.MathUtils.lerp(0.440, 0.945, i / 16);
      const sp = toothlessHeadlightSpan(au)!;
      const [bx, by, bz] = evalFrontBumperPoint(side * au, sp.vMax);
      const n = evalFrontBumperNormal(side * au, sp.vMax);
      gasketPts.push(new THREE.Vector3(bx + n.x * 0.002, by + n.y * 0.002, bz + n.z * 0.002));
    }
    for (let i = 16; i >= 0; i--) {
      const au = THREE.MathUtils.lerp(0.440, 0.945, i / 16);
      const sp = toothlessHeadlightSpan(au)!;
      const [bx, by, bz] = evalFrontBumperPoint(side * au, sp.vMin);
      const n = evalFrontBumperNormal(side * au, sp.vMin);
      gasketPts.push(new THREE.Vector3(bx + n.x * 0.002, by + n.y * 0.002, bz + n.z * 0.002));
    }
    const gasket = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(gasketPts, true), 44, 0.0042, 8, true),
      darkTrimMat
    );
    gasket.renderOrder = 2;
    podGroup.add(gasket);

    // 4 swept multi-element projector/reflector rings oriented straight OUTWARD along bumper normal
    [0.52, 0.64, 0.76, 0.87].forEach((au, idx) => {
      const sp = toothlessHeadlightSpan(au)!;
      const [bx, by, bz] = evalFrontBumperPoint(side * au, sp.vCenter);
      const fn = evalFrontBumperNormal(side * au, sp.vCenter);
      const bulb = new THREE.Group();
      bulb.position.set(bx + fn.x * 0.002, by + fn.y * 0.002, bz + fn.z * 0.002);
      bulb.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), fn);

      const radius = idx === 1 ? 0.032 : idx === 3 ? 0.019 : 0.026;
      const shroud = new THREE.Mesh(
        new THREE.TorusGeometry(radius, 0.005, 8, 22),
        chromeMat
      );
      shroud.renderOrder = 3;
      bulb.add(shroud);

      const emitter = new THREE.Mesh(
        new THREE.CircleGeometry(radius - 0.004, 18),
        idx === 3 ? amberSignalMat : headlightBulbMat
      );
      emitter.position.z = 0.0015;
      emitter.renderOrder = 3;
      bulb.add(emitter);
      podGroup.add(bulb);
    });

    const glassLens = new THREE.Mesh(
      buildToothlessHeadlightPatch(side, 0.004, 0.01, 0.009),
      headlightClearGlassMat
    );
    glassLens.renderOrder = 5;
    podGroup.add(glassLens);

    const spMid = toothlessHeadlightSpan(0.66)!;
    const [hx, hy, hz] = evalFrontBumperPoint(side * 0.66, spMid.vCenter);
    const lensCenter = new THREE.Vector3(hx + side * 0.006, hy, hz + 0.012);

    const hlHit = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.18, 0.24),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hlHit.position.copy(lensCenter);
    hlHit.rotation.y = side * 0.36;
    hlHit.userData = { action: 'car-headlights', carId: 'toothless' };
    headlightsHit.add(hlHit);

    const beamRig = createGlassLensBeamRig({
      parentGroup: podGroup,
      floorHost: carRoot,
      lensLocalPos: lensCenter,
      shaftStartRadius: 0.032,
      shaftEndRadius: 0.34,
      shaftLength: 3.9,
      poolDist: 2.35,
      poolWidth: 1.32,
      poolLength: 3.2,
      floorY: 0.015,
      yawOutward: side * 0.04,
      innerGlowTex,
      floorLandingTex,
      floorPoolMat,
      withLightCones,
    });
    headlightBeamRigs.push(beamRig);
  });

  /* --------------------------------------------------------------------------
     5. DETAILED 2.3L ENGINE BAY + SMOOTH LEVEL DOUBLE-SKINNED HINGED BONNET
     -------------------------------------------------------------------------- */
  const engineTub = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.26, 1.16), engineBayMat);
  engineTub.position.set(0, 0.48, 1.48);
  carRoot.add(engineTub);

  const engineBlock = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.22, 0.60), engineSilverMat);
  engineBlock.position.set(0, 0.60, 1.48);
  carRoot.add(engineBlock);

  const valveCover = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.065, 0.50), darkTrimMat);
  valveCover.position.set(0, 0.72, 1.48);
  carRoot.add(valveCover);

  const engOval = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.007, 8, 18), chromeMat);
  engOval.rotation.x = Math.PI / 2;
  engOval.position.set(0, 0.755, 1.54);
  carRoot.add(engOval);

  for (let i = 0; i < 4; i++) {
    const runner = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.22, 10), engineSilverMat);
    runner.rotation.z = Math.PI / 2;
    runner.position.set(-0.24, 0.67, 1.32 + i * 0.11);
    carRoot.add(runner);
  }
  const battery = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.17, 0.24), darkTrimMat);
  battery.position.set(0.40, 0.63, 1.24);
  carRoot.add(battery);
  const coolantTank = new THREE.Mesh(
    new THREE.CylinderGeometry(0.068, 0.068, 0.13, 14),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.3 })
  );
  coolantTank.position.set(-0.40, 0.63, 1.66);
  carRoot.add(coolantTank);
  const strutBar = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.02, 0.03), chromeMat);
  strutBar.position.set(0, 0.76, 1.15);
  carRoot.add(strutBar);

  // Hinged Curved Solid Double-Skinned Bonnet pivoted straight on windshield cowl (0, 0.916, 0.84)
  const bonnetPivot = new THREE.Group();
  bonnetPivot.position.set(0, 0.916, 0.84);
  carRoot.add(bonnetPivot);

  const hoodTopGeo = buildLoftedGrid(34, 26, (iu, iv) => {
    const u = iu * 2 - 1;
    const [x, y, z] = evalHoodPoint(u * 0.996, iv);
    return [x, y - 0.916, z - 0.84];
  });
  const hoodTopMesh = new THREE.Mesh(hoodTopGeo, showroomBlackMat);
  hoodTopMesh.castShadow = true;
  hoodTopMesh.receiveShadow = true;
  bonnetPivot.add(hoodTopMesh);

  const hoodUnderGeo = buildLoftedGrid(24, 18, (iu, iv) => {
    const u = iu * 2 - 1;
    const t = THREE.MathUtils.lerp(0.008, 0.992, iv);
    const [x, y, z] = evalHoodPoint(u * 0.96, t);
    return [x, y - 0.022 - 0.916, z - 0.84];
  });
  bonnetPivot.add(new THREE.Mesh(hoodUnderGeo, darkTrimMat));

  ([-1, 1] as const).forEach((side) => {
    const edgeHemGeo = buildLoftedGrid(24, 2, (iu, iv) => {
      const [xTop, yTop, zTop] = evalHoodPoint(side * 0.996, iu);
      const [xBot, yBot, zBot] = evalHoodPoint(side * 0.96, iu);
      return [
        THREE.MathUtils.lerp(xTop, xBot, iv),
        THREE.MathUtils.lerp(yTop, yBot - 0.022, iv) - 0.916,
        THREE.MathUtils.lerp(zTop, zBot, iv) - 0.84,
      ];
    });
    bonnetPivot.add(new THREE.Mesh(edgeHemGeo, showroomBlackMat));
  });

  const frontLipHemGeo = buildLoftedGrid(24, 2, (iu, iv) => {
    const u = iu * 2 - 1;
    const [x, yTop, z] = evalHoodPoint(u * 0.996, 1.0);
    return [x, THREE.MathUtils.lerp(yTop, yTop - 0.022, iv) - 0.916, z - 0.84];
  });
  bonnetPivot.add(new THREE.Mesh(frontLipHemGeo, showroomBlackMat));

  /* --------------------------------------------------------------------------
     6. WATERTIGHT SEDAN GREENHOUSE: ROOF, SOLID A/B/C PILLARS, ALL 4 WINDOWS SEALED 0MM
     -------------------------------------------------------------------------- */
  // Shared side A-pillar & C-pillar boundary evaluators so glass, pillars & roof share exact 0.0mm edges!
  // Smooth continuous A-pillar slope (no S-bend kink) meeting beltline at z=0.84 and roof corner at z=0.34.
  const evalAPillarEdgePoint = (side: -1 | 1, iv: number): [number, number, number] => {
    const z = THREE.MathUtils.lerp(0.84, 0.34, iv);
    const y = evalRoofY(z) - 0.042;
    const xBot = evalHalfWidth(z) * 0.916;
    const xTop = evalRoofHalfWidth(z) * 0.996;
    return [side * THREE.MathUtils.lerp(xBot, xTop, iv), y, z];
  };

  // Shared cabin tumblehome X position guaranteeing smooth glass-to-door and glass-to-roof transition.
  const evalSideGlassXAbs = (z: number, y: number): number => {
    const zClamped = Math.max(-1.46, Math.min(0.85, z));
    const yBot = evalBeltlineY(zClamped) - 0.018;
    const zRoof = Math.max(-0.92, Math.min(0.34, zClamped));
    const yRoof = evalRoofY(zRoof) - 0.042;
    const tH = THREE.MathUtils.clamp((y - yBot) / Math.max(0.05, yRoof - yBot), 0, 1);
    const xBot = evalHalfWidth(zClamped) * 0.916;
    const xTop = evalRoofHalfWidth(zRoof) * 0.996;
    return THREE.MathUtils.lerp(xBot, xTop, tH);
  };

  const evalRearWinRearEdgePoint = (side: -1 | 1, iv: number): [number, number, number] => {
    const z = THREE.MathUtils.lerp(-1.22, -0.85, Math.pow(iv, 0.78));
    const yFloor = evalBeltlineY(z) - 0.004;
    const yCeil = evalRoofY(z) - 0.042;
    const y = THREE.MathUtils.lerp(yFloor, yCeil, iv);
    const xBot = evalHalfWidth(z) * 0.916;
    const xTop = evalRoofHalfWidth(z) * 0.996;
    return [side * THREE.MathUtils.lerp(xBot, xTop, iv), y, z];
  };

  const roofGeo = buildLoftedGrid(22, 20, (iu, iv) => {
    const u = iu * 2 - 1;
    const z = THREE.MathUtils.lerp(-0.92, 0.34, iv);
    const w = evalRoofHalfWidth(z);
    const x = u * w;
    const archDrop = (u * u) * 0.042;
    const y = evalRoofY(z) - archDrop;
    return [x, y, z];
  });
  const roofMesh = new THREE.Mesh(roofGeo, showroomBlackMat);
  roofMesh.castShadow = true;
  roofMesh.receiveShadow = true;
  carRoot.add(roofMesh);

  // Full cabin dark headliner meeting both top of windshield (z=0.34) and top of rear glass (z=-0.92)
  const headlinerGeo = buildLoftedGrid(14, 14, (iu, iv) => {
    const u = iu * 2 - 1;
    const z = THREE.MathUtils.lerp(-0.92, 0.34, iv);
    const w = evalRoofHalfWidth(z) * 0.955;
    const y = evalRoofY(z) - (u * u) * 0.042 - 0.016;
    return [u * w, y, z];
  });
  carRoot.add(new THREE.Mesh(headlinerGeo, darkTrimMat));

  const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.0055, 0.011, 0.29, 8), darkTrimMat);
  antenna.position.set(0, 1.445, -0.84);
  antenna.rotation.x = -0.28;
  carRoot.add(antenna);

  // Windshield: top meets roof (z=0.34), sides bury deep inside solid A-pillars, bottom tucks cleanly into cowl trim!
  const windshieldGeo = buildLoftedGrid(22, 14, (iu, iv) => {
    const u = iu * 2 - 1;
    const z = THREE.MathUtils.lerp(0.335, 0.850, iv);
    const w = evalRoofHalfWidth(Math.min(0.85, z)) * 1.002;
    const archDrop = (u * u) * 0.042;
    const yBase = evalRoofY(Math.min(0.85, z)) - archDrop - 0.002;
    const cowlTuck = Math.pow(iv, 4.0) * 0.014;
    const forwardBow = (1 - u * u) * 0.024 * Math.sin(iv * Math.PI);
    return [u * w, yBase - cowlTuck, z + forwardBow];
  });
  carRoot.add(new THREE.Mesh(windshieldGeo, glassMat));

  // Flat black flush cowl & top windshield rubber seal (thin ribbon, zero floating pipes!)
  const wsTopSealGeo = buildLoftedGrid(20, 1, (iu, iv) => {
    const u = iu * 2 - 1;
    const z = THREE.MathUtils.lerp(0.330, 0.362, iv);
    const w = evalRoofHalfWidth(z) * 1.005;
    const y = evalRoofY(z) - (u * u) * 0.042 + 0.002;
    return [u * w, y, z];
  });
  carRoot.add(new THREE.Mesh(wsTopSealGeo, darkTrimMat));
  const wsBotCowlGeo = buildLoftedGrid(20, 2, (iu, iv) => {
    const u = iu * 2 - 1;
    const z = THREE.MathUtils.lerp(0.805, 0.865, iv);
    const w = THREE.MathUtils.lerp(evalRoofHalfWidth(0.85) * 1.02, evalHalfWidth(0.84) * 0.922, Math.abs(u) * Math.abs(u));
    const y = evalBeltlineY(Math.min(0.84, z)) - (u * u) * 0.014 + 0.004;
    return [u * w, y, z];
  });
  carRoot.add(new THREE.Mesh(wsBotCowlGeo, darkTrimMat));

  // Dark tinted curved rear windscreen: top seals to roof, sides tuck inside solid C-pillars, bottom seals to boot channel
  const rearGlassGeo = buildLoftedGrid(22, 14, (iu, iv) => {
    const u = iu * 2 - 1;
    const z = THREE.MathUtils.lerp(-1.46, -0.92, iv);
    const w = evalRoofHalfWidth(z) * 0.965;
    const archDrop = (u * u) * 0.042 * Math.pow(iv, 0.7);
    const yRoofLine = evalRoofY(z) - archDrop - 0.002;
    const rearBow = -(1 - u * u) * 0.018 * Math.sin(iv * Math.PI);
    return [u * w, yRoofLine, z + rearBow];
  });
  carRoot.add(new THREE.Mesh(rearGlassGeo, rearWindowGlassMat));

  // Thin flat flush rubber frit seal along top & bottom edges of rear glass (flat against glass + body!)
  const rgTopSealGeo = buildLoftedGrid(20, 1, (iu, iv) => {
    const u = iu * 2 - 1;
    const z = THREE.MathUtils.lerp(-0.945, -0.916, iv);
    const w = evalRoofHalfWidth(z) * 0.970;
    const y = evalRoofY(z) - (u * u) * 0.042 + 0.001;
    return [u * w, y, z];
  });
  carRoot.add(new THREE.Mesh(rgTopSealGeo, darkTrimMat));
  const rgBotSealGeo = buildLoftedGrid(20, 1, (iu, iv) => {
    const u = iu * 2 - 1;
    const z = THREE.MathUtils.lerp(-1.465, -1.435, iv);
    const w = evalRoofHalfWidth(Math.max(-1.46, z)) * 0.972;
    const y = evalRoofY(Math.max(-1.46, z)) + 0.002;
    return [u * w, y, z];
  });
  carRoot.add(new THREE.Mesh(rgBotSealGeo, darkTrimMat));

  ([-1, 1] as const).forEach((side) => {
    // A. SLIM SOLID A-PILLAR (flush, normal Obsidian Black pillar bridging windshield to front side window 0mm!)
    const aPillarOuterGeo = buildLoftedGrid(18, 4, (iu, iv) => {
      const k = Math.min(4, Math.round(iv * 4));
      const z = THREE.MathUtils.lerp(0.848, 0.310, iu);
      const zEval = Math.max(0.31, Math.min(0.85, z));
      const zDoorEval = Math.max(0.34, Math.min(0.84, z));
      const yWs = evalRoofY(zEval) - 0.042;
      const yDoor = evalRoofY(zDoorEval) - 0.042;
      const xWsInner = side * (evalRoofHalfWidth(zEval) * 0.962);
      const xWsOuter = side * (evalRoofHalfWidth(zEval) * 0.972);
      const xDoorOuter = side * (evalSideGlassXAbs(zDoorEval, yDoor) + 0.006);
      if (k === 0) return [xWsInner, yWs - 0.022, z];
      if (k === 1) return [xWsOuter, yWs + 0.005, z];
      if (k === 2) return [xDoorOuter, yDoor + 0.005, z];
      if (k === 3) return [xDoorOuter, yDoor - 0.020, z];
      return [xWsInner, yWs - 0.022, z];
    });
    const aPillarMesh = new THREE.Mesh(aPillarOuterGeo, showroomBlackMat);
    aPillarMesh.castShadow = true;
    aPillarMesh.receiveShadow = true;
    carRoot.add(aPillarMesh);

    // B. SOLID CLOSED ROOF SIDE HEADER RAIL (properly indexed 4-face rail sealing roof to top of both side windows!)
    const roofHeaderGeo = buildLoftedGrid(22, 4, (iu, iv) => {
      const k = Math.min(4, Math.round(iv * 4));
      const z = THREE.MathUtils.lerp(-0.95, 0.37, iu);
      const zRoof = Math.max(-0.92, Math.min(0.34, z));
      const xRoof = side * evalRoofHalfWidth(zRoof);
      const yRoof = evalRoofY(z) - 0.042;
      if (k === 0) return [xRoof - side * 0.038, yRoof - 0.024, z];
      if (k === 1) return [xRoof - side * 0.006, yRoof + 0.006, z];
      if (k === 2) return [xRoof + side * 0.013, yRoof + 0.002, z];
      if (k === 3) return [xRoof + side * 0.013, yRoof - 0.024, z];
      return [xRoof - side * 0.038, yRoof - 0.024, z];
    });
    const roofHeaderMesh = new THREE.Mesh(roofHeaderGeo, showroomBlackMat);
    roofHeaderMesh.castShadow = true;
    roofHeaderMesh.receiveShadow = true;
    carRoot.add(roofHeaderMesh);

    // Thin flat flush black top weatherstrip hugging roof header outer lip above door windows (zero gap!)
    const topWindowSealGeo = buildLoftedGrid(24, 1, (iu, iv) => {
      const z = THREE.MathUtils.lerp(-0.93, 0.36, iu);
      const zRoof = Math.max(-0.92, Math.min(0.34, z));
      const xRoof = side * (evalRoofHalfWidth(zRoof) + 0.014);
      const yRoof = evalRoofY(z) - 0.042;
      return [xRoof, THREE.MathUtils.lerp(yRoof - 0.023, yRoof + 0.003, iv), z];
    });
    carRoot.add(new THREE.Mesh(topWindowSealGeo, darkTrimMat));

    // C. SOLID CONTOURED B-PILLAR (0mm flush weld from door beltline up to roof header, z in [-0.275, -0.165])
    const bPillarGeo = buildLoftedGrid(4, 14, (iu, iv) => {
      const yFrac = iv;
      const zCenter = -0.22;
      const halfSpan = 0.055;
      const zRing = [zCenter - halfSpan, zCenter + halfSpan, zCenter + halfSpan, zCenter - halfSpan, zCenter - halfSpan][Math.min(4, Math.round(iu * 4))];
      const xOff = [0.011, 0.011, -0.042, -0.042, 0.011][Math.min(4, Math.round(iu * 4))];
      const yBot = evalBeltlineY(zRing) - 0.024;
      const yTop = evalRoofY(zRing) - 0.036;
      const y = THREE.MathUtils.lerp(yBot, yTop, yFrac);
      const xBot = evalHalfWidth(zRing) * 0.920;
      const xTop = evalRoofHalfWidth(zRing) * 1.002;
      const x = side * (THREE.MathUtils.lerp(xBot, xTop, yFrac) + xOff);
      return [x, y, zRing];
    });
    const bPillarMesh = new THREE.Mesh(bPillarGeo, showroomBlackMat);
    bPillarMesh.castShadow = true;
    bPillarMesh.receiveShadow = true;
    carRoot.add(bPillarMesh);

    // D. SOLID BLACK C-PILLAR SAIL PANEL + INNER LINER (joins roof, rear glass, rear quarter & rear window 0mm!)
    const cPillarOuterGeo = buildLoftedGrid(14, 14, (iu, iv) => {
      const zInner = THREE.MathUtils.lerp(-1.46, -0.92, iv);
      const yInner = evalRoofY(zInner) - 0.042 * Math.pow(iv, 0.7);
      // Tucked continuously underneath rear glass outer edge (0.965) from bottom z=-1.46 all the way to roof z=-0.92!
      const xInnerAbs = evalRoofHalfWidth(zInner) * 0.942;
      const [xFront, yFront, zFront] = evalRearWinRearEdgePoint(side, iv);
      const xFrontOut = xFront + side * 0.008;
      return [
        THREE.MathUtils.lerp(side * xInnerAbs, xFrontOut, iu),
        THREE.MathUtils.lerp(yInner, yFront, iu),
        THREE.MathUtils.lerp(zInner, zFront, iu),
      ];
    });
    const cPillarOuter = new THREE.Mesh(cPillarOuterGeo, showroomBlackMat);
    cPillarOuter.castShadow = true;
    cPillarOuter.receiveShadow = true;
    carRoot.add(cPillarOuter);

    // Solid inner C-pillar sail thickness & forward edge jamb closing C-pillar against rear window glass
    const cPillarInnerGeo = buildLoftedGrid(12, 12, (iu, iv) => {
      const zInner = THREE.MathUtils.lerp(-1.46, -0.92, iv);
      const yInner = evalRoofY(zInner) - 0.042 * Math.pow(iv, 0.7) - 0.016;
      const xInnerAbs = evalRoofHalfWidth(zInner) * 0.916 - 0.022;
      const [xFront, yFront, zFront] = evalRearWinRearEdgePoint(side, iv);
      return [
        THREE.MathUtils.lerp(side * xInnerAbs, xFront - side * 0.026, iu),
        THREE.MathUtils.lerp(yInner, yFront - 0.008, iu),
        THREE.MathUtils.lerp(zInner, zFront, iu),
      ];
    });
    carRoot.add(new THREE.Mesh(cPillarInnerGeo, darkDashMat));

    const cPillarFrontJambGeo = buildLoftedGrid(2, 12, (iu, iv) => {
      const [fx, fy, fz] = evalRearWinRearEdgePoint(side, iv);
      return [fx + side * 0.006 - side * (iu * 0.032), fy, fz];
    });
    carRoot.add(new THREE.Mesh(cPillarFrontJambGeo, showroomBlackMat));

    // E. REAR SIDE DOOR WINDOW GLASS — Overlaps cleanly into roof, B-pillar, C-pillar, and door (0.0mm gap!)
    const rearSideGlassGeo = buildLoftedGrid(18, 12, (iu, iv) => {
      const [, yRearEdge, zRearEdge] = evalRearWinRearEdgePoint(side, iv);
      const z = THREE.MathUtils.lerp(zRearEdge - 0.022, -0.195, iu);
      const yFloor = evalBeltlineY(z) - 0.018;
      const yCeil = evalRoofY(Math.max(-0.92, z)) - 0.042;
      const cOffset =
        yRearEdge -
        THREE.MathUtils.lerp(
          evalBeltlineY(zRearEdge) - 0.018,
          evalRoofY(Math.max(-0.92, zRearEdge)) - 0.042,
          iv
        );
      const y = THREE.MathUtils.lerp(yFloor, yCeil, iv) + cOffset * Math.pow(1 - iu, 1.8);
      const x = side * evalSideGlassXAbs(z, y);
      return [x, y, z];
    });
    carRoot.add(new THREE.Mesh(rearSideGlassGeo, glassMat));

    // Continuous 4-edge flush black rubber seal sash around Rear Side Window (zero light leaks!)
    const rearBeltSealGeo = buildLoftedGrid(16, 1, (iu, iv) => {
      const z = THREE.MathUtils.lerp(-1.24, -0.20, iu);
      const y = evalBeltlineY(z) + THREE.MathUtils.lerp(-0.010, 0.012, iv);
      const x = side * (evalHalfWidth(z) * 0.922 + 0.003);
      return [x, y, z];
    });
    carRoot.add(new THREE.Mesh(rearBeltSealGeo, darkTrimMat));

    const rearCSealGeo = buildLoftedGrid(2, 14, (iu, iv) => {
      const [rx, ry, rz] = evalRearWinRearEdgePoint(side, iv);
      return [rx + side * 0.005, ry, rz - iu * 0.022 + 0.006];
    });
    carRoot.add(new THREE.Mesh(rearCSealGeo, darkTrimMat));

    const rearBSealGeo = buildLoftedGrid(2, 12, (iu, iv) => {
      const z = -0.232 + iu * 0.018;
      const yFloor = evalBeltlineY(z) - 0.010;
      const yCeil = evalRoofY(z) - 0.040;
      const y = THREE.MathUtils.lerp(yFloor, yCeil, iv);
      const x = side * (evalSideGlassXAbs(z, y) + 0.005);
      return [x, y, z];
    });
    carRoot.add(new THREE.Mesh(rearBSealGeo, darkTrimMat));
  });

  /* --------------------------------------------------------------------------
     7. FLAT DEFINED REAR BUMPER, LOWER DIFFUSER, STRAIGHT EXHAUSTS,
        LARGE WRAP-AROUND ALTEZZA TAIL LIGHTS, RAISED WING SPOILER & SHARP BADGES
     -------------------------------------------------------------------------- */
  const rearBumper = new THREE.Mesh(buildRearBumperWrap(), showroomBlackMat);
  rearBumper.castShadow = true;
  rearBumper.receiveShadow = true;
  carRoot.add(rearBumper);

  // Clean black rear slam sill inside trunk opening
  const rearSlamApron = new THREE.Mesh(
    new THREE.BoxGeometry(1.10, 0.055, 0.14),
    darkTrimMat
  );
  rearSlamApron.position.set(0, 0.585, -2.18);
  carRoot.add(rearSlamApron);

  // Lower center black diffuser / lip & crisp dark exhaust arch recesses (Photo 2!)
  const centerDiffuser = new THREE.Mesh(
    new THREE.BoxGeometry(0.76, 0.048, 0.06),
    darkTrimMat
  );
  centerDiffuser.position.set(0, 0.244, -2.275);
  carRoot.add(centerDiffuser);

  const lowerLipBar = new THREE.Mesh(
    new THREE.BoxGeometry(0.84, 0.018, 0.045),
    darkTrimMat
  );
  lowerLipBar.position.set(0, 0.226, -2.288);
  carRoot.add(lowerLipBar);

  // Two Straight, Level, Symmetrical Chrome Round Exhaust Tips tucked cleanly Left & Right (Photo 2)
  [-0.47, 0.47].forEach((ex) => {
    const cutoutArch = new THREE.Mesh(
      new THREE.CylinderGeometry(0.072, 0.074, 0.10, 20),
      linerMat
    );
    cutoutArch.rotation.x = Math.PI / 2;
    cutoutArch.position.set(ex, 0.252, -2.24);
    carRoot.add(cutoutArch);

    const tipOuter = new THREE.Mesh(
      new THREE.CylinderGeometry(0.054, 0.052, 0.16, 24),
      chromeMat
    );
    tipOuter.rotation.x = Math.PI / 2;
    tipOuter.position.set(ex, 0.250, -2.255);
    carRoot.add(tipOuter);

    const tipBezel = new THREE.Mesh(
      new THREE.TorusGeometry(0.051, 0.007, 10, 24),
      chromeMat
    );
    tipBezel.position.set(ex, 0.250, -2.333);
    carRoot.add(tipBezel);

    const tipInner = new THREE.Mesh(
      new THREE.CylinderGeometry(0.042, 0.042, 0.04, 18),
      linerMat
    );
    tipInner.rotation.x = Math.PI / 2;
    tipInner.position.set(ex, 0.250, -2.320);
    carRoot.add(tipInner);
  });

  // LARGE WIDE WRAP-AROUND TEARDROP ALTEZZA TAIL LIGHTS (Outer Red + Middle Clear White + Inner Red!)
  ([-1, 1] as const).forEach((side) => {
    const tlPod = new THREE.Group();
    carRoot.add(tlPod);

    // Bright metallic silver/chrome backing housing recessed inside teardrop cutout
    const backing = new THREE.Mesh(buildToothlessTaillightPatch(side, -0.003, 0), reflectorMat);
    backing.renderOrder = 1;
    tlPod.add(backing);

    // Crisp black perimeter seal around full teardrop housing
    const tlSealPts: THREE.Vector3[] = [];
    for (let i = 0; i <= 14; i++) {
      const au = THREE.MathUtils.lerp(0.440, 0.905, i / 14);
      const sp = toothlessTailSpan(au);
      const [bx, by, bz] = evalRearBumperPoint(side * au, sp.vMax);
      const n = evalRearBumperNormal(side * au, sp.vMax);
      tlSealPts.push(new THREE.Vector3(bx + n.x * 0.002, by + n.y * 0.002, bz + n.z * 0.002));
    }
    for (let i = 14; i >= 0; i--) {
      const au = THREE.MathUtils.lerp(0.440, 0.905, i / 14);
      const sp = toothlessTailSpan(au);
      const [bx, by, bz] = evalRearBumperPoint(side * au, sp.vMin);
      const n = evalRearBumperNormal(side * au, sp.vMin);
      tlSealPts.push(new THREE.Vector3(bx + n.x * 0.002, by + n.y * 0.002, bz + n.z * 0.002));
    }
    const sealMesh = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(tlSealPts, true), 40, 0.0045, 8, true),
      darkTrimMat
    );
    sealMesh.renderOrder = 2;
    tlPod.add(sealMesh);

    // 3 Bold Multi-Element Circular Optics facing OUTWARD along surface normal:
    // Inner Red Circle (large) -> Middle Clear/White Circle -> Outer Red Circle (wraps around corner)
    const opticsSpec: ReadonlyArray<{ au: number; radius: number; type: 'red' | 'clear' }> = [
      { au: 0.515, radius: 0.052, type: 'red' },
      { au: 0.655, radius: 0.041, type: 'clear' },
      { au: 0.785, radius: 0.043, type: 'red' },
    ];
    opticsSpec.forEach(({ au, radius, type }) => {
      const sp = toothlessTailSpan(au);
      const [tx, ty, tz] = evalRearBumperPoint(side * au, sp.vCenter);
      const normal = evalRearBumperNormal(side * au, sp.vCenter);

      const lampGrp = new THREE.Group();
      lampGrp.position.set(tx + normal.x * 0.002, ty + normal.y * 0.002, tz + normal.z * 0.002);
      // Orient +Z of lamp group straight OUTWARD along rear fascia normal (fixes backface-culling!)
      lampGrp.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal);

      const chromeRing = new THREE.Mesh(
        new THREE.TorusGeometry(radius, 0.0055, 10, 24),
        chromeMat
      );
      chromeRing.renderOrder = 3;
      lampGrp.add(chromeRing);

      const innerDisc = new THREE.Mesh(
        new THREE.CircleGeometry(radius - 0.003, 22),
        type === 'red' ? tailRoundRedMat : clearLampWhiteMat
      );
      innerDisc.position.z = 0.0015;
      innerDisc.renderOrder = 3;
      lampGrp.add(innerDisc);

      // Subtle chrome jewel bullseye center inside each optic (Mazda 6 Altezza look)
      const jewelDot = new THREE.Mesh(
        new THREE.CircleGeometry(radius * 0.30, 14),
        type === 'red' ? tailRoundRedMat : reflectorMat
      );
      jewelDot.position.z = 0.0025;
      jewelDot.renderOrder = 4;
      lampGrp.add(jewelDot);

      tlPod.add(lampGrp);
    });

    const clearLens = new THREE.Mesh(
      buildToothlessTaillightPatch(side, 0.0045, 0.007),
      headlightClearGlassMat
    );
    clearLens.renderOrder = 5;
    tlPod.add(clearLens);
  });

  // Carpeted Trunk Floor Tub
  const bootTub = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.22, 0.82), carpetMat);
  bootTub.position.set(0, 0.50, -1.84);
  carRoot.add(bootTub);

  // Hinged Flat Smooth Boot Lid (Trunk Deck + Raised Wing Spoiler + Sharp Mazda Logo + Recessed TOOTHLESS Plate)
  const bootPivot = new THREE.Group();
  bootPivot.position.set(0, 0.960, -1.46);
  carRoot.add(bootPivot);

  const bootDeckGeo = buildLoftedGrid(26, 18, (iu, iv) => {
    const u = iu * 2 - 1;
    if (iv <= 0.56) {
      const t = iv / 0.56;
      const [wx, wy, wz] = evalBootDeckWorldPoint(u * 0.996, t);
      return [wx, wy - 0.960, wz + 1.46];
    } else {
      const tDrop = (iv - 0.56) / 0.44;
      const [dropX, dropY, dropZ] = evalBootDropWorldPoint(u * 0.996, tDrop);
      return [dropX, dropY - 0.960, dropZ + 1.46];
    }
  });
  const bootMesh = new THREE.Mesh(bootDeckGeo, showroomBlackMat);
  bootMesh.castShadow = true;
  bootMesh.receiveShadow = true;
  bootPivot.add(bootMesh);

  const bootUnderGeo = buildLoftedGrid(18, 10, (iu, iv) => {
    const u = iu * 2 - 1;
    const [wx, wy, wz] = evalBootDeckWorldPoint(u * 0.96, iv);
    return [wx, wy - 0.022 - 0.960, wz + 1.46];
  });
  bootPivot.add(new THREE.Mesh(bootUnderGeo, darkTrimMat));

  // BIG RAISED BLACK REAR WING SPOILER ON TWO SIDE SUPPORTS + CENTER BRAKE LIGHT (Photo 2!)
  // Sits HIGH (+14.5cm) across whole boot width inside bootPivot with crisp daylight gap under wing!
  const [, wingDeckY, wingDeckZ] = evalBootDeckWorldPoint(0, 0.93);
  const wingBaseY = wingDeckY - 0.960;
  const wingBaseZ = wingDeckZ + 1.46;

  // Sculpted 2D-extruded high wing airfoil cross section swept smoothly across width
  const wingChordProfile: ReadonlyArray<readonly [number, number]> = [
    [0.0, 0.009],   // Leading nose
    [0.032, 0.018], // Top front camber
    [0.075, 0.019], // Top mid
    [0.122, 0.011], // Trailing upper lip
    [0.124, -0.007],// Trailing edge thickness
    [0.070, -0.010],// Underside
    [0.018, -0.006],// Under nose
    [0.0, 0.009],
  ];
  const raisedWingBladeGeo = buildLoftedGrid(34, wingChordProfile.length - 1, (iu, iv) => {
    const u = iu * 2 - 1;
    const au = Math.abs(u);
    const pIdx = Math.min(
      wingChordProfile.length - 1,
      Math.round(iv * (wingChordProfile.length - 1))
    );
    const [chordDist, thickY] = wingChordProfile[pIdx];
    const x = u * 0.555; // Wide across whole boot into tail light inner shoulders
    const archY = 0.145 - au * au * 0.014;
    const sweepBackZ = -au * au * 0.020;
    return [
      x,
      wingBaseY + archY + thickY,
      wingBaseZ + 0.045 - chordDist + sweepBackZ,
    ];
  });
  const raisedWingMesh = new THREE.Mesh(raisedWingBladeGeo, showroomBlackMat);
  raisedWingMesh.castShadow = true;
  raisedWingMesh.receiveShadow = true;
  bootPivot.add(raisedWingMesh);

  // Two strong sculpted black side supports rising directly from boot outer corners up into wing ends!
  ([-1, 1] as const).forEach((side) => {
    const supportGeo = buildLoftedGrid(6, 10, (iu, iv) => {
      const yT = iv; // 0 = seated cleanly on boot lid edge, 1 = welded into wing blade
      const uCorner = side * THREE.MathUtils.lerp(0.80, 0.96, iu);
      const [bx, by, bz] = evalBootDeckWorldPoint(uCorner, 0.92);
      const botX = bx;
      const botY = by - 0.008 - 0.960;
      const botZ = bz + 1.46;

      const uTop = side * THREE.MathUtils.lerp(0.86, 0.99, iu);
      const topX = uTop * 0.548;
      const topY = wingBaseY + (0.145 - Math.abs(uTop) * Math.abs(uTop) * 0.014) + 0.002;
      const topZ = wingBaseZ - 0.018 - Math.abs(uTop) * Math.abs(uTop) * 0.018;

      const zOffset = Math.sin(yT * Math.PI) * -0.014;
      const chordLean = (iu - 0.5) * 0.016;
      return [
        THREE.MathUtils.lerp(botX, topX, yT),
        THREE.MathUtils.lerp(botY, topY, yT),
        THREE.MathUtils.lerp(botZ, topZ, yT) + zOffset + chordLean * 0.25,
      ];
    });
    const supportMesh = new THREE.Mesh(supportGeo, showroomBlackMat);
    supportMesh.castShadow = true;
    supportMesh.receiveShadow = true;
    bootPivot.add(supportMesh);

    // Solid sculpted pylon strut seated squarely over boot outer corner up to wing tip
    const strutCore = new THREE.Mesh(
      new THREE.BoxGeometry(0.054, 0.148, 0.094),
      showroomBlackMat
    );
    strutCore.position.set(side * 0.474, wingBaseY + 0.068, wingBaseZ - 0.022);
    strutCore.rotation.z = -side * 0.26;
    strutCore.rotation.x = -0.16;
    strutCore.castShadow = true;
    bootPivot.add(strutCore);

    // Flush outer endcap closing wing blade tip cleanly
    const tipCap = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.032, 0.124), showroomBlackMat);
    tipCap.position.set(side * 0.550, wingBaseY + 0.132, wingBaseZ - 0.036);
    tipCap.rotation.y = side * 0.14;
    bootPivot.add(tipCap);
  });

  // Prominent Center Red Brake Light Strip inset along middle trailing edge of raised wing (Photo 2!)
  const wingBrakeStrip = new THREE.Mesh(
    new THREE.BoxGeometry(0.34, 0.015, 0.018),
    tailRoundRedMat
  );
  wingBrakeStrip.position.set(0, wingBaseY + 0.146, wingBaseZ - 0.078);
  bootPivot.add(wingBrakeStrip);

  // LARGE, SHARP CHROME MAZDA FLYING-M EMBLEM centered ABOVE plate (Photo 2!)
  const [embWx, embWy, embWz] = evalBootDropWorldPoint(0, 0.20);
  const rearEmblemGroup = new THREE.Group();
  rearEmblemGroup.position.set(embWx, embWy - 0.960, embWz + 1.46 - 0.010);
  // Orient +Z outward/rearward (-Z) so emblem geometry isn't mirrored or back-culled
  rearEmblemGroup.rotation.y = Math.PI;

  // Glossy black medallion base so bright polished chrome emblem pops crisply!
  const medallionBack = new THREE.Mesh(
    new THREE.CylinderGeometry(0.056, 0.056, 0.006, 28),
    darkTrimMat
  );
  medallionBack.rotation.x = Math.PI / 2;
  medallionBack.scale.set(1.22, 0.96, 1.0);
  rearEmblemGroup.add(medallionBack);

  const rearMazdaRing = new THREE.Mesh(new THREE.TorusGeometry(0.058, 0.0085, 12, 32), chromeMat);
  rearMazdaRing.scale.set(1.22, 0.96, 0.85);
  rearMazdaRing.position.z = 0.004;
  rearEmblemGroup.add(rearMazdaRing);

  // True upright Mazda Flying-M gullwings sloping DOWNWARD into crisp center V!
  [-1, 1].forEach((s) => {
    const outerWing = new THREE.Mesh(new THREE.CapsuleGeometry(0.0052, 0.034, 6, 10), chromeMat);
    outerWing.position.set(s * 0.045, 0.004, 0.006);
    outerWing.rotation.z = s * 0.34;
    rearEmblemGroup.add(outerWing);

    const innerV = new THREE.Mesh(new THREE.CapsuleGeometry(0.0052, 0.044, 6, 10), chromeMat);
    innerV.position.set(s * 0.019, 0.005, 0.006);
    innerV.rotation.z = -s * 0.78;
    rearEmblemGroup.add(innerV);
  });
  bootPivot.add(rearEmblemGroup);

  // Rectangular License Plate Recess Pocket + Bright "TOOTHLESS" Plate ONLY (Photo 2!)
  const [rPlX, rPlY, rPlZ] = evalBootDropWorldPoint(0, 0.62);
  const plateRecessFrame = new THREE.Mesh(
    new THREE.BoxGeometry(0.450, 0.138, 0.016),
    linerMat
  );
  plateRecessFrame.position.set(rPlX, rPlY - 0.960, rPlZ + 1.46 - 0.006);
  bootPivot.add(plateRecessFrame);

  const [, frontPlY, frontPlZ] = evalFrontBumperPoint(0, 0.42);
  const { rearPlate } = attachToothlessPlatesToVehicle(
    carRoot,
    [0, frontPlY, frontPlZ + 0.016],
    [0, 0, 0],
    { width: 0.405, height: 0.112 }
  );
  carRoot.remove(rearPlate);
  rearPlate.position.set(rPlX, rPlY - 0.960, rPlZ + 1.46 - 0.014);
  rearPlate.rotation.y = Math.PI;
  bootPivot.add(rearPlate);

  // Crisp "mazda 6" small silver chrome badge BOTTOM-LEFT of boot (+X = screen-left from rear, Photo 2!)
  const [bgWx, bgWy, bgWz] = evalBootDropWorldPoint(0.72, 0.78);
  const badgeTex = trackTex(createMazda6BadgeTexture());
  const mazda6Badge = new THREE.Mesh(
    new THREE.PlaneGeometry(0.148, 0.036),
    new THREE.MeshBasicMaterial({ map: badgeTex, transparent: true })
  );
  mazda6Badge.rotation.y = Math.PI;
  mazda6Badge.position.set(bgWx, bgWy - 0.960, bgWz + 1.46 - 0.012);
  bootPivot.add(mazda6Badge);

  /* --------------------------------------------------------------------------
     8. ACCURATE 1ST-GEN MAZDA 6 (GG) LEFT-HAND DRIVE INTERIOR
        - Dark Charcoal Floor, Center Tunnel, Black Mats & Driver Footwell Pedals
        - Sculpted Curved Dark Dashboard, 3-Pod Gauges, Titanium Center Stack
        - Attached Black 3-Spoke Mazda Steering Wheel + Stalks
        - Center Console: Automatic Shifter, Cup Holders, Handbrake & Armrest
        - Warm Beige Front Buckets + Seatbelts + Full 60/40 Rear Bench + Visors/Mirror
     -------------------------------------------------------------------------- */
  // A. Full Dark Grey / Black Cabin Carpet, Transmission Tunnel, Black Floor Mats & Pedals
  const cabinCarpet = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.025, 1.88), carpetMat);
  cabinCarpet.position.set(0, 0.242, -0.22);
  carRoot.add(cabinCarpet);

  const centerTunnel = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.095, 1.78), carpetMat);
  centerTunnel.position.set(0, 0.285, -0.20);
  carRoot.add(centerTunnel);

  // 4 Black Ribbed Floor Mats (Front & Rear Footwells)
  [
    { x: 0.35, z: 0.34, w: 0.40, l: 0.46 },
    { x: -0.35, z: 0.34, w: 0.40, l: 0.46 },
    { x: 0.35, z: -0.44, w: 0.38, l: 0.36 },
    { x: -0.35, z: -0.44, w: 0.38, l: 0.36 },
  ].forEach((m) => {
    const matTrim = new THREE.Mesh(new THREE.BoxGeometry(m.w + 0.016, 0.008, m.l + 0.016), darkDashMat);
    matTrim.position.set(m.x, 0.256, m.z);
    carRoot.add(matTrim);
    const matCore = new THREE.Mesh(new THREE.BoxGeometry(m.w, 0.011, m.l), linerMat);
    matCore.position.set(m.x, 0.259, m.z);
    carRoot.add(matCore);
  });

  // LHD Driver Footwell Pedals (Left side +X: Dead Pedal, Wide Brake, Slim Accelerator)
  const deadPedal = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.11, 0.022), darkDashMat);
  deadPedal.position.set(0.45, 0.33, 0.59);
  deadPedal.rotation.x = -0.58;
  carRoot.add(deadPedal);

  const brakeArm = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.11, 0.016), chromeMat);
  brakeArm.position.set(0.31, 0.38, 0.58);
  brakeArm.rotation.x = 0.32;
  carRoot.add(brakeArm);
  const brakePad = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.052, 0.018), linerMat);
  brakePad.position.set(0.31, 0.335, 0.565);
  brakePad.rotation.x = -0.42;
  carRoot.add(brakePad);

  const gasArm = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.10, 0.012), chromeMat);
  gasArm.position.set(0.215, 0.36, 0.60);
  gasArm.rotation.x = 0.35;
  carRoot.add(gasArm);
  const gasPad = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.095, 0.016), linerMat);
  gasPad.position.set(0.215, 0.32, 0.585);
  gasPad.rotation.x = -0.55;
  carRoot.add(gasPad);

  // B. Full Curved Dark Grey / Black Mazda 6 GG Dashboard (door-to-door up to windshield base)
  const dashUpperGeo = buildLoftedGrid(24, 10, (iu, iv) => {
    const u = iu * 2 - 1;
    const x = u * 0.715;
    const frontZ = 0.74 - u * u * 0.065;
    const backZ = 0.455 - Math.exp(-Math.pow(u / 0.24, 2)) * 0.025 + u * u * 0.030;
    const z = THREE.MathUtils.lerp(backZ, frontZ, iv);
    const crownY = 0.878 - u * u * 0.048 - iv * 0.028;
    const driverHood = u > 0.15 && u < 0.72
      ? Math.sin(THREE.MathUtils.clamp((u - 0.15) / 0.57, 0, 1) * Math.PI) * 0.038 * (1 - iv * 0.6)
      : 0;
    return [x, crownY + driverHood, z];
  });
  carRoot.add(new THREE.Mesh(dashUpperGeo, darkDashMat));

  // Solid front cabin firewall bulkhead sealing floor-to-cowl and door-to-door (zero hollow see-through!)
  const firewallBulkhead = new THREE.Mesh(new THREE.BoxGeometry(1.50, 0.68, 0.08), linerMat);
  firewallBulkhead.position.set(0, 0.56, 0.74);
  carRoot.add(firewallBulkhead);

  // Full solid dashboard body closing tightly to upper cowl, firewall, center console & both A-pillars/doors
  const dashBody = new THREE.Mesh(new THREE.BoxGeometry(1.46, 0.30, 0.34), darkDashMat);
  dashBody.position.set(0, 0.70, 0.60);
  carRoot.add(dashBody);

  const lowerDashFootTrim = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.24, 0.24), linerMat);
  lowerDashFootTrim.position.set(0, 0.48, 0.62);
  carRoot.add(lowerDashFootTrim);

  // Left & Right solid dashboard outer side cheeks sealing cleanly to doors/A-pillars
  [-0.71, 0.71].forEach((dx) => {
    const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.56, 0.30), darkDashMat);
    cheek.position.set(dx, 0.59, 0.59);
    carRoot.add(cheek);
  });

  // Subtle matte titanium dash accent trim strip + Passenger Glove Box (Right side -X)
  const passengerAccent = new THREE.Mesh(new THREE.BoxGeometry(0.50, 0.016, 0.018), titaniumTrimMat);
  passengerAccent.position.set(-0.39, 0.765, 0.448);
  carRoot.add(passengerAccent);

  const gloveBoxRecess = new THREE.Mesh(new THREE.BoxGeometry(0.39, 0.168, 0.018), linerMat);
  gloveBoxRecess.position.set(-0.37, 0.648, 0.444);
  carRoot.add(gloveBoxRecess);
  const gloveBoxLid = new THREE.Mesh(new THREE.BoxGeometry(0.372, 0.152, 0.016), doorPanelMat);
  gloveBoxLid.position.set(-0.37, 0.648, 0.439);
  carRoot.add(gloveBoxLid);
  const gloveLatch = new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.018, 0.014), titaniumTrimMat);
  gloveLatch.position.set(-0.23, 0.70, 0.430);
  carRoot.add(gloveLatch);

  // Round Outer Aircraft-Style Air Vents (Driver Outer +X & Passenger Outer -X)
  [-0.575, 0.575].forEach((vx) => {
    const ventGrp = new THREE.Group();
    ventGrp.position.set(vx, 0.805, 0.452);
    ventGrp.rotation.y = Math.sign(vx) * -0.18;
    const bez = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.0055, 8, 20), titaniumTrimMat);
    ventGrp.add(bez);
    const core = new THREE.Mesh(new THREE.CircleGeometry(0.032, 16), linerMat);
    core.rotation.y = Math.PI;
    core.position.z = -0.002;
    ventGrp.add(core);
    carRoot.add(ventGrp);
  });

  // Top Center Amber Clock / HVAC Strip Pod in upper dash cowl
  const topClockPod = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.042, 0.08), darkDashMat);
  topClockPod.position.set(0, 0.882, 0.472);
  carRoot.add(topClockPod);
  const topClockGlass = new THREE.Mesh(
    new THREE.PlaneGeometry(0.145, 0.024),
    new THREE.MeshBasicMaterial({ color: 0xf97316 })
  );
  topClockGlass.rotation.y = Math.PI;
  topClockGlass.position.set(0, 0.882, 0.430);
  carRoot.add(topClockGlass);

  // Driver Side (LHD, +X) 3-Pod Analog Instrument Binnacle & Cluster Texture (2 Round Dials + Center LCD)
  const binnacleHood = new THREE.Mesh(new THREE.CapsuleGeometry(0.095, 0.16, 8, 14), darkDashMat);
  binnacleHood.rotation.z = Math.PI / 2;
  binnacleHood.scale.set(0.68, 1.0, 0.95);
  binnacleHood.position.set(0.34, 0.882, 0.465);
  carRoot.add(binnacleHood);

  const gaugeTex = trackTex(createMazda6GaugeClusterTexture());
  const gaugePlane = new THREE.Mesh(
    new THREE.PlaneGeometry(0.255, 0.095),
    new THREE.MeshBasicMaterial({ map: gaugeTex })
  );
  gaugePlane.rotation.y = Math.PI;
  gaugePlane.position.set(0.34, 0.855, 0.436);
  carRoot.add(gaugePlane);

  // Signature 1st-Gen Mazda 6 Titanium-Silver Waterfall Center Audio & Climate Stack
  const centerStackGrp = new THREE.Group();
  centerStackGrp.position.set(0, 0.675, 0.415);
  centerStackGrp.rotation.x = 0.24; // Slopes cleanly downward & rearward into console!
  const stackHousing = new THREE.Mesh(new THREE.BoxGeometry(0.236, 0.375, 0.085), darkDashMat);
  centerStackGrp.add(stackHousing);
  const stackTex = trackTex(createMazda6CenterStackTexture());
  const stackFace = new THREE.Mesh(
    new THREE.PlaneGeometry(0.214, 0.352),
    new THREE.MeshStandardMaterial({ map: stackTex, roughness: 0.38, metalness: 0.45 })
  );
  stackFace.rotation.y = Math.PI;
  stackFace.position.z = -0.044;
  centerStackGrp.add(stackFace);
  // Tactile 3D Chrome/Titanium Rotary Dials protruding on center stack!
  [-0.056, 0, 0.056].forEach((dx) => {
    const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.019, 0.018, 16), titaniumTrimMat);
    dial.rotation.x = Math.PI / 2;
    dial.position.set(dx, -0.092, -0.050);
    centerStackGrp.add(dial);
  });
  carRoot.add(centerStackGrp);

  // C. LHD Black 3-Spoke Mazda Steering Wheel + Column Angled DOWN/FORWARD Firmly INTO Solid Dashboard (+X = driver)
  const wheelGroup = new THREE.Group();
  wheelGroup.position.set(0.34, 0.778, 0.285);
  wheelGroup.rotation.x = 0.26; // Positive X tilts column (+Z) DOWN into dashBody & wheel face UP toward driver!

  // Solid steering column sleeve extending firmly into dashBody (z ≈ 0.58, y ≈ 0.70)
  const colShroud = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.048, 0.31, 14), darkDashMat);
  colShroud.rotation.x = Math.PI / 2;
  colShroud.position.z = 0.155;
  wheelGroup.add(colShroud);

  [-1, 1].forEach((st) => {
    const stalk = new THREE.Mesh(new THREE.CapsuleGeometry(0.007, 0.072, 4, 8), linerMat);
    stalk.rotation.z = Math.PI / 2 - st * 0.14;
    stalk.position.set(st * 0.072, 0.012, 0.052);
    wheelGroup.add(stalk);
  });

  // Compact ergonomic leather outer rim
  const steeringRim = new THREE.Mesh(new THREE.TorusGeometry(0.138, 0.017, 12, 32), doorPanelMat);
  wheelGroup.add(steeringRim);

  // Sculpted center airbag horn pad + 3 sporty spokes with silver inlays
  const steeringBoss = new THREE.Mesh(new THREE.CylinderGeometry(0.054, 0.062, 0.042, 20), darkDashMat);
  steeringBoss.rotation.x = Math.PI / 2;
  wheelGroup.add(steeringBoss);

  [
    { x: -0.088, y: 0.008, rz: -0.10, w: 0.115 },
    { x: 0.088, y: 0.008, rz: 0.10, w: 0.115 },
    { x: 0, y: -0.086, rz: Math.PI / 2, w: 0.110 },
  ].forEach((sp, idx) => {
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(sp.w, 0.028, 0.018), darkDashMat);
    spoke.position.set(sp.x, sp.y, -0.004);
    spoke.rotation.z = sp.rz;
    wheelGroup.add(spoke);

    const accent = new THREE.Mesh(
      new THREE.BoxGeometry(sp.w * 0.72, 0.014, 0.008),
      titaniumTrimMat
    );
    accent.position.set(sp.x, sp.y, -0.012);
    accent.rotation.z = sp.rz;
    wheelGroup.add(accent);

    if (idx < 2) {
      const btnPod = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.024, 0.012), linerMat);
      btnPod.position.set(sp.x * 0.85, sp.y + 0.004, -0.016);
      wheelGroup.add(btnPod);
    }
  });

  // Chrome Mazda Flying-M oval badge centered on steering wheel horn pad facing driver (-Z)
  const wheelEmblem = new THREE.Group();
  wheelEmblem.position.set(0, 0.003, -0.023);
  wheelEmblem.rotation.y = Math.PI;
  const weRing = new THREE.Mesh(new THREE.TorusGeometry(0.019, 0.0028, 8, 20), chromeMat);
  weRing.scale.set(1.22, 0.94, 0.8);
  wheelEmblem.add(weRing);
  [-1, 1].forEach((s) => {
    const wV = new THREE.Mesh(new THREE.CapsuleGeometry(0.0018, 0.014, 4, 6), chromeMat);
    wV.position.set(s * 0.006, 0.002, 0.001);
    wV.rotation.z = -s * 0.78;
    wheelEmblem.add(wV);
  });
  wheelGroup.add(wheelEmblem);
  carRoot.add(wheelGroup);

  // Solid dash-mounted steering column collar boot + lower steel support bracket anchoring column to dash/firewall
  const columnDashCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.072, 0.075, 16), linerMat);
  columnDashCollar.rotation.x = Math.PI / 2 + 0.26;
  columnDashCollar.position.set(0.34, 0.736, 0.440);
  carRoot.add(columnDashCollar);

  const columnSupportBracket = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.20, 0.095), darkDashMat);
  columnSupportBracket.position.set(0.34, 0.625, 0.495);
  carRoot.add(columnSupportBracket);

  // D. Center Console Between Front Seats (Automatic Shifter, Handbrake, Cup Holders, Armrest Box)
  const centerConsoleBase = new THREE.Mesh(new THREE.BoxGeometry(0.225, 0.225, 0.82), darkDashMat);
  centerConsoleBase.position.set(0, 0.395, 0.02);
  carRoot.add(centerConsoleBase);

  // Automatic Gear Shift Gate Surround + PRND Gate + Stalk + Leather/Chrome Knob
  const shifterBezel = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.018, 0.195), titaniumTrimMat);
  shifterBezel.position.set(0, 0.512, 0.235);
  carRoot.add(shifterBezel);
  const shifterGate = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.020, 0.155), linerMat);
  shifterGate.position.set(0, 0.515, 0.235);
  carRoot.add(shifterGate);
  const shifterStalk = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.012, 0.105, 10), chromeMat);
  shifterStalk.position.set(0, 0.565, 0.225);
  shifterStalk.rotation.x = 0.14;
  carRoot.add(shifterStalk);
  const shifterKnob = new THREE.Mesh(new THREE.CapsuleGeometry(0.020, 0.038, 6, 12), doorPanelMat);
  shifterKnob.rotation.z = Math.PI / 2;
  shifterKnob.position.set(0, 0.622, 0.215);
  carRoot.add(shifterKnob);
  const shifterCap = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.018, 0.024), titaniumTrimMat);
  shifterCap.position.set(0, 0.628, 0.215);
  carRoot.add(shifterCap);

  // Dual Recessed Cup Holders behind shifter
  [0.085, 0.005].forEach((cz) => {
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.0045, 8, 20), titaniumTrimMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.set(-0.025, 0.510, cz);
    carRoot.add(rim);
    const well = new THREE.Mesh(new THREE.CylinderGeometry(0.033, 0.031, 0.028, 18), linerMat);
    well.position.set(-0.025, 0.498, cz);
    carRoot.add(well);
  });

  // Handbrake / Parking Brake Lever along Driver Side (+X) of Console
  const handbrakeGroup = new THREE.Group();
  handbrakeGroup.position.set(0.072, 0.515, 0.01);
  handbrakeGroup.rotation.x = 0.26;
  const hbBoot = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.044, 0.14), linerMat);
  hbBoot.position.z = -0.02;
  handbrakeGroup.add(hbBoot);
  const hbGrip = new THREE.Mesh(new THREE.CapsuleGeometry(0.014, 0.135, 6, 10), doorPanelMat);
  hbGrip.rotation.x = Math.PI / 2;
  hbGrip.position.set(0, 0.022, 0.055);
  handbrakeGroup.add(hbGrip);
  const hbBtn = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.016, 10), chromeMat);
  hbBtn.rotation.x = Math.PI / 2;
  hbBtn.position.set(0, 0.022, 0.138);
  handbrakeGroup.add(hbBtn);
  carRoot.add(handbrakeGroup);

  // Padded Center Armrest Console Storage Box
  const armrestBase = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.075, 0.32), darkDashMat);
  armrestBase.position.set(0, 0.515, -0.22);
  carRoot.add(armrestBase);
  const armrestPad = new THREE.Mesh(new THREE.CapsuleGeometry(0.095, 0.22, 6, 12), doorPanelMat);
  armrestPad.rotation.x = Math.PI / 2;
  armrestPad.scale.set(1.05, 1.0, 0.32);
  armrestPad.position.set(0, 0.556, -0.22);
  carRoot.add(armrestPad);
  const armrestLatch = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.014, 0.014), chromeMat);
  armrestLatch.position.set(0, 0.542, -0.055);
  carRoot.add(armrestLatch);

  // E. Front Contoured Beige Fabric Seats (grounded solidly on carpet rails!) + Seatbelts + 60/40 Rear Bench
  [-0.35, 0.35].forEach((sx) => {
    const fSeat = buildSculptedCreamSeat(creamInteriorMat, creamBolsterMat, darkDashMat, chromeMat);
    fSeat.position.set(sx, 0.272, -0.05);
    carRoot.add(fSeat);

    // Shoulder Seatbelt Strap anchored on B-pillar & Receiver Buckle beside Console
    const side = Math.sign(sx);
    const beltCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.65, 0.90, -0.21),
      new THREE.Vector3(sx + side * 0.14, 0.78, -0.18),
      new THREE.Vector3(sx + side * 0.04, 0.56, -0.06),
      new THREE.Vector3(sx - side * 0.17, 0.41, -0.04),
    ]);
    const beltStrap = new THREE.Mesh(
      new THREE.TubeGeometry(beltCurve, 14, 0.010, 6, false),
      linerMat
    );
    carRoot.add(beltStrap);

    const buckleStem = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.070, 0.036), linerMat);
    buckleStem.position.set(sx - side * 0.20, 0.38, -0.05);
    carRoot.add(buckleStem);
    const buckleBtn = new THREE.Mesh(
      new THREE.BoxGeometry(0.016, 0.016, 0.020),
      new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.4 })
    );
    buckleBtn.position.set(sx - side * 0.20, 0.420, -0.05);
    carRoot.add(buckleBtn);
  });

  // Full 60/40 Split Contoured Rear Bench Seat (with plinth anchored solidly on carpet!)
  const rearBench = buildMazda6RearBenchSeat(creamInteriorMat, creamBolsterMat, darkDashMat, chromeMat);
  rearBench.position.set(0, 0.278, -0.78);
  carRoot.add(rearBench);

  // Dark Charcoal Rear Parcel Shelf + Raised 3rd Brake Light Pod behind rear headrests
  const rearParcelShelf = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.042, 0.34), darkDashMat);
  rearParcelShelf.position.set(0, 0.885, -1.24);
  carRoot.add(rearParcelShelf);
  const rearHighStopPod = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.038, 0.085), linerMat);
  rearHighStopPod.position.set(0, 0.922, -1.34);
  carRoot.add(rearHighStopPod);

  // F. Sun Visors (INSIDE cabin under roof, folded flat up against headliner on hinge pins — NONE outside!), Overhead Dome Light, Rear-View Mirror & Hanging Air Freshener
  [-0.31, 0.31].forEach((vx) => {
    const visorGroup = new THREE.Group();
    // Hinge sits inside roof front header (z=0.305, well behind windshield z=0.34!)
    visorGroup.position.set(vx, 1.356, 0.305);
    // Folded up flat against dark headliner ceiling slope (never hanging down, never above glass!)
    visorGroup.rotation.x = 0.08;

    // Small roof-liner hinge bracket pin + outer clip
    const hingePin = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0045, 0.024, 8), darkDashMat);
    hingePin.rotation.z = Math.PI / 2;
    hingePin.position.set(-Math.sign(vx) * 0.095, 0.007, 0.004);
    visorGroup.add(hingePin);

    const visorBlade = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.011, 0.105), doorPanelMat);
    visorBlade.position.set(0, -0.002, -0.056);
    visorGroup.add(visorBlade);

    carRoot.add(visorGroup);
  });

  const domeHousing = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.026, 0.11), doorPanelMat);
  domeHousing.position.set(0, 1.385, 0.12);
  carRoot.add(domeHousing);
  const domeLens = new THREE.Mesh(
    new THREE.BoxGeometry(0.115, 0.014, 0.068),
    new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: 0xfde68a,
      emissiveIntensity: 0.45,
      roughness: 0.3,
    })
  );
  domeLens.position.set(0, 1.376, 0.12);
  carRoot.add(domeLens);

  // Interior rearview mirror mounted strictly INSIDE upper windshield (glass at u=0, iv=0.16 is y=1.323, z=0.429)
  const mirrorMountBtn = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.008, 12), darkDashMat);
  mirrorMountBtn.position.set(0, 1.312, 0.415);
  mirrorMountBtn.rotation.x = 0.62;
  carRoot.add(mirrorMountBtn);

  const mirrorStart = new THREE.Vector3(0, 1.310, 0.413);
  const mirrorEnd = new THREE.Vector3(0, 1.258, 0.390);
  const mirrorDir = new THREE.Vector3().subVectors(mirrorEnd, mirrorStart);
  const mirrorStalk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.006, 0.008, mirrorDir.length(), 8),
    darkDashMat
  );
  mirrorStalk.position.copy(mirrorStart).addScaledVector(mirrorDir, 0.5);
  mirrorStalk.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), mirrorDir.clone().normalize());
  carRoot.add(mirrorStalk);

  const rvMirror = new THREE.Mesh(new THREE.CapsuleGeometry(0.022, 0.132, 6, 10), darkDashMat);
  rvMirror.rotation.z = Math.PI / 2;
  rvMirror.position.set(0, 1.254, 0.388);
  carRoot.add(rvMirror);
  const rvGlass = new THREE.Mesh(new THREE.PlaneGeometry(0.146, 0.034), reflectorMat);
  rvGlass.rotation.y = Math.PI;
  rvGlass.position.set(0, 1.254, 0.365);
  carRoot.add(rvGlass);

  /* --------------------------------------------------------------------------
     9. HINGED SMOOTH FRONT DOORS WITH WHITE HANDLES, DARK DOOR CARDS & MIRRORS
     -------------------------------------------------------------------------- */
  const buildFrontDoor = (side: -1 | 1) => {
    const hingeZ = 0.76;
    const [hingeX] = evalSidePointAtY(side, hingeZ, evalBeltlineY(hingeZ));
    const pivot = new THREE.Group();
    pivot.position.set(hingeX, 0, hingeZ);

    const doorGeo = buildCurvedSidePanel(side, -0.22, hingeZ, 22, 14);
    doorGeo.translate(-hingeX, 0, -hingeZ);
    const doorSkin = new THREE.Mesh(doorGeo, showroomBlackMat);
    doorSkin.castShadow = true;
    doorSkin.receiveShadow = true;
    pivot.add(doorSkin);

    // Side rubbing strip matching rear door height continuously!
    const [drx1] = evalSidePointAtY(side, hingeZ - 0.04, 0.47);
    const [drx2] = evalSidePointAtY(side, -0.20, 0.48);
    const dRubCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(drx1 - hingeX + side * 0.002, 0.47, -0.04),
      new THREE.Vector3(drx2 - hingeX + side * 0.002, 0.48, -0.96),
    ]);
    pivot.add(new THREE.Mesh(new THREE.TubeGeometry(dRubCurve, 10, 0.010, 6, false), darkTrimMat));

    // SIGNATURE WHITE FRONT DOOR HANDLE flush & normal-aligned (Photo 3!)
    const hZ = -0.82;
    const hWorldZ = hingeZ + hZ;
    const hY = evalBeltlineY(hWorldZ) - 0.145;
    const [fHandleWx] = evalSidePointAtY(side, hWorldZ, hY);
    const fHandleN = evalSideNormalAtY(side, hWorldZ, hY);
    const whiteHandleGrp = new THREE.Group();
    whiteHandleGrp.position.set(
      fHandleWx - hingeX + fHandleN.x * 0.006,
      hY + fHandleN.y * 0.006,
      hZ + fHandleN.z * 0.006
    );
    whiteHandleGrp.quaternion.setFromUnitVectors(new THREE.Vector3(side, 0, 0), fHandleN);
    const whiteHandle = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.012, 0.125, 6, 12),
      whiteAccentMat
    );
    whiteHandle.rotation.x = Math.PI / 2;
    whiteHandle.scale.set(0.65, 1, 1);
    whiteHandleGrp.add(whiteHandle);
    pivot.add(whiteHandleGrp);

    // Contoured Dark Grey Front Door Panel (Armrest + Window Switches + Chrome Handle + Speaker!)
    const frontDoorCard = buildDarkGreyDoorCard(
      side,
      0.86,
      doorPanelMat,
      darkDashMat,
      linerMat,
      chromeMat,
      true
    );
    frontDoorCard.position.set(-side * 0.055, 0.55, -0.49);
    pivot.add(frontDoorCard);

    // Sealed Front Door Window Glass — Smooth single-slope cabin plane overlapping A-pillar, roof header, B-pillar & door (0mm gap!)
    const dGlassGeo = buildLoftedGrid(20, 12, (iu, iv) => {
      const zWorld = THREE.MathUtils.lerp(-0.205, 0.842, iu);
      const yFloor = evalBeltlineY(zWorld) - 0.018;
      const yCeil = Math.max(yFloor + 0.004, evalRoofY(Math.min(0.84, Math.max(-0.92, zWorld))) - 0.042);
      const y = THREE.MathUtils.lerp(yFloor, yCeil, iv);
      const xWorld = side * evalSideGlassXAbs(zWorld, y);
      return [xWorld - hingeX, y, zWorld - hingeZ];
    });
    pivot.add(new THREE.Mesh(dGlassGeo, glassMat));

    // Flush black door beltline weatherstrip + full 3-edge upper window sash frame (moves cleanly with open door!)
    const fBeltSealGeo = buildLoftedGrid(16, 1, (iu, iv) => {
      const zWorld = THREE.MathUtils.lerp(-0.205, 0.84, iu);
      const y = evalBeltlineY(zWorld) + THREE.MathUtils.lerp(-0.010, 0.012, iv);
      const xWorld = side * (evalHalfWidth(zWorld) * 0.922 + 0.003);
      return [xWorld - hingeX, y, zWorld - hingeZ];
    });
    pivot.add(new THREE.Mesh(fBeltSealGeo, darkTrimMat));

    const fTopFrameGeo = buildLoftedGrid(16, 1, (iu, iv) => {
      const zWorld = THREE.MathUtils.lerp(-0.205, 0.35, iu);
      const yBase = evalRoofY(zWorld) - 0.042;
      const xWorld = side * (evalSideGlassXAbs(zWorld, yBase) + 0.006);
      return [xWorld - hingeX, yBase + THREE.MathUtils.lerp(-0.018, 0.003, iv), zWorld - hingeZ];
    });
    pivot.add(new THREE.Mesh(fTopFrameGeo, darkTrimMat));

    const fAFrameGeo = buildLoftedGrid(2, 14, (iu, iv) => {
      const [, ay, az] = evalAPillarEdgePoint(side, iv);
      const ax = side * evalSideGlassXAbs(az, ay);
      return [ax + side * 0.005 - hingeX, ay, az - iu * 0.018 + 0.008 - hingeZ];
    });
    pivot.add(new THREE.Mesh(fAFrameGeo, darkTrimMat));

    const fRearFrameGeo = buildLoftedGrid(2, 12, (iu, iv) => {
      const zWorld = -0.226 + iu * 0.022;
      const yFloor = evalBeltlineY(zWorld) - 0.010;
      const yCeil = evalRoofY(zWorld) - 0.040;
      const y = THREE.MathUtils.lerp(yFloor, yCeil, iv);
      const xWorld = side * (evalSideGlassXAbs(zWorld, y) + 0.005);
      return [xWorld - hingeX, y, zWorld - hingeZ];
    });
    pivot.add(new THREE.Mesh(fRearFrameGeo, darkTrimMat));

    const mirrorStalk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.015, 0.022, 0.08, 8),
      darkTrimMat
    );
    mirrorStalk.rotation.z = side * 0.88;
    mirrorStalk.position.set(side * 0.055, 0.88, -0.14);
    pivot.add(mirrorStalk);

    const mirrorHousing = new THREE.Mesh(
      new THREE.SphereGeometry(0.068, 16, 12),
      showroomBlackMat
    );
    mirrorHousing.scale.set(1.22, 0.76, 1.48);
    mirrorHousing.position.set(side * 0.125, 0.915, -0.18);
    mirrorHousing.castShadow = true;
    pivot.add(mirrorHousing);

    const hit = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.78, 1.04),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hit.position.set(side * 0.04, 0.74, -0.49);
    hit.userData = { action: 'car-door', side: side === 1 ? 'right' : 'left', carId: 'toothless' };
    pivot.add(hit);

    return { pivot, hit };
  };

  const leftFront = buildFrontDoor(-1);
  const rightFront = buildFrontDoor(1);
  const leftDoorPivot = leftFront.pivot;
  const rightDoorPivot = rightFront.pivot;
  const leftDoorHit = leftFront.hit;
  const rightDoorHit = rightFront.hit;
  carRoot.add(leftDoorPivot);
  carRoot.add(rightDoorPivot);

  /* --------------------------------------------------------------------------
     10. CLEAN SILVER 5-SPOKE ALLOY RIMS + LATHE CURVED TYRES (Photo 3!)
     -------------------------------------------------------------------------- */
  const tireGeo = createCurvedTireGeometry(WHEEL_RADIUS, 0.22);
  const spokeShape = new THREE.Shape();
  spokeShape.moveTo(-0.024, 0.045);
  spokeShape.lineTo(0.024, 0.045);
  spokeShape.lineTo(0.017, 0.215);
  spokeShape.lineTo(-0.017, 0.215);
  spokeShape.closePath();
  const spokeGeo = new THREE.ExtrudeGeometry(spokeShape, {
    depth: 0.018,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.004,
    bevelSegments: 2,
  });
  spokeGeo.rotateY(Math.PI / 2);

  [
    [-0.785, WHEEL_RADIUS, FRONT_AXLE_Z],
    [0.785, WHEEL_RADIUS, FRONT_AXLE_Z],
    [-0.785, WHEEL_RADIUS, REAR_AXLE_Z],
    [0.785, WHEEL_RADIUS, REAR_AXLE_Z],
  ].forEach(([wx, wy, wz]) => {
    const wGroup = new THREE.Group();
    wGroup.position.set(wx, wy, wz);
    const sign = wx > 0 ? 1 : -1;

    const tire = new THREE.Mesh(tireGeo, tireMat);
    tire.castShadow = true;
    tire.receiveShadow = true;
    wGroup.add(tire);

    const outerLip = new THREE.Mesh(new THREE.TorusGeometry(0.224, 0.018, 10, 28), silverRimMat);
    outerLip.rotation.y = Math.PI / 2;
    outerLip.position.x = sign * 0.104;
    wGroup.add(outerLip);

    const innerBarrel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.212, 0.212, 0.18, 24),
      darkTrimMat
    );
    innerBarrel.rotation.z = Math.PI / 2;
    wGroup.add(innerBarrel);

    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.158, 0.158, 0.036, 22), brakeDiscMat);
    disc.rotation.z = Math.PI / 2;
    disc.position.x = sign * 0.035;
    wGroup.add(disc);

    const caliper = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.092, 0.06), caliperMat);
    caliper.position.set(sign * 0.04, 0.085, -0.085);
    wGroup.add(caliper);

    for (let i = 0; i < 5; i++) {
      const spHolder = new THREE.Group();
      spHolder.rotation.x = (i * Math.PI * 2) / 5;
      const spoke = new THREE.Mesh(spokeGeo, silverRimMat);
      spoke.position.x = sign * 0.096 - (sign === 1 ? 0.008 : 0.01);
      spHolder.add(spoke);
      wGroup.add(spHolder);
    }

    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.034, 18), silverRimMat);
    hub.rotation.z = Math.PI / 2;
    hub.position.x = sign * 0.098;
    wGroup.add(hub);

    carRoot.add(wGroup);
  });

  /* --------------------------------------------------------------------------
     11. UNDERGLOW + INTERACTIVE HITBOXES + ANIMATION LOOP
     -------------------------------------------------------------------------- */
  [-0.76, 0.76].forEach((ux) => {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.014, 2.3), underglowStripMat);
    strip.position.set(ux, 0.16, 0);
    carRoot.add(strip);
  });
  const floorSpill = new THREE.Mesh(new THREE.PlaneGeometry(2.7, 5.1), underglowSpillMat);
  floorSpill.rotation.x = -Math.PI / 2;
  floorSpill.position.y = 0.006;
  carRoot.add(floorSpill);

  const bonnetHit = new THREE.Mesh(
    new THREE.BoxGeometry(1.42, 0.28, 1.44),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  bonnetHit.position.set(0, 0.80, 1.54);
  bonnetHit.userData = { action: 'car-bonnet', carId: 'toothless' };
  carRoot.add(bonnetHit);

  const bootHit = new THREE.Mesh(
    new THREE.BoxGeometry(1.38, 0.34, 0.88),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  bootHit.position.set(0, 0.84, -1.86);
  bootHit.userData = { action: 'car-boot', carId: 'toothless' };
  carRoot.add(bootHit);

  const hitBox = new THREE.Mesh(
    new THREE.BoxGeometry(2.05, 1.52, 4.86),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitBox.position.set(0, 0.76, 0);
  hitBox.userData = { action: 'car-open', carId: 'toothless', label: 'Toothless — Mazda 6' };
  carRoot.add(hitBox);

  // --- Animation State ---
  let targetLeftDoor = 0;
  let targetRightDoor = 0;
  let currentLeftDoor = 0;
  let currentRightDoor = 0;
  let targetBonnet = 0;
  let currentBonnet = 0;
  let targetBoot = 0;
  let currentBoot = 0;
  let headlightsOn = false;
  let underglowOn = false;
  let underglowBrightness = 0.6;
  let talkTimer = 0;

  const setLeftDoorOpen = (open: boolean) => {
    targetLeftDoor = open ? 1.05 : 0;
  };
  const setRightDoorOpen = (open: boolean) => {
    targetRightDoor = open ? 1.05 : 0;
  };
  const setDoorsOpen = (open: boolean) => {
    setLeftDoorOpen(open);
    setRightDoorOpen(open);
  };
  const setBonnetOpen = (open: boolean) => {
    targetBonnet = open ? -0.80 : 0;
  };
  const setBootOpen = (open: boolean) => {
    targetBoot = open ? 0.92 : 0;
  };
  const setHeadlightsOn = (on: boolean) => {
    headlightsOn = on;
    headlightBulbMat.emissiveIntensity = on ? 3.2 : 0.24;
    tailRoundRedMat.emissiveIntensity = on ? 2.2 : 0.48;
    headlightBeamRigs.forEach((rig) => rig.setIntensity(on));
  };
  const setUnderglowOn = (on: boolean) => {
    underglowOn = on;
  };
  const setUnderglowBrightness = (level: number) => {
    underglowBrightness = Math.max(0, Math.min(1, level));
  };
  const triggerTalkShow = () => {
    talkTimer = 0.95;
  };

  const updateAnimation = (dt: number, beatEnergy = 0, reactiveMode = false) => {
    const k = Math.min(1, dt * 6.8);
    currentLeftDoor += (targetLeftDoor - currentLeftDoor) * k;
    currentRightDoor += (targetRightDoor - currentRightDoor) * k;
    currentBonnet += (targetBonnet - currentBonnet) * k;
    currentBoot += (targetBoot - currentBoot) * k;

    leftDoorPivot.rotation.y = currentLeftDoor;
    rightDoorPivot.rotation.y = -currentRightDoor;
    bonnetPivot.rotation.x = currentBonnet;
    bootPivot.rotation.x = currentBoot;

    const doorsAnyOpen = currentLeftDoor > 0.08 || currentRightDoor > 0.08;
    interiorLight.intensity = THREE.MathUtils.damp(
      interiorLight.intensity,
      doorsAnyOpen ? 1.15 : headlightsOn ? 0.28 : 0,
      6,
      dt
    );

    if (talkTimer > 0) {
      talkTimer = Math.max(0, talkTimer - dt);
      const pulse = Math.sin(talkTimer * 18) * 0.012;
      carRoot.position.y = Math.max(0, pulse);
    } else if (carRoot.position.y !== 0) {
      carRoot.position.y = THREE.MathUtils.damp(carRoot.position.y, 0, 12, dt);
    }

    const doorOpenFrac = Math.max(currentLeftDoor, currentRightDoor) / 1.05;
    const ugOut = computeUniversalLightOutput({
      headlightsOn,
      underglowOn,
      underglowBrightness,
      doorOpenFrac: Math.max(0, Math.min(1, doorOpenFrac)),
      beatEnergy,
      reactiveMode,
      talkFlash: talkTimer > 0 ? Math.min(1, talkTimer) : 0,
      baseGlowHex: TOOTHLESS_PAINT_OPTIONS[0].underglowHex,
    });
    if (reactiveMode && beatEnergy > 0.01) {
      const idx = Math.floor((performance.now() * 0.0012) % UNIVERSAL_BEAT_PALETTE.length);
      underglowStripMat.color.lerp(UNIVERSAL_BEAT_PALETTE[idx], 0.12);
      underglowSpillMat.color.copy(underglowStripMat.color);
    } else {
      underglowStripMat.color.setHex(TOOTHLESS_PAINT_OPTIONS[0].underglowHex);
      underglowSpillMat.color.setHex(TOOTHLESS_PAINT_OPTIONS[0].underglowHex);
    }
    underglowStripMat.opacity = underglowOn ? Math.min(1, ugOut.glowStripIntensity * 0.55) : 0;
    underglowSpillMat.opacity = underglowOn ? ugOut.floorGlowOpacity : 0;
  };

  const dispose = () => {
    createdTextures.forEach((t) => t.dispose());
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
    leftDoorHit,
    rightDoorHit,
    bonnetHit,
    bootHit,
    headlightsHit,
    leftDoorPivot,
    rightDoorPivot,
    bonnetPivot,
    bootPivot,
    setLeftDoorOpen,
    setRightDoorOpen,
    setDoorsOpen,
    setBonnetOpen,
    setBootOpen,
    setHeadlightsOn,
    setUnderglowOn,
    setUnderglowBrightness,
    triggerTalkShow,
    updateAnimation,
    dispose,
  };
}
