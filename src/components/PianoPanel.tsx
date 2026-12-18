import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Circle,
  Download,
  Eye,
  EyeOff,
  Mail,
  MessageCircle,
  Music,
  Pause,
  Play,
  Share2,
  Sparkles,
  Square,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import {
  formatPianoDuration,
  getPianoKeyMeta,
  PIANO_88_KEYS,
  PIANO_PRESET_SONGS,
  pianoAudioEngine,
  type PianoPlaybackSnapshot,
} from '../utils/pianoAudio';

interface PianoPanelProps {
  open: boolean;
  onClose: () => void;
}

const WHITE_KEY_W = 42; // px width for crisp tactile touch & click targets

export const PianoPanel: React.FC<PianoPanelProps> = ({ open, onClose }) => {
  const [snap, setSnap] = useState<PianoPlaybackSnapshot>(() => pianoAudioEngine.getSnapshot());
  const [annotationsOn, setAnnotationsOn] = useState<boolean>(true);
  const [exportMenuOpen, setExportMenuOpen] = useState<boolean>(false);
  const [shareMenuOpen, setShareMenuOpen] = useState<boolean>(false);
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [readyDownload, setReadyDownload] = useState<{ url: string; filename: string } | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    return pianoAudioEngine.subscribe(setSnap);
  }, []);

  useEffect(() => {
    return () => {
      if (readyDownload?.url) URL.revokeObjectURL(readyDownload.url);
    };
  }, [readyDownload]);

  // Build layout geometry for all 88 keys (52 white + 36 black positioned on key boundaries)
  const { whiteKeys, blackKeys, totalWidthPx } = useMemo(() => {
    const whites: Array<{ meta: (typeof PIANO_88_KEYS)[number]; whiteIndex: number; leftPx: number }> = [];
    const blacks: Array<{ meta: (typeof PIANO_88_KEYS)[number]; leftPx: number }> = [];
    let wIdx = 0;

    for (const k of PIANO_88_KEYS) {
      if (!k.isBlack) {
        whites.push({ meta: k, whiteIndex: wIdx, leftPx: wIdx * WHITE_KEY_W });
        wIdx += 1;
      } else {
        blacks.push({ meta: k, leftPx: wIdx * WHITE_KEY_W - 13 });
      }
    }

    return {
      whiteKeys: whites,
      blackKeys: blacks,
      totalWidthPx: wIdx * WHITE_KEY_W,
    };
  }, []);

  // Center keyboard smoothly around Middle C (C4) when opened
  useEffect(() => {
    if (!open || !scrollRef.current) return;
    const c4 = whiteKeys.find((w) => w.meta.midi === 60);
    if (c4) {
      const containerW = scrollRef.current.clientWidth;
      scrollRef.current.scrollTo({
        left: Math.max(0, c4.leftPx - containerW * 0.42),
        behavior: 'smooth',
      });
    }
  }, [open, whiteKeys]);

  const jumpToMidi = (midi: number) => {
    if (!scrollRef.current) return;
    const target = whiteKeys.find((w) => w.meta.midi >= midi);
    if (target) {
      const containerW = scrollRef.current.clientWidth;
      scrollRef.current.scrollTo({
        left: Math.max(0, target.leftPx - containerW * 0.35),
        behavior: 'smooth',
      });
    }
  };

  const triggerDownloadWav = (recordingId?: string): { url: string; filename: string; blob: Blob } | null => {
    try {
      const res = pianoAudioEngine.getOrRenderWavBlobSync(recordingId);
      const url = URL.createObjectURL(res.blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = res.filename;
      a.rel = 'noopener';
      document.body.appendChild(a);
      a.click();
      a.remove();

      setReadyDownload({ url, filename: res.filename });
      pianoAudioEngine.setExportStatus('Downloaded');
      setActionNotice(`Downloaded "${res.filename}" (${Math.round(res.blob.size / 1024)} KB WAV).`);
      setExportMenuOpen(false);
      return { url, filename: res.filename, blob: res.blob };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to export WAV';
      pianoAudioEngine.setExportStatus(`Failed: ${msg}`);
      setActionNotice(msg);
      return null;
    }
  };

  const handleShareAction = (channel: 'whatsapp' | 'email') => {
    const activeRec =
      snap.recordings.find((r) => r.id === snap.activeRecordingId) || snap.recordings[0];
    if (!activeRec) {
      pianoAudioEngine.setExportStatus('Failed: No recording selected');
      setActionNotice('Record a piano piece first before sharing.');
      return;
    }

    const shareMessage = "I just recorded this on Velumiratio's Castle Grand Piano!";

    let rendered: { blob: Blob; filename: string };
    try {
      rendered = pianoAudioEngine.getOrRenderWavBlobSync(activeRec.id);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Render failed';
      pianoAudioEngine.setExportStatus(`Failed: ${msg}`);
      setActionNotice(msg);
      return;
    }

    // Attempt synchronous native Web Share API with attached .wav File first (supported on mobile Safari/Android Chrome)
    if (typeof navigator !== 'undefined' && typeof File !== 'undefined' && typeof navigator.share === 'function') {
      try {
        const wavFile = new File([rendered.blob], rendered.filename, { type: 'audio/wav' });
        if (navigator.canShare?.({ files: [wavFile] })) {
          void navigator
            .share({
              title: activeRec.name,
              text: shareMessage,
              files: [wavFile],
            })
            .then(() => {
              pianoAudioEngine.setExportStatus('Downloaded');
              setActionNotice(`Shared "${rendered.filename}" directly.`);
              setShareMenuOpen(false);
            })
            .catch(() => {
              // User cancelled native share sheet
            });
          return;
        }
      } catch {
        // Fall through smoothly to channel fallback
      }
    }

    // Fallback when device browser does not support file attachment via Web Share:
    // Download the WAV immediately + copy share text + open WhatsApp or Email synchronously
    triggerDownloadWav(activeRec.id);
    try {
      if (navigator.clipboard?.writeText) {
        void navigator.clipboard.writeText(shareMessage);
      }
    } catch {
      // Clipboard optional
    }

    if (channel === 'whatsapp') {
      const waHref = `https://wa.me/?text=${encodeURIComponent(shareMessage)}`;
      const link = document.createElement('a');
      link.href = waHref;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      document.body.appendChild(link);
      link.click();
      link.remove();
      setActionNotice(
        `Downloaded "${rendered.filename}" & copied message — attach it in WhatsApp!`
      );
      setShareMenuOpen(false);
      return;
    }

    if (channel === 'email') {
      const mailHref = `mailto:?subject=${encodeURIComponent(
        `Velumiratio's Castle Piano: ${activeRec.name}`
      )}&body=${encodeURIComponent(
        `${shareMessage}\n\nFile saved to Downloads: ${rendered.filename}`
      )}`;
      const link = document.createElement('a');
      link.href = mailHref;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setActionNotice(
        `Downloaded "${rendered.filename}" & opened Email — attach it to send!`
      );
      setShareMenuOpen(false);
    }
  };

  if (!open) return null;

  const nextKeyMeta = snap.nextMidi ? getPianoKeyMeta(snap.nextMidi) : undefined;
  const isSequencePlaying = snap.isPlaying && (snap.mode === 'preset' || snap.mode === 'recording');
  const activeRec =
    snap.recordings.find((r) => r.id === snap.activeRecordingId) || snap.recordings[0] || null;

  const statusText =
    snap.audioStatus === 'blocked'
      ? 'Blocked - Tap to Enable Sound'
      : snap.audioStatus === 'muted'
      ? 'Muted - Turn Volume Up'
      : snap.audioStatus === 'playing'
      ? 'Playing'
      : 'Playing / Ready';

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4">
      <div className="w-full max-w-5xl max-h-[95vh] bg-[#120F0C] border border-[#D4AF37]/45 rounded-2xl shadow-2xl overflow-y-auto flex flex-col">
        {/* Top Header + Annotations ON/OFF Toggle */}
        <div className="px-4 sm:px-6 py-3 bg-[#0B0907] border-b border-[#D4AF37]/25 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#D4AF37]/15 border border-[#D4AF37]/45 flex items-center justify-center text-[#D4AF37]">
              <Music className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-serif-display text-lg sm:text-xl text-[#F5EFE4] tracking-wide">
                The Castle Grand Piano · 88 Keys
              </h2>
              <div className="flex flex-wrap items-center gap-2 mt-0.5">
                <span
                  className={`text-[11px] font-medium ${
                    snap.audioStatus === 'blocked' || snap.audioStatus === 'muted'
                      ? 'text-amber-300'
                      : 'text-emerald-300'
                  }`}
                >
                  Audio Status: {statusText}
                </span>
                <span className="text-[11px] text-[#B8AC99]">
                  · Export Status:{' '}
                  <strong
                    className={
                      snap.exportStatus.startsWith('Failed')
                        ? 'text-rose-300'
                        : snap.exportStatus === 'Downloaded'
                        ? 'text-emerald-300'
                        : 'text-[#F3DFA0]'
                    }
                  >
                    {snap.exportStatus}
                  </strong>
                </span>
                {(snap.audioStatus === 'blocked' || snap.audioStatus === 'muted') && (
                  <button
                    type="button"
                    onClick={() => {
                      void pianoAudioEngine.unlockAudio();
                    }}
                    className="px-2 py-0.5 rounded-md bg-amber-500 text-black font-semibold text-[10px] hover:bg-amber-400 transition"
                  >
                    Enable Sound
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5 ml-auto">
            {/* BIG ANNOTATIONS ON / OFF TOGGLE */}
            <div className="flex flex-col items-end">
              <button
                type="button"
                onClick={() => setAnnotationsOn((v) => !v)}
                className={`min-h-[40px] px-4 py-1.5 rounded-xl font-semibold text-xs sm:text-sm flex items-center gap-2 border transition shadow-md ${
                  annotationsOn
                    ? 'bg-[#D4AF37] text-[#0A0A0A] border-[#F3DFA0] hover:bg-[#E8C55A]'
                    : 'bg-[#1D1813] text-[#EAE2D3] border-[#D4AF37]/40 hover:border-[#D4AF37]'
                }`}
              >
                {annotationsOn ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                <span>Annotations: {annotationsOn ? 'ON' : 'OFF'}</span>
              </button>
              <span className="text-[10px] text-[#B8AC99] mt-1 text-right">
                For beginners: Turn ON to see note names. For pros: Turn OFF for clean keys.
              </span>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] px-3 py-2 rounded-xl bg-[#1D1813] border border-white/15 text-[#EAE2D3] hover:border-[#D4AF37] text-xs font-medium flex items-center gap-1 self-start"
            >
              <X className="w-4 h-4" />
              <span>Close</span>
            </button>
          </div>
        </div>

        {/* Controls Bar: Free Play + Play Preset Song + Volume */}
        <div className="px-4 sm:px-6 py-2.5 bg-[#17130F] border-b border-white/10 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => pianoAudioEngine.setFreePlayMode()}
              className={`min-h-[36px] px-3.5 py-1.5 rounded-xl text-xs font-semibold border transition flex items-center gap-1.5 ${
                snap.mode === 'free'
                  ? 'bg-[#D4AF37] text-[#0A0A0A] border-[#D4AF37]'
                  : 'bg-[#211C17] text-[#EAE2D3] border-[#D4AF37]/30 hover:border-[#D4AF37]'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Free Play</span>
            </button>

            <div className="h-5 w-px bg-white/10 hidden sm:block" />

            <span className="text-[11px] text-[#D4AF37] font-medium">Play Preset Song:</span>
            {PIANO_PRESET_SONGS.map((song) => {
              const isSelected = snap.mode === 'preset' && snap.songId === song.id;
              return (
                <button
                  key={song.id}
                  type="button"
                  onClick={() => {
                    if (isSelected && snap.isPlaying) {
                      pianoAudioEngine.pausePreset();
                    } else {
                      pianoAudioEngine.startPreset(song.id);
                    }
                  }}
                  className={`min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-medium border transition flex items-center gap-1.5 ${
                    isSelected && snap.isPlaying
                      ? 'bg-[#D4AF37] text-[#0A0A0A] border-[#F3DFA0] shadow-md'
                      : isSelected
                      ? 'bg-[#2B2216] text-[#F3DFA0] border-[#D4AF37]'
                      : 'bg-[#1D1813] text-[#EAE2D3] border-white/15 hover:border-[#D4AF37]/50'
                  }`}
                >
                  {isSelected && snap.isPlaying ? (
                    <Pause className="w-3.5 h-3.5" />
                  ) : (
                    <Play className="w-3.5 h-3.5" />
                  )}
                  <span>{song.title}</span>
                </button>
              );
            })}

            {(snap.mode === 'preset' || snap.mode === 'recording') && (
              <button
                type="button"
                onClick={() => pianoAudioEngine.stopPreset(true)}
                className="min-h-[36px] px-2.5 py-1.5 rounded-xl text-xs bg-[#241A15] border border-white/15 text-[#EAE2D3] hover:border-[#D4AF37] flex items-center gap-1"
              >
                <Square className="w-3 h-3" />
                <span>Stop</span>
              </button>
            )}
          </div>

          {/* Volume Slider */}
          <div className="flex items-center gap-2 bg-[#110E0B] border border-white/10 rounded-xl px-3 py-1.5">
            <Volume2 className="w-4 h-4 text-[#D4AF37]" />
            <span className="text-[11px] text-[#CEC4B4]">Volume</span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.02}
              value={snap.volume}
              onChange={(e) => pianoAudioEngine.setVolume(parseFloat(e.target.value))}
              className="w-24 sm:w-28 accent-[#D4AF37] cursor-pointer"
              aria-label="Piano volume"
            />
            <span className="text-[11px] text-[#D4AF37] w-8 text-right">
              {Math.round(snap.volume * 100)}%
            </span>
          </div>
        </div>

        {/* PIANO RECORDING & EXPORT BAR */}
        <div className="px-4 sm:px-6 py-2.5 bg-[#14100C] border-b border-[#D4AF37]/20 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setActionNotice(null);
                  pianoAudioEngine.startRecording();
                }}
                disabled={snap.isRecording}
                className={`min-h-[36px] px-3.5 py-1.5 rounded-xl text-xs font-semibold border transition flex items-center gap-1.5 ${
                  snap.isRecording
                    ? 'bg-red-600 text-white border-red-400 animate-pulse shadow-[0_0_16px_rgba(220,38,38,0.6)]'
                    : 'bg-[#261616] text-red-300 border-red-500/40 hover:border-red-400 hover:bg-[#331A1A]'
                }`}
              >
                <Circle className="w-3 h-3 fill-current" />
                <span>
                  {snap.isRecording
                    ? `Recording... ${formatPianoDuration(snap.recordingElapsedMs)}`
                    : '● Record'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  if (snap.isRecording) {
                    const saved = pianoAudioEngine.stopRecording();
                    if (saved) {
                      setActionNotice(
                        `Saved "${saved.name}" (${formatPianoDuration(saved.durationMs)}) to My Recordings.`
                      );
                    } else {
                      setActionNotice('No keys were pressed while recording.');
                    }
                  } else {
                    pianoAudioEngine.stopPreset(true);
                  }
                }}
                className="min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-medium bg-[#1D1813] border border-white/15 text-[#EAE2D3] hover:border-[#D4AF37] flex items-center gap-1.5"
              >
                <Square className="w-3 h-3 fill-current" />
                <span>■ Stop</span>
              </button>

              <button
                type="button"
                disabled={!activeRec}
                onClick={() => {
                  if (activeRec) {
                    if (snap.mode === 'recording' && snap.isPlaying) {
                      pianoAudioEngine.pausePreset();
                    } else {
                      pianoAudioEngine.playRecording(activeRec.id);
                    }
                  }
                }}
                className={`min-h-[36px] px-3.5 py-1.5 rounded-xl text-xs font-semibold border transition flex items-center gap-1.5 ${
                  !activeRec
                    ? 'bg-[#191512] text-[#6B6155] border-white/5 cursor-not-allowed'
                    : snap.mode === 'recording' && snap.isPlaying
                    ? 'bg-[#D4AF37] text-[#0A0A0A] border-[#F3DFA0]'
                    : 'bg-[#221B11] text-[#F4E3AE] border-[#D4AF37]/40 hover:border-[#D4AF37]'
                }`}
              >
                {snap.mode === 'recording' && snap.isPlaying ? (
                  <Pause className="w-3.5 h-3.5" />
                ) : (
                  <Play className="w-3.5 h-3.5" />
                )}
                <span>▶ Play My Recording</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setShareMenuOpen(false);
                  setExportMenuOpen((v) => !v);
                }}
                className="min-h-[36px] px-3.5 py-1.5 rounded-xl text-xs font-medium bg-[#1F1A14] border border-[#D4AF37]/35 text-[#F4E3AE] hover:border-[#D4AF37] flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                <span>⬇ Export / Save</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setExportMenuOpen(false);
                  setShareMenuOpen((v) => !v);
                }}
                className="min-h-[36px] px-3.5 py-1.5 rounded-xl text-xs font-medium bg-[#1D1813] border border-white/15 text-[#EAE2D3] hover:border-[#D4AF37] flex items-center gap-1.5"
              >
                <Share2 className="w-3.5 h-3.5 text-[#D4AF37]" />
                <span>Share Recording</span>
              </button>
            </div>

            <span className="text-[10px] text-[#9E9484]">
              Your recordings stay on your phone unless you export them.
            </span>
          </div>

          {actionNotice && (
            <div className="text-[11px] text-[#F3DFA0] bg-[#D4AF37]/10 border border-[#D4AF37]/30 rounded-lg px-3 py-2 flex flex-wrap items-center justify-between gap-2">
              <span>{actionNotice}</span>
              {readyDownload && (
                <div className="flex flex-wrap items-center gap-2">
                  <audio controls src={readyDownload.url} className="h-7 max-w-[200px]" />
                  <a
                    href={readyDownload.url}
                    download={readyDownload.filename}
                    className="px-2.5 py-1 rounded bg-[#D4AF37] text-[#0A0A0A] font-semibold text-[11px] flex items-center gap-1"
                  >
                    <Download className="w-3 h-3" />
                    <span>Save {readyDownload.filename}</span>
                  </a>
                </div>
              )}
            </div>
          )}

          {exportMenuOpen && (
            <div className="p-2.5 rounded-xl bg-[#1A1510] border border-[#D4AF37]/40 flex flex-wrap items-center gap-2.5 text-xs">
              <button
                type="button"
                onClick={() => {
                  triggerDownloadWav();
                }}
                className="px-3.5 py-1.5 rounded-lg bg-[#D4AF37] text-[#0A0A0A] font-semibold flex items-center gap-1.5 hover:bg-[#E8C55A]"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export as .WAV</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  void pianoAudioEngine.saveRecordingToIndexedDB(activeRec?.id).then((saved) => {
                    if (saved) {
                      setActionNotice(
                        `Saved "${saved.name}" (.WAV audio cached in IndexedDB) to My Recordings.`
                      );
                    } else {
                      setActionNotice('Tap ● Record and play some notes, then tap ■ Stop to save.');
                    }
                    setExportMenuOpen(false);
                  });
                }}
                className="px-3 py-1.5 rounded-lg bg-[#262018] border border-[#D4AF37]/35 text-[#F4E3AE] hover:border-[#D4AF37]"
              >
                Save to My Recordings
              </button>
              <span className="text-[11px] text-[#B8AC99]">
                WAV is best quality, convert to MP3 in any app
              </span>
            </div>
          )}

          {shareMenuOpen && (
            <div className="p-2.5 rounded-xl bg-[#1A1510] border border-[#D4AF37]/40 flex flex-wrap items-center gap-2 text-xs">
              <button
                type="button"
                onClick={() => handleShareAction('whatsapp')}
                className="px-3 py-1.5 rounded-lg bg-[#1A3323] border border-emerald-500/40 text-emerald-200 flex items-center gap-1.5 hover:border-emerald-400"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span>Share via WhatsApp</span>
              </button>
              <button
                type="button"
                onClick={() => handleShareAction('email')}
                className="px-3 py-1.5 rounded-lg bg-[#221D17] border border-white/15 text-[#EAE2D3] flex items-center gap-1.5 hover:border-[#D4AF37]"
              >
                <Mail className="w-3.5 h-3.5 text-[#D4AF37]" />
                <span>Share via Email</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  triggerDownloadWav();
                }}
                className="px-3 py-1.5 rounded-lg bg-[#1D1813] border border-[#D4AF37]/35 text-[#F4E3AE] flex items-center gap-1.5 hover:border-[#D4AF37]"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download File</span>
              </button>
            </div>
          )}

          {/* Saved Recordings List */}
          {snap.recordings.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 pt-1 max-h-24 overflow-y-auto">
              {snap.recordings.map((rec) => {
                const isCurr = snap.activeRecordingId === rec.id;
                const isPlayingThis = isCurr && snap.mode === 'recording' && snap.isPlaying;
                return (
                  <div
                    key={rec.id}
                    className={`rounded-xl px-2.5 py-1.5 border text-[11px] flex items-center gap-2 ${
                      isCurr
                        ? 'bg-[#221A10] border-[#D4AF37]/60 text-[#F5EFE4]'
                        : 'bg-[#191511] border-white/10 text-[#CEC4B4]'
                    }`}
                  >
                    <span className="font-medium">
                      {rec.name} - {formatPianoDuration(rec.durationMs)}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        isPlayingThis
                          ? pianoAudioEngine.pausePreset()
                          : pianoAudioEngine.playRecording(rec.id)
                      }
                      className="px-2 py-0.5 rounded bg-[#D4AF37] text-[#0A0A0A] font-semibold"
                    >
                      {isPlayingThis ? 'Pause' : 'Play'}
                    </button>
                    <button
                      type="button"
                      onClick={() => triggerDownloadWav(rec.id)}
                      className="px-2 py-0.5 rounded bg-[#262018] border border-[#D4AF37]/35 text-[#F4E3AE]"
                    >
                      Export
                    </button>
                    <button
                      type="button"
                      onClick={() => pianoAudioEngine.deleteRecording(rec.id)}
                      className="p-1 text-[#9E9484] hover:text-rose-400"
                      aria-label={`Delete ${rec.name}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Octave Jump + Next Note Coach Banner */}
        <div className="px-4 sm:px-6 py-2 bg-[#120F0C] border-b border-white/5 flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <div className="flex items-center gap-1 overflow-x-auto">
            <span className="text-[#9E9484] mr-1">Octaves:</span>
            {[
              { label: 'A0', midi: 21 },
              { label: 'C2', midi: 36 },
              { label: 'C3', midi: 48 },
              { label: 'C4 (Middle)', midi: 60 },
              { label: 'C5', midi: 72 },
              { label: 'C6', midi: 84 },
              { label: 'C7', midi: 96 },
            ].map((oct) => (
              <button
                key={oct.label}
                type="button"
                onClick={() => jumpToMidi(oct.midi)}
                className="px-2 py-1 rounded-lg bg-[#1C1712] border border-white/10 text-[#EAE2D3] hover:border-[#D4AF37] hover:text-[#D4AF37] transition whitespace-nowrap"
              >
                {oct.label}
              </button>
            ))}
          </div>

          {isSequencePlaying && nextKeyMeta && (
            <div className="flex items-center gap-2 px-3 py-1 rounded-xl bg-[#D4AF37]/15 border border-[#D4AF37]/45 text-[#F4E3AE]">
              <Sparkles className="w-3.5 h-3.5 text-[#D4AF37]" />
              <span>
                Playing <strong>{snap.songTitle}</strong>
                {annotationsOn ? (
                  <>
                    {' '}
                    · Next Key: <strong className="text-[#F3DFA0] text-xs">{nextKeyMeta.fullName}</strong>
                  </>
                ) : null}
              </span>
            </div>
          )}
        </div>

        {/* Scrollable Full 88-Key Keyboard */}
        <div className="p-3 sm:p-4 bg-[#090705] flex-1 flex flex-col justify-center">
          <div className="rounded-xl border border-[#D4AF37]/35 bg-[#0E0B08] p-2 sm:p-3 shadow-inner">
            <div
              ref={scrollRef}
              className="overflow-x-auto pb-2 select-none touch-pan-x"
            >
              <div
                className="relative h-48 sm:h-56"
                style={{ width: `${totalWidthPx}px` }}
              >
                {/* 52 White Keys */}
                {whiteKeys.map(({ meta, leftPx }) => {
                  const isActive = snap.activeMidis.includes(meta.midi);
                  const isNext = isSequencePlaying && snap.nextMidi === meta.midi;

                  return (
                    <button
                      key={meta.midi}
                      type="button"
                      onPointerDown={(e) => {
                        e.preventDefault();
                        pianoAudioEngine.playNote(meta.midi);
                      }}
                      style={{ left: `${leftPx}px`, width: `${WHITE_KEY_W - 2}px` }}
                      className={`absolute top-0 bottom-0 rounded-b-lg border transition-all duration-75 flex flex-col justify-end items-center pb-2.5 cursor-pointer ${
                        isActive
                          ? 'bg-gradient-to-b from-[#F5E199] to-[#D4AF37] border-[#FFF3C4] shadow-[0_0_18px_rgba(212,175,55,0.85)] translate-y-[2px]'
                          : isNext
                          ? 'bg-gradient-to-b from-[#FFF6D6] to-[#E9C860] border-[#D4AF37] ring-2 ring-[#F3DFA0] shadow-[0_0_16px_rgba(212,175,55,0.75)]'
                          : 'bg-gradient-to-b from-[#FAF7F0] to-[#EAE2D3] border-[#3A3026]/40 hover:from-[#FFFDF8] hover:to-[#F3E9D2]'
                      }`}
                      aria-label={`Piano key ${meta.fullName}`}
                    >
                      {annotationsOn && (
                        <span
                          className={`leading-none select-none pointer-events-none transition-all ${
                            isNext
                              ? 'text-sm sm:text-base font-extrabold text-[#120D05] scale-110'
                              : isActive
                              ? 'text-xs font-bold text-[#120D05]'
                              : meta.noteLetter === 'C'
                              ? 'text-xs font-bold text-[#8B6512]'
                              : 'text-[11px] font-semibold text-[#55483A]'
                          }`}
                        >
                          {meta.labelForKey}
                        </span>
                      )}
                    </button>
                  );
                })}

                {/* 36 Black Keys */}
                {blackKeys.map(({ meta, leftPx }) => {
                  const isActive = snap.activeMidis.includes(meta.midi);
                  const isNext = isSequencePlaying && snap.nextMidi === meta.midi;

                  return (
                    <button
                      key={meta.midi}
                      type="button"
                      onPointerDown={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        pianoAudioEngine.playNote(meta.midi);
                      }}
                      style={{ left: `${leftPx}px`, width: '26px' }}
                      className={`absolute top-0 h-28 sm:h-32 z-10 rounded-b-md border transition-all duration-75 flex flex-col justify-end items-center pb-2 cursor-pointer ${
                        isActive
                          ? 'bg-gradient-to-b from-[#E8C55A] to-[#B5891C] border-[#FFF3C4] shadow-[0_0_16px_rgba(212,175,55,0.9)] translate-y-[2px]'
                          : isNext
                          ? 'bg-gradient-to-b from-[#D4AF37] to-[#8C6814] border-[#F3DFA0] ring-2 ring-[#F3DFA0] shadow-[0_0_16px_rgba(212,175,55,0.85)]'
                          : 'bg-gradient-to-b from-[#262320] via-[#12100E] to-[#080706] border-black shadow-lg hover:from-[#36302A]'
                      }`}
                      aria-label={`Piano key ${meta.fullName}`}
                    >
                      {annotationsOn && (
                        <span
                          className={`leading-none select-none pointer-events-none transition-all ${
                            isNext
                              ? 'text-[11px] font-extrabold text-[#FFF9E6] scale-110'
                              : isActive
                              ? 'text-[10px] font-bold text-[#0A0805]'
                              : 'text-[9px] font-semibold text-[#D4AF37]'
                          }`}
                        >
                          {meta.noteLetter}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <p className="text-[11px] text-[#9E9484] text-center mt-2">
            Range: A0 (lowest) to C8 (highest) · Scroll horizontally or tap an Octave above to reach all 88 keys
          </p>
        </div>
      </div>
    </div>
  );
};
