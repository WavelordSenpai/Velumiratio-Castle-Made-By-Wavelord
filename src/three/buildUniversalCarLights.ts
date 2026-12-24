import * as THREE from 'three';

/**
 * Shared Universal Car Lights System used by ALL cars in Velumiratio's Castle
 * (Mazda Miata MX-5 ND, McLaren 720S, future Toothless Mazda, and any future vehicles).
 *
 * STRICT SEPARATION:
 * - Headlights: STEADY, CONSTANT warm white when ON. Never flash, pulse, strobe, or react to music.
 * - Taillights: STEADY red glow when ON. Never flash with music.
 * - Interior lights: STEADY soft warm glow when doors open or headlights ON. Never flash.
 * - Underglow ("Show Lights"): ONLY these strips + floor spill gently breathe with music
 *   when "Music Lights" (reactiveMode) is ON, drifting elegantly across purple / teal / blue.
 *   When music pauses, underglow settles smoothly back to a steady soft glow.
 */
export const UNIVERSAL_BEAT_PALETTE = [
  new THREE.Color(0x7c3aed), // Deep Amethyst Purple
  new THREE.Color(0x00b8a9), // Refined Teal
  new THREE.Color(0x2563eb), // Royal Blue
  new THREE.Color(0x06b6d4), // Soft Turquoise
];

/**
 * Soft radial ground/floor light spill texture (reusable for underglow and headlight pools).
 */
export function createUniversalFloorGlowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(64, 128, 4, 64, 128, 120);
    grad.addColorStop(0.0, 'rgba(255,255,255,0.68)');
    grad.addColorStop(0.42, 'rgba(255,255,255,0.24)');
    grad.addColorStop(1.0, 'rgba(255,255,255,0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 256);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Directional forward headlight beam texture projected onto the floor ahead of the bumper.
 * With PlaneGeometry rotated rotation.x = -Math.PI / 2:
 *   canvas y=0   (v=1) maps to world -Z (near the headlight lens / bumper)
 *   canvas y=256 (v=0) maps to world +Z (far floor ahead of the car)
 */
export function createUniversalForwardBeamTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 128, 256);
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0.0, 'rgba(255,252,240,0.0)');
    grad.addColorStop(0.14, 'rgba(255,252,244,0.46)');
    grad.addColorStop(0.45, 'rgba(235,245,255,0.22)');
    grad.addColorStop(0.85, 'rgba(215,235,255,0.05)');
    grad.addColorStop(1.0, 'rgba(210,232,255,0.0)');
    ctx.fillStyle = grad;
    const rad = ctx.createRadialGradient(64, 96, 6, 64, 128, 124);
    rad.addColorStop(0.0, 'rgba(255,252,244,0.68)');
    rad.addColorStop(0.35, 'rgba(240,248,255,0.32)');
    rad.addColorStop(0.75, 'rgba(215,235,255,0.08)');
    rad.addColorStop(1.0, 'rgba(210,232,255,0.0)');
    ctx.fillStyle = rad;
    ctx.fillRect(0, 0, 128, 256);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Soft radial optical glow disc placed right inside the headlight glass lens behind the cover.
 */
export function createLensInnerGlowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
    grad.addColorStop(0.0, 'rgba(255,255,255,1.0)');
    grad.addColorStop(0.22, 'rgba(255,251,238,0.85)');
    grad.addColorStop(0.52, 'rgba(225,242,255,0.28)');
    grad.addColorStop(1.0, 'rgba(220,240,255,0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Soft feathered radial elliptical pool where a headlight beam lands on the floor.
 * ZERO hard straight edges!
 */
export function createSoftFloorLandingTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 256, 256);
    ctx.save();
    ctx.translate(128, 118);
    ctx.scale(0.86, 1.0);
    const grad = ctx.createRadialGradient(0, 0, 6, 0, 12, 118);
    grad.addColorStop(0.0, 'rgba(255,252,242,0.72)');
    grad.addColorStop(0.28, 'rgba(248,250,255,0.40)');
    grad.addColorStop(0.62, 'rgba(220,238,255,0.12)');
    grad.addColorStop(1.0, 'rgba(210,232,255,0.0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 12, 120, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export interface GlassLensBeamRig {
  /** Attach directly inside the headlight glass lens group at exact lens center */
  origin: THREE.Group;
  innerHalo: THREE.Mesh;
  shaft: THREE.Mesh;
  shaftUniforms: { uOpacity: { value: number } };
  haloMat: THREE.MeshBasicMaterial;
  spot: THREE.SpotLight | null;
  floorPool: THREE.Mesh | null;
  setIntensity: (on: boolean) => void;
}

/**
 * Builds a physically anchored headlight beam originating EXACTLY at the center of a glass lens.
 * Uses a Fresnel-softened volumetric cone so edges fade smoothly from every camera angle
 * (zero hard gray polygon trapezoids, zero light floating off the bumper!).
 */
export function createGlassLensBeamRig(options: {
  parentGroup: THREE.Object3D;
  floorHost: THREE.Object3D;
  lensLocalPos: THREE.Vector3;
  shaftStartRadius?: number;
  shaftEndRadius?: number;
  shaftLength?: number;
  angleDownRad?: number;
  poolDist?: number;
  poolWidth?: number;
  poolLength?: number;
  floorY?: number;
  yawOutward?: number;
  innerGlowTex: THREE.CanvasTexture;
  floorLandingTex: THREE.CanvasTexture;
  floorPoolMat: THREE.MeshBasicMaterial;
  withLightCones: boolean;
}): GlassLensBeamRig {
  const {
    parentGroup,
    floorHost,
    lensLocalPos,
    shaftStartRadius = 0.026,
    shaftEndRadius = 0.30,
    shaftLength = 3.8,
    angleDownRad,
    poolDist,
    poolWidth = 1.24,
    poolLength = 3.0,
    floorY = 0.012,
    yawOutward = 0,
    innerGlowTex,
    floorPoolMat,
    withLightCones,
  } = options;

  const origin = new THREE.Group();
  origin.name = 'headlight-glass-beam-origin';
  origin.position.copy(lensLocalPos);
  parentGroup.add(origin);

  // 1. Subtle bright optical bloom right inside the glass cover (ONLY when ON!)
  const haloMat = new THREE.MeshBasicMaterial({
    map: innerGlowTex,
    color: 0xfffaf0,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const innerHalo = new THREE.Mesh(new THREE.PlaneGeometry(0.115, 0.095), haloMat);
  innerHalo.position.set(0, 0, 0.008);
  innerHalo.renderOrder = 5;
  innerHalo.visible = false;
  origin.add(innerHalo);

  // 2. Soft Fresnel-faded volumetric shaft starting EXACTLY at the glass lens center (0,0,0)
  // Top narrow end (uv.y = 1) sits at z = 0 (glass lens). Bottom wide end (uv.y = 0) goes strictly FORWARD (+Z).
  // Note: rotateX(-Math.PI / 2) maps (0, -L, 0) -> (0, 0, +L) forward away from nose!
  const dropY = Math.max(0.08, lensLocalPos.y - floorY);
  const angleDown = angleDownRad !== undefined ? angleDownRad : Math.atan2(dropY, shaftLength);
  const shaftGeo = new THREE.CylinderGeometry(shaftStartRadius, shaftEndRadius, shaftLength, 28, 1, true);
  shaftGeo.translate(0, -shaftLength * 0.5, 0);
  shaftGeo.rotateX(-Math.PI / 2);

  const shaftUniforms = {
    uColor: { value: new THREE.Color(0xfff8ea) },
    uOpacity: { value: 0.0 },
  };
  const shaftMat = new THREE.ShaderMaterial({
    uniforms: shaftUniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mvPos.xyz;
        vNormalView = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      void main() {
        // vUv.y = 1.0 right at glass lens exit -> 0.0 at far floor end
        float axial = smoothstep(0.0, 0.96, vUv.y);
        axial = pow(axial, 1.25);
        vec3 n = normalize(vNormalView);
        vec3 v = normalize(vViewPos);
        // Smooth silhouette edge falloff so beam NEVER shows hard edges from any angle
        float fresnel = pow(clamp(abs(dot(n, v)), 0.0, 1.0), 1.6);
        float alpha = uOpacity * axial * fresnel;
        if (alpha < 0.002) discard;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
  });
  const shaft = new THREE.Mesh(shaftGeo, shaftMat);
  // Positive rotation.x tilts the +Z forward axis DOWN toward the floor (-Y)
  shaft.rotation.set(angleDown, yawOutward, 0);
  shaft.renderOrder = 4;
  shaft.visible = false;
  origin.add(shaft);

  let spot: THREE.SpotLight | null = null;
  let floorPool: THREE.Mesh | null = null;

  if (withLightCones) {
    // 3. Forward SpotLight placed just ahead of the glass lens so zero light grazes the hood/roof/windshield
    spot = new THREE.SpotLight(0xfff6e3, 0, 8.5, Math.PI / 10, 0.72, 1.35);
    spot.position.set(0, 0, 0.08);
    const targetDist = Math.max(shaftLength, 3.8);
    const hitX = Math.sin(yawOutward) * targetDist;
    const hitY = -Math.tan(angleDown) * targetDist;
    spot.target.position.set(hitX, hitY, targetDist);
    spot.visible = false;
    origin.add(spot);
    origin.add(spot.target);

    // 4. Soft feathered radial elliptical floor landing pool directly in front of the nose
    floorPool = new THREE.Mesh(new THREE.PlaneGeometry(poolWidth, poolLength), floorPoolMat);
    floorPool.rotation.x = -Math.PI / 2;
    const dist = poolDist !== undefined ? poolDist : shaftLength * 0.56;
    floorPool.position.set(
      lensLocalPos.x + Math.sin(yawOutward) * dist,
      floorY,
      lensLocalPos.z + Math.cos(yawOutward) * dist
    );
    floorPool.visible = false;
    floorHost.add(floorPool);
  }

  return {
    origin,
    innerHalo,
    shaft,
    shaftUniforms,
    haloMat,
    spot,
    floorPool,
    setIntensity: (on: boolean) => {
      innerHalo.visible = on;
      haloMat.opacity = on ? 0.85 : 0.0;
      shaft.visible = withLightCones && on;
      shaftUniforms.uOpacity.value = withLightCones && on ? 0.34 : 0.0;
      if (spot) {
        spot.visible = on;
        spot.intensity = on ? 4.2 : 0.0;
      }
      if (floorPool) {
        floorPool.visible = on;
      }
    },
  };
}

export interface UniversalLightInput {
  headlightsOn: boolean;
  underglowOn: boolean;
  underglowBrightness: number;
  doorOpenFrac: number; // 0..1
  beatEnergy: number; // 0..1
  reactiveMode: boolean;
  talkFlash: number; // 0..1 (subtle underglow greet shimmer only, never flashes headlights)
  baseGlowHex: number;
}

export interface UniversalLightOutput {
  headlightIntensity: number;
  taillightIntensity: number;
  interiorIntensity: number;
  glowActive: boolean;
  glowStripIntensity: number;
  floorGlowOpacity: number;
  edgeLightIntensity: number;
  spotIntensity: number;
  beamOpacity: number;
}

export function computeUniversalLightOutput(p: UniversalLightInput): UniversalLightOutput {
  // Subtle clamped breathing pulse strictly for underglow when music plays & Music Lights is ON
  const rawBeat = p.reactiveMode ? Math.min(1, Math.max(0, p.beatEnergy)) : 0;
  const gentlePulse = rawBeat * 0.58; // gentle, elegant — never strobe / rave

  // 1. Headlights — STEADY, SOLID, CONSTANT white when ON; completely dark when OFF (zero music sync, zero flash!)
  const headlightIntensity = p.headlightsOn ? 3.2 : 0.0;

  // 2. Taillights — STEADY red glow when ON; dim dark ruby when OFF (zero music sync, zero flash!)
  const taillightIntensity = p.headlightsOn ? 2.15 : 0.14;

  // 3. Interior cabin light — ONLY gently illuminates when a door opens (NEVER triggered by headlights, zero roof glow!)
  const interiorIntensity = p.doorOpenFrac * 1.45;

  // 4. Underglow ONLY ("Show Lights") — breathes softly with music when active, steady when paused
  const glowActive = p.underglowOn;
  const talkShimmer = p.talkFlash > 0 ? p.talkFlash * 0.35 : 0;
  const glowStrength = glowActive
    ? (0.48 + gentlePulse + talkShimmer) * p.underglowBrightness
    : 0;

  return {
    headlightIntensity,
    taillightIntensity,
    interiorIntensity,
    glowActive,
    glowStripIntensity: glowActive ? Math.min(2.6, 0.75 + glowStrength * 1.25) : 0,
    floorGlowOpacity: glowActive ? Math.min(0.38, 0.12 + glowStrength * 0.19) : 0,
    edgeLightIntensity: glowActive ? Math.min(0.68, glowStrength * 0.44) : 0,
    // Crisp realistic forward headlight beam throw onto floor (constant when ON, zero upward/interior glow)
    spotIntensity: p.headlightsOn ? 3.4 : 0,
    beamOpacity: p.headlightsOn ? 0.14 : 0,
  };
}
