import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Film,
  ListMusic,
  Loader2,
  Maximize2,
  Music,
  Pause,
  Play,
  RefreshCw,
  Search,
  SkipBack,
  SkipForward,
  Tv,
  Volume2,
  X,
  Youtube,
} from 'lucide-react';
import {
  universalCarAudioEngine,
  type CarId,
  type UniversalCarSnapshot,
} from '../utils/carUniversalAudio';

type CinemaTab = 'videos' | 'youtube' | 'music' | 'playlist';

interface CarCinemaPanelProps {
  carId: CarId;
  isAdmin: boolean;
  onClose: () => void;
}

interface CarCinemaVideo {
  id: string;
  label: string;
  expectedFilename: string;
  title: string;
  candidates: string[];
}

interface YouTubeSearchItem {
  videoId: string;
  title: string;
  channel: string;
  duration: string;
  thumbnail: string;
}

const CAR_CINEMA_STORAGE_KEY = 'velumiratio_car_cinema_v1';
const PLAYLIST_ROW_HEIGHT = 50;
const PLAYLIST_VIEWPORT_HEIGHT = 240;
const PLAYLIST_OVERSCAN = 5;

const CAR_CINEMA_VIDEOS: CarCinemaVideo[] = [
  {
    id: 'video-1',
    label: 'Video 1',
    expectedFilename: 'car-video-1.mp4',
    title: 'Snow Strippers — So What If I’m a Freak',
    // Checks /assets/videos/car-video-1.mp4 first, then already-uploaded MP4
    candidates: [
      '/assets/videos/car-video-1.mp4',
      '/assets/aistudio/Snow_Strippers-_So_What_If_I_m_a_Freak__Official_Video__0e73b9fb.mp4',
    ],
  },
  {
    id: 'video-2',
    label: 'Video 2',
    expectedFilename: 'car-video-2.mp4',
    title: 'Stavros Sounds — Feelings',
    // Checks /assets/videos/car-video-2.mp4 first, then already-uploaded MP4
    candidates: [
      '/assets/videos/car-video-2.mp4',
      '/assets/aistudio/Stavros_Sounds_-_Feelings___Soundeo_Records_b28ee940.mp4',
    ],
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

async function resolveValidVideoSrc(candidates: string[]): Promise<string | null> {
  for (const url of candidates) {
    try {
      const res = await fetch(url, { method: 'HEAD', cache: 'no-store' });
      if (!res.ok) continue;
      const ct = (res.headers.get('content-type') || '').toLowerCase();
      // Reject SPA index.html fallback masquerading as 200 OK
      if (ct.includes('text/html') || ct.includes('application/json') || ct.includes('text/plain')) {
        continue;
      }
      return url;
    } catch {
      // Try next candidate
    }
  }
  return null;
}

const YT_VIDEO_ID_RE = /^[A-Za-z0-9_-]{11}$/;

const CLIENT_PIPED_ENDPOINTS = [
  'https://pipedapi.kavin.rocks',
  'https://pipedapi.adminforge.de',
  'https://api.piped.yt',
];

const CLIENT_INVIDIOUS_ENDPOINTS = [
  'https://inv.nadeko.net',
  'https://invidious.nerdvpn.de',
  'https://iv.datura.network',
];

function formatDurationSeconds(sec: unknown): string {
  const n = Number(sec);
  if (!Number.isFinite(n) || n <= 0) return '';
  const total = Math.floor(n);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function safeYouTubeThumb(raw: unknown, videoId: string): string {
  const fallback = `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
  if (typeof raw !== 'string' || !raw) return fallback;
  if (raw.startsWith('//')) return `https:${raw}`;
  if (raw.startsWith('https://')) return raw;
  return fallback;
}

async function fetchJsonWithTimeout(url: string, timeoutMs = 4500): Promise<unknown> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const ct = (res.headers.get('content-type') || '').toLowerCase();
    if (!ct.includes('application/json')) throw new Error('non-JSON response');
    return await res.json();
  } finally {
    window.clearTimeout(timer);
  }
}

async function searchYouTubeClientFallback(
  query: string
): Promise<{ results: YouTubeSearchItem[]; error?: string }> {
  const errs: string[] = [];

  for (const base of CLIENT_PIPED_ENDPOINTS) {
    try {
      const data = (await fetchJsonWithTimeout(
        `${base}/search?q=${encodeURIComponent(query)}&filter=videos`,
        4500
      )) as { items?: Array<Record<string, unknown>> };
      const items = Array.isArray(data?.items) ? data.items : [];
      const seen = new Set<string>();
      const results: YouTubeSearchItem[] = [];
      for (const item of items) {
        if (item?.type && item.type !== 'stream') continue;
        const urlStr = String(item?.url || '');
        const match =
          urlStr.match(/[?&]v=([A-Za-z0-9_-]{11})/) || urlStr.match(/\/([A-Za-z0-9_-]{11})$/);
        const videoId = match ? match[1] : '';
        if (!YT_VIDEO_ID_RE.test(videoId) || seen.has(videoId)) continue;
        seen.add(videoId);
        results.push({
          videoId,
          title: String(item?.title || 'YouTube Video'),
          channel: String(item?.uploaderName || 'YouTube'),
          duration: formatDurationSeconds(item?.duration),
          thumbnail: safeYouTubeThumb(item?.thumbnail, videoId),
        });
        if (results.length >= 12) break;
      }
      if (results.length > 0) return { results };
    } catch (err) {
      errs.push(err instanceof Error ? err.message : 'mirror error');
    }
  }

  for (const base of CLIENT_INVIDIOUS_ENDPOINTS) {
    try {
      const items = (await fetchJsonWithTimeout(
        `${base}/api/v1/search?q=${encodeURIComponent(query)}&type=video`,
        4500
      )) as Array<Record<string, unknown>>;
      if (!Array.isArray(items)) continue;
      const seen = new Set<string>();
      const results: YouTubeSearchItem[] = [];
      for (const item of items) {
        const videoId = String(item?.videoId || '');
        if (!YT_VIDEO_ID_RE.test(videoId) || seen.has(videoId)) continue;
        seen.add(videoId);
        const thumbs = Array.isArray(item?.videoThumbnails)
          ? (item.videoThumbnails as Array<{ quality?: string; url?: string }>)
          : [];
        const thumb = thumbs.find((t) => t?.quality === 'medium')?.url || thumbs[0]?.url;
        results.push({
          videoId,
          title: String(item?.title || 'YouTube Video'),
          channel: String(item?.author || 'YouTube'),
          duration: formatDurationSeconds(item?.lengthSeconds),
          thumbnail: safeYouTubeThumb(thumb, videoId),
        });
        if (results.length >= 12) break;
      }
      if (results.length > 0) return { results };
    } catch (err) {
      errs.push(err instanceof Error ? err.message : 'mirror error');
    }
  }

  return { results: [], error: errs[0] || 'No public search mirror responded' };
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

function scoreEmbedFriendly(title: string): number {
  const t = title.toLowerCase();
  let score = 0;
  if (t.includes('lyrics') || t.includes('lyric')) score += 4;
  if (t.includes('audio')) score += 3;
  if (t.includes('visualizer')) score += 2;
  if (t.includes('official video') || t.includes('vevo')) score -= 1;
  return score;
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
  stopVideo?: () => void;
  pauseVideo?: () => void;
  destroy?: () => void;
}

interface YTNamespace {
  Player: new (
    el: HTMLElement | string,
    opts: {
      host?: string;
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
    }, 8000);
  });

  return ytApiPromise;
}

export const CarCinemaPanel: React.FC<CarCinemaPanelProps> = ({ carId, isAdmin, onClose }) => {
  const [activeTab, setActiveTab] = useState<CinemaTab>('videos');
  const [prevTab, setPrevTab] = useState<CinemaTab>('videos');

  // Shared car MP3 engine snapshot (local user MP3s ONLY, zero classical)
  const [carSnap, setCarSnap] = useState<UniversalCarSnapshot>(() =>
    universalCarAudioEngine.getSnapshot()
  );
  const [mp3Query, setMp3Query] = useState('');

  // Tab 1: Local MP4 state
  const [videoIdx, setVideoIdx] = useState(() => readCinemaProgress()[carId]?.videoIdx ?? 0);
  const [videoPlaying, setVideoPlaying] = useState(false);
  const [videoVolume, setVideoVolume] = useState(0.85);
  const [videoCheckState, setVideoCheckState] = useState<'checking' | 'ready' | 'missing'>('checking');
  const [resolvedVideoSrc, setResolvedVideoSrc] = useState<string | null>(null);
  const [videoSrcMap, setVideoSrcMap] = useState<Record<string, string | null>>({});
  const [videoBuffering, setVideoBuffering] = useState(false);
  const [videoLoadPct, setVideoLoadPct] = useState<number>(0);
  const [videoPlayError, setVideoPlayError] = useState<string | null>(null);
  const [videoProbeNonce, setVideoProbeNonce] = useState(0);
  const videoRef = useRef<HTMLVideoElement>(null);
  const preloadVideoRef = useRef<HTMLVideoElement>(null);

  // Tab 2: YouTube IFrame API state (plays INSIDE car screen using real videoId)
  const [ytInput, setYtInput] = useState('');
  const [ytActiveLabel, setYtActiveLabel] = useState<string | null>(null);
  const [ytActiveVideoId, setYtActiveVideoId] = useState<string | null>(null);
  const [ytUseDirectIframe, setYtUseDirectIframe] = useState(false);
  const [ytCandidates, setYtCandidates] = useState<YouTubeSearchItem[]>([]);
  const [ytTriedIds, setYtTriedIds] = useState<string[]>([]);
  const [ytStatus, setYtStatus] = useState<'idle' | 'searching' | 'loading' | 'ready' | 'error'>('idle');
  const [ytError, setYtError] = useState<string | null>(null);
  const ytHostRef = useRef<HTMLDivElement>(null);
  const ytPlayerRef = useRef<YTPlayerInstance | null>(null);
  const ytCandidatesRef = useRef<YouTubeSearchItem[]>([]);
  ytCandidatesRef.current = ytCandidates;
  const ytTriedIdsRef = useRef<string[]>([]);
  ytTriedIdsRef.current = ytTriedIds;
  const ytSearchIdRef = useRef(0);

  // Tab 4: Wavelord's Playlist (YouTube-only songs.txt — strictly separate from MP3s!)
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

  const computeBufferedPct = (el: HTMLVideoElement): number => {
    const dur = el.duration;
    if (!Number.isFinite(dur) || dur <= 0 || el.buffered.length === 0) return 0;
    try {
      const end = el.buffered.end(el.buffered.length - 1);
      return Math.max(0, Math.min(100, Math.round((end / dur) * 100)));
    } catch {
      return 0;
    }
  };

  const releaseVideoMemory = () => {
    const v = videoRef.current;
    if (v) {
      try {
        saveCinemaProgress(carId, videoIdx, v.currentTime);
        v.pause();
        v.removeAttribute('src');
        v.load();
      } catch {
        // Ignore release errors
      }
    }
    const pv = preloadVideoRef.current;
    if (pv) {
      try {
        pv.pause();
        pv.removeAttribute('src');
        pv.load();
      } catch {
        // Ignore preload release errors
      }
    }
  };

  const destroyYouTubePlayer = () => {
    if (ytPlayerRef.current) {
      try {
        ytPlayerRef.current.stopVideo?.();
        ytPlayerRef.current.destroy?.();
      } catch {
        // Ignore teardown errors
      }
      ytPlayerRef.current = null;
    }
    if (ytHostRef.current) {
      ytHostRef.current.innerHTML = '';
    }
  };

  // Subscribe to Universal Car Audio (user MP3s ONLY) & scan /assets/music/ once when opened
  useEffect(() => {
    const unsub = universalCarAudioEngine.subscribe(setCarSnap);
    if (isAdmin) {
      void universalCarAudioEngine.scanUserMp3s();
    }
    return unsub;
  }, [isAdmin]);

  // Reset MP4 index when switching car
  useEffect(() => {
    setVideoIdx(readCinemaProgress()[carId]?.videoIdx ?? 0);
    setVideoPlaying(false);
    setVideoPlayError(null);
  }, [carId]);

  // Resolve video URLs on Videos tab open (preload metadata for active, URL ready for background preload of the other)
  useEffect(() => {
    if (!isAdmin || activeTab !== 'videos') return;
    let cancelled = false;
    setVideoCheckState('checking');
    setResolvedVideoSrc(null);
    setVideoBuffering(false);
    setVideoLoadPct(0);
    setVideoPlayError(null);
    setVideoPlaying(false);

    void Promise.all(
      CAR_CINEMA_VIDEOS.map(async (vid) => ({
        id: vid.id,
        url: await resolveValidVideoSrc(vid.candidates),
      }))
    ).then((results) => {
      if (cancelled) return;
      const nextMap: Record<string, string | null> = {};
      for (const r of results) {
        nextMap[r.id] = r.url;
      }
      setVideoSrcMap(nextMap);
      const activeVid = CAR_CINEMA_VIDEOS[videoIdx] ?? CAR_CINEMA_VIDEOS[0];
      const found = activeVid ? nextMap[activeVid.id] ?? null : null;
      if (found) {
        setResolvedVideoSrc(found);
        setVideoCheckState('ready');
        setVideoBuffering(true);
      } else {
        setResolvedVideoSrc(null);
        setVideoCheckState('missing');
      }
    });

    return () => {
      cancelled = true;
    };
  }, [isAdmin, activeTab, videoIdx, videoProbeNonce]);

  // Fetch /assets/data/songs.txt once when panel mounts (Admin-only)
  useEffect(() => {
    if (!isAdmin) return;
    let cancelled = false;
    setSongsLoading(true);
    setSongsMissing(false);
    fetch('/assets/data/songs.txt', { cache: 'no-store' })
      .then((res) => {
        const ct = (res.headers.get('content-type') || '').toLowerCase();
        if (!res.ok || ct.includes('text/html')) throw new Error('missing');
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

  // Load & play YouTube video INSIDE car screen via IFrame API (or direct embed fallback)
  useEffect(() => {
    if (!isAdmin || activeTab !== 'youtube' || !ytActiveVideoId) return;
    if (ytUseDirectIframe) {
      setYtStatus('ready');
      return;
    }

    let cancelled = false;
    setYtStatus('loading');
    setYtError(null);

    const tryNextCandidate = (failedId: string, code: number) => {
      const nextTried = ytTriedIdsRef.current.includes(failedId)
        ? ytTriedIdsRef.current
        : [...ytTriedIdsRef.current, failedId];
      setYtTriedIds(nextTried);

      if (nextTried.length <= 3) {
        const nextCand = ytCandidatesRef.current.find((c) => !nextTried.includes(c.videoId));
        if (nextCand) {
          setYtActiveLabel(nextCand.title);
          setYtActiveVideoId(nextCand.videoId);
          return;
        }
      }

      setYtStatus('error');
      if (code === 101 || code === 150) {
        setYtError(
          'This video disables embedded playback. Paste a different YouTube link/ID (e.g., Lyrics or Audio version) above.'
        );
      } else {
        setYtError(
          'Could not play this YouTube video inside the car screen. Paste a valid YouTube link or Video ID above.'
        );
      }
    };

    loadYouTubeIframeApi()
      .then((YT) => {
        if (cancelled || !ytHostRef.current) return;

        if (ytPlayerRef.current && ytHostRef.current.querySelector('iframe')) {
          try {
            ytPlayerRef.current.loadVideoById(ytActiveVideoId);
            setYtStatus('ready');
          } catch {
            destroyYouTubePlayer();
            setYtUseDirectIframe(true);
            setYtStatus('ready');
          }
          return;
        }

        destroyYouTubePlayer();
        const origin = typeof window !== 'undefined' ? window.location.origin : '';
        const playerVars: Record<string, string | number> = {
          autoplay: 1,
          playsinline: 1,
          rel: 0,
          modestbranding: 1,
        };
        if (origin) playerVars.origin = origin;

        const mountTarget = document.createElement('div');
        mountTarget.className = 'w-full h-full';
        ytHostRef.current.innerHTML = '';
        ytHostRef.current.appendChild(mountTarget);

        const player = new YT.Player(mountTarget, {
          host: 'https://www.youtube-nocookie.com',
          width: '100%',
          height: '100%',
          videoId: ytActiveVideoId,
          playerVars,
          events: {
            onReady: () => {
              if (cancelled) return;
              setYtStatus('ready');
            },
            onError: (e) => {
              if (cancelled) return;
              tryNextCandidate(ytActiveVideoId, e.data);
            },
          },
        });
        ytPlayerRef.current = player;
      })
      .catch(() => {
        if (cancelled) return;
        // Fallback to direct privacy-enhanced embed iframe inside the car screen
        destroyYouTubePlayer();
        setYtUseDirectIframe(true);
        setYtStatus('ready');
      });

    return () => {
      cancelled = true;
    };
  }, [isAdmin, activeTab, ytActiveVideoId, ytUseDirectIframe]);

  // Free video decoder & destroy YouTube player on unmount
  useEffect(() => {
    return () => {
      releaseVideoMemory();
      destroyYouTubePlayer();
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Pause & release inactive media when switching tabs
  const switchTab = (next: CinemaTab) => {
    if (next === activeTab) return;
    if (activeTab === 'videos') {
      releaseVideoMemory();
      setVideoPlaying(false);
    }
    if (activeTab === 'youtube') {
      destroyYouTubePlayer();
      setYtUseDirectIframe(false);
    }
    if (activeTab === 'music' && (next === 'videos' || next === 'youtube')) {
      // Avoid audio clash when watching video/YouTube
      universalCarAudioEngine.pause();
    }
    if (activeTab === 'playlist' && scrollContainerRef.current) {
      savedScrollRef.current = scrollContainerRef.current.scrollTop;
    }
    setPrevTab(activeTab);
    setActiveTab(next);
  };

  const handleClose = () => {
    releaseVideoMemory();
    destroyYouTubePlayer();
    onClose();
  };

  const triggerYouTubePlay = async (raw: string, fromPlaylist = false) => {
    const trimmed = raw.trim();
    if (!trimmed) return;
    // Pause car MP3s so audio doesn't overlap
    universalCarAudioEngine.pause();

    if (fromPlaylist) {
      if (scrollContainerRef.current) {
        savedScrollRef.current = scrollContainerRef.current.scrollTop;
      }
      setPrevTab('playlist');
      setActiveTab('youtube');
    }

    setYtInput(trimmed);
    setYtError(null);
    setYtUseDirectIframe(false);

    const directId = extractYouTubeVideoId(trimmed);
    if (directId) {
      setYtCandidates([]);
      setYtTriedIds([directId]);
      setYtActiveLabel(trimmed);
      setYtActiveVideoId(directId);
      return;
    }

    // 1) Try backend /api/youtube/search (Express in dev, Netlify Function in prod)
    // 2) Fall back to client-side public Piped/Invidious search APIs if unavailable on host
    const reqId = ++ytSearchIdRef.current;
    setYtStatus('searching');
    setYtCandidates([]);
    setYtActiveLabel(trimmed);
    setYtActiveVideoId(null);

    let list: YouTubeSearchItem[] = [];
    let failReason = '';

    try {
      const res = await fetch(`/api/youtube/search?q=${encodeURIComponent(trimmed)}`);
      if (reqId !== ytSearchIdRef.current) return;
      const ct = (res.headers.get('content-type') || '').toLowerCase();
      if (!ct.includes('application/json')) {
        failReason = res.ok ? 'Search endpoint returned HTML instead of JSON' : `HTTP ${res.status}`;
      } else {
        const data = (await res.json()) as { results?: YouTubeSearchItem[]; error?: string };
        if (reqId !== ytSearchIdRef.current) return;
        if (!res.ok) {
          failReason = data.error || `HTTP ${res.status}`;
        } else {
          list = Array.isArray(data.results)
            ? data.results
                .filter((r) => YT_VIDEO_ID_RE.test(r.videoId))
                .map((r) => ({
                  ...r,
                  channel: r.channel || 'YouTube',
                  duration: r.duration || '',
                  thumbnail: safeYouTubeThumb(r.thumbnail, r.videoId),
                }))
            : [];
          if (list.length === 0) {
            failReason = data.error || '0 videos matched';
          }
        }
      }
    } catch (err) {
      if (reqId !== ytSearchIdRef.current) return;
      failReason = err instanceof Error ? err.message : 'Network error';
    }

    if (list.length === 0) {
      const fallback = await searchYouTubeClientFallback(trimmed);
      if (reqId !== ytSearchIdRef.current) return;
      if (fallback.results.length > 0) {
        list = fallback.results;
      } else if (!failReason) {
        failReason = fallback.error || 'No search results returned';
      } else if (fallback.error) {
        failReason = `${failReason} (${fallback.error})`;
      }
    }

    if (list.length === 0) {
      setYtStatus('error');
      setYtError(`Search failed: ${failReason || 'no results'} - paste link works`);
      return;
    }

    const ranked = [...list].sort((a, b) => scoreEmbedFriendly(b.title) - scoreEmbedFriendly(a.title));
    setYtCandidates(ranked);
    setYtTriedIds([ranked[0].videoId]);
    setYtActiveLabel(ranked[0].title);
    setYtActiveVideoId(ranked[0].videoId);
  };

  const handleToggleMp4Play = () => {
    const v = videoRef.current;
    if (!v || !resolvedVideoSrc) return;
    setVideoPlayError(null);
    universalCarAudioEngine.pause();

    if (v.paused) {
      v.volume = videoVolume;
      v.muted = false;
      const p = v.play();
      if (p && typeof p.then === 'function') {
        p.then(() => setVideoPlaying(true)).catch(() => {
          setVideoPlaying(false);
          setVideoPlayError('Tap Play on the video controls to start playback on this device.');
        });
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
            // Ignore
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
        // Ignore
      }
    }
  };

  // Filtered user MP3 list (matches title, artist, or original filename)
  const filteredMp3s = useMemo(() => {
    const q = mp3Query.trim().toLowerCase();
    if (!q) return carSnap.tracks;
    return carSnap.tracks.filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        t.artist.toLowerCase().includes(q) ||
        t.filename.toLowerCase().includes(q)
    );
  }, [carSnap.tracks, mp3Query]);

  // Filtered A–Z YouTube song list with original 1–N playlist numbers
  const filteredSongs = useMemo(() => {
    const indexed = songs.map((name, i) => ({ num: i + 1, name }));
    const q = playlistQuery.trim().toLowerCase();
    if (!q) return indexed;
    return indexed.filter(
      (item) => item.name.toLowerCase().includes(q) || String(item.num).includes(q)
    );
  }, [songs, playlistQuery]);

  const totalHeight = filteredSongs.length * PLAYLIST_ROW_HEIGHT;
  const startIdx = Math.max(0, Math.floor(scrollTop / PLAYLIST_ROW_HEIGHT) - PLAYLIST_OVERSCAN);
  const visibleCount = Math.ceil(PLAYLIST_VIEWPORT_HEIGHT / PLAYLIST_ROW_HEIGHT) + PLAYLIST_OVERSCAN * 2;
  const endIdx = Math.min(filteredSongs.length, startIdx + visibleCount);
  const visibleRows = filteredSongs.slice(startIdx, endIdx);

  if (!isAdmin) return null;

  const activeVideo = CAR_CINEMA_VIDEOS[videoIdx] ?? CAR_CINEMA_VIDEOS[0];
  const otherVideo = CAR_CINEMA_VIDEOS.find((v) => v.id !== activeVideo.id) ?? null;
  const otherVideoSrc = otherVideo ? videoSrcMap[otherVideo.id] ?? null : null;

  return (
    <div className="absolute inset-1.5 sm:inset-3 z-20 flex items-center justify-center pointer-events-none">
      <div className="pointer-events-auto relative w-full max-w-2xl max-h-full flex flex-col rounded-2xl bg-[#0B0C10]/98 border border-[#D4AF37]/60 shadow-[0_0_40px_rgba(212,175,55,0.22)] overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-2 px-3 py-2 bg-[#12100E] border-b border-[#D4AF37]/25 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <Tv className="w-4 h-4 text-[#D4AF37] shrink-0" />
            <span className="text-xs font-semibold text-[#F5EFE4] truncate">Car Cinema</span>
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

        {/* 4 Tabs: Videos | YouTube | Music (MP3s) | Playlist (YouTube songs.txt) */}
        <div className="grid grid-cols-4 gap-1 p-1.5 bg-[#0E0C0A] border-b border-white/10 shrink-0">
          <button
            type="button"
            onClick={() => switchTab('videos')}
            className={`min-h-[34px] px-1.5 rounded-lg text-[10px] sm:text-[11px] font-semibold flex items-center justify-center gap-1 border transition ${
              activeTab === 'videos'
                ? 'bg-[#D4AF37] border-[#D4AF37] text-[#0A0A0A]'
                : 'bg-[#171310] border-white/10 text-[#CFC5B6] hover:border-[#D4AF37]/45'
            }`}
          >
            <Film className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">Videos</span>
          </button>

          <button
            type="button"
            onClick={() => switchTab('youtube')}
            className={`min-h-[34px] px-1.5 rounded-lg text-[10px] sm:text-[11px] font-semibold flex items-center justify-center gap-1 border transition ${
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
            onClick={() => switchTab('music')}
            className={`min-h-[34px] px-1.5 rounded-lg text-[10px] sm:text-[11px] font-semibold flex items-center justify-center gap-1 border transition ${
              activeTab === 'music'
                ? 'bg-[#D4AF37] border-[#D4AF37] text-[#0A0A0A]'
                : 'bg-[#171310] border-white/10 text-[#CFC5B6] hover:border-[#D4AF37]/45'
            }`}
          >
            <Music className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">Music</span>
          </button>

          <button
            type="button"
            onClick={() => switchTab('playlist')}
            className={`min-h-[34px] px-1.5 rounded-lg text-[10px] sm:text-[11px] font-semibold flex items-center justify-center gap-1 border transition ${
              activeTab === 'playlist'
                ? 'bg-[#D4AF37] border-[#D4AF37] text-[#0A0A0A]'
                : 'bg-[#171310] border-white/10 text-[#CFC5B6] hover:border-[#D4AF37]/45'
            }`}
          >
            <ListMusic className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">YT List</span>
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 overflow-y-auto bg-[#0A0A0C]">
          {/* TAB 1: LOCAL MP4 VIDEOS */}
          {activeTab === 'videos' && (
            <div>
              <div className="flex items-center justify-between gap-2 px-3 py-1.5 bg-[#12100E] border-b border-white/10">
                <span className="text-[11px] text-[#EBD078] truncate">{activeVideo.title}</span>
                <div className="flex items-center gap-1 shrink-0">
                  {CAR_CINEMA_VIDEOS.map((vid, idx) => (
                    <button
                      key={vid.id}
                      type="button"
                      onClick={() => {
                        releaseVideoMemory();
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

              <div className="relative bg-black aspect-video w-full max-h-[250px] sm:max-h-[280px] flex items-center justify-center">
                {videoCheckState === 'checking' && (
                  <div className="flex flex-col items-center gap-2 text-[#EBD078] px-4 text-center">
                    <Loader2 className="w-6 h-6 animate-spin text-[#D4AF37]" />
                    <p className="text-xs">Loading video…</p>
                  </div>
                )}

                {videoCheckState === 'missing' && (
                  <div className="px-6 py-8 text-center space-y-2.5">
                    <Film className="w-8 h-8 text-[#D4AF37]/70 mx-auto" />
                    <p className="text-xs font-semibold text-[#F5EFE4]">
                      Video file missing - re-upload {activeVideo.expectedFilename}
                    </p>
                    <p className="text-[11px] text-[#9A8E7E]">
                      Expected path: /assets/videos/{activeVideo.expectedFilename}
                    </p>
                    <button
                      type="button"
                      onClick={() => setVideoProbeNonce((n) => n + 1)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#D4AF37] text-[#0A0A0A] text-xs font-semibold"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Retry</span>
                    </button>
                  </div>
                )}

                {videoCheckState === 'ready' && resolvedVideoSrc && (
                  <>
                    <video
                      key={`${carId}-${activeVideo.id}-${resolvedVideoSrc}`}
                      ref={videoRef}
                      playsInline
                      controls
                      preload="metadata"
                      onLoadStart={() => {
                        setVideoBuffering(true);
                        setVideoLoadPct(0);
                      }}
                      onLoadedMetadata={(e) => {
                        const saved = readCinemaProgress()[carId];
                        if (saved && saved.videoIdx === videoIdx && saved.time > 0) {
                          e.currentTarget.currentTime = saved.time;
                        }
                        e.currentTarget.volume = videoVolume;
                        setVideoLoadPct(computeBufferedPct(e.currentTarget));
                      }}
                      onProgress={(e) => {
                        setVideoLoadPct(computeBufferedPct(e.currentTarget));
                      }}
                      onWaiting={() => setVideoBuffering(true)}
                      onSeeking={() => setVideoBuffering(true)}
                      onCanPlay={(e) => {
                        setVideoLoadPct(computeBufferedPct(e.currentTarget));
                        setVideoBuffering(false);
                      }}
                      onCanPlayThrough={(e) => {
                        setVideoLoadPct(computeBufferedPct(e.currentTarget));
                        setVideoBuffering(false);
                      }}
                      onPlay={() => {
                        universalCarAudioEngine.pause();
                        setVideoPlaying(true);
                        setVideoPlayError(null);
                      }}
                      onPlaying={() => {
                        setVideoBuffering(false);
                        setVideoPlaying(true);
                      }}
                      onPause={() => {
                        setVideoPlaying(false);
                        setVideoBuffering(false);
                        if (videoRef.current) {
                          saveCinemaProgress(carId, videoIdx, videoRef.current.currentTime);
                        }
                      }}
                      onTimeUpdate={(e) => {
                        if (Math.floor(e.currentTarget.currentTime) % 3 === 0) {
                          saveCinemaProgress(carId, videoIdx, e.currentTarget.currentTime);
                        }
                      }}
                      onEnded={() => {
                        setVideoPlaying(false);
                        setVideoBuffering(false);
                      }}
                      onError={() => {
                        setVideoPlaying(false);
                        setVideoBuffering(false);
                        setVideoCheckState('missing');
                      }}
                      className="w-full h-full object-contain bg-black"
                    >
                      <source src={resolvedVideoSrc} type="video/mp4" />
                    </video>

                    {/* Background preload of inactive video while active video plays (cleaned up on tab switch / close) */}
                    {videoPlaying && otherVideoSrc && (
                      <video
                        key={`preload-${otherVideoSrc}`}
                        ref={preloadVideoRef}
                        src={otherVideoSrc}
                        preload="auto"
                        muted
                        playsInline
                        aria-hidden="true"
                        className="hidden"
                      />
                    )}

                    {videoBuffering && (
                      <div className="pointer-events-none absolute inset-0 bg-black/45 flex flex-col items-center justify-center gap-1.5">
                        <Loader2 className="w-7 h-7 animate-spin text-[#D4AF37]" />
                        <span className="text-[11px] font-semibold text-[#F5EFE4] bg-black/70 px-2 py-0.5 rounded-md tabular-nums">
                          Loading… {videoLoadPct}%
                        </span>
                      </div>
                    )}

                    {!videoPlaying && !videoBuffering && (
                      <button
                        type="button"
                        onClick={handleToggleMp4Play}
                        className="absolute inset-0 m-auto w-14 h-14 rounded-full bg-[#D4AF37]/92 text-[#0A0A0A] flex items-center justify-center shadow-2xl hover:scale-105 transition"
                        aria-label={`Tap to play ${activeVideo.label}`}
                      >
                        <Play className="w-6 h-6 ml-0.5" />
                      </button>
                    )}
                  </>
                )}
              </div>

              {videoPlayError && (
                <div className="px-3 py-1.5 bg-[#1C1212] border-t border-red-500/25 text-[11px] text-[#F5C2C7]">
                  {videoPlayError}
                </div>
              )}

              <div className="flex items-center justify-between gap-2 px-3 py-2 bg-[#12100E] border-t border-white/10">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={videoCheckState !== 'ready'}
                    onClick={handleToggleMp4Play}
                    className="min-h-[32px] px-3 rounded-lg bg-[#D4AF37] text-[#0A0A0A] text-xs font-semibold flex items-center gap-1 disabled:opacity-45"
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
                  disabled={videoCheckState !== 'ready'}
                  onClick={handleFullscreenMp4}
                  className="min-h-[32px] px-2.5 rounded-lg bg-[#1D1813] border border-white/15 text-[#EAE2D3] text-[11px] font-medium flex items-center gap-1 hover:border-[#D4AF37] disabled:opacity-45"
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                  <span>Fullscreen</span>
                </button>
              </div>
            </div>
          )}

          {/* TAB 2: EMBEDDED YOUTUBE PLAYER (plays inside car screen, NO new tab!) */}
          {activeTab === 'youtube' && (
            <div className="flex flex-col">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void triggerYouTubePlay(ytInput, false);
                }}
                className="flex items-center gap-1.5 p-2.5 bg-[#12100E] border-b border-white/10"
              >
                <div className="relative flex-1 min-w-0">
                  <Search className="w-3.5 h-3.5 text-[#D4AF37]/75 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={ytInput}
                    onChange={(e) => setYtInput(e.target.value)}
                    placeholder="Paste YouTube link, Video ID, or search..."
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
                {ytUseDirectIframe && ytActiveVideoId ? (
                  <iframe
                    key={ytActiveVideoId}
                    src={`https://www.youtube-nocookie.com/embed/${ytActiveVideoId}?autoplay=1&playsinline=1&rel=0&modestbranding=1`}
                    title={ytActiveLabel || 'YouTube Video'}
                    className="w-full h-full border-0"
                    allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
                    allowFullScreen
                  />
                ) : (
                  <div
                    ref={ytHostRef}
                    className={ytActiveVideoId && ytStatus !== 'error' ? 'w-full h-full' : 'hidden'}
                  />
                )}

                {ytStatus === 'idle' && !ytActiveVideoId && (
                  <div className="text-center px-6 py-8">
                    <Youtube className="w-9 h-9 text-[#D4AF37]/60 mx-auto mb-2" />
                    <p className="text-xs font-medium text-[#EAE2D3]">
                      Paste a YouTube link, Video ID, or song title above and tap Play
                    </p>
                    <p className="text-[11px] text-[#9A8E7E] mt-1">
                      Plays inside the car screen · Or pick from YT List
                    </p>
                  </div>
                )}

                {(ytStatus === 'searching' || ytStatus === 'loading') && (
                  <div className="pointer-events-none absolute inset-0 bg-black/80 flex items-center justify-center text-xs text-[#EBD078] px-4 text-center">
                    {ytStatus === 'searching'
                      ? 'Finding embeddable stream…'
                      : 'Loading inside car screen…'}
                  </div>
                )}

                {ytStatus === 'error' && (
                  <div className="px-5 py-6 text-center space-y-2">
                    <Youtube className="w-8 h-8 text-[#E89B9B] mx-auto" />
                    <p className="text-xs text-[#F5C2C7] max-w-md mx-auto">
                      {ytError || 'YouTube could not load. Paste a direct link or ID above.'}
                    </p>
                  </div>
                )}
              </div>

              {ytActiveLabel && ytStatus !== 'error' && (
                <div className="px-3 py-2 bg-[#12100E] border-t border-white/10">
                  <p className="text-[11px] text-[#EBD078] truncate">Playing: {ytActiveLabel}</p>
                </div>
              )}

              {ytCandidates.length > 0 && (
                <div className="bg-[#0F0C0A] border-t border-white/10 max-h-[210px] overflow-y-auto divide-y divide-white/5">
                  {ytCandidates.slice(0, 12).map((cand) => {
                    const isActive = ytActiveVideoId === cand.videoId;
                    return (
                      <button
                        key={cand.videoId}
                        type="button"
                        onClick={() => {
                          setYtError(null);
                          setYtUseDirectIframe(false);
                          setYtTriedIds((prev) =>
                            prev.includes(cand.videoId) ? prev : [...prev, cand.videoId]
                          );
                          setYtActiveLabel(cand.title);
                          setYtActiveVideoId(cand.videoId);
                        }}
                        className={`w-full flex items-center gap-2.5 px-2.5 py-2 text-left transition-colors ${
                          isActive
                            ? 'bg-[#D4AF37]/20 border-l-2 border-l-[#D4AF37]'
                            : 'hover:bg-white/5 border-l-2 border-l-transparent'
                        }`}
                        title={cand.title}
                      >
                        <div className="relative w-20 h-[45px] shrink-0 rounded overflow-hidden bg-black border border-white/10">
                          <img
                            src={safeYouTubeThumb(cand.thumbnail, cand.videoId)}
                            alt=""
                            loading="lazy"
                            onError={(e) => {
                              const img = e.currentTarget;
                              const fallback = `https://i.ytimg.com/vi/${cand.videoId}/hqdefault.jpg`;
                              if (img.src !== fallback) img.src = fallback;
                            }}
                            className="w-full h-full object-cover"
                          />
                          {cand.duration && (
                            <span className="absolute bottom-0.5 right-0.5 px-1 rounded bg-black/85 text-[9px] font-medium text-[#F5EFE4] leading-tight">
                              {cand.duration}
                            </span>
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p
                            className={`text-[11px] font-medium line-clamp-2 leading-snug ${
                              isActive ? 'text-[#EBD078]' : 'text-[#F5EFE4]'
                            }`}
                          >
                            {cand.title}
                          </p>
                          <p className="text-[10px] text-[#9A8E7E] truncate mt-0.5">
                            {cand.channel || 'YouTube'}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: LOCAL USER MP3 MUSIC ONLY (ZERO classical / ZERO stock / separate from YT List) */}
          {activeTab === 'music' && (
            <div className="flex flex-col">
              {/* Transport Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-[#12100E] border-b border-white/10">
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-[#F5EFE4] truncate">
                    {carSnap.currentTrack ? carSnap.currentTrack.title : 'My MP3s'}
                  </p>
                  <p className="text-[10px] text-[#9A8E7E] truncate">
                    {carSnap.currentTrack
                      ? carSnap.currentTrack.artist
                      : 'No songs yet'}
                  </p>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    disabled={carSnap.tracks.length === 0}
                    onClick={() => universalCarAudioEngine.prevTrack()}
                    className="h-8 w-8 rounded-lg bg-[#1B1714] border border-white/15 text-[#EAE2D3] flex items-center justify-center disabled:opacity-40"
                    aria-label="Previous MP3"
                  >
                    <SkipBack className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={carSnap.tracks.length === 0}
                    onClick={() => universalCarAudioEngine.togglePlayPause(carId)}
                    className="h-8 px-3 rounded-lg bg-[#D4AF37] text-[#0A0A0A] text-xs font-semibold flex items-center gap-1 disabled:opacity-40"
                    aria-label={carSnap.isPlaying ? 'Pause MP3' : 'Play MP3'}
                  >
                    {carSnap.isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                    <span>{carSnap.isPlaying ? 'Pause' : 'Play'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={carSnap.tracks.length === 0}
                    onClick={() => universalCarAudioEngine.nextTrack()}
                    className="h-8 w-8 rounded-lg bg-[#1B1714] border border-white/15 text-[#EAE2D3] flex items-center justify-center disabled:opacity-40"
                    aria-label="Next MP3"
                  >
                    <SkipForward className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Search + Volume */}
              <div className="flex flex-wrap items-center gap-2 p-2 bg-[#100D0B] border-b border-white/10">
                <div className="relative flex-1 min-w-[140px]">
                  <Search className="w-3.5 h-3.5 text-[#D4AF37]/75 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={mp3Query}
                    onChange={(e) => setMp3Query(e.target.value)}
                    placeholder="Search my MP3s..."
                    className="w-full h-8 pl-8 pr-2.5 rounded-lg bg-[#1B1714] border border-white/15 text-xs text-[#F5EFE4] placeholder:text-[#9A8E7E] focus:outline-none focus:border-[#D4AF37]"
                    aria-label="Search uploaded MP3s"
                  />
                </div>
                <label className="flex items-center gap-1.5 text-[11px] text-[#CFC5B6] shrink-0">
                  <Volume2 className="w-3.5 h-3.5 text-[#D4AF37]" />
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={carSnap.volume}
                    onChange={(e) => universalCarAudioEngine.setVolume(Number(e.target.value))}
                    className="w-20 accent-[#D4AF37]"
                    aria-label="Car MP3 volume"
                  />
                </label>
              </div>

              {carSnap.audioError && carSnap.tracks.length > 0 && (
                <p className="px-3 py-1.5 text-[11px] text-[#F5C2C7] bg-[#1C1212] border-b border-red-500/20">
                  {carSnap.audioError}
                </p>
              )}

              {carSnap.isScanning ? (
                <div className="py-10 text-center text-xs text-[#EBD078] flex flex-col items-center gap-2">
                  <Loader2 className="w-5 h-5 animate-spin text-[#D4AF37]" />
                  <span>Loading your MP3s…</span>
                </div>
              ) : carSnap.tracks.length === 0 ? (
                <div className="py-10 px-5 text-center space-y-2.5">
                  <Music className="w-8 h-8 text-[#D4AF37]/60 mx-auto" />
                  <p className="text-xs font-semibold text-[#F5EFE4]">No songs yet</p>
                  <p className="text-[11px] text-[#9A8E7E] max-w-sm mx-auto">
                    Upload your MP3s with their original filenames. No classical or stock music is ever loaded as a fallback.
                  </p>
                  <button
                    type="button"
                    onClick={() => void universalCarAudioEngine.scanUserMp3s(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#D4AF37] text-[#0A0A0A] text-xs font-semibold"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Rescan MP3s</span>
                  </button>
                </div>
              ) : filteredMp3s.length === 0 ? (
                <div className="py-8 text-center text-xs text-[#9A8E7E]">
                  No MP3s match &ldquo;{mp3Query}&rdquo;
                </div>
              ) : (
                <div className="max-h-[240px] overflow-y-auto divide-y divide-white/5">
                  {filteredMp3s.map((track, idx) => {
                    const isCurrent = carSnap.currentTrackId === track.id;
                    const active = isCurrent && carSnap.isPlaying;
                    return (
                      <button
                        key={track.id}
                        type="button"
                        onClick={() =>
                          isCurrent
                            ? universalCarAudioEngine.togglePlayPause(carId)
                            : universalCarAudioEngine.playTrack(track.id, carId)
                        }
                        className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 text-left transition ${
                          active
                            ? 'bg-[#D4AF37]/20 text-[#F8E7A6]'
                            : isCurrent
                              ? 'bg-[#1D1610] text-[#EBD078]'
                              : 'hover:bg-[#161310] text-[#EAE2D3]'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="text-[10px] font-mono text-[#D4AF37]/80 w-6 text-right shrink-0">
                            {idx + 1}
                          </span>
                          <div className="min-w-0">
                            <p className="text-xs font-medium truncate">{track.title}</p>
                            <p className="text-[10px] text-[#9A8E7E] truncate">{track.artist}</p>
                          </div>
                        </div>
                        <span className="h-7 px-2 rounded-md bg-[#D4AF37] text-[#0A0A0A] text-[10px] font-semibold flex items-center gap-1 shrink-0">
                          {active ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                          <span>{active ? 'Pause' : 'Play'}</span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB 4: WAVELORD'S YOUTUBE PLAYLIST (songs.txt — separate from local MP3s!) */}
          {activeTab === 'playlist' && (
            <div className="flex flex-col">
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
                    Wavelord&apos;s YouTube Playlist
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
                        placeholder="Search YouTube list (A-Z)..."
                        className="w-full h-8 pl-8 pr-8 rounded-lg bg-[#1B1714] border border-white/15 text-xs text-[#F5EFE4] placeholder:text-[#9A8E7E] focus:outline-none focus:border-[#D4AF37]"
                        aria-label="Filter YouTube song list"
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

                  {songsLoading ? (
                    <div className="py-10 text-center text-xs text-[#EBD078]">
                      Loading YouTube list…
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
                                <span className="text-xs text-[#F0E7D8] truncate" title={row.name}>
                                  {row.name}
                                </span>
                              </div>

                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => void triggerYouTubePlay(row.name, true)}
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
