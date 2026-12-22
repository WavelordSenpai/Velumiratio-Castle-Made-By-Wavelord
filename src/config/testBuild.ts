export const TEST_BUILD = true; // TEST ONLY - PIN 0000 - REMOVE BEFORE LAUNCH

export const TEST_BANNER_TEXT = 'TEST BUILD - PIN 0000 - NOT FOR LAUNCH - TEST CREDITS ONLY';
export const TEST_WATERMARK_TEXT = 'ADMIN TEST - NOT REAL';

// Reads optional VITE_ADMIN_TEST_PIN from .env; defaults to '0000' ONLY when TEST_BUILD = true.
const ENV_TEST_PIN =
  typeof import.meta !== 'undefined' && import.meta.env?.VITE_ADMIN_TEST_PIN
    ? String(import.meta.env.VITE_ADMIN_TEST_PIN).trim()
    : '0000';

/**
 * Unlocks Test Admin mode when TEST_BUILD = true and PIN matches the test PIN (0000).
 * Automatically disabled (always false) when TEST_BUILD = false for production launch.
 */
export function isTestAdminPinValid(pin: string): boolean {
  if (!TEST_BUILD) return false;
  return pin.trim() === ENV_TEST_PIN;
}

export type BellsTestMode =
  | 'normal'
  | 'grand-1in5'
  | 'major-1in5'
  | 'bonus-1in2'
  | 'full-grid'
  | 'preview-all-wins';

export interface SandboxAdminLog {
  id: string;
  action: string;
  detail: string;
  timestamp: string;
}

export interface SandboxSpinLog {
  id: string;
  mode: string;
  testMode: string;
  bet: number;
  cost: number;
  payout: number;
  result: string;
  timestamp: string;
}

export interface SeasonalEventItem {
  id: string;
  title: string;
  theme: string;
  status: 'active' | 'parked';
  clonedFrom?: string;
  updatedAt: string;
}

export interface GiftTreePreviewItem {
  id: string;
  title: string;
  recipientLabel: string;
  tier: string;
  previewNote: string;
  openedByOwner: boolean; // Admin Preview MUST NEVER modify this!
}
