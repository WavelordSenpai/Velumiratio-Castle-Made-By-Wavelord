import React, { useEffect, useRef, useState } from 'react';
import {
  Music2,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Sparkles,
  Square,
  Trash2,
  Upload,
  Volume2,
  X,
} from 'lucide-react';
import { statueAudioEngine, type StatueAudioSnapshot } from '../utils/statueAudio';

interface ViolinStatuePanelProps {
  open: boolean;
  onClose: () => void;
}

export const ViolinStatuePanel: React.FC<ViolinStatuePanelProps> = ({ open, onClose }) => {
  const [snap, setSnap] = useState<StatueAudioSnapshot>(() => statueAudioEngine.getSnapshot());
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    return statueAudioEngine.subscribe(setSnap);
  }, []);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5">
      <div className="w-full max-w-2xl max-h-[90vh] bg-[#120F0C] border border-[#D4AF37]/45 rounded-2xl shadow-2xl overflow-hidden flex flex-col">
        {/* Header */}
        <div className="px-5 py-4 bg-[#0B0907] border-b border-[#D4AF37]/25 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              className={`w-10 h-10 rounded-xl border flex items-center justify-center transition ${
                snap.isPlaying
                  ? 'bg-[#D4AF37]/25 border-[#F3DFA0] text-[#F3DFA0] shadow-[0_0_16px_rgba(212,175,55,0.45)]'
                  : 'bg-[#D4AF37]/15 border-[#D4AF37]/40 text-[#D4AF37]'
              }`}
            >
              <Music2 className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-serif-display text-lg sm:text-xl text-[#F5EFE4] tracking-wide">
                The Violin Statue
              </h2>
              <p className="text-[11px] text-[#A99E8D]">
                Carrara Marble Muse · Debussy, Tchaikovsky, Paganini, Beethoven, Mozart, Bach, Vivaldi &amp; Your MP3s
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#1D1813] border border-white/15 text-[#EAE2D3] hover:border-[#D4AF37] text-xs font-medium flex items-center gap-1"
          >
            <X className="w-4 h-4" />
            <span>Close</span>
          </button>
        </div>

        {/* Now Playing & Primary Actions */}
        <div className="p-5 space-y-4 overflow-y-auto">
          <div className="bg-[#18130F] border border-[#D4AF37]/30 rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[10px] uppercase tracking-widest text-[#D4AF37] font-semibold">
                  {snap.isPlaying ? 'Statue & Violin Glowing · Playing' : 'Ready to Perform'}
                </p>
                <p className="text-sm sm:text-base font-medium text-[#F5EFE4] truncate mt-0.5">
                  {snap.currentTrack.title}
                </p>
                <p className="text-xs text-[#9E9484] truncate">{snap.currentTrack.composer}</p>
              </div>
              {snap.isPlaying && (
                <Sparkles className="w-5 h-5 text-[#D4AF37] animate-pulse shrink-0" />
              )}
            </div>

            {snap.errorNotice && (
              <p className="text-xs text-amber-300 bg-amber-950/40 border border-amber-500/30 rounded-lg px-3 py-2">
                {snap.errorNotice}
              </p>
            )}

            {/* Main Action Buttons */}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => statueAudioEngine.playClassical()}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-[#D4AF37] text-[#0A0A0A] font-semibold text-xs flex items-center gap-1.5 hover:bg-[#E8C55A] transition"
              >
                <Play className="w-4 h-4" />
                <span>Play Classical</span>
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#241C14] border border-[#D4AF37]/45 text-[#F4E3AE] font-medium text-xs flex items-center gap-1.5 hover:border-[#D4AF37] transition"
              >
                <Upload className="w-4 h-4" />
                <span>Upload Your Own MP3</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="audio/*,.mp3,.wav,.m4a,.ogg"
                multiple
                className="hidden"
                onChange={(e) => {
                  void statueAudioEngine.addUploadedFiles(e.target.files);
                  e.target.value = '';
                }}
              />

              <button
                type="button"
                onClick={() => statueAudioEngine.stop()}
                className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#1D1813] border border-white/15 text-[#EAE2D3] hover:border-[#D4AF37] text-xs font-medium flex items-center gap-1.5"
              >
                <Square className="w-3.5 h-3.5" />
                <span>Stop</span>
              </button>
            </div>

            {/* Transport + Volume Slider */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/10">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => statueAudioEngine.prev()}
                  className="min-h-[36px] min-w-[36px] rounded-xl bg-[#1D1813] border border-white/15 text-[#EAE2D3] hover:border-[#D4AF37] flex items-center justify-center"
                  aria-label="Previous track"
                >
                  <SkipBack className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => statueAudioEngine.togglePlay()}
                  className="min-h-[36px] px-3.5 rounded-xl bg-[#D4AF37]/20 border border-[#D4AF37]/50 text-[#F4E3AE] hover:bg-[#D4AF37] hover:text-[#0A0A0A] text-xs font-semibold flex items-center gap-1.5 transition"
                >
                  {snap.isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                  <span>{snap.isPlaying ? 'Pause' : 'Play'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => statueAudioEngine.next()}
                  className="min-h-[36px] min-w-[36px] rounded-xl bg-[#1D1813] border border-white/15 text-[#EAE2D3] hover:border-[#D4AF37] flex items-center justify-center"
                  aria-label="Next track"
                >
                  <SkipForward className="w-4 h-4" />
                </button>
              </div>

              <div className="flex items-center gap-2">
                <Volume2 className="w-4 h-4 text-[#D4AF37]" />
                <span className="text-[11px] text-[#CEC4B4]">Volume</span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.02}
                  value={snap.volume}
                  onChange={(e) => statueAudioEngine.setVolume(parseFloat(e.target.value))}
                  className="w-28 accent-[#D4AF37] cursor-pointer"
                  aria-label="Statue volume"
                />
                <span className="text-[11px] text-[#D4AF37] w-8 text-right">
                  {Math.round(snap.volume * 100)}%
                </span>
              </div>
            </div>
          </div>

          {/* My Statue Playlist */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="text-xs uppercase tracking-widest text-[#D4AF37] font-semibold">
                My Statue Playlist ({snap.playlist.length})
              </h3>
              <span className="text-[11px] text-[#9E9484]">
                Uploaded MP3/WAV tracks are saved locally
              </span>
            </div>

            <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
              {snap.playlist.map((track) => {
                const isCurrent = snap.currentTrack.id === track.id;
                return (
                  <div
                    key={track.id}
                    className={`rounded-xl px-3.5 py-2.5 border flex items-center justify-between gap-3 transition ${
                      isCurrent
                        ? 'bg-[#221A10] border-[#D4AF37]/60'
                        : 'bg-[#17130F] border-white/10 hover:border-[#D4AF37]/35'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        if (isCurrent && snap.isPlaying) {
                          statueAudioEngine.pause();
                        } else {
                          statueAudioEngine.playTrack(track.id);
                        }
                      }}
                      className="flex items-center gap-3 min-w-0 flex-1 text-left"
                    >
                      <span
                        className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                          isCurrent && snap.isPlaying
                            ? 'bg-[#D4AF37] text-[#0A0A0A]'
                            : 'bg-[#241E17] text-[#D4AF37]'
                        }`}
                      >
                        {isCurrent && snap.isPlaying ? (
                          <Pause className="w-4 h-4" />
                        ) : (
                          <Play className="w-4 h-4" />
                        )}
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs sm:text-sm font-medium text-[#F5EFE4] truncate">
                          {track.title}
                        </p>
                        <p className="text-[11px] text-[#9E9484] truncate">
                          {track.composer}
                          {track.kind === 'uploaded-audio'
                            ? ' · Uploaded File'
                            : track.kind === 'bundled-audio'
                            ? ' · Classical Studio MP3'
                            : ' · Pre-Loaded Classical'}
                        </p>
                      </div>
                    </button>

                    {(track.kind === 'uploaded-audio' || snap.playlist.length > 1) && (
                      <button
                        type="button"
                        onClick={() => statueAudioEngine.deleteTrack(track.id)}
                        className="p-2 rounded-lg text-[#9E9484] hover:text-rose-400 hover:bg-white/5 transition"
                        aria-label={`Delete ${track.title}`}
                        title="Remove from Statue Playlist"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
