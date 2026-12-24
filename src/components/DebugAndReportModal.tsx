import React, { useEffect, useState } from 'react';
import {
  Bug,
  CreditCard,
  Download,
  ExternalLink,
  FileText,
  HelpCircle,
  Minimize2,
  Save,
  Settings,
  ShieldCheck,
  Terminal,
  X,
} from 'lucide-react';
import masterCodexMd from '../../VELUMIRATIO_CASTLE_MASTER_CODEX.md?raw';
import type {
  AdminPaymentLinks,
  AdminRecipientKey,
  BugReportEntry,
  PaymentProfilesState,
  VoiceSettings,
} from '../types';
import { ADMIN_EMAILS } from '../data/catalog';
import { AdminPinPad } from './AdminPinPad';
import {
  addDebugLog,
  getDebugSnapshot,
  setOverlayPermissionStatus,
  subscribeDebug,
} from '../utils/errorLogger';
import type { CastleTheme } from '../utils/themeManager';

export type ModalTabId = 'settings' | 'payments' | 'debug' | 'report';

interface DebugAndReportModalProps {
  openTab: ModalTabId | null;
  onClose: () => void;
  onChangeTab: (tab: ModalTabId) => void;
  isAdmin: boolean;
  onUnlockAdmin: () => void;
  onLockAdmin: () => void;
  voiceSettings: VoiceSettings;
  onUpdateVoiceSettings: (next: VoiceSettings) => void;
  lowPowerMode: boolean;
  onToggleLowPower: () => void;
  triniMode: boolean;
  onToggleTriniMode: () => void;
  musicAutoplay: boolean;
  onToggleMusicAutoplay: () => void;
  onReplayTutorial: () => void;
  onCollapseToBubble: () => void;
  savedDrawingsCount: number;
  cartAddsCount: number;
  bugReports: BugReportEntry[];
  onAddBugReport: (r: BugReportEntry) => void;
  aiBackendConnected: boolean;
  paymentProfiles: PaymentProfilesState;
  onSavePaymentProfiles: (next: PaymentProfilesState) => void;
  theme?: CastleTheme;
  onChangeTheme?: (next: CastleTheme) => void;
  onOpenSeasonalAdmin?: () => void;
}

const PAYMENT_LINK_FIELDS: Array<{
  key: keyof AdminPaymentLinks;
  label: string;
  placeholder: string;
  group: 'Trinidad / Local' | 'International / Worldwide' | 'Tips / Support' | 'Direct';
  multiline?: boolean;
}> = [
  { key: 'wipay', label: 'WiPay Link', placeholder: 'https://wipayfinancial.com/...', group: 'Trinidad / Local' },
  { key: 'paywise', label: 'PayWise Link', placeholder: 'https://paywise.co/...', group: 'Trinidad / Local' },
  { key: 'wam', label: 'Wam Link', placeholder: 'https://wam.tt/...', group: 'Trinidad / Local' },
  { key: 'fygaro', label: 'Fygaro Link', placeholder: 'https://fygaro.com/...', group: 'Trinidad / Local' },
  {
    key: 'bankDetails',
    label: 'Bank Transfer Details (Republic / FCB / Scotia / JMMB)',
    placeholder: 'Bank Name, Account Name, Account Number, Branch / Instructions',
    group: 'Trinidad / Local',
    multiline: true,
  },
  { key: 'paypal', label: 'PayPal Link', placeholder: 'https://paypal.me/...', group: 'International / Worldwide' },
  { key: 'wise', label: 'Wise Link', placeholder: 'https://wise.com/pay/...', group: 'International / Worldwide' },
  { key: 'payoneer', label: 'Payoneer Link', placeholder: 'https://payoneer.com/...', group: 'International / Worldwide' },
  { key: 'handypay', label: 'HandyPay Link', placeholder: 'https://handypay.io/...', group: 'International / Worldwide' },
  { key: 'buyMeACoffee', label: 'Buy Me a Coffee Link', placeholder: 'https://buymeacoffee.com/...', group: 'Tips / Support' },
  { key: 'kofi', label: 'Ko-fi Link', placeholder: 'https://ko-fi.com/...', group: 'Tips / Support' },
  { key: 'patreon', label: 'Patreon Link', placeholder: 'https://patreon.com/...', group: 'Tips / Support' },
  { key: 'whatsapp', label: 'WhatsApp Number or Link', placeholder: 'https://wa.me/YOUR_NUMBER_HERE', group: 'Direct' },
];

export const DebugAndReportModal: React.FC<DebugAndReportModalProps> = ({
  openTab,
  onClose,
  onChangeTab,
  isAdmin,
  onUnlockAdmin,
  onLockAdmin,
  voiceSettings,
  onUpdateVoiceSettings,
  lowPowerMode,
  onToggleLowPower,
  triniMode,
  onToggleTriniMode,
  musicAutoplay,
  onToggleMusicAutoplay,
  onReplayTutorial,
  onCollapseToBubble,
  savedDrawingsCount,
  cartAddsCount,
  bugReports,
  onAddBugReport,
  aiBackendConnected,
  paymentProfiles,
  onSavePaymentProfiles,
  theme = 'light-original',
  onChangeTheme,
  onOpenSeasonalAdmin,
}) => {
  const [snapshot, setSnapshot] = useState(getDebugSnapshot);
  const [overlayNotice, setOverlayNotice] = useState<string | null>(null);

  // Admin Payment Links Editor
  const [editingRecipient, setEditingRecipient] = useState<AdminRecipientKey>('avinash');
  const [draftProfiles, setDraftProfiles] = useState<PaymentProfilesState>(paymentProfiles);
  const [paymentSavedBanner, setPaymentSavedBanner] = useState<string | null>(null);
  const [showResetCode, setShowResetCode] = useState(false);

  // Bug Report form
  const [repName, setRepName] = useState('');
  const [repDesc, setRepDesc] = useState('');
  const [repEmail, setRepEmail] = useState('');
  const [spamAnswer, setSpamAnswer] = useState('');
  const [repFeedback, setRepFeedback] = useState<string | null>(null);

  useEffect(() => {
    const unsub = subscribeDebug(() => setSnapshot(getDebugSnapshot()));
    return unsub;
  }, []);

  useEffect(() => {
    setDraftProfiles(paymentProfiles);
  }, [paymentProfiles, openTab]);

  if (!openTab) return null;

  const isIOS =
    typeof navigator !== 'undefined' && /iphone|ipad|ipod/i.test(navigator.userAgent);
  const isAndroid =
    typeof navigator !== 'undefined' && /android/i.test(navigator.userAgent);

  const handleEnableOverlay = () => {
    if (snapshot.isCapacitor && isAndroid && !isIOS) {
      if (window.AndroidBridge?.hasOverlayPermission?.()) {
        setOverlayPermissionStatus('Granted');
        setOverlayNotice(
          'Android Overlay is enabled! Tap Minimize / Bubble in the header to collapse into the floating app-icon bubble.'
        );
      } else if (window.AndroidBridge?.requestOverlayPermission) {
        window.AndroidBridge.requestOverlayPermission();
        setOverlayNotice(
          'Opening Android Settings — enable "Allow display over other apps" for Velumiratio\'s Castle.'
        );
      } else {
        setOverlayNotice(
          'Overlay bridge ready after APK install. Enable "Display over other apps" in Android Settings if prompted.'
        );
      }
    } else if (isIOS) {
      setOverlayPermissionStatus('Not Supported (iOS / Browser)');
      setOverlayNotice(
        'iPhone In-App Buddy Mode active! iOS does not allow cross-app overlays, so the draggable App Icon bubble and Menu (Return / Talk to AI / Exit) run safely inside the app.'
      );
    } else {
      setOverlayPermissionStatus('Not Supported (iOS / Browser)');
      setOverlayNotice(
        'In-App Buddy Mode active for browser preview! Tap Bubble in the header to test collapse mode with Menu (Return / Talk to AI / Exit).'
      );
    }
  };


  const handleExportProject = () => {
    const htmlSummary = `<!doctype html><html><head><meta charset="utf-8"><title>Velumiratio's Castle Snapshot</title></head><body style="background:#0A0A0A;color:#EAE2D3;font-family:Georgia,serif;padding:24px;"><h1>Velumiratio's Castle — Studio Export</h1><p>Built by WaveLord for Velumiratio Pen Studio (@velumiratio).</p><p>Version: ${snapshot.appVersion}</p><p>Drawings Saved: ${savedDrawingsCount} | Cart Adds: ${cartAddsCount}</p></body></html>`;
    const blob = new Blob([htmlSummary], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'velumiratios-castle-export.html';
    a.click();
    URL.revokeObjectURL(url);
    addDebugLog('info', 'Export', 'Exported HTML project snapshot');
  };

  const handleDownloadMasterCodex = () => {
    const blob = new Blob([masterCodexMd], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'Velumiratio-Castle-Master-Codex.md';
    a.click();
    URL.revokeObjectURL(url);
    addDebugLog('info', 'Codex', 'Downloaded Obsidian Master Codex (.md)');
  };

  const handleReportSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (spamAnswer.trim() !== '5') {
      setRepFeedback('Please answer the quick check: 2 + 3 = 5.');
      return;
    }
    const entry: BugReportEntry = {
      id: `bug-${Date.now()}`,
      name: repName.trim() || 'Anonymous',
      description: repDesc.trim(),
      email: repEmail.trim() || undefined,
      createdAt: new Date().toLocaleString(),
    };
    onAddBugReport(entry);

    const logDump = snapshot.logs
      .slice(0, 10)
      .map((l) => `[${l.time}] ${l.level.toUpperCase()} (${l.context}): ${l.message}`)
      .join('\n');

    const body = `Reporter: ${entry.name}\nReporter Email: ${entry.email || 'Not provided'}\n\nWhat Went Wrong:\n${entry.description}\n\nDevice / Browser:\n${snapshot.userAgent}\n\nLast Error: ${snapshot.lastError}\nOverlay Permission: ${snapshot.overlayPermission}\nBubble Status: ${snapshot.bubbleStatus}\nVoice Status: ${snapshot.voiceStatus}\n\nRecent Logs:\n${logDump}`;

    const mailtoUrl = `mailto:${ADMIN_EMAILS.join(',')}?subject=${encodeURIComponent(
      'Velumiratio App Bug Report'
    )}&body=${encodeURIComponent(body)}`;

    window.location.href = mailtoUrl;
    setRepFeedback('Thank you! Your bug report draft has been prepared.');
    addDebugLog('info', 'BugReport', `Submitted bug report by ${entry.name}`);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
      <div className="w-full max-w-3xl bg-[#110E0B] border border-[#D4AF37]/45 rounded-2xl shadow-2xl overflow-hidden my-auto">
        {/* Header Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5 border-b border-[#D4AF37]/25 bg-[#0C0A08]">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'settings', label: 'Settings', Icon: Settings },
                { id: 'payments', label: 'Payment Settings', Icon: CreditCard },
                { id: 'debug', label: 'Debug Log', Icon: Terminal },
                { id: 'report', label: 'Report a Problem', Icon: Bug },
              ] as const
            ).map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => onChangeTab(id)}
                className={`min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-medium flex items-center gap-1.5 transition ${
                  openTab === id
                    ? 'bg-[#D4AF37] text-[#0A0A0A]'
                    : 'bg-[#1A1511] text-[#D8CEBE] hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{label}</span>
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] rounded-xl bg-[#1A1511] border border-white/10 text-[#EAE2D3] flex items-center justify-center"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 max-h-[78vh] overflow-y-auto space-y-5">
          {/* SETTINGS TAB */}
          {openTab === 'settings' && (
            <div className="space-y-5">
              {/* Safe Theme Switcher */}
              {onChangeTheme && (
                <div className="bg-[#161310] border border-[#D4AF37]/30 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-semibold text-[#F5EFE4]">
                      Castle Visual Theme
                    </h3>
                    <p className="text-xs text-[#A99E8D]">
                      Switch colors and 3D midnight mood anytime. Layout, books, cars, and songs stay identical.
                    </p>
                  </div>
                  <div
                    role="group"
                    aria-label="Castle theme preference"
                    className="flex items-center rounded-xl border border-[#D4AF37]/35 bg-[#0A0A0A] p-1 shrink-0"
                  >
                    <button
                      type="button"
                      onClick={() => onChangeTheme('light-original')}
                      className={`theme-seg-btn min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition ${
                        theme === 'light-original'
                          ? 'bg-[#D4AF37] text-[#0A0A0A]'
                          : 'text-[#CFC5B6] hover:text-[#F5EFE4]'
                      }`}
                    >
                      Light Original
                    </button>
                    <button
                      type="button"
                      onClick={() => onChangeTheme('dark-gothic')}
                      className={`theme-seg-btn min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition ${
                        theme === 'dark-gothic'
                          ? 'theme-seg-active border border-[#D4AF37]'
                          : 'text-[#CFC5B6] hover:text-[#F5EFE4]'
                      }`}
                    >
                      Dark Gothic
                    </button>
                  </div>
                </div>
              )}

              {/* Floating Bubble & Android Overlay Section */}
              <div className="bg-[#161310] border border-[#D4AF37]/30 rounded-2xl p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-[#F5EFE4]">
                      Floating Pen Bubble &amp; Overlay Mode
                    </h3>
                    <p className="text-xs text-[#A99E8D]">
                      {isIOS
                        ? 'iPhone Bubble Mode - In-App (draggable bubble & PiP companion inside app).'
                        : 'Android Overlay ready (SYSTEM_ALERT_WINDOW) + Demo Bubble Mode in browser.'}
                    </p>
                  </div>
                  <span className="text-[11px] font-mono-tabular text-[#D4AF37]">
                    {snapshot.overlayPermission}
                  </span>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={handleEnableOverlay}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-[#D4AF37] text-[#0A0A0A] font-semibold text-xs hover:bg-[#E7C658]"
                  >
                    Enable Floating Pen Bubble - Allow Overlay
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onCollapseToBubble();
                    }}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-[#221A13] border border-[#D4AF37]/40 text-xs text-[#F3DFA0] flex items-center gap-1.5"
                  >
                    <Minimize2 className="w-3.5 h-3.5" />
                    <span>Minimize App to Bubble</span>
                  </button>
                </div>
                {overlayNotice && <p className="text-xs text-[#EBD078]">{overlayNotice}</p>}
              </div>

              {/* Voice & Music & Accessibility Toggles */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() =>
                    onUpdateVoiceSettings({
                      ...voiceSettings,
                      voiceInputEnabled: !voiceSettings.voiceInputEnabled,
                    })
                  }
                  className="min-h-[46px] px-4 py-2.5 rounded-xl bg-[#161310] border border-white/10 flex items-center justify-between text-xs text-[#EAE2D3]"
                >
                  <span>Voice Input</span>
                  <span className="text-[#D4AF37] font-mono-tabular">
                    {voiceSettings.voiceInputEnabled ? 'ON' : 'OFF'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    onUpdateVoiceSettings({
                      ...voiceSettings,
                      autoReadAloud: !voiceSettings.autoReadAloud,
                    })
                  }
                  className="min-h-[46px] px-4 py-2.5 rounded-xl bg-[#161310] border border-white/10 flex items-center justify-between text-xs text-[#EAE2D3]"
                >
                  <span>Auto Read Aloud</span>
                  <span className="text-[#D4AF37] font-mono-tabular">
                    {voiceSettings.autoReadAloud ? 'ON' : 'OFF'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    onUpdateVoiceSettings({
                      ...voiceSettings,
                      language: voiceSettings.language === 'en-US' ? 'en-TT' : 'en-US',
                    })
                  }
                  className="min-h-[46px] px-4 py-2.5 rounded-xl bg-[#161310] border border-white/10 flex items-center justify-between text-xs text-[#EAE2D3]"
                >
                  <span>Voice Language</span>
                  <span className="text-[#D4AF37]">
                    {voiceSettings.language === 'en-TT' ? 'Trini English' : 'English'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={onToggleMusicAutoplay}
                  className="min-h-[46px] px-4 py-2.5 rounded-xl bg-[#161310] border border-white/10 flex items-center justify-between text-xs text-[#EAE2D3]"
                >
                  <span>Music Autoplay</span>
                  <span className="text-[#D4AF37] font-mono-tabular">
                    {musicAutoplay ? 'ON' : 'OFF (Default)'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={onToggleTriniMode}
                  className="min-h-[46px] px-4 py-2.5 rounded-xl bg-[#161310] border border-white/10 flex items-center justify-between text-xs text-[#EAE2D3]"
                >
                  <span>Trini Mode Greetings</span>
                  <span className="text-[#D4AF37] font-mono-tabular">{triniMode ? 'ON' : 'OFF'}</span>
                </button>

                <button
                  type="button"
                  onClick={onToggleLowPower}
                  className="min-h-[46px] px-4 py-2.5 rounded-xl bg-[#161310] border border-white/10 flex items-center justify-between text-xs text-[#EAE2D3]"
                >
                  <span>Low Power 3D Mode</span>
                  <span className="text-[#D4AF37] font-mono-tabular">
                    {lowPowerMode ? 'ON' : 'OFF'}
                  </span>
                </button>
              </div>

              {/* Server AI Status */}
              <div className="bg-[#161310] border border-white/10 rounded-xl p-4 text-xs text-[#C7BCAE] flex flex-wrap items-center justify-between gap-2">
                <span>
                  Gemini AI Companion Status:{' '}
                  <strong className="text-[#EBD078]">
                    {aiBackendConnected
                      ? 'Server Connected (gemini-4-hydrogen)'
                      : 'Offline / Smart Fallback (Set GEMINI_API_KEY in Secrets or Netlify Env)'}
                  </strong>
                </span>
              </div>

              {/* Admin Unlock & Reset (server-verified — zero code digits shown) */}
              <div className="bg-[#161310] border border-[#D4AF37]/25 rounded-2xl p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-[#EBD078]">
                  <span className="flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4" />
                    <span>{isAdmin ? 'Admin Mode Unlocked' : 'Admin Access'}</span>
                  </span>
                  {isAdmin && (
                    <div className="flex flex-wrap items-center gap-2">
                      {onOpenSeasonalAdmin && (
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onOpenSeasonalAdmin();
                          }}
                          className="min-h-[34px] px-3 rounded-lg bg-[#0F2622] border border-[#2DD4BF]/50 text-[11px] text-[#99F6E4] hover:border-[#2DD4BF]"
                        >
                          Seasonal Trees (Admin)
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setShowResetCode((v) => !v)}
                        className="min-h-[34px] px-3 rounded-lg bg-[#1F1A15] border border-[#D4AF37]/35 text-[11px] text-[#F3DFA0] hover:border-[#D4AF37]"
                      >
                        Forgot / Reset
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setShowResetCode(false);
                          onLockAdmin();
                        }}
                        className="min-h-[34px] px-3 rounded-lg bg-[#2B1215] border border-[#6B1D24]/60 text-[11px] text-[#F5C2C7] hover:bg-[#3A171B]"
                      >
                        Lock Admin
                      </button>
                    </div>
                  )}
                </div>
                {!isAdmin && <AdminPinPad compact onSuccess={onUnlockAdmin} />}
                {isAdmin && showResetCode && (
                  <div className="pt-2">
                    <AdminPinPad
                      compact
                      initialView="reset"
                      onSuccess={() => {
                        setShowResetCode(false);
                        onUnlockAdmin();
                      }}
                      onCancel={() => setShowResetCode(false)}
                    />
                  </div>
                )}
              </div>

              {/* Utilities */}
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onReplayTutorial();
                  }}
                  className="min-h-[42px] px-3.5 py-2 rounded-xl bg-[#1A1612] border border-white/15 text-xs text-[#EAE2D3] flex items-center gap-1.5"
                >
                  <HelpCircle className="w-3.5 h-3.5 text-[#D4AF37]" />
                  <span>Replay Tutorial</span>
                </button>
                <button
                  type="button"
                  onClick={handleExportProject}
                  className="min-h-[42px] px-3.5 py-2 rounded-xl bg-[#1A1612] border border-white/15 text-xs text-[#EAE2D3] flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5 text-[#D4AF37]" />
                  <span>Export Project HTML</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadMasterCodex}
                  className="min-h-[42px] px-3.5 py-2 rounded-xl bg-[#241B12] border border-[#D4AF37]/45 text-xs font-semibold text-[#F3DFA0] flex items-center gap-1.5 hover:border-[#D4AF37]"
                >
                  <FileText className="w-3.5 h-3.5 text-[#D4AF37]" />
                  <span>Download Obsidian Master Codex (.md)</span>
                </button>
              </div>

              <div className="pt-2 border-t border-white/10 text-center text-[11px] text-[#9E9484]">
                {snapshot.appVersion} · by Wavelord
              </div>
            </div>
          )}

          {/* PAYMENT SETTINGS TAB (ADMIN ONLY) */}
          {openTab === 'payments' && (
            <div className="space-y-5">
              <div>
                <h3 className="font-serif-display text-2xl text-[#F5EFE4]">
                  Payment Settings — Admin Links
                </h3>
                <p className="text-xs text-[#A99E8D] mt-1">
                  Paste your own payment links below. Customers choose between Pay Avinash / Velumiratio or Pay WaveLord at checkout. Empty links stay safely disabled until filled.
                </p>
              </div>

              {!isAdmin ? (
                <div className="py-2">
                  <AdminPinPad compact onSuccess={onUnlockAdmin} />
                </div>
              ) : (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    onSavePaymentProfiles(draftProfiles);
                    addDebugLog(
                      'info',
                      'Payments',
                      `Saved payment links for ${editingRecipient === 'wavelord' ? "WaveLord's Links" : "Avinash's Links"}`
                    );
                    setPaymentSavedBanner(
                      `Saved ${
                        editingRecipient === 'wavelord' ? "WaveLord's Links" : "Avinash's Links"
                      } to browser storage!`
                    );
                    setTimeout(() => setPaymentSavedBanner(null), 4000);
                  }}
                  className="space-y-4"
                >
                  {/* Separate Admin Link Profiles */}
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setEditingRecipient('avinash')}
                      className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-semibold border transition ${
                        editingRecipient === 'avinash'
                          ? 'bg-[#D4AF37] text-[#0A0A0A] border-[#D4AF37]'
                          : 'bg-[#181411] text-[#EAE2D3] border-white/15'
                      }`}
                    >
                      Avinash&apos;s Links (Velumiratio)
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingRecipient('wavelord')}
                      className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-semibold border transition ${
                        editingRecipient === 'wavelord'
                          ? 'bg-[#D4AF37] text-[#0A0A0A] border-[#D4AF37]'
                          : 'bg-[#181411] text-[#EAE2D3] border-white/15'
                      }`}
                    >
                      WaveLord&apos;s Links
                    </button>
                  </div>

                  {paymentSavedBanner && (
                    <div className="bg-[#191510] border border-[#D4AF37]/45 rounded-xl px-3.5 py-2.5 text-xs text-[#EBD078]">
                      {paymentSavedBanner}
                    </div>
                  )}

                  {(['Trinidad / Local', 'International / Worldwide', 'Tips / Support', 'Direct'] as const).map(
                    (groupName) => (
                      <div
                        key={groupName}
                        className="bg-[#161310] border border-white/10 rounded-2xl p-4 space-y-3"
                      >
                        <p className="text-[11px] uppercase tracking-[0.15em] text-[#D4AF37]">
                          {groupName} —{' '}
                          {editingRecipient === 'wavelord' ? "WaveLord's Links" : "Avinash's Links"}
                        </p>
                        <div className="space-y-3">
                          {PAYMENT_LINK_FIELDS.filter((f) => f.group === groupName).map((field) => {
                            const val = draftProfiles[editingRecipient][field.key];
                            const updateVal = (nextVal: string) =>
                              setDraftProfiles((prev) => ({
                                ...prev,
                                [editingRecipient]: {
                                  ...prev[editingRecipient],
                                  [field.key]: nextVal,
                                },
                              }));

                            return (
                              <div key={field.key}>
                                <label className="block text-xs text-[#CFC5B6] mb-1">
                                  {field.label}
                                </label>
                                {field.multiline ? (
                                  <textarea
                                    rows={2}
                                    value={val}
                                    onChange={(e) => updateVal(e.target.value)}
                                    placeholder={field.placeholder}
                                    className="w-full px-3 py-2 rounded-xl bg-[#0A0A0A] border border-white/15 text-xs text-[#F5EFE4]"
                                  />
                                ) : (
                                  <input
                                    type="text"
                                    value={val}
                                    onChange={(e) => updateVal(e.target.value)}
                                    placeholder={field.placeholder}
                                    className="w-full min-h-[40px] px-3 py-2 rounded-xl bg-[#0A0A0A] border border-white/15 text-xs text-[#F5EFE4]"
                                  />
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <p className="text-[11px] text-[#9E9484] max-w-md">
                      Saved locally in this browser for instant testing. See README for moving links to Netlify Environment Variables for live deployment.
                    </p>
                    <button
                      type="submit"
                      className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#D4AF37] text-[#0A0A0A] font-semibold text-xs flex items-center gap-1.5 hover:bg-[#E7C658]"
                    >
                      <Save className="w-4 h-4" />
                      <span>Save Payment Links</span>
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}

          {/* DEBUG LOG TAB */}
          {openTab === 'debug' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
                <div className="bg-[#161310] border border-white/10 rounded-xl p-3">
                  <p className="text-[#9E9484]">App Version</p>
                  <p className="font-mono-tabular text-[#F5EFE4] mt-0.5">{snapshot.appVersion}</p>
                </div>
                <div className="bg-[#161310] border border-white/10 rounded-xl p-3">
                  <p className="text-[#9E9484]">3D / Quality / FPS</p>
                  <p className="font-mono-tabular text-[#EBD078] mt-0.5">
                    {snapshot.threeStatus} · {snapshot.threeQuality}
                    {snapshot.threeFps !== null ? ` · ${snapshot.threeFps} FPS` : ''}
                  </p>
                </div>
                <div className="bg-[#161310] border border-white/10 rounded-xl p-3">
                  <p className="text-[#9E9484]">Overlay Permission</p>
                  <p className="font-mono-tabular text-[#EBD078] mt-0.5 truncate">
                    {snapshot.overlayPermission}
                  </p>
                </div>
                <div className="bg-[#161310] border border-white/10 rounded-xl p-3">
                  <p className="text-[#9E9484]">Bubble Status</p>
                  <p className="font-mono-tabular text-[#F5EFE4] mt-0.5">{snapshot.bubbleStatus}</p>
                </div>
                <div className="bg-[#161310] border border-white/10 rounded-xl p-3">
                  <p className="text-[#9E9484]">Voice Status</p>
                  <p className="font-mono-tabular text-[#F5EFE4] mt-0.5">{snapshot.voiceStatus}</p>
                </div>
                <div className="bg-[#161310] border border-white/10 rounded-xl p-3">
                  <p className="text-[#9E9484]">Network / Capacitor</p>
                  <p className="font-mono-tabular text-[#F5EFE4] mt-0.5">
                    {snapshot.networkOnline ? 'Online' : 'Offline'} /{' '}
                    {snapshot.isCapacitor ? 'Native' : 'Web'}
                  </p>
                </div>
                <div className="bg-[#161310] border border-white/10 rounded-xl p-3">
                  <p className="text-[#9E9484]">Firebase</p>
                  <p className="font-mono-tabular text-[#EBD078] mt-0.5">
                    Configured: {import.meta.env.VITE_FIREBASE_PROJECT_ID ? 'Yes' : 'No'}
                  </p>
                </div>
              </div>

              <div className="bg-[#161310] border border-white/10 rounded-xl p-3 text-xs space-y-1">
                <p className="text-[#9E9484]">
                  Last Transcription:{' '}
                  <span className="text-[#EAE2D3]">{snapshot.lastTranscription}</span>
                </p>
                <p className="text-[#9E9484]">
                  Last Error: <span className="text-[#E89B9B]">{snapshot.lastError}</span>
                </p>
                <p className="text-[#9E9484] truncate">Device: {snapshot.userAgent}</p>
              </div>

              {isAdmin && (
                <div className="bg-[#17130D] border border-[#D4AF37]/40 rounded-xl p-3.5 text-xs">
                  <p className="text-[#D4AF37] font-semibold mb-1.5">Admin Dashboard</p>
                  <div className="flex flex-wrap gap-4 font-mono-tabular text-[#EAE2D3]">
                    <span>Bug Reports: {bugReports.length}</span>
                    <span>Drawings Saved: {savedDrawingsCount}</span>
                    <span>Cart Adds: {cartAddsCount}</span>
                  </div>
                </div>
              )}

              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <p className="text-xs text-[#D4AF37]">Console Log (Last 20 Events)</p>
                  <button
                    type="button"
                    onClick={handleDownloadMasterCodex}
                    className="px-3 py-1.5 rounded-lg bg-[#241B12] border border-[#D4AF37]/45 text-[11px] font-semibold text-[#F3DFA0] flex items-center gap-1.5 hover:border-[#D4AF37]"
                  >
                    <FileText className="w-3.5 h-3.5 text-[#D4AF37]" />
                    <span>Download Obsidian Master Codex (.md)</span>
                  </button>
                </div>
                <div className="bg-[#080706] border border-white/10 rounded-xl p-3 max-h-48 overflow-y-auto font-mono-tabular text-[11px] space-y-1">
                  {snapshot.logs.map((l) => (
                    <div key={l.id} className="text-[#C9BFB0]">
                      <span className="text-[#887F72]">[{l.time}]</span>{' '}
                      <span
                        className={
                          l.level === 'error'
                            ? 'text-red-400'
                            : l.level === 'warn'
                            ? 'text-amber-400'
                            : 'text-[#D4AF37]'
                        }
                      >
                        {l.context}
                      </span>
                      : {l.message}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* REPORT A PROBLEM TAB */}
          {openTab === 'report' && (
            <form onSubmit={handleReportSubmit} className="space-y-4">
              <div>
                <h3 className="font-serif-display text-2xl text-[#F5EFE4]">
                  Found a bug? Help us make it perfect.
                </h3>
                <p className="text-xs text-[#A99E8D] mt-1">
                  Submitting drafts an email report to the studio team with recent logs attached.
                </p>
              </div>

              {repFeedback && (
                <div className="bg-[#191510] border border-[#D4AF37]/45 rounded-xl p-3 text-xs text-[#EBD078]">
                  {repFeedback}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-[#A99E8D] mb-1">Your Name</label>
                  <input
                    type="text"
                    required
                    value={repName}
                    onChange={(e) => setRepName(e.target.value)}
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-[#0A0A0A] border border-white/15 text-sm text-[#F5EFE4]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#A99E8D] mb-1">Your Email (Optional)</label>
                  <input
                    type="email"
                    value={repEmail}
                    onChange={(e) => setRepEmail(e.target.value)}
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-[#0A0A0A] border border-white/15 text-sm text-[#F5EFE4]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs text-[#A99E8D] mb-1">What Went Wrong?</label>
                <textarea
                  rows={3}
                  required
                  value={repDesc}
                  onChange={(e) => setRepDesc(e.target.value)}
                  placeholder="Describe what you tapped and what happened..."
                  className="w-full px-3 py-2 rounded-xl bg-[#0A0A0A] border border-white/15 text-sm text-[#F5EFE4]"
                />
              </div>

              <div>
                <label className="block text-xs text-[#A99E8D] mb-1">Spam Check: What is 2 + 3?</label>
                <input
                  type="text"
                  required
                  value={spamAnswer}
                  onChange={(e) => setSpamAnswer(e.target.value)}
                  placeholder="Enter number"
                  className="w-36 min-h-[42px] px-3 py-2 rounded-xl bg-[#0A0A0A] border border-white/15 text-sm font-mono-tabular text-[#F5EFE4]"
                />
              </div>

              <button
                type="submit"
                className="min-h-[46px] px-5 py-2.5 rounded-xl bg-[#D4AF37] text-[#0A0A0A] font-semibold text-xs flex items-center gap-2 hover:bg-[#E7C658]"
              >
                <ExternalLink className="w-4 h-4" />
                <span>Send Bug Report to Admins</span>
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
