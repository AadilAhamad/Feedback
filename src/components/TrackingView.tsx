import { useEffect, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Check,
  CheckCircle2,
  Search,
  ThumbsUp,
  XCircle,
} from 'lucide-react';
import { normalizeTrackingId, TRACKING_ID_PATTERN } from '../lib/validation';
import {
  CATEGORY_LABELS,
  FEEDBACK_STATUSES,
  FEEDBACK_TYPE_LABELS,
  PRIORITY_LABELS,
  SENTIMENT_LABELS,
  STATUS_LABELS,
  type FeedbackRecord,
} from '../types/feedback';

interface TrackingViewProps {
  initialTrackingId: string;
  onLookup: (trackingId: string) => Promise<FeedbackRecord | null>;
  onWriteClick: () => void;
}

export function TrackingView({
  initialTrackingId,
  onLookup,
  onWriteClick,
}: TrackingViewProps) {
  const [inputId, setInputId] = useState(initialTrackingId);
  const [result, setResult] = useState<FeedbackRecord | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasSearched, setHasSearched] = useState(false);

  const performLookup = async (rawId: string): Promise<void> => {
    const cleaned = normalizeTrackingId(rawId);
    if (!cleaned) {
      setError('Please enter your tracking ID (for example, VN-8K4P2M).');
      setResult(null);
      setHasSearched(false);
      return;
    }

    if (!TRACKING_ID_PATTERN.test(cleaned)) {
      setError('Tracking IDs use uppercase letters, numbers, and hyphens (e.g. VN-8K4P2M).');
      setResult(null);
      setHasSearched(false);
      return;
    }

    setError(null);
    setIsSearching(true);
    setHasSearched(true);

    try {
      const record = await onLookup(cleaned);
      setResult(record);
      if (!record) {
        setError(`No feedback found with tracking ID "${cleaned}".`);
      }
    } catch {
      setError('Could not check tracking status right now. Please try again.');
      setResult(null);
    } finally {
      setIsSearching(false);
    }
  };

  useEffect(() => {
    if (initialTrackingId) {
      setInputId(initialTrackingId);
      void performLookup(initialTrackingId);
    }
  }, [initialTrackingId]);

  const handleSubmit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    void performLookup(inputId);
  };

  const currentStepIndex = result ? FEEDBACK_STATUSES.indexOf(result.status) : -1;

  return (
    <div className="max-w-3xl mx-auto">
      <div className="mb-8">
        <h1 className="font-display text-3xl font-semibold tracking-tight text-slate-900 mb-2">
          Track anonymous feedback
        </h1>
        <p className="text-[15px] text-slate-600 leading-relaxed">
          Enter the tracking ID shown after you submitted feedback to check its review stage and
          any response from authorized reviewers.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 mb-8"
      >
        <label htmlFor="tracking-id-input" className="block text-sm font-medium text-slate-900 mb-2">
          Tracking ID
        </label>
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1 min-w-0">
            <Search
              className="w-4 h-4 text-slate-400 pointer-events-none absolute left-3 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              id="tracking-id-input"
              type="text"
              value={inputId}
              onChange={(event) => {
                setInputId(event.target.value.toUpperCase());
                if (error) setError(null);
              }}
              placeholder="VN-8K4P2M"
              autoComplete="off"
              className="w-full h-11 pl-9 pr-3 rounded-lg border border-slate-200 bg-slate-50/70 font-mono text-sm uppercase tracking-wide text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
            />
          </div>
          <button
            type="submit"
            disabled={isSearching}
            className="h-11 px-5 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2"
          >
            {isSearching ? 'Checking...' : 'Check Status'}
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2 rounded-lg bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-sm text-rose-800"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-700" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}
      </form>

      {result && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 animate-gentle-enter">
          <div className="flex flex-wrap items-baseline justify-between gap-4 pb-5 border-b border-slate-200 mb-6">
            <div>
              <p className="text-xs text-slate-500 mb-1">Tracking ID</p>
              <p className="font-mono text-2xl font-semibold text-slate-900 tabular-nums">
                {result.trackingId}
              </p>
            </div>
            <div className="text-left sm:text-right">
              <p className="text-xs text-slate-500 mb-1">Current status</p>
              <p className="text-sm font-semibold text-teal-800">
                {STATUS_LABELS[result.status]}
              </p>
            </div>
          </div>

          {/* 4-Step Progress Timeline */}
          <div className="mb-8">
            <ol className="grid grid-cols-2 sm:grid-cols-4 gap-3" aria-label="Feedback progress">
              {FEEDBACK_STATUSES.map((statusStep, index) => {
                const isDone = index < currentStepIndex;
                const isCurrent = index === currentStepIndex;

                return (
                  <li
                    key={statusStep}
                    className={`rounded-lg border p-3 transition-colors ${
                      isCurrent
                        ? 'bg-teal-50 border-teal-300'
                        : isDone
                          ? 'bg-slate-50 border-slate-200'
                          : 'bg-white border-slate-200 opacity-65'
                    }`}
                  >
                    <div className="flex items-center gap-2 mb-1">
                      <span
                        className={`w-5 h-5 rounded-full text-xs font-mono flex items-center justify-center shrink-0 ${
                          isDone || isCurrent
                            ? 'bg-teal-700 text-white'
                            : 'bg-slate-200 text-slate-600'
                        }`}
                      >
                        {isDone ? (
                          <Check className="w-3 h-3" aria-hidden="true" />
                        ) : (
                          index + 1
                        )}
                      </span>
                      <span
                        className={`text-xs font-semibold ${
                          isCurrent ? 'text-teal-900' : 'text-slate-800'
                        }`}
                      >
                        {STATUS_LABELS[statusStep]}
                      </span>
                    </div>
                  </li>
                );
              })}
            </ol>
          </div>

          {/* Metadata summary */}
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-600 mb-4">
            <span className="font-medium text-slate-900">{CATEGORY_LABELS[result.category]}</span>
            <span aria-hidden="true">·</span>
            <span>{SENTIMENT_LABELS[result.sentiment]} sentiment</span>
            <span aria-hidden="true">·</span>
            <span>{FEEDBACK_TYPE_LABELS[result.feedbackType]}</span>
            <span aria-hidden="true">·</span>
            <span>{result.language}</span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1 font-mono tabular-nums">
              <ThumbsUp className="w-3 h-3" aria-hidden="true" />
              {result.upvotes}
            </span>
          </div>

          {(result.priority === 'high' || result.priority === 'emergency') && (
            <div className="flex items-start gap-2 rounded-lg bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-sm text-amber-900 mb-4">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" aria-hidden="true" />
              <span>
                {PRIORITY_LABELS[result.priority]}
                {result.priorityReason ? ` — ${result.priorityReason}` : ''}
              </span>
            </div>
          )}

          <p className="text-[15px] leading-relaxed text-slate-800 whitespace-pre-wrap break-words mb-3">
            {result.message}
          </p>

          {result.englishSummary && (
            <p className="text-sm text-slate-600 italic leading-relaxed mb-4">
              English summary: {result.englishSummary}
            </p>
          )}

          {result.resolutionOutcome === 'solved' ||
          result.resolutionOutcome === 'not_solved' ||
          result.adminNote ? (
            <div
              className={`mt-6 rounded-lg border px-4 py-3 ${
                result.resolutionOutcome === 'solved'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                  : result.resolutionOutcome === 'not_solved'
                    ? 'bg-rose-50 border-rose-200 text-rose-950'
                    : 'bg-slate-50 border-slate-200 text-slate-900'
              }`}
            >
              <div className="flex items-center gap-1.5 text-sm font-semibold mb-1">
                {result.resolutionOutcome === 'solved' ? (
                  <>
                    <CheckCircle2
                      className="w-4 h-4 text-emerald-700 shrink-0"
                      aria-hidden="true"
                    />
                    <span className="text-emerald-800">Solved</span>
                  </>
                ) : result.resolutionOutcome === 'not_solved' ? (
                  <>
                    <XCircle
                      className="w-4 h-4 text-rose-700 shrink-0"
                      aria-hidden="true"
                    />
                    <span className="text-rose-800">Not Solved</span>
                  </>
                ) : (
                  <span>Reviewer response</span>
                )}
              </div>
              <p className="text-sm leading-relaxed whitespace-pre-wrap">
                {result.adminNote
                  ? result.adminNote
                  : result.resolutionOutcome === 'solved'
                    ? 'An authorized reviewer marked this issue as solved.'
                    : 'An authorized reviewer marked this issue as not solved yet.'}
              </p>
            </div>
          ) : (
            <p className="mt-6 pt-5 border-t border-slate-200 text-sm text-slate-500">
              No reviewer update has been posted yet. Check back later with this same tracking ID.
            </p>
          )}

          <div className="mt-5 flex flex-wrap gap-x-6 gap-y-1 text-xs text-slate-500 font-mono tabular-nums">
            {result.createdAt && (
              <span>Submitted: {result.createdAt.toLocaleString()}</span>
            )}
            {result.updatedAt && (
              <span>Updated: {result.updatedAt.toLocaleString()}</span>
            )}
          </div>
        </div>
      )}

      {!result && !hasSearched && (
        <div className="bg-white border border-slate-200 rounded-xl p-8 text-center">
          <p className="text-sm text-slate-600 mb-4">
            Do not have a tracking ID yet? Every new anonymous submission receives one right after
            posting.
          </p>
          <button
            type="button"
            onClick={onWriteClick}
            className="px-4 py-2 text-sm font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 rounded-lg transition-colors cursor-pointer"
          >
            Submit new feedback
          </button>
        </div>
      )}
    </div>
  );
}
