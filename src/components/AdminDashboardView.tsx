import { useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  AlertTriangle,
  CheckCircle2,
  LogIn,
  LogOut,
  Save,
  ShieldCheck,
  Trash2,
  XCircle,
} from 'lucide-react';
import { ADMIN_NOTE_MAX_LENGTH } from '../lib/validation';
import {
  ADMIN_EMAIL,
  CATEGORY_LABELS,
  FEEDBACK_STATUSES,
  PRIORITIES,
  PRIORITY_LABELS,
  PRIORITY_WEIGHT,
  SENTIMENT_LABELS,
  STATUS_LABELS,
  type FeedbackRecord,
  type FeedbackStatus,
  type Priority,
  type ResolutionOutcome,
} from '../types/feedback';

interface AdminDashboardViewProps {
  items: FeedbackRecord[];
  user: User | null;
  authReady: boolean;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onUpdateFeedback: (
    item: FeedbackRecord,
    updates: {
      status: FeedbackStatus;
      resolutionOutcome: ResolutionOutcome;
      priority: Priority;
      adminNote: string;
    }
  ) => Promise<void>;
  onDeleteFeedback: (item: FeedbackRecord) => Promise<void>;
}

interface DraftState {
  status: FeedbackStatus;
  resolutionOutcome: ResolutionOutcome;
  priority: Priority;
  adminNote: string;
}

export function AdminDashboardView({
  items,
  user,
  authReady,
  onSignIn,
  onSignOut,
  onUpdateFeedback,
  onDeleteFeedback,
}: AdminDashboardViewProps) {
  const [statusFilter, setStatusFilter] = useState<'all' | FeedbackStatus>('all');
  const [priorityFilter, setPriorityFilter] = useState<'all' | Priority>('all');
  const [drafts, setDrafts] = useState<Record<string, DraftState>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState<string | null>(null);

  const isAuthorizedAdmin =
    Boolean(user) &&
    user?.emailVerified === true &&
    user?.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase();

  const sortedItems = useMemo(() => {
    const filtered = items.filter((item) => {
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (priorityFilter !== 'all' && item.priority !== priorityFilter) return false;
      return true;
    });

    return [...filtered].sort((a, b) => {
      const priorityDiff = PRIORITY_WEIGHT[b.priority] - PRIORITY_WEIGHT[a.priority];
      if (priorityDiff !== 0) return priorityDiff;
      return (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0);
    });
  }, [items, priorityFilter, statusFilter]);

  const urgentCount = useMemo(
    () =>
      items.filter(
        (item) =>
          (item.priority === 'emergency' || item.priority === 'high') &&
          item.status !== 'resolved'
      ).length,
    [items]
  );

  const getDraft = (item: FeedbackRecord): DraftState =>
    drafts[item.id] ?? {
      status: item.status,
      resolutionOutcome: item.resolutionOutcome,
      priority: item.priority,
      adminNote: item.adminNote,
    };

  const updateDraft = (item: FeedbackRecord, patch: Partial<DraftState>): void => {
    const current = getDraft(item);
    setDrafts((prev) => ({
      ...prev,
      [item.id]: { ...current, ...patch },
    }));
  };

  const handleSave = async (item: FeedbackRecord): Promise<void> => {
    const draft = getDraft(item);
    setSavingId(item.id);
    setActionMessage(null);
    try {
      await onUpdateFeedback(item, {
        status: draft.status,
        resolutionOutcome: draft.resolutionOutcome,
        priority: draft.priority,
        adminNote: draft.adminNote.trim().slice(0, ADMIN_NOTE_MAX_LENGTH),
      });
      setActionMessage(`Updated ${item.trackingId}.`);
    } finally {
      setSavingId(null);
    }
  };

  const handleDelete = async (item: FeedbackRecord): Promise<void> => {
    setDeletingId(item.id);
    setActionMessage(null);
    try {
      await onDeleteFeedback(item);
      setActionMessage(`Deleted ${item.trackingId}.`);
    } finally {
      setDeletingId(null);
    }
  };

  const handleLoginClick = async (): Promise<void> => {
    setAuthError(null);
    try {
      await onSignIn();
    } catch {
      setAuthError('Sign-in was canceled or blocked. Please allow popups and try again.');
    }
  };

  if (!authReady) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-500">
        Checking reviewer session...
      </div>
    );
  }

  if (!user) {
    return (
      <div className="max-w-lg mx-auto bg-white border border-slate-200 rounded-xl p-8 text-center">
        <div className="w-11 h-11 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center mx-auto mb-4">
          <ShieldCheck className="w-5 h-5" aria-hidden="true" />
        </div>
        <h1 className="font-display text-2xl font-semibold text-slate-900 mb-2">
          Authorized reviewer portal
        </h1>
        <p className="text-sm text-slate-600 leading-relaxed mb-6">
          Sign in with your authorized Google account to review priority alerts, update feedback
          status, and post official responses visible via tracking IDs.
        </p>
        {authError && (
          <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2 mb-4">
            {authError}
          </p>
        )}
        <button
          type="button"
          onClick={() => void handleLoginClick()}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors cursor-pointer"
        >
          <LogIn className="w-4 h-4" aria-hidden="true" />
          Sign in with Google
        </button>
      </div>
    );
  }

  if (!isAuthorizedAdmin) {
    return (
      <div className="max-w-lg mx-auto bg-white border border-slate-200 rounded-xl p-8 text-center">
        <h1 className="font-display text-xl font-semibold text-slate-900 mb-2">
          Reviewer access required
        </h1>
        <p className="text-sm text-slate-600 leading-relaxed mb-6">
          You are signed in as <span className="font-medium text-slate-900">{user.email}</span>,
          which is not authorized to change feedback statuses or priorities.
        </p>
        <button
          type="button"
          onClick={() => void onSignOut()}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
        >
          <LogOut className="w-4 h-4" aria-hidden="true" />
          Sign out
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-slate-200">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-slate-900 mb-1">
            Admin triage queue
          </h1>
          <p className="text-sm text-slate-600">
            Signed in as {user.email} · {urgentCount} active high-priority / emergency{' '}
            {urgentCount === 1 ? 'report' : 'reports'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => void onSignOut()}
          className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded-lg cursor-pointer self-start sm:self-auto"
        >
          <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
          Sign out
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <label className="sr-only" htmlFor="admin-priority-filter">
            Filter by priority
          </label>
          <select
            id="admin-priority-filter"
            value={priorityFilter}
            onChange={(event) => setPriorityFilter(event.target.value as 'all' | Priority)}
            className="h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 cursor-pointer"
          >
            <option value="all">All priorities</option>
            {PRIORITIES.map((prio) => (
              <option key={prio} value={prio}>
                {PRIORITY_LABELS[prio]}
              </option>
            ))}
          </select>

          <label className="sr-only" htmlFor="admin-status-filter">
            Filter by status
          </label>
          <select
            id="admin-status-filter"
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value as 'all' | FeedbackStatus)}
            className="h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 cursor-pointer"
          >
            <option value="all">All statuses</option>
            {FEEDBACK_STATUSES.map((st) => (
              <option key={st} value={st}>
                {STATUS_LABELS[st]}
              </option>
            ))}
          </select>
        </div>

        {actionMessage && (
          <p role="status" className="text-xs font-medium text-teal-800">
            {actionMessage}
          </p>
        )}
      </div>

      {sortedItems.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-600">
          No feedback items match these filters.
        </div>
      ) : (
        <div className="space-y-4">
          {sortedItems.map((item) => {
            const draft = getDraft(item);
            const hasChanges =
              draft.status !== item.status ||
              draft.resolutionOutcome !== item.resolutionOutcome ||
              draft.priority !== item.priority ||
              draft.adminNote !== item.adminNote;

            return (
              <article
                key={item.id}
                className={`bg-white border rounded-xl p-5 sm:p-6 ${
                  item.priority === 'emergency'
                    ? 'border-rose-300'
                    : item.priority === 'high'
                      ? 'border-amber-300'
                      : 'border-slate-200'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                    <span className="font-mono font-semibold text-slate-900">
                      {item.trackingId}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{CATEGORY_LABELS[item.category]}</span>
                    <span aria-hidden="true">·</span>
                    <span>{SENTIMENT_LABELS[item.sentiment]}</span>
                    <span aria-hidden="true">·</span>
                    <span>{item.language}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{item.upvotes} upvotes</span>
                  </div>

                  {(item.priority === 'emergency' || item.priority === 'high') && (
                    <span
                      className={`inline-flex items-center gap-1 text-xs font-semibold ${
                        item.priority === 'emergency' ? 'text-rose-700' : 'text-amber-700'
                      }`}
                    >
                      <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                      {PRIORITY_LABELS[item.priority]}
                    </span>
                  )}
                </div>

                <p className="text-[15px] leading-relaxed text-slate-900 whitespace-pre-wrap break-words mb-2">
                  {item.message}
                </p>

                {item.englishSummary && (
                  <p className="text-sm text-slate-600 italic mb-2">
                    English summary: {item.englishSummary}
                  </p>
                )}

                {item.priorityReason && (
                  <p className="text-xs text-amber-800 mb-4">
                    Priority note: {item.priorityReason}
                  </p>
                )}

                {/* Solved / Not Solved Outcome Control */}
                <div className="pt-4 mt-4 border-t border-slate-100 space-y-3">
                  <div>
                    <p className="text-xs font-medium text-slate-600 mb-2">
                      Resolution result (visible to all users)
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          updateDraft(item, {
                            resolutionOutcome: 'solved',
                            status: 'resolved',
                          })
                        }
                        aria-pressed={draft.resolutionOutcome === 'solved'}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                          draft.resolutionOutcome === 'solved'
                            ? 'bg-emerald-700 border-emerald-700 text-white'
                            : 'bg-white border-slate-200 text-slate-700 hover:bg-emerald-50 hover:border-emerald-300 hover:text-emerald-800'
                        }`}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                        Solved
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          updateDraft(item, {
                            resolutionOutcome: 'not_solved',
                            status:
                              draft.status === 'resolved' ? 'under_review' : draft.status,
                          })
                        }
                        aria-pressed={draft.resolutionOutcome === 'not_solved'}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                          draft.resolutionOutcome === 'not_solved'
                            ? 'bg-rose-700 border-rose-700 text-white'
                            : 'bg-white border-slate-200 text-slate-700 hover:bg-rose-50 hover:border-rose-300 hover:text-rose-800'
                        }`}
                      >
                        <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                        Not Solved
                      </button>

                      <button
                        type="button"
                        onClick={() => updateDraft(item, { resolutionOutcome: 'pending' })}
                        aria-pressed={draft.resolutionOutcome === 'pending'}
                        className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                          draft.resolutionOutcome === 'pending'
                            ? 'bg-slate-800 border-slate-800 text-white'
                            : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        Pending
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-start">
                    <div className="md:col-span-3">
                      <label className="block text-xs text-slate-500 mb-1">Status</label>
                      <select
                        value={draft.status}
                        onChange={(event) =>
                          updateDraft(item, { status: event.target.value as FeedbackStatus })
                        }
                        className="w-full h-9 px-2.5 rounded-lg border border-slate-200 bg-slate-50 text-xs font-medium text-slate-800 cursor-pointer"
                      >
                        {FEEDBACK_STATUSES.map((st) => (
                          <option key={st} value={st}>
                            {STATUS_LABELS[st]}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="md:col-span-3">
                      <label className="block text-xs text-slate-500 mb-1">Priority</label>
                      <select
                        value={draft.priority}
                        onChange={(event) =>
                          updateDraft(item, { priority: event.target.value as Priority })
                        }
                        className="w-full h-9 px-2.5 rounded-lg border border-slate-200 bg-slate-50 text-xs font-medium text-slate-800 cursor-pointer"
                      >
                        {PRIORITIES.map((prio) => (
                          <option key={prio} value={prio}>
                            {PRIORITY_LABELS[prio]}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="md:col-span-6">
                      <label className="block text-xs text-slate-500 mb-1">
                        Public message (visible to all users)
                      </label>
                      <input
                        type="text"
                        maxLength={ADMIN_NOTE_MAX_LENGTH}
                        value={draft.adminNote}
                        onChange={(event) => updateDraft(item, { adminNote: event.target.value })}
                        placeholder={
                          draft.resolutionOutcome === 'solved'
                            ? 'Explain how this issue was solved...'
                            : draft.resolutionOutcome === 'not_solved'
                              ? 'Explain why this is not solved yet...'
                              : 'Share a progress update visible to everyone...'
                        }
                        className="w-full h-9 px-3 rounded-lg border border-slate-200 bg-slate-50 text-xs text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:border-teal-600"
                      />
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => void handleDelete(item)}
                    disabled={deletingId === item.id}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-50 rounded-lg cursor-pointer transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    {deletingId === item.id ? 'Removing...' : 'Delete'}
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleSave(item)}
                    disabled={savingId === item.id || !hasChanges}
                    className={`inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                      hasChanges
                        ? 'bg-teal-700 hover:bg-teal-800 text-white'
                        : 'bg-slate-100 text-slate-400 cursor-default'
                    }`}
                  >
                    <Save className="w-3.5 h-3.5" aria-hidden="true" />
                    {savingId === item.id ? 'Saving...' : 'Save update'}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
