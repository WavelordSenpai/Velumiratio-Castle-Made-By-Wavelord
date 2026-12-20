import * as THREE from 'three';

export interface WavelordPlateOptions {
  /** Total plate width in local vehicle meters (default 0.48m) */
  width?: number;
  /** Total plate height in local vehicle meters (default 0.22m) */
  height?: number;
}

let cachedPlateTexture: THREE.CanvasTexture | null = null;

function getWavelordPlateTexture(): THREE.CanvasTexture {
  if (cachedPlateTexture) return cachedPlateTexture;

  const w = 1024;
  const h = 480;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');

  if (ctx) {
    // Brushed clean white/silver metallic plate background
    const bg = ctx.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, '#F5F7FA');
    bg.addColorStop(0.5, '#E7EBF0');
    bg.addColorStop(1, '#DCE1E8');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Subtle horizontal brushed-metal micro sheen
    ctx.fillStyle = 'rgba(0,0,0,0.018)';
    for (let y = 0; y < h; y += 6) {
      ctx.fillRect(0, y, w, 1);
    }

    // Crisp outer black border
    ctx.strokeStyle = '#111214';
    ctx.lineWidth = 28;
    ctx.strokeRect(14, 14, w - 28, h - 28);

    // Inner hairline metallic rim
    ctx.strokeStyle = '#4A4E55';
    ctx.lineWidth = 4;
    ctx.strokeRect(36, 36, w - 72, h - 72);

    // Corner mounting bolt dots
    ctx.fillStyle = '#2A2D33';
    [
      [78, 76],
      [w - 78, 76],
      [78, h - 76],
      [w - 78, h - 76],
    ].forEach(([bx, by]) => {
      ctx.beginPath();
      ctx.arc(bx, by, 10, 0, Math.PI * 2);
      ctx.fill();
    });

    // Small antique gold W emblem in top-right corner
    ctx.save();
    ctx.fillStyle = '#141210';
    ctx.fillRect(w - 178, 56, 76, 76);
    ctx.strokeStyle = '#D4AF37';
    ctx.lineWidth = 5;
    ctx.strokeRect(w - 178, 56, 76, 76);
    ctx.fillStyle = '#EBD078';
    ctx.font = 'bold 50px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('W', w - 140, 96);
    ctx.restore();

    // Line 1: WAVELORD (bold, ultra sharp, centered)
    ctx.fillStyle = '#0D0E10';
    ctx.font = '900 116px "Plus Jakarta Sans", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('WAVELORD', w * 0.47, h * 0.36);

    // Subtle divider rule
    ctx.fillStyle = '#B8942A';
    ctx.fillRect(w * 0.22, h * 0.54, w * 0.5, 6);

    // Line 2: 2255 (extra bold, huge, readable up close)
    ctx.fillStyle = '#0D0E10';
    ctx.font = '900 162px "JetBrains Mono", "Arial Black", monospace';
    ctx.fillText('2255', w * 0.47, h * 0.77);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  cachedPlateTexture = tex;
  return tex;
}

/**
 * Reusable Velumiratio Castle license plate mesh:
 * Clean white/silver plate, black border, small gold W in corner.
 *   Line 1: WAVELORD
 *   Line 2: 2255
 * Front faces +Z by default; pass rotateY = Math.PI for rear bumper.
 * Reused automatically by both the McLaren and Toothless Mazda (Car #2).
 */
export function buildWavelordPlateMesh(options?: WavelordPlateOptions): THREE.Group {
  const width = options?.width ?? 0.5;
  const height = options?.height ?? 0.23;

  const group = new THREE.Group();
  group.name = 'wavelord-2255-plate';

  // Slim matte-black backing bracket so plate never looks floating or paper-thin
  const backing = new THREE.Mesh(
    new THREE.BoxGeometry(width + 0.025, height + 0.022, 0.022),
    new THREE.MeshStandardMaterial({
      color: 0x111214,
      roughness: 0.45,
      metalness: 0.5,
    })
  );
  backing.position.z = -0.011;
  group.add(backing);

  // High-resolution crisp printed plate face
  const face = new THREE.Mesh(
    new THREE.PlaneGeometry(width, height),
    new THREE.MeshStandardMaterial({
      map: getWavelordPlateTexture(),
      roughness: 0.28,
      metalness: 0.18,
    })
  );
  face.position.z = 0.002;
  group.add(face);

  return group;
}

/**
 * Helper to attach BOTH front (+Z) and rear (-Z) WAVELORD 2255 plates
 * flush to any vehicle group so McLaren and future Toothless Mazda share the exact same standard.
 */
export function attachWavelordPlatesToVehicle(
  vehicleGroup: THREE.Group,
  frontPos: [number, number, number],
  rearPos: [number, number, number],
  options?: {
    frontTiltX?: number;
    rearTiltX?: number;
    width?: number;
    height?: number;
  }
): { frontPlate: THREE.Group; rearPlate: THREE.Group } {
  const plateOpts: WavelordPlateOptions = {
    width: options?.width ?? 0.5,
    height: options?.height ?? 0.23,
  };

  const frontPlate = buildWavelordPlateMesh(plateOpts);
  frontPlate.position.set(...frontPos);
  if (options?.frontTiltX) frontPlate.rotation.x = options.frontTiltX;
  vehicleGroup.add(frontPlate);

  const rearPlate = buildWavelordPlateMesh(plateOpts);
  rearPlate.position.set(...rearPos);
  rearPlate.rotation.y = Math.PI;
  if (options?.rearTiltX) rearPlate.rotation.x = options.rearTiltX;
  vehicleGroup.add(rearPlate);

  return { frontPlate, rearPlate };
}
