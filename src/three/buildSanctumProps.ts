import * as THREE from 'three';

function createIlluminatedLatinCoverTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 680;
  const ctx = c.getContext('2d');
  if (ctx) {
    // Deep oxblood/black-baccara leather background
    const bg = ctx.createLinearGradient(0, 0, 512, 680);
    bg.addColorStop(0, '#270408');
    bg.addColorStop(0.5, '#3A020D');
    bg.addColorStop(1, '#1A0206');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 512, 680);

    // Ornate double gold frame
    ctx.strokeStyle = '#D4AF37';
    ctx.lineWidth = 10;
    ctx.strokeRect(24, 24, 464, 632);
    ctx.lineWidth = 3;
    ctx.strokeRect(42, 42, 428, 596);

    // Corner filigree squares
    ctx.fillStyle = '#D4AF37';
    [
      [24, 24],
      [464, 24],
      [24, 632],
      [464, 632],
    ].forEach(([cx, cy]) => {
      ctx.fillRect(cx - 4, cy - 4, 32, 32);
    });

    // Huge Illuminated First Letter "A"
    ctx.fillStyle = '#5C0A1A';
    ctx.fillRect(148, 125, 216, 216);
    ctx.strokeStyle = '#EBD078';
    ctx.lineWidth = 6;
    ctx.strokeRect(148, 125, 216, 216);

    ctx.fillStyle = '#F3DFA0';
    ctx.font = 'bold 165px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('A', 256, 242);

    // Calligraphy Latin title
    ctx.fillStyle = '#EBD078';
    ctx.font = 'italic 44px Georgia, serif';
    ctx.fillText('Codex Velumiratio', 256, 430);
    ctx.fillStyle = '#D4AF37';
    ctx.font = '24px Georgia, serif';
    ctx.fillText('ARMA VIRUMQUE CANO', 256, 488);
    ctx.font = 'italic 20px Georgia, serif';
    ctx.fillStyle = '#DFC487';
    ctx.fillText('Black Baccara Ink · MMXXVI', 256, 560);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createGuestbookCoverTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 680;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#1D090C';
    ctx.fillRect(0, 0, 512, 680);

    // Gold border & tooling
    ctx.strokeStyle = '#D4AF37';
    ctx.lineWidth = 12;
    ctx.strokeRect(22, 22, 468, 636);
    ctx.lineWidth = 3;
    ctx.strokeRect(46, 46, 420, 588);

    // Big embossed gold W
    ctx.fillStyle = '#F3DFA0';
    ctx.font = 'bold 190px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('W', 256, 275);

    ctx.fillStyle = '#D4AF37';
    ctx.font = 'italic 48px Georgia, serif';
    ctx.fillText('Guestbook', 256, 450);

    ctx.font = '22px Georgia, serif';
    ctx.fillStyle = '#EBD078';
    ctx.fillText("Velumiratio's Castle", 256, 518);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createFirstPageParchmentTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 640;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#EDE2C9';
    ctx.fillRect(0, 0, 512, 640);

    // Subtle aged margin
    ctx.strokeStyle = '#8B6D35';
    ctx.lineWidth = 4;
    ctx.strokeRect(28, 28, 456, 584);

    // Illuminated drop-cap box
    ctx.fillStyle = '#3A020D';
    ctx.fillRect(48, 52, 130, 130);
    ctx.strokeStyle = '#D4AF37';
    ctx.lineWidth = 5;
    ctx.strokeRect(48, 52, 130, 130);
    ctx.fillStyle = '#F3DFA0';
    ctx.font = 'bold 104px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('A', 113, 122);

    // Latin calligraphy lines in Black Baccara Rose Ink
    ctx.fillStyle = '#3A020D';
    ctx.textAlign = 'left';
    ctx.font = 'italic 28px Georgia, serif';
    ctx.fillText('rma virumque cano,', 192, 92);
    ctx.fillText('Troiae qui primus ab', 192, 134);
    ctx.fillText('oris Italiam venit...', 192, 174);

    ctx.font = '24px Georgia, serif';
    const lines = [
      'Non quia difficilia sunt',
      'non audemus, sed quia',
      'non audemus difficilia',
      'sunt. Littera scripta',
      'manet in aeternum.',
    ];
    lines.forEach((ln, i) => {
      ctx.fillText(ln, 54, 250 + i * 52);
    });
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createFeatherQuillTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 256, 512);
    const cx = 128;

    // Soft feathered silhouette (tapered bottom calamus, fuller curved mid vane, delicate arched tip)
    const getHalfWidth = (t: number, side: number) => {
      // t = 0 at top tip, 1 at bottom base
      if (t > 0.92) return 0;
      const arch = Math.sin(Math.pow(t, 0.72) * Math.PI);
      const asym = side < 0 ? 0.76 : 1.08;
      // Subtle natural feather notches
      let notch = 1;
      if (t > 0.34 && t < 0.37 && side > 0) notch = 0.62;
      if (t > 0.56 && t < 0.59 && side < 0) notch = 0.68;
      if (t > 0.22 && t < 0.24 && side > 0) notch = 0.78;
      return arch * 82 * asym * notch;
    };

    // Soft base fill gradient (white/cream -> delicate warm ivory)
    for (let y = 18; y < 468; y += 2) {
      const t = (y - 18) / 450;
      const spineX = cx + Math.sin(t * Math.PI) * 14 - t * 6;
      const wL = getHalfWidth(t, -1);
      const wR = getHalfWidth(t, 1);

      const g = ctx.createLinearGradient(spineX - wL, y, spineX + wR, y);
      g.addColorStop(0, '#DFD5C0');
      g.addColorStop(0.35, '#F8F4EA');
      g.addColorStop(0.55, '#FDFBF5');
      g.addColorStop(0.85, '#EDE3CE');
      g.addColorStop(1, '#D5C8AF');
      ctx.strokeStyle = g;
      ctx.lineWidth = 2.4;

      // Angled feathery barbs sloping softly upward from spine
      const sweep = -18 * (1 - t * 0.45);
      if (wL > 2) {
        ctx.beginPath();
        ctx.moveTo(spineX, y);
        ctx.quadraticCurveTo(spineX - wL * 0.55, y + sweep * 0.45, spineX - wL, y + sweep);
        ctx.stroke();
      }
      if (wR > 2) {
        ctx.beginPath();
        ctx.moveTo(spineX, y);
        ctx.quadraticCurveTo(spineX + wR * 0.55, y + sweep * 0.45, spineX + wR, y + sweep);
        ctx.stroke();
      }
    }

    // Fine ivory barb highlights for soft velvety texture
    ctx.strokeStyle = 'rgba(255,255,255,0.65)';
    ctx.lineWidth = 1.0;
    for (let y = 32; y < 430; y += 8) {
      const t = (y - 18) / 450;
      const spineX = cx + Math.sin(t * Math.PI) * 14 - t * 6;
      const wL = getHalfWidth(t, -1) * 0.9;
      const wR = getHalfWidth(t, 1) * 0.9;
      const sweep = -18 * (1 - t * 0.45);
      ctx.beginPath();
      ctx.moveTo(spineX, y);
      ctx.lineTo(spineX - wL, y + sweep);
      ctx.moveTo(spineX, y);
      ctx.lineTo(spineX + wR, y + sweep);
      ctx.stroke();
    }

    // Ink dip stain at lower edge of vane (#3D0A12 / #5C0A1A)
    const inkGrad = ctx.createLinearGradient(0, 390, 0, 470);
    inkGrad.addColorStop(0, 'rgba(61, 10, 18, 0)');
    inkGrad.addColorStop(0.55, 'rgba(92, 10, 26, 0.72)');
    inkGrad.addColorStop(1, 'rgba(61, 10, 18, 0.96)');
    ctx.globalCompositeOperation = 'source-atop';
    ctx.fillStyle = inkGrad;
    ctx.fillRect(0, 388, 256, 86);
    ctx.globalCompositeOperation = 'source-over';

    // Crisp central ivory rachis (feather spine)
    ctx.beginPath();
    ctx.moveTo(cx - 6, 480);
    for (let y = 468; y >= 18; y -= 6) {
      const t = (y - 18) / 450;
      const spineX = cx + Math.sin(t * Math.PI) * 14 - t * 6;
      ctx.lineTo(spineX, y);
    }
    ctx.strokeStyle = '#EFE6D2';
    ctx.lineWidth = 4.2;
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCuppedPetalGeometry(width: number, height: number, curl: number): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(width, height, 6, 8);
  geo.translate(0, height / 2, 0);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const v = THREE.MathUtils.clamp(y / height, 0, 1); // 0 bottom, 1 top edge
    const u = THREE.MathUtils.clamp(x / (width / 2), -1, 1); // -1 left, 1 right

    // Taper base narrowly like a real rose petal and widen gracefully near rounded top
    const widthProfile = 0.28 + Math.sin(Math.pow(v, 0.65) * Math.PI * 0.88) * 0.88;
    const nx = x * widthProfile;

    // Gentle heart-shaped petal lip contour
    const topRound = v > 0.7 ? -Math.abs(u) * (v - 0.7) * height * 0.32 : 0;
    const ny = y + topRound;

    // Cup inward across U + recurve velvety outer lip outward at top (v -> 1)
    const cupZ = -Math.pow(u, 2) * width * 0.24 * Math.sin(v * Math.PI * 0.9);
    const flareZ = Math.pow(v, 2.1) * curl * (1 - Math.abs(u) * 0.22);
    pos.setXYZ(i, nx, ny, cupZ + flareZ);
  }
  geo.computeVertexNormals();
  return geo;
}

function createBlackBaccaraPetalTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  if (ctx) {
    // Authentic Black Baccara velvety gradient: deep blood-burgundy core -> almost black-burgundy edges
    const vGrad = ctx.createLinearGradient(0, 128, 0, 0);
    vGrad.addColorStop(0.0, '#1C0206');
    vGrad.addColorStop(0.35, '#2E030B');
    vGrad.addColorStop(0.75, '#38050E');
    vGrad.addColorStop(1.0, '#140104');
    ctx.fillStyle = vGrad;
    ctx.fillRect(0, 0, 128, 128);

    // Darken side edges for crisp velvety depth
    const hGrad = ctx.createLinearGradient(0, 0, 128, 0);
    hGrad.addColorStop(0.0, 'rgba(12, 1, 3, 0.72)');
    hGrad.addColorStop(0.24, 'rgba(12, 1, 3, 0.0)');
    hGrad.addColorStop(0.76, 'rgba(12, 1, 3, 0.0)');
    hGrad.addColorStop(1.0, 'rgba(12, 1, 3, 0.72)');
    ctx.fillStyle = hGrad;
    ctx.fillRect(0, 0, 128, 128);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export interface WritersTableScene {
  group: THREE.Group;
  emberLight: THREE.PointLight;
  dispose: () => void;
}

/**
 * Adds the Writer's Table Black Baccara Rose Ink scene onto existing open areas
 * of The Sanctum main table (top surface y = 0.945) without moving any existing items:
 *  - Black Baccara Rose ink pot + feathered quill + velvet rose petal
 *  - Cigar in crystal/gold ashtray with warm glowing ember
 *  - Whiskey glass with translucent amber liquid & ice cubes
 *  - Ancient Latin Book (leather-bound, gold edges, illuminated first letter cover + peek page)
 *  - Carved mahogany leather armchair behind the table
 */
export function buildWritersTableScene(): WritersTableScene {
  const group = new THREE.Group();
  group.name = 'writers-table-black-baccara-scene';

  const tableTopY = 0.945;

  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xd4af37,
    metalness: 0.9,
    roughness: 0.24,
  });

  const blackBaccaraInkMat = new THREE.MeshPhysicalMaterial({
    color: 0x3a020d,
    emissive: new THREE.Color(0x270408),
    emissiveIntensity: 0.35,
    metalness: 0.12,
    roughness: 0.08,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
  });

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xeef2f5,
    transparent: true,
    opacity: 0.34,
    roughness: 0.06,
    metalness: 0.08,
    clearcoat: 1.0,
  });

  const darkWoodMat = new THREE.MeshStandardMaterial({
    color: 0x2a180f,
    roughness: 0.42,
    metalness: 0.15,
  });

  const leatherMat = new THREE.MeshStandardMaterial({
    color: 0x250b0e,
    roughness: 0.62,
    metalness: 0.08,
  });

  // 1. Black Baccara Rose Ink Pot + Quill (front-left open space near existing inkwell)
  const inkGroup = new THREE.Group();
  inkGroup.position.set(-1.38, tableTopY, 0.56);

  // Brass tray saucer under inkwell
  const saucer = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.095, 0.014, 24),
    goldMat
  );
  saucer.position.y = 0.007;
  inkGroup.add(saucer);

  // Cut-glass inkwell body
  const potGlass = new THREE.Mesh(
    new THREE.CylinderGeometry(0.062, 0.072, 0.095, 8),
    glassMat
  );
  potGlass.position.y = 0.06;
  inkGroup.add(potGlass);

  // Deep Black Baccara Rose ink inside (#3A020D / #5C0A1A)
  const inkFill = new THREE.Mesh(
    new THREE.CylinderGeometry(0.052, 0.062, 0.064, 8),
    blackBaccaraInkMat
  );
  inkFill.position.y = 0.046;
  inkGroup.add(inkFill);

  // Gold inkwell collar
  const collar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.036, 0.048, 0.025, 16),
    goldMat
  );
  collar.position.y = 0.115;
  inkGroup.add(collar);

  // Real curved White / Cream Feather Quill dipped in Black Baccara Rose Ink (#3D0A12)
  const featherTex = createFeatherQuillTexture();
  const quillGroup = new THREE.Group();
  quillGroup.position.set(0.008, 0.092, -0.005);
  quillGroup.rotation.set(-0.32, 0.28, 0.42);

  // Curved natural ivory quill shaft (calamus + rachis)
  const quillCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.025, 0),
    new THREE.Vector3(0.004, 0.09, 0.008),
    new THREE.Vector3(0.018, 0.22, 0.024),
    new THREE.Vector3(0.038, 0.34, 0.048),
  ]);
  const shaftMat = new THREE.MeshStandardMaterial({ color: 0xf4ecdc, roughness: 0.4 });
  const shaft = new THREE.Mesh(
    new THREE.TubeGeometry(quillCurve, 18, 0.0048, 8, false),
    shaftMat
  );
  quillGroup.add(shaft);

  // Sharp ink-dipped quill nib tip (#3D0A12 Black Baccara Rose Ink)
  const nibTip = new THREE.Mesh(
    new THREE.ConeGeometry(0.007, 0.042, 8),
    new THREE.MeshPhysicalMaterial({
      color: 0x3d0a12,
      emissive: new THREE.Color(0x270408),
      emissiveIntensity: 0.4,
      roughness: 0.14,
      metalness: 0.35,
      clearcoat: 1.0,
    })
  );
  nibTip.rotation.x = Math.PI;
  nibTip.position.set(0, -0.024, 0);
  quillGroup.add(nibTip);

  // Sculpted 3D curved white/cream feather vane (soft barbs + notched natural contour)
  const featherGeo = new THREE.PlaneGeometry(0.115, 0.29, 8, 16);
  const fPos = featherGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < fPos.count; i++) {
    const fx = fPos.getX(i);
    const fy = fPos.getY(i);
    const t = THREE.MathUtils.clamp((fy + 0.145) / 0.29, 0, 1); // 0 bottom, 1 top
    const curveX = Math.pow(t, 1.45) * 0.034;
    const curveZ = Math.pow(t, 1.55) * 0.046 - Math.pow(fx / 0.058, 2) * 0.014;
    fPos.setXYZ(i, fx + curveX, fy, curveZ);
  }
  featherGeo.computeVertexNormals();

  const featherMat = new THREE.MeshStandardMaterial({
    map: featherTex,
    alphaTest: 0.22,
    transparent: true,
    roughness: 0.84,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });
  const featherVane = new THREE.Mesh(featherGeo, featherMat);
  featherVane.position.set(0.005, 0.215, 0.008);
  featherVane.rotation.y = 0.25;
  quillGroup.add(featherVane);

  // Soft secondary crossed barb layer for authentic 3D feather fullness from every orbit angle
  const featherVane2 = featherVane.clone();
  featherVane2.rotation.y = 0.62;
  featherVane2.scale.set(0.88, 0.96, 1);
  quillGroup.add(featherVane2);

  inkGroup.add(quillGroup);

  // Two velvety Black Baccara rose petals beside ink pot
  const petalMat = new THREE.MeshStandardMaterial({
    color: 0x2b030a,
    emissive: new THREE.Color(0x0f0104),
    emissiveIntensity: 0.06,
    roughness: 0.85,
    side: THREE.DoubleSide,
  });
  const p1 = new THREE.Mesh(new THREE.CircleGeometry(0.042, 12), petalMat);
  p1.rotation.x = -Math.PI / 2 + 0.08;
  p1.scale.set(1.25, 0.88, 1);
  p1.position.set(0.14, 0.005, 0.08);
  inkGroup.add(p1);
  const p2 = p1.clone();
  p2.scale.set(0.95, 0.75, 1);
  p2.position.set(0.19, 0.006, 0.02);
  p2.rotation.z = 0.9;
  inkGroup.add(p2);

  group.add(inkGroup);

  // 1b. SINGLE BLACK BACCARA ROSE in Small Clear Glass Vase (symbol of Black Baccara Rose Ink)
  // Flat on main table beside the Ink Pot, completely clear of pens, car, and Latin book!
  const roseVaseGroup = new THREE.Group();
  roseVaseGroup.name = 'black-baccara-rose-vase';
  roseVaseGroup.position.set(-1.06, tableTopY, 0.72);

  // Small clear curved cut-glass bud vase (flat base seated flush at y = 0)
  const vaseProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.056, 0.0),
    new THREE.Vector2(0.072, 0.048),
    new THREE.Vector2(0.068, 0.115),
    new THREE.Vector2(0.036, 0.185),
    new THREE.Vector2(0.046, 0.225),
    new THREE.Vector2(0.042, 0.228),
    new THREE.Vector2(0.031, 0.184),
    new THREE.Vector2(0.058, 0.11),
    new THREE.Vector2(0.052, 0.015),
    new THREE.Vector2(0.0, 0.015),
  ];
  const vaseGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0xf4f9ff,
    transparent: true,
    opacity: 0.32,
    roughness: 0.06,
    metalness: 0.08,
    clearcoat: 1.0,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const vaseMesh = new THREE.Mesh(new THREE.LatheGeometry(vaseProfile, 28), vaseGlassMat);
  roseVaseGroup.add(vaseMesh);

  // Delicate gold rim ring on bud vase neck
  const vaseGoldRim = new THREE.Mesh(new THREE.TorusGeometry(0.044, 0.004, 8, 24), goldMat);
  vaseGoldRim.rotation.x = Math.PI / 2;
  vaseGoldRim.position.y = 0.225;
  roseVaseGroup.add(vaseGoldRim);

  // Clear slightly cool water inside the vase
  const vaseWaterMat = new THREE.MeshPhysicalMaterial({
    color: 0xd0ebf5,
    transparent: true,
    opacity: 0.42,
    roughness: 0.08,
    clearcoat: 0.9,
    depthWrite: false,
  });
  const vaseWater = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.052, 0.118, 24), vaseWaterMat);
  vaseWater.position.y = 0.072;
  roseVaseGroup.add(vaseWater);

  // Green stem curving down into vase water & rising above rim
  const stemMat = new THREE.MeshStandardMaterial({ color: 0x1d401e, roughness: 0.72 });
  const leafMat = new THREE.MeshStandardMaterial({
    color: 0x1e4721,
    roughness: 0.56,
    side: THREE.DoubleSide,
  });
  const stemCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.014, 0.022, 0.008),
    new THREE.Vector3(0.0, 0.14, 0.0),
    new THREE.Vector3(0.012, 0.26, -0.008),
    new THREE.Vector3(0.018, 0.355, -0.012),
  ]);
  const stemMesh = new THREE.Mesh(new THREE.TubeGeometry(stemCurve, 16, 0.0068, 8, false), stemMat);
  roseVaseGroup.add(stemMesh);

  // 2 sculpted rose leaves curving gently outward above the vase rim
  const leafShape = new THREE.Shape();
  leafShape.moveTo(0, 0);
  leafShape.quadraticCurveTo(0.036, 0.026, 0.018, 0.078);
  leafShape.lineTo(0, 0.105);
  leafShape.lineTo(-0.018, 0.078);
  leafShape.quadraticCurveTo(-0.036, 0.026, 0, 0);
  const leafGeo = new THREE.ShapeGeometry(leafShape, 8);
  const lPos = leafGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < lPos.count; i++) {
    const ly = lPos.getY(i);
    lPos.setZ(i, -Math.pow(ly / 0.105, 2) * 0.028);
  }
  leafGeo.computeVertexNormals();

  const leaf1 = new THREE.Mesh(leafGeo, leafMat);
  leaf1.position.set(0.011, 0.255, -0.004);
  leaf1.rotation.set(0.95, 0.45, -0.65);
  roseVaseGroup.add(leaf1);

  const leaf2 = new THREE.Mesh(leafGeo, leafMat);
  leaf2.position.set(0.015, 0.295, -0.01);
  leaf2.scale.setScalar(0.84);
  leaf2.rotation.set(1.05, -2.1, 0.45);
  roseVaseGroup.add(leaf2);

  // Green calyx sepals cradling the rose bloom
  const sepalGeo = new THREE.ConeGeometry(0.012, 0.042, 6);
  for (let s = 0; s < 5; s++) {
    const a = (s / 5) * Math.PI * 2;
    const sepal = new THREE.Mesh(sepalGeo, stemMat);
    sepal.position.set(0.018 + Math.cos(a) * 0.018, 0.352, -0.012 + Math.sin(a) * 0.018);
    sepal.rotation.z = Math.cos(a) * 1.15;
    sepal.rotation.x = -Math.sin(a) * 1.15;
    roseVaseGroup.add(sepal);
  }

  // VELVETY BLACK BACCARA ROSE HEAD (deep blood-red to almost-black burgundy edges, zero bright pink)
  const roseHead = new THREE.Group();
  roseHead.position.set(0.018, 0.358, -0.012);
  roseHead.rotation.x = 0.26; // tilted slightly forward toward the room viewer
  roseHead.rotation.z = -0.14;

  const baccaraPetalTex = createBlackBaccaraPetalTexture();

  const corePetalMat = new THREE.MeshPhysicalMaterial({
    color: 0xb0a0a3,
    map: baccaraPetalTex,
    emissive: new THREE.Color(0x160205),
    emissiveIntensity: 0.16,
    roughness: 0.88,
    metalness: 0.02,
    sheen: 0.45,
    sheenRoughness: 0.72,
    sheenColor: new THREE.Color(0x4a0613),
    side: THREE.DoubleSide,
  });
  const midPetalMat = new THREE.MeshPhysicalMaterial({
    color: 0xd8c8cb,
    map: baccaraPetalTex,
    emissive: new THREE.Color(0x1d0307),
    emissiveIntensity: 0.14,
    roughness: 0.85,
    metalness: 0.02,
    sheen: 0.55,
    sheenRoughness: 0.66,
    sheenColor: new THREE.Color(0x5c0919),
    side: THREE.DoubleSide,
  });
  const outerPetalMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: baccaraPetalTex,
    emissive: new THREE.Color(0x210409),
    emissiveIntensity: 0.12,
    roughness: 0.82,
    metalness: 0.02,
    sheen: 0.65,
    sheenRoughness: 0.6,
    sheenColor: new THREE.Color(0x6b0b1d),
    side: THREE.DoubleSide,
  });

  // Inner tight velvety spiral bud
  const coreCenter = new THREE.Mesh(new THREE.SphereGeometry(0.018, 12, 10), corePetalMat);
  coreCenter.scale.set(0.95, 1.35, 0.95);
  coreCenter.position.y = 0.032;
  roseHead.add(coreCenter);

  const innerGeo = createCuppedPetalGeometry(0.044, 0.068, 0.014);
  const midGeo = createCuppedPetalGeometry(0.062, 0.082, 0.028);
  const outerGeo = createCuppedPetalGeometry(0.078, 0.092, 0.046);

  const goldenAngle = 2.3999632;
  // Ring 1: 5 tight inner petals (#3D0A12)
  for (let i = 0; i < 5; i++) {
    const a = i * goldenAngle;
    const holder = new THREE.Group();
    holder.rotation.y = a;
    const p = new THREE.Mesh(innerGeo, corePetalMat);
    p.position.set(0, 0.008, -0.018);
    p.rotation.x = -0.18;
    holder.add(p);
    roseHead.add(holder);
  }
  // Ring 2: 7 velvety mid burgundy petals (#5C0A1A)
  for (let i = 0; i < 7; i++) {
    const a = (i + 5) * goldenAngle;
    const holder = new THREE.Group();
    holder.rotation.y = a;
    const p = new THREE.Mesh(midGeo, midPetalMat);
    p.position.set(0, 0.004, -0.032);
    p.rotation.x = -0.44 - (i % 2) * 0.08;
    holder.add(p);
    roseHead.add(holder);
  }
  // Ring 3: 10 gracefully opening outer Black Baccara petals (#8B1A2D velvet sheen)
  for (let i = 0; i < 10; i++) {
    const a = (i + 12) * goldenAngle;
    const holder = new THREE.Group();
    holder.rotation.y = a;
    const p = new THREE.Mesh(outerGeo, outerPetalMat);
    p.position.set(0, 0.0, -0.046);
    p.rotation.x = -0.78 - (i % 3) * 0.1;
    holder.add(p);
    roseHead.add(holder);
  }

  // Subtle warm highlight right near the rose to define velvet folds without washing it pink
  const roseAccentLight = new THREE.PointLight(0xdba09a, 0.16, 0.85);
  roseAccentLight.position.set(0.14, 0.56, 0.18);
  roseVaseGroup.add(roseAccentLight);

  roseVaseGroup.add(roseHead);
  group.add(roseVaseGroup);

  // 2. Fixed Cigar in Crystal & Gold Ashtray (NO gold piece on top, ember locked ON exact tip, faint smoke rising UP)
  const ashtrayGroup = new THREE.Group();
  ashtrayGroup.position.set(0.68, tableTopY, -0.58);

  const trayBase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.115, 0.1, 0.022, 20),
    glassMat
  );
  trayBase.position.y = 0.011;
  ashtrayGroup.add(trayBase);

  const trayRim = new THREE.Mesh(
    new THREE.TorusGeometry(0.105, 0.016, 10, 28),
    glassMat
  );
  trayRim.rotation.x = Math.PI / 2;
  trayRim.position.y = 0.032;
  ashtrayGroup.add(trayRim);

  const trayGoldBand = new THREE.Mesh(
    new THREE.TorusGeometry(0.108, 0.0045, 8, 28),
    goldMat
  );
  trayGoldBand.rotation.x = Math.PI / 2;
  trayGoldBand.position.y = 0.038;
  ashtrayGroup.add(trayGoldBand);

  // Subtle veined brown wrapper canvas texture (zero external 404s)
  const cWrap = document.createElement('canvas');
  cWrap.width = 128;
  cWrap.height = 128;
  const cwCtx = cWrap.getContext('2d');
  if (cwCtx) {
    cwCtx.fillStyle = '#4e2b16';
    cwCtx.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 18; i++) {
      cwCtx.strokeStyle = i % 2 === 0 ? 'rgba(30,14,6,0.45)' : 'rgba(130,78,42,0.28)';
      cwCtx.lineWidth = 1 + (i % 2);
      cwCtx.beginPath();
      const y = (i / 18) * 128;
      cwCtx.moveTo(0, y);
      cwCtx.bezierCurveTo(42, y + 6, 86, y - 6, 128, y + 3);
      cwCtx.stroke();
    }
  }
  const mainCigarTex = new THREE.CanvasTexture(cWrap);
  mainCigarTex.colorSpace = THREE.SRGBColorSpace;
  const cigarMat = new THREE.MeshStandardMaterial({
    map: mainCigarTex,
    roughness: 0.88,
    metalness: 0.02,
  });

  // Cigar local assembly so ember, ash rim, cap & light are mathematically locked ON exact tip!
  const cigarLen = 0.195;
  const cigarR = 0.0155;
  const cigarGroup = new THREE.Group();
  cigarGroup.position.set(0.015, 0.048, 0.0);
  cigarGroup.rotation.y = 0.46;
  cigarGroup.rotation.z = -0.11; // resting down on ashtray notch, tip slightly lower inside bowl

  const cigarBody = new THREE.Mesh(
    new THREE.CylinderGeometry(cigarR, cigarR * 0.96, cigarLen, 16),
    cigarMat
  );
  cigarBody.rotation.z = Math.PI / 2;
  cigarBody.castShadow = true;
  cigarGroup.add(cigarBody);

  // Rounded closed cap on mouth end (+X)
  const cigarCap = new THREE.Mesh(
    new THREE.SphereGeometry(cigarR, 14, 10),
    cigarMat
  );
  cigarCap.scale.set(0.65, 1, 1);
  cigarCap.position.set(cigarLen * 0.5, 0, 0);
  cigarGroup.add(cigarCap);

  // Ash ring right at the lit tip (-X)
  const ashTip = new THREE.Mesh(
    new THREE.CylinderGeometry(cigarR * 0.94, cigarR * 0.96, 0.016, 14),
    new THREE.MeshStandardMaterial({ color: 0x5c5854, roughness: 0.96 })
  );
  ashTip.rotation.z = Math.PI / 2;
  ashTip.position.set(-cigarLen * 0.5 - 0.006, 0, 0);
  cigarGroup.add(ashTip);

  // Small glowing orange-red ember locked ON exact tip (-X)
  const emberMat = new THREE.MeshBasicMaterial({ color: 0xff5a18 });
  const ember = new THREE.Mesh(new THREE.SphereGeometry(cigarR * 0.72, 12, 10), emberMat);
  ember.scale.set(0.55, 0.95, 0.95);
  ember.position.set(-cigarLen * 0.5 - 0.012, 0, 0);
  cigarGroup.add(ember);

  const emberLight = new THREE.PointLight(0xff6b24, 0.24, 0.65, 2.0);
  emberLight.position.set(-cigarLen * 0.5 - 0.015, 0.018, 0);
  cigarGroup.add(emberLight);

  ashtrayGroup.add(cigarGroup);

  // Faint soft smoke wisps rising UP from exact tip
  const smokeCanvas = document.createElement('canvas');
  smokeCanvas.width = 64;
  smokeCanvas.height = 64;
  const smCtx = smokeCanvas.getContext('2d');
  if (smCtx) {
    const g = smCtx.createRadialGradient(32, 32, 2, 32, 32, 30);
    g.addColorStop(0, 'rgba(225,222,218,0.28)');
    g.addColorStop(1, 'rgba(225,222,218,0.0)');
    smCtx.fillStyle = g;
    smCtx.fillRect(0, 0, 64, 64);
  }
  const smokeTex = new THREE.CanvasTexture(smokeCanvas);
  cigarGroup.updateMatrix();
  const tipPos = new THREE.Vector3(-cigarLen * 0.5 - 0.012, 0, 0).applyMatrix4(cigarGroup.matrix);
  for (let i = 0; i < 4; i++) {
    const wisp = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: smokeTex,
        transparent: true,
        opacity: 0.24 - i * 0.045,
        depthWrite: false,
      })
    );
    wisp.scale.setScalar(0.032 + i * 0.022);
    wisp.position.set(
      tipPos.x + (i % 2) * 0.006,
      tipPos.y + 0.024 + i * 0.046,
      tipPos.z + (i - 1) * 0.004
    );
    ashtrayGroup.add(wisp);
  }

  group.add(ashtrayGroup);

  // 3. Whiskey Glass with Amber Liquid & Ice Cubes (right beside ashtray)
  const glassGroup = new THREE.Group();
  glassGroup.position.set(1.06, tableTopY, -0.58);

  const tumbler = new THREE.Mesh(
    new THREE.CylinderGeometry(0.064, 0.058, 0.135, 16, 1, true),
    glassMat
  );
  tumbler.position.y = 0.068;
  glassGroup.add(tumbler);

  const glassBase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.058, 0.058, 0.022, 16),
    glassMat
  );
  glassBase.position.y = 0.011;
  glassGroup.add(glassBase);

  const amberMat = new THREE.MeshPhysicalMaterial({
    color: 0xc26c14,
    emissive: new THREE.Color(0x522603),
    emissiveIntensity: 0.25,
    transparent: true,
    opacity: 0.84,
    roughness: 0.08,
    metalness: 0.05,
    clearcoat: 1.0,
  });
  const whiskey = new THREE.Mesh(
    new THREE.CylinderGeometry(0.058, 0.054, 0.072, 16),
    amberMat
  );
  whiskey.position.y = 0.058;
  glassGroup.add(whiskey);

  const iceMat = new THREE.MeshPhysicalMaterial({
    color: 0xeaf6ff,
    transparent: true,
    opacity: 0.56,
    roughness: 0.12,
    clearcoat: 0.8,
  });
  const ice1 = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.034, 0.036), iceMat);
  ice1.position.set(-0.014, 0.078, 0.01);
  ice1.rotation.set(0.3, 0.5, 0.2);
  glassGroup.add(ice1);
  const ice2 = ice1.clone();
  ice2.position.set(0.016, 0.072, -0.012);
  ice2.rotation.set(-0.2, 1.1, 0.35);
  glassGroup.add(ice2);

  group.add(glassGroup);

  // 4. Ancient Latin Book with Calligraphy & Illuminated First Letter + Gold Edges
  const latinGroup = new THREE.Group();
  latinGroup.position.set(-0.46, tableTopY, -0.58);
  latinGroup.rotation.y = 0.22;

  const coverTex = createIlluminatedLatinCoverTexture();
  const pageTex = createFirstPageParchmentTexture();

  const bookBaseMat = new THREE.MeshStandardMaterial({
    color: 0x270408,
    roughness: 0.6,
  });
  const goldEdgeMat = new THREE.MeshStandardMaterial({
    color: 0xd4af37,
    metalness: 0.85,
    roughness: 0.3,
  });

  // Bottom leather cover
  const botCover = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.014, 0.44), bookBaseMat);
  botCover.position.y = 0.007;
  botCover.castShadow = true;
  latinGroup.add(botCover);

  // Gold-edged page block
  const pagesBlock = new THREE.Mesh(new THREE.BoxGeometry(0.315, 0.052, 0.415), goldEdgeMat);
  pagesBlock.position.set(0.006, 0.04, 0);
  latinGroup.add(pagesBlock);

  // Illuminated First Page peeking open slightly on top of pages
  const firstPage = new THREE.Mesh(
    new THREE.PlaneGeometry(0.305, 0.405),
    new THREE.MeshStandardMaterial({ map: pageTex, roughness: 0.82 })
  );
  firstPage.rotation.x = -Math.PI / 2;
  firstPage.position.set(0.006, 0.068, 0);
  latinGroup.add(firstPage);

  // Top ornate illuminated cover propped slightly open at spine so you see both cover & first page
  const topCoverGroup = new THREE.Group();
  topCoverGroup.position.set(-0.155, 0.072, 0);
  topCoverGroup.rotation.z = 0.38; // gracefully slightly propped
  const topCover = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.016, 0.44), [
    bookBaseMat,
    bookBaseMat,
    new THREE.MeshStandardMaterial({ map: coverTex, roughness: 0.48 }),
    bookBaseMat,
    bookBaseMat,
    bookBaseMat,
  ]);
  topCover.position.set(0.17, 0.008, 0);
  topCover.castShadow = true;
  topCoverGroup.add(topCover);
  latinGroup.add(topCoverGroup);

  // Spine
  const spine = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.086, 0.44), bookBaseMat);
  spine.position.set(-0.162, 0.043, 0);
  latinGroup.add(spine);

  // Make book clickable to open Latin Classics Folio inside Castle Library
  const latinHit = new THREE.Mesh(
    new THREE.BoxGeometry(0.42, 0.24, 0.5),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  latinHit.position.set(0, 0.1, 0);
  latinHit.userData = { action: 'book', bookId: 'latin-classics', label: 'Latin Classics Folio' };
  latinGroup.add(latinHit);

  group.add(latinGroup);

  // 5. Carved Mahogany Leather Armchair behind the main table (seated flush at y = 0)
  const chair = new THREE.Group();
  chair.position.set(0, 0, -1.32);

  // 4 carved legs
  [
    [-0.3, -0.28],
    [0.3, -0.28],
    [-0.3, 0.28],
    [0.3, 0.28],
  ].forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.025, 0.48, 10), darkWoodMat);
    leg.position.set(lx, 0.24, lz);
    leg.castShadow = true;
    chair.add(leg);
  });

  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.12, 0.62), leatherMat);
  seat.position.set(0, 0.52, 0);
  seat.castShadow = true;
  seat.receiveShadow = true;
  chair.add(seat);

  const seatFrame = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.065, 0.68), darkWoodMat);
  seatFrame.position.set(0, 0.46, 0);
  chair.add(seatFrame);

  // Tall wingback backrest with antique gold studs & crest
  const backFrame = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.96, 0.1), darkWoodMat);
  backFrame.position.set(0, 0.98, -0.28);
  backFrame.castShadow = true;
  chair.add(backFrame);

  const backPad = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.82, 0.08), leatherMat);
  backPad.position.set(0, 0.98, -0.23);
  chair.add(backPad);

  const crest = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.1, 16), goldMat);
  crest.rotation.x = Math.PI / 2;
  crest.scale.set(1.2, 0.65, 1);
  crest.position.set(0, 1.48, -0.28);
  chair.add(crest);

  // Armrests
  [-0.33, 0.33].forEach((ax) => {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.028, 0.24, 10), darkWoodMat);
    post.position.set(ax, 0.64, 0.22);
    chair.add(post);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.055, 0.56), darkWoodMat);
    arm.position.set(ax, 0.76, -0.02);
    arm.castShadow = true;
    chair.add(arm);
  });

  group.add(chair);

  const dispose = () => {
    coverTex.dispose();
    pageTex.dispose();
    featherTex.dispose();
    baccaraPetalTex.dispose();
    group.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.geometry?.dispose();
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        mats.forEach((m) => m?.dispose?.());
      }
    });
  };

  return { group, emberLight, dispose };
}

export interface GuestbookStand {
  group: THREE.Group;
  hitMesh: THREE.Mesh;
  dispose: () => void;
}

/**
 * Ornamental leather-bound Guestbook on a carved mahogany pedestal near The Sanctum entrance.
 */
export function buildGuestbookStand(): GuestbookStand {
  const group = new THREE.Group();
  group.name = 'ancient-tome-guestbook-stand';

  const woodMat = new THREE.MeshStandardMaterial({ color: 0x24140d, roughness: 0.4 });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xd4af37,
    metalness: 0.9,
    roughness: 0.22,
  });

  // Base plinth
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.1, 0.52), woodMat);
  base.position.y = 0.05;
  base.castShadow = true;
  base.receiveShadow = true;
  group.add(base);

  const baseTrim = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.04, 0.46), goldMat);
  baseTrim.position.y = 0.11;
  group.add(baseTrim);

  // Pedestal column
  const col = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.9, 16), woodMat);
  col.position.y = 0.56;
  col.castShadow = true;
  group.add(col);

  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.135, 0.016, 10, 24), goldMat);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.88;
  group.add(ring);

  // Tilted reading desk lectern surface
  const lectern = new THREE.Group();
  lectern.position.set(0, 1.04, 0);
  lectern.rotation.x = 0.36;

  const board = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.04, 0.56), woodMat);
  board.castShadow = true;
  lectern.add(board);

  const ledge = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.045, 0.03), goldMat);
  ledge.position.set(0, 0.035, 0.27);
  lectern.add(ledge);

  // Ancient Tome Guestbook with embossed gold W + brass corner protectors
  const coverTex = createGuestbookCoverTexture();
  const leatherMat = new THREE.MeshStandardMaterial({ color: 0x1d090c, roughness: 0.56 });
  const pagesMat = new THREE.MeshStandardMaterial({
    color: 0xd4af37,
    metalness: 0.72,
    roughness: 0.35,
  });

  const tomePages = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.068, 0.49), pagesMat);
  tomePages.position.set(0, 0.056, -0.01);
  lectern.add(tomePages);

  const tomeCover = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.018, 0.51), [
    leatherMat,
    leatherMat,
    new THREE.MeshStandardMaterial({ map: coverTex, roughness: 0.45 }),
    leatherMat,
    leatherMat,
    leatherMat,
  ]);
  tomeCover.position.set(0, 0.095, -0.01);
  tomeCover.castShadow = true;
  lectern.add(tomeCover);

  // Gold corner protectors
  [
    [-0.21, -0.25],
    [0.21, -0.25],
    [-0.21, 0.23],
    [0.21, 0.23],
  ].forEach(([cx, cz]) => {
    const corner = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.026, 0.05), goldMat);
    corner.position.set(cx, 0.097, cz);
    lectern.add(corner);
  });

  group.add(lectern);

  const hitMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.95, 1.55, 0.85),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitMesh.position.set(0, 0.82, 0);
  hitMesh.userData = { action: 'guestbook', label: 'Ancient Guestbook' };
  group.add(hitMesh);

  const dispose = () => {
    coverTex.dispose();
    group.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.geometry?.dispose();
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        mats.forEach((m) => m?.dispose?.());
      }
    });
  };

  return { group, hitMesh, dispose };
}

export interface GardenOutsideScene {
  group: THREE.Group;
  update: (t: number) => void;
  setMood: (mood: 'day' | 'evening' | 'night', isDarkGothic?: boolean) => void;
  dispose: () => void;
}

/**
 * Italian Mafioso Estate Garden visible directly outside the Sanctum's left arched window:
 *  - Lush trimmed lawn & radiating limestone paths
 *  - Stone Fountain centerpiece with animated water arcs & shimmering pool
 *  - Sculpted Hedge Maze forming a prominent letter "W" in the center
 *  - Tall Mediterranean cypress trees & stone estate walls
 *  - Day (bright green + blue sky), Evening (golden sunset), Night (moonlight + fountain lights)
 */
export function buildGardenOutsideMesh(): GardenOutsideScene {
  const group = new THREE.Group();
  group.name = 'sanctum-exterior-garden';
  // Positioned outside left wall (x = -5.4), lowered so looking out/down frames the entire estate
  group.position.set(-14.5, -1.85, -0.3);

  // Materials
  const lawnMat = new THREE.MeshStandardMaterial({ color: 0x3b6e3c, roughness: 0.92 });
  const pathMat = new THREE.MeshStandardMaterial({ color: 0xc8bfa8, roughness: 0.86 });
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0xd1cac0, roughness: 0.72 });
  const hedgeMat = new THREE.MeshStandardMaterial({ color: 0x244c26, roughness: 0.88 });
  const hedgeTopMat = new THREE.MeshStandardMaterial({ color: 0x2f6132, roughness: 0.84 });
  const waterMat = new THREE.MeshPhysicalMaterial({
    color: 0x4aa3ba,
    emissive: new THREE.Color(0x0d3647),
    emissiveIntensity: 0.2,
    roughness: 0.08,
    metalness: 0.15,
    transparent: true,
    opacity: 0.86,
  });

  // Ground estate lawn
  const lawn = new THREE.Mesh(new THREE.PlaneGeometry(24, 24), lawnMat);
  lawn.rotation.x = -Math.PI / 2;
  lawn.receiveShadow = true;
  group.add(lawn);

  // Cross limestone garden walkways
  const pathX = new THREE.Mesh(new THREE.PlaneGeometry(22, 1.55), pathMat);
  pathX.rotation.x = -Math.PI / 2;
  pathX.position.y = 0.02;
  group.add(pathX);

  const pathZ = new THREE.Mesh(new THREE.PlaneGeometry(1.55, 22), pathMat);
  pathZ.rotation.x = -Math.PI / 2;
  pathZ.position.y = 0.02;
  group.add(pathZ);

  // Circular stone plaza beneath the fountain
  const plaza = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.7, 0.05, 32), pathMat);
  plaza.position.y = 0.025;
  group.add(plaza);

  // --- Centerpiece Stone Fountain ---
  const fountain = new THREE.Group();
  const basinOuter = new THREE.Mesh(new THREE.CylinderGeometry(1.85, 1.95, 0.56, 28), stoneMat);
  basinOuter.position.y = 0.28;
  fountain.add(basinOuter);

  const basinWater = new THREE.Mesh(new THREE.CylinderGeometry(1.66, 1.66, 0.48, 28), waterMat);
  basinWater.position.y = 0.34;
  fountain.add(basinWater);

  const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.38, 1.45, 16), stoneMat);
  ped.position.y = 0.9;
  fountain.add(ped);

  const tier2 = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.65, 0.24, 24), stoneMat);
  tier2.position.y = 1.45;
  fountain.add(tier2);

  const topFinial = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.58, 14), stoneMat);
  topFinial.position.y = 1.95;
  fountain.add(topFinial);

  // Animated water jet droplets curving out of the fountain
  const dropletMat = new THREE.MeshBasicMaterial({
    color: 0xdff6ff,
    transparent: true,
    opacity: 0.78,
  });
  const jets: THREE.Mesh[] = [];
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2;
    for (let s = 0; s < 3; s++) {
      const drop = new THREE.Mesh(new THREE.SphereGeometry(0.065, 6, 6), dropletMat);
      drop.userData = { ang, phase: s / 3 };
      fountain.add(drop);
      jets.push(drop);
    }
  }

  // Night fountain underwater uplights
  const fountainGlow = new THREE.PointLight(0x7dd3fc, 0, 12, 1.4);
  fountainGlow.position.set(0, 1.0, 0);
  fountain.add(fountainGlow);

  group.add(fountain);

  // --- Sculpted Hedge Maze + Giant Letter "W" Made of Hedges ---
  const addHedge = (x: number, z: number, w: number, d: number, h = 0.78, ry = 0) => {
    const base = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), hedgeMat);
    base.position.set(x, h / 2, z);
    base.rotation.y = ry;
    group.add(base);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(w + 0.04, 0.08, d + 0.04), hedgeTopMat);
    cap.position.set(x, h + 0.02, z);
    cap.rotation.y = ry;
    group.add(cap);
  };

  // Perimeter formal estate hedges
  addHedge(-8.2, -4.6, 0.85, 8.8, 1.15);
  addHedge(-8.2, 4.6, 0.85, 8.8, 1.15);
  addHedge(0, -8.8, 16.5, 0.85, 1.15);
  addHedge(0, 8.8, 16.5, 0.85, 1.15);

  // Geometric maze quadrants framing the central fountain
  addHedge(-4.2, -4.4, 5.2, 0.65, 0.85);
  addHedge(-4.2, 4.4, 5.2, 0.65, 0.85);
  addHedge(3.8, -4.4, 4.2, 0.65, 0.85);
  addHedge(3.8, 4.4, 4.2, 0.65, 0.85);
  addHedge(-6.1, -2.5, 0.65, 3.2, 0.85);
  addHedge(-6.1, 2.5, 0.65, 3.2, 0.85);
  addHedge(5.4, -2.5, 0.65, 3.2, 0.85);
  addHedge(5.4, 2.5, 0.65, 3.2, 0.85);

  // Giant trimmed hedge "W" clearly legible from the arched Sanctum window!
  // Rotated so top of "W" reads cleanly from +X looking toward -X
  const wGroup = new THREE.Group();
  wGroup.position.set(4.35, 0, 0);
  wGroup.rotation.y = Math.PI / 2;
  const addWBar = (bx: number, bz: number, len: number, rz: number) => {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.72, len), hedgeTopMat);
    bar.position.set(bx, 0.36, bz);
    bar.rotation.y = rz;
    wGroup.add(bar);
  };
  addWBar(-1.95, 0, 2.95, 0.16);
  addWBar(-0.72, 0.15, 2.45, -0.22);
  addWBar(0.72, 0.15, 2.45, 0.22);
  addWBar(1.95, 0, 2.95, -0.16);
  group.add(wGroup);

  // Mediterranean Cypress Trees framing the estate
  const cypressMat = new THREE.MeshStandardMaterial({ color: 0x1a3820, roughness: 0.9 });
  [
    [-9.2, -7.8, 1.2],
    [-9.2, -3.2, 1.0],
    [-9.2, 3.2, 1.1],
    [-9.2, 7.8, 1.25],
    [-5.5, -8.2, 1.1],
    [-5.5, 8.2, 1.1],
    [1.8, -8.2, 0.95],
    [1.8, 8.2, 0.95],
  ].forEach(([cx, cz, s]) => {
    const tree = new THREE.Mesh(
      new THREE.ConeGeometry(0.68 * s, 4.6 * s, 10),
      cypressMat
    );
    tree.position.set(cx, 2.3 * s, cz);
    group.add(tree);
  });

  // Low Italian limestone estate balustrade at far edge
  const wall = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.0, 20), stoneMat);
  wall.position.set(-10.2, 0.5, 0);
  group.add(wall);

  // Exterior sky backdrop strictly outside the Sanctum left wall (x = -5.4) so it NEVER intersects interior walls
  const skyMat = new THREE.MeshBasicMaterial({
    color: 0x6ca6d9,
    side: THREE.BackSide,
    depthWrite: false,
  });
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(12.2, 28, 18), skyMat);
  skyDome.position.set(-4.8, 2.5, 0);
  group.add(skyDome);

  // Distant moon / sun orb visible above cypresses
  const orbMat = new THREE.MeshBasicMaterial({ color: 0xfff6d1 });
  const skyOrb = new THREE.Mesh(new THREE.SphereGeometry(1.15, 20, 20), orbMat);
  skyOrb.position.set(-13.5, 7.5, -3.2);
  group.add(skyOrb);

  // Dedicated exterior light kept warm so it never casts blue onto the interior Sanctum walls
  const extSun = new THREE.DirectionalLight(0xfff1d6, 1.05);
  extSun.position.set(-14, 10, 4);
  group.add(extSun);

  const extAmb = new THREE.HemisphereLight(0xf6e6cc, 0x355c35, 0.28);
  group.add(extAmb);

  const setMood = (mood: 'day' | 'evening' | 'night', isDarkGothic = false) => {
    if (isDarkGothic) {
      skyMat.color.setHex(0x050814);
      orbMat.color.setHex(0xd6f6ff);
      skyOrb.position.set(-13.5, 7.9, -2.6);
      lawnMat.color.setHex(0x0d1a18);
      hedgeMat.color.setHex(0x091314);
      hedgeTopMat.color.setHex(0x122628);
      extSun.color.setHex(0x66c4d6);
      extSun.intensity = 0.56;
      extAmb.color.setHex(0x2d2444);
      extAmb.intensity = 0.28;
      fountainGlow.intensity = 3.2;
      fountainGlow.color.setHex(0x2dd4bf);
      dropletMat.color.setHex(0x9beee8);
      return;
    }
    if (mood === 'day') {
      skyMat.color.setHex(0x6db2e8);
      orbMat.color.setHex(0xfff6b8);
      skyOrb.position.set(-13.5, 8.2, -3.2);
      lawnMat.color.setHex(0x3f7a40);
      hedgeMat.color.setHex(0x28542a);
      hedgeTopMat.color.setHex(0x377239);
      extSun.color.setHex(0xfff5dc);
      extSun.intensity = 1.25;
      extAmb.color.setHex(0xf6e6cc);
      extAmb.intensity = 0.34;
      fountainGlow.intensity = 0;
      dropletMat.color.setHex(0xf0fbff);
    } else if (mood === 'evening') {
      skyMat.color.setHex(0x8e4b3c);
      orbMat.color.setHex(0xffb454);
      skyOrb.position.set(-13.8, 4.1, -1.8);
      lawnMat.color.setHex(0x344d2a);
      hedgeMat.color.setHex(0x1f361e);
      hedgeTopMat.color.setHex(0x2d4925);
      extSun.color.setHex(0xff9b52);
      extSun.intensity = 1.05;
      extAmb.color.setHex(0xd48d6a);
      extAmb.intensity = 0.28;
      fountainGlow.intensity = 1.4;
      fountainGlow.color.setHex(0xffcf86);
      dropletMat.color.setHex(0xffe1b8);
    } else {
      skyMat.color.setHex(0x0b1224);
      orbMat.color.setHex(0xeaf0ff);
      skyOrb.position.set(-13.5, 7.6, -2.5);
      lawnMat.color.setHex(0x14261a);
      hedgeMat.color.setHex(0x0f1f14);
      hedgeTopMat.color.setHex(0x183120);
      extSun.color.setHex(0xd8c3a5);
      extSun.intensity = 0.48;
      extAmb.color.setHex(0x3e2d24);
      extAmb.intensity = 0.22;
      fountainGlow.intensity = 2.6;
      fountainGlow.color.setHex(0xffe2a8);
      dropletMat.color.setHex(0xffeed0);
    }
  };

  setMood('evening');

  const update = (t: number) => {
    jets.forEach((drop) => {
      const ang = drop.userData.ang as number;
      const p = ((t * 0.85 + (drop.userData.phase as number)) % 1);
      const r = 0.22 + p * 1.15;
      const y = 1.55 + Math.sin(p * Math.PI) * 0.9 - p * 0.7;
      drop.position.set(Math.cos(ang) * r, y, Math.sin(ang) * r);
    });
    waterMat.emissiveIntensity = 0.22 + Math.sin(t * 2.2) * 0.08;
  };

  const dispose = () => {
    group.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.geometry?.dispose();
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        mats.forEach((m) => m?.dispose?.());
      }
    });
  };

  return { group, update, setMood, dispose };
}
