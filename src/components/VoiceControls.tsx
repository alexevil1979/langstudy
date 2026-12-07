'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Volume2, Mic, Square, CheckCircle2, AlertCircle, Loader2, Turtle } from 'lucide-react';
import { LanguageCode, ProfileRole } from '@/data/types';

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
        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition ${
          isPlaying
            ? 'bg-brand-600 text-white border-brand-600'
            : 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 hover:bg-slate-200 dark:hover:bg-slate-700'
        }`}
        title="Озвучить в обычном темпе"
      >
        <Volume2 className="w-3.5 h-3.5" />
        <span>Слушать</span>
      </button>
      <button
        type="button"
        onClick={() => speak(text, language, true)}
        className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition ${
          highlightSlow
            ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-300 dark:border-emerald-800 hover:bg-emerald-100'
            : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 hover:bg-slate-100'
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

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const transcriptRef = useRef<string>('');

  useEffect(() => {
    return () => {
      if (audioUrl) URL.revokeObjectURL(audioUrl);
    };
  }, [audioUrl]);

  const startRecording = async () => {
    setErrorMsg('');
    setFeedback(null);
    setTranscript('');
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

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        const url = URL.createObjectURL(blob);
        setAudioUrl(url);

        // Convert audio to base64 for optional server Gemini multimodal analysis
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

      // Launch browser Web Speech Recognition in parallel if supported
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
    setRecording(false);
  };

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center gap-2">
        {!recording ? (
          <button
            type="button"
            onClick={startRecording}
            disabled={evaluating}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl font-semibold text-sm transition shadow-sm ${
              mode === 'dialogue'
                ? 'bg-rose-600 hover:bg-rose-700 text-white'
                : 'bg-brand-600 hover:bg-brand-700 text-white'
            } disabled:opacity-50`}
          >
            <Mic className="w-4 h-4" />
            <span>{mode === 'dialogue' ? 'Голосовой ответ' : 'Записать и проверить'}</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={stopRecording}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-semibold text-sm animate-pulse"
          >
            <Square className="w-4 h-4" />
            <span>Остановить запись</span>
          </button>
        )}

        {evaluating && (
          <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Анализируем речь...</span>
          </span>
        )}
      </div>

      {transcript && (
        <div className="text-xs px-3 py-2 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200">
          <span className="font-semibold">Распознано (STT):</span> {transcript}
        </div>
      )}

      {audioUrl && (
        <div className="flex flex-col sm:flex-row sm:items-center gap-2 p-2.5 rounded-xl bg-slate-100/80 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
          <span className="text-xs font-medium text-slate-600 dark:text-slate-300 shrink-0">
            Ваша запись (послушайте себя):
          </span>
          <audio controls src={audioUrl} className="h-8 w-full max-w-xs" />
        </div>
      )}

      {errorMsg && (
        <div className="flex items-start gap-2 text-xs text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/30 p-2.5 rounded-lg">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      {feedback && mode === 'practice' && (
        <div
          className={`p-3 rounded-xl border text-xs space-y-1.5 ${
            feedback.isPass
              ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800'
              : 'bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800'
          }`}
        >
          <div className="flex items-center justify-between font-semibold">
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4" />
              Разбор произношения ({feedback.similarityScore}%)
            </span>
            <span className="text-[11px] opacity-75">
              {feedback.source === 'gemini-audio' ? 'Gemini Audio' : 'Web Speech STT'}
            </span>
          </div>
          <p>{feedback.toneOrAccentFeedbackRu}</p>
          <p className="font-medium text-slate-700 dark:text-slate-300">{feedback.pronunciationTipRu}</p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">{feedback.honestLimitationRu}</p>
        </div>
      )}
    </div>
  );
}
