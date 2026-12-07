'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Volume2, Mic, Square, CheckCircle2, AlertCircle, Loader2, Turtle } from 'lucide-react';
import { LanguageCode, ProfileRole } from '@/data/types';
import { CircularProgressRing, ConfettiBurst } from '@/components/EdTechUI';

const BCP47_MAP: Record<LanguageCode | 'ru', string> = {
  en: 'en-US',
  th: 'th-TH',
  zh: 'zh-CN',
  ru: 'ru-RU',
};

export function useSpeechPlayer() {
  const [speakingText, setSpeakingText] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const stop = useCallback(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    setSpeakingText(null);
  }, []);

  const speak = useCallback(
    async (text: string, language: LanguageCode | 'ru', slow = false) => {
      stop();
      setSpeakingText(text);

      // Try server Gemini TTS first (returns browser_tts cleanly if disabled or unconfigured)
      if (language !== 'ru') {
        try {
          const res = await fetch('/api/voice/tts', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ text, language, slow }),
          });
          if (res.ok) {
            const data = await res.json();
            if (data.mode === 'audio' && data.audioBase64) {
              const audio = new Audio(`data:${data.mimeType || 'audio/wav'};base64,${data.audioBase64}`);
              audioRef.current = audio;
              audio.onended = () => setSpeakingText(null);
              audio.onerror = () => setSpeakingText(null);
              await audio.play();
              return;
            }
          }
        } catch {
          // Fall back to Web Speech Synthesis
        }
      }

      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        const utter = new SpeechSynthesisUtterance(text);
        const targetLang = BCP47_MAP[language];
        utter.lang = targetLang;
        utter.rate = slow ? 0.72 : 1.0;

        const voices = window.speechSynthesis.getVoices();
        const match =
          voices.find((v) => v.lang.toLowerCase().startsWith(targetLang.toLowerCase())) ??
          voices.find((v) => v.lang.toLowerCase().startsWith(language));
        if (match) utter.voice = match;

        utter.onend = () => setSpeakingText(null);
        utter.onerror = () => setSpeakingText(null);
        window.speechSynthesis.speak(utter);
      } else {
        setSpeakingText(null);
      }
    },
    [stop]
  );

  return { speak, stop, speakingText };
}

export function SpeakButtons({
  text,
  language,
  highlightSlow = false,
}: {
  text: string;
  language: LanguageCode;
  highlightSlow?: boolean;
}) {
  const { speak, speakingText } = useSpeechPlayer();
  const isPlaying = speakingText === text;

  return (
    <div className="inline-flex items-center gap-1.5 flex-wrap">
      <button
        type="button"
        onClick={() => speak(text, language, false)}
        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold border transition-all active:scale-95 ${
          isPlaying
            ? 'bg-indigo-600 text-white border-indigo-700 shadow-sm'
            : 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 hover:border-indigo-300'
        }`}
        title="Озвучить в обычном темпе"
      >
        {isPlaying ? (
          <span className="flex items-center gap-0.5 h-3.5" aria-hidden="true">
            <span className="w-0.5 h-2 bg-white rounded-full animate-eq-bar" />
            <span className="w-0.5 h-3.5 bg-white rounded-full animate-eq-bar" style={{ animationDelay: '0.15s' }} />
            <span className="w-0.5 h-2.5 bg-white rounded-full animate-eq-bar" style={{ animationDelay: '0.3s' }} />
          </span>
        ) : (
          <Volume2 className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
        )}
        <span>{isPlaying ? 'Звучит...' : 'Слушать'}</span>
      </button>
      <button
        type="button"
        onClick={() => speak(text, language, true)}
        className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-bold border transition-all active:scale-95 ${
          highlightSlow
            ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-300 dark:border-emerald-700 hover:bg-emerald-100 shadow-sm'
            : 'bg-white dark:bg-slate-800/80 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100'
        }`}
        title="Озвучить медленно и чётко (0.72×)"
      >
        <Turtle className="w-3.5 h-3.5" />
        <span>Медленно</span>
      </button>
    </div>
  );
}

export interface VoiceEvaluationFeedback {
  recognizedText: string;
  similarityScore: number;
  toneOrAccentFeedbackRu: string;
  pronunciationTipRu: string;
  honestLimitationRu: string;
  isPass: boolean;
  source: string;
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}
interface SpeechRecognitionResultLike {
  0: SpeechRecognitionAlternativeLike;
}
interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}
interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  start: () => void;
  stop: () => void;
}

const DEFAULT_WAVE_BARS = [18, 28, 42, 30, 52, 36, 48, 28, 56, 34, 44, 24, 36, 20];

export function VoicePracticeWidget({
  language,
  speakerRole,
  expectedPhrase,
  expectedTranscription,
  toneInfo,
  sessionId,
  mode = 'practice',
  onTranscriptReady,
  onEvaluated,
}: {
  language: LanguageCode;
  speakerRole: ProfileRole;
  expectedPhrase: string;
  expectedTranscription?: string;
  toneInfo?: string;
  sessionId?: string;
  mode?: 'practice' | 'dialogue';
  onTranscriptReady?: (transcript: string, audioUrl: string | null, score?: number) => void;
  onEvaluated?: (feedback: VoiceEvaluationFeedback) => void;
}) {
  const [recording, setRecording] = useState(false);
  const [evaluating, setEvaluating] = useState(false);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [transcript, setTranscript] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [feedback, setFeedback] = useState<VoiceEvaluationFeedback | null>(null);
  const [waveBars, setWaveBars] = useState<number[]>(DEFAULT_WAVE_BARS);
  const [recSeconds, setRecSeconds] = useState(0);
  const [confettiTrigger, setConfettiTrigger] = useState(0);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const transcriptRef = useRef<string>('');
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const cleanupVisualizer = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (timerRef.current !== null) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (audioCtxRef.current) {
      try {
        audioCtxRef.current.close();
      } catch {}
      audioCtxRef.current = null;
    }
    setWaveBars(DEFAULT_WAVE_BARS);
  }, []);

  useEffect(() => {
    return () => {
      cleanupVisualizer();
      if (audioUrl) URL.revokeObjectURL(audioUrl);
    };
  }, [audioUrl, cleanupVisualizer]);

  const startRecording = async () => {
    setErrorMsg('');
    setFeedback(null);
    setTranscript('');
    setRecSeconds(0);
    transcriptRef.current = '';

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setErrorMsg('Браузер не поддерживает доступ к микрофону (или открыт без HTTPS/localhost).');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      mediaRecorderRef.current = recorder;

      // Live Web Audio API waveform visualizer (fail-safe)
      try {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (AudioCtx) {
          const ctx = new AudioCtx();
          audioCtxRef.current = ctx;
          const src = ctx.createMediaStreamSource(stream);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 64;
          src.connect(analyser);
          const dataArr = new Uint8Array(analyser.frequencyBinCount);

          const tick = () => {
            analyser.getByteFrequencyData(dataArr);
            const nextBars: number[] = [];
            for (let i = 0; i < 14; i += 1) {
              const raw = dataArr[i + 1] ?? 0;
              nextBars.push(Math.max(16, Math.min(100, Math.round((raw / 255) * 100))));
            }
            setWaveBars(nextBars);
            rafRef.current = requestAnimationFrame(tick);
          };
          rafRef.current = requestAnimationFrame(tick);
        }
      } catch {
        // Visualizer optional; recording still proceeds cleanly
      }

      timerRef.current = setInterval(() => {
        setRecSeconds((s) => s + 1);
      }, 1000);

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };

      recorder.onstop = async () => {
        cleanupVisualizer();
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        const url = URL.createObjectURL(blob);
        setAudioUrl(url);

        const arrayBuf = await blob.arrayBuffer();
        const bytes = new Uint8Array(arrayBuf);
        let binary = '';
        for (let i = 0; i < bytes.byteLength; i += 1) {
          binary += String.fromCharCode(bytes[i]);
        }
        const audioBase64 = typeof window !== 'undefined' ? window.btoa(binary) : '';

        const finalTranscript = transcriptRef.current.trim();
        if (mode === 'dialogue') {
          onTranscriptReady?.(finalTranscript, url);
        }

        if (mode === 'practice' || finalTranscript || audioBase64) {
          setEvaluating(true);
          try {
            const res = await fetch('/api/ai/voice-evaluate', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                language,
                expectedPhrase,
                expectedTranscription,
                toneInfo,
                sttTranscript: finalTranscript,
                audioBase64: audioBase64.slice(0, 2_500_000),
                mimeType: blob.type || 'audio/webm',
                speakerRole,
                sessionId,
              }),
            });
            if (res.ok) {
              const data = await res.json();
              setFeedback(data.result);
              if (data.result?.similarityScore >= 85) {
                setConfettiTrigger((c) => c + 1);
              }
              onEvaluated?.(data.result);
              if (mode === 'dialogue' && !finalTranscript && data.result?.recognizedText) {
                onTranscriptReady?.(data.result.recognizedText, url, data.result.similarityScore);
              }
            }
          } catch {
            // Keep recorded playback available
          } finally {
            setEvaluating(false);
          }
        }
      };

      const win = window as unknown as {
        SpeechRecognition?: new () => SpeechRecognitionLike;
        webkitSpeechRecognition?: new () => SpeechRecognitionLike;
      };
      const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
      if (SpeechRec) {
        const rec = new SpeechRec();
        rec.lang = BCP47_MAP[language];
        rec.interimResults = true;
        rec.continuous = true;
        rec.onresult = (ev) => {
          const joined = Array.from(ev.results)
            .map((r) => r[0]?.transcript || '')
            .join(' ')
            .trim();
          transcriptRef.current = joined;
          setTranscript(joined);
        };
        rec.onerror = () => {};
        rec.start();
        recognitionRef.current = rec;
      }

      recorder.start();
      setRecording(true);
    } catch {
      cleanupVisualizer();
      setErrorMsg('Не удалось получить доступ к микрофону. Разрешите микрофон в браузере или введите ответ текстом.');
    }
  };

  const stopRecording = () => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {}
      recognitionRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    cleanupVisualizer();
    setRecording(false);
  };

  const formattedTime = `${String(Math.floor(recSeconds / 60)).padStart(2, '0')}:${String(recSeconds % 60).padStart(2, '0')}`;

  return (
    <div className="space-y-2.5">
      <ConfettiBurst trigger={confettiTrigger} />

      <div className="flex flex-wrap items-center gap-2.5">
        {!recording ? (
          <button
            type="button"
            onClick={startRecording}
            disabled={evaluating}
            className={`btn-3d px-4 py-2.5 text-sm ${
              mode === 'dialogue' ? 'btn-3d-rose' : 'btn-3d-primary'
            }`}
          >
            <Mic className="w-4 h-4" />
            <span>{mode === 'dialogue' ? 'Голосовой ответ' : 'Записать и проверить'}</span>
          </button>
        ) : (
          <div className="flex items-center gap-3 flex-wrap w-full p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 animate-pop-in">
            <button
              type="button"
              onClick={stopRecording}
              className="btn-3d btn-3d-rose px-4 py-2 text-xs shrink-0"
            >
              <Square className="w-3.5 h-3.5 fill-current" />
              <span>Стоп ({formattedTime})</span>
            </button>

            <div className="flex items-center gap-1 h-8 flex-1 min-w-[110px]" aria-label="Уровень микрофона">
              {waveBars.map((pct, i) => (
                <span
                  key={i}
                  className="flex-1 rounded-full bg-gradient-to-t from-rose-500 to-amber-400 transition-all duration-75"
                  style={{ height: `${pct}%` }}
                />
              ))}
            </div>
            <span className="text-[11px] font-bold text-rose-700 dark:text-rose-300 shrink-0">
              Слушаю...
            </span>
          </div>
        )}

        {evaluating && (
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 dark:text-indigo-400">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>AI анализирует речь...</span>
          </span>
        )}
      </div>

      {transcript && (
        <div className="text-xs px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800/80 text-slate-700 dark:text-slate-200 border border-slate-200/70 dark:border-slate-700">
          <span className="font-bold text-indigo-600 dark:text-indigo-400">Распознано (STT):</span> {transcript}
        </div>
      )}

      {audioUrl && (
        <div className="flex flex-col sm:flex-row sm:items-center gap-2 p-2.5 rounded-2xl bg-slate-100/80 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
          <span className="text-xs font-semibold text-slate-600 dark:text-slate-300 shrink-0">
            🎙️ Ваша запись:
          </span>
          <audio controls src={audioUrl} className="h-8 w-full max-w-xs" />
        </div>
      )}

      {errorMsg && (
        <div className="flex items-start gap-2 text-xs text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/30 p-3 rounded-xl border border-rose-200 dark:border-rose-900">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      {feedback && mode === 'practice' && (
        <div
          className={`p-3.5 rounded-2xl border text-xs space-y-2 animate-pop-in ${
            feedback.isPass
              ? 'bg-emerald-50/90 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800'
              : 'bg-amber-50/90 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800'
          }`}
        >
          <div className="flex items-center gap-3">
            <CircularProgressRing
              value={feedback.similarityScore}
              max={100}
              size={54}
              strokeWidth={6}
              colorClass={feedback.isPass ? 'text-emerald-500' : 'text-amber-500'}
              trackClass="text-slate-200 dark:text-slate-700"
              label={`${feedback.similarityScore}%`}
            />
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2 font-bold">
                <span className="inline-flex items-center gap-1.5 text-slate-900 dark:text-white">
                  <CheckCircle2 className={`w-4 h-4 ${feedback.isPass ? 'text-emerald-600' : 'text-amber-600'}`} />
                  Разбор произношения
                </span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-white/80 dark:bg-slate-900/70 text-slate-600 dark:text-slate-300">
                  {feedback.source === 'gemini-audio' ? 'Gemini Audio' : 'Web Speech STT'}
                </span>
              </div>
              <p className="mt-1 text-slate-700 dark:text-slate-200">{feedback.toneOrAccentFeedbackRu}</p>
            </div>
          </div>
          <p className="font-semibold text-slate-800 dark:text-slate-200 bg-white/60 dark:bg-slate-900/50 p-2 rounded-xl">
            💡 {feedback.pronunciationTipRu}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">{feedback.honestLimitationRu}</p>
        </div>
      )}
    </div>
  );
}
