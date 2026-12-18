import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Disc3,
  ImagePlus,
  Loader2,
  Minimize2,
  Music2,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Search,
  SkipBack,
  SkipForward,
  Trash2,
  Tv,
  Upload,
  Volume2,
  X,
} from 'lucide-react';
import type { MusicTrack, YouTubeSearchResult } from '../types';
import { addDebugLog } from '../utils/errorLogger';

interface GramophonePanelProps {
  open: boolean;
  onClose: () => void;
  playlist: MusicTrack[];
  currentTrack: MusicTrack | null;
  isPlaying: boolean;
  volume: number;
  moodGallery: string[];
  onPlayTrack: (track: MusicTrack) => void;
  onTogglePlay: () => void;
  onSyncPlayingState?: (playing: boolean) => void;
  onNext: () => void;
  onPrev: () => void;
  onVolumeChange: (v: number) => void;
  onAddTracks: (tracks: MusicTrack[]) => void;
  onDeleteTrack: (id: string) => void;
  onAddMoodPictures: (urls: string[]) => void;
}

interface YTPlayerInstance {
  loadVideoById: (videoId: string) => void;
  cueVideoById: (videoId: string) => void;
  playVideo: () => void;
  pauseVideo: () => void;
  setVolume: (vol: number) => void;
  getPlayerState?: () => number;
  destroy: () => void;
}

interface YTGlobal {
  Player: new (
    el: HTMLElement | string,
    opts: {
      width?: string | number;
      height?: string | number;
      videoId: string;
      host?: string;
      playerVars?: Record<string, string | number>;
      events?: {
        onReady?: (e: { target: YTPlayerInstance }) => void;
        onStateChange?: (e: { data: number; target: YTPlayerInstance }) => void;
        onError?: (e: { data: number; target: YTPlayerInstance }) => void;
      };
    }
  ) => YTPlayerInstance;
  PlayerState?: {
    ENDED: number;
    PLAYING: number;
    PAUSED: number;
    BUFFERING: number;
    CUED: number;
  };
}

let ytApiPromise: Promise<YTGlobal | null> | null = null;

function loadYouTubeIframeAPI(): Promise<YTGlobal | null> {
  if (typeof window === 'undefined') return Promise.resolve(null);
  const win = window as unknown as {
    YT?: YTGlobal;
    onYouTubeIframeAPIReady?: () => void;
  };
  if (win.YT?.Player) return Promise.resolve(win.YT);
  if (ytApiPromise) return ytApiPromise;

  ytApiPromise = new Promise<YTGlobal | null>((resolve) => {
    let settled = false;
    const finish = (val: YTGlobal | null) => {
      if (settled) return;
      settled = true;
      if (!val) {
        ytApiPromise = null;
      }
      resolve(val);
    };

    const prevReady = win.onYouTubeIframeAPIReady;
    win.onYouTubeIframeAPIReady = () => {
      if (typeof prevReady === 'function') prevReady();
      finish(win.YT ?? null);
    };

    if (!document.querySelector('script[src*="youtube.com/iframe_api"]')) {
      const tag = document.createElement('script');
      tag.src = 'https://www.youtube.com/iframe_api';
      tag.async = true;
      tag.onerror = () => finish(null);
      document.head.appendChild(tag);
    }

    // Fallback timeout so we never hang if iframe_api is blocked
    window.setTimeout(() => {
      finish(win.YT?.Player ? win.YT : null);
    }, 4000);
  });

  return ytApiPromise;
}

export function extractYouTubeId(input: string): string | null {
  const trimmed = input.trim();
  const regExp =
    /(?:youtube\.com\/(?:.*[?&]v=|(?:embed|shorts|live|v)\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/;
  const match = trimmed.match(regExp);
  if (match) return match[1];
  if (/^[A-Za-z0-9_-]{11}$/.test(trimmed)) return trimmed;
  return null;
}

const FALLBACK_YT_SUGGESTIONS: YouTubeSearchResult[] = [
  {
    videoId: '9E6b3swbnWg',
    title: 'Chopin — Nocturne Op. 9 No. 2 (Classic Study Vinyl)',
    channel: 'Classical Archive',
    duration: '4:31',
    thumbnail: 'https://i.ytimg.com/vi/9E6b3swbnWg/hqdefault.jpg',
  },
  {
    videoId: '4Tr0otuiQuU',
    title: 'Beethoven — Moonlight Sonata (Full)',
    channel: 'Classical Archive',
    duration: '15:00',
    thumbnail: 'https://i.ytimg.com/vi/4Tr0otuiQuU/hqdefault.jpg',
  },
  {
    videoId: 'jfKfPfyJRdk',
    title: 'Lofi Hip Hop Radio — Beats to Relax / Study To',
    channel: 'Lofi Girl',
    duration: 'LIVE',
    thumbnail: 'https://i.ytimg.com/vi/jfKfPfyJRdk/hqdefault.jpg',
  },
  {
    videoId: 'cBuEa4L4z-Q',
    title: 'Dark Academia Classical Instrumental Ambience',
    channel: 'Gothic Library Ambience',
    duration: '1:02:14',
    thumbnail: 'https://i.ytimg.com/vi/cBuEa4L4z-Q/hqdefault.jpg',
  },
];

function scoreEmbedFriendly(title: string): number {
  const lower = title.toLowerCase();
  let score = 0;
  if (lower.includes('lyrics') || lower.includes('lyric')) score += 3;
  if (lower.includes('audio')) score += 3;
  if (lower.includes('topic')) score += 2;
  if (lower.includes('instrumental') || lower.includes('acoustic')) score += 2;
  if (lower.includes('official music video')) score -= 2;
  return score;
}

export const GramophonePanel: React.FC<GramophonePanelProps> = ({
  open,
  onClose,
  playlist,
  currentTrack,
  isPlaying,
  volume,
  moodGallery,
  onPlayTrack,
  onTogglePlay,
  onSyncPlayingState,
  onNext,
  onPrev,
  onVolumeChange,
  onAddTracks,
  onDeleteTrack,
  onAddMoodPictures,
}) => {
  const [ytQuery, setYtQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [searchResults, setSearchResults] = useState<YouTubeSearchResult[]>(FALLBACK_YT_SUGGESTIONS);
  const [searchMessage, setSearchMessage] = useState<string | null>(null);
  const [playerNotice, setPlayerNotice] = useState<string | null>(null);
  const [showFloatingMiniVideo, setShowFloatingMiniVideo] = useState(true);
  const [useDirectIframeFallback, setUseDirectIframeFallback] = useState(false);

  const playerSlotRef = useRef<HTMLDivElement>(null);
  const ytPlayerRef = useRef<YTPlayerInstance | null>(null);
  const playerReadyRef = useRef(false);
  const loadedVideoIdRef = useRef<string | null>(null);
  const blockedIdsRef = useRef<Set<string>>(new Set());
  const retryCountRef = useRef(0);

  const activeYoutubeId =
    currentTrack?.kind === 'youtube' ? currentTrack.youtubeId || '9E6b3swbnWg' : null;

  const isPlayingRef = useRef(isPlaying);
  isPlayingRef.current = isPlaying;
  const volumeRef = useRef(volume);
  volumeRef.current = volume;
  const currentTrackRef = useRef(currentTrack);
  currentTrackRef.current = currentTrack;
  const searchResultsRef = useRef(searchResults);
  searchResultsRef.current = searchResults;

  const callbacksRef = useRef({
    onNext,
    onPlayTrack,
    onAddTracks,
    onSyncPlayingState,
  });
  callbacksRef.current = { onNext, onPlayTrack, onAddTracks, onSyncPlayingState };

  const toTrack = (item: YouTubeSearchResult): MusicTrack => ({
    id: `yt-${item.videoId}-${Date.now()}`,
    title: item.title,
    artist: item.channel,
    kind: 'youtube',
    youtubeId: item.videoId,
    coverUrl: item.thumbnail,
  });

  const switchToPlayableFallback = useCallback(async (failedId: string, reasonCode?: number) => {
    blockedIdsRef.current.add(failedId);
    if (retryCountRef.current >= 3) {
      setPlayerNotice(
        'This video owner restricted external embedding. Search for a "(Lyrics)" or "(Audio)" version below to play right inside the app.'
      );
      return;
    }
    retryCountRef.current += 1;

    const curr = currentTrackRef.current;
    const baseTitle = (curr?.title || ytQuery || '')
      .replace(/\(Official.*?\)|\[Official.*?\]/gi, '')
      .trim();

    setPlayerNotice(
      `Stream unavailable in embed (${reasonCode ?? 'blocked'}) — finding a playable in-app version...`
    );
    addDebugLog('warn', 'Gramophone', `YouTube embed fallback triggered for ${failedId}`);

    // 1. Check existing search results for an unblocked lyric/audio candidate
    const localCandidates = searchResultsRef.current
      .filter((r) => !blockedIdsRef.current.has(r.videoId))
      .sort((a, b) => scoreEmbedFriendly(b.title) - scoreEmbedFriendly(a.title));

    if (localCandidates.length > 0 && retryCountRef.current === 1 && baseTitle) {
      // If local candidate matches song keywords, try it first
      const kw = baseTitle.split(/\s+/).slice(0, 2).join(' ').toLowerCase();
      const matchingLocal = localCandidates.find((c) => c.title.toLowerCase().includes(kw));
      if (matchingLocal) {
        const nextTrack = toTrack(matchingLocal);
        callbacksRef.current.onAddTracks([nextTrack]);
        callbacksRef.current.onPlayTrack(nextTrack);
        setPlayerNotice(`Switched to in-app playable stream: ${matchingLocal.title}`);
        return;
      }
    }

    // 2. Otherwise search specifically for "<song> lyrics audio"
    if (baseTitle) {
      try {
        const q = `${baseTitle} lyrics audio`;
        const res = await fetch(`/api/youtube/search?q=${encodeURIComponent(q)}`);
        if (res.ok) {
          const data = await res.json();
          const list: YouTubeSearchResult[] = Array.isArray(data.results) ? data.results : [];
          const fresh = list
            .filter((r) => !blockedIdsRef.current.has(r.videoId))
            .sort((a, b) => scoreEmbedFriendly(b.title) - scoreEmbedFriendly(a.title));
          if (fresh.length > 0) {
            setSearchResults(fresh);
            const nextTrack = toTrack(fresh[0]);
            callbacksRef.current.onAddTracks([nextTrack]);
            callbacksRef.current.onPlayTrack(nextTrack);
            setPlayerNotice(`Playing in-app stream: ${fresh[0].title}`);
            return;
          }
        }
      } catch {
        // Fall through
      }
    }

    setPlayerNotice(
      'Could not auto-find an embeddable mirror. Try tapping a "(Lyrics)" or "(Audio)" result below.'
    );
  }, [ytQuery]);

  // Reset retry count when user manually picks a new non-fallback track
  useEffect(() => {
    if (activeYoutubeId && !blockedIdsRef.current.has(activeYoutubeId)) {
      retryCountRef.current = 0;
    }
  }, [activeYoutubeId]);

  // Mount & maintain persistent YouTube IFrame API player inside playerSlotRef
  useEffect(() => {
    if (!activeYoutubeId) {
      if (ytPlayerRef.current) {
        try {
          ytPlayerRef.current.destroy();
        } catch {
          // Ignore
        }
        ytPlayerRef.current = null;
        playerReadyRef.current = false;
        loadedVideoIdRef.current = null;
      }
      return;
    }

    let cancelled = false;

    const initOrUpdatePlayer = async () => {
      const YT = await loadYouTubeIframeAPI();
      if (cancelled) return;

      if (!YT?.Player) {
        setUseDirectIframeFallback(true);
        return;
      }

      setUseDirectIframeFallback(false);

      if (ytPlayerRef.current && playerReadyRef.current) {
        if (loadedVideoIdRef.current !== activeYoutubeId) {
          loadedVideoIdRef.current = activeYoutubeId;
          try {
            if (isPlayingRef.current) {
              ytPlayerRef.current.loadVideoById(activeYoutubeId);
            } else {
              ytPlayerRef.current.cueVideoById(activeYoutubeId);
            }
          } catch {
            setUseDirectIframeFallback(true);
          }
        }
        return;
      }

      const slot = playerSlotRef.current;
      if (!slot) return;
      slot.innerHTML = '';
      const targetDiv = document.createElement('div');
      targetDiv.style.width = '100%';
      targetDiv.style.height = '100%';
      slot.appendChild(targetDiv);

      loadedVideoIdRef.current = activeYoutubeId;
      playerReadyRef.current = false;

      try {
        ytPlayerRef.current = new YT.Player(targetDiv, {
          width: '100%',
          height: '100%',
          videoId: activeYoutubeId,
          playerVars: {
            autoplay: isPlayingRef.current ? 1 : 0,
            playsinline: 1,
            rel: 0,
            modestbranding: 1,
            enablejsapi: 1,
            origin: window.location.origin,
          },
          events: {
            onReady: (ev) => {
              if (cancelled) return;
              playerReadyRef.current = true;
              try {
                ev.target.setVolume(Math.round(volumeRef.current * 100));
                if (isPlayingRef.current) {
                  ev.target.playVideo();
                }
              } catch {
                // Ignore
              }
            },
            onStateChange: (ev) => {
              if (cancelled) return;
              // 0 = ENDED, 1 = PLAYING, 2 = PAUSED
              if (ev.data === 0) {
                callbacksRef.current.onNext();
              } else if (ev.data === 1) {
                setPlayerNotice(null);
                callbacksRef.current.onSyncPlayingState?.(true);
              } else if (ev.data === 2) {
                callbacksRef.current.onSyncPlayingState?.(false);
              }
            },
            onError: (ev) => {
              if (cancelled) return;
              // 101 / 150 / 153 = Owner disabled embedding, 100 = not found, 2 = bad ID
              void switchToPlayableFallback(
                loadedVideoIdRef.current || activeYoutubeId,
                ev.data
              );
            },
          },
        });
      } catch {
        setUseDirectIframeFallback(true);
      }
    };

    void initOrUpdatePlayer();

    return () => {
      cancelled = true;
    };
  }, [activeYoutubeId, switchToPlayableFallback]);

  // Destroy player cleanly only when component unmounts completely
  useEffect(() => {
    return () => {
      if (ytPlayerRef.current) {
        try {
          ytPlayerRef.current.destroy();
        } catch {
          // Ignore
        }
        ytPlayerRef.current = null;
      }
    };
  }, []);

  // Sync Play/Pause without destroying or reloading iframe
  useEffect(() => {
    const p = ytPlayerRef.current;
    if (!p || !playerReadyRef.current || !activeYoutubeId) return;
    try {
      if (isPlaying) {
        p.playVideo();
      } else {
        p.pauseVideo();
      }
    } catch {
      // Ignore
    }
  }, [isPlaying, activeYoutubeId]);

  // Sync Volume Slider directly to YouTube Player
  useEffect(() => {
    const p = ytPlayerRef.current;
    if (!p || !playerReadyRef.current) return;
    try {
      p.setVolume(Math.round(volume * 100));
    } catch {
      // Ignore
    }
  }, [volume]);

  const runYouTubeQuery = async (queryText: string) => {
    const q = queryText.trim();
    if (!q) return;

    const directId = extractYouTubeId(q);
    if (directId) {
      blockedIdsRef.current.delete(directId);
      const track: MusicTrack = {
        id: `yt-${directId}-${Date.now()}`,
        title: `YouTube Video (${directId})`,
        artist: 'YouTube Stream',
        kind: 'youtube',
        youtubeId: directId,
      };
      setPlayerNotice(null);
      onAddTracks([track]);
      onPlayTrack(track);
      setShowFloatingMiniVideo(true);
      setYtQuery('');
      return;
    }

    setSearching(true);
    setSearchMessage(null);
    try {
      const res = await fetch(`/api/youtube/search?q=${encodeURIComponent(q)}`);
      if (!res.ok) throw new Error('Search unavailable');
      const data = await res.json();
      const list: YouTubeSearchResult[] = Array.isArray(data.results) ? data.results : [];
      if (list.length > 0) {
        setSearchResults(
          list.map((item) => ({
            ...item,
            thumbnail: item.thumbnail?.startsWith('//')
              ? `https:${item.thumbnail}`
              : item.thumbnail || `https://i.ytimg.com/vi/${item.videoId}/hqdefault.jpg`,
          }))
        );
      } else {
        setSearchMessage(
          `No results matched "${q}". Try adding "lyrics" or paste any YouTube link.`
        );
      }
    } catch {
      setSearchMessage(
        'Could not reach live YouTube search right now. Paste any YouTube link or choose a track below.'
      );
    } finally {
      setSearching(false);
    }
  };

  const handleYouTubeSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    await runYouTubeQuery(ytQuery);
  };

  const handleAudioUpload = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const added: MusicTrack[] = Array.from(files).map((f) => ({
      id: `audio-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title: f.name.replace(/\.[^.]+$/, ''),
      artist: 'Uploaded File',
      kind: 'audio',
      audioUrl: URL.createObjectURL(f),
    }));
    onAddTracks(added);
    if (!currentTrack && added[0]) {
      onPlayTrack(added[0]);
    }
  };

  const handlePictureUpload = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const urls = Array.from(files).map((f) => URL.createObjectURL(f));
    onAddMoodPictures(urls);
  };

  const shouldShowMiniBox = Boolean(!open && activeYoutubeId && isPlaying && showFloatingMiniVideo);
  const keepAliveHidden = Boolean(!open && activeYoutubeId && !shouldShowMiniBox);

  // If neither modal open nor any YouTube track active, render nothing
  if (!open && !activeYoutubeId) {
    return null;
  }

  return (
    <div
      className={
        open
          ? 'fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-2 sm:p-5 overflow-y-auto'
          : shouldShowMiniBox
          ? 'pointer-events-none fixed bottom-20 right-2.5 sm:right-4 z-40'
          : 'fixed -left-[9999px] -top-[9999px] w-4 h-4 opacity-0 pointer-events-none overflow-hidden'
      }
    >
      <div
        className={
          open
            ? 'w-full max-w-4xl bg-[#110E0B] border border-[#D4AF37]/45 rounded-2xl shadow-2xl overflow-hidden my-auto'
            : shouldShowMiniBox
            ? 'pointer-events-auto w-44 sm:w-60 bg-[#110E0B] border border-[#D4AF37]/50 rounded-xl shadow-2xl overflow-hidden'
            : 'w-4 h-4'
        }
      >
        {/* Modal Header */}
        {open && (
          <div className="flex items-center justify-between gap-2 px-4 sm:px-5 py-3.5 border-b border-[#D4AF37]/25 bg-[#0C0A08]">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-full bg-[#1C1610] border border-[#D4AF37]/45 flex items-center justify-center shrink-0">
                <Disc3 className={`w-4 h-4 text-[#D4AF37] ${isPlaying ? 'animate-spin' : ''}`} />
              </div>
              <div className="min-w-0">
                <h2 className="font-serif-display text-xl sm:text-2xl text-[#F5EFE4] font-semibold truncate">
                  The Castle Gramophone
                </h2>
                <p className="text-[11px] sm:text-xs text-[#A99E8D] truncate">
                  Search &amp; play YouTube directly inside the app, or spin uploaded MP3/WAV tracks.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[38px] px-2.5 sm:px-3 py-1.5 rounded-xl bg-[#1D1813] border border-[#D4AF37]/30 text-[11px] sm:text-xs text-[#EBD078] flex items-center gap-1 hover:border-[#D4AF37]"
              >
                <Minimize2 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Keep Playing &amp; Minimize</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                className="min-h-[38px] min-w-[38px] rounded-xl bg-[#1D1813] border border-white/15 text-[#EAE2D3] flex items-center justify-center"
                aria-label="Close Gramophone"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* Compact PiP Header when Minimized */}
        {shouldShowMiniBox && (
          <div className="flex items-center justify-between px-2 py-1 bg-[#0C0A08] border-b border-[#D4AF37]/25 text-[10px] text-[#EBD078]">
            <span className="truncate pr-2">{currentTrack?.title}</span>
            <button
              type="button"
              onClick={() => setShowFloatingMiniVideo(false)}
              className="text-[#A99E8D] hover:text-white shrink-0"
              aria-label="Hide mini video (keep music playing)"
              title="Hide corner video & keep music playing"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
        )}

        <div className={open ? 'p-4 sm:p-5 space-y-4 max-h-[82vh] overflow-y-auto' : ''}>
          {/* PERSISTENT IN-APP YOUTUBE PLAYER (Never unmounts on pause or minimize!) */}
          {activeYoutubeId && (
            <div className={open ? 'w-full space-y-1.5' : 'w-full'}>
              <div
                className={
                  open
                    ? 'w-full aspect-video max-h-[340px] rounded-xl overflow-hidden border border-[#D4AF37]/40 bg-black mx-auto relative'
                    : keepAliveHidden
                    ? 'w-4 h-4 bg-black'
                    : 'w-full aspect-video bg-black relative'
                }
              >
                {useDirectIframeFallback ? (
                  <iframe
                    key={activeYoutubeId}
                    title={currentTrack?.title || 'Castle Gramophone YouTube Frame'}
                    src={`https://www.youtube.com/embed/${activeYoutubeId}?autoplay=${
                      isPlaying ? 1 : 0
                    }&playsinline=1&rel=0&modestbranding=1&enablejsapi=1${
                      typeof window !== 'undefined'
                        ? `&origin=${encodeURIComponent(window.location.origin)}`
                        : ''
                    }`}
                    referrerPolicy="strict-origin-when-cross-origin"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                    allowFullScreen
                    className="w-full h-full border-0"
                  />
                ) : (
                  <div ref={playerSlotRef} className="w-full h-full" />
                )}
              </div>

              {open && (
                <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-[10px] text-[#A99E8D]">
                  <span className="truncate max-w-[65%]">
                    In-App Player: <strong className="text-[#EBD078]">{currentTrack?.title}</strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => void switchToPlayableFallback(activeYoutubeId)}
                    className="text-[#D4AF37] hover:underline flex items-center gap-1 shrink-0"
                  >
                    <RefreshCw className="w-3 h-3" />
                    <span>Switch to Lyric / Audio Version</span>
                  </button>
                </div>
              )}

              {open && playerNotice && (
                <div className="px-3 py-1.5 rounded-lg bg-[#1C1610] border border-[#D4AF37]/35 text-[11px] text-[#F3DFA0]">
                  {playerNotice}
                </div>
              )}
            </div>
          )}

          {open && (
            <>
              {/* Placeholder prompt when no YouTube video is active yet */}
              {!activeYoutubeId && (
                <div className="w-full py-6 px-4 rounded-xl border border-dashed border-[#D4AF37]/30 bg-[#0A0908] flex flex-col items-center justify-center text-center gap-2">
                  <Tv className="w-7 h-7 text-[#D4AF37]" />
                  <p className="text-xs text-[#CFC5B6]">
                    Search any song, artist, or paste a YouTube link below — it plays right inside this screen while you explore the 3D Den.
                  </p>
                </div>
              )}

              {/* Search YouTube / Paste Link */}
              <form onSubmit={handleYouTubeSearch} className="space-y-2">
                <label className="block text-xs text-[#D4AF37]">
                  Search YouTube or Paste a YouTube Link
                </label>
                <div className="flex flex-wrap gap-2">
                  <input
                    type="text"
                    value={ytQuery}
                    onChange={(e) => setYtQuery(e.target.value)}
                    placeholder="Type any song, artist, or paste YouTube URL..."
                    className="flex-1 min-w-[200px] min-h-[42px] px-3.5 py-2 rounded-xl bg-[#0A0A0A] border border-white/15 text-xs sm:text-sm text-[#F5EFE4] focus:outline-none focus:border-[#D4AF37]"
                  />
                  <button
                    type="submit"
                    disabled={searching}
                    className="min-h-[42px] px-4 py-2 rounded-xl bg-[#D4AF37] text-[#0A0A0A] font-semibold text-xs flex items-center gap-1.5 hover:bg-[#E7C658] disabled:opacity-60"
                  >
                    {searching ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Search className="w-3.5 h-3.5" />
                    )}
                    <span>{searching ? 'Searching...' : 'Search YouTube'}</span>
                  </button>
                </div>

                {/* Quick Browser-Style Search Chips */}
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                  {[
                    'Chopin Nocturne',
                    'Dark Academia Classical',
                    'Trinidad Jazz Calypso',
                    'Lofi Study Beats',
                    'Edgar Allan Poe Audiobook',
                  ].map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      onClick={() => {
                        setYtQuery(chip);
                        void runYouTubeQuery(chip);
                      }}
                      className="px-2.5 py-1 rounded-full bg-[#1C1712] border border-[#D4AF37]/25 text-[10px] text-[#DFD5C5] hover:border-[#D4AF37] whitespace-nowrap shrink-0"
                    >
                      {chip}
                    </button>
                  ))}
                </div>

                {searchMessage && <p className="text-[11px] text-[#EBD078]">{searchMessage}</p>}
              </form>

              {/* YouTube Browser Results Grid */}
              <div className="space-y-2">
                <p className="text-[11px] uppercase tracking-[0.14em] text-[#D4AF37]">
                  YouTube Results ({searchResults.length})
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-60 overflow-y-auto pr-1">
                  {searchResults.map((vid) => {
                    const isCurrent = currentTrack?.youtubeId === vid.videoId;
                    return (
                      <div
                        key={vid.videoId}
                        className={`flex items-center gap-2.5 p-2 rounded-xl border transition ${
                          isCurrent
                            ? 'bg-[#D4AF37]/15 border-[#D4AF37]'
                            : 'bg-[#171411] border-white/10 hover:border-[#D4AF37]/45'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            blockedIdsRef.current.delete(vid.videoId);
                            const track = toTrack(vid);
                            onAddTracks([track]);
                            onPlayTrack(track);
                            setShowFloatingMiniVideo(true);
                          }}
                          className="relative w-24 aspect-video rounded-lg overflow-hidden bg-black shrink-0"
                        >
                          <img
                            src={vid.thumbnail}
                            alt={vid.title}
                            className="w-full h-full object-cover"
                            referrerPolicy="no-referrer"
                          />
                          {vid.duration && (
                            <span className="absolute bottom-1 right-1 px-1 py-0.5 rounded bg-black/80 text-[9px] font-mono-tabular text-white">
                              {vid.duration}
                            </span>
                          )}
                        </button>

                        <div className="min-w-0 flex-1 space-y-1">
                          <p className="text-xs font-medium text-[#F5EFE4] line-clamp-2 leading-snug">
                            {vid.title}
                          </p>
                          <p className="text-[10px] text-[#9E9484] truncate">{vid.channel}</p>
                          <div className="flex items-center gap-1.5 pt-0.5">
                            <button
                              type="button"
                              onClick={() => {
                                blockedIdsRef.current.delete(vid.videoId);
                                const track = toTrack(vid);
                                onAddTracks([track]);
                                onPlayTrack(track);
                                setShowFloatingMiniVideo(true);
                              }}
                              className="px-2 py-1 rounded-lg bg-[#D4AF37] text-[#0A0A0A] font-semibold text-[10px] flex items-center gap-1"
                            >
                              <Play className="w-2.5 h-2.5" />
                              <span>Play</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => onAddTracks([toTrack(vid)])}
                              className="px-2 py-1 rounded-lg bg-[#221D17] border border-white/10 text-[10px] text-[#EAE2D3] flex items-center gap-1"
                            >
                              <Plus className="w-2.5 h-2.5" />
                              <span>Queue</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Upload Audio + Upload Mood Pictures */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <label className="min-h-[44px] px-3 py-2 rounded-xl bg-[#191511] border border-[#D4AF37]/30 hover:border-[#D4AF37] flex items-center justify-center gap-2 text-xs text-[#EAE2D3] cursor-pointer">
                  <Upload className="w-4 h-4 text-[#D4AF37]" />
                  <span>Upload Audio (MP3 / WAV / M4A)</span>
                  <input
                    type="file"
                    accept="audio/*,.mp3,.wav,.m4a"
                    multiple
                    onChange={(e) => handleAudioUpload(e.target.files)}
                    className="hidden"
                  />
                </label>

                <label className="min-h-[44px] px-3 py-2 rounded-xl bg-[#191511] border border-[#D4AF37]/30 hover:border-[#D4AF37] flex items-center justify-center gap-2 text-xs text-[#EAE2D3] cursor-pointer">
                  <ImagePlus className="w-4 h-4 text-[#D4AF37]" />
                  <span>Upload Cover / Mood Pictures</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    multiple
                    onChange={(e) => handlePictureUpload(e.target.files)}
                    className="hidden"
                  />
                </label>
              </div>

              {/* Active Deck Controls */}
              <div className="bg-[#161310] border border-[#D4AF37]/25 rounded-2xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-11 h-11 rounded-xl bg-[#0A0A0A] border border-[#D4AF37]/35 flex items-center justify-center shrink-0 overflow-hidden">
                    {currentTrack?.coverUrl || moodGallery[0] ? (
                      <img
                        src={currentTrack?.coverUrl || moodGallery[0]}
                        alt="Cover"
                        className="w-full h-full object-cover"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <Music2 className="w-5 h-5 text-[#D4AF37]" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs sm:text-sm font-medium text-[#F5EFE4] truncate">
                      {currentTrack ? currentTrack.title : 'No record spinning — Tap Play on a track'}
                    </p>
                    <p className="text-[11px] text-[#A39A8B] truncate">
                      {currentTrack ? currentTrack.artist : 'Autoplay is OFF by default for mobile'}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={onPrev}
                    className="min-h-[38px] min-w-[38px] rounded-xl bg-[#221D17] border border-white/10 text-[#EAE2D3] flex items-center justify-center"
                    aria-label="Previous track"
                  >
                    <SkipBack className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={onTogglePlay}
                    className="min-h-[38px] px-3.5 rounded-xl bg-[#D4AF37] text-[#0A0A0A] font-semibold text-xs flex items-center gap-1.5"
                  >
                    {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                    <span>{isPlaying ? 'Pause' : 'Play'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={onNext}
                    className="min-h-[38px] min-w-[38px] rounded-xl bg-[#221D17] border border-white/10 text-[#EAE2D3] flex items-center justify-center"
                    aria-label="Next track"
                  >
                    <SkipForward className="w-4 h-4" />
                  </button>

                  <div className="flex items-center gap-1.5 ml-1">
                    <Volume2 className="w-4 h-4 text-[#D4AF37]" />
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={volume}
                      onChange={(e) => onVolumeChange(Number(e.target.value))}
                      className="w-20 accent-[#D4AF37]"
                      aria-label="Volume"
                    />
                  </div>
                </div>
              </div>

              {/* My Playlist */}
              <div className="space-y-2">
                <h3 className="text-xs uppercase tracking-[0.15em] text-[#D4AF37]">
                  My Playlist ({playlist.length})
                </h3>
                <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                  {playlist.map((track) => {
                    const active = currentTrack?.id === track.id;
                    return (
                      <div
                        key={track.id}
                        className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-xs ${
                          active
                            ? 'bg-[#D4AF37]/15 border-[#D4AF37] text-[#F5EFE4]'
                            : 'bg-[#171411] border-white/10 text-[#D0C6B6]'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            if (track.youtubeId) blockedIdsRef.current.delete(track.youtubeId);
                            onPlayTrack(track);
                            setShowFloatingMiniVideo(true);
                          }}
                          className="flex items-center gap-2 text-left min-w-0 flex-1"
                        >
                          <Play className="w-3.5 h-3.5 text-[#D4AF37] shrink-0" />
                          <div className="min-w-0">
                            <p className="font-medium truncate">{track.title}</p>
                            <p className="text-[10px] text-[#9E9484] truncate">
                              {track.artist} · {track.kind === 'youtube' ? 'YouTube Frame' : 'Audio File'}
                            </p>
                          </div>
                        </button>

                        <button
                          type="button"
                          onClick={() => onDeleteTrack(track.id)}
                          className="p-1.5 text-[#9E9484] hover:text-red-400"
                          aria-label="Delete track"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              {moodGallery.length > 0 && (
                <div className="space-y-2">
                  <h3 className="text-xs uppercase tracking-[0.15em] text-[#D4AF37]">
                    Gramophone Mood Board ({moodGallery.length})
                  </h3>
                  <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                    {moodGallery.map((url, idx) => (
                      <img
                        key={idx}
                        src={url}
                        alt={`Mood ${idx + 1}`}
                        className="aspect-square w-full object-cover rounded-xl border border-[#D4AF37]/30"
                      />
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
