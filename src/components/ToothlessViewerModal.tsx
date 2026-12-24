import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  Armchair,
  CarFront,
  ChevronUp,
  DoorOpen,
  Image as ImageIcon,
  Lightbulb,
  MessageSquare,
  Music,
  PackageOpen,
  Pause,
  Play,
  Plus,
  RotateCcw,
  SkipBack,
  SkipForward,
  Sparkles,
  Trash2,
  Tv,
  X,
} from 'lucide-react';
import { CarCinemaPanel } from './CarCinemaPanel';
import {
  buildMcLarenMesh,
  MCLAREN_PAINT_OPTIONS,
  type McLarenAssembly,
} from '../three/buildMcLarenMesh';
import {
  buildMiataMesh,
  MIATA_PAINT_OPTIONS,
  type MiataAssembly,
} from '../three/buildMiataMesh';
import {
  buildToothlessMesh,
  TOOTHLESS_PAINT_OPTIONS,
  type ToothlessAssembly,
} from '../three/buildToothlessMesh';
import {
  CAR_LABELS,
  universalCarAudioEngine,
  type CarId,
  type UniversalCarSnapshot,
} from '../utils/carUniversalAudio';
import {
  addPhotosForCar,
  deletePhotoForCar,
  getPhotosForCar,
  subscribeCarPhotosChanges,
  type CarPhotoDisplayItem,
} from '../utils/carPhotosVault';
import { addDebugLog } from '../utils/errorLogger';
import { detectSoftwareWebGL } from '../three/buildPenMesh';

interface ToothlessViewerModalProps {
  open: boolean;
  initialCarId?: CarId;
  isAdmin?: boolean;
  onClose: () => void;
}

export const ToothlessViewerModal: React.FC<ToothlessViewerModalProps> = ({
  open,
  initialCarId = 'miata',
  isAdmin = false,
  onClose,
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const miataRef = useRef<MiataAssembly | null>(null);
  const mclarenRef = useRef<McLarenAssembly | null>(null);
  const toothlessRef = useRef<ToothlessAssembly | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const photoFileInputRef = useRef<HTMLInputElement>(null);

  const [carId, setCarId] = useState<CarId>(initialCarId);
  const [snap, setSnap] = useState<UniversalCarSnapshot>(() =>
    universalCarAudioEngine.getSnapshot()
  );
  const [showPhotos, setShowPhotos] = useState(false);
  const [carPhotos, setCarPhotos] = useState<CarPhotoDisplayItem[]>([]);
  const [expandedPhoto, setExpandedPhoto] = useState<CarPhotoDisplayItem | null>(null);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [interiorView, setInteriorView] = useState(false);
  const [talkStatus, setTalkStatus] = useState<string | null>(null);
  const [cinemaOpen, setCinemaOpen] = useState(false);
  const [carContextLost, setCarContextLost] = useState(false);
  const [carSceneEpoch, setCarSceneEpoch] = useState(0);
  const [roofAnimating, setRoofAnimating] = useState(false);

  const carIdRef = useRef<CarId>(carId);
  carIdRef.current = carId;
  const cinemaOpenRef = useRef<boolean>(cinemaOpen);
  cinemaOpenRef.current = cinemaOpen;
  const roofAnimRef = useRef<boolean>(false);
  const lastTalkRef = useRef<Record<CarId, number>>({
    miata: snap.cars.miata.talkPulseId,
    mclaren: snap.cars.mclaren.talkPulseId,
    toothless: snap.cars.toothless.talkPulseId,
  });

  // Subscribe to the ONE shared Universal Car Audio + Lights engine
  useEffect(() => {
    return universalCarAudioEngine.subscribe(setSnap);
  }, []);

  // Load & subscribe to per-car Original Photos gallery
  useEffect(() => {
    if (!open) return;
    let active = true;
    const refresh = () => {
      void getPhotosForCar(carIdRef.current).then((items) => {
        if (active) setCarPhotos(items);
      });
    };
    refresh();
    const unsub = subscribeCarPhotosChanges(refresh);
    return () => {
      active = false;
      unsub();
    };
  }, [open, carId]);

  // Scan user MP3s in /assets/music/ when Admin opens Car Modal
  useEffect(() => {
    if (open && isAdmin) {
      void universalCarAudioEngine.scanUserMp3s();
    }
  }, [open, isAdmin]);

  // Immediately close Car Cinema & pause car audio if Admin locks or modal closes
  useEffect(() => {
    if (!isAdmin || !open) {
      setCinemaOpen(false);
      if (!isAdmin) {
        universalCarAudioEngine.pause();
      }
    }
  }, [isAdmin, open]);

  // When modal opens, activate the requested car (transferring music seamlessly if already playing!)
  useEffect(() => {
    if (open) {
      setCarId(initialCarId);
      universalCarAudioEngine.selectCar(initialCarId);
      const pendingPhotos = typeof window !== 'undefined' && (window as unknown as { __openCarPhotosTab?: boolean }).__openCarPhotosTab === true;
      if (typeof window !== 'undefined') {
        (window as unknown as { __openCarPhotosTab?: boolean }).__openCarPhotosTab = false;
      }
      setShowPhotos(pendingPhotos);
      setExpandedPhoto(null);
      setInteriorView(false);
      setTalkStatus(null);
      setCarContextLost(false);
    }
  }, [open, initialCarId]);

  const handleCloseCinema = () => {
    setCinemaOpen(false);
  };

  const lastCarSwitchRef = useRef<number>(0);
  const handleSelectCar = (nextId: CarId) => {
    const now = Date.now();
    if (nextId === carId || now - lastCarSwitchRef.current < 350) return;
    lastCarSwitchRef.current = now;
    setCarContextLost(false);
    setCarId(nextId);
    setShowPhotos(false);
    setExpandedPhoto(null);
    setInteriorView(false);
    // Music continues seamlessly on the exact same song & position!
    universalCarAudioEngine.selectCar(nextId);
  };

  const activeCarState = snap.cars[carId];

  // Push synced state into active 3D assembly
  useEffect(() => {
    const miata = miataRef.current;
    if (miata) {
      const s = snap.cars.miata;
      const opt = MIATA_PAINT_OPTIONS.find((p) => p.id === s.paintId) ?? MIATA_PAINT_OPTIONS[0];
      miata.setPaintColor(opt);
      miata.setLeftDoorOpen(s.leftDoorOpen);
      miata.setRightDoorOpen(s.rightDoorOpen);
      miata.setRoofOpen(s.roofOpen);
      miata.setHeadlightsOn(s.headlightsOn);
      miata.setUnderglowOn(s.underglowOn);
      miata.setUnderglowBrightness(s.underglowBrightness);
      miata.setHeadrestTvVisible(Boolean(isAdmin));
      if (s.talkPulseId !== lastTalkRef.current.miata) {
        lastTalkRef.current.miata = s.talkPulseId;
        miata.triggerTalkShow();
      }
    }

    const mclaren = mclarenRef.current;
    if (mclaren) {
      const s = snap.cars.mclaren;
      const opt = MCLAREN_PAINT_OPTIONS.find((p) => p.id === s.paintId) ?? MCLAREN_PAINT_OPTIONS[0];
      mclaren.setPaintColor(opt.hex, opt.underglowHex);
      mclaren.setLeftDoorOpen(s.leftDoorOpen);
      mclaren.setRightDoorOpen(s.rightDoorOpen);
      mclaren.setRoofOpen(s.roofOpen);
      mclaren.setHeadlightsOn(s.headlightsOn);
      mclaren.setUnderglowOn(s.underglowOn);
      mclaren.setUnderglowBrightness(s.underglowBrightness);
      mclaren.setHeadrestTvVisible(Boolean(isAdmin));
      if (s.talkPulseId !== lastTalkRef.current.mclaren) {
        lastTalkRef.current.mclaren = s.talkPulseId;
        mclaren.triggerTalkShow();
      }
    }

    const toothless = toothlessRef.current;
    if (toothless) {
      const s = snap.cars.toothless;
      toothless.setLeftDoorOpen(s.leftDoorOpen);
      toothless.setRightDoorOpen(s.rightDoorOpen);
      toothless.setBonnetOpen(s.bonnetOpen);
      toothless.setBootOpen(s.bootOpen);
      toothless.setHeadlightsOn(s.headlightsOn);
      toothless.setUnderglowOn(s.underglowOn);
      toothless.setUnderglowBrightness(s.underglowBrightness);
      if (s.talkPulseId !== lastTalkRef.current.toothless) {
        lastTalkRef.current.toothless = s.talkPulseId;
        toothless.triggerTalkShow();
      }
    }
  }, [snap, isAdmin]);

  // Mount interactive 3D turntable scene for the currently selected car
  useEffect(() => {
    if (!open || showPhotos) return;
    const host = mountRef.current;
    if (!host) return;

    const width = host.clientWidth || 720;
    const height = host.clientHeight || 420;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b0b0e);
    scene.fog = new THREE.Fog(0x0b0b0e, 12, 26);

    const camera = new THREE.PerspectiveCamera(39, width / height, 0.1, 60);
    if (carId === 'miata') {
      camera.position.set(4.15, 1.72, 4.45);
    } else if (carId === 'toothless') {
      camera.position.set(4.65, 1.85, 4.95);
    } else {
      camera.position.set(4.85, 2.05, 5.15);
    }
    cameraRef.current = camera;

    const isCoarsePointer =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(pointer: coarse)')?.matches;
    const isSoftwareGl = detectSoftwareWebGL();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isCoarsePointer && !isSoftwareGl,
        powerPreference: 'default',
      });
    } catch (err) {
      setCarContextLost(true);
      addDebugLog(
        'error',
        'CarViewer3D',
        err instanceof Error ? err.message : 'Unable to start 3D car preview'
      );
      return;
    }
    renderer.setSize(width, height);
    renderer.setPixelRatio(
      isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, isCoarsePointer ? 1.5 : 2)
    );
    renderer.shadowMap.enabled = !isCoarsePointer && !isSoftwareGl;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.24;
    host.innerHTML = '';
    host.appendChild(renderer.domElement);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmremGenerator.dispose();

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.minDistance = 1.15;
    controls.maxDistance = 11.5;
    controls.maxPolarAngle = Math.PI * 0.495;
    controls.target.set(0, 0.56, 0);
    controls.update();
    controlsRef.current = controls;

    // Balanced studio softbox showroom lighting bringing out curved clearcoat paint
    const keyLight = new THREE.DirectionalLight(0xfff6ea, 2.7);
    keyLight.position.set(5.2, 8.2, 5.8);
    keyLight.castShadow = true;
    scene.add(keyLight);

    const sideFill = new THREE.DirectionalLight(0xeef2ff, 1.15);
    sideFill.position.set(-5.8, 3.6, 4.5);
    scene.add(sideFill);

    const rimLight = new THREE.DirectionalLight(
      carId === 'miata' ? 0xffe4d6 : carId === 'toothless' ? 0xdbeafe : 0x67e8f9,
      1.35
    );
    rimLight.position.set(-5.5, 4.8, -5.8);
    scene.add(rimLight);

    const fillLight = new THREE.HemisphereLight(0xf6efe6, 0x221b1d, 1.05);
    scene.add(fillLight);

    const spot = new THREE.SpotLight(0xfffaf0, 2.1, 20, Math.PI / 3.2, 0.55, 1.2);
    spot.position.set(0, 6.2, 0.4);
    scene.add(spot);

    // Satin obsidian turntable floor with antique gold ring
    const floorGeo = new THREE.CylinderGeometry(4.1, 4.3, 0.12, 64);
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x090a0d,
      roughness: 0.72,
      metalness: 0.08,
      envMapIntensity: 0.16,
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.position.y = -0.06;
    floor.receiveShadow = true;
    scene.add(floor);

    const goldRingGeo = new THREE.TorusGeometry(3.75, 0.025, 12, 96);
    const goldRingMat = new THREE.MeshStandardMaterial({
      color: 0xd4af37,
      metalness: 0.9,
      roughness: 0.2,
    });
    const goldRing = new THREE.Mesh(goldRingGeo, goldRingMat);
    goldRing.rotation.x = Math.PI / 2;
    goldRing.position.y = 0.005;
    scene.add(goldRing);

    const curSnap = universalCarAudioEngine.getSnapshot();
    const clickTargets: THREE.Object3D[] = [];
    let activeGroup: THREE.Group;

    if (carId === 'miata') {
      const s = curSnap.cars.miata;
      const opt = MIATA_PAINT_OPTIONS.find((p) => p.id === s.paintId) ?? MIATA_PAINT_OPTIONS[0];
      const miata = buildMiataMesh({
        scale: 1.0,
        withLightCones: true,
        initialPaint: opt,
        hitTagPrefix: 'modal-miata',
      });
      miata.setLeftDoorOpen(s.leftDoorOpen);
      miata.setRightDoorOpen(s.rightDoorOpen);
      miata.setRoofOpen(s.roofOpen);
      miata.setHeadlightsOn(s.headlightsOn);
      miata.setUnderglowOn(s.underglowOn);
      miata.setUnderglowBrightness(s.underglowBrightness);
      miata.setHeadrestTvVisible(Boolean(isAdmin));
      miataRef.current = miata;
      mclarenRef.current = null;
      toothlessRef.current = null;
      activeGroup = miata.group;
      clickTargets.push(miata.roofHit, miata.leftDoorHit, miata.rightDoorHit, ...miata.headlightsHit.children);
    } else if (carId === 'toothless') {
      const s = curSnap.cars.toothless;
      const toothless = buildToothlessMesh({
        scale: 1.0,
        withLightCones: true,
        hitTagPrefix: 'modal-toothless',
      });
      toothless.setLeftDoorOpen(s.leftDoorOpen);
      toothless.setRightDoorOpen(s.rightDoorOpen);
      toothless.setBonnetOpen(s.bonnetOpen);
      toothless.setBootOpen(s.bootOpen);
      toothless.setHeadlightsOn(s.headlightsOn);
      toothless.setUnderglowOn(s.underglowOn);
      toothless.setUnderglowBrightness(s.underglowBrightness);
      toothlessRef.current = toothless;
      miataRef.current = null;
      mclarenRef.current = null;
      activeGroup = toothless.group;
      clickTargets.push(
        toothless.leftDoorHit,
        toothless.rightDoorHit,
        toothless.bonnetHit,
        toothless.bootHit,
        ...toothless.headlightsHit.children
      );
    } else {
      const s = curSnap.cars.mclaren;
      const opt = MCLAREN_PAINT_OPTIONS.find((p) => p.id === s.paintId) ?? MCLAREN_PAINT_OPTIONS[0];
      const mclaren = buildMcLarenMesh({
        scale: 1.0,
        withLightCones: true,
        initialColorHex: opt.hex,
        initialUnderglowHex: opt.underglowHex,
      });
      mclaren.setLeftDoorOpen(s.leftDoorOpen);
      mclaren.setRightDoorOpen(s.rightDoorOpen);
      mclaren.setRoofOpen(s.roofOpen);
      mclaren.setHeadlightsOn(s.headlightsOn);
      mclaren.setUnderglowOn(s.underglowOn);
      mclaren.setUnderglowBrightness(s.underglowBrightness);
      mclaren.setHeadrestTvVisible(Boolean(isAdmin));
      mclarenRef.current = mclaren;
      miataRef.current = null;
      toothlessRef.current = null;
      activeGroup = mclaren.group;
      clickTargets.push(mclaren.roofHit, mclaren.leftDoorHit, mclaren.rightDoorHit, ...mclaren.headlightsHit.children);
    }

    activeGroup.scale.setScalar(0.82);
    scene.add(activeGroup);

    // Direct 3D clicking on Roof, Doors, Bonnet, Boot & Headlights right inside the Inspector viewport!
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let downX = 0;
    let downY = 0;

    const onPointerDown = (e: PointerEvent) => {
      downX = e.clientX;
      downY = e.clientY;
    };
    const onPointerUp = (e: PointerEvent) => {
      if (Math.hypot(e.clientX - downX, e.clientY - downY) > 7) return;
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(clickTargets, true);
      if (hits.length === 0) return;
      const data = hits[0].object.userData;
      const targetCarId: CarId =
        data.carId === 'mclaren' ? 'mclaren' : data.carId === 'toothless' ? 'toothless' : 'miata';
      if (data.action === 'car-roof') {
        if (targetCarId === 'mclaren' && mclarenRef.current?.isRoofAnimating()) return;
        universalCarAudioEngine.toggleRoof(targetCarId);
      } else if (data.action === 'car-bonnet') {
        universalCarAudioEngine.toggleBonnet(targetCarId);
      } else if (data.action === 'car-boot') {
        universalCarAudioEngine.toggleBoot(targetCarId);
      } else if (data.action === 'car-door' && (data.side === 'left' || data.side === 'right')) {
        universalCarAudioEngine.toggleDoor(targetCarId, data.side);
      } else if (
        data.action === 'car-headlights' &&
        (data.carId === 'miata' || data.carId === 'mclaren' || data.carId === 'toothless')
      ) {
        universalCarAudioEngine.toggleHeadlights(data.carId);
      }
    };
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    let raf = 0;
    let pauseTimer = 0;
    let disposed = false;
    let contextIsLost = false;
    let last = performance.now();
    let enterProgress = 0;

    const onContextLost = (e: Event) => {
      e.preventDefault();
      contextIsLost = true;
      setCarContextLost(true);
      addDebugLog('error', 'CarViewer3D', 'WebGL context lost in Car Viewer — paused safely until user reloads');
    };
    const onContextRestored = () => {
      addDebugLog('info', 'CarViewer3D', 'WebGL context restored by browser — waiting for user tap to reload');
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    const animate = (now: number) => {
      if (disposed || contextIsLost) return;

      // Pause 3D turntable completely while Car Cinema (video/YouTube) is open to prevent WebGL crash
      if (cinemaOpenRef.current) {
        last = now;
        pauseTimer = window.setTimeout(() => {
          if (!disposed && !contextIsLost) {
            raf = requestAnimationFrame(animate);
          }
        }, 200);
        return;
      }

      raf = requestAnimationFrame(animate);
      const rawDt = (now - last) / 1000;
      const dt = Number.isFinite(rawDt) ? Math.max(0, Math.min(0.05, rawDt)) : 0;
      last = now;

      if (enterProgress < 1) {
        enterProgress = Math.min(1, enterProgress + dt * 2.5);
        const eased = 1 - Math.pow(1 - enterProgress, 3);
        activeGroup.scale.setScalar(0.82 + eased * 0.18);
      }

      const liveSnap = universalCarAudioEngine.getSnapshot();
      const reactive = liveSnap.musicReactive && liveSnap.isPlaying && liveSnap.activeCarId === carIdRef.current;
      const beatEnergy = universalCarAudioEngine.getBeatEnergy(carIdRef.current, dt);

      miataRef.current?.updateAnimation(dt, beatEnergy, reactive);
      mclarenRef.current?.updateAnimation(dt, beatEnergy, reactive);
      toothlessRef.current?.updateAnimation(dt, beatEnergy, reactive);
      const isRoofAnim = Boolean(mclarenRef.current?.isRoofAnimating());
      if (isRoofAnim !== roofAnimRef.current) {
        roofAnimRef.current = isRoofAnim;
        setRoofAnimating(isRoofAnim);
      }
      controls.update();
      try {
        renderer.render(scene, camera);
      } catch (err) {
        contextIsLost = true;
        setCarContextLost(true);
        addDebugLog(
          'error',
          'CarViewer3D',
          err instanceof Error ? err.message : '3D car render paused safely'
        );
      }
    };
    raf = requestAnimationFrame(animate);

    const onResize = () => {
      const w = host.clientWidth || 720;
      const h = host.clientHeight || 420;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    return () => {
      disposed = true;
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      cancelAnimationFrame(raf);
      window.clearTimeout(pauseTimer);
      controls.dispose();
      miataRef.current?.dispose();
      mclarenRef.current?.dispose();
      toothlessRef.current?.dispose();
      miataRef.current = null;
      mclarenRef.current = null;
      toothlessRef.current = null;
      floorGeo.dispose();
      floorMat.dispose();
      goldRingGeo.dispose();
      goldRingMat.dispose();
      envTarget.dispose();
      renderer.renderLists.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === host) {
        host.removeChild(renderer.domElement);
      }
    };
  }, [open, carId, showPhotos, carSceneEpoch]);

  if (!open) return null;

  const bothDoorsOpen = activeCarState.leftDoorOpen && activeCarState.rightDoorOpen;

  const resetCameraToExterior = () => {
    setInteriorView(false);
    if (cameraRef.current && controlsRef.current) {
      if (carId === 'miata') {
        cameraRef.current.position.set(4.15, 1.72, 4.45);
      } else if (carId === 'toothless') {
        cameraRef.current.position.set(4.65, 1.85, 4.95);
      } else {
        cameraRef.current.position.set(4.85, 2.05, 5.15);
      }
      controlsRef.current.target.set(0, 0.56, 0);
      controlsRef.current.update();
    }
  };

  const handleToggleInteriorView = () => {
    if (interiorView) {
      resetCameraToExterior();
      return;
    }
    universalCarAudioEngine.updateCarState(carId, { leftDoorOpen: true, rightDoorOpen: true });
    setInteriorView(true);
    if (cameraRef.current && controlsRef.current) {
      cameraRef.current.position.set(1.92, 1.24, 0.78);
      controlsRef.current.target.set(0.06, 0.66, 0.22);
      controlsRef.current.update();
    }
  };

  const handleTalkToCar = () => {
    universalCarAudioEngine.triggerTalkChirp(carId);
    setTalkStatus(
      carId === 'miata'
        ? 'Miata responded! *chirp-chirp* ✨'
        : carId === 'toothless'
          ? 'Toothless purred! *vroom-chirp* 🖤'
          : 'McLaren responded! *beep-beep* ✨'
    );
    window.setTimeout(() => setTalkStatus(null), 2200);
  };

  const handleAddPhotosFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!isAdmin) return;
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setPhotoBusy(true);
    try {
      await addPhotosForCar(carId, files);
    } finally {
      setPhotoBusy(false);
      e.target.value = '';
    }
  };

  const activePlateLabel =
    carId === 'miata' ? 'UMESH 61566' : carId === 'toothless' ? 'TOOTHLESS' : 'WAVELORD 2255';

  const activeShortName =
    carId === 'miata' ? 'Miata MX-5' : carId === 'toothless' ? 'Toothless' : 'McLaren';

  return (
    <div className="fixed inset-0 z-50 bg-black/88 flex items-center justify-center p-2 sm:p-5 overflow-y-auto">
      <div className="w-full max-w-4xl bg-[#100D0B] border border-[#D4AF37]/50 rounded-2xl shadow-2xl overflow-hidden my-auto animate-page-turn">
        {/* Header + Universal Garage Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-3.5 border-b border-[#D4AF37]/25 bg-[#0A0807]">
          <div className="min-w-0">
            <h2 className="font-serif-display text-xl sm:text-2xl text-[#F5EFE4] font-semibold truncate">
              {CAR_LABELS[carId]} — {activePlateLabel}
            </h2>
            <p className="text-[11px] sm:text-xs text-[#EBD078] truncate">
              {carId === 'miata'
                ? 'Tap Roof to fold · Tap Doors or Headlights'
                : carId === 'toothless'
                  ? 'Restored Showroom Gloss Black · Tap Doors / Bonnet / Boot / Lights'
                  : 'Spider Top · Dihedral Butterfly Doors · Tap Headlights'}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="inline-flex rounded-xl bg-[#191410] border border-[#D4AF37]/30 p-0.5">
              {(['miata', 'mclaren', 'toothless'] as CarId[]).map((id) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => handleSelectCar(id)}
                  className={`px-2.5 sm:px-3 py-1.5 rounded-lg text-[11px] font-semibold transition whitespace-nowrap ${
                    carId === id
                      ? 'bg-[#D4AF37] text-[#0A0A0A]'
                      : 'text-[#CFC5B6] hover:text-[#F5EFE4]'
                  }`}
                >
                  {id === 'miata' ? 'Miata MX-5' : id === 'mclaren' ? 'McLaren' : 'Toothless'}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] min-w-[40px] rounded-xl bg-[#1C1713] border border-[#D4AF37]/30 text-[#EAE2D3] flex items-center justify-center hover:border-[#D4AF37]"
              aria-label="Close Car Viewer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* 3D Viewport or Original Photos Gallery */}
        {!showPhotos ? (
          <div className="relative w-full h-[340px] sm:h-[430px] bg-[#0B0B0E]">
            <div ref={mountRef} className="w-full h-full touch-none" />
            <div className="pointer-events-none absolute top-3 left-3 max-w-[calc(100%-104px)] truncate bg-black/75 border border-[#D4AF37]/30 rounded-lg px-2.5 py-1 text-[11px] text-[#EBD078]">
              {carId === 'toothless'
                ? 'Drag to orbit · Tap Doors / Bonnet / Boot / Lights'
                : 'Drag to orbit · Tap Roof / Doors / Lights'}
            </div>
            {talkStatus && (
              <div className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 bg-[#0C0E12]/90 border border-[#D4AF37]/60 rounded-xl px-4 py-1.5 text-xs font-semibold text-[#F8E7A6] shadow-xl">
                {talkStatus}
              </div>
            )}
            <button
              type="button"
              onClick={resetCameraToExterior}
              className="absolute top-3 right-3 min-h-[34px] px-2.5 py-1 rounded-lg bg-black/75 border border-white/15 text-[11px] text-[#EAE2D3] flex items-center gap-1 hover:border-[#D4AF37]"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>

            {carContextLost && !cinemaOpen && (
              <div className="absolute inset-0 z-10 bg-[#0A0908]/92 flex flex-col items-center justify-center p-5 text-center gap-3">
                <p className="text-sm font-semibold text-[#EBD078]">
                  If 3D crashes, tap Reload
                </p>
                <p className="text-xs text-[#C7BCAE] max-w-xs">
                  Graphics paused safely. No auto-restart loop — tap below to restore the 3D car.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setCarContextLost(false);
                    setCarSceneEpoch((n) => n + 1);
                  }}
                  className="min-h-[38px] px-4 py-1.5 rounded-xl bg-[#D4AF37] text-[#0A0A0A] font-semibold text-xs flex items-center gap-1.5"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reload 3D Car</span>
                </button>
              </div>
            )}

            {/* Admin-only 4-tab Car Cinema overlay */}
            {isAdmin && cinemaOpen && (
              <CarCinemaPanel
                carId={carId}
                isAdmin={isAdmin}
                onClose={handleCloseCinema}
              />
            )}
          </div>
        ) : (
          <div className="p-4 sm:p-6 bg-[#0E0B09] space-y-4 max-h-[430px] overflow-y-auto">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-sm font-semibold text-[#F5EFE4]">
                  Original Photos - Before 3D Render
                </p>
                <p className="text-[11px] text-[#EBD078]">
                  {CAR_LABELS[carId]} · {carPhotos.length} {carPhotos.length === 1 ? 'photo' : 'photos'}
                </p>
              </div>

              <div className="flex items-center gap-2">
                {isAdmin && (
                  <>
                    <input
                      ref={photoFileInputRef}
                      type="file"
                      accept="image/*"
                      multiple
                      onChange={handleAddPhotosFiles}
                      className="hidden"
                    />
                    <button
                      type="button"
                      disabled={photoBusy}
                      onClick={() => photoFileInputRef.current?.click()}
                      className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[#D4AF37] text-[#0A0A0A] text-xs font-semibold flex items-center gap-1.5 hover:brightness-105 disabled:opacity-60"
                    >
                      <Plus className="w-4 h-4" />
                      <span>{photoBusy ? 'Adding...' : 'Add Photo'}</span>
                    </button>
                  </>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setExpandedPhoto(null);
                    setShowPhotos(false);
                  }}
                  aria-label="Close Original Photos"
                  className="min-h-[36px] min-w-[36px] px-2.5 py-1.5 rounded-xl bg-[#1C1713] border border-[#D4AF37]/35 text-[#F5EFE4] flex items-center justify-center gap-1 text-xs hover:border-[#D4AF37]"
                >
                  <X className="w-4 h-4" />
                  <span>Close</span>
                </button>
              </div>
            </div>

            {carPhotos.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[#D4AF37]/30 bg-[#15110E] p-8 text-center space-y-3">
                <ImageIcon className="w-8 h-8 mx-auto text-[#D4AF37]/70" />
                <p className="text-xs sm:text-sm text-[#DDD3C3]">
                  {isAdmin
                    ? 'No original photos yet - tap Add Photo'
                    : 'No original photos yet'}
                </p>
                {isAdmin && (
                  <button
                    type="button"
                    disabled={photoBusy}
                    onClick={() => photoFileInputRef.current?.click()}
                    className="min-h-[38px] px-4 py-1.5 rounded-xl bg-[#D4AF37] text-[#0A0A0A] text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Add Photo</span>
                  </button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {carPhotos.map((p) => (
                  <div
                    key={p.id}
                    className="group relative rounded-xl bg-[#1A1614] border border-[#D4AF37]/30 overflow-hidden flex flex-col"
                  >
                    <button
                      type="button"
                      onClick={() => setExpandedPhoto(p)}
                      className="block w-full text-left focus:outline-none"
                    >
                      <img
                        src={p.url}
                        alt={p.caption}
                        className="w-full aspect-[4/3] object-cover bg-black"
                      />
                    </button>
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => void deletePhotoForCar(p.id)}
                        title="Delete photo (Admin only)"
                        aria-label={`Delete ${p.caption}`}
                        className="absolute top-2 right-2 min-h-[32px] min-w-[32px] rounded-lg bg-black/75 border border-red-400/50 text-red-200 flex items-center justify-center hover:bg-red-950/90"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <div className="px-3 py-2 flex items-center justify-between gap-2">
                      <p className="text-xs font-medium text-[#EAE2D3] truncate">{p.caption}</p>
                      {p.angleLabel && (
                        <span className="text-[10px] text-[#C5B9A6] shrink-0">{p.angleLabel}</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {expandedPhoto && (
              <div className="fixed inset-0 z-[60] bg-black/92 flex flex-col items-center justify-center p-4">
                <div className="max-w-3xl w-full bg-[#120F0C] border border-[#D4AF37]/45 rounded-2xl overflow-hidden shadow-2xl">
                  <div className="flex items-center justify-between px-4 py-2.5 border-b border-[#D4AF37]/20">
                    <span className="text-xs font-semibold text-[#F5EFE4]">
                      {expandedPhoto.caption}
                      {expandedPhoto.angleLabel ? ` · ${expandedPhoto.angleLabel}` : ''}
                    </span>
                    <button
                      type="button"
                      onClick={() => setExpandedPhoto(null)}
                      aria-label="Close expanded photo"
                      className="min-h-[34px] min-w-[34px] rounded-lg bg-[#1D1813] text-[#F5EFE4] flex items-center justify-center border border-white/15"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="bg-black flex items-center justify-center max-h-[72vh]">
                    <img
                      src={expandedPhoto.url}
                      alt={expandedPhoto.caption}
                      className="max-h-[72vh] w-auto object-contain"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Controls Panel */}
        <div className="p-4 sm:p-5 bg-[#120F0C] border-t border-[#D4AF37]/20 space-y-3">
          {/* Paint Colour Switcher */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] uppercase tracking-[0.14em] text-[#D4AF37] mr-1">
              Paint:
            </span>
            {carId === 'miata'
              ? MIATA_PAINT_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => universalCarAudioEngine.setPaint('miata', opt.id)}
                    className={`min-h-[36px] px-3 py-1 rounded-xl text-[11px] font-semibold flex items-center gap-1.5 border transition ${
                      activeCarState.paintId === opt.id
                        ? 'border-[#D4AF37] bg-[#241C16] text-[#F5EFE4]'
                        : 'border-white/15 bg-[#171310] text-[#CFC5B6] hover:border-[#D4AF37]/50'
                    }`}
                  >
                    <span
                      className="w-3.5 h-3.5 rounded-full border border-white/40"
                      style={{ backgroundColor: opt.hex }}
                    />
                    <span>{opt.label}</span>
                  </button>
                ))
              : carId === 'toothless'
                ? TOOTHLESS_PAINT_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => universalCarAudioEngine.setPaint('toothless', opt.id)}
                      className="min-h-[36px] px-3 py-1 rounded-xl text-[11px] font-semibold flex items-center gap-1.5 border border-[#D4AF37] bg-[#241C16] text-[#F5EFE4]"
                    >
                      <span
                        className="w-3.5 h-3.5 rounded-full border border-white/40"
                        style={{ backgroundColor: opt.hex }}
                      />
                      <span>{opt.label}</span>
                    </button>
                  ))
                : MCLAREN_PAINT_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => universalCarAudioEngine.setPaint('mclaren', opt.id)}
                      className={`min-h-[36px] px-3 py-1 rounded-xl text-[11px] font-semibold flex items-center gap-1.5 border transition ${
                        activeCarState.paintId === opt.id
                          ? 'border-[#D4AF37] bg-[#241C16] text-[#F5EFE4]'
                          : 'border-white/15 bg-[#171310] text-[#CFC5B6] hover:border-[#D4AF37]/50'
                      }`}
                    >
                      <span
                        className="w-3.5 h-3.5 rounded-full border border-white/40"
                        style={{ backgroundColor: opt.hex }}
                      />
                      <span>{opt.label}</span>
                    </button>
                  ))}
          </div>

          {/* Roof / Doors / Bonnet / Boot / Interior / Photos / Lights / Underglow / Music Reactive / Talk */}
          <div className="flex flex-wrap gap-2">
            {(carId === 'miata' || carId === 'mclaren') && (
              <button
                type="button"
                disabled={carId === 'mclaren' && roofAnimating}
                onClick={() => {
                  if (carId === 'mclaren' && (roofAnimating || mclarenRef.current?.isRoofAnimating())) return;
                  universalCarAudioEngine.toggleRoof(carId);
                }}
                className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 border transition disabled:opacity-60 disabled:cursor-not-allowed ${
                  activeCarState.roofOpen
                    ? carId === 'miata'
                      ? 'bg-[#9E0B1A] text-[#FFF5F5] border-[#FF5A6E]'
                      : 'bg-[#007D8A] text-[#F5FFFF] border-[#00E5FF]'
                    : 'bg-[#1D1813] text-[#F3DFA0] border-[#D4AF37]/40 hover:border-[#D4AF37]'
                }`}
              >
                <ChevronUp
                  className={`w-4 h-4 transition-transform ${
                    activeCarState.roofOpen ? 'rotate-180' : ''
                  }`}
                />
                <span>
                  {carId === 'miata'
                    ? activeCarState.roofOpen
                      ? 'Close Soft-Top'
                      : 'Fold Soft-Top Down'
                    : activeCarState.roofOpen
                      ? 'Close Spider Roof'
                      : 'Open Spider Roof'}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={() => universalCarAudioEngine.toggleDoors(carId)}
              className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 border transition ${
                bothDoorsOpen
                  ? 'bg-[#D4AF37] text-[#0A0A0A] border-[#D4AF37]'
                  : 'bg-[#1D1813] text-[#F3DFA0] border-[#D4AF37]/35 hover:border-[#D4AF37]'
              }`}
            >
              <DoorOpen className="w-4 h-4" />
              <span>{bothDoorsOpen ? 'Close Doors' : 'Doors'}</span>
            </button>

            {carId === 'toothless' && (
              <>
                <button
                  type="button"
                  onClick={() => universalCarAudioEngine.toggleBonnet('toothless')}
                  className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 border transition ${
                    activeCarState.bonnetOpen
                      ? 'bg-[#D4AF37] text-[#0A0A0A] border-[#D4AF37]'
                      : 'bg-[#1D1813] text-[#F3DFA0] border-[#D4AF37]/35 hover:border-[#D4AF37]'
                  }`}
                >
                  <CarFront className="w-4 h-4" />
                  <span>{activeCarState.bonnetOpen ? 'Close Bonnet' : 'Bonnet'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => universalCarAudioEngine.toggleBoot('toothless')}
                  className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 border transition ${
                    activeCarState.bootOpen
                      ? 'bg-[#D4AF37] text-[#0A0A0A] border-[#D4AF37]'
                      : 'bg-[#1D1813] text-[#F3DFA0] border-[#D4AF37]/35 hover:border-[#D4AF37]'
                  }`}
                >
                  <PackageOpen className="w-4 h-4" />
                  <span>{activeCarState.bootOpen ? 'Close Boot' : 'Boot'}</span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={handleToggleInteriorView}
              className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 border transition ${
                interiorView
                  ? 'bg-[#D4AF37] text-[#0A0A0A] border-[#D4AF37]'
                  : 'bg-[#1D1813] text-[#F3DFA0] border-[#D4AF37]/35 hover:border-[#D4AF37]'
              }`}
            >
              <Armchair className="w-4 h-4" />
              <span>{interiorView ? 'Exterior' : 'Interior'}</span>
            </button>

            {/* Photos Button on EVERY car right beside Doors / Bonnet / Boot / Interior */}
            <button
              type="button"
              onClick={() => {
                if (cinemaOpen) handleCloseCinema();
                setExpandedPhoto(null);
                setShowPhotos((v) => !v);
              }}
              className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 border transition ${
                showPhotos
                  ? 'bg-[#3A020D] text-[#F5EFE4] border-[#D4AF37]'
                  : 'bg-[#1D1813] text-[#EAE2D3] border-[#D4AF37]/40 hover:border-[#D4AF37]'
              }`}
            >
              <ImageIcon className="w-4 h-4" />
              <span>{showPhotos ? 'Back to 3D' : 'Photos'}</span>
            </button>

            <button
              type="button"
              onClick={() => universalCarAudioEngine.toggleHeadlights(carId)}
              title="Steady headlights, taillights, and cabin light only"
              className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 border transition ${
                activeCarState.headlightsOn
                  ? 'bg-[#F5E092] text-[#0A0A0A] border-[#F5E092]'
                  : 'bg-[#1D1813] text-[#F3DFA0] border-[#D4AF37]/35 hover:border-[#D4AF37]'
              }`}
            >
              <Lightbulb className="w-4 h-4" />
              <span>{activeCarState.headlightsOn ? 'Headlights ON' : 'Headlights OFF'}</span>
            </button>

            <button
              type="button"
              onClick={() => universalCarAudioEngine.toggleUnderglow(carId)}
              title="Underglow strips under the car only"
              className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 border transition ${
                activeCarState.underglowOn
                  ? 'bg-[#009BB5] text-[#041418] border-[#00E5FF]'
                  : 'bg-[#1D1813] text-[#CFC5B6] border-white/15 hover:border-[#00E5FF]/60'
              }`}
            >
              <Sparkles className="w-4 h-4" />
              <span>{activeCarState.underglowOn ? 'Show Lights ON' : 'Show Lights OFF'}</span>
            </button>

            <button
              type="button"
              onClick={() => universalCarAudioEngine.setMusicReactive(!snap.musicReactive)}
              title="Syncs underglow ONLY to music beat — headlights stay steady"
              className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 border transition ${
                snap.musicReactive
                  ? 'bg-[#5D1E96] text-[#F5EFE4] border-[#C084FC]'
                  : 'bg-[#1D1813] text-[#CFC5B6] border-white/15 hover:border-[#C084FC]/60'
              }`}
            >
              <span>Music Lights: {snap.musicReactive ? 'ON' : 'OFF'}</span>
            </button>

            <button
              type="button"
              onClick={handleTalkToCar}
              className="min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 border bg-[#1B2228] text-[#9EF3FF] border-[#00E5FF]/45 hover:border-[#00E5FF] transition"
            >
              <MessageSquare className="w-4 h-4" />
              <span>Talk</span>
            </button>

            {isAdmin && (
              <button
                type="button"
                onClick={() => {
                  if (cinemaOpen) {
                    handleCloseCinema();
                  } else {
                    setShowPhotos(false);
                    setCinemaOpen(true);
                  }
                }}
                className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 border transition ${
                  cinemaOpen
                    ? 'bg-[#D4AF37] text-[#0A0A0A] border-[#D4AF37]'
                    : 'bg-[#1D1813] text-[#F5EFE4] border-[#D4AF37]/45 hover:border-[#D4AF37]'
                }`}
              >
                <Tv className="w-4 h-4" />
                <span>Car Cinema</span>
              </button>
            )}
          </div>

          {/* Admin-only Shared Universal Car Sound System (completely hidden when locked) */}
          {isAdmin && (
            <div className="pt-2.5 border-t border-white/10 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <p className="text-[11px] uppercase tracking-[0.14em] text-[#D4AF37] flex items-center gap-1.5 whitespace-nowrap">
                    <Music className="w-3.5 h-3.5" />
                    <span>Universal Car Sound System · Active: {activeShortName}</span>
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => universalCarAudioEngine.prevTrack()}
                    className="min-h-[34px] min-w-[34px] rounded-lg bg-[#1D1813] border border-white/15 text-[#EAE2D3] flex items-center justify-center hover:border-[#D4AF37]"
                    aria-label="Previous song"
                  >
                    <SkipBack className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => universalCarAudioEngine.togglePlayPause(carId)}
                    className="min-h-[34px] px-3 rounded-lg bg-[#D4AF37] text-[#0A0A0A] text-xs font-semibold flex items-center gap-1"
                    aria-label={snap.isPlaying ? 'Pause car music' : 'Play car music'}
                  >
                    {snap.isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                    <span>{snap.isPlaying ? 'Pause' : 'Play'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => universalCarAudioEngine.nextTrack()}
                    className="min-h-[34px] min-w-[34px] rounded-lg bg-[#1D1813] border border-white/15 text-[#EAE2D3] flex items-center justify-center hover:border-[#D4AF37]"
                    aria-label="Next song"
                  >
                    <SkipForward className="w-3.5 h-3.5" />
                  </button>
                  <label className="flex items-center gap-1.5 text-[11px] text-[#CFC5B6] ml-1">
                    <span>Vol</span>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={snap.volume}
                      onChange={(e) => universalCarAudioEngine.setVolume(Number(e.target.value))}
                      className="w-20 accent-[#D4AF37]"
                      aria-label="Universal car sound volume"
                    />
                  </label>
                </div>
              </div>

              {snap.audioError && snap.tracks.length > 0 && (
                <p className="text-[11px] text-[#F5C2C7]">{snap.audioError}</p>
              )}

              {snap.tracks.length === 0 ? (
                <div className="rounded-xl bg-[#171310] border border-white/10 px-3 py-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#CFC5B6]">
                  <span>No songs yet</span>
                  <button
                    type="button"
                    onClick={() => void universalCarAudioEngine.scanUserMp3s(true)}
                    className="px-2.5 py-1 rounded-lg bg-[#241C16] border border-[#D4AF37]/40 text-[#EBD078] font-medium"
                  >
                    Rescan
                  </button>
                </div>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {snap.tracks.map((track) => {
                    const isCurrent = snap.currentTrackId === track.id;
                    const active = isCurrent && snap.isPlaying;
                    return (
                      <button
                        key={track.id}
                        type="button"
                        onClick={() =>
                          isCurrent
                            ? universalCarAudioEngine.togglePlayPause(carId)
                            : universalCarAudioEngine.playTrack(track.id, carId)
                        }
                        className={`min-h-[36px] px-3 py-1.5 rounded-lg text-[11px] font-medium flex items-center gap-1.5 border transition ${
                          active
                            ? 'bg-[#D4AF37] border-[#D4AF37] text-[#0A0A0A]'
                            : isCurrent
                              ? 'bg-[#3A020D] border-[#D4AF37] text-[#F3DFA0]'
                              : 'bg-[#191512] border-white/10 text-[#CFC5B6] hover:border-[#D4AF37]/50'
                        }`}
                      >
                        {active ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                        <span>{track.title}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
