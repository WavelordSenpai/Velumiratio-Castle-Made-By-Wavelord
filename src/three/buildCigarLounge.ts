import * as THREE from 'three';
import {
  HUMIDOR_CIGARS,
  MINI_BAR_BOTTLES,
  type BottleInfo,
  type CigarInfo,
} from '../data/loungeCatalog';

export interface CigarLoungeAssembly {
  loungeTableGroup: THREE.Group;
  miniBarGroup: THREE.Group;
  clickables: THREE.Object3D[];
  isHumidorOpen: () => boolean;
  setHumidorOpen: (open: boolean) => void;
  toggleHumidor: () => boolean;
  setSelectedCigarId: (id: string | null) => void;
  triggerCutterSnip: () => void;
  setDarkGothic: (isGothic: boolean) => void;
  update: (elapsed: number, dt: number) => void;
  dispose: () => void;
}

/* ==========================================================================
   PROCEDURAL CANVAS TEXTURES (Zero external 404s)
   ========================================================================== */

function createDarkWoodTexture(baseHex = '#2c170d', grainHex = '#190b05'): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 3) {
      ctx.strokeStyle = y % 9 === 0 ? grainHex : 'rgba(130,78,38,0.16)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, y);
      for (let x = 0; x <= 256; x += 32) {
        ctx.lineTo(x, y + Math.sin(x * 0.04 + y * 0.1) * 2.5);
      }
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createHumidorLidEngravingTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 320;
  const ctx = c.getContext('2d');
  if (ctx) {
    // Deep lacquered walnut wood base
    const bg = ctx.createLinearGradient(0, 0, 512, 320);
    bg.addColorStop(0, '#361b0e');
    bg.addColorStop(0.5, '#251108');
    bg.addColorStop(1, '#31170c');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 512, 320);

    // Subtle wood grain streaks
    ctx.strokeStyle = 'rgba(0,0,0,0.22)';
    for (let y = 8; y < 320; y += 6) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(170, y + 6, 340, y - 6, 512, y + 2);
      ctx.stroke();
    }

    // Double ornamental gold inlay border
    ctx.strokeStyle = '#D4AF37';
    ctx.lineWidth = 6;
    ctx.strokeRect(20, 20, 472, 280);
    ctx.lineWidth = 2;
    ctx.strokeRect(32, 32, 448, 256);

    // Corner filigree flourishes
    [
      [42, 42],
      [470, 42],
      [42, 278],
      [470, 278],
    ].forEach(([cx, cy]) => {
      ctx.fillStyle = '#D4AF37';
      ctx.beginPath();
      ctx.arc(cx, cy, 5, 0, Math.PI * 2);
      ctx.fill();
    });

    // Gold castle crest ring
    ctx.strokeStyle = '#EBD078';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(256, 128, 42, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#F0D67D';
    ctx.font = 'bold 46px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('V', 256, 132);

    // Title engraving
    ctx.fillStyle = '#F0D67D';
    ctx.font = 'bold 30px Georgia, serif';
    ctx.fillText('VELUMIRATIO', 256, 206);
    ctx.fillStyle = '#C9A227';
    ctx.font = 'bold 16px sans-serif';
    ctx.fillText('CASTLE · HUMIDOR RESERVE', 256, 238);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createHygrometerTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#F5EEDB';
    ctx.beginPath();
    ctx.arc(64, 64, 60, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#D4AF37';
    ctx.lineWidth = 6;
    ctx.stroke();

    // Tick marks
    ctx.strokeStyle = '#1E1A14';
    for (let i = -5; i <= 5; i++) {
      const a = -Math.PI / 2 + i * 0.24;
      ctx.lineWidth = i === 0 ? 3 : 2;
      ctx.beginPath();
      ctx.moveTo(64 + Math.cos(a) * 40, 64 + Math.sin(a) * 40);
      ctx.lineTo(64 + Math.cos(a) * 50, 64 + Math.sin(a) * 50);
      ctx.stroke();
    }

    // Needle resting at 70% RH ideal!
    ctx.strokeStyle = '#8F151E';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(64, 64);
    ctx.lineTo(64, 24);
    ctx.stroke();

    ctx.fillStyle = '#1E1A14';
    ctx.beginPath();
    ctx.arc(64, 64, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('70% RH', 64, 96);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCigarWrapperTexture(hex: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = hex;
    ctx.fillRect(0, 0, 256, 128);
    // Natural helical leaf overlap seams + delicate tobacco veins
    for (let i = 0; i < 24; i++) {
      ctx.strokeStyle = i % 3 === 0 ? 'rgba(20,9,4,0.42)' : 'rgba(185,120,68,0.16)';
      ctx.lineWidth = i % 3 === 0 ? 1.8 : 1.0;
      ctx.beginPath();
      const y = (i / 24) * 128;
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(84, y + 7, 172, y - 7, 256, y + 2);
      ctx.stroke();
    }
    // Fine mottled organic speckle
    for (let i = 0; i < 160; i++) {
      const px = (i * 53) % 256;
      const py = (i * 29) % 128;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(0,0,0,0.12)' : 'rgba(255,220,170,0.06)';
      ctx.fillRect(px, py, 3, 2);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCigarBandTexture(info: CigarInfo): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = info.bandBg;
    ctx.fillRect(0, 0, 256, 64);

    // Subtle Cohiba checkerboard pattern on band edges
    if (info.id === 'cohiba') {
      ctx.fillStyle = '#F5F2E9';
      for (let x = 0; x < 256; x += 16) {
        ctx.fillRect(x, 8, 8, 8);
        ctx.fillRect(x + 8, 16, 8, 8);
      }
    }

    // Gold top/bottom foil trim lines
    ctx.fillStyle = info.bandAccent;
    ctx.fillRect(0, 0, 256, 6);
    ctx.fillRect(0, 58, 256, 6);

    // Center brand medallion
    ctx.fillStyle = info.bandText;
    ctx.font = 'bold 20px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(info.brand.toUpperCase(), 128, 34);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBottleLabelTexture(bottle: BottleInfo): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 160;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = bottle.labelBg;
    ctx.fillRect(0, 0, 256, 160);

    ctx.strokeStyle = bottle.labelAccent;
    ctx.lineWidth = 6;
    ctx.strokeRect(10, 10, 236, 140);

    // Johnnie Walker iconic diagonal gold stripe hint
    if (bottle.shape === 'jw-black' || bottle.shape === 'jw-blue') {
      ctx.save();
      ctx.fillStyle = bottle.labelAccent;
      ctx.fillRect(28, 22, 200, 18);
      ctx.restore();
    }

    // Heineken red star emblem
    if (bottle.id === 'heineken') {
      ctx.fillStyle = '#E11D48';
      ctx.beginPath();
      ctx.arc(128, 42, 16, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = bottle.labelBg === '#0F1012' || bottle.labelBg === '#111214' || bottle.labelBg === '#0E243B' || bottle.labelBg === '#191414' || bottle.labelBg === '#0E5D28' || bottle.labelBg === '#124D25'
      ? '#F7F1E1'
      : '#161412';
    ctx.font = 'bold 21px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(bottle.labelTitle, 128, 78);

    ctx.fillStyle = bottle.labelAccent;
    ctx.font = 'bold 14px sans-serif';
    ctx.fillText(bottle.labelSub, 128, 114);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSmokeTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d');
  if (ctx) {
    const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
    g.addColorStop(0, 'rgba(225,222,218,0.28)');
    g.addColorStop(1, 'rgba(225,222,218,0.0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/* ==========================================================================
   3D REALISTIC BOTTLE BUILDER
   ========================================================================== */

function buildBottleMesh(
  bottle: BottleInfo,
  texturesToDispose: THREE.Texture[],
  goldMat: THREE.MeshStandardMaterial
): { group: THREE.Group; hitMesh: THREE.Mesh } {
  const g = new THREE.Group();
  const isSquare = bottle.shape === 'jw-black' || bottle.shape === 'jw-blue' || bottle.shape === 'jack';
  const isBeer = bottle.shape === 'beer';

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: bottle.glassHex,
    metalness: 0.08,
    roughness: 0.1,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    transparent: true,
    opacity: bottle.opacity ?? 0.88,
  });

  const liquidMat = new THREE.MeshStandardMaterial({
    color: bottle.liquidHex,
    roughness: 0.25,
    metalness: 0.1,
    emissive: bottle.liquidHex,
    emissiveIntensity: 0.12,
  });

  const capMat = new THREE.MeshStandardMaterial({
    color: bottle.capsuleHex,
    metalness: 0.45,
    roughness: 0.3,
  });

  const labelTex = createBottleLabelTexture(bottle);
  texturesToDispose.push(labelTex);
  const labelMat = new THREE.MeshStandardMaterial({
    map: labelTex,
    roughness: 0.55,
    metalness: 0.08,
  });

  let totalH = 0.30;
  let bodyW = 0.08;

  if (isSquare) {
    // Classic square whiskey bottle (Johnnie Walker Black/Blue, Jack Daniel's)
    totalH = bottle.shape === 'jw-blue' ? 0.34 : 0.31;
    bodyW = 0.082;
    const body = new THREE.Mesh(new THREE.BoxGeometry(bodyW, 0.20, bodyW), glassMat);
    body.position.y = 0.10;
    g.add(body);

    const liq = new THREE.Mesh(new THREE.BoxGeometry(bodyW - 0.012, 0.145, bodyW - 0.012), liquidMat);
    liq.position.y = 0.078;
    g.add(liq);

    const shoulder = new THREE.Mesh(
      new THREE.CylinderGeometry(0.018, bodyW * 0.62, 0.055, 4),
      glassMat
    );
    shoulder.rotation.y = Math.PI / 4;
    shoulder.position.y = 0.225;
    g.add(shoulder);

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.018, 0.068, 14), glassMat);
    neck.position.y = 0.278;
    g.add(neck);

    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.028, 16), capMat);
    cap.position.y = 0.31;
    g.add(cap);

    const goldRing = new THREE.Mesh(new THREE.TorusGeometry(0.018, 0.0025, 8, 18), goldMat);
    goldRing.rotation.x = Math.PI / 2;
    goldRing.position.y = 0.296;
    g.add(goldRing);

    // Front crisp printed label (angled cleanly on Johnnie Walker!)
    const lbl = new THREE.Mesh(new THREE.PlaneGeometry(bodyW * 0.88, 0.115), labelMat);
    lbl.position.set(0, 0.11, bodyW * 0.5 + 0.002);
    if (bottle.shape === 'jw-black' || bottle.shape === 'jw-blue') {
      lbl.rotation.z = -0.18;
    }
    g.add(lbl);
  } else if (isBeer) {
    // Slim long-neck green glass beer bottle (Stag / Heineken / Carlsberg)
    totalH = 0.24;
    bodyW = 0.058;
    const pts = [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(0.029, 0),
      new THREE.Vector2(0.030, 0.12),
      new THREE.Vector2(0.014, 0.185),
      new THREE.Vector2(0.012, 0.235),
      new THREE.Vector2(0.014, 0.242),
    ];
    const body = new THREE.Mesh(new THREE.LatheGeometry(pts, 20), glassMat);
    g.add(body);

    const liq = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.105, 16), liquidMat);
    liq.position.y = 0.06;
    g.add(liq);

    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.012, 16), capMat);
    cap.position.y = 0.245;
    g.add(cap);

    const lbl = new THREE.Mesh(
      new THREE.CylinderGeometry(0.031, 0.031, 0.074, 18, 1, true, -Math.PI * 0.36, Math.PI * 0.72),
      labelMat
    );
    lbl.position.y = 0.068;
    g.add(lbl);
  } else {
    // Round tall Whiskey (Jameson) or Bordeaux/Burgundy Wine Bottle
    const isWine = bottle.category === 'Wine';
    totalH = isWine ? 0.33 : 0.31;
    bodyW = isWine ? 0.078 : 0.076;
    const r = bodyW * 0.5;
    const pts = [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(r, 0),
      new THREE.Vector2(r, 0.195),
      new THREE.Vector2(r * 0.72, 0.225),
      new THREE.Vector2(0.016, 0.255),
      new THREE.Vector2(0.015, totalH),
    ];
    const body = new THREE.Mesh(new THREE.LatheGeometry(pts, 24), glassMat);
    g.add(body);

    const liq = new THREE.Mesh(new THREE.CylinderGeometry(r - 0.005, r - 0.005, 0.17, 18), liquidMat);
    liq.position.y = 0.09;
    g.add(liq);

    const capsule = new THREE.Mesh(new THREE.CylinderGeometry(0.0165, 0.0165, 0.048, 18), capMat);
    capsule.position.y = totalH - 0.02;
    g.add(capsule);

    const lbl = new THREE.Mesh(
      new THREE.CylinderGeometry(r + 0.0015, r + 0.0015, 0.102, 20, 1, true, -Math.PI * 0.38, Math.PI * 0.76),
      labelMat
    );
    lbl.position.y = 0.108;
    g.add(lbl);
  }

  const hitMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(bodyW * 0.68, bodyW * 0.68, totalH + 0.02, 10),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitMesh.position.y = totalH * 0.5;
  hitMesh.userData = { action: 'lounge-bottle', bottle };
  g.add(hitMesh);

  return { group: g, hitMesh };
}

/* ==========================================================================
   MAIN BUILDER — CIGAR LOUNGE TABLE + HUMIDOR + CUTTER + ASHTRAY + MINI BAR
   ========================================================================== */

export function buildCigarLounge(): CigarLoungeAssembly {
  const texturesToDispose: THREE.Texture[] = [];
  const clickables: THREE.Object3D[] = [];

  const walnutTex = createDarkWoodTexture('#2e180d', '#170a04');
  const cedarTex = createDarkWoodTexture('#8a5a32', '#5b361a');
  const lidTex = createHumidorLidEngravingTexture();
  const hygroTex = createHygrometerTexture();
  const smokeTex = createSmokeTexture();
  texturesToDispose.push(walnutTex, cedarTex, lidTex, hygroTex, smokeTex);

  const darkWoodMat = new THREE.MeshPhysicalMaterial({
    map: walnutTex,
    roughness: 0.28,
    metalness: 0.08,
    clearcoat: 0.55,
    clearcoatRoughness: 0.22,
  });

  const cedarMat = new THREE.MeshStandardMaterial({
    map: cedarTex,
    roughness: 0.78,
    metalness: 0.02,
  });

  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xd4af37,
    metalness: 0.92,
    roughness: 0.2,
  });

  const steelMat = new THREE.MeshStandardMaterial({
    color: 0xc9d0d8,
    metalness: 0.94,
    roughness: 0.16,
  });

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xf4f8fc,
    metalness: 0.05,
    roughness: 0.06,
    transparent: true,
    opacity: 0.42,
    clearcoat: 1.0,
    depthWrite: false,
  });

  const lidTopMat = new THREE.MeshPhysicalMaterial({
    map: lidTex,
    roughness: 0.18,
    metalness: 0.18,
    clearcoat: 0.9,
    clearcoatRoughness: 0.1,
  });

  const accentLightStripMat = new THREE.MeshStandardMaterial({
    color: 0xd4af37,
    emissive: 0xd4af37,
    emissiveIntensity: 0.55,
    roughness: 0.25,
  });

  /* --------------------------------------------------------------------------
     1. CIGAR LOUNGE LOW COFFEE TABLE (In front of Leather Couch, x=2.46, z=-2.12)
     -------------------------------------------------------------------------- */
  const loungeTableGroup = new THREE.Group();
  loungeTableGroup.name = 'cigar-lounge-table';
  loungeTableGroup.position.set(2.46, 0, -2.12);

  const tW = 0.64; // X width
  const tL = 1.44; // Z length
  const tH = 0.48; // Low coffee table height

  // Carved legs with antique gold foot caps
  [
    [-tW * 0.42, -tL * 0.42],
    [tW * 0.42, -tL * 0.42],
    [-tW * 0.42, tL * 0.42],
    [tW * 0.42, tL * 0.42],
  ].forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.055, tH - 0.05, 0.055), darkWoodMat);
    leg.position.set(lx, (tH - 0.05) * 0.5, lz);
    leg.castShadow = true;
    leg.receiveShadow = true;
    loungeTableGroup.add(leg);

    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.06, 0.062), goldMat);
    cap.position.set(lx, 0.03, lz);
    loungeTableGroup.add(cap);
  });

  // Lower stretcher shelf
  const lowerShelf = new THREE.Mesh(new THREE.BoxGeometry(tW - 0.14, 0.028, tL - 0.22), darkWoodMat);
  lowerShelf.position.y = 0.16;
  loungeTableGroup.add(lowerShelf);

  // Tabletop with gold inlaid trim bezel
  const tableTop = new THREE.Mesh(new THREE.BoxGeometry(tW, 0.052, tL), darkWoodMat);
  tableTop.position.y = tH - 0.026;
  tableTop.castShadow = true;
  tableTop.receiveShadow = true;
  loungeTableGroup.add(tableTop);

  const tableGoldTrim = new THREE.Mesh(new THREE.BoxGeometry(tW + 0.014, 0.012, tL + 0.014), goldMat);
  tableGoldTrim.position.y = tH - 0.026;
  loungeTableGroup.add(tableGoldTrim);

  // Subtle dark-gothic ambient accent strip tucked beneath table apron
  const tableGlowStrip = new THREE.Mesh(
    new THREE.BoxGeometry(tW - 0.08, 0.008, tL - 0.16),
    accentLightStripMat
  );
  tableGlowStrip.position.y = tH - 0.056;
  loungeTableGroup.add(tableGlowStrip);

  /* --------------------------------------------------------------------------
     2. ORNAMENTAL WOODEN CIGAR HUMIDOR BOX (Interactive hinged lid + 4 Cigars!)
     -------------------------------------------------------------------------- */
  const humidorGroup = new THREE.Group();
  humidorGroup.position.set(0.02, tH, 0.05);
  humidorGroup.rotation.y = -Math.PI / 2; // Opens facing the room (-X) & couch view!
  loungeTableGroup.add(humidorGroup);

  const hW = 0.44;
  const hD = 0.28;
  const hBaseH = 0.11;
  const wallT = 0.018;

  // Hollow cedar-lined walnut base walls (so real cigars sit INSIDE!)
  const hFloor = new THREE.Mesh(new THREE.BoxGeometry(hW, 0.016, hD), darkWoodMat);
  hFloor.position.y = 0.008;
  humidorGroup.add(hFloor);

  const hCedarBed = new THREE.Mesh(new THREE.BoxGeometry(hW - 0.036, 0.014, hD - 0.036), cedarMat);
  hCedarBed.position.y = 0.022;
  humidorGroup.add(hCedarBed);

  // Front/Back walls
  [-1, 1].forEach((sz) => {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(hW, hBaseH, wallT), darkWoodMat);
    wall.position.set(0, hBaseH * 0.5, sz * (hD * 0.5 - wallT * 0.5));
    wall.castShadow = true;
    humidorGroup.add(wall);
  });
  // Left/Right walls
  [-1, 1].forEach((sx) => {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(wallT, hBaseH, hD - wallT * 2), darkWoodMat);
    wall.position.set(sx * (hW * 0.5 - wallT * 0.5), hBaseH * 0.5, 0);
    wall.castShadow = true;
    humidorGroup.add(wall);
  });

  // Cedar tray dividers between cigars
  [-0.105, -0.005, 0.095].forEach((cx) => {
    const div = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.028, hD - 0.06), cedarMat);
    div.position.set(cx, 0.042, 0);
    humidorGroup.add(div);
  });

  // Brass corner guards + gold front clasp + twin rear brass hinges
  [-1, 1].forEach((sx) => {
    [-1, 1].forEach((sz) => {
      const corner = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.026, 0.028), goldMat);
      corner.position.set(sx * (hW * 0.5 - 0.006), 0.013, sz * (hD * 0.5 - 0.006));
      humidorGroup.add(corner);
    });
  });

  // Front gold keyhole clasp
  const clasp = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.036, 0.012), goldMat);
  clasp.position.set(0, hBaseH - 0.018, hD * 0.5 + 0.005);
  humidorGroup.add(clasp);

  // Hinged lid pivot at rear top edge (-Z)
  const lidPivot = new THREE.Group();
  lidPivot.position.set(0, hBaseH, -hD * 0.5 + wallT * 0.5);
  humidorGroup.add(lidPivot);

  const lidThick = 0.034;
  const lidBody = new THREE.Mesh(new THREE.BoxGeometry(hW, lidThick, hD), darkWoodMat);
  lidBody.position.set(0, lidThick * 0.5, hD * 0.5 - wallT * 0.5);
  lidBody.castShadow = true;
  lidPivot.add(lidBody);

  // Engraved gold Velumiratio crest plaque on top of humidor lid
  const lidPlaque = new THREE.Mesh(new THREE.PlaneGeometry(hW - 0.024, hD - 0.024), lidTopMat);
  lidPlaque.rotation.x = -Math.PI / 2;
  lidPlaque.position.set(0, lidThick + 0.001, hD * 0.5 - wallT * 0.5);
  lidPivot.add(lidPlaque);

  // Analog gold hygrometer dial recessed inside underside of lid!
  const hygro = new THREE.Mesh(
    new THREE.CircleGeometry(0.038, 24),
    new THREE.MeshStandardMaterial({ map: hygroTex, roughness: 0.3 })
  );
  hygro.rotation.x = Math.PI / 2;
  hygro.position.set(0, -0.002, hD * 0.5 - wallT * 0.5);
  lidPivot.add(hygro);

  const hygroBezel = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.004, 8, 24), goldMat);
  hygroBezel.rotation.x = Math.PI / 2;
  hygroBezel.position.set(0, -0.002, hD * 0.5 - wallT * 0.5);
  lidPivot.add(hygroBezel);

  // Twin rear gold brass hinges
  [-0.13, 0.13].forEach((hx) => {
    const hinge = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.056, 12), goldMat);
    hinge.rotation.z = Math.PI / 2;
    hinge.position.set(hx, 0, -0.004);
    lidPivot.add(hinge);
  });

  // Invisible direct hitbox for opening/closing humidor lid
  const lidHit = new THREE.Mesh(
    new THREE.BoxGeometry(hW + 0.04, 0.08, hD + 0.04),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  lidHit.position.set(0, 0.03, hD * 0.5 - wallT * 0.5);
  lidHit.userData = { action: 'lounge-humidor' };
  lidPivot.add(lidHit);
  clickables.push(lidHit);

  // 4 REALISTIC 3D TEXTURED CIGARS INSIDE HUMIDOR (Montecristo, La Morena, Cohiba, Romeo y Julieta)
  interface CigarAnimItem {
    id: string;
    group: THREE.Group;
    baseY: number;
    baseZ: number;
    currentLift: number;
  }
  const cigarItems: CigarAnimItem[] = [];

  HUMIDOR_CIGARS.forEach((info, idx) => {
    const cg = new THREE.Group();
    const xSlot = -0.15 + idx * 0.098;
    const baseY = 0.046;
    const baseZ = 0.0;
    cg.position.set(xSlot, baseY, baseZ);

    const wrapTex = createCigarWrapperTexture(info.wrapperHex);
    const bandTex = createCigarBandTexture(info);
    texturesToDispose.push(wrapTex, bandTex);

    const cMat = new THREE.MeshStandardMaterial({
      map: wrapTex,
      roughness: 0.84,
      metalness: 0.04,
    });
    const bMat = new THREE.MeshStandardMaterial({
      map: bandTex,
      roughness: 0.35,
      metalness: 0.42,
    });

    const cLen = 0.19 * info.lengthScale;
    const cR = 0.015 * info.radiusScale;

    // Main rolled tobacco cylinder (along Z inside humidor row)
    const body = new THREE.Mesh(new THREE.CylinderGeometry(cR, cR * 0.96, cLen, 18), cMat);
    body.rotation.x = Math.PI / 2;
    cg.add(body);

    // Rounded triple cap at head end (-Z)
    const cap = new THREE.Mesh(new THREE.SphereGeometry(cR, 14, 10), cMat);
    cap.scale.set(1, 1, 0.72);
    cap.position.z = -cLen * 0.5;
    cg.add(cap);

    // Open cut tobacco foot at foot end (+Z)
    const foot = new THREE.Mesh(
      new THREE.CircleGeometry(cR * 0.95, 16),
      new THREE.MeshStandardMaterial({ color: 0x3b2210, roughness: 0.95 })
    );
    foot.position.z = cLen * 0.5 + 0.001;
    cg.add(foot);

    // Authentic printed brand band hugging cigar cleanly
    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(cR + 0.0012, cR + 0.0012, 0.028, 20, 1, true),
      bMat
    );
    band.rotation.x = Math.PI / 2;
    band.rotation.y = Math.PI;
    band.position.z = -cLen * 0.2;
    cg.add(band);

    // Direct clickable hitbox for picking up cigar & opening its info card
    const cHit = new THREE.Mesh(
      new THREE.BoxGeometry(cR * 3.8, 0.055, cLen + 0.03),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    cHit.userData = { action: 'lounge-cigar', cigar: info };
    cg.add(cHit);
    clickables.push(cHit);

    humidorGroup.add(cg);
    cigarItems.push({ id: info.id, group: cg, baseY, baseZ, currentLift: 0 });
  });

  /* --------------------------------------------------------------------------
     3. LUXURY GOLD & STEEL CIGAR CUTTER (Next to Humidor on Lounge Table!)
     -------------------------------------------------------------------------- */
  const cutterGroup = new THREE.Group();
  cutterGroup.position.set(-0.09, tH + 0.008, -0.30);
  cutterGroup.rotation.y = 0.65;
  loungeTableGroup.add(cutterGroup);

  const cutterBodyL = new THREE.Group();
  const cutterBodyR = new THREE.Group();
  cutterGroup.add(cutterBodyL, cutterBodyR);

  // Two brushed-steel guillotine halves with antique-gold finger rings
  const ringGeo = new THREE.TorusGeometry(0.028, 0.006, 10, 24);
  const ringL = new THREE.Mesh(ringGeo, goldMat);
  ringL.rotation.x = Math.PI / 2;
  ringL.position.x = -0.044;
  cutterBodyL.add(ringL);

  const bladeL = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.008, 0.044), steelMat);
  bladeL.position.x = -0.016;
  cutterBodyL.add(bladeL);

  const ringR = new THREE.Mesh(ringGeo, goldMat);
  ringR.rotation.x = Math.PI / 2;
  ringR.position.x = 0.044;
  cutterBodyR.add(ringR);

  const bladeR = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.008, 0.044), steelMat);
  bladeR.position.x = 0.016;
  cutterBodyR.add(bladeR);

  const cutterHit = new THREE.Mesh(
    new THREE.BoxGeometry(0.16, 0.06, 0.09),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  cutterHit.position.y = 0.02;
  cutterHit.userData = { action: 'lounge-cutter' };
  cutterGroup.add(cutterHit);
  clickables.push(cutterHit);

  /* --------------------------------------------------------------------------
     4. LOUNGE CRYSTAL & GOLD ASHTRAY + FIXED CIGAR (Ember ON tip + rising smoke!)
     -------------------------------------------------------------------------- */
  const ashtrayGroup = new THREE.Group();
  ashtrayGroup.position.set(0.07, tH, -0.52);
  loungeTableGroup.add(ashtrayGroup);

  const aBase = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.09, 0.02, 20), glassMat);
  aBase.position.y = 0.01;
  ashtrayGroup.add(aBase);

  const aRim = new THREE.Mesh(new THREE.TorusGeometry(0.096, 0.014, 10, 28), glassMat);
  aRim.rotation.x = Math.PI / 2;
  aRim.position.y = 0.028;
  ashtrayGroup.add(aRim);

  const aGold = new THREE.Mesh(new THREE.TorusGeometry(0.098, 0.004, 8, 28), goldMat);
  aGold.rotation.x = Math.PI / 2;
  aGold.position.y = 0.033;
  ashtrayGroup.add(aGold);

  const restWrapTex = createCigarWrapperTexture('#4a2915');
  texturesToDispose.push(restWrapTex);
  const restCigarMat = new THREE.MeshStandardMaterial({ map: restWrapTex, roughness: 0.88 });

  const lcLen = 0.175;
  const lcR = 0.014;
  const lCigar = new THREE.Group();
  lCigar.position.set(0.015, 0.044, 0.0);
  lCigar.rotation.y = 0.55;
  lCigar.rotation.z = -0.1;

  const lBody = new THREE.Mesh(new THREE.CylinderGeometry(lcR, lcR * 0.96, lcLen, 16), restCigarMat);
  lBody.rotation.z = Math.PI / 2;
  lBody.castShadow = true;
  lCigar.add(lBody);

  const lCap = new THREE.Mesh(new THREE.SphereGeometry(lcR, 12, 10), restCigarMat);
  lCap.scale.set(0.65, 1, 1);
  lCap.position.x = lcLen * 0.5;
  lCigar.add(lCap);

  const lAsh = new THREE.Mesh(
    new THREE.CylinderGeometry(lcR * 0.94, lcR * 0.96, 0.014, 14),
    new THREE.MeshStandardMaterial({ color: 0x5c5854, roughness: 0.96 })
  );
  lAsh.rotation.z = Math.PI / 2;
  lAsh.position.x = -lcLen * 0.5 - 0.005;
  lCigar.add(lAsh);

  const lEmber = new THREE.Mesh(
    new THREE.SphereGeometry(lcR * 0.72, 10, 10),
    new THREE.MeshBasicMaterial({ color: 0xff5a18 })
  );
  lEmber.scale.set(0.55, 0.95, 0.95);
  lEmber.position.x = -lcLen * 0.5 - 0.01;
  lCigar.add(lEmber);

  const loungeEmberLight = new THREE.PointLight(0xff6b24, 0.24, 0.7, 2.0);
  loungeEmberLight.position.set(-lcLen * 0.5 - 0.012, 0.016, 0);
  lCigar.add(loungeEmberLight);

  ashtrayGroup.add(lCigar);

  lCigar.updateMatrix();
  const loungeTipPos = new THREE.Vector3(-lcLen * 0.5 - 0.01, 0, 0).applyMatrix4(lCigar.matrix);
  const smokeWisps: Array<{ sprite: THREE.Sprite; phase: number }> = [];
  for (let i = 0; i < 4; i++) {
    const wisp = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: smokeTex,
        transparent: true,
        opacity: 0.22 - i * 0.04,
        depthWrite: false,
      })
    );
    wisp.scale.setScalar(0.032 + i * 0.02);
    wisp.position.set(loungeTipPos.x, loungeTipPos.y + 0.02 + i * 0.045, loungeTipPos.z);
    ashtrayGroup.add(wisp);
    smokeWisps.push({ sprite: wisp, phase: i * 0.25 });
  }

  /* --------------------------------------------------------------------------
     5. CASTLE LUXURY MINI BAR (Front-right open corner, x=4.38, z=3.30, facing -X)
     -------------------------------------------------------------------------- */
  const miniBarGroup = new THREE.Group();
  miniBarGroup.name = 'castle-mini-bar';
  miniBarGroup.position.set(5.06, 0, 4.10);
  miniBarGroup.rotation.y = -Math.PI / 2; // Flush against right wall (Drawing Table side), front faces -X beside Bells!

  const bW = 1.62;
  const bD = 0.52;
  const counterH = 0.92;
  const hutchH = 1.84;

  // Lower cabinet body
  const cabBody = new THREE.Mesh(new THREE.BoxGeometry(bW, counterH - 0.04, bD), darkWoodMat);
  cabBody.position.y = (counterH - 0.04) * 0.5;
  cabBody.castShadow = true;
  cabBody.receiveShadow = true;
  miniBarGroup.add(cabBody);

  // Ornamental gold cabinet door frames on front (+Z local → -X world)
  [-0.38, 0.38].forEach((dx) => {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.64, 0.022), goldMat);
    frame.position.set(dx, 0.44, bD * 0.5 + 0.002);
    miniBarGroup.add(frame);

    const inlay = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.60, 0.026), darkWoodMat);
    inlay.position.set(dx, 0.44, bD * 0.5 + 0.004);
    miniBarGroup.add(inlay);

    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.016, 12, 10), goldMat);
    knob.position.set(dx > 0 ? dx - 0.22 : dx + 0.22, 0.48, bD * 0.5 + 0.024);
    miniBarGroup.add(knob);
  });

  // Countertop slab (dark marble/obsidian gloss + gold rim)
  const counterTop = new THREE.Mesh(
    new THREE.BoxGeometry(bW + 0.06, 0.042, bD + 0.08),
    new THREE.MeshPhysicalMaterial({ color: 0x111216, roughness: 0.16, metalness: 0.25, clearcoat: 0.9 })
  );
  counterTop.position.y = counterH;
  counterTop.receiveShadow = true;
  miniBarGroup.add(counterTop);

  const counterGoldTrim = new THREE.Mesh(new THREE.BoxGeometry(bW + 0.072, 0.012, bD + 0.092), goldMat);
  counterGoldTrim.position.y = counterH;
  miniBarGroup.add(counterGoldTrim);

  // Back display hutch wall + antique gold frame + upper crown molding
  const hutchBack = new THREE.Mesh(new THREE.BoxGeometry(bW, hutchH - counterH, 0.04), darkWoodMat);
  hutchBack.position.set(0, counterH + (hutchH - counterH) * 0.5, -bD * 0.5 + 0.02);
  miniBarGroup.add(hutchBack);

  [-1, 1].forEach((sx) => {
    const side = new THREE.Mesh(new THREE.BoxGeometry(0.042, hutchH - counterH, 0.28), darkWoodMat);
    side.position.set(sx * (bW * 0.5 - 0.02), counterH + (hutchH - counterH) * 0.5, -bD * 0.5 + 0.14);
    miniBarGroup.add(side);
  });

  const crown = new THREE.Mesh(new THREE.BoxGeometry(bW + 0.08, 0.06, 0.34), darkWoodMat);
  crown.position.set(0, hutchH + 0.03, -bD * 0.5 + 0.16);
  miniBarGroup.add(crown);

  const crownGold = new THREE.Mesh(new THREE.BoxGeometry(bW + 0.09, 0.014, 0.35), goldMat);
  crownGold.position.set(0, hutchH + 0.055, -bD * 0.5 + 0.16);
  miniBarGroup.add(crownGold);

  // Illuminated upper shelf (y = 1.38) holding Whiskeys!
  const shelfY = 1.38;
  const upperShelf = new THREE.Mesh(new THREE.BoxGeometry(bW - 0.06, 0.028, 0.26), darkWoodMat);
  upperShelf.position.set(0, shelfY, -bD * 0.5 + 0.14);
  miniBarGroup.add(upperShelf);

  const shelfGlow = new THREE.Mesh(new THREE.BoxGeometry(bW - 0.16, 0.01, 0.018), accentLightStripMat);
  shelfGlow.position.set(0, hutchH - 0.01, -bD * 0.5 + 0.22);
  miniBarGroup.add(shelfGlow);

  const barLight = new THREE.PointLight(0xffdfb0, 0.85, 2.8, 1.8);
  barLight.position.set(0, hutchH - 0.08, 0.02);
  miniBarGroup.add(barLight);

  // Arrange 10 realistic 3D bottles cleanly:
  // Upper shelf (y = 1.394): 4 Whiskeys (Johnnie Walker Black, Blue, Jack Daniel's, Jameson)
  // Counter back row (y = 0.921): 3 Wines + 3 Beers neatly spaced
  const whiskeys = MINI_BAR_BOTTLES.filter((b) => b.category === 'Whiskey');
  whiskeys.forEach((b, i) => {
    const { group, hitMesh } = buildBottleMesh(b, texturesToDispose, goldMat);
    group.position.set(-0.48 + i * 0.32, shelfY + 0.014, -bD * 0.5 + 0.14);
    miniBarGroup.add(group);
    clickables.push(hitMesh);
  });

  const lowerBottles = MINI_BAR_BOTTLES.filter((b) => b.category !== 'Whiskey');
  lowerBottles.forEach((b, i) => {
    const { group, hitMesh } = buildBottleMesh(b, texturesToDispose, goldMat);
    const xPos = -0.60 + i * 0.24;
    const zPos = b.category === 'Wine' ? -0.10 : -0.06;
    group.position.set(xPos, counterH + 0.021, zPos);
    miniBarGroup.add(group);
    clickables.push(hitMesh);
  });

  // Display Glasses on front edge of bar counter (2 whiskey tumblers + 2 wine glasses)
  [-0.50, -0.34].forEach((gx) => {
    const tumbler = new THREE.Mesh(
      new THREE.CylinderGeometry(0.036, 0.032, 0.084, 16, 1, true),
      glassMat
    );
    tumbler.position.set(gx, counterH + 0.063, 0.14);
    miniBarGroup.add(tumbler);

    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.014, 16), glassMat);
    base.position.set(gx, counterH + 0.028, 0.14);
    miniBarGroup.add(base);
  });

  [0.34, 0.50].forEach((gx) => {
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.032, 0.008, 16), glassMat);
    foot.position.set(gx, counterH + 0.025, 0.14);
    miniBarGroup.add(foot);

    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.088, 10), glassMat);
    stem.position.set(gx, counterH + 0.072, 0.14);
    miniBarGroup.add(stem);

    const bowl = new THREE.Mesh(
      new THREE.SphereGeometry(0.036, 16, 12, 0, Math.PI * 2, Math.PI * 0.4, Math.PI * 0.6),
      glassMat
    );
    bowl.position.set(gx, counterH + 0.142, 0.14);
    miniBarGroup.add(bowl);
  });

  // Two matching mahogany & brass bar stools positioned neatly in front of the bar
  const stoolLeatherMat = new THREE.MeshStandardMaterial({
    color: 0x5c141d,
    roughness: 0.62,
    metalness: 0.08,
  });
  [-0.42, 0.42].forEach((sx) => {
    const stool = new THREE.Group();
    stool.position.set(sx, 0, 0.56);

    const baseDisc = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.19, 0.04, 18),
      goldMat
    );
    baseDisc.position.y = 0.02;
    stool.add(baseDisc);

    const post = new THREE.Mesh(
      new THREE.CylinderGeometry(0.032, 0.04, 0.60, 12),
      darkWoodMat
    );
    post.position.y = 0.34;
    stool.add(post);

    const footRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.145, 0.012, 8, 20),
      goldMat
    );
    footRing.rotation.x = Math.PI / 2;
    footRing.position.y = 0.23;
    stool.add(footRing);

    const cushion = new THREE.Mesh(
      new THREE.CylinderGeometry(0.165, 0.155, 0.068, 20),
      stoolLeatherMat
    );
    cushion.position.y = 0.66;
    cushion.castShadow = true;
    stool.add(cushion);

    const seatRim = new THREE.Mesh(
      new THREE.TorusGeometry(0.162, 0.011, 8, 20),
      goldMat
    );
    seatRim.rotation.x = Math.PI / 2;
    seatRim.position.y = 0.635;
    stool.add(seatRim);

    miniBarGroup.add(stool);
  });

  /* --------------------------------------------------------------------------
     6. INTERACTION & SMOOTH ANIMATION STATE
     -------------------------------------------------------------------------- */
  let humidorOpen = false;
  let currentLidAngle = 0;
  let selectedCigarId: string | null = null;
  let cutterSnipTimer = 0;
  let gothicMode = false;

  const isHumidorOpen = () => humidorOpen;
  const setHumidorOpen = (open: boolean) => {
    humidorOpen = open;
  };
  const toggleHumidor = () => {
    humidorOpen = !humidorOpen;
    return humidorOpen;
  };
  const setSelectedCigarId = (id: string | null) => {
    selectedCigarId = id;
    if (id && !humidorOpen) {
      humidorOpen = true;
    }
  };
  const triggerCutterSnip = () => {
    cutterSnipTimer = 1.0;
  };
  const setDarkGothic = (isGothic: boolean) => {
    gothicMode = isGothic;
    if (isGothic) {
      accentLightStripMat.color.setHex(0x7c3aed);
      accentLightStripMat.emissive.setHex(0x2dd4bf);
      accentLightStripMat.emissiveIntensity = 0.72;
      barLight.color.setHex(0xd4af37);
      barLight.intensity = 1.05;
    } else {
      accentLightStripMat.color.setHex(0xd4af37);
      accentLightStripMat.emissive.setHex(0xd4af37);
      accentLightStripMat.emissiveIntensity = 0.42;
      barLight.color.setHex(0xffdfb0);
      barLight.intensity = 0.85;
    }
  };

  const update = (elapsed: number, dt: number) => {
    const safeDt = Number.isFinite(dt) && dt > 0 ? Math.min(0.05, dt) : 0;

    // Smooth humidor lid swing (0° closed ↔ -102° open backward!)
    const targetLid = humidorOpen ? -1.78 : 0;
    currentLidAngle = THREE.MathUtils.damp(currentLidAngle, targetLid, 4.8, safeDt);
    lidPivot.rotation.x = currentLidAngle;

    // Selected cigar smoothly lifts out of cedar row for inspection!
    cigarItems.forEach((item) => {
      const targetLift = selectedCigarId === item.id ? 1 : 0;
      item.currentLift = THREE.MathUtils.damp(item.currentLift, targetLift, 6.0, safeDt);
      item.group.position.y = item.baseY + item.currentLift * 0.14;
      item.group.position.z = item.baseZ + item.currentLift * 0.05;
      item.group.rotation.x = -item.currentLift * 0.22;
    });

    // Quick double-guillotine cigar cutter snip animation
    if (cutterSnipTimer > 0) {
      cutterSnipTimer = Math.max(0, cutterSnipTimer - safeDt * 1.9);
      const snipAmt = Math.sin(cutterSnipTimer * Math.PI) * 0.014;
      cutterBodyL.position.x = snipAmt;
      cutterBodyR.position.x = -snipAmt;
    } else {
      cutterBodyL.position.x = 0;
      cutterBodyR.position.x = 0;
    }

    // Subtle ember glow breathe & delicate smoke wisps rising UP from exact tip
    loungeEmberLight.intensity =
      (gothicMode ? 0.34 : 0.24) + Math.sin(elapsed * 4.5) * 0.06 + Math.cos(elapsed * 8.3) * 0.03;

    smokeWisps.forEach(({ sprite, phase }) => {
      const t = (elapsed * 0.28 + phase) % 1;
      sprite.position.set(
        loungeTipPos.x + Math.sin(elapsed * 1.6 + phase * 6.28) * 0.014 * t,
        loungeTipPos.y + 0.018 + t * 0.22,
        loungeTipPos.z + Math.cos(elapsed * 1.3 + phase * 6.28) * 0.01 * t
      );
      sprite.scale.setScalar(0.028 + t * 0.075);
      (sprite.material as THREE.SpriteMaterial).opacity = (1 - t) * 0.22;
    });
  };

  const dispose = () => {
    texturesToDispose.forEach((t) => t.dispose());
    [loungeTableGroup, miniBarGroup].forEach((root) => {
      root.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry?.dispose();
          const mats = Array.isArray(m.material) ? m.material : [m.material];
          mats.forEach((mat) => mat?.dispose?.());
        }
      });
    });
  };

  return {
    loungeTableGroup,
    miniBarGroup,
    clickables,
    isHumidorOpen,
    setHumidorOpen,
    toggleHumidor,
    setSelectedCigarId,
    triggerCutterSnip,
    setDarkGothic,
    update,
    dispose,
  };
}
