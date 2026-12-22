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

interface VoiceChatBoxProps {
  voiceSettings: VoiceSettings;
  triniMode: boolean;
  compact?: boolean;
}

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

function getSmartFallback(q: string, triniMode: boolean): string {
  const hit = OFFLINE_KNOWLEDGE.find((k) => k.match.test(q));
  const prefix = triniMode ? 'Greetings from Port of Spain! ' : '';
  if (hit) return prefix + hit.reply;
  return `${prefix}I am the Velumiratio's Castle Steward. Ask me about Ombre Claire ($1,850 TTD), disassembling the 3D pen, drawing with fountain ink, classics in the library, or commissions via @velumiratio.`;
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
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [micState, setMicState] = useState<'idle' | 'listening' | 'transcribing'>('idle');
  const [voiceNotice, setVoiceNotice] = useState<string | null>(null);

  const mediaRecRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const speechRecRef = useRef<SpeechRecLike | null>(null);
  const ttsAudioRef = useRef<HTMLAudioElement | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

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
          mimeType: mimeType || blob.type || 'audio/webm',
          language: voiceSettings.language,
          triniMode,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Transcription error');
      }
      const transcript = String(data.transcript || '').trim();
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
      setVoiceNotice(`Voice transcription unavailable (${msg}). You can type below.`);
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
        setVoiceNotice(`Voice error (${ev.error || 'unavailable'}), type instead.`);
      };

      rec.onend = () => {
        setMicState('idle');
      };

      speechRecRef.current = rec;
      setMicState('listening');
      rec.start();
    } catch {
      setMicState('idle');
      setVoiceNotice('Voice not supported in this browser, type instead.');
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

    // Prefer universal MediaRecorder + Gemini Audio Transcription (works reliably across phones, iOS, Safari, Android, and iframes)
    if (
      typeof navigator !== 'undefined' &&
      navigator.mediaDevices &&
      typeof navigator.mediaDevices.getUserMedia === 'function' &&
      typeof MediaRecorder !== 'undefined'
    ) {
      try {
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
            setVoiceNotice('Recording too short — tap mic, speak your question, then tap Stop.');
            return;
          }
          void transcribeAudioBlob(blob, recordedType);
        };

        recorder.onerror = () => {
          stream.getTracks().forEach((t) => t.stop());
          mediaStreamRef.current = null;
          mediaRecRef.current = null;
          setMicState('idle');
          setVoiceNotice('Microphone recording error. Try again or type below.');
        };

        mediaRecRef.current = recorder;
        recorder.start(250);
        setVoiceStatusLog(true);
        setMicState('listening');
        setVoiceNotice('Listening... Speak now, then tap Stop.');
        return;
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Mic blocked';
        addDebugLog('warn', 'VoiceMic', msg);
        // Fall back to browser SpeechRecognition if getUserMedia rejected only because of missing MediaRecorder API; if permission denied, inform clearly
        if (/denied|notallowed|permission/i.test(msg)) {
          setVoiceNotice('Microphone access was denied. Allow microphone in browser settings and try again.');
          return;
        }
      }
    }

    startWebSpeechFallback();
  };

  const handleSend = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const text = input.trim();
    if (!text || sending) return;

    const userMsg: ChatMessage = { id: `u-${Date.now()}`, role: 'user', text };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setVoiceNotice(null);
    setSending(true);

    try {
      const res = await fetch(apiUrl('/api/gemini/chat'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: text,
          history: messages.slice(-6),
          context: { triniMode },
        }),
      });
      const data = await res.json();
      const reply = res.ok && data.reply ? data.reply : getSmartFallback(text, triniMode);
      const aiMsg: ChatMessage = { id: `a-${Date.now()}`, role: 'assistant', text: reply };
      setMessages((prev) => [...prev, aiMsg]);
      if (voiceSettings.autoReadAloud) void speakText(reply);
    } catch (err) {
      addDebugLog('warn', 'VoiceChat', err instanceof Error ? err.message : 'Offline fallback');
      const reply = getSmartFallback(text, triniMode);
      setMessages((prev) => [...prev, { id: `a-${Date.now()}`, role: 'assistant', text: reply }]);
      if (voiceSettings.autoReadAloud) void speakText(reply);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="flex flex-col h-full">
      <div
        ref={scrollRef}
        className={`flex-1 overflow-y-auto space-y-2.5 pr-1 ${compact ? 'max-h-56' : 'max-h-72'}`}
      >
        {messages.map((m) => (
          <div
            key={m.id}
            className={`rounded-xl px-3 py-2 text-xs leading-relaxed ${
              m.role === 'user'
                ? 'bg-[#D4AF37]/20 border border-[#D4AF37]/35 text-[#F7F1E6] ml-6'
                : 'bg-[#191511] border border-white/10 text-[#DFD5C5] mr-4'
            }`}
          >
            <p>{m.text}</p>
            {m.role === 'assistant' && (
              <button
                type="button"
                onClick={() => void speakText(m.text)}
                className="mt-1.5 inline-flex items-center gap-1 text-[11px] text-[#D4AF37] hover:underline"
              >
                <Volume2 className="w-3 h-3" />
                <span>Read Aloud</span>
              </button>
            )}
          </div>
        ))}
        {sending && <p className="text-[11px] text-[#D4AF37] italic">Steward is thinking...</p>}
      </div>

      {voiceNotice && <p className="text-[11px] text-[#EBD078] mt-1.5">{voiceNotice}</p>}

      <form onSubmit={handleSend} className="mt-2.5 flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => void toggleVoice()}
          disabled={micState === 'transcribing'}
          className={`min-h-[42px] px-2.5 rounded-xl border text-[11px] font-medium flex items-center gap-1 shrink-0 transition ${
            micState === 'listening'
              ? 'bg-[#7C1C26] border-[#E87A86] text-white animate-pulse'
              : micState === 'transcribing'
              ? 'bg-[#2A2218] border-[#D4AF37] text-[#F4DFA0]'
              : 'bg-[#1B1612] border-[#D4AF37]/35 text-[#EBD078] hover:border-[#D4AF37]'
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
          placeholder="Tap Speak or type message..."
          className="flex-1 min-w-0 min-h-[42px] px-3 py-2 rounded-xl bg-[#0A0A0A] border border-white/15 text-xs text-[#F5EFE4] focus:outline-none focus:border-[#D4AF37]"
        />

        <button
          type="submit"
          disabled={sending || !input.trim()}
          className="min-h-[42px] min-w-[42px] rounded-xl bg-[#D4AF37] text-[#0A0A0A] flex items-center justify-center disabled:opacity-45"
          aria-label="Send message"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>
    </div>
  );
};
