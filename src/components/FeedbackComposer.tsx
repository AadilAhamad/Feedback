import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
  type RefObject,
} from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  Globe,
  Mic,
  MicOff,
  Send,
} from 'lucide-react';
import { MESSAGE_MAX_LENGTH, validateFeedbackInput } from '../lib/validation';
import {
  CATEGORY_LABELS,
  FEEDBACK_LANGUAGES,
  FEEDBACK_TYPE_DESCRIPTIONS,
  FEEDBACK_TYPE_LABELS,
  FEEDBACK_TYPES,
  PRIORITY_LABELS,
  SENTIMENT_LABELS,
  type FeedbackRecord,
  type FeedbackType,
  type Priority,
} from '../types/feedback';

export type PriorityChoice = 'auto' | Priority;

interface FeedbackComposerProps {
  textareaRef: RefObject<HTMLTextAreaElement | null>;
  onSubmitFeedback: (
    message: string,
    feedbackType: FeedbackType,
    language: string,
    priorityChoice: PriorityChoice
  ) => Promise<FeedbackRecord>;
  onTrackId: (trackingId: string) => void;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: { transcript: string };
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;

function getSpeechRecognitionConstructor(): SpeechRecognitionConstructor | null {
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

export function FeedbackComposer({
  textareaRef,
  onSubmitFeedback,
  onTrackId,
}: FeedbackComposerProps) {
  const [message, setMessage] = useState('');
  const [feedbackType, setFeedbackType] = useState<FeedbackType>('general');
  const [priorityChoice, setPriorityChoice] = useState<PriorityChoice>('auto');
  const [language, setLanguage] = useState<string>('Auto-detect');
  const [validationError, setValidationError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [lastSubmitted, setLastSubmitted] = useState<FeedbackRecord | null>(null);
  const [copiedId, setCopiedId] = useState(false);
  const [shakeKey, setShakeKey] = useState(0);

  // Voice input state
  const [isListening, setIsListening] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const baseMessageRef = useRef('');

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        recognitionRef.current.stop();
        recognitionRef.current = null;
      }
    };
  }, []);

  const trimmedLength = message.trim().length;
  const remainingCount = MESSAGE_MAX_LENGTH - message.length;
  const isNearLimit = remainingCount <= 100;
  const isOverLimit = remainingCount < 0;
  const hasVisibleError = Boolean(validationError || submitError);

  const toggleVoiceInput = (): void => {
    setVoiceError(null);

    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
      return;
    }

    const SpeechRec = getSpeechRecognitionConstructor();
    if (!SpeechRec) {
      setVoiceError('Voice input is not supported in this browser. Try Chrome or Edge.');
      return;
    }

    const selectedLang =
      FEEDBACK_LANGUAGES.find((entry) => entry.label === language)?.speechCode ?? 'en-IN';

    const recognition = new SpeechRec();
    recognition.lang = selectedLang;
    recognition.continuous = true;
    recognition.interimResults = true;

    baseMessageRef.current = message.trim().length > 0 ? `${message.trim()} ` : '';

    recognition.onresult = (event) => {
      let transcript = '';
      for (let i = 0; i < event.results.length; i += 1) {
        transcript += event.results[i][0].transcript;
      }
      const combined = `${baseMessageRef.current}${transcript}`.slice(0, MESSAGE_MAX_LENGTH);
      setMessage(combined);
      if (validationError && combined.trim().length > 0) {
        setValidationError(null);
      }
    };

    recognition.onerror = (event) => {
      if (event.error === 'not-allowed') {
        setVoiceError('Microphone access was denied. Enable mic permission to use voice feedback.');
      } else if (event.error === 'no-speech') {
        setVoiceError('No speech detected. Try speaking closer to the microphone.');
      } else if (event.error !== 'aborted') {
        setVoiceError('Voice recognition stopped unexpectedly. You can continue typing.');
      }
      setIsListening(false);
    };

    recognition.onend = () => {
      setIsListening(false);
      recognitionRef.current = null;
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
      setIsListening(true);
      setLastSubmitted(null);
    } catch {
      setVoiceError('Could not start voice recording right now.');
      setIsListening(false);
    }
  };

  const attemptSubmit = async (): Promise<void> => {
    if (isSubmitting) return;

    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
    }

    setSubmitError(null);
    const result = validateFeedbackInput(message, feedbackType);

    if (!result.valid) {
      setValidationError(result.error);
      setShakeKey((prev) => prev + 1);
      textareaRef.current?.focus();
      return;
    }

    setValidationError(null);
    setIsSubmitting(true);

    try {
      const saved = await onSubmitFeedback(
        result.sanitizedMessage,
        feedbackType,
        language,
        priorityChoice
      );
      setMessage('');
      setFeedbackType('general');
      setPriorityChoice('auto');
      setLastSubmitted(saved);
      setCopiedId(false);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : '';
      if (errorMessage.includes('Quota exceeded')) {
        setSubmitError(
          'Daily quota reached. Please try again after midnight Pacific.'
        );
      } else if (errorMessage.trim().length > 0 && !errorMessage.startsWith('{')) {
        setSubmitError(errorMessage);
      } else {
        setSubmitError('Could not analyze and post your feedback right now. Please try again.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    void attemptSubmit();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>): void => {
    if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
      event.preventDefault();
      void attemptSubmit();
    }
  };

  const handleChange = (value: string): void => {
    setMessage(value);
    if (validationError && value.trim().length > 0 && value.trim().length <= MESSAGE_MAX_LENGTH) {
      setValidationError(null);
    }
    if (submitError) setSubmitError(null);
  };

  const handleCopyTrackingId = async (): Promise<void> => {
    if (!lastSubmitted) return;
    try {
      await navigator.clipboard.writeText(lastSubmitted.trackingId);
      setCopiedId(true);
      window.setTimeout(() => setCopiedId(false), 1800);
    } catch {
      setCopiedId(false);
    }
  };

  return (
    <section id="submit" className="scroll-mt-24">
      <div className="mb-6">
        <h1 className="font-display text-[clamp(1.85rem,2.8vw,2.4rem)] leading-[1.12] font-semibold tracking-tight text-slate-900 [text-wrap:balance] mb-2.5">
          Share honest feedback, anonymously.
        </h1>
        <p className="text-[15px] leading-relaxed text-slate-600">
          Write or speak in any language. Feedback is analyzed for sentiment, category, and
          urgency, then given a private tracking ID.
        </p>
      </div>

      {/* Confirmation with Tracking ID + AI Analysis Summary */}
      {lastSubmitted && (
        <div
          role="status"
          aria-live="polite"
          className="mb-5 bg-white border border-teal-300 rounded-xl p-5 animate-gentle-enter"
        >
          <div className="flex items-start justify-between gap-3 mb-3">
            <div className="flex items-center gap-2 text-teal-800 font-medium text-sm">
              <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Submitted anonymously</span>
            </div>
            <button
              type="button"
              onClick={() => setLastSubmitted(null)}
              className="text-xs text-slate-500 hover:text-slate-800 cursor-pointer"
            >
              Dismiss
            </button>
          </div>

          <div className="flex items-center justify-between gap-3 py-2.5 px-3 bg-slate-50 border border-slate-200 rounded-lg mb-3">
            <div>
              <p className="text-xs text-slate-500">Your tracking ID</p>
              <p className="font-mono text-lg font-semibold text-slate-900 tabular-nums tracking-wide">
                {lastSubmitted.trackingId}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void handleCopyTrackingId()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded-md cursor-pointer transition-colors"
            >
              {copiedId ? (
                <>
                  <Check className="w-3.5 h-3.5 text-teal-700" aria-hidden="true" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Copy</span>
                </>
              )}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-600 mb-3">
            <span>{SENTIMENT_LABELS[lastSubmitted.sentiment]} sentiment</span>
            <span aria-hidden="true">·</span>
            <span>{CATEGORY_LABELS[lastSubmitted.category]}</span>
            <span aria-hidden="true">·</span>
            <span>{PRIORITY_LABELS[lastSubmitted.priority]}</span>
            <span aria-hidden="true">·</span>
            <span>{lastSubmitted.language}</span>
          </div>

          {lastSubmitted.priority === 'emergency' && (
            <div className="flex items-start gap-2 rounded-lg bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-800 mb-3">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-rose-700" aria-hidden="true" />
              <span>
                Flagged as urgent for authorized reviewers. If there is immediate physical danger,
                contact campus security or emergency services directly.
              </span>
            </div>
          )}

          <button
            type="button"
            onClick={() => onTrackId(lastSubmitted.trackingId)}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-teal-700 hover:text-teal-900 cursor-pointer"
          >
            Track progress now
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        noValidate
        className={`bg-white border rounded-xl p-6 transition-colors ${
          hasVisibleError ? 'border-rose-300' : 'border-slate-200'
        }`}
      >
        {/* Language & Voice Row */}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="inline-flex items-center gap-2 min-w-0">
            <Globe className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
            <label htmlFor="feedback-language" className="sr-only">
              Feedback language
            </label>
            <select
              id="feedback-language"
              value={language}
              onChange={(event) => setLanguage(event.target.value)}
              className="h-9 px-2.5 rounded-lg border border-slate-200 bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer focus:outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
            >
              {FEEDBACK_LANGUAGES.map((lang) => (
                <option key={lang.label} value={lang.label}>
                  {lang.label}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={toggleVoiceInput}
            aria-pressed={isListening}
            className={`inline-flex items-center gap-1.5 h-9 px-3 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 ${
              isListening
                ? 'bg-rose-50 border-rose-300 text-rose-800'
                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50 hover:border-slate-300'
            }`}
          >
            {isListening ? (
              <>
                <MicOff className="w-3.5 h-3.5 text-rose-700" aria-hidden="true" />
                <span>Stop listening</span>
              </>
            ) : (
              <>
                <Mic className="w-3.5 h-3.5 text-slate-600" aria-hidden="true" />
                <span>Voice input</span>
              </>
            )}
          </button>
        </div>

        {voiceError && (
          <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 mb-4">
            {voiceError}
          </p>
        )}

        <div className="mb-4">
          <div className="flex items-baseline justify-between gap-4 mb-2">
            <label htmlFor="feedback-message" className="text-sm font-medium text-slate-900">
              Your message
            </label>
            <span
              className={`font-mono text-xs tabular-nums ${
                isOverLimit
                  ? 'text-rose-700 font-medium'
                  : isNearLimit
                    ? 'text-amber-700'
                    : 'text-slate-500'
              }`}
              aria-live="polite"
            >
              {message.length.toLocaleString()} / {MESSAGE_MAX_LENGTH.toLocaleString()}
            </span>
          </div>

          <div key={shakeKey} className={validationError ? 'animate-subtle-shake' : undefined}>
            <textarea
              ref={textareaRef}
              id="feedback-message"
              name="message"
              rows={5}
              value={message}
              onChange={(event) => handleChange(event.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={
                isListening
                  ? 'Listening... speak your feedback now.'
                  : 'Example: "The college Wi-Fi is very slow." (English, Hindi, Telugu, or any language)'
              }
              aria-invalid={hasVisibleError}
              aria-describedby={hasVisibleError ? 'feedback-error' : 'feedback-hint'}
              className={`w-full rounded-lg border bg-slate-50/60 px-3.5 py-3 text-[15px] leading-relaxed text-slate-900 placeholder:text-slate-400 resize-y min-h-[128px] max-h-[300px] transition-colors focus:bg-white focus:outline-none focus:ring-2 ${
                hasVisibleError
                  ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-100'
                  : isListening
                    ? 'border-rose-300 focus:border-rose-400 focus:ring-rose-100'
                    : 'border-slate-200 focus:border-teal-600 focus:ring-teal-100'
              }`}
            />
          </div>
        </div>

        <fieldset className="mb-5">
          <legend className="text-sm font-medium text-slate-900 mb-2">Feedback type</legend>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
            {FEEDBACK_TYPES.map((item) => {
              const active = feedbackType === item;
              return (
                <button
                  key={item}
                  type="button"
                  onClick={() => setFeedbackType(item)}
                  aria-pressed={active}
                  className={`py-2 px-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap truncate text-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 ${
                    active
                      ? 'bg-teal-700 border-teal-700 text-white'
                      : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50 hover:border-slate-300'
                  }`}
                >
                  {FEEDBACK_TYPE_LABELS[item]}
                </button>
              );
            })}
          </div>
          <p className="text-xs text-slate-500 mt-2 leading-relaxed">
            {FEEDBACK_TYPE_DESCRIPTIONS[feedbackType]}
          </p>
        </fieldset>

        <fieldset className="mb-5">
          <legend className="text-sm font-medium text-slate-900 mb-2">Priority</legend>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
            {(
              [
                { value: 'auto', label: 'Auto (AI)' },
                { value: 'normal', label: 'Normal' },
                { value: 'high', label: 'High' },
                { value: 'emergency', label: 'Emergency' },
              ] as const
            ).map((option) => {
              const active = priorityChoice === option.value;
              const activeStyle =
                option.value === 'emergency'
                  ? 'bg-rose-700 border-rose-700 text-white'
                  : option.value === 'high'
                    ? 'bg-amber-600 border-amber-600 text-white'
                    : 'bg-teal-700 border-teal-700 text-white';

              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => setPriorityChoice(option.value)}
                  aria-pressed={active}
                  className={`py-2 px-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap truncate text-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 ${
                    active
                      ? activeStyle
                      : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50 hover:border-slate-300'
                  }`}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
          <p className="text-xs text-slate-500 mt-2 leading-relaxed">
            {priorityChoice === 'auto'
              ? 'AI automatically flags urgent safety or high-priority reports.'
              : priorityChoice === 'emergency'
                ? 'Reserved for urgent safety hazards or serious incidents requiring immediate attention.'
                : priorityChoice === 'high'
                  ? 'Use for major disruptions affecting many people.'
                  : 'Standard review timeline for routine feedback.'}
          </p>
        </fieldset>

        {hasVisibleError && (
          <div
            id="feedback-error"
            role="alert"
            className="flex items-start gap-2.5 rounded-lg bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-sm text-rose-800 mb-4 animate-gentle-enter"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-700" aria-hidden="true" />
            <span>{validationError || submitError}</span>
          </div>
        )}

        <div className="flex items-center justify-between gap-4">
          <p id="feedback-hint" className="text-xs text-slate-500">
            {isSubmitting
              ? 'Analyzing sentiment & category...'
              : trimmedLength === 0
                ? 'Message required to post.'
                : 'AI auto-tags category & priority.'}
          </p>

          <button
            type="submit"
            disabled={isSubmitting}
            className={`inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2 ${
              isSubmitting
                ? 'bg-teal-700/75 text-white cursor-wait'
                : 'bg-teal-700 hover:bg-teal-800 text-white'
            }`}
          >
            <Send className="w-4 h-4" aria-hidden="true" />
            {isSubmitting ? 'Analyzing...' : 'Submit Feedback'}
          </button>
        </div>
      </form>
    </section>
  );
}
