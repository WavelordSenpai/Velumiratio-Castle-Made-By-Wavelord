import type { BubbleStatus, DebugLogEntry, OverlayPermissionStatus } from '../types';

const MAX_LOGS = 20;
const listeners = new Set<() => void>();
let logs: DebugLogEntry[] = [];
let lastError = 'None';
let threeStatus: 'Idle' | 'Loaded' | 'Failed' = 'Idle';
let threeQuality = 'Auto';
let threeFps: number | null = null;
let drawingStatus: 'Idle' | 'Ready' | 'Error' = 'Idle';
let overlayPermission: OverlayPermissionStatus = 'Not Supported (iOS / Browser)';
let bubbleStatus: BubbleStatus = 'Open';
let voiceSupported = false;
let lastTranscription = 'None';

function emit() {
  listeners.forEach((fn) => fn());
}

export function addDebugLog(
  level: DebugLogEntry['level'],
  context: string,
  message: string
) {
  const safeMsg = message.replace(/AIza[0-9A-Za-z_-]{10,}/g, '****');
  const entry: DebugLogEntry = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    time: new Date().toLocaleTimeString([], { hour12: false }),
    level,
    context,
    message: safeMsg,
  };
  logs = [entry, ...logs].slice(0, MAX_LOGS);
  if (level === 'error') {
    lastError = `[${entry.time}] ${context}: ${safeMsg}`;
  }
  emit();
}

export function setThreeStatus(status: 'Idle' | 'Loaded' | 'Failed') {
  threeStatus = status;
  emit();
}

export function setThreePerfStatus(quality: string, fps: number | null) {
  threeQuality = quality;
  threeFps = fps;
  emit();
}

export function setDrawingStatus(status: 'Idle' | 'Ready' | 'Error') {
  drawingStatus = status;
  emit();
}

export function setOverlayPermissionStatus(status: OverlayPermissionStatus) {
  overlayPermission = status;
  addDebugLog('info', 'Overlay', `Overlay Permission: ${status}`);
  emit();
}

export function setBubbleStatusLog(status: BubbleStatus) {
  bubbleStatus = status;
  addDebugLog('info', 'Bubble', `Bubble Status: ${status}`);
  emit();
}

export function setVoiceStatusLog(supported: boolean, transcription?: string) {
  voiceSupported = supported;
  if (transcription !== undefined) {
    lastTranscription = transcription;
  }
  emit();
}

export function getDebugSnapshot() {
  return {
    appVersion: "Velumiratio's Castle 1.1.0",
    logs,
    lastError,
    threeStatus,
    threeQuality,
    threeFps,
    drawingStatus,
    overlayPermission,
    bubbleStatus,
    voiceStatus: voiceSupported ? 'Supported' : 'Not Supported',
    lastTranscription,
    networkOnline: typeof navigator !== 'undefined' ? navigator.onLine : true,
    userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : 'Unknown',
    isCapacitor: typeof window !== 'undefined' && Boolean((window as unknown as { Capacitor?: unknown }).Capacitor),
  };
}

export function subscribeDebug(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

export function installGlobalErrorHandlers() {
  if (typeof window === 'undefined') return;
  const win = window as unknown as { __velumiratioHandlersInstalled?: boolean };
  if (win.__velumiratioHandlersInstalled) return;
  win.__velumiratioHandlersInstalled = true;

  const speechRec =
    (window as unknown as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown }).SpeechRecognition ||
    (window as unknown as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition;
  voiceSupported = Boolean(speechRec);

  window.addEventListener('error', (event) => {
    addDebugLog('error', 'WindowError', event.message || 'Unhandled runtime error');
  });

  window.addEventListener('unhandledrejection', (event) => {
    let reason = 'Unhandled promise rejection';
    try {
      reason =
        event.reason instanceof Error
          ? event.reason.message
          : typeof event.reason === 'string'
          ? event.reason
          : JSON.stringify(event.reason) || String(event.reason);
    } catch {
      reason = 'Unhandled promise rejection';
    }
    addDebugLog('error', 'PromiseRejection', reason || 'Unhandled promise rejection');
  });

  addDebugLog('info', 'Boot', "Velumiratio's Castle initialized cleanly.");
}
