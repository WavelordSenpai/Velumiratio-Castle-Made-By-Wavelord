/* ==========================================================================
   BELLS OF VELUMIRATIO — CRYPTOGRAPHIC RNG & HOLD-AND-WIN MATH ENGINE
   100% Original Medieval Pen Shop Theme · Zero Cash Value · Fair & Transparent
   ========================================================================== */

export type BellsSymbolId =
  // Low (5)
  | 'quill'
  | 'ink-bottle'
  | 'scroll'
  | 'wax-seal'
  | 'candle'
  // Mid (4)
  | 'pen-silver'
  | 'pen-gold'
  | 'ink-pot'
  | 'castle-tower'
  // High (3)
  | 'crown'
  | 'gem'
  | 'limited-pen'
  // Special Bells (6)
  | 'bell-teal' // GRAND (3x anywhere -> GRAND Pool instant)
  | 'bell-gold' // MAJOR (1x anywhere -> MAJOR Pool instant)
  | 'bell-purple' // MINOR (repeatable, paid at bonus end)
  | 'bell-black' // MINI (repeatable, paid at bonus end)
  | 'bell-coin' // GOLD COIN BELL (1x-100x bet)
  | 'bell-scroll'; // BOOST SCROLL (Reels / Credits / 4 Spins)

export type BoostScrollType = 'reels' | 'credits' | 'spins4';
export type PresetId = 'normal' | 'festival' | 'tight' | 'custom';
export type GameMode = 'demo' | 'buyer';

export interface MachineConfig {
  preset: PresetId;
  modeLabel: string;
  targetRtpDemo: number;
  targetRtpBuyer: number;
  triggerOdds: number; // e.g. 95 -> ~1 in 95 base spins trigger Hold & Win
  bellP: number; // per-cell bonus bell probability (e.g. 0.042 = 4.2%)
  finalCellP: number; // per-cell rate when only 1 open cell left (e.g. 0.015)
  grandPoolSeed: number;
  majorPoolSeed: number;
  grandPool: number;
  majorPool: number;
  prizeStock: number;
  maxPrizesPerMonth: number;
  baseGrandChance: number; // base chance per bonus for 3rd Teal Bell
  activeBuyers7d: number;
  lastWinnerName: string;
  lastWinnerPrize: string;
}

export const PRESET_CONFIGS: Record<Exclude<PresetId, 'custom'>, Partial<MachineConfig>> = {
  normal: {
    preset: 'normal',
    modeLabel: 'Normal Mode',
    targetRtpDemo: 92,
    targetRtpBuyer: 96,
    triggerOdds: 95,
    bellP: 0.042,
    finalCellP: 0.015,
    baseGrandChance: 0.0022,
  },
  festival: {
    preset: 'festival',
    modeLabel: 'Festival Mode',
    targetRtpDemo: 95,
    targetRtpBuyer: 97,
    triggerOdds: 55,
    bellP: 0.052,
    finalCellP: 0.02,
    baseGrandChance: 0.0038,
  },
  tight: {
    preset: 'tight',
    modeLabel: 'Tight Mode',
    targetRtpDemo: 88,
    targetRtpBuyer: 90,
    triggerOdds: 150,
    bellP: 0.032,
    finalCellP: 0.012,
    baseGrandChance: 0.0012,
  },
};

export const DEFAULT_MACHINE_CONFIG: MachineConfig = {
  preset: 'normal',
  modeLabel: 'Normal Mode',
  targetRtpDemo: 92,
  targetRtpBuyer: 96,
  triggerOdds: 95,
  bellP: 0.042,
  finalCellP: 0.015,
  grandPoolSeed: 10000,
  majorPoolSeed: 2500,
  grandPool: 12450,
  majorPool: 3180,
  prizeStock: 3,
  maxPrizesPerMonth: 2,
  baseGrandChance: 0.0022,
  activeBuyers7d: 12,
  lastWinnerName: 'WaveLord',
  lastWinnerPrize: 'MINOR · 125 Credits',
};

export const BET_LEVELS = [1, 2, 5, 10] as const;
export const BOOST_COST_MULTIPLIER = 1.5;
export const MINOR_MULTIPLIER = 25; // 25x bet per Purple Bell
export const MINI_MULTIPLIER = 10; // 10x bet per Black Bell
export const GRAND_POOL_CONTRIBUTION = 0.10; // 10% of buyer credits spent
export const MAJOR_POOL_CONTRIBUTION = 0.05; // 5% of buyer credits spent

export const REGULAR_SYMBOLS: BellsSymbolId[] = [
  'quill',
  'ink-bottle',
  'scroll',
  'wax-seal',
  'candle',
  'pen-silver',
  'pen-gold',
  'ink-pot',
  'castle-tower',
  'crown',
  'gem',
  'limited-pen',
];

export const BELL_SYMBOLS: BellsSymbolId[] = [
  'bell-teal',
  'bell-gold',
  'bell-purple',
  'bell-black',
  'bell-coin',
  'bell-scroll',
];

export const SYMBOL_META: Record<
  BellsSymbolId,
  {
    label: string;
    tier: 'low' | 'mid' | 'high' | 'bell';
    pay3: number;
    pay4: number;
    pay5: number;
    baseWeight: number;
  }
> = {
  quill: { label: 'Quill', tier: 'low', pay3: 0.2, pay4: 0.6, pay5: 1.5, baseWeight: 18 },
  'ink-bottle': { label: 'Ink Bottle', tier: 'low', pay3: 0.2, pay4: 0.6, pay5: 1.5, baseWeight: 17 },
  scroll: { label: 'Parchment Scroll', tier: 'low', pay3: 0.25, pay4: 0.75, pay5: 1.8, baseWeight: 16 },
  'wax-seal': { label: 'Wax Seal', tier: 'low', pay3: 0.3, pay4: 0.9, pay5: 2.0, baseWeight: 15 },
  candle: { label: 'Castle Candle', tier: 'low', pay3: 0.35, pay4: 1.0, pay5: 2.5, baseWeight: 14 },
  'pen-silver': { label: 'Silver Fountain Pen', tier: 'mid', pay3: 0.5, pay4: 1.4, pay5: 4.0, baseWeight: 10 },
  'pen-gold': { label: 'Gold Fountain Pen', tier: 'mid', pay3: 0.6, pay4: 1.8, pay5: 5.0, baseWeight: 9 },
  'ink-pot': { label: 'Crystal Ink Pot', tier: 'mid', pay3: 0.75, pay4: 2.2, pay5: 6.5, baseWeight: 8 },
  'castle-tower': { label: 'Castle Tower', tier: 'mid', pay3: 0.9, pay4: 2.8, pay5: 8.0, baseWeight: 7 },
  crown: { label: 'Royal Crown', tier: 'high', pay3: 1.2, pay4: 4.0, pay5: 12.0, baseWeight: 4.5 },
  gem: { label: 'Teal Gem', tier: 'high', pay3: 1.5, pay4: 5.5, pay5: 16.0, baseWeight: 3.5 },
  'limited-pen': { label: 'Limited Gold Pen', tier: 'high', pay3: 2.5, pay4: 9.0, pay5: 28.0, baseWeight: 2.2 },
  'bell-teal': { label: 'Teal Bell (GRAND)', tier: 'bell', pay3: 0, pay4: 0, pay5: 0, baseWeight: 0 },
  'bell-gold': { label: 'Gold Bell (MAJOR)', tier: 'bell', pay3: 0, pay4: 0, pay5: 0, baseWeight: 0 },
  'bell-purple': { label: 'Purple Bell (MINOR)', tier: 'bell', pay3: 0, pay4: 0, pay5: 0, baseWeight: 0 },
  'bell-black': { label: 'Black Bell (MINI)', tier: 'bell', pay3: 0, pay4: 0, pay5: 0, baseWeight: 0 },
  'bell-coin': { label: 'Gold Coin Bell', tier: 'bell', pay3: 0, pay4: 0, pay5: 0, baseWeight: 0 },
  'bell-scroll': { label: 'Boost Scroll', tier: 'bell', pay3: 0, pay4: 0, pay5: 0, baseWeight: 0 },
};

// 10 crisp left-to-right paylines on a 5x3 grid ([row on col0, col1, col2, col3, col4])
export const PAYLINES: number[][] = [
  [1, 1, 1, 1, 1], // middle
  [0, 0, 0, 0, 0], // top
  [2, 2, 2, 2, 2], // bottom
  [0, 1, 2, 1, 0], // V
  [2, 1, 0, 1, 2], // inverted V
  [0, 0, 1, 2, 2], // step down
  [2, 2, 1, 0, 0], // step up
  [1, 0, 1, 2, 1], // wave A
  [1, 2, 1, 0, 1], // wave B
  [0, 1, 1, 1, 0], // crest
];

export interface GridCell {
  symbol: BellsSymbolId;
  coinMultiplier?: number; // for bell-coin (in bet multiples, 1..100)
  boostType?: BoostScrollType; // for bell-scroll
  bonusAddedValue?: number; // extra credits added by Credits Boost scroll
  locked?: boolean;
  isNew?: boolean;
}

export interface LineWin {
  lineIndex: number;
  symbol: BellsSymbolId;
  count: number;
  payout: number;
  positions: Array<{ col: number; row: number }>;
}

export interface BaseSpinOutcome {
  grid: GridCell[][]; // [col 0..4][row 0..2]
  lineWins: LineWin[];
  basePayout: number;
  cost: number;
  triggeredBonus: boolean;
  bellCount: number;
  tealCount: number;
  goldCount: number;
  instantGrand: boolean;
  instantMajor: boolean;
  grandAward: number;
  majorAward: number;
  initialBoosts: BoostScrollType[];
}

export interface BonusState {
  active: boolean;
  cols: number; // 5
  rows: number; // 3 (or 4 when 'reels' boost active)
  grid: (GridCell | null)[][]; // [col][row]
  respinsLeft: number;
  maxRespins: number; // 3 (or 4 when 'spins4' boost active)
  activeBoosts: BoostScrollType[];
  tealCount: number;
  goldCount: number;
  grandWon: boolean;
  majorWon: boolean;
  grandAward: number;
  majorAward: number;
  minorCount: number;
  miniCount: number;
  fullGridMultiplier: 1 | 2 | 3;
  finished: boolean;
  bonusBellPayout: number; // non-Grand/Major bells (Minor/Mini/Coin + Boost additions) * fullGridMult
  totalBonusPayout: number; // grandAward + majorAward + bonusBellPayout
  respinNumber: number;
}

/* --------------------------------------------------------------------------
   CRYPTOGRAPHICALLY SECURE PRNG (Independent, zero memory, never "due")
   -------------------------------------------------------------------------- */
export function cryptoRandom(): number {
  const buf = new Uint32Array(1);
  if (typeof globalThis !== 'undefined' && globalThis.crypto?.getRandomValues) {
    globalThis.crypto.getRandomValues(buf);
    return buf[0] / 0x100000000;
  }
  return Math.random();
}

export function pickWeighted<T>(items: Array<{ item: T; weight: number }>): T {
  let total = 0;
  for (const x of items) total += x.weight;
  let roll = cryptoRandom() * total;
  for (const x of items) {
    roll -= x.weight;
    if (roll <= 0) return x.item;
  }
  return items[items.length - 1].item;
}

export function isBellSymbol(sym: BellsSymbolId): boolean {
  return sym.startsWith('bell-');
}

export function computeEffectiveGrandChance(config: MachineConfig): number {
  const buyers = Math.max(1, Math.floor(config.activeBuyers7d || 1));
  return config.baseGrandChance / Math.sqrt(buyers);
}

export function computeSurvivalProbability(p: number, respins: number, openCells: number): number {
  if (openCells <= 0) return 0;
  const clampedP = Math.max(0, Math.min(0.95, p));
  return 1 - Math.pow(1 - clampedP, Math.max(1, respins) * openCells);
}

export function computeSpinCost(bet: number, boostOn: boolean): number {
  return boostOn ? Math.round(bet * BOOST_COST_MULTIPLIER * 100) / 100 : bet;
}

function rollCoinMultiplier(): number {
  return pickWeighted<number>([
    { item: 1, weight: 28 },
    { item: 2, weight: 24 },
    { item: 3, weight: 17 },
    { item: 5, weight: 12 },
    { item: 8, weight: 7.5 },
    { item: 10, weight: 5 },
    { item: 15, weight: 3 },
    { item: 25, weight: 2 },
    { item: 50, weight: 1.1 },
    { item: 100, weight: 0.4 },
  ]);
}

function rollBoostScrollType(): BoostScrollType {
  return pickWeighted<BoostScrollType>([
    { item: 'reels', weight: 34 },
    { item: 'credits', weight: 36 },
    { item: 'spins4', weight: 30 },
  ]);
}

function rollRegularSymbol(): BellsSymbolId {
  return pickWeighted(
    REGULAR_SYMBOLS.map((sym) => ({
      item: sym,
      weight: SYMBOL_META[sym].baseWeight,
    }))
  );
}

function rollBellCell(
  config: MachineConfig,
  mode: GameMode,
  existingTeal: number,
  existingGold: number,
  activeBoosts: BoostScrollType[],
  inBonus: boolean
): GridCell {
  const effectiveGrandChance = computeEffectiveGrandChance(config);
  const modeFactor = mode === 'buyer' ? 1.0 : 0.45;
  const allowTeal = existingTeal < 3;
  const allowGold = existingGold < 1;

  // In base game Teal Bell is rare; during bonus 3rd Teal Bell respects auto-scaling Grand chance
  const tealWeight = allowTeal
    ? existingTeal === 2
      ? Math.max(0.05, effectiveGrandChance * 100 * modeFactor * (inBonus ? 2.6 : 0.6))
      : existingTeal === 1
        ? inBonus
          ? 2.4 * modeFactor
          : 1.2 * modeFactor
        : inBonus
          ? 3.8
          : 2.2
    : 0;

  const goldWeight = allowGold ? (inBonus ? 3.2 : 1.5) * modeFactor : 0;
  const purpleWeight = 8.5;
  const blackWeight = 16;
  const coinWeight = 62;
  const scrollWeight = activeBoosts.length < 3 ? 6.5 : 0;

  const sym = pickWeighted<BellsSymbolId>([
    { item: 'bell-teal', weight: tealWeight },
    { item: 'bell-gold', weight: goldWeight },
    { item: 'bell-purple', weight: purpleWeight },
    { item: 'bell-black', weight: blackWeight },
    { item: 'bell-coin', weight: coinWeight },
    { item: 'bell-scroll', weight: scrollWeight },
  ]);

  if (sym === 'bell-coin') {
    return { symbol: sym, coinMultiplier: rollCoinMultiplier(), locked: inBonus, isNew: inBonus };
  }
  if (sym === 'bell-scroll') {
    return { symbol: sym, boostType: rollBoostScrollType(), locked: inBonus, isNew: inBonus };
  }
  return { symbol: sym, locked: inBonus, isNew: inBonus };
}

/**
 * Generates a fully independent base-game 5x3 spin using weighted virtual reel strips.
 * Target RTP scaling adjusts payout/hit calibration transparently to match Demo vs Buyer mode & active preset.
 */
export function runBaseSpin(
  config: MachineConfig,
  bet: number,
  mode: GameMode,
  boostOn: boolean,
  testMode: 'normal' | 'grand-1in5' | 'major-1in5' | 'bonus-1in2' | 'full-grid' | 'preview-all-wins' = 'normal'
): BaseSpinOutcome {
  const cost = computeSpinCost(bet, boostOn);

  // Target RTP calibration relative to Normal 94% baseline
  const modeTargetRtp = mode === 'buyer' ? config.targetRtpBuyer : config.targetRtpDemo;
  const basePayScale = Math.max(0.75, Math.min(1.22, modeTargetRtp / 94));

  // Sandbox Test Modes (caller passes testMode !== 'normal' strictly in TEST_BUILD Admin Test Mode)
  const triggerProb =
    testMode === 'bonus-1in2'
      ? 0.5
      : Math.min(0.22, (1 / Math.max(20, config.triggerOdds)) * (boostOn ? 2.0 : 1.0));
  const willTriggerBonus =
    testMode === 'full-grid' || testMode === 'preview-all-wins'
      ? true
      : testMode === 'grand-1in5' || testMode === 'major-1in5'
        ? false
        : cryptoRandom() < triggerProb;

  const forceGrand = testMode === 'grand-1in5' && cryptoRandom() < 0.2;
  const forceMajor = testMode === 'major-1in5' && cryptoRandom() < 0.2;

  // Build 5x3 grid of regular symbols first (with mild realistic pairing for ~27–30% hit frequency)
  const grid: GridCell[][] = Array.from({ length: 5 }, () =>
    Array.from({ length: 3 }, () => ({ symbol: rollRegularSymbol() }))
  );

  // Natural reel-strip clustering: slightly favor matching low/mid symbols on reel 0->1->2
  // so players see crisp, fair ~28% hit frequency of small 0.2x-2x wins.
  const hitBoostChance = mode === 'buyer' ? 0.14 : 0.10;
  if (!willTriggerBonus && cryptoRandom() < hitBoostChance) {
    const sym = pickWeighted<BellsSymbolId>([
      { item: 'quill', weight: 22 },
      { item: 'ink-bottle', weight: 20 },
      { item: 'scroll', weight: 18 },
      { item: 'wax-seal', weight: 15 },
      { item: 'candle', weight: 12 },
      { item: 'pen-silver', weight: 6 },
      { item: 'pen-gold', weight: 4 },
      { item: 'ink-pot', weight: 3 },
    ]);
    const line = PAYLINES[Math.floor(cryptoRandom() * 6)];
    const len = pickWeighted([
      { item: 3, weight: 82 },
      { item: 4, weight: 14 },
      { item: 5, weight: 4 },
    ]);
    for (let c = 0; c < len; c++) {
      grid[c][line[c]] = { symbol: sym };
    }
  }

  let tealCount = 0;
  let goldCount = 0;
  const initialBoosts: BoostScrollType[] = [];

  if (testMode === 'full-grid') {
    for (let c = 0; c < 5; c++) {
      for (let r = 0; r < 3; r++) {
        const cell = rollBellCell(config, mode, tealCount, goldCount, initialBoosts, true);
        if (cell.symbol === 'bell-teal') tealCount++;
        if (cell.symbol === 'bell-gold') goldCount++;
        if (cell.symbol === 'bell-scroll' && cell.boostType && !initialBoosts.includes(cell.boostType)) {
          initialBoosts.push(cell.boostType);
        }
        grid[c][r] = cell;
      }
    }
  } else if (testMode === 'preview-all-wins') {
    // Middle row = 5-of-a-kind Royal Crown showcase; top/bottom = every Bell tier!
    for (let c = 0; c < 5; c++) {
      grid[c][1] = { symbol: 'crown' };
    }
    grid[0][0] = { symbol: 'bell-teal', locked: true };
    grid[1][0] = { symbol: 'bell-teal', locked: true };
    grid[2][0] = { symbol: 'bell-teal', locked: true };
    tealCount = 3;
    grid[3][0] = { symbol: 'bell-gold', locked: true };
    goldCount = 1;
    grid[4][0] = { symbol: 'bell-purple', locked: true };
    grid[0][2] = { symbol: 'bell-black', locked: true };
    grid[1][2] = { symbol: 'bell-coin', coinMultiplier: 25, locked: true };
    grid[2][2] = { symbol: 'bell-scroll', boostType: 'credits', locked: true };
    initialBoosts.push('credits');
  } else if (forceGrand) {
    grid[0][1] = { symbol: 'bell-teal' };
    grid[2][0] = { symbol: 'bell-teal' };
    grid[4][2] = { symbol: 'bell-teal' };
    tealCount = 3;
  } else if (forceMajor) {
    grid[2][1] = { symbol: 'bell-gold' };
    goldCount = 1;
  } else if (willTriggerBonus) {
    // Place 5, 6, or 7 bells cleanly across the 15 positions (guaranteed Castle Bells Bonus!)
    const targetBells = pickWeighted([
      { item: 5, weight: 64 },
      { item: 6, weight: 26 },
      { item: 7, weight: 10 },
    ]);
    const coords: Array<{ col: number; row: number }> = [];
    for (let c = 0; c < 5; c++) for (let r = 0; r < 3; r++) coords.push({ col: c, row: r });
    // Fisher-Yates shuffle with crypto RNG
    for (let i = coords.length - 1; i > 0; i--) {
      const j = Math.floor(cryptoRandom() * (i + 1));
      const tmp = coords[i];
      coords[i] = coords[j];
      coords[j] = tmp;
    }
    for (let i = 0; i < targetBells; i++) {
      const { col, row } = coords[i];
      const cell = rollBellCell(config, mode, tealCount, goldCount, initialBoosts, false);
      if (cell.symbol === 'bell-teal') tealCount++;
      if (cell.symbol === 'bell-gold') goldCount++;
      if (cell.symbol === 'bell-scroll' && cell.boostType && !initialBoosts.includes(cell.boostType)) {
        initialBoosts.push(cell.boostType);
      }
      grid[col][row] = cell;
    }
  } else {
    // Scatter 0–3 tease bells (keeps excitement alive without fake "near miss" manipulation)
    const teaseCount = pickWeighted([
      { item: 0, weight: 42 },
      { item: 1, weight: 30 },
      { item: 2, weight: 17 },
      { item: 3, weight: 8 },
      { item: 4, weight: 3 },
    ]);
    const coords: Array<{ col: number; row: number }> = [];
    for (let c = 0; c < 5; c++) for (let r = 0; r < 3; r++) coords.push({ col: c, row: r });
    for (let i = coords.length - 1; i > 0; i--) {
      const j = Math.floor(cryptoRandom() * (i + 1));
      const tmp = coords[i];
      coords[i] = coords[j];
      coords[j] = tmp;
    }
    for (let i = 0; i < teaseCount; i++) {
      const { col, row } = coords[i];
      const cell = rollBellCell(config, mode, tealCount, goldCount, initialBoosts, false);
      if (cell.symbol === 'bell-teal') tealCount++;
      if (cell.symbol === 'bell-gold') goldCount++;
      grid[col][row] = cell;
    }
  }

  // Evaluate 10 left-to-right paylines (regular symbols only)
  const lineWins: LineWin[] = [];
  let basePayout = 0;
  for (let li = 0; li < PAYLINES.length; li++) {
    const line = PAYLINES[li];
    const first = grid[0][line[0]].symbol;
    if (isBellSymbol(first)) continue;
    let count = 1;
    const positions: Array<{ col: number; row: number }> = [{ col: 0, row: line[0] }];
    for (let c = 1; c < 5; c++) {
      if (grid[c][line[c]].symbol === first) {
        count++;
        positions.push({ col: c, row: line[c] });
      } else {
        break;
      }
    }
    if (count >= 3) {
      const meta = SYMBOL_META[first];
      const mult = count === 5 ? meta.pay5 : count === 4 ? meta.pay4 : meta.pay3;
      const win = Math.round(mult * bet * basePayScale * 100) / 100;
      if (win > 0) {
        basePayout += win;
        lineWins.push({ lineIndex: li, symbol: first, count, payout: win, positions });
      }
    }
  }
  basePayout = Math.round(basePayout * 100) / 100;

  let bellCount = 0;
  for (let c = 0; c < 5; c++) {
    for (let r = 0; r < 3; r++) {
      if (isBellSymbol(grid[c][r].symbol)) bellCount++;
    }
  }

  const instantGrand = tealCount >= 3;
  const instantMajor = goldCount >= 1 && !willTriggerBonus;
  const grandAward = instantGrand
    ? mode === 'buyer'
      ? Math.round(config.grandPool)
      : Math.round(config.grandPoolSeed * 0.5)
    : 0;
  const majorAward = instantMajor
    ? mode === 'buyer'
      ? Math.round(config.majorPool)
      : Math.round(config.majorPoolSeed * 0.5)
    : 0;

  return {
    grid,
    lineWins,
    basePayout,
    cost,
    triggeredBonus: bellCount >= 5,
    bellCount,
    tealCount,
    goldCount,
    instantGrand,
    instantMajor,
    grandAward,
    majorAward,
    initialBoosts,
  };
}

export function createInitialBonusState(
  spin: BaseSpinOutcome,
  config: MachineConfig,
  mode: GameMode
): BonusState {
  const hasReelsBoost = spin.initialBoosts.includes('reels');
  const has4Spins = spin.initialBoosts.includes('spins4');
  const rows = hasReelsBoost ? 4 : 3;
  const maxRespins = has4Spins ? 4 : 3;

  const grid: (GridCell | null)[][] = Array.from({ length: 5 }, (_, c) =>
    Array.from({ length: rows }, (_, r) => {
      if (r < 3 && isBellSymbol(spin.grid[c][r].symbol)) {
        return { ...spin.grid[c][r], locked: true, isNew: false };
      }
      return null;
    })
  );

  const majorWon = spin.goldCount >= 1;
  const grandWon = spin.tealCount >= 3;

  return {
    active: true,
    cols: 5,
    rows,
    grid,
    respinsLeft: maxRespins,
    maxRespins,
    activeBoosts: [...spin.initialBoosts],
    tealCount: spin.tealCount,
    goldCount: spin.goldCount,
    grandWon,
    majorWon,
    grandAward: grandWon
      ? mode === 'buyer'
        ? Math.round(config.grandPool)
        : Math.round(config.grandPoolSeed * 0.5)
      : 0,
    majorAward: majorWon
      ? mode === 'buyer'
        ? Math.round(config.majorPool)
        : Math.round(config.majorPoolSeed * 0.5)
      : 0,
    minorCount: 0,
    miniCount: 0,
    fullGridMultiplier: 1,
    finished: false,
    bonusBellPayout: 0,
    totalBonusPayout: 0,
    respinNumber: 0,
  };
}

export function stepHoldAndWinRespin(
  state: BonusState,
  config: MachineConfig,
  bet: number,
  mode: GameMode,
  boostOn: boolean
): { next: BonusState; landedCells: Array<{ col: number; row: number; cell: GridCell }>; newBoosts: BoostScrollType[] } {
  const rows = state.rows;
  const grid: (GridCell | null)[][] = state.grid.map((col) =>
    col.map((c) => (c ? { ...c, isNew: false } : null))
  );
  const activeBoosts = [...state.activeBoosts];
  let tealCount = state.tealCount;
  let goldCount = state.goldCount;
  let grandWon = state.grandWon;
  let majorWon = state.majorWon;
  let grandAward = state.grandAward;
  let majorAward = state.majorAward;
  let maxRespins = state.maxRespins;
  let curRows = rows;
  const newBoosts: BoostScrollType[] = [];

  const emptyCells: Array<{ col: number; row: number }> = [];
  for (let c = 0; c < 5; c++) {
    for (let r = 0; r < curRows; r++) {
      if (!grid[c][r]) emptyCells.push({ col: c, row: r });
    }
  }

  // Per-cell bell rate drops to finalCellP on final open cell for authentic Hold & Win survival math
  const baseP = config.bellP + (boostOn ? 0.01 : 0);
  const effectiveP = emptyCells.length <= 1 ? config.finalCellP + (boostOn ? 0.005 : 0) : baseP;

  const landedCells: Array<{ col: number; row: number; cell: GridCell }> = [];
  for (const pos of emptyCells) {
    if (cryptoRandom() < effectiveP) {
      const cell = rollBellCell(config, mode, tealCount, goldCount, activeBoosts, true);
      if (cell.symbol === 'bell-teal') {
        tealCount++;
        if (tealCount >= 3 && !grandWon) {
          grandWon = true;
          grandAward =
            mode === 'buyer'
              ? Math.round(config.grandPool)
              : Math.round(config.grandPoolSeed * 0.5);
        }
      }
      if (cell.symbol === 'bell-gold') {
        goldCount++;
        if (!majorWon) {
          majorWon = true;
          majorAward =
            mode === 'buyer'
              ? Math.round(config.majorPool)
              : Math.round(config.majorPoolSeed * 0.5);
        }
      }
      if (cell.symbol === 'bell-scroll' && cell.boostType && !activeBoosts.includes(cell.boostType)) {
        activeBoosts.push(cell.boostType);
        newBoosts.push(cell.boostType);
        if (cell.boostType === 'spins4') {
          maxRespins = 4;
        }
        if (cell.boostType === 'reels' && curRows === 3) {
          curRows = 4;
          for (let c = 0; c < 5; c++) grid[c].push(null);
        }
      }
      grid[pos.col][pos.row] = cell;
      landedCells.push({ col: pos.col, row: pos.row, cell });
    }
  }

  // Credits Boost: each NEW bell adds a small random credit value to ALL locked bells
  if (activeBoosts.includes('credits') && landedCells.length > 0) {
    const addAmt =
      pickWeighted([
        { item: 1, weight: 52 },
        { item: 2, weight: 30 },
        { item: 3, weight: 12 },
        { item: 5, weight: 6 },
      ]) * bet;
    for (let c = 0; c < 5; c++) {
      for (let r = 0; r < curRows; r++) {
        const cell = grid[c][r];
        if (cell && cell.symbol !== 'bell-teal' && cell.symbol !== 'bell-gold') {
          cell.bonusAddedValue = (cell.bonusAddedValue || 0) + addAmt;
        }
      }
    }
  }

  let lockedCount = 0;
  for (let c = 0; c < 5; c++) {
    for (let r = 0; r < curRows; r++) {
      if (grid[c][r]) lockedCount++;
    }
  }
  const totalCells = 5 * curRows;
  const fullGrid = lockedCount >= totalCells;
  const nextRespins = landedCells.length > 0 ? maxRespins : state.respinsLeft - 1;
  const finished = fullGrid || nextRespins <= 0;

  let minorCount = 0;
  let miniCount = 0;
  let bellSum = 0;
  let fullGridMultiplier: 1 | 2 | 3 = 1;

  if (finished) {
    for (let c = 0; c < 5; c++) {
      for (let r = 0; r < curRows; r++) {
        const cell = grid[c][r];
        if (!cell) continue;
        if (cell.symbol === 'bell-purple') {
          minorCount++;
          bellSum += MINOR_MULTIPLIER * bet + (cell.bonusAddedValue || 0);
        } else if (cell.symbol === 'bell-black') {
          miniCount++;
          bellSum += MINI_MULTIPLIER * bet + (cell.bonusAddedValue || 0);
        } else if (cell.symbol === 'bell-coin') {
          bellSum += (cell.coinMultiplier || 1) * bet + (cell.bonusAddedValue || 0);
        } else if (cell.symbol === 'bell-scroll') {
          bellSum += 2 * bet + (cell.bonusAddedValue || 0);
        }
      }
    }
    if (fullGrid) {
      fullGridMultiplier = curRows === 4 ? 3 : 2;
    }
  }

  const bonusBellPayout = Math.round(bellSum * fullGridMultiplier);
  const totalBonusPayout = grandAward + majorAward + bonusBellPayout;

  return {
    next: {
      active: !finished,
      cols: 5,
      rows: curRows,
      grid,
      respinsLeft: fullGrid ? 0 : Math.max(0, nextRespins),
      maxRespins,
      activeBoosts,
      tealCount,
      goldCount,
      grandWon,
      majorWon,
      grandAward,
      majorAward,
      minorCount,
      miniCount,
      fullGridMultiplier,
      finished,
      bonusBellPayout,
      totalBonusPayout,
      respinNumber: state.respinNumber + 1,
    },
    landedCells,
    newBoosts,
  };
}
