import { ADMIN_SESSION_KEY } from '../config/testBuild';
import { apiUrl } from './platform';

export interface AdminStatus {
  configured: boolean;
}

export type VerifyPasscodeResult =
  | { ok: true }
  | { ok: false; message: string; configured?: boolean };

// Server-issued session bearer token kept strictly in JS memory (never in localStorage/sessionStorage).
let inMemoryAdminToken: string | null = null;

/**
 * Returns true if the current browser tab/session has unlocked Admin.
 * Uses sessionStorage flag ONLY (never localStorage), so closing the tab relocks.
 */
export function isAdminSessionActive(): boolean {
  try {
    return typeof sessionStorage !== 'undefined' && sessionStorage.getItem(ADMIN_SESSION_KEY) === '1';
  } catch {
    return false;
  }
}

export function setAdminSessionActive(active: boolean): void {
  try {
    if (!active) {
      inMemoryAdminToken = null;
    }
    if (typeof sessionStorage === 'undefined') return;
    if (active) {
      sessionStorage.setItem(ADMIN_SESSION_KEY, '1');
    } else {
      sessionStorage.removeItem(ADMIN_SESSION_KEY);
    }
  } catch {
    // Ignore storage failures
  }
}

export function requireAdmin(onRequireUnlock?: () => void): boolean {
  if (isAdminSessionActive()) return true;
  if (onRequireUnlock) onRequireUnlock();
  return false;
}

export async function getAdminStatus(): Promise<AdminStatus> {
  try {
    const res = await fetch(apiUrl('/api/admin/status'), { cache: 'no-store' });
    if (res.ok) {
      const data = (await res.json()) as Partial<AdminStatus>;
      return { configured: Boolean(data.configured) };
    }
  } catch {
    // Fail closed
  }
  return { configured: false };
}

/**
 * Verifies the entered passcode strictly on the server against process.env.ADMIN_ONLY.
 * NEVER compares against hardcoded strings or local files.
 * If ADMIN_ONLY is not set on the server, returns "Admin not configured - contact owner".
 */
export async function verifyAdminPasscode(passcode: string): Promise<VerifyPasscodeResult> {
  const cleaned = passcode.trim();
  if (!cleaned) {
    return { ok: false, message: 'Incorrect' };
  }

  const endpoints = [apiUrl('/api/admin/verify-pin'), apiUrl('/.netlify/functions/verify-admin')];
  let lastNetworkError = false;

  for (const endpoint of endpoints) {
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode: cleaned }),
      });

      if (res.status === 404) {
        continue;
      }

      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        configured?: boolean;
        token?: string;
      };

      if (res.ok && data.ok === true) {
        if (typeof data.token === 'string' && data.token) {
          inMemoryAdminToken = data.token;
        }
        setAdminSessionActive(true);
        return { ok: true };
      }

      if (data.configured === false) {
        return {
          ok: false,
          configured: false,
          message: 'Admin not configured - contact owner',
        };
      }

      return { ok: false, message: 'Incorrect' };
    } catch {
      lastNetworkError = true;
    }
  }

  return {
    ok: false,
    message: lastNetworkError ? 'Unable to verify right now' : 'Incorrect',
  };
}

export async function logoutAdminSession(): Promise<void> {
  const token = inMemoryAdminToken;
  setAdminSessionActive(false);
  if (!token) return;
  try {
    await fetch(apiUrl('/api/admin/logout'), {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
  } catch {
    // Ignore logout network failure
  }
}
