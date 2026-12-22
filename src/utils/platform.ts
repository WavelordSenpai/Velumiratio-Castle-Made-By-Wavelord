export interface PlatformBridge {
  hasOverlayPermission?: () => boolean;
  requestOverlayPermission?: () => void;
  hasAudioPermission?: () => boolean;
  requestAudioPermission?: () => void;
  minimizeToBubble?: () => void;
  returnToApp?: () => void;
  exitApp?: () => void;
}

declare global {
  interface Window {
    Capacitor?: {
      isNativePlatform?: () => boolean;
    };
    AndroidBridge?: PlatformBridge;
    skipSplash?: () => void;
    buddyOpen?: () => void;
  }
}

export function isCapacitor(): boolean {
  if (typeof window === 'undefined') return false;
  if (window.Capacitor?.isNativePlatform?.()) return true;
  if (window.location.protocol === 'file:') return true;
  if (window.location.hostname === 'localhost' && window.location.port === '') return true;
  return false;
}

const DEFAULT_NETLIFY_API_BASE = 'https://velumiratio-castle.netlify.app';

/**
 * Returns the API base URL.
 * - On web / Netlify / AI Studio dev: '' (relative /api/* and /.netlify/functions/*)
 * - In Capacitor APK: uses VITE_API_BASE when set, otherwise the live Netlify site URL
 */
export function getApiBase(): string {
  if (!isCapacitor()) return '';
  const configured =
    typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_BASE
      ? String(import.meta.env.VITE_API_BASE).trim().replace(/\/+$/, '')
      : '';
  return configured || DEFAULT_NETLIFY_API_BASE;
}

export function apiUrl(path: string): string {
  const base = getApiBase();
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `${base}${normalizedPath}`;
}
