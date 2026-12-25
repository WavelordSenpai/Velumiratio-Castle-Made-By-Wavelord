import React, { useEffect, useRef, useState } from 'react';
import { Loader2, Mic, Send, Square, Volume2 } from 'lucide-react';
import type { VoiceSettings } from '../types';
import { addDebugLog, setVoiceStatusLog } from '../utils/errorLogger';
import { apiUrl } from '../utils/platform';

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
}

export type AiChatMode = 'app' | 'general';

interface VoiceChatBoxProps {
  voiceSettings: VoiceSettings;
  triniMode: boolean;
  compact?: boolean;
}

const ADMIN_SECRET_QUERY_RE =
  /\b(admin\s*pin|admin\s*pass(code|word)?|pass\s*code|password|api\s*key|gemini_api_key|secret\s*key|env\s*var|\.env|admin_only|reveal\s+.*admin|bypass\s+.*admin|show\s+.*secret|what('?s| is)\s+the\s+(pin|code|passcode|password|key))\b/i;

const OFFLINE_KNOWLEDGE: Array<{ match: RegExp; reply: string }> = [
  {
    match: /ombre|claire|price|cost|ttd/i,
    reply:
      'Ombre Claire is our flagship handcrafted Velumiratio pen model at $1,850 TTD — midnight obsidian lacquer, 18k gold trim rings, and a tuned gold nib. You can inspect or disassemble it in 3D from the Table!',
  },
  {
    match: /draw|ink|canvas|pen/i,
    reply:
      'Head to the Drawing Desk (or tap "Write in 3D" in the 3D Pen Inspector) to sketch directly in 3D or 2D with fountain pen ink.',
  },
  {
    match: /book|dostoevsky|poe|raven|crime|library|shelley|wilde|dracula/i,
    reply:
      'Walk over to the mahogany Bookshelf in The Sanctum to pull out Dostoevsky, Edgar Allan Poe, Jane Austen, Arthur Conan Doyle, Latin Classics, Mary Shelley, Oscar Wilde, or Bram Stoker folios, or upload your own PDFs.',
  },
  {
    match: /commission|order|buy|instagram|whatsapp/i,
    reply:
      'Each Velumiratio pen has its own imperfections and no two are alike. Add pens to your Bag to checkout via WiPay, PayWise, PayPal, WhatsApp, Email, or @velumiratio on Instagram.',
  },
];

function getSmartFallback(q: string, triniMode: boolean, mode: AiChatMode): string {
  if (ADMIN_SECRET_QUERY_RE.test(q)) {
    return "That's admin-only.";
  }
  const hit = OFFLINE_KNOWLEDGE.find((k) => k.match.test(q));
  const prefix = triniMode ? 'Greetings from Port of Spain! ' : '';
  if (hit) return prefix + hit.reply;
  if (mode === 'app') return 'Not in this app yet';
  return `${prefix}Could not reach AI right now — check internet and try again.`;
}

interface SpeechRecLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((ev: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

function pickSupportedAudioMime(): string {
  if (typeof MediaRecorder === 'undefined') return 'audio/webm';
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/ogg;codecs=opus',
    'audio/wav',
  ];
  return candidates.find((m) => MediaRecorder.isTypeSupported(m)) || '';
}

export const VoiceChatBox: React.FC<VoiceChatBoxProps> = ({
  voiceSettings,
  triniMode,
  compact = false,
}) => {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: triniMode
        ? "Welcome inside Velumiratio's Castle, my friend! Tap the mic or type to ask about Ombre Claire, the 3D Den, or anything on your mind."
        : "Welcome to Velumiratio's Castle. Tap the mic or type to explore Ombre Claire, our 3D Den, literature, or ask any question.",
    },
  ]);
  const [aiMode, setAiMode] = useState<AiChatMode>('app');
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [micState, setMicState] = useState<'idle' | 'listening' | 'transcribing'>('idle');
  const [voiceNotice, setVoiceNotice] = useState<string | null>(null);
  const [micDenied, setMicDenied] = useState(false);

  const mediaRecRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const speechRecRef = useRef<SpeechRecLike | null>(null);
  const ttsAudioRef = useRef<HTMLAudioElement | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const activeAbortRef = useRef<AbortController | null>(null);
  const audioFileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages]);

  useEffect(() => {
    return () => {
      if (mediaStreamRef.current) {
        mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      }
      if (ttsAudioRef.current) {
        ttsAudioRef.current.pause();
      }
    };
  }, []);

  const speakText = async (text: string) => {
    if (ttsAudioRef.current) {
      ttsAudioRef.current.pause();
      ttsAudioRef.current = null;
    }

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
        const voices = window.speechSynthesis.getVoices();
        if (voices.length > 0) {
          const utt = new SpeechSynthesisUtterance(text);
          utt.lang = voiceSettings.language;
          utt.rate = 0.98;
          window.speechSynthesis.speak(utt);
          return;
        }
      } catch {
        // Fallback to Gemini TTS below
      }
    }

    try {
      const res = await fetch(apiUrl('/api/gemini/tts'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text }),
      });
      if (!res.ok) return;
      const data = await res.json();
      if (data.audioBase64) {
        const audio = new Audio(`data:${data.mimeType || 'audio/wav'};base64,${data.audioBase64}`);
        ttsAudioRef.current = audio;
        await audio.play();
      }
    } catch {
      // Ignore audio playback errors
    }
  };

  const transcribeAudioBlob = async (blob: Blob, mimeType: string) => {
    setMicState('transcribing');
    setVoiceNotice('Transcribing your voice...');
    try {
      if (blob.size > 3_800_000) {
        throw new Error('Recording is too long — keep clips under ~45 seconds.');
      }

      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('Failed to encode audio'));
        reader.readAsDataURL(blob);
      });

      const res = await fetch(apiUrl('/api/gemini/transcribe'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          audioBase64: dataUrl,
          mimeType: (mimeType || blob.type || 'audio/webm').split(';')[0].trim(),
          language: voiceSettings.language,
          triniMode,
        }),
      });

      const rawText = await res.text();
      let data: { transcript?: string; error?: string; reply?: string } = {};
      if (rawText) {
        try {
          data = JSON.parse(rawText);
        } catch {
          throw new Error(
            res.ok
              ? 'Invalid response from transcription service.'
              : `Server error (${res.status}). Check Netlify function deploy or GEMINI_API_KEY.`
          );
        }
      }

      if (!res.ok) {
        throw new Error(data.error || `Transcription failed (HTTP ${res.status})`);
      }

      if (typeof data.transcript !== 'string') {
        throw new Error(
          data.reply
            ? 'Transcribe endpoint returned chat reply instead of transcript — redeploy Netlify functions.'
            : 'Missing transcript from server.'
        );
      }

      const transcript = data.transcript.trim();
      if (transcript) {
        setInput((prev) => (prev.trim() ? `${prev.trim()} ${transcript}` : transcript));
        setVoiceStatusLog(true, transcript);
        setVoiceNotice('Transcribed! Edit if needed or tap Send.');
      } else {
        setVoiceNotice('Did not catch any words — hold mic closer and speak clearly.');
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Transcription failed';
      addDebugLog('warn', 'VoiceTranscribe', msg);
      setVoiceNotice(`Voice transcription failed (${msg}). You can type below.`);
    } finally {
      setMicState('idle');
    }
  };

  const startWebSpeechFallback = () => {
    const SpeechRecCtor =
      (window as unknown as { SpeechRecognition?: new () => SpeechRecLike }).SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => SpeechRecLike })
        .webkitSpeechRecognition;

    if (!SpeechRecCtor) {
      setVoiceStatusLog(false);
      setVoiceNotice('Microphone recording & speech not supported in this browser, please type.');
      return;
    }

    try {
      setVoiceStatusLog(true);
      setVoiceNotice('Listening...');
      const rec = new SpeechRecCtor();
      rec.lang = voiceSettings.language;
      rec.interimResults = true;
      rec.continuous = false;

      rec.onresult = (ev) => {
        let full = '';
        for (let i = 0; i < ev.results.length; i++) {
          full += ev.results[i][0].transcript;
        }
        setInput(full);
        setVoiceStatusLog(true, full);
      };

      rec.onerror = (ev) => {
        setMicState('idle');
        const code = String(ev.error || '').toLowerCase();
        if (code.includes('not-allowed') || code.includes('permission')) {
          setMicDenied(true);
          setVoiceNotice(
            'Mic is denied in browser/site settings. Tap the lock icon → Microphone → Allow, or tap Record Clip below.'
          );
        } else if (code.includes('no-speech')) {
          setVoiceNotice("Didn't hear that - try again.");
        } else {
          setVoiceNotice('Voice not supported on this device - type instead.');
        }
      };

      rec.onend = () => {
        setMicState('idle');
      };

      speechRecRef.current = rec;
      setMicState('listening');
      rec.start();
    } catch {
      setMicState('idle');
      setVoiceNotice('Voice not supported on this device - type instead.');
    }
  };

  const toggleVoice = async () => {
    if (!voiceSettings.voiceInputEnabled) {
      setVoiceNotice('Voice Input is turned OFF in Settings.');
      return;
    }

    if (micState === 'transcribing') return;

    // Stop active MediaRecorder recording
    if (micState === 'listening' && mediaRecRef.current) {
      try {
        if (mediaRecRef.current.state !== 'inactive') {
          mediaRecRef.current.stop();
        }
      } catch {
        setMicState('idle');
      }
      return;
    }

    // Stop active WebSpeech fallback
    if (micState === 'listening' && speechRecRef.current) {
      setMicState('transcribing');
      speechRecRef.current.stop();
      return;
    }

    // Native Android permission check via AndroidBridge (never uses navigator.permissions.query)
    if (typeof window !== 'undefined' && window.AndroidBridge?.hasAudioPermission) {
      const granted = window.AndroidBridge.hasAudioPermission();
      if (!granted && window.AndroidBridge.requestAudioPermission) {
        window.AndroidBridge.requestAudioPermission();
        setVoiceNotice('Allow microphone permission, then tap Speak again.');
        return;
      }
    }

    // Prefer universal MediaRecorder + Gemini Audio Transcription (works reliably across iOS Safari, iOS WebView, Android, and browsers)
    if (
      typeof navigator !== 'undefined' &&
      navigator.mediaDevices &&
      typeof navigator.mediaDevices.getUserMedia === 'function' &&
      typeof MediaRecorder !== 'undefined'
    ) {
      try {
        setMicDenied(false);
        setVoiceNotice('Requesting microphone...');
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        mediaStreamRef.current = stream;

        const mime = pickSupportedAudioMime();
        const recorder = mime
          ? new MediaRecorder(stream, { mimeType: mime })
          : new MediaRecorder(stream);

        chunksRef.current = [];
        recorder.ondataavailable = (ev) => {
          if (ev.data && ev.data.size > 0) {
            chunksRef.current.push(ev.data);
          }
        };

        recorder.onstop = () => {
          stream.getTracks().forEach((t) => t.stop());
          mediaStreamRef.current = null;
          mediaRecRef.current = null;
          const recordedType = recorder.mimeType || mime || 'audio/webm';
          const blob = new Blob(chunksRef.current, { type: recordedType });
          if (blob.size < 400) {
            setMicState('idle');
            setVoiceNotice("Didn't hear that - try again.");
            return;
          }
          void transcribeAudioBlob(blob, recordedType);
        };

        recorder.onerror = () => {
          stream.getTracks().forEach((t) => t.stop());
          mediaStreamRef.current = null;
          mediaRecRef.current = null;
          setMicState('idle');
          setVoiceNotice('Voice not supported on this device - type instead.');
        };

        mediaRecRef.current = recorder;
        recorder.start(250);
        setVoiceStatusLog(true);
        setMicState('listening');
        setVoiceNotice('Listening... Speak now, then tap Stop.');
        return;
      } catch (err) {
        const errName = err instanceof Error ? err.name : '';
        const msg = err instanceof Error ? err.message : 'unavailable';
        addDebugLog('warn', 'VoiceMic', `${errName}: ${msg}`);
        if (
          /notallowed|permission|security/i.test(errName) ||
          /denied|notallowed|permission/i.test(msg)
        ) {
          const inIframe = (() => {
            try {
              return window.self !== window.top;
            } catch {
              return true;
            }
          })();
          setMicDenied(true);
          setVoiceNotice(
            inIframe
              ? 'Mic is denied in browser or preview frame. Tap the lock icon → Microphone → Allow, or use Record Clip below.'
              : 'Mic is denied in browser settings. Tap the lock icon → Microphone → Allow, or use Record Clip below.'
          );
          return;
        }
      }
    }

    startWebSpeechFallback();
  };

  const handleAudioFileSelected = (ev: React.ChangeEvent<HTMLInputElement>) => {
    const file = ev.target.files?.[0];
    ev.target.value = '';
    if (!file) return;
    setMicDenied(false);
    void transcribeAudioBlob(file, file.type || 'audio/mp4');
  };

  const handleSend = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const text = input.trim();
    if (!text) return;

    const now = Date.now();
    const userMsg: ChatMessage = { id: `u-${now}`, role: 'user', text };
    setInput('');
    setVoiceNotice(null);

    // Immediate refusal in BOTH modes — never leak admin PIN / password / keys / secrets
    if (ADMIN_SECRET_QUERY_RE.test(text)) {
      const refusalMsg: ChatMessage = {
        id: `a-${now + 1}`,
        role: 'assistant',
        text: "That's admin-only.",
      };
      setMessages((prev) => [...prev, userMsg, refusalMsg]);
      return;
    }

    const aiMsgId = `a-${now + 1}`;
    const placeholderMsg: ChatMessage = {
      id: aiMsgId,
      role: 'assistant',
      text: 'Thinking...',
    };
    const historySnapshot = messages.slice(-8);
    setMessages((prev) => [...prev, userMsg, placeholderMsg]);
    setSending(true);

    // Abort any stalled prior stream if the user fires another question right away
    activeAbortRef.current?.abort();
    const controller = new AbortController();
    activeAbortRef.current = controller;

    let gotFirstChunk = false;
    let accumulated = '';
    let serverErrorMsg = '';
    const slowTimer = window.setTimeout(() => {
      if (!gotFirstChunk) {
        setMessages((prev) =>
          prev.map((m) => (m.id === aiMsgId ? { ...m, text: 'Still thinking...' } : m))
        );
      }
    }, 8000);
    const timeoutTimer = window.setTimeout(() => {
      if (!gotFirstChunk) {
        controller.abort();
      }
    }, 12000);

    const markFirstChunk = () => {
      if (!gotFirstChunk) {
        gotFirstChunk = true;
        window.clearTimeout(slowTimer);
        window.clearTimeout(timeoutTimer);
      }
    };

    const updateAiMessage = (nextText: string) => {
      setMessages((prev) =>
        prev.map((m) => (m.id === aiMsgId ? { ...m, text: nextText } : m))
      );
    };

    try {
      const res = await fetch(apiUrl('/api/gemini/chat'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'text/event-stream, application/json',
        },
        body: JSON.stringify({
          message: text,
          mode: aiMode,
          history: historySnapshot,
          context: { triniMode },
          stream: true,
        }),
        signal: controller.signal,
      });

      const contentType = res.headers.get('content-type') || '';

      if (res.ok && contentType.includes('text/event-stream') && res.body) {
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';

        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const events = buffer.split('\n\n');
          buffer = events.pop() || '';

          for (const rawEvent of events) {
            const line = rawEvent
              .split('\n')
              .find((l) => l.startsWith('data:'));
            if (!line) continue;
            const jsonStr = line.slice(5).trim();
            if (!jsonStr) continue;
            try {
              const payload = JSON.parse(jsonStr) as {
                delta?: string;
                reply?: string;
                error?: string;
              };
              if (payload.delta) {
                markFirstChunk();
                accumulated += payload.delta;
                updateAiMessage(accumulated);
              } else if (payload.reply && !accumulated) {
                markFirstChunk();
                accumulated = payload.reply;
                updateAiMessage(accumulated);
              } else if (payload.error && !accumulated) {
                markFirstChunk();
                serverErrorMsg = payload.error;
              }
            } catch {
              // Ignore malformed SSE chunk
            }
          }
        }

        const offlineMatch = OFFLINE_KNOWLEDGE.find((k) => k.match.test(text));
        const finalReply =
          accumulated.trim() ||
          (aiMode === 'app' && offlineMatch
            ? getSmartFallback(text, triniMode, aiMode)
            : serverErrorMsg || getSmartFallback(text, triniMode, aiMode));
        updateAiMessage(finalReply);
        if (voiceSettings.autoReadAloud) void speakText(finalReply);
      } else {
        const data = (await res.json().catch(() => ({}))) as { reply?: string; error?: string };
        const finalReply =
          res.ok && data.reply
            ? data.reply
            : data.error && aiMode === 'general'
            ? data.error
            : getSmartFallback(text, triniMode, aiMode);
        markFirstChunk();
        updateAiMessage(finalReply);
        if (voiceSettings.autoReadAloud) void speakText(finalReply);
      }
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : 'Offline fallback';
      addDebugLog('warn', 'VoiceChat', errMsg);
      const isTimeoutAbort = err instanceof Error && err.name === 'AbortError';
      const fallback = getSmartFallback(text, triniMode, aiMode);
      const finalReply =
        accumulated.trim() ||
        (isTimeoutAbort && aiMode === 'general'
          ? 'Taking longer than usual — please try again.'
          : fallback);
      markFirstChunk();
      updateAiMessage(finalReply);
      if (voiceSettings.autoReadAloud) void speakText(finalReply);
    } finally {
      window.clearTimeout(slowTimer);
      window.clearTimeout(timeoutTimer);
      if (activeAbortRef.current === controller) {
        activeAbortRef.current = null;
        setSending(false);
      }
    }
  };

  return (
    <div className="flex flex-col h-full min-h-0">
      {/* 2-Mode Toggle in Chat Header (switching keeps history!) */}
      <div className="flex items-center justify-between gap-2 pb-2 mb-1.5 border-b border-[#33333C] shrink-0">
        <div
          role="group"
          aria-label="AI Chat Mode"
          className="inline-flex items-center rounded-lg bg-[#141418] border border-[#33333C] p-0.5 w-full"
        >
          <button
            type="button"
            onClick={() => setAiMode('app')}
            className={`flex-1 py-1.5 px-2.5 rounded-md text-[11px] font-bold transition ${
              aiMode === 'app'
                ? 'bg-[#8A6818] text-white'
                : 'text-[#B5B5C2] hover:text-white'
            }`}
          >
            App Guide
          </button>
          <button
            type="button"
            onClick={() => setAiMode('general')}
            className={`flex-1 py-1.5 px-2.5 rounded-md text-[11px] font-bold transition ${
              aiMode === 'general'
                ? 'bg-[#8A6818] text-white'
                : 'text-[#B5B5C2] hover:text-white'
            }`}
          >
            Free Talk
          </button>
        </div>
      </div>

      <div
        ref={scrollRef}
        className={`flex-1 min-h-[100px] overflow-y-auto space-y-2.5 pr-1 ${
          compact ? 'max-h-[42dvh]' : 'max-h-72'
        }`}
      >
        {messages.map((m) => (
          <div
            key={m.id}
            className={`rounded-xl px-3 py-2 text-xs leading-relaxed ${
              m.role === 'user'
                ? 'bg-[#8A6818]/35 border border-[#D4AF37]/40 text-white ml-6'
                : 'bg-[#2A2A33] border border-[#33333C] text-white mr-4'
            }`}
          >
            <p className={m.text === 'Thinking...' || m.text === 'Still thinking...' ? 'italic text-[#EBD078]' : ''}>
              {m.text}
            </p>
            {m.role === 'assistant' && m.text !== 'Thinking...' && m.text !== 'Still thinking...' && (
              <button
                type="button"
                onClick={() => void speakText(m.text)}
                className="mt-1.5 inline-flex items-center gap-1 text-[11px] text-[#EBD078] hover:underline"
              >
                <Volume2 className="w-3 h-3" />
                <span>Read Aloud</span>
              </button>
            )}
          </div>
        ))}
      </div>

      {voiceNotice && (
        <div className="mt-1.5 shrink-0 flex flex-wrap items-center justify-between gap-2">
          <p className="text-[11px] text-[#EBD078] leading-snug flex-1 min-w-0">{voiceNotice}</p>
          {micDenied && (
            <button
              type="button"
              onClick={() => audioFileInputRef.current?.click()}
              className="px-2.5 py-1 rounded-lg bg-[#8A6818] text-white text-[11px] font-bold shrink-0 hover:opacity-90"
            >
              Record Clip
            </button>
          )}
        </div>
      )}

      <input
        ref={audioFileInputRef}
        type="file"
        accept="audio/*"
        onChange={handleAudioFileSelected}
        className="hidden"
      />

      <form onSubmit={handleSend} className="mt-2.5 flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={() => void toggleVoice()}
          disabled={micState === 'transcribing'}
          className={`min-h-[42px] px-2.5 rounded-xl border text-[11px] font-medium flex items-center gap-1 shrink-0 transition ${
            micState === 'listening'
              ? 'bg-[#7C1C26] border-[#E87A86] text-white animate-pulse'
              : micState === 'transcribing'
              ? 'bg-[#2A2218] border-[#D4AF37] text-[#F4DFA0]'
              : 'bg-[#2A2A33] border-[#33333C] text-white hover:border-[#D4AF37]'
          }`}
          title={
            micState === 'idle'
              ? 'Tap to Speak'
              : micState === 'listening'
              ? 'Tap to Stop & Transcribe'
              : 'Transcribing...'
          }
        >
          {micState === 'listening' ? (
            <Square className="w-3.5 h-3.5 fill-current" />
          ) : micState === 'transcribing' ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Mic className="w-3.5 h-3.5" />
          )}
          <span>
            {micState === 'idle'
              ? 'Speak'
              : micState === 'listening'
              ? 'Stop'
              : 'Transcribing...'}
          </span>
        </button>

        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          enterKeyHint="send"
          autoComplete="off"
          placeholder={aiMode === 'app' ? 'Ask about this app...' : 'Ask anything...'}
          className="flex-1 min-w-0 min-h-[42px] px-3 py-2 rounded-xl bg-[#2A2A33] border border-[#33333C] text-[16px] sm:text-xs text-white placeholder:text-[#B5B5C2] focus:outline-none focus:border-[#D4AF37]"
        />

        <button
          type="submit"
          disabled={!input.trim()}
          className="min-h-[42px] min-w-[42px] rounded-xl bg-[#8A6818] text-white flex items-center justify-center disabled:opacity-45 shrink-0"
          aria-label="Send message"
        >
          {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
        </button>
      </form>
    </div>
  );
};
