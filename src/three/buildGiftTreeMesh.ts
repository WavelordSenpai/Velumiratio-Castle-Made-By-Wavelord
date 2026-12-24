import * as THREE from 'three';
import {
  TREE_COLOR_OPTIONS,
  TREE_LIGHT_OPTIONS,
  WRAPPING_OPTIONS,
  type GiftTreeConfig,
  type GiftWrapping,
  type TreeTopperId,
} from '../seasonal/seasonalTypes';

import type { VireshArtwork } from '../data/vireshArtworks';

export interface GiftTreeAssembly {
  group: THREE.Group;
  hitMesh: THREE.Mesh;
  artHitMeshes: THREE.Mesh[];
  birthdayPresentHitMesh: THREE.Mesh | null;
  update: (elapsed: number) => void;
  dispose: () => void;
}

export interface GiftTreeMeshOptions {
  giftCount: number;
  wrappings: GiftWrapping[];
  unlocked: boolean;
  scale?: number;
  /** Render slightly lighter for inline Sanctum lounge instance */
  compact?: boolean;
  /** Admin-only gating for Birthday Tree artwork ornaments & artwork present box */
  isAdmin?: boolean;
  artworks?: VireshArtwork[];
}

function buildTopper(
  topper: TreeTopperId,
  track: <T extends { dispose: () => void }>(d: T) => T,
  topY: number
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(0, topY, 0);

  const goldMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf4cf68,
      emissive: 0xb8860b,
      emissiveIntensity: 0.45,
      metalness: 0.85,
      roughness: 0.22,
    })
  );

  if (topper === 'star') {
    const shape = new THREE.Shape();
    const spikes = 5;
    for (let i = 0; i < spikes * 2; i++) {
      const r = i % 2 === 0 ? 0.14 : 0.06;
      const a = (i * Math.PI) / spikes - Math.PI / 2;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      if (i === 0) shape.moveTo(x, y);
      else shape.lineTo(x, y);
    }
    shape.closePath();
    const geo = track(new THREE.ExtrudeGeometry(shape, { depth: 0.032, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.01, bevelSegments: 2 }));
    geo.center();
    const m = new THREE.Mesh(geo, goldMat);
    m.rotation.z = Math.PI;
    g.add(m);
  } else if (topper === 'crown') {
    const band = new THREE.Mesh(track(new THREE.CylinderGeometry(0.11, 0.095, 0.08, 12, 1, true)), goldMat);
    g.add(band);
    const rim = new THREE.Mesh(track(new THREE.TorusGeometry(0.098, 0.016, 8, 16)), goldMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = -0.04;
    g.add(rim);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const pt = new THREE.Mesh(track(new THREE.ConeGeometry(0.028, 0.11, 6)), goldMat);
      pt.position.set(Math.cos(a) * 0.095, 0.065, Math.sin(a) * 0.095);
      g.add(pt);
      const gem = new THREE.Mesh(
        track(new THREE.OctahedronGeometry(0.022, 0)),
        track(
          new THREE.MeshStandardMaterial({
            color: i % 2 === 0 ? 0x2dd4bf : 0xf472b6,
            emissive: i % 2 === 0 ? 0x0d9488 : 0xdb2777,
            emissiveIntensity: 0.75,
            roughness: 0.2,
          })
        )
      );
      gem.position.set(Math.cos(a) * 0.098, 0.125, Math.sin(a) * 0.098);
      g.add(gem);
    }
  } else if (topper === 'angel') {
    const pearlMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xfff7e6,
        emissive: 0xfde68a,
        emissiveIntensity: 0.3,
        roughness: 0.35,
      })
    );
    const robe = new THREE.Mesh(track(new THREE.ConeGeometry(0.085, 0.22, 10)), pearlMat);
    robe.position.y = -0.01;
    g.add(robe);
    const head = new THREE.Mesh(track(new THREE.SphereGeometry(0.045, 10, 10)), pearlMat);
    head.position.y = 0.125;
    g.add(head);
    const halo = new THREE.Mesh(track(new THREE.TorusGeometry(0.052, 0.008, 6, 16)), goldMat);
    halo.rotation.x = Math.PI / 2;
    halo.position.y = 0.18;
    g.add(halo);
    [-1, 1].forEach((side) => {
      const wing = new THREE.Mesh(track(new THREE.BoxGeometry(0.14, 0.08, 0.012)), pearlMat);
      wing.position.set(side * 0.085, 0.04, -0.02);
      wing.rotation.z = side * -0.45;
      g.add(wing);
    });
  } else if (topper === 'dual-blades') {
    const cyanBlade = track(
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0284c7,
        emissiveIntensity: 0.85,
        metalness: 0.7,
        roughness: 0.18,
      })
    );
    const pinkBlade = track(
      new THREE.MeshStandardMaterial({
        color: 0xf472b6,
        emissive: 0xdb2777,
        emissiveIntensity: 0.85,
        metalness: 0.7,
        roughness: 0.18,
      })
    );
    [-1, 1].forEach((side) => {
      const bladeGroup = new THREE.Group();
      const blade = new THREE.Mesh(track(new THREE.ConeGeometry(0.028, 0.34, 4)), side < 0 ? cyanBlade : pinkBlade);
      blade.position.y = 0.12;
      const guard = new THREE.Mesh(track(new THREE.BoxGeometry(0.11, 0.018, 0.028)), goldMat);
      guard.position.y = -0.03;
      const hilt = new THREE.Mesh(track(new THREE.CylinderGeometry(0.014, 0.016, 0.09, 6)), goldMat);
      hilt.position.y = -0.08;
      bladeGroup.add(blade, guard, hilt);
      bladeGroup.rotation.z = side * -0.58;
      bladeGroup.position.set(side * -0.01, 0.02, 0);
      g.add(bladeGroup);
    });
  } else if (topper === 'heart') {
    const heartShape = new THREE.Shape();
    heartShape.moveTo(0, -0.09);
    heartShape.bezierCurveTo(0.13, -0.01, 0.15, 0.12, 0.06, 0.13);
    heartShape.bezierCurveTo(0.02, 0.13, 0, 0.09, 0, 0.07);
    heartShape.bezierCurveTo(0, 0.09, -0.02, 0.13, -0.06, 0.13);
    heartShape.bezierCurveTo(-0.15, 0.12, -0.13, -0.01, 0, -0.09);
    const geo = track(new THREE.ExtrudeGeometry(heartShape, { depth: 0.045, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.012, bevelSegments: 2 }));
    geo.center();
    const m = new THREE.Mesh(
      geo,
      track(
        new THREE.MeshStandardMaterial({
          color: 0xf472b6,
          emissive: 0xbe185d,
          emissiveIntensity: 0.7,
          metalness: 0.45,
          roughness: 0.25,
        })
      )
    );
    g.add(m);
  } else if (topper === 'cake') {
    const frostMat = track(
      new THREE.MeshStandardMaterial({ color: 0xfff5eb, roughness: 0.55, metalness: 0.05 })
    );
    const pinkTierMat = track(
      new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.45, metalness: 0.08 })
    );
    const tier1 = new THREE.Mesh(track(new THREE.CylinderGeometry(0.12, 0.125, 0.09, 14)), pinkTierMat);
    tier1.position.y = -0.02;
    const tier2 = new THREE.Mesh(track(new THREE.CylinderGeometry(0.085, 0.09, 0.075, 14)), frostMat);
    tier2.position.y = 0.06;
    const candle = new THREE.Mesh(track(new THREE.CylinderGeometry(0.012, 0.012, 0.08, 8)), goldMat);
    candle.position.y = 0.135;
    const flame = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.022, 8, 8)),
      track(new THREE.MeshBasicMaterial({ color: 0xffd252 }))
    );
    flame.scale.set(0.75, 1.35, 0.75);
    flame.position.y = 0.195;
    flame.name = 'cakeFlame';
    g.add(tier1, tier2, candle, flame);
  }

  return g;
}

export function buildGiftTreeMesh(
  cfg: GiftTreeConfig,
  opts: GiftTreeMeshOptions
): GiftTreeAssembly {
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(d: T): T => {
    disposables.push(d);
    return d;
  };

  const group = new THREE.Group();
  const s = opts.scale ?? 1;
  group.scale.setScalar(s);

  const isBirthday = cfg.type === 'birthday';
  const colorSpec = TREE_COLOR_OPTIONS.find((c) => c.id === cfg.treeColor) || TREE_COLOR_OPTIONS[0];
  const lightSpec = TREE_LIGHT_OPTIONS.find((l) => l.id === cfg.lights) || TREE_LIGHT_OPTIONS[0];

  // Pedestal / Island Base
  if (isBirthday) {
    // Festive balloon island mound
    const islandMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x3b2d5f,
        roughness: 0.72,
        metalness: 0.15,
      })
    );
    const island = new THREE.Mesh(track(new THREE.CylinderGeometry(0.58, 0.68, 0.14, 24)), islandMat);
    island.position.y = 0.07;
    island.receiveShadow = true;
    group.add(island);

    const rimMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xf472b6,
        emissive: 0x9d174d,
        emissiveIntensity: 0.45,
        metalness: 0.55,
        roughness: 0.3,
      })
    );
    const rim = new THREE.Mesh(track(new THREE.TorusGeometry(0.59, 0.022, 8, 28)), rimMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.14;
    group.add(rim);
  } else {
    // Rich velvet + brass tree skirt
    const skirt = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.55, 0.64, 0.055, 24)),
      track(new THREE.MeshStandardMaterial({ color: 0x3b0f18, roughness: 0.88, metalness: 0.08 }))
    );
    skirt.position.y = 0.027;
    skirt.receiveShadow = true;
    group.add(skirt);

    const goldRing = new THREE.Mesh(
      track(new THREE.TorusGeometry(0.55, 0.018, 8, 28)),
      track(new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.85, roughness: 0.25 }))
    );
    goldRing.rotation.x = Math.PI / 2;
    goldRing.position.y = 0.052;
    group.add(goldRing);
  }

  // Trunk
  const trunk = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.065, 0.09, 0.36, 10)),
    track(new THREE.MeshStandardMaterial({ color: isBirthday ? 0x5c3d6b : 0x4b2f1c, roughness: 0.88 }))
  );
  trunk.position.y = 0.22;
  trunk.castShadow = !opts.compact;
  group.add(trunk);

  // Foliage Tiers (supports Dual Blades split cyan/pink!)
  const matPrimary = track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(colorSpec.hex),
      roughness: cfg.treeColor === 'gold' ? 0.32 : cfg.treeColor === 'black' ? 0.35 : 0.72,
      metalness: cfg.treeColor === 'gold' ? 0.72 : cfg.treeColor === 'black' ? 0.45 : 0.08,
    })
  );
  const matSecondary = colorSpec.hex2
    ? track(
        new THREE.MeshStandardMaterial({
          color: new THREE.Color(colorSpec.hex2),
          roughness: 0.62,
          metalness: 0.16,
        })
      )
    : matPrimary;

  const tiers = [
    { r: 0.56, h: 0.52, y: 0.58 },
    { r: 0.44, h: 0.46, y: 0.88 },
    { r: 0.33, h: 0.40, y: 1.15 },
    { r: 0.22, h: 0.34, y: 1.38 },
  ];

  tiers.forEach((t, idx) => {
    const coneMat = cfg.treeColor === 'dual-blades' && idx % 2 === 1 ? matSecondary : matPrimary;
    const cone = new THREE.Mesh(track(new THREE.ConeGeometry(t.r, t.h, 11)), coneMat);
    cone.position.y = t.y;
    cone.rotation.y = idx * 0.45;
    cone.castShadow = !opts.compact;
    cone.receiveShadow = true;
    group.add(cone);
  });

  // Twinkling String Lights + Ornaments
  const bulbMeshes: Array<{ mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; phase: number }> = [];
  const bulbCount = opts.compact ? 22 : 34;
  const bulbGeo = track(new THREE.SphereGeometry(0.025, 8, 8));
  for (let i = 0; i < bulbCount; i++) {
    const frac = i / bulbCount;
    const y = 0.42 + frac * 1.06;
    const radius = 0.54 * (1 - frac * 0.74) + 0.02;
    const angle = frac * Math.PI * 10.5;
    const hex = lightSpec.colors[i % lightSpec.colors.length];
    const mat = track(new THREE.MeshBasicMaterial({ color: hex }));
    const mesh = new THREE.Mesh(bulbGeo, mat);
    mesh.position.set(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
    group.add(mesh);
    bulbMeshes.push({ mesh, mat, phase: i * 0.55 });
  }

  // Glossy Bauble Ornaments
  const ornamentGeo = track(new THREE.SphereGeometry(0.036, 10, 10));
  const ornCount = opts.compact ? 10 : 14;
  for (let i = 0; i < ornCount; i++) {
    const frac = (i + 0.5) / ornCount;
    const y = 0.48 + frac * 0.92;
    const radius = 0.50 * (1 - frac * 0.72);
    const angle = i * 2.39996; // Golden angle
    const ornColor = isBirthday
      ? [0xf472b6, 0x38bdf8, 0xfacc15, 0xa78bfa][i % 4]
      : i % 2 === 0
        ? 0xd9a93c
        : 0x2dd4bf;
    const orn = new THREE.Mesh(
      ornamentGeo,
      track(new THREE.MeshStandardMaterial({ color: ornColor, metalness: 0.78, roughness: 0.18 }))
    );
    orn.position.set(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
    group.add(orn);
  }

  // Topper
  const topperGroup = buildTopper(cfg.topper, track, 1.66);
  group.add(topperGroup);

  // Birthday Floating Balloons around island
  const balloons: Array<{ group: THREE.Group; baseY: number; phase: number }> = [];
  if (isBirthday) {
    const bColors = [0xf472b6, 0x38bdf8, 0xfacc15, 0xa78bfa, 0x34d399];
    const bGeo = track(new THREE.SphereGeometry(0.085, 12, 12));
    const strMat = track(new THREE.LineBasicMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.55 }));
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + 0.3;
      const dist = 0.52;
      const baseY = 0.95 + (i % 3) * 0.22;
      const bg = new THREE.Group();
      const bMesh = new THREE.Mesh(
        bGeo,
        track(
          new THREE.MeshStandardMaterial({
            color: bColors[i % bColors.length],
            roughness: 0.24,
            metalness: 0.18,
          })
        )
      );
      bMesh.scale.set(0.92, 1.12, 0.92);
      const pts = [new THREE.Vector3(0, -0.09, 0), new THREE.Vector3(0, -baseY + 0.14, 0)];
      const lineGeo = track(new THREE.BufferGeometry().setFromPoints(pts));
      bg.add(bMesh, new THREE.Line(lineGeo, strMat));
      bg.position.set(Math.cos(a) * dist, baseY, Math.sin(a) * dist);
      group.add(bg);
      balloons.push({ group: bg, baseY, phase: i * 1.1 });
    }
  }

  // Wrapped 3D Gift Boxes under tree (cap at 12 visible boxes)
  const visibleBoxes = Math.min(12, Math.max(opts.giftCount, opts.wrappings.length));
  const boxMeshes: THREE.Mesh[] = [];
  for (let i = 0; i < visibleBoxes; i++) {
    const wrapId = opts.wrappings[i % Math.max(1, opts.wrappings.length)] || 'gold';
    const wrap = WRAPPING_OPTIONS.find((w) => w.id === wrapId) || WRAPPING_OPTIONS[0];
    const bw = 0.12 + (i % 3) * 0.03;
    const bh = 0.09 + (i % 2) * 0.04;
    const bd = 0.11 + ((i + 1) % 3) * 0.025;
    const box = new THREE.Mesh(
      track(new THREE.BoxGeometry(bw, bh, bd)),
      track(
        new THREE.MeshStandardMaterial({
          color: new THREE.Color(wrap.boxHex),
          emissive: opts.unlocked ? new THREE.Color(wrap.boxHex) : 0x000000,
          emissiveIntensity: opts.unlocked ? 0.28 : 0,
          roughness: 0.42,
          metalness: 0.22,
        })
      )
    );
    const ribMat = track(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(wrap.ribbonHex),
        metalness: 0.65,
        roughness: 0.28,
      })
    );
    const rib1 = new THREE.Mesh(track(new THREE.BoxGeometry(bw + 0.008, bh + 0.006, 0.022)), ribMat);
    const rib2 = new THREE.Mesh(track(new THREE.BoxGeometry(0.022, bh + 0.006, bd + 0.008)), ribMat);
    const bow = new THREE.Mesh(track(new THREE.TorusGeometry(0.026, 0.008, 6, 12)), ribMat);
    bow.position.y = bh / 2 + 0.015;
    bow.rotation.x = Math.PI / 2;
    box.add(rib1, rib2, bow);

    const ringDist = i < 6 ? 0.34 : 0.46;
    const angle = i < 6 ? (i / 6) * Math.PI * 2 + 0.2 : ((i - 6) / 6) * Math.PI * 2 + 0.72;
    const baseH = isBirthday ? 0.14 : 0.055;
    box.position.set(Math.cos(angle) * ringDist, baseH + bh / 2, Math.sin(angle) * ringDist);
    box.rotation.y = angle + 0.35;
    group.add(box);
    boxMeshes.push(box);
  }

  // Subtle warm glow light above the tree when compact is false (or single gentle light)
  const treeLight = new THREE.PointLight(
    opts.unlocked ? 0xffe69c : isBirthday ? 0xf472b6 : 0x2dd4bf,
    opts.unlocked ? 1.8 : 0.9,
    opts.compact ? 3.2 : 5.5
  );
  treeLight.position.set(0, 1.35, 0.45);
  group.add(treeLight);

  // Invisible raycast hit cylinder for tapping in Sanctum
  const hitMesh = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.62, 0.68, 1.85, 8)),
    track(new THREE.MeshBasicMaterial({ visible: false }))
  );
  hitMesh.position.y = 0.92;
  hitMesh.userData.seasonalEventId = cfg.eventId;
  group.add(hitMesh);

  // Admin-only Birthday Tree framed artwork ornaments + featured Birthday Artwork Present Box
  // Christmas Tree is intentionally left untouched.
  const artHitMeshes: THREE.Mesh[] = [];
  let birthdayPresentHitMesh: THREE.Mesh | null = null;
  let birthdayPresentLid: THREE.Group | null = null;
  let disposed = false;

  const showBirthdayArt = isBirthday && Boolean(opts.isAdmin) && Array.isArray(opts.artworks) && opts.artworks.length > 0;
  if (showBirthdayArt && opts.artworks) {
    const frameGoldMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xd4af37,
        metalness: 0.85,
        roughness: 0.24,
      })
    );
    const backingMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x2a1f16,
        roughness: 0.72,
        metalness: 0.12,
      })
    );
    const cordMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xe6c86e,
        metalness: 0.75,
        roughness: 0.3,
      })
    );

    const artList = opts.artworks;
    artList.forEach((art, idx) => {
      // Evenly spaced around outer branches so lights remain visible and ornaments never overlap
      const angle = (idx / artList.length) * Math.PI * 2 + 0.42;
      const y = 0.74 + (idx % 2) * 0.16;
      const radius = 0.56 - (y - 0.58) * 0.45 + 0.11;

      const ornGroup = new THREE.Group();
      ornGroup.position.set(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
      // Face outward from the tree center
      ornGroup.rotation.y = Math.atan2(Math.cos(angle), Math.sin(angle));

      // Canvas texture with clean mat (#f5efe4) so 100% of artwork renders uncropped & unaltered
      const canvas = document.createElement('canvas');
      canvas.width = 512;
      canvas.height = 512;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#f5efe4';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = '#6b5c49';
        ctx.font = '600 26px Georgia, serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('Artwork coming soon', 256, 256);
      }

      const tex = track(new THREE.CanvasTexture(canvas));
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;

      const artMat = track(
        new THREE.MeshStandardMaterial({
          map: tex,
          roughness: 0.58,
          metalness: 0.04,
        })
      );

      // Load user's exact drawing with contain-fit scaling (zero crop, zero filter, zero watermark)
      const img = new Image();
      img.onload = () => {
        if (disposed || !ctx) return;
        ctx.fillStyle = '#f5efe4';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        const pad = 22;
        const maxW = canvas.width - pad * 2;
        const maxH = canvas.height - pad * 2;
        const iw = img.naturalWidth || 1;
        const ih = img.naturalHeight || 1;
        const fit = Math.min(maxW / iw, maxH / ih);
        const dw = iw * fit;
        const dh = ih * fit;
        const dx = (canvas.width - dw) / 2;
        const dy = (canvas.height - dh) / 2;
        ctx.drawImage(img, dx, dy, dw, dh);
        tex.needsUpdate = true;
      };
      img.src = art.src;

      const frameW = 0.22;
      const frameH = 0.22;
      const frameDepth = 0.022;

      const backing = new THREE.Mesh(
        track(new THREE.BoxGeometry(frameW, frameH, frameDepth)),
        backingMat
      );
      ornGroup.add(backing);

      const artPlane = new THREE.Mesh(
        track(new THREE.PlaneGeometry(frameW - 0.03, frameH - 0.03)),
        artMat
      );
      artPlane.position.z = frameDepth / 2 + 0.002;
      artPlane.userData = { action: 'birthday-art', artId: art.id };
      ornGroup.add(artPlane);
      artHitMeshes.push(artPlane);

      // Elegant thin antique-gold frame bars
      const barThick = 0.014;
      const barDepth = frameDepth + 0.008;
      const topBar = new THREE.Mesh(track(new THREE.BoxGeometry(frameW + barThick, barThick, barDepth)), frameGoldMat);
      topBar.position.y = frameH / 2;
      const botBar = new THREE.Mesh(track(new THREE.BoxGeometry(frameW + barThick, barThick, barDepth)), frameGoldMat);
      botBar.position.y = -frameH / 2;
      const leftBar = new THREE.Mesh(track(new THREE.BoxGeometry(barThick, frameH + barThick, barDepth)), frameGoldMat);
      leftBar.position.x = -frameW / 2;
      const rightBar = new THREE.Mesh(track(new THREE.BoxGeometry(barThick, frameH + barThick, barDepth)), frameGoldMat);
      rightBar.position.x = frameW / 2;
      ornGroup.add(topBar, botBar, leftBar, rightBar);

      // Gold hanging ribbon connecting ornament up to branch
      const cord = new THREE.Mesh(track(new THREE.CylinderGeometry(0.0035, 0.0035, 0.14, 6)), cordMat);
      cord.position.set(0, frameH / 2 + 0.068, -0.012);
      cord.rotation.x = 0.25;
      ornGroup.add(cord);

      // Generous invisible click target for effortless phone tapping
      const hitTarget = new THREE.Mesh(
        track(new THREE.BoxGeometry(frameW + 0.08, frameH + 0.08, 0.09)),
        track(new THREE.MeshBasicMaterial({ visible: false }))
      );
      hitTarget.userData = { action: 'birthday-art', artId: art.id };
      ornGroup.add(hitTarget);
      artHitMeshes.push(hitTarget);

      group.add(ornGroup);
    });

    // Featured clickable Birthday Artwork Present Box right in front of the tree base
    const giftGroup = new THREE.Group();
    const boxSize = 0.19;
    const boxH = 0.15;
    giftGroup.position.set(0, 0.14 + boxH / 2, 0.45);

    const giftBodyMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xe11d48,
        emissive: 0x9f1239,
        emissiveIntensity: 0.26,
        roughness: 0.36,
        metalness: 0.22,
      })
    );
    const giftGoldMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xf4cf68,
        emissive: 0xb8860b,
        emissiveIntensity: 0.25,
        metalness: 0.85,
        roughness: 0.2,
      })
    );

    const giftBody = new THREE.Mesh(track(new THREE.BoxGeometry(boxSize, boxH, boxSize)), giftBodyMat);
    const ribbonX = new THREE.Mesh(track(new THREE.BoxGeometry(boxSize + 0.01, boxH + 0.004, 0.028)), giftGoldMat);
    const ribbonZ = new THREE.Mesh(track(new THREE.BoxGeometry(0.028, boxH + 0.004, boxSize + 0.01)), giftGoldMat);
    giftGroup.add(giftBody, ribbonX, ribbonZ);

    birthdayPresentLid = new THREE.Group();
    birthdayPresentLid.position.y = boxH / 2;
    const lidMesh = new THREE.Mesh(
      track(new THREE.BoxGeometry(boxSize + 0.018, 0.036, boxSize + 0.018)),
      giftBodyMat
    );
    lidMesh.position.y = 0.014;
    const lidRibX = new THREE.Mesh(track(new THREE.BoxGeometry(boxSize + 0.024, 0.04, 0.03)), giftGoldMat);
    lidRibX.position.y = 0.014;
    const lidRibZ = new THREE.Mesh(track(new THREE.BoxGeometry(0.03, 0.04, boxSize + 0.024)), giftGoldMat);
    lidRibZ.position.y = 0.014;
    const bowA = new THREE.Mesh(track(new THREE.TorusGeometry(0.032, 0.01, 6, 12)), giftGoldMat);
    bowA.position.set(-0.02, 0.046, 0);
    bowA.rotation.y = Math.PI / 4;
    const bowB = new THREE.Mesh(track(new THREE.TorusGeometry(0.032, 0.01, 6, 12)), giftGoldMat);
    bowB.position.set(0.02, 0.046, 0);
    bowB.rotation.y = -Math.PI / 4;
    birthdayPresentLid.add(lidMesh, lidRibX, lidRibZ, bowA, bowB);
    giftGroup.add(birthdayPresentLid);

    birthdayPresentHitMesh = new THREE.Mesh(
      track(new THREE.BoxGeometry(boxSize + 0.14, boxH + 0.14, boxSize + 0.14)),
      track(new THREE.MeshBasicMaterial({ visible: false }))
    );
    birthdayPresentHitMesh.userData = { action: 'birthday-present' };
    giftGroup.add(birthdayPresentHitMesh);

    group.add(giftGroup);
  }

  const update = (elapsed: number) => {
    // Twinkle bulbs
    for (let i = 0; i < bulbMeshes.length; i++) {
      const b = bulbMeshes[i];
      const pulse = 0.72 + 0.28 * Math.sin(elapsed * (opts.unlocked ? 4.2 : 2.1) + b.phase);
      b.mesh.scale.setScalar(opts.unlocked ? 0.95 + pulse * 0.35 : 0.78 + pulse * 0.28);
    }
    // Gentle topper bob/spin
    topperGroup.rotation.y = elapsed * (cfg.topper === 'dual-blades' || cfg.topper === 'star' ? 0.7 : 0.35);
    const flame = topperGroup.getObjectByName('cakeFlame');
    if (flame) {
      flame.scale.set(0.72, 1.2 + Math.sin(elapsed * 9) * 0.25, 0.72);
    }
    // Float birthday balloons
    for (let i = 0; i < balloons.length; i++) {
      const bl = balloons[i];
      bl.group.position.y = bl.baseY + Math.sin(elapsed * 1.4 + bl.phase) * 0.055;
      bl.group.rotation.z = Math.sin(elapsed * 0.9 + bl.phase) * 0.06;
    }
    // Subtle breathing lid bounce on the Admin-only Birthday Artwork Present Box
    if (birthdayPresentLid) {
      birthdayPresentLid.position.y = 0.075 + Math.abs(Math.sin(elapsed * 2.2)) * 0.008;
    }
    // Subtle unlocked pulse on tree light
    treeLight.intensity = opts.unlocked
      ? 1.55 + Math.sin(elapsed * 3.0) * 0.35
      : 0.8 + Math.sin(elapsed * 1.5) * 0.15;
  };

  const dispose = () => {
    disposed = true;
    disposables.forEach((d) => d.dispose());
  };

  return { group, hitMesh, artHitMeshes, birthdayPresentHitMesh, update, dispose };
}
