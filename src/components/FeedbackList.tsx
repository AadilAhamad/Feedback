import { useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  MessageSquareText,
  RotateCcw,
  Search,
  ThumbsUp,
  X,
  XCircle,
} from 'lucide-react';
import {
  CATEGORY_LABELS,
  FEEDBACK_CATEGORIES,
  FEEDBACK_TYPE_LABELS,
  PRIORITY_LABELS,
  PRIORITY_WEIGHT,
  SENTIMENT_LABELS,
  SENTIMENTS,
  STATUS_LABELS,
  type FeedbackCategory,
  type FeedbackRecord,
  type Sentiment,
  type SortOrder,
} from '../types/feedback';

interface FeedbackListProps {
  items: FeedbackRecord[];
  isLoading: boolean;
  loadError: string | null;
  sessionSubmittedIds: ReadonlySet<string>;
  upvotedIds: ReadonlySet<string>;
  onUpvote: (item: FeedbackRecord) => Promise<void>;
  onTrackId: (trackingId: string) => void;
  onRetry: () => void;
  onFocusComposer: () => void;
}

type CategoryFilter = 'all' | FeedbackCategory;
type SentimentFilter = 'all' | Sentiment;

function formatRelativeTime(date: Date | null): string {
  if (!date) return 'Just now';

  const diffSeconds = Math.floor((Date.now() - date.getTime()) / 1000);
  if (diffSeconds < 45) return 'Just now';
  if (diffSeconds < 3600) return `${Math.floor(diffSeconds / 60)}m ago`;
  if (diffSeconds < 86400) return `${Math.floor(diffSeconds / 3600)}h ago`;
  if (diffSeconds < 604800) return `${Math.floor(diffSeconds / 86400)}d ago`;

  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: date.getFullYear() !== new Date().getFullYear() ? 'numeric' : undefined,
  });
}

function getSentimentTextClass(sentiment: Sentiment): string {
  if (sentiment === 'positive') return 'text-emerald-700 font-medium';
  if (sentiment === 'negative') return 'text-rose-700 font-medium';
  return 'text-slate-600 font-medium';
}

export function FeedbackList({
  items,
  isLoading,
  loadError,
  sessionSubmittedIds,
  upvotedIds,
  onUpvote,
  onTrackId,
  onRetry,
  onFocusComposer,
}: FeedbackListProps) {
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all');
  const [sentimentFilter, setSentimentFilter] = useState<SentimentFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortOrder, setSortOrder] = useState<SortOrder>('newest');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [upvotingId, setUpvotingId] = useState<string | null>(null);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredItems = useMemo(() => {
    const matches = items.filter((item) => {
      if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
      if (sentimentFilter !== 'all' && item.sentiment !== sentimentFilter) return false;
      if (normalizedQuery.length > 0) {
        const haystack = [
          item.message,
          item.englishSummary,
          item.trackingId,
          CATEGORY_LABELS[item.category],
          FEEDBACK_TYPE_LABELS[item.feedbackType],
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(normalizedQuery)) return false;
      }
      return true;
    });

    if (sortOrder === 'oldest') {
      return [...matches].reverse();
    }
    if (sortOrder === 'upvotes') {
      return [...matches].sort((a, b) => b.upvotes - a.upvotes);
    }
    if (sortOrder === 'priority') {
      return [...matches].sort((a, b) => PRIORITY_WEIGHT[b.priority] - PRIORITY_WEIGHT[a.priority]);
    }
    return matches;
  }, [categoryFilter, items, normalizedQuery, sentimentFilter, sortOrder]);

  const hasActiveFilters =
    categoryFilter !== 'all' || sentimentFilter !== 'all' || normalizedQuery.length > 0;

  const handleCopy = async (item: FeedbackRecord): Promise<void> => {
    try {
      await navigator.clipboard.writeText(item.message);
      setCopiedId(item.id);
      window.setTimeout(() => {
        setCopiedId((current) => (current === item.id ? null : current));
      }, 1800);
    } catch {
      setCopiedId(null);
    }
  };

  const handleUpvoteClick = async (item: FeedbackRecord): Promise<void> => {
    if (upvotedIds.has(item.id) || upvotingId === item.id) return;
    setUpvotingId(item.id);
    try {
      await onUpvote(item);
    } finally {
      setUpvotingId(null);
    }
  };

  const clearFilters = (): void => {
    setCategoryFilter('all');
    setSentimentFilter('all');
    setSearchQuery('');
  };

  return (
    <section id="board" className="scroll-mt-24">
      <div className="flex items-baseline justify-between gap-4 pb-4 border-b border-slate-200 mb-5">
        <h2 className="font-display text-2xl font-semibold tracking-tight text-slate-900">
          Community Feedback
        </h2>
        <span className="font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap shrink-0">
          {filteredItems.length} of {items.length}
        </span>
      </div>

      {/* Filter & Search Bar */}
      <div className="space-y-2.5 mb-6">
        <div className="relative">
          <Search
            className="w-4 h-4 text-slate-400 pointer-events-none absolute left-3 top-1/2 -translate-y-1/2"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            placeholder="Search messages, categories, or tracking ID..."
            aria-label="Search submitted messages"
            className="w-full h-10 pl-9 pr-9 rounded-lg border border-slate-200 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100 transition-colors"
          />
          {searchQuery.length > 0 && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 cursor-pointer rounded"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <label className="sr-only" htmlFor="category-filter">
            Filter by AI category
          </label>
          <select
            id="category-filter"
            value={categoryFilter}
            onChange={(event) => setCategoryFilter(event.target.value as CategoryFilter)}
            className="h-10 px-3 rounded-lg border border-slate-200 bg-white text-sm text-slate-700 cursor-pointer focus:outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
          >
            <option value="all">All categories</option>
            {FEEDBACK_CATEGORIES.map((category) => (
              <option key={category} value={category}>
                {CATEGORY_LABELS[category]}
              </option>
            ))}
          </select>

          <label className="sr-only" htmlFor="sentiment-filter">
            Filter by sentiment
          </label>
          <select
            id="sentiment-filter"
            value={sentimentFilter}
            onChange={(event) => setSentimentFilter(event.target.value as SentimentFilter)}
            className="h-10 px-3 rounded-lg border border-slate-200 bg-white text-sm text-slate-700 cursor-pointer focus:outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
          >
            <option value="all">All sentiments</option>
            {SENTIMENTS.map((sentiment) => (
              <option key={sentiment} value={sentiment}>
                {SENTIMENT_LABELS[sentiment]}
              </option>
            ))}
          </select>

          <label className="sr-only" htmlFor="sort-order">
            Sort messages
          </label>
          <select
            id="sort-order"
            value={sortOrder}
            onChange={(event) => setSortOrder(event.target.value as SortOrder)}
            className="h-10 px-3 rounded-lg border border-slate-200 bg-white text-sm text-slate-700 cursor-pointer focus:outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
          >
            <option value="newest">Newest first</option>
            <option value="upvotes">Most upvoted</option>
            <option value="priority">Highest priority</option>
            <option value="oldest">Oldest first</option>
          </select>
        </div>
      </div>

      {/* Loading State */}
      {isLoading && (
        <div className="space-y-3" aria-label="Loading feedback messages">
          {[0, 1, 2].map((skeleton) => (
            <div
              key={skeleton}
              className="bg-white border border-slate-200 rounded-xl p-5 animate-pulse"
            >
              <div className="h-3 w-48 bg-slate-200 rounded mb-3" />
              <div className="h-4 w-full bg-slate-100 rounded mb-2" />
              <div className="h-4 w-2/3 bg-slate-100 rounded" />
            </div>
          ))}
        </div>
      )}

      {/* Error State */}
      {!isLoading && loadError && (
        <div
          role="alert"
          className="bg-white border border-rose-200 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div className="flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-rose-700 shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <p className="text-sm font-medium text-slate-900">Unable to load feedback</p>
              <p className="text-sm text-slate-600 mt-0.5">{loadError}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" aria-hidden="true" />
            Retry
          </button>
        </div>
      )}

      {/* Empty State: No messages yet */}
      {!isLoading && !loadError && items.length === 0 && (
        <div className="bg-white border border-slate-200 rounded-xl px-6 py-12 text-center">
          <div className="w-10 h-10 rounded-lg bg-slate-100 text-slate-500 flex items-center justify-center mx-auto mb-4">
            <MessageSquareText className="w-5 h-5" aria-hidden="true" />
          </div>
          <h3 className="font-display text-lg font-semibold text-slate-900 mb-1.5">
            No feedback yet
          </h3>
          <p className="text-sm text-slate-600 max-w-xs mx-auto mb-6">
            Share the first anonymous note to see AI sentiment, category tagging, and live tracking
            in action.
          </p>
          <button
            type="button"
            onClick={onFocusComposer}
            className="px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors cursor-pointer"
          >
            Write first message
          </button>
        </div>
      )}

      {/* Empty State: No matches */}
      {!isLoading && !loadError && items.length > 0 && filteredItems.length === 0 && (
        <div className="bg-white border border-slate-200 rounded-xl px-6 py-10 text-center">
          <h3 className="font-display text-base font-semibold text-slate-900 mb-1">
            No matching messages
          </h3>
          <p className="text-sm text-slate-600 mb-5">
            Adjust your category, sentiment, or search keyword.
          </p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
            >
              Clear filters
            </button>
          )}
        </div>
      )}

      {/* Feedback Stream */}
      {!isLoading && !loadError && filteredItems.length > 0 && (
        <ul className="space-y-3" aria-label="Submitted anonymous messages">
          {filteredItems.map((item) => {
            const isRecentFromSession = sessionSubmittedIds.has(item.id);
            const isCopied = copiedId === item.id;
            const hasUpvoted = upvotedIds.has(item.id);
            const isUrgent = item.priority === 'emergency' || item.priority === 'high';

            return (
              <li
                key={item.id}
                className={`bg-white border rounded-xl p-5 animate-gentle-enter transition-colors ${
                  item.priority === 'emergency'
                    ? 'border-rose-300'
                    : isRecentFromSession
                      ? 'border-teal-300'
                      : 'border-slate-200'
                }`}
              >
                {/* Unboxed typographic metadata header */}
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                    <span className="font-medium text-slate-800">
                      {CATEGORY_LABELS[item.category]}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className={getSentimentTextClass(item.sentiment)}>
                      {SENTIMENT_LABELS[item.sentiment]}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{STATUS_LABELS[item.status]}</span>
                    <span aria-hidden="true">·</span>
                    <time
                      className="font-mono tabular-nums"
                      dateTime={item.createdAt ? item.createdAt.toISOString() : undefined}
                      title={item.createdAt ? item.createdAt.toLocaleString() : 'Just posted'}
                    >
                      {formatRelativeTime(item.createdAt)}
                    </time>
                  </div>

                  {isUrgent && (
                    <span
                      className={`inline-flex items-center gap-1 text-xs font-medium ${
                        item.priority === 'emergency' ? 'text-rose-700' : 'text-amber-700'
                      }`}
                    >
                      <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                      {PRIORITY_LABELS[item.priority]}
                    </span>
                  )}
                </div>

                {/* Primary Feedback Message */}
                <p className="text-[15px] leading-relaxed text-slate-800 whitespace-pre-wrap break-words">
                  {item.message}
                </p>

                {/* Translation / Summary for non-English feedback */}
                {item.englishSummary && (
                  <p className="mt-2.5 text-sm text-slate-600 italic leading-relaxed">
                    English summary ({item.language}): {item.englishSummary}
                  </p>
                )}

                {/* Public Resolution Verdict & Admin Message (Visible to All) */}
                {(item.resolutionOutcome === 'solved' ||
                  item.resolutionOutcome === 'not_solved' ||
                  item.adminNote) && (
                  <div
                    className={`mt-3 rounded-lg border px-3.5 py-2.5 text-sm ${
                      item.resolutionOutcome === 'solved'
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                        : item.resolutionOutcome === 'not_solved'
                          ? 'bg-rose-50 border-rose-200 text-rose-950'
                          : 'bg-slate-50 border-slate-200 text-slate-800'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 font-semibold text-xs mb-1">
                      {item.resolutionOutcome === 'solved' ? (
                        <>
                          <CheckCircle2
                            className="w-3.5 h-3.5 text-emerald-700 shrink-0"
                            aria-hidden="true"
                          />
                          <span className="text-emerald-800">Solved</span>
                        </>
                      ) : item.resolutionOutcome === 'not_solved' ? (
                        <>
                          <XCircle
                            className="w-3.5 h-3.5 text-rose-700 shrink-0"
                            aria-hidden="true"
                          />
                          <span className="text-rose-800">Not Solved</span>
                        </>
                      ) : (
                        <span className="text-slate-700">Reviewer update</span>
                      )}
                    </div>
                    <p className="text-sm leading-relaxed whitespace-pre-wrap">
                      {item.adminNote
                        ? item.adminNote
                        : item.resolutionOutcome === 'solved'
                          ? 'An authorized reviewer marked this issue as solved.'
                          : 'An authorized reviewer marked this issue as not solved yet.'}
                    </p>
                  </div>
                )}

                {/* Action Footer */}
                <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => void handleUpvoteClick(item)}
                      disabled={hasUpvoted || upvotingId === item.id}
                      aria-pressed={hasUpvoted}
                      aria-label={`Upvote feedback (${item.upvotes})`}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
                        hasUpvoted
                          ? 'bg-teal-50 border-teal-200 text-teal-800 cursor-default'
                          : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50 hover:border-slate-300'
                      }`}
                    >
                      <ThumbsUp className="w-3.5 h-3.5" aria-hidden="true" />
                      <span className="font-mono tabular-nums">{item.upvotes}</span>
                      <span>{hasUpvoted ? 'Upvoted' : 'Upvote'}</span>
                    </button>

                    <span className="text-xs text-slate-500">
                      {FEEDBACK_TYPE_LABELS[item.feedbackType]}
                    </span>
                  </div>

                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => onTrackId(item.trackingId)}
                      className="font-mono text-xs text-slate-500 hover:text-teal-700 transition-colors cursor-pointer tabular-nums"
                      title="View status timeline"
                    >
                      {item.trackingId}
                    </button>

                    <button
                      type="button"
                      onClick={() => void handleCopy(item)}
                      aria-label={isCopied ? 'Message copied' : 'Copy message'}
                      className="inline-flex items-center gap-1 px-2 py-1 text-xs text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors cursor-pointer"
                    >
                      {isCopied ? (
                        <Check className="w-3.5 h-3.5 text-teal-700" aria-hidden="true" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                      <span className="sr-only sm:not-sr-only">
                        {isCopied ? 'Copied' : 'Copy'}
                      </span>
                    </button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
