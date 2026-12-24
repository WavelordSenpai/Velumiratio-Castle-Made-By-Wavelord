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
      getPlatform?: () => string;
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

export function isIOS(): boolean {
  if (typeof window === 'undefined') return false;
  const capPlatform = window.Capacitor?.getPlatform?.();
  if (capPlatform === 'ios') return true;
  if (capPlatform === 'android') return false;
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  if (/iphone|ipad|ipod/i.test(ua)) return true;
  // iPadOS 13+ reports Macintosh with touch points
  if (
    typeof navigator !== 'undefined' &&
    navigator.platform === 'MacIntel' &&
    navigator.maxTouchPoints > 1
  ) {
    return true;
  }
  return false;
}

export function isAndroid(): boolean {
  if (typeof window === 'undefined') return false;
  const capPlatform = window.Capacitor?.getPlatform?.();
  if (capPlatform === 'android') return true;
  if (capPlatform === 'ios') return false;
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  return /android/i.test(ua);
}

/**
 * True ONLY on native Android Capacitor builds with the overlay bridge attached.
 * Always false on iPhone/iOS (iOS does not allow cross-app floating overlays).
 */
export function hasNativeAndroidOverlay(): boolean {
  if (isIOS()) return false;
  return isCapacitor() && isAndroid() && Boolean(window.AndroidBridge?.minimizeToBubble);
}

const DEFAULT_NETLIFY_API_BASE = 'https://velumiratio-castle.netlify.app';

/**
 * Returns the API base URL.
 * - On web / Netlify / AI Studio dev: '' (relative /api/* and /.netlify/functions/*)
 * - In Capacitor APK / IPA: uses VITE_API_BASE when set, otherwise the live Netlify site URL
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
