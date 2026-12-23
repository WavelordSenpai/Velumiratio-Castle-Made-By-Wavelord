import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Film,
  ListMusic,
  Maximize2,
  Pause,
  Play,
  Search,
  Tv,
  Volume2,
  X,
  Youtube,
} from 'lucide-react';
import type { CarId } from '../utils/carUniversalAudio';

type CinemaTab = 'videos' | 'youtube' | 'playlist';

interface CarCinemaPanelProps {
  carId: CarId;
  isAdmin: boolean;
  onClose: () => void;
}

interface CarCinemaVideo {
  id: string;
  label: string;
  title: string;
  src: string;
}

const CAR_CINEMA_STORAGE_KEY = 'velumiratio_car_cinema_v1';
const PLAYLIST_ROW_HEIGHT = 50;
const PLAYLIST_VIEWPORT_HEIGHT = 240;
const PLAYLIST_OVERSCAN = 5;

const CAR_CINEMA_VIDEOS: CarCinemaVideo[] = [
  {
    id: 'video-1',
    label: 'Video 1',
    title: 'Snow Strippers — So What If I’m a Freak',
    // SWAP CAR VIDEO 1 HERE - car-video-1.mp4
    src: '/assets/aistudio/Snow_Strippers-_So_What_If_I_m_a_Freak__Official_Video__0e73b9fb.mp4',
  },
  {
    id: 'video-2',
    label: 'Video 2',
    title: 'Stavros Sounds — Feelings',
    // SWAP CAR VIDEO 2 HERE - car-video-2.mp4
    src: '/assets/aistudio/Stavros_Sounds_-_Feelings___Soundeo_Records_b28ee940.mp4',
  },
];

type CinemaProgressMap = Partial<Record<CarId, { videoIdx: number; time: number }>>;

function readCinemaProgress(): CinemaProgressMap {
  try {
    const raw = localStorage.getItem(CAR_CINEMA_STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as CinemaProgressMap;
  } catch {
    return {};
  }
}

function saveCinemaProgress(carId: CarId, videoIdx: number, time: number) {
  try {
    const prev = readCinemaProgress();
    prev[carId] = {
      videoIdx: Math.max(0, Math.min(CAR_CINEMA_VIDEOS.length - 1, videoIdx)),
      time: Number.isFinite(time) && time >= 0 ? time : 0,
    };
    localStorage.setItem(CAR_CINEMA_STORAGE_KEY, JSON.stringify(prev));
  } catch {
    // Ignore storage quota errors
  }
}

/** Extracts an 11-character YouTube video ID if the input is a URL or raw ID; otherwise returns null. */
function extractYouTubeVideoId(rawInput: string): string | null {
  const input = rawInput.trim();
  if (!input) return null;
  if (/^[a-zA-Z0-9_-]{11}$/.test(input)) return input;
  try {
    const url = new URL(input.startsWith('http') ? input : `https://${input}`);
    const host = url.hostname.replace(/^www\./, '').toLowerCase();
    if (host === 'youtu.be') {
      const id = url.pathname.replace(/^\/+/, '').split('/')[0];
      return /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
    }
    if (host.endsWith('youtube.com') || host.endsWith('youtube-nocookie.com')) {
      const v = url.searchParams.get('v');
      if (v && /^[a-zA-Z0-9_-]{11}$/.test(v)) return v;
      const parts = url.pathname.split('/').filter(Boolean);
      if (parts.length >= 2 && ['embed', 'shorts', 'live', 'v'].includes(parts[0])) {
        return /^[a-zA-Z0-9_-]{11}$/.test(parts[1]) ? parts[1] : null;
      }
    }
  } catch {
    // Not a URL — treat as search query
  }
  return null;
}

function parseSongsTxt(text: string): string[] {
  const out: string[] = [];
  const lines = text.split(/\r?\n/);
  for (const raw of lines) {
    const trimmed = raw.trim();
    if (!trimmed) continue;
    if (trimmed.startsWith('#') || trimmed === '---') continue;
    const withoutNum = trimmed.replace(/^\d+[.)]\s+/, '').trim();
    const lower = withoutNum.toLowerCase();
    if (
      !withoutNum ||
      lower === '[private video]' ||
      lower === 'private video' ||
      lower === '[deleted video]' ||
      lower === 'deleted video'
    ) {
      continue;
    }
    out.push(withoutNum);
  }
  return out.sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }));
}

interface YTPlayerInstance {
  loadVideoById: (id: string) => void;
  loadPlaylist: (opts: { listType: 'search'; list: string; index?: number }) => void;
  stopVideo?: () => void;
  pauseVideo?: () => void;
  destroy?: () => void;
}

interface YTNamespace {
  Player: new (
    el: HTMLElement | string,
    opts: {
      width?: string | number;
      height?: string | number;
      videoId?: string;
      playerVars?: Record<string, string | number>;
      events?: {
        onReady?: (e: { target: YTPlayerInstance }) => void;
        onError?: (e: { data: number }) => void;
      };
    }
  ) => YTPlayerInstance;
}

declare global {
  interface Window {
    YT?: YTNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let ytApiPromise: Promise<YTNamespace> | null = null;

function loadYouTubeIframeApi(): Promise<YTNamespace> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('No window'));
  }
  if (window.YT?.Player) {
    return Promise.resolve(window.YT);
  }
  if (ytApiPromise) return ytApiPromise;

  ytApiPromise = new Promise<YTNamespace>((resolve, reject) => {
    const prevCallback = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      if (typeof prevCallback === 'function') prevCallback();
      if (window.YT?.Player) {
        resolve(window.YT);
      } else {
        reject(new Error('YouTube API did not initialize'));
      }
    };

    const existing = document.querySelector('script[src="https://www.youtube.com/iframe_api"]');
    if (!existing) {
      const script = document.createElement('script');
      script.src = 'https://www.youtube.com/iframe_api';
      script.async = true;
      script.onerror = () => {
        ytApiPromise = null;
        reject(new Error('Failed to load YouTube player script'));
      };
      document.head.appendChild(script);
    }

    window.setTimeout(() => {
      if (!window.YT?.Player) {
        ytApiPromise = null;
        reject(new Error('YouTube player timed out'));
      }
    }, 10000);
  });

  return ytApiPromise;
}

export const CarCinemaPanel: React.FC<CarCinemaPanelProps> = ({ carId, isAdmin, onClose }) => {
  const [activeTab, setActiveTab] = useState<CinemaTab>('videos');
  const [prevTab, setPrevTab] = useState<CinemaTab>('videos');

  // Tab 1: Local MP4 state
  const [videoIdx, setVideoIdx] = useState(() => readCinemaProgress()[carId]?.videoIdx ?? 0);
  const [videoPlaying, setVideoPlaying] = useState(false);
  const [videoVolume, setVideoVolume] = useState(0.85);
  const videoRef = useRef<HTMLVideoElement>(null);

  // Tab 2: YouTube IFrame API state (NO autoplay before explicit user tap!)
  const [ytInput, setYtInput] = useState('');
  const [ytActiveLabel, setYtActiveLabel] = useState<string | null>(null);
  const [ytRequest, setYtRequest] = useState<{
    kind: 'video' | 'search';
    value: string;
    nonce: number;
  } | null>(null);
  const [ytStatus, setYtStatus] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle');
  const [ytError, setYtError] = useState<string | null>(null);
  const ytHostRef = useRef<HTMLDivElement>(null);
  const ytPlayerRef = useRef<YTPlayerInstance | null>(null);
  const ytNonceRef = useRef(0);

  // Tab 3: Wavelord's Playlist (virtualized, searchable, collapsible)
  const [songs, setSongs] = useState<string[]>([]);
  const [songsLoading, setSongsLoading] = useState(false);
  const [songsMissing, setSongsMissing] = useState(false);
  const [playlistQuery, setPlaylistQuery] = useState('');
  const [playlistExpanded, setPlaylistExpanded] = useState(true);
  const [scrollTop, setScrollTop] = useState(0);
  const savedScrollRef = useRef(0);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const [copiedToast, setCopiedToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  // Reset MP4 index when switching car
  useEffect(() => {
    setVideoIdx(readCinemaProgress()[carId]?.videoIdx ?? 0);
    setVideoPlaying(false);
  }, [carId]);

  // Fetch /assets/data/songs.txt once when panel mounts (Admin-only)
  useEffect(() => {
    if (!isAdmin) return;
    let cancelled = false;
    setSongsLoading(true);
    setSongsMissing(false);
    fetch('/assets/data/songs.txt')
      .then((res) => {
        if (!res.ok) throw new Error('missing');
        return res.text();
      })
      .then((text) => {
        if (cancelled) return;
        const parsed = parseSongsTxt(text);
        if (parsed.length === 0) {
          setSongsMissing(true);
          setSongs([]);
        } else {
          setSongs(parsed);
        }
      })
      .catch(() => {
        if (cancelled) return;
        setSongsMissing(true);
        setSongs([]);
      })
      .finally(() => {
        if (!cancelled) setSongsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isAdmin]);

  // Restore scroll position when returning to Playlist or re-expanding
  useEffect(() => {
    if (activeTab === 'playlist' && playlistExpanded && scrollContainerRef.current) {
      scrollContainerRef.current.scrollTop = savedScrollRef.current;
      setScrollTop(savedScrollRef.current);
    }
  }, [activeTab, playlistExpanded]);

  // Initialize / update YouTube IFrame API ONLY when user explicitly taps Play!
  useEffect(() => {
    if (!isAdmin || activeTab !== 'youtube' || !ytRequest) return;
    let cancelled = false;
    setYtStatus('loading');
    setYtError(null);

    loadYouTubeIframeApi()
      .then((YT) => {
        if (cancelled || !ytHostRef.current) return;

        const playOnInstance = (player: YTPlayerInstance) => {
          try {
            if (ytRequest.kind === 'video') {
              player.loadVideoById(ytRequest.value);
            } else {
              player.loadPlaylist({ listType: 'search', list: ytRequest.value, index: 0 });
            }
            setYtStatus('ready');
          } catch {
            setYtStatus('error');
            setYtError(
              'Could not play inside the car screen. Paste a direct YouTube video link or ID, or copy the song name.'
            );
          }
        };

        if (ytPlayerRef.current && ytHostRef.current.querySelector('iframe')) {
          playOnInstance(ytPlayerRef.current);
          return;
        }
        if (ytPlayerRef.current) {
          try {
            ytPlayerRef.current.destroy?.();
          } catch {
            // Ignore teardown errors
          }
          ytPlayerRef.current = null;
        }

        const origin = typeof window !== 'undefined' ? window.location.origin : '';
        const playerVars: Record<string, string | number> = {
          autoplay: 1,
          playsinline: 1,
          rel: 0,
          modestbranding: 1,
        };
        if (origin) playerVars.origin = origin;
        if (ytRequest.kind === 'search') {
          playerVars.listType = 'search';
          playerVars.list = ytRequest.value;
        }

        const mountTarget = document.createElement('div');
        mountTarget.className = 'w-full h-full';
        ytHostRef.current.innerHTML = '';
        ytHostRef.current.appendChild(mountTarget);

        const player = new YT.Player(mountTarget, {
          width: '100%',
          height: '100%',
          videoId: ytRequest.kind === 'video' ? ytRequest.value : undefined,
          playerVars,
          events: {
            onReady: () => {
              if (cancelled) return;
              setYtStatus('ready');
            },
            onError: (e) => {
              if (cancelled) return;
              setYtStatus('error');
              if (e.data === 101 || e.data === 150) {
                setYtError('This video disables embedded playback. Try another link or version.');
              } else {
                setYtError(
                  'Search embed unavailable for this track. Paste a direct YouTube URL/ID above or tap Copy from the playlist.'
                );
              }
            },
          },
        });
        ytPlayerRef.current = player;
      })
      .catch(() => {
        if (cancelled) return;
        setYtStatus('error');
        setYtError('YouTube player could not load right now. Check connection and retry.');
      });

    return () => {
      cancelled = true;
    };
  }, [isAdmin, activeTab, ytRequest]);

  // Pause MP4 & destroy YouTube player on unmount or Admin lock
  useEffect(() => {
    return () => {
      if (videoRef.current) {
        saveCinemaProgress(carId, videoIdx, videoRef.current.currentTime);
        videoRef.current.pause();
      }
      if (ytPlayerRef.current) {
        try {
          ytPlayerRef.current.destroy?.();
        } catch {
          // Ignore teardown errors
        }
        ytPlayerRef.current = null;
      }
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, [carId, videoIdx]);

  // Pause inactive media when switching tabs
  const switchTab = (next: CinemaTab) => {
    if (next === activeTab) return;
    if (activeTab === 'videos' && videoRef.current) {
      saveCinemaProgress(carId, videoIdx, videoRef.current.currentTime);
      videoRef.current.pause();
      setVideoPlaying(false);
    }
    if (activeTab === 'youtube' && ytPlayerRef.current) {
      try {
        ytPlayerRef.current.stopVideo?.();
        ytPlayerRef.current.destroy?.();
      } catch {
        // Ignore
      }
      ytPlayerRef.current = null;
    }
    if (activeTab === 'playlist' && scrollContainerRef.current) {
      savedScrollRef.current = scrollContainerRef.current.scrollTop;
    }
    setPrevTab(activeTab);
    setActiveTab(next);
  };

  const handleClose = () => {
    if (videoRef.current) {
      saveCinemaProgress(carId, videoIdx, videoRef.current.currentTime);
      videoRef.current.pause();
    }
    if (ytPlayerRef.current) {
      try {
        ytPlayerRef.current.stopVideo?.();
        ytPlayerRef.current.destroy?.();
      } catch {
        // Ignore
      }
      ytPlayerRef.current = null;
    }
    onClose();
  };

  const triggerYouTubePlay = (raw: string, fromPlaylist = false) => {
    const trimmed = raw.trim();
    if (!trimmed) return;
    const videoId = extractYouTubeVideoId(trimmed);
    ytNonceRef.current += 1;
    setYtInput(trimmed);
    setYtActiveLabel(trimmed);
    setYtRequest(
      videoId
        ? { kind: 'video', value: videoId, nonce: ytNonceRef.current }
        : { kind: 'search', value: trimmed, nonce: ytNonceRef.current }
    );
    if (fromPlaylist) {
      if (scrollContainerRef.current) {
        savedScrollRef.current = scrollContainerRef.current.scrollTop;
      }
      setPrevTab('playlist');
      setActiveTab('youtube');
    }
  };

  const handleToggleMp4Play = () => {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) {
      v.volume = videoVolume;
      const p = v.play();
      if (p && typeof p.then === 'function') {
        p.then(() => setVideoPlaying(true)).catch(() => setVideoPlaying(false));
      } else {
        setVideoPlaying(true);
      }
    } else {
      v.pause();
      setVideoPlaying(false);
      saveCinemaProgress(carId, videoIdx, v.currentTime);
    }
  };

  const handleFullscreenMp4 = () => {
    const v = videoRef.current as (HTMLVideoElement & { webkitEnterFullscreen?: () => void }) | null;
    if (!v) return;
    if (typeof v.requestFullscreen === 'function') {
      void v.requestFullscreen().catch(() => {});
    } else if (typeof v.webkitEnterFullscreen === 'function') {
      v.webkitEnterFullscreen();
    }
  };

  const handleCopySong = (songName: string) => {
    const finish = () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      setCopiedToast(songName);
      toastTimerRef.current = window.setTimeout(() => setCopiedToast(null), 1000);
    };

    if (navigator.clipboard?.writeText) {
      navigator.clipboard
        .writeText(songName)
        .then(finish)
        .catch(() => {
          try {
            const ta = document.createElement('textarea');
            ta.value = songName;
            ta.style.position = 'fixed';
            ta.style.opacity = '0';
            document.body.appendChild(ta);
            ta.select();
            document.execCommand('copy');
            document.body.removeChild(ta);
            finish();
          } catch {
            // Ignore clipboard failure
          }
        });
    } else {
      try {
        const ta = document.createElement('textarea');
        ta.value = songName;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
        finish();
      } catch {
        // Ignore clipboard failure
      }
    }
  };

  // Filtered A–Z song list with original 1–N playlist numbers
  const filteredSongs = useMemo(() => {
    const indexed = songs.map((name, i) => ({ num: i + 1, name }));
    const q = playlistQuery.trim().toLowerCase();
    if (!q) return indexed;
    return indexed.filter(
      (item) => item.name.toLowerCase().includes(q) || String(item.num).includes(q)
    );
  }, [songs, playlistQuery]);

  // Virtual windowing slice (only ~15 rows rendered at a time — smooth on iPhone!)
  const totalHeight = filteredSongs.length * PLAYLIST_ROW_HEIGHT;
  const startIdx = Math.max(0, Math.floor(scrollTop / PLAYLIST_ROW_HEIGHT) - PLAYLIST_OVERSCAN);
  const visibleCount = Math.ceil(PLAYLIST_VIEWPORT_HEIGHT / PLAYLIST_ROW_HEIGHT) + PLAYLIST_OVERSCAN * 2;
  const endIdx = Math.min(filteredSongs.length, startIdx + visibleCount);
  const visibleRows = filteredSongs.slice(startIdx, endIdx);

  if (!isAdmin) return null;

  return (
    <div className="absolute inset-2 sm:inset-3 z-20 flex items-center justify-center pointer-events-none">
      <div className="pointer-events-auto relative w-full max-w-2xl max-h-full flex flex-col rounded-2xl bg-[#0B0C10]/97 border border-[#D4AF37]/60 shadow-[0_0_40px_rgba(212,175,55,0.22)] overflow-hidden">
        {/* Top Header + Close */}
        <div className="flex items-center justify-between gap-2 px-3 py-2 bg-[#12100E] border-b border-[#D4AF37]/25 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <Tv className="w-4 h-4 text-[#D4AF37] shrink-0" />
            <span className="text-xs font-semibold text-[#F5EFE4] truncate">
              Car Cinema
            </span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {activeTab === 'youtube' && (
              <button
                type="button"
                onClick={() => switchTab(prevTab === 'youtube' ? 'videos' : prevTab)}
                className="h-7 px-2 rounded-lg bg-[#1B1714] border border-white/15 text-[10px] font-medium text-[#EAE2D3] flex items-center gap-1 hover:border-[#D4AF37]"
              >
                <ArrowLeft className="w-3 h-3" />
                <span>Back</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleClose}
              className="w-7 h-7 rounded-lg bg-[#1B1714] border border-white/15 text-[#EAE2D3] flex items-center justify-center hover:border-[#D4AF37]"
              aria-label="Close Car Cinema"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* 3 Tabs */}
        <div className="grid grid-cols-3 gap-1 p-1.5 bg-[#0E0C0A] border-b border-white/10 shrink-0">
          <button
            type="button"
            onClick={() => switchTab('videos')}
            className={`min-h-[34px] px-2 rounded-lg text-[11px] font-semibold flex items-center justify-center gap-1 border transition ${
              activeTab === 'videos'
                ? 'bg-[#D4AF37] border-[#D4AF37] text-[#0A0A0A]'
                : 'bg-[#171310] border-white/10 text-[#CFC5B6] hover:border-[#D4AF37]/45'
            }`}
          >
            <Film className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">My Videos</span>
          </button>

          <button
            type="button"
            onClick={() => switchTab('youtube')}
            className={`min-h-[34px] px-2 rounded-lg text-[11px] font-semibold flex items-center justify-center gap-1 border transition ${
              activeTab === 'youtube'
                ? 'bg-[#D4AF37] border-[#D4AF37] text-[#0A0A0A]'
                : 'bg-[#171310] border-white/10 text-[#CFC5B6] hover:border-[#D4AF37]/45'
            }`}
          >
            <Youtube className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">YouTube</span>
          </button>

          <button
            type="button"
            onClick={() => switchTab('playlist')}
            className={`min-h-[34px] px-2 rounded-lg text-[11px] font-semibold flex items-center justify-center gap-1 border transition ${
              activeTab === 'playlist'
                ? 'bg-[#D4AF37] border-[#D4AF37] text-[#0A0A0A]'
                : 'bg-[#171310] border-white/10 text-[#CFC5B6] hover:border-[#D4AF37]/45'
            }`}
          >
            <ListMusic className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">Wavelord&apos;s Playlist</span>
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 overflow-y-auto bg-[#0A0A0C]">
          {/* TAB 1: LOCAL MP4 VIDEOS */}
          {activeTab === 'videos' && (
            <div>
              <div className="flex items-center justify-between gap-2 px-3 py-1.5 bg-[#12100E] border-b border-white/10">
                <span className="text-[11px] text-[#EBD078] truncate">
                  {CAR_CINEMA_VIDEOS[videoIdx]?.title}
                </span>
                <div className="flex items-center gap-1 shrink-0">
                  {CAR_CINEMA_VIDEOS.map((vid, idx) => (
                    <button
                      key={vid.id}
                      type="button"
                      onClick={() => {
                        if (videoRef.current) videoRef.current.pause();
                        setVideoPlaying(false);
                        setVideoIdx(idx);
                        saveCinemaProgress(carId, idx, 0);
                      }}
                      className={`px-2 py-0.5 rounded-md text-[10px] font-semibold border transition ${
                        videoIdx === idx
                          ? 'bg-[#D4AF37] border-[#D4AF37] text-[#0A0A0A]'
                          : 'bg-[#1B1714] border-white/15 text-[#CFC5B6] hover:border-[#D4AF37]/50'
                      }`}
                    >
                      {vid.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="relative bg-black aspect-video w-full max-h-[250px] sm:max-h-[280px]">
                <video
                  key={`${carId}-${CAR_CINEMA_VIDEOS[videoIdx]?.id}`}
                  ref={videoRef}
                  src={CAR_CINEMA_VIDEOS[videoIdx]?.src}
                  playsInline
                  preload="metadata"
                  onLoadedMetadata={(e) => {
                    const saved = readCinemaProgress()[carId];
                    if (saved && saved.videoIdx === videoIdx && saved.time > 0) {
                      e.currentTarget.currentTime = saved.time;
                    }
                    e.currentTarget.volume = videoVolume;
                  }}
                  onPlay={() => setVideoPlaying(true)}
                  onPause={() => {
                    setVideoPlaying(false);
                    if (videoRef.current) {
                      saveCinemaProgress(carId, videoIdx, videoRef.current.currentTime);
                    }
                  }}
                  onTimeUpdate={(e) => {
                    if (Math.floor(e.currentTarget.currentTime) % 3 === 0) {
                      saveCinemaProgress(carId, videoIdx, e.currentTarget.currentTime);
                    }
                  }}
                  onEnded={() => setVideoPlaying(false)}
                  className="w-full h-full object-contain bg-black"
                />
              </div>

              <div className="flex items-center justify-between gap-2 px-3 py-2 bg-[#12100E] border-t border-white/10">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleToggleMp4Play}
                    className="min-h-[32px] px-3 rounded-lg bg-[#D4AF37] text-[#0A0A0A] text-xs font-semibold flex items-center gap-1"
                  >
                    {videoPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                    <span>{videoPlaying ? 'Pause' : 'Play'}</span>
                  </button>
                  <label className="flex items-center gap-1.5 text-[11px] text-[#CFC5B6]">
                    <Volume2 className="w-3.5 h-3.5 text-[#D4AF37]" />
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={videoVolume}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        setVideoVolume(val);
                        if (videoRef.current) videoRef.current.volume = val;
                      }}
                      className="w-20 accent-[#D4AF37]"
                      aria-label="Car Cinema volume"
                    />
                  </label>
                </div>

                <button
                  type="button"
                  onClick={handleFullscreenMp4}
                  className="min-h-[32px] px-2.5 rounded-lg bg-[#1D1813] border border-white/15 text-[#EAE2D3] text-[11px] font-medium flex items-center gap-1 hover:border-[#D4AF37]"
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                  <span>Fullscreen</span>
                </button>
              </div>
            </div>
          )}

          {/* TAB 2: EMBEDDED YOUTUBE PLAYER (IFrame API, plays inside car screen, NO new tab!) */}
          {activeTab === 'youtube' && (
            <div className="flex flex-col">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  triggerYouTubePlay(ytInput, false);
                }}
                className="flex items-center gap-1.5 p-2.5 bg-[#12100E] border-b border-white/10"
              >
                <div className="relative flex-1 min-w-0">
                  <Search className="w-3.5 h-3.5 text-[#D4AF37]/75 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={ytInput}
                    onChange={(e) => setYtInput(e.target.value)}
                    placeholder="Paste YouTube link, Video ID, or search song..."
                    className="w-full h-9 pl-8 pr-2.5 rounded-lg bg-[#1B1714] border border-white/15 text-xs text-[#F5EFE4] placeholder:text-[#9A8E7E] focus:outline-none focus:border-[#D4AF37]"
                    aria-label="YouTube link, video ID, or search term"
                  />
                </div>
                <button
                  type="submit"
                  className="h-9 px-3 rounded-lg bg-[#D4AF37] text-[#0A0A0A] text-xs font-semibold flex items-center gap-1 shrink-0"
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>Play</span>
                </button>
              </form>

              <div className="relative w-full aspect-video max-h-[250px] sm:max-h-[280px] bg-black flex items-center justify-center">
                <div ref={ytHostRef} className={ytRequest ? 'w-full h-full' : 'hidden'} />

                {!ytRequest && (
                  <div className="text-center px-6 py-8">
                    <Youtube className="w-9 h-9 text-[#D4AF37]/60 mx-auto mb-2" />
                    <p className="text-xs font-medium text-[#EAE2D3]">
                      Paste a YouTube link, ID, or song title above and tap Play
                    </p>
                    <p className="text-[11px] text-[#9A8E7E] mt-1">
                      Or pick any track from Wavelord&apos;s Playlist
                    </p>
                  </div>
                )}

                {ytRequest && ytStatus === 'loading' && (
                  <div className="pointer-events-none absolute inset-0 bg-black/75 flex items-center justify-center text-xs text-[#EBD078]">
                    Loading inside car screen...
                  </div>
                )}
              </div>

              {(ytActiveLabel || ytError) && (
                <div className="px-3 py-2 bg-[#12100E] border-t border-white/10 space-y-1">
                  {ytActiveLabel && !ytError && (
                    <p className="text-[11px] text-[#EBD078] truncate">
                      Playing: {ytActiveLabel}
                    </p>
                  )}
                  {ytError && <p className="text-[11px] text-[#F5C2C7]">{ytError}</p>}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: WAVELORD'S PLAYLIST (553 songs from /assets/data/songs.txt, virtualized A-Z) */}
          {activeTab === 'playlist' && (
            <div className="flex flex-col">
              {/* Collapsible Header */}
              <button
                type="button"
                onClick={() => {
                  if (playlistExpanded && scrollContainerRef.current) {
                    savedScrollRef.current = scrollContainerRef.current.scrollTop;
                  }
                  setPlaylistExpanded((v) => !v);
                }}
                className="flex items-center justify-between gap-2 px-3 py-2 bg-[#14110E] border-b border-white/10 text-left hover:bg-[#1B1713] transition"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <ListMusic className="w-4 h-4 text-[#D4AF37] shrink-0" />
                  <span className="text-xs font-semibold text-[#F5EFE4] truncate">
                    Wavelord&apos;s Playlist
                  </span>
                  {songs.length > 0 && (
                    <span className="text-[10px] font-mono text-[#D4AF37] shrink-0">
                      ({filteredSongs.length}/{songs.length})
                    </span>
                  )}
                </div>
                {playlistExpanded ? (
                  <ChevronUp className="w-4 h-4 text-[#D4AF37] shrink-0" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-[#D4AF37] shrink-0" />
                )}
              </button>

              {playlistExpanded && (
                <>
                  {/* Live Filter Search Bar */}
                  <div className="p-2 bg-[#100D0B] border-b border-white/10">
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-[#D4AF37]/75 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        value={playlistQuery}
                        onChange={(e) => {
                          setPlaylistQuery(e.target.value);
                          savedScrollRef.current = 0;
                          setScrollTop(0);
                          if (scrollContainerRef.current) {
                            scrollContainerRef.current.scrollTop = 0;
                          }
                        }}
                        placeholder="Search Wavelord's Playlist (A-Z)..."
                        className="w-full h-8 pl-8 pr-8 rounded-lg bg-[#1B1714] border border-white/15 text-xs text-[#F5EFE4] placeholder:text-[#9A8E7E] focus:outline-none focus:border-[#D4AF37]"
                        aria-label="Filter Wavelord's Playlist"
                      />
                      {playlistQuery && (
                        <button
                          type="button"
                          onClick={() => {
                            setPlaylistQuery('');
                            savedScrollRef.current = 0;
                            setScrollTop(0);
                            if (scrollContainerRef.current) {
                              scrollContainerRef.current.scrollTop = 0;
                            }
                          }}
                          className="absolute right-2 top-1/2 -translate-y-1/2 text-[#CFC5B6] hover:text-white"
                          aria-label="Clear search"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Loading / Missing Fallback / Virtualized List */}
                  {songsLoading ? (
                    <div className="py-10 text-center text-xs text-[#EBD078]">
                      Loading Wavelord&apos;s Playlist...
                    </div>
                  ) : songsMissing ? (
                    <div className="py-8 px-4 text-center space-y-2">
                      <p className="text-xs font-medium text-[#F5EFE4]">
                        Upload songs.txt - 500 songs coming soon
                      </p>
                      <button
                        type="button"
                        onClick={() => switchTab('youtube')}
                        className="px-3 py-1.5 rounded-lg bg-[#D4AF37] text-[#0A0A0A] text-xs font-semibold"
                      >
                        Open YouTube Search
                      </button>
                    </div>
                  ) : filteredSongs.length === 0 ? (
                    <div className="py-10 text-center text-xs text-[#9A8E7E]">
                      No songs match &ldquo;{playlistQuery}&rdquo;
                    </div>
                  ) : (
                    <div
                      ref={scrollContainerRef}
                      onScroll={(e) => {
                        const y = e.currentTarget.scrollTop;
                        savedScrollRef.current = y;
                        setScrollTop(y);
                      }}
                      className="overflow-y-auto overscroll-contain relative"
                      style={{ height: `${PLAYLIST_VIEWPORT_HEIGHT}px` }}
                    >
                      <div className="relative w-full" style={{ height: `${totalHeight}px` }}>
                        <div
                          className="absolute left-0 right-0"
                          style={{ transform: `translateY(${startIdx * PLAYLIST_ROW_HEIGHT}px)` }}
                        >
                          {visibleRows.map((row) => (
                            <div
                              key={`${row.num}-${row.name}`}
                              className="flex items-center justify-between gap-2 px-2.5 border-b border-white/5 hover:bg-[#1A1511]"
                              style={{ height: `${PLAYLIST_ROW_HEIGHT}px` }}
                            >
                              <div className="min-w-0 flex items-center gap-2">
                                <span className="text-[10px] font-mono text-[#D4AF37]/80 w-7 shrink-0 text-right">
                                  {row.num}
                                </span>
                                <span
                                  className="text-xs text-[#F0E7D8] truncate"
                                  title={row.name}
                                >
                                  {row.name}
                                </span>
                              </div>

                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => triggerYouTubePlay(row.name, true)}
                                  className="h-7 px-2 rounded-md bg-[#D4AF37] text-[#0A0A0A] text-[10px] font-semibold flex items-center gap-1 whitespace-nowrap"
                                  title="Play on YouTube inside car screen"
                                >
                                  <Play className="w-3 h-3" />
                                  <span className="hidden sm:inline">Play</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleCopySong(row.name)}
                                  className="h-7 px-2 rounded-md bg-[#1D1813] border border-white/15 text-[#EAE2D3] text-[10px] font-medium flex items-center gap-1 hover:border-[#D4AF37] whitespace-nowrap"
                                  title="Copy exact song name"
                                >
                                  <Copy className="w-3 h-3" />
                                  <span className="hidden sm:inline">Copy</span>
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          )}
        </div>

        {/* 1-second "Copied!" toast */}
        {copiedToast && (
          <div className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 z-30 px-3 py-1.5 rounded-xl bg-[#D4AF37] text-[#0A0A0A] text-xs font-semibold shadow-xl flex items-center gap-1.5">
            <Check className="w-3.5 h-3.5" />
            <span>Copied!</span>
          </div>
        )}
      </div>
    </div>
  );
};
