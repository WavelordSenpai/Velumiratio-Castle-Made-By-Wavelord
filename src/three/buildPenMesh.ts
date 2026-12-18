import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { BodyShape, NibColor, PenModel } from '../types';

export interface PenAssembly {
  root: THREE.Group;
  capGroup: THREE.Group;
  barrelGroup: THREE.Group;
  sectionGroup: THREE.Group;
  feedGroup: THREE.Group;
  nibGroup: THREE.Group;
  converterGroup: THREE.Group;
  dispose: () => void;
}

export function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export function applyStudioEnvironment(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene
): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;
  pmrem.dispose();
  return envTex;
}

export function createWoodGrainTexture(baseHex = '#2a1810', grainHex = '#120905'): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 512, 512);

  // Herringbone dark mahogany planks
  const plankW = 64;
  const plankH = 256;
  for (let x = 0; x < 512; x += plankW) {
    for (let y = 0; y < 512; y += plankH) {
      const shade = ((x / plankW + y / plankH) % 2 === 0) ? 0.08 : -0.05;
      ctx.fillStyle = shade > 0 ? 'rgba(255,215,170,0.04)' : 'rgba(0,0,0,0.12)';
      ctx.fillRect(x, y, plankW - 2, plankH - 2);

      ctx.strokeStyle = grainHex;
      ctx.lineWidth = 1;
      for (let g = 0; g < 18; g++) {
        ctx.beginPath();
        const gx = x + (g / 18) * plankW;
        ctx.moveTo(gx, y);
        ctx.bezierCurveTo(gx + 4, y + 85, gx - 4, y + 170, gx, y + plankH);
        ctx.stroke();
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createPersianRugTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#330D13';
  ctx.fillRect(0, 0, 512, 512);

  // Gold & slate ornate borders
  ctx.strokeStyle = '#9C7D26';
  ctx.lineWidth = 14;
  ctx.strokeRect(24, 24, 464, 464);

  ctx.strokeStyle = '#1E1B18';
  ctx.lineWidth = 6;
  ctx.strokeRect(48, 48, 416, 416);

  ctx.strokeStyle = '#D4AF37';
  ctx.lineWidth = 2;
  ctx.strokeRect(60, 60, 392, 392);

  // Central gothic medallion
  ctx.save();
  ctx.translate(256, 256);
  ctx.fillStyle = '#1E090D';
  ctx.beginPath();
  ctx.moveTo(0, -135);
  ctx.lineTo(105, 0);
  ctx.lineTo(0, 135);
  ctx.lineTo(-105, 0);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#D4AF37';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(0, 0, 48, 0, Math.PI * 2);
  ctx.strokeStyle = '#9C7D26';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildCurvedFountainPenNib(
  nibMat: THREE.MeshPhysicalMaterial,
  slitMat: THREE.MeshStandardMaterial
): THREE.Group {
  const group = new THREE.Group();

  // Tapered flat fountain pen nib silhouette (NOT a cone or blob!)
  // Oriented with base at y = 0 and tip pointing upward at y = +0.72
  const nibShape = new THREE.Shape();
  nibShape.moveTo(-0.082, 0.0);
  nibShape.lineTo(0.082, 0.0);
  nibShape.lineTo(0.095, 0.16);
  // Broad sculpted shoulders
  nibShape.bezierCurveTo(0.138, 0.25, 0.132, 0.35, 0.098, 0.44);
  // Tapered tines converging to iridium point
  nibShape.bezierCurveTo(0.056, 0.56, 0.022, 0.66, 0.008, 0.73);
  nibShape.lineTo(-0.008, 0.73);
  nibShape.bezierCurveTo(-0.022, 0.66, -0.056, 0.56, -0.098, 0.44);
  nibShape.bezierCurveTo(-0.132, 0.35, -0.138, 0.25, -0.095, 0.16);
  nibShape.closePath();

  // Real breather hole punch!
  const breatherHole = new THREE.Path();
  breatherHole.absarc(0, 0.38, 0.017, 0, Math.PI * 2, true);
  nibShape.holes.push(breatherHole);

  const nibGeo = new THREE.ExtrudeGeometry(nibShape, {
    depth: 0.016,
    bevelEnabled: true,
    bevelThickness: 0.003,
    bevelSize: 0.003,
    bevelSegments: 2,
    curveSegments: 20,
  });

  // Curve the nib transversely around Z-Y cylinder arc so it wraps the feed naturally
  const pos = nibGeo.attributes.position;
  const wrapRadius = 0.24;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const angle = x / wrapRadius;
    const r = wrapRadius + z;
    // Slight longitudinal downward tip curve for realistic writing posture
    const tipDroop = Math.max(0, y - 0.45) * 0.075;
    pos.setXYZ(
      i,
      Math.sin(angle) * r,
      y,
      Math.cos(angle) * r - wrapRadius - tipDroop
    );
  }
  pos.needsUpdate = true;
  nibGeo.computeVertexNormals();

  const nibMesh = new THREE.Mesh(nibGeo, nibMat);
  nibMesh.position.set(0, 0, 0.068);
  nibMesh.castShadow = true;
  group.add(nibMesh);

  // Thin vertical ink slit running from breather hole (0.38) to tip (0.725)
  const slitGeo = new THREE.BoxGeometry(0.0055, 0.34, 0.024);
  const slitMesh = new THREE.Mesh(slitGeo, slitMat);
  slitMesh.position.set(0, 0.555, 0.065);
  group.add(slitMesh);

  // Breather hole rim collar highlight
  const holeRimGeo = new THREE.TorusGeometry(0.018, 0.003, 10, 24);
  const holeRim = new THREE.Mesh(holeRimGeo, nibMat);
  holeRim.position.set(0, 0.38, 0.086);
  group.add(holeRim);

  // Iridium tipping pellet at very tip
  const tipMat = new THREE.MeshPhysicalMaterial({
    color: 0xd8dce0,
    metalness: 0.98,
    roughness: 0.08,
    clearcoat: 0.6,
  });
  const tipGeo = new THREE.SphereGeometry(0.012, 12, 12);
  const tipMesh = new THREE.Mesh(tipGeo, tipMat);
  tipMesh.position.set(0, 0.728, 0.052);
  group.add(tipMesh);

  return group;
}

export interface BuildPenOptions {
  bodyColor?: string;
  nibColor?: NibColor;
  trimColor?: NibColor;
  bodyShape?: BodyShape;
  lengthMm?: number;
  isSoftwareGl?: boolean;
  skipTransmission?: boolean;
}

export function buildPenAssembly(
  modelOrOpts: Partial<PenModel> | BuildPenOptions = {}
): PenAssembly {
  const bodyHex = modelOrOpts.bodyColor || '#121214';
  const nibChoice: NibColor = modelOrOpts.nibColor || 'gold';
  const trimChoice: NibColor = modelOrOpts.trimColor || nibChoice;
  const shape: BodyShape = modelOrOpts.bodyShape || 'rounded';
  const lengthMm = modelOrOpts.lengthMm || 144;
  const isSoftwareGl = (modelOrOpts as BuildPenOptions).isSoftwareGl ?? false;
  const skipTransmission = (modelOrOpts as BuildPenOptions).skipTransmission ?? false;
  const disableTransmission = isSoftwareGl || skipTransmission;

  const root = new THREE.Group();
  const capGroup = new THREE.Group();
  const barrelGroup = new THREE.Group();
  const sectionGroup = new THREE.Group();
  const feedGroup = new THREE.Group();
  const nibGroup = new THREE.Group();
  const converterGroup = new THREE.Group();

  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  // Materials
  const lacquerMat = track(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(bodyHex),
      roughness: 0.14,
      metalness: 0.14,
      clearcoat: 0.95,
      clearcoatRoughness: 0.07,
    })
  );

  const trimHex = trimChoice === 'gold' ? 0xd4af37 : 0xd5dbe2;
  const trimMat = track(
    new THREE.MeshPhysicalMaterial({
      color: trimHex,
      metalness: 0.95,
      roughness: 0.16,
      anisotropy: 0.65,
      clearcoat: 0.35,
    })
  );

  const nibHex = nibChoice === 'gold' ? 0xe5be49 : 0xdfe4ea;
  const nibMat = track(
    new THREE.MeshPhysicalMaterial({
      color: nibHex,
      metalness: 0.97,
      roughness: 0.13,
      anisotropy: 0.75,
      clearcoat: 0.4,
      side: THREE.DoubleSide,
    })
  );

  const eboniteMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x161412,
      roughness: 0.58,
      metalness: 0.08,
    })
  );

  const slitMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x050505,
      roughness: 0.85,
      metalness: 0.1,
    })
  );

  const inkGlassMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xeaf0f6,
      roughness: 0.08,
      metalness: 0.05,
      transmission: disableTransmission ? 0 : 0.78,
      transparent: true,
      opacity: disableTransmission ? 0.42 : 0.92,
      ior: 1.49,
      thickness: 0.2,
    })
  );

  const inkLiquidMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x260810,
      roughness: 0.15,
      metalness: 0.1,
    })
  );

  // Shape profile modifiers
  const radiusScale = shape === 'slim' ? 0.84 : shape === 'thick' ? 1.22 : 1.0;
  const isFlatTop = shape === 'flat-top';
  const lengthScale = THREE.MathUtils.clamp(lengthMm / 144, 0.86, 1.15);

  // 1. BARREL (origin centered slightly below grip; spans y = -2.15 to y = 0.0)
  const barrelPoints = isFlatTop
    ? [
        new THREE.Vector2(0.0, -2.18),
        new THREE.Vector2(0.145 * radiusScale, -2.18),
        new THREE.Vector2(0.165 * radiusScale, -2.04),
        new THREE.Vector2(0.185 * radiusScale, -1.35),
        new THREE.Vector2(0.195 * radiusScale, -0.35),
        new THREE.Vector2(0.182 * radiusScale, 0.0),
        new THREE.Vector2(0.0, 0.0),
      ]
    : [
        new THREE.Vector2(0.0, -2.22),
        new THREE.Vector2(0.065 * radiusScale, -2.18),
        new THREE.Vector2(0.135 * radiusScale, -2.02),
        new THREE.Vector2(0.185 * radiusScale, -1.25),
        new THREE.Vector2(0.198 * radiusScale, -0.45),
        new THREE.Vector2(0.184 * radiusScale, 0.0),
        new THREE.Vector2(0.0, 0.0),
      ];

  const barrelGeo = track(new THREE.LatheGeometry(barrelPoints, 36));
  const barrelMesh = new THREE.Mesh(barrelGeo, lacquerMat);
  barrelMesh.castShadow = true;
  barrelMesh.receiveShadow = true;
  barrelGroup.add(barrelMesh);

  // Gold/Silver Trim Rings on Barrel
  const barrelBandGeo = track(
    new THREE.CylinderGeometry(0.189 * radiusScale, 0.189 * radiusScale, 0.065, 32)
  );
  const barrelBand = new THREE.Mesh(barrelBandGeo, trimMat);
  barrelBand.position.y = -0.04;
  barrelGroup.add(barrelBand);

  const blindBandGeo = track(
    new THREE.CylinderGeometry(0.155 * radiusScale, 0.148 * radiusScale, 0.04, 32)
  );
  const blindBand = new THREE.Mesh(blindBandGeo, trimMat);
  blindBand.position.y = -1.98;
  barrelGroup.add(blindBand);

  // Threaded connector tenon at top of barrel
  const threadGeo = track(
    new THREE.CylinderGeometry(0.14 * radiusScale, 0.14 * radiusScale, 0.18, 28)
  );
  const threadMesh = new THREE.Mesh(threadGeo, trimMat);
  threadMesh.position.y = 0.09;
  barrelGroup.add(threadMesh);

  // 2. CONVERTER (inside barrel, extends upward when exploded)
  const convBodyGeo = track(new THREE.CylinderGeometry(0.075, 0.075, 1.05, 24));
  const convBody = new THREE.Mesh(convBodyGeo, inkGlassMat);
  convBody.position.y = -0.52;
  converterGroup.add(convBody);

  const inkCoreGeo = track(new THREE.CylinderGeometry(0.056, 0.056, 0.66, 20));
  const inkCore = new THREE.Mesh(inkCoreGeo, inkLiquidMat);
  inkCore.position.y = -0.38;
  converterGroup.add(inkCore);

  const convCollarGeo = track(new THREE.CylinderGeometry(0.086, 0.086, 0.14, 24));
  const convCollar = new THREE.Mesh(convCollarGeo, trimMat);
  convCollar.position.y = -0.04;
  converterGroup.add(convCollar);

  const pistonKnobGeo = track(new THREE.CylinderGeometry(0.065, 0.078, 0.24, 20));
  const pistonKnob = new THREE.Mesh(pistonKnobGeo, eboniteMat);
  pistonKnob.position.y = -1.16;
  converterGroup.add(pistonKnob);

  // 3. GRIP SECTION (y = 0.16 to y = 0.72)
  const sectionPoints = [
    new THREE.Vector2(0.0, 0.16),
    new THREE.Vector2(0.175 * radiusScale, 0.16),
    new THREE.Vector2(0.162 * radiusScale, 0.30),
    new THREE.Vector2(0.142 * radiusScale, 0.48),
    new THREE.Vector2(0.156 * radiusScale, 0.66),
    new THREE.Vector2(0.164 * radiusScale, 0.72),
    new THREE.Vector2(0.0, 0.72),
  ];
  const sectionGeo = track(new THREE.LatheGeometry(sectionPoints, 32));
  const sectionMesh = new THREE.Mesh(sectionGeo, lacquerMat);
  sectionMesh.castShadow = true;
  sectionGroup.add(sectionMesh);

  const sectionRingGeo = track(
    new THREE.CylinderGeometry(0.166 * radiusScale, 0.162 * radiusScale, 0.045, 32)
  );
  const sectionRing = new THREE.Mesh(sectionRingGeo, trimMat);
  sectionRing.position.y = 0.70;
  sectionGroup.add(sectionRing);

  // 4. EBONITE FEED (y = 0.70 to y = 1.32)
  const feedCoreGeo = track(new THREE.CylinderGeometry(0.068, 0.088, 0.62, 20));
  const feedCore = new THREE.Mesh(feedCoreGeo, eboniteMat);
  feedCore.position.set(0, 1.0, -0.008);
  feedGroup.add(feedCore);

  for (let f = 0; f < 7; f++) {
    const finGeo = track(new THREE.CylinderGeometry(0.095 - f * 0.004, 0.095 - f * 0.004, 0.018, 20));
    const fin = new THREE.Mesh(finGeo, eboniteMat);
    fin.position.set(0, 0.79 + f * 0.044, -0.005);
    feedGroup.add(fin);
  }

  // 5. TRUE FOUNTAIN PEN NIB (sits on top of feed, y = 0.70 to 1.43)
  const builtNib = buildCurvedFountainPenNib(nibMat, slitMat);
  builtNib.position.set(0, 0.70, 0);
  builtNib.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      const m = child as THREE.Mesh;
      track(m.geometry);
    }
  });
  nibGroup.add(builtNib);

  // 6. CAP (fits over section + nib when Cap On: spans y = 0.02 to y = 1.68)
  const capPoints = isFlatTop
    ? [
        new THREE.Vector2(0.195 * radiusScale, 0.02),
        new THREE.Vector2(0.214 * radiusScale, 0.08),
        new THREE.Vector2(0.218 * radiusScale, 1.56),
        new THREE.Vector2(0.195 * radiusScale, 1.64),
        new THREE.Vector2(0.0, 1.64),
      ]
    : [
        new THREE.Vector2(0.195 * radiusScale, 0.02),
        new THREE.Vector2(0.216 * radiusScale, 0.12),
        new THREE.Vector2(0.218 * radiusScale, 1.35),
        new THREE.Vector2(0.165 * radiusScale, 1.58),
        new THREE.Vector2(0.075 * radiusScale, 1.67),
        new THREE.Vector2(0.0, 1.69),
      ];
  const capGeo = track(new THREE.LatheGeometry(capPoints, 36));
  const capMesh = new THREE.Mesh(capGeo, lacquerMat);
  capMesh.castShadow = true;
  capGroup.add(capMesh);

  // Cap double gold/silver bands
  const capBand1Geo = track(
    new THREE.CylinderGeometry(0.22 * radiusScale, 0.22 * radiusScale, 0.085, 36)
  );
  const capBand1 = new THREE.Mesh(capBand1Geo, trimMat);
  capBand1.position.y = 0.10;
  capGroup.add(capBand1);

  const capBand2Geo = track(
    new THREE.CylinderGeometry(0.219 * radiusScale, 0.219 * radiusScale, 0.028, 36)
  );
  const capBand2 = new THREE.Mesh(capBand2Geo, trimMat);
  capBand2.position.y = 0.20;
  capGroup.add(capBand2);

  // Crown finial ring
  const crownGeo = track(
    new THREE.CylinderGeometry(0.12 * radiusScale, 0.145 * radiusScale, 0.055, 28)
  );
  const crown = new THREE.Mesh(crownGeo, trimMat);
  crown.position.y = 1.60;
  capGroup.add(crown);

  // Sculpted Pocket Clip
  const clipShape = new THREE.Shape();
  clipShape.moveTo(-0.028, 0);
  clipShape.lineTo(0.028, 0);
  clipShape.lineTo(0.02, -1.05);
  clipShape.lineTo(-0.02, -1.05);
  clipShape.closePath();
  const clipGeo = track(
    new THREE.ExtrudeGeometry(clipShape, {
      depth: 0.028,
      bevelEnabled: true,
      bevelThickness: 0.006,
      bevelSize: 0.006,
      bevelSegments: 2,
    })
  );
  const clipMesh = new THREE.Mesh(clipGeo, trimMat);
  clipMesh.position.set(0, 1.56, 0.205 * radiusScale);
  capGroup.add(clipMesh);

  const clipBallGeo = track(new THREE.SphereGeometry(0.036, 16, 16));
  const clipBall = new THREE.Mesh(clipBallGeo, trimMat);
  clipBall.position.set(0, 0.48, 0.218 * radiusScale);
  capGroup.add(clipBall);

  root.add(barrelGroup, converterGroup, sectionGroup, feedGroup, nibGroup, capGroup);
  root.scale.set(1, lengthScale, 1);

  return {
    root,
    capGroup,
    barrelGroup,
    sectionGroup,
    feedGroup,
    nibGroup,
    converterGroup,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
