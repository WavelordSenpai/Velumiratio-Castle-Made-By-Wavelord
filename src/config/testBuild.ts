// Admin mode configuration — NO PIN digits are ever stored in client code.
// Set the ADMIN_ONLY environment variable on the server (AI Studio Secrets / Netlify Env)
// and store your private reference ONLY in ADMIN_ONLY.md (which is gitignored).

export const ADMIN_SESSION_KEY = 'admin';
export const ADMIN_TEST_CREDITS_BADGE = 'ADMIN TEST - INFINITE CREDITS';
export const TEST_WATERMARK_TEXT = 'ADMIN TEST - NOT REAL';
export const APP_VERSION_LABEL = "Velumiratio's Castle v1.1.0";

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
