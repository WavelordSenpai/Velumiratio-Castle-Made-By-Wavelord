import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  OperationType,
  auth,
  checkServerAdminClaim,
  constantTimeHexEqual,
  db,
  generateRandomSalt,
  handleFirestoreError,
  hashPinSha256,
  testFirestoreConnection,
} from '../firebase/client';
import {
  DEFAULT_MACHINE_CONFIG,
  GRAND_POOL_CONTRIBUTION,
  MAJOR_POOL_CONTRIBUTION,
  PRESET_CONFIGS,
  type GameMode,
  type MachineConfig,
  type PresetId,
} from './bellsMath';

export interface PlayerWallet {
  userId: string;
  displayName: string;
  demoCredits: number;
  lastDailyClaimDay: string;
  buyerCredits: number;
  totalWon: number;
  bestWin: number;
  ageConfirmed18: boolean;
}

export interface LeaderboardEntry {
  id: string;
  userId: string;
  displayName: string;
  mode: GameMode;
  score: number;
  bestWin: number;
  grandWins: number;
}

export interface AdminLogEntry {
  id: string;
  adminUid: string;
  action: string;
  presetFrom: string;
  presetTo: string;
  note: string;
  createdAtText: string;
}

const LOCAL_WALLET_KEY = 'velumiratio_bells_wallet_v1';
const LOCAL_CONFIG_KEY = 'velumiratio_bells_config_v1';
const LOCAL_LEADERBOARD_KEY = 'velumiratio_bells_lb_v1';
const LOCAL_DAILY_DEMO_CREDITS = 100;

export function todayIsoDay(): string {
  return new Date().toISOString().slice(0, 10);
}

export function loadLocalWallet(): PlayerWallet {
  const today = todayIsoDay();
  try {
    const raw = localStorage.getItem(LOCAL_WALLET_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as PlayerWallet;
      if (parsed.lastDailyClaimDay !== today) {
        parsed.demoCredits = Math.max(parsed.demoCredits || 0, LOCAL_DAILY_DEMO_CREDITS);
        parsed.lastDailyClaimDay = today;
        saveLocalWallet(parsed);
      }
      return parsed;
    }
  } catch {
    // fallback below
  }
  const fresh: PlayerWallet = {
    userId: 'guest',
    displayName: 'Guest Scribe',
    demoCredits: LOCAL_DAILY_DEMO_CREDITS,
    lastDailyClaimDay: today,
    buyerCredits: 0,
    totalWon: 0,
    bestWin: 0,
    ageConfirmed18: false,
  };
  saveLocalWallet(fresh);
  return fresh;
}

export function saveLocalWallet(wallet: PlayerWallet): void {
  try {
    localStorage.setItem(LOCAL_WALLET_KEY, JSON.stringify(wallet));
  } catch {
    // ignore storage limits
  }
}

export function loadLocalConfig(): MachineConfig {
  try {
    const raw = localStorage.getItem(LOCAL_CONFIG_KEY);
    if (raw) return { ...DEFAULT_MACHINE_CONFIG, ...JSON.parse(raw) };
  } catch {
    // ignore
  }
  return { ...DEFAULT_MACHINE_CONFIG };
}

export function saveLocalConfig(cfg: MachineConfig): void {
  try {
    localStorage.setItem(LOCAL_CONFIG_KEY, JSON.stringify(cfg));
  } catch {
    // ignore
  }
}

export function loadLocalLeaderboard(): LeaderboardEntry[] {
  try {
    const raw = localStorage.getItem(LOCAL_LEADERBOARD_KEY);
    if (raw) return JSON.parse(raw) as LeaderboardEntry[];
  } catch {
    // ignore
  }
  return [
    { id: 'seed-1', userId: 'seed-1', displayName: 'WaveLord', mode: 'demo', score: 1480, bestWin: 420, grandWins: 0 },
    { id: 'seed-2', userId: 'seed-2', displayName: 'InkArchivist', mode: 'demo', score: 940, bestWin: 265, grandWins: 0 },
    { id: 'seed-3', userId: 'seed-3', displayName: 'GoldNibTT', mode: 'demo', score: 620, bestWin: 190, grandWins: 0 },
  ];
}

export function saveLocalLeaderboardEntry(entry: LeaderboardEntry): LeaderboardEntry[] {
  const list = loadLocalLeaderboard().filter((e) => e.displayName !== entry.displayName || e.userId !== entry.userId);
  list.push(entry);
  list.sort((a, b) => b.score - a.score);
  const top10 = list.slice(0, 10);
  try {
    localStorage.setItem(LOCAL_LEADERBOARD_KEY, JSON.stringify(top10));
  } catch {
    // ignore
  }
  return top10;
}

/* --------------------------------------------------------------------------
   FIRESTORE LIVE CONFIG, WALLET, LOGGING, LEADERBOARD, QR & ADMIN (UID ONLY)
   -------------------------------------------------------------------------- */

export function subscribeMachineConfig(
  onUpdate: (cfg: MachineConfig) => void
): () => void {
  testFirestoreConnection().catch(() => {});
  const ref = doc(db, 'bells_config', 'main');
  return onSnapshot(
    ref,
    (snap) => {
      if (snap.exists()) {
        const d = snap.data() as Partial<MachineConfig>;
        const merged: MachineConfig = { ...DEFAULT_MACHINE_CONFIG, ...d };
        saveLocalConfig(merged);
        onUpdate(merged);
      } else {
        onUpdate(loadLocalConfig());
      }
    },
    (error) => {
      console.warn('Config listener fallback to local:', error.message);
      onUpdate(loadLocalConfig());
    }
  );
}

export async function fetchLeaderboard(): Promise<LeaderboardEntry[]> {
  try {
    const q = query(
      collection(db, 'bells_leaderboard'),
      orderBy('score', 'desc'),
      limit(10)
    );
    const snap = await getDocs(q);
    if (snap.empty) return loadLocalLeaderboard();
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        userId: String(data.userId || ''),
        displayName: String(data.displayName || 'Scribe').slice(0, 28),
        mode: data.mode === 'buyer' ? 'buyer' : 'demo',
        score: Number(data.score || 0),
        bestWin: Number(data.bestWin || 0),
        grandWins: Number(data.grandWins || 0),
      };
    });
  } catch (err) {
    console.warn('Leaderboard read fallback:', err);
    return loadLocalLeaderboard();
  }
}

export async function syncOrCreatePlayerWallet(
  userId: string,
  displayName: string
): Promise<PlayerWallet> {
  const path = `bells_players/${userId}`;
  const today = todayIsoDay();
  const safeName = (displayName || 'Scribe').trim().slice(0, 28);
  try {
    const ref = doc(db, 'bells_players', userId);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const d = snap.data();
      const needsDaily = d.lastDailyClaimDay !== today;
      const demoCredits = needsDaily
        ? Math.max(Number(d.demoCredits || 0), LOCAL_DAILY_DEMO_CREDITS)
        : Number(d.demoCredits || 0);
      const wallet: PlayerWallet = {
        userId,
        displayName: String(d.displayName || safeName).slice(0, 28),
        demoCredits,
        lastDailyClaimDay: today,
        buyerCredits: Number(d.buyerCredits || 0),
        totalWon: Number(d.totalWon || 0),
        bestWin: Number(d.bestWin || 0),
        ageConfirmed18: Boolean(d.ageConfirmed18),
      };
      if (needsDaily) {
        await updateDoc(ref, {
          demoCredits,
          lastDailyClaimDay: today,
          updatedAt: serverTimestamp(),
        });
      }
      saveLocalWallet(wallet);
      return wallet;
    }

    const fresh: PlayerWallet = {
      userId,
      displayName: safeName,
      demoCredits: LOCAL_DAILY_DEMO_CREDITS,
      lastDailyClaimDay: today,
      buyerCredits: 0,
      totalWon: 0,
      bestWin: 0,
      ageConfirmed18: true,
    };
    await setDoc(ref, {
      ...fresh,
      updatedAt: serverTimestamp(),
    });
    saveLocalWallet(fresh);
    return fresh;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function savePlayerWalletState(wallet: PlayerWallet): Promise<void> {
  saveLocalWallet(wallet);
  const uid = auth.currentUser?.uid;
  if (!uid || uid !== wallet.userId) return;
  try {
    await updateDoc(doc(db, 'bells_players', uid), {
      displayName: wallet.displayName.slice(0, 28),
      demoCredits: Math.max(0, Math.round(wallet.demoCredits * 100) / 100),
      lastDailyClaimDay: wallet.lastDailyClaimDay,
      buyerCredits: Math.max(0, Math.round(wallet.buyerCredits * 100) / 100),
      totalWon: Math.max(0, Math.round(wallet.totalWon)),
      bestWin: Math.max(0, Math.round(wallet.bestWin)),
      ageConfirmed18: wallet.ageConfirmed18,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `bells_players/${uid}`);
  }
}

export async function logSpinRecord(params: {
  displayName: string;
  mode: GameMode;
  bet: number;
  boostOn: boolean;
  cost: number;
  payout: number;
  triggeredBonus: boolean;
  bellResult: string;
  poolBefore: number;
  poolAfter: number;
  preset: PresetId;
}): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  try {
    await addDoc(collection(db, 'bells_spin_logs'), {
      userId: uid,
      displayName: params.displayName.slice(0, 28),
      mode: params.mode,
      bet: params.bet,
      boostOn: params.boostOn,
      cost: params.cost,
      payout: params.payout,
      triggeredBonus: params.triggeredBonus,
      bellResult: params.bellResult.slice(0, 32),
      poolBefore: Math.round(params.poolBefore),
      poolAfter: Math.round(params.poolAfter),
      preset: params.preset,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    console.warn('Spin log failed:', error);
  }
}

export async function submitLeaderboardScore(entry: {
  displayName: string;
  mode: GameMode;
  score: number;
  bestWin: number;
  grandWins: number;
}): Promise<LeaderboardEntry[]> {
  const uid = auth.currentUser?.uid || 'guest';
  const localItem: LeaderboardEntry = {
    id: uid,
    userId: uid,
    displayName: entry.displayName.trim().slice(0, 28) || 'Scribe',
    mode: entry.mode,
    score: Math.round(entry.score),
    bestWin: Math.round(entry.bestWin),
    grandWins: Math.round(entry.grandWins),
  };
  const updatedLocal = saveLocalLeaderboardEntry(localItem);

  if (!auth.currentUser?.uid) return updatedLocal;

  try {
    await setDoc(doc(db, 'bells_leaderboard', auth.currentUser.uid), {
      userId: auth.currentUser.uid,
      displayName: localItem.displayName,
      mode: localItem.mode,
      score: localItem.score,
      bestWin: localItem.bestWin,
      grandWins: localItem.grandWins,
      updatedAt: serverTimestamp(),
    });
    return await fetchLeaderboard();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `bells_leaderboard/${auth.currentUser.uid}`);
  }
}

export async function applyBuyerPoolContribution(
  spentCost: number,
  currentConfig: MachineConfig
): Promise<MachineConfig> {
  const grandAdd = Math.round(spentCost * GRAND_POOL_CONTRIBUTION * 100) / 100;
  const majorAdd = Math.round(spentCost * MAJOR_POOL_CONTRIBUTION * 100) / 100;
  const next: MachineConfig = {
    ...currentConfig,
    grandPool: Math.round((currentConfig.grandPool + grandAdd) * 100) / 100,
    majorPool: Math.round((currentConfig.majorPool + majorAdd) * 100) / 100,
  };
  saveLocalConfig(next);

  const uid = auth.currentUser?.uid;
  if (!uid) return next;
  try {
    await updateDoc(doc(db, 'bells_config', 'main'), {
      grandPool: increment(grandAdd),
      majorPool: increment(majorAdd),
      updatedAt: serverTimestamp(),
      updatedBy: uid,
    });
  } catch (error) {
    console.warn('Pool contribution cloud sync skipped:', error);
  }
  return next;
}

export async function redeemQrCode(
  rawCode: string
): Promise<{ ok: true; credits: number; penModel: string } | { ok: false; message: string }> {
  const code = rawCode.trim().toUpperCase().replace(/[^A-Z0-9\-]/g, '');
  if (code.length < 6 || code.length > 24) {
    return { ok: false, message: 'Enter a valid pen QR code (6–24 characters).' };
  }
  const uid = auth.currentUser?.uid;
  if (!uid) {
    return { ok: false, message: 'Test Build: sign in is deferred until launch. Use a VELU-TEST-* code.' };
  }
  const path = `bells_qr_codes/${code}`;
  try {
    const result = await runTransaction(db, async (tx) => {
      const qrRef = doc(db, 'bells_qr_codes', code);
      const qrSnap = await tx.get(qrRef);
      if (!qrSnap.exists()) {
        return { ok: false as const, message: 'Code not found. Check your Velumiratio pen card.' };
      }
      const data = qrSnap.data();
      if (data.redeemed) {
        return { ok: false as const, message: 'This QR code has already been redeemed once.' };
      }
      const credits = Math.max(0, Number(data.credits || 500));
      const penModel = String(data.penModel || 'Velumiratio Artisan Pen').slice(0, 60);

      const playerRef = doc(db, 'bells_players', uid);
      const playerSnap = await tx.get(playerRef);
      tx.update(qrRef, {
        redeemed: true,
        redeemedBy: uid,
        redeemedAt: serverTimestamp(),
      });
      if (playerSnap.exists()) {
        tx.update(playerRef, {
          buyerCredits: increment(credits),
          updatedAt: serverTimestamp(),
        });
      } else {
        tx.set(playerRef, {
          userId: uid,
          displayName: `Buyer-${uid.slice(0, 5)}`,
          demoCredits: LOCAL_DAILY_DEMO_CREDITS,
          lastDailyClaimDay: todayIsoDay(),
          buyerCredits: credits,
          totalWon: 0,
          bestWin: 0,
          ageConfirmed18: true,
          updatedAt: serverTimestamp(),
        });
      }
      return { ok: true as const, credits, penModel };
    });
    return result;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

/* --------------------------------------------------------------------------
   ADMIN 2ND-FACTOR PIN (HASHED SHA-256 + RANDOM SALT — NEVER PLAINTEXT)
   -------------------------------------------------------------------------- */

export async function verifyStoredAdminPinHash(
  pin: string
): Promise<{ ok: boolean; configured: boolean }> {
  const user = auth.currentUser;
  if (!user) return { ok: false, configured: false };
  const isServerAdmin = await checkServerAdminClaim(user);
  if (!isServerAdmin) return { ok: false, configured: false };

  try {
    const snap = await getDoc(doc(db, 'bells_admin_secrets', 'pin'));
    if (!snap.exists()) {
      return { ok: true, configured: false };
    }
    const data = snap.data();
    const storedHash = String(data.pinHash || '');
    const salt = String(data.salt || '');
    if (!storedHash || !salt) return { ok: true, configured: false };

    const candidateHash = await hashPinSha256(pin.trim(), salt);
    return { ok: constantTimeHexEqual(candidateHash, storedHash), configured: true };
  } catch {
    return { ok: false, configured: true };
  }
}

export async function setStoredAdminPinHash(pin: string): Promise<void> {
  const user = auth.currentUser;
  if (!user) throw new Error('Verified Admin sign-in required.');
  const isServerAdmin = await checkServerAdminClaim(user);
  if (!isServerAdmin) throw new Error('Server-side admin:true custom claim required.');

  const cleaned = pin.trim();
  if (cleaned.length < 4 || cleaned.length > 16) {
    throw new Error('2nd-factor PIN must be 4–16 characters.');
  }

  const salt = generateRandomSalt(16);
  const pinHash = await hashPinSha256(cleaned, salt);
  try {
    await setDoc(doc(db, 'bells_admin_secrets', 'pin'), {
      pinHash,
      salt,
      updatedAt: serverTimestamp(),
      updatedBy: user.uid,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'bells_admin_secrets/pin');
  }
}

/* --------------------------------------------------------------------------
   ADMIN OPERATIONS — UID ONLY, SERVER-ENFORCED BY request.auth.token.admin
   -------------------------------------------------------------------------- */

export async function adminCreateQrCode(
  codeRaw: string,
  credits: number,
  penModel: string
): Promise<string> {
  const user = auth.currentUser;
  if (!user) throw new Error('Verified Admin sign-in required.');
  const isServerAdmin = await checkServerAdminClaim(user);
  if (!isServerAdmin) throw new Error('Server-side admin:true custom claim required.');

  const code = codeRaw.trim().toUpperCase().replace(/[^A-Z0-9\-]/g, '');
  if (code.length < 6 || code.length > 24) {
    throw new Error('Code must be 6–24 characters (A-Z, 0-9, -).');
  }
  try {
    await setDoc(doc(db, 'bells_qr_codes', code), {
      code,
      credits: Math.max(10, Math.min(10000, Math.round(credits))),
      penModel: penModel.trim().slice(0, 60) || 'Ombre Claire',
      redeemed: false,
      createdAt: serverTimestamp(),
    });
    return code;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `bells_qr_codes/${code}`);
  }
}

export async function adminApplyPreset(
  preset: PresetId,
  currentConfig: MachineConfig,
  customOverride?: Partial<MachineConfig>,
  note?: string,
  persistToCloud = true
): Promise<MachineConfig> {
  const patch = preset === 'custom' ? (customOverride || {}) : PRESET_CONFIGS[preset];
  const next: MachineConfig = {
    ...currentConfig,
    ...patch,
    preset,
    modeLabel:
      preset === 'custom'
        ? 'Custom Mode'
        : PRESET_CONFIGS[preset].modeLabel || 'Normal Mode',
  };
  saveLocalConfig(next);

  if (!persistToCloud) return next;

  const user = auth.currentUser;
  if (!user) throw new Error('Verified Admin sign-in required to update live config.');
  const isServerAdmin = await checkServerAdminClaim(user);
  if (!isServerAdmin) throw new Error('Server-side admin:true custom claim required.');

  try {
    await setDoc(
      doc(db, 'bells_config', 'main'),
      {
        ...next,
        updatedAt: serverTimestamp(),
        updatedBy: user.uid,
      },
      { merge: true }
    );
    await addDoc(collection(db, 'bells_admin_logs'), {
      adminUid: user.uid,
      action: preset === 'custom' ? 'CUSTOM_TUNING' : 'PRESET_SWITCH',
      presetFrom: currentConfig.preset,
      presetTo: preset,
      note: (note || `Switched to ${next.modeLabel}`).slice(0, 180),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'bells_config/main');
  }
  return next;
}

export async function adminFetchLogs(): Promise<AdminLogEntry[]> {
  try {
    const q = query(
      collection(db, 'bells_admin_logs'),
      orderBy('createdAt', 'desc'),
      limit(15)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      const ts = data.createdAt?.toDate ? data.createdAt.toDate() : null;
      return {
        id: d.id,
        adminUid: String(data.adminUid || ''),
        action: String(data.action || ''),
        presetFrom: String(data.presetFrom || ''),
        presetTo: String(data.presetTo || ''),
        note: String(data.note || ''),
        createdAtText: ts ? ts.toLocaleString() : 'Just now',
      };
    });
  } catch {
    return [];
  }
}
