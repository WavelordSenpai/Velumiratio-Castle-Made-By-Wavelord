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

  // 1. Headlights — STEADY, SOLID, CONSTANT warm white when ON (zero music sync, zero flash!)
  const headlightIntensity = p.headlightsOn ? 2.55 : 0.14;

  // 2. Taillights — STEADY red glow when ON (zero music sync, zero flash!)
  const taillightIntensity = p.headlightsOn ? 2.15 : 0.34;

  // 3. Interior cabin light — STEADY soft warm glow (zero music sync, zero flash!)
  const interiorIntensity =
    0.16 +
    p.doorOpenFrac * 1.95 +
    (p.headlightsOn ? 0.52 : 0);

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
    // Small realistic headlight ground throw (constant when ON, zero blobs)
    spotIntensity: p.headlightsOn ? 1.6 : 0,
    beamOpacity: p.headlightsOn ? 0.055 : 0,
  };
}
