import { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  type DocumentData,
  type Timestamp,
} from 'firebase/firestore';
import { AdminDashboardView } from './components/AdminDashboardView';
import { AnalyticsView } from './components/AnalyticsView';
import { BrandLogo } from './components/BrandLogo';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FeedbackComposer, type PriorityChoice } from './components/FeedbackComposer';
import { FeedbackList } from './components/FeedbackList';
import { Header } from './components/Header';
import { LoginScreen } from './components/LoginScreen';
import { TrackingView } from './components/TrackingView';
import { WelcomeSplash } from './components/WelcomeSplash';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from './lib/firebase';
import { generateTrackingId, validateFeedbackInput } from './lib/validation';
import {
  ADMIN_EMAIL,
  FEEDBACK_CATEGORIES,
  FEEDBACK_STATUSES,
  FEEDBACK_TYPES,
  PRIORITIES,
  RESOLUTION_OUTCOMES,
  SENTIMENTS,
  type AppView,
  type FeedbackAnalysis,
  type FeedbackCategory,
  type FeedbackRecord,
  type FeedbackStatus,
  type FeedbackType,
  type Priority,
  type ResolutionOutcome,
  type Sentiment,
} from './types/feedback';

const FEEDBACK_COLLECTION = 'feedback';
const QUERY_LIMIT = 100;
const UPVOTED_STORAGE_KEY = 'opennote_upvoted_ids';

function isOneOf<T extends string>(allowed: readonly T[], value: unknown): value is T {
  return typeof value === 'string' && (allowed as readonly string[]).includes(value);
}

function mapDocToFeedback(id: string, data: DocumentData): FeedbackRecord | null {
  if (typeof data.message !== 'string' || data.message.trim().length === 0) {
    return null;
  }

  const createdTs = data.createdAt as Timestamp | null | undefined;
  const updatedTs = data.updatedAt as Timestamp | null | undefined;

  // Backward-compatible fallback for early docs created with `topic`
  const rawType = data.feedbackType ?? data.topic;

  return {
    id,
    trackingId: typeof data.trackingId === 'string' && data.trackingId.length > 0 ? data.trackingId : id,
    message: data.message,
    feedbackType: isOneOf<FeedbackType>(FEEDBACK_TYPES, rawType) ? rawType : 'general',
    language: typeof data.language === 'string' && data.language.length > 0 ? data.language : 'English',
    category: isOneOf<FeedbackCategory>(FEEDBACK_CATEGORIES, data.category) ? data.category : 'other',
    sentiment: isOneOf<Sentiment>(SENTIMENTS, data.sentiment) ? data.sentiment : 'neutral',
    priority: isOneOf<Priority>(PRIORITIES, data.priority) ? data.priority : 'normal',
    priorityReason: typeof data.priorityReason === 'string' ? data.priorityReason : '',
    englishSummary: typeof data.englishSummary === 'string' ? data.englishSummary : '',
    status: isOneOf<FeedbackStatus>(FEEDBACK_STATUSES, data.status) ? data.status : 'received',
    resolutionOutcome: isOneOf<ResolutionOutcome>(RESOLUTION_OUTCOMES, data.resolutionOutcome)
      ? data.resolutionOutcome
      : data.status === 'resolved'
        ? 'solved'
        : 'pending',
    adminNote: typeof data.adminNote === 'string' ? data.adminNote : '',
    upvotes: typeof data.upvotes === 'number' && Number.isFinite(data.upvotes) ? data.upvotes : 0,
    createdAt: createdTs?.toDate ? createdTs.toDate() : null,
    updatedAt: updatedTs?.toDate ? updatedTs.toDate() : createdTs?.toDate ? createdTs.toDate() : null,
  };
}

function loadUpvotedIds(): Set<string> {
  try {
    const raw = localStorage.getItem(UPVOTED_STORAGE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set(parsed.filter((v): v is string => typeof v === 'string')) : new Set();
  } catch {
    return new Set();
  }
}

function saveUpvotedIds(ids: Set<string>): void {
  try {
    localStorage.setItem(UPVOTED_STORAGE_KEY, JSON.stringify(Array.from(ids)));
  } catch {
    // Ignore storage quota errors
  }
}

function FeedbackEcosystem() {
  const [activeView, setActiveView] = useState<AppView>('board');
  const [trackingLookupId, setTrackingLookupId] = useState('');
  const [items, setItems] = useState<FeedbackRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [sessionSubmittedIds, setSessionSubmittedIds] = useState<Set<string>>(() => new Set());
  const [upvotedIds, setUpvotedIds] = useState<Set<string>>(() => loadUpvotedIds());
  const [retryCounter, setRetryCounter] = useState(0);
  const [showSplash, setShowSplash] = useState(true);

  // Firebase Auth state for admin portal
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  const isAuthorizedAdmin =
    Boolean(user) &&
    user?.emailVerified === true &&
    user?.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase();

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  // Keep admin view inaccessible to non-admin users if auth changes
  useEffect(() => {
    if (authReady && !isAuthorizedAdmin && activeView === 'admin') {
      setActiveView('board');
    }
  }, [activeView, authReady, isAuthorizedAdmin]);

  // Allow owner to sign in via discreet #admin URL hash
  useEffect(() => {
    const handleHashChange = (): void => {
      if (window.location.hash === '#admin' && isAuthorizedAdmin) {
        setActiveView('admin');
      }
    };
    handleHashChange();
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, [isAuthorizedAdmin]);

  useEffect(() => {
    if (!authReady || !user) {
      setItems([]);
      setIsLoading(false);
      setLoadError(null);
      return;
    }

    setIsLoading(true);
    setLoadError(null);

    const feedbackQuery = query(
      collection(db, FEEDBACK_COLLECTION),
      orderBy('createdAt', 'desc'),
      limit(QUERY_LIMIT)
    );

    const unsubscribe = onSnapshot(
      feedbackQuery,
      (snapshot) => {
        const nextItems: FeedbackRecord[] = [];
        snapshot.forEach((docSnap) => {
          const record = mapDocToFeedback(docSnap.id, docSnap.data());
          if (record) nextItems.push(record);
        });
        setItems(nextItems);
        setIsLoading(false);
        setLoadError(null);
      },
      (error) => {
        setIsLoading(false);
        if (error.message.includes('Quota exceeded')) {
          setLoadError('Daily read quota reached. Please try again after midnight Pacific.');
        } else {
          setLoadError('We could not retrieve messages from the board right now.');
        }
        handleFirestoreError(error, OperationType.LIST, FEEDBACK_COLLECTION);
      }
    );

    return unsubscribe;
  }, [authReady, retryCounter, user]);

  const handleSubmitFeedback = useCallback(
    async (
      rawMessage: string,
      feedbackType: FeedbackType,
      selectedLanguage: string,
      priorityChoice: PriorityChoice
    ): Promise<FeedbackRecord> => {
      const validation = validateFeedbackInput(rawMessage, feedbackType);
      if (!validation.valid) {
        throw new Error(validation.error ?? 'Feedback message cannot be empty.');
      }

      // 1. Server-side Gemini AI analysis (sentiment, smart category, priority, translation summary)
      const response = await fetch('/api/analyze-feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: validation.sanitizedMessage,
          language: selectedLanguage,
        }),
      });

      const payload = (await response.json().catch(() => ({}))) as Partial<FeedbackAnalysis> & {
        error?: string;
      };

      if (!response.ok) {
        throw new Error(
          payload.error || 'AI analysis failed. Please try submitting your feedback again.'
        );
      }

      const sentiment: Sentiment = isOneOf<Sentiment>(SENTIMENTS, payload.sentiment)
        ? payload.sentiment
        : 'neutral';
      const category: FeedbackCategory = isOneOf<FeedbackCategory>(
        FEEDBACK_CATEGORIES,
        payload.category
      )
        ? payload.category
        : 'other';
      const aiPriority: Priority = isOneOf<Priority>(PRIORITIES, payload.priority)
        ? payload.priority
        : 'normal';
      const aiPriorityReason =
        typeof payload.priorityReason === 'string' ? payload.priorityReason.slice(0, 200) : '';

      // Honor submitter priority choice while still escalating genuine AI emergency detections
      let priority: Priority = aiPriority;
      let priorityReason = aiPriorityReason;
      if (priorityChoice !== 'auto') {
        if (aiPriority === 'emergency' && priorityChoice !== 'emergency') {
          priority = 'emergency';
          priorityReason = aiPriorityReason || 'Escalated to Emergency by AI safety check.';
        } else {
          priority = priorityChoice;
          if (priorityChoice === 'emergency' && !priorityReason) {
            priorityReason = 'Marked Emergency by submitter.';
          } else if (priorityChoice === 'high' && !priorityReason) {
            priorityReason = 'Marked High Priority by submitter.';
          } else if (priorityChoice === 'normal') {
            priorityReason = '';
          }
        }
      }

      const englishSummary =
        typeof payload.englishSummary === 'string' ? payload.englishSummary.slice(0, 500) : '';
      const detectedLanguage =
        typeof payload.detectedLanguage === 'string' && payload.detectedLanguage.trim().length > 0
          ? payload.detectedLanguage.trim().slice(0, 40)
          : selectedLanguage === 'Auto-detect'
            ? 'English'
            : selectedLanguage;

      // 2. Store anonymous feedback in Firestore keyed by unique Tracking ID
      const trackingId = generateTrackingId();
      const docPath = `${FEEDBACK_COLLECTION}/${trackingId}`;

      try {
        await setDoc(doc(db, FEEDBACK_COLLECTION, trackingId), {
          trackingId,
          message: validation.sanitizedMessage,
          feedbackType,
          language: detectedLanguage,
          category,
          sentiment,
          priority,
          priorityReason,
          englishSummary,
          status: 'received',
          resolutionOutcome: 'pending',
          adminNote: '',
          upvotes: 0,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        setSessionSubmittedIds((prev) => {
          const next = new Set(prev);
          next.add(trackingId);
          return next;
        });

        return {
          id: trackingId,
          trackingId,
          message: validation.sanitizedMessage,
          feedbackType,
          language: detectedLanguage,
          category,
          sentiment,
          priority,
          priorityReason,
          englishSummary,
          status: 'received',
          resolutionOutcome: 'pending',
          adminNote: '',
          upvotes: 0,
          createdAt: new Date(),
          updatedAt: new Date(),
        };
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, docPath);
      }
    },
    []
  );

  const handleUpvote = useCallback(
    async (item: FeedbackRecord): Promise<void> => {
      if (upvotedIds.has(item.id)) return;
      const docPath = `${FEEDBACK_COLLECTION}/${item.id}`;
      try {
        await updateDoc(doc(db, FEEDBACK_COLLECTION, item.id), {
          upvotes: increment(1),
        });
        setUpvotedIds((prev) => {
          const next = new Set(prev);
          next.add(item.id);
          saveUpvotedIds(next);
          return next;
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, docPath);
      }
    },
    [upvotedIds]
  );

  const handleLookupByTrackingId = useCallback(
    async (trackingId: string): Promise<FeedbackRecord | null> => {
      const docPath = `${FEEDBACK_COLLECTION}/${trackingId}`;
      try {
        const snapshot = await getDoc(doc(db, FEEDBACK_COLLECTION, trackingId));
        if (!snapshot.exists()) return null;
        return mapDocToFeedback(snapshot.id, snapshot.data());
      } catch (error) {
        handleFirestoreError(error, OperationType.GET, docPath);
      }
    },
    []
  );

  const handleUpdateFeedback = useCallback(
    async (
      item: FeedbackRecord,
      updates: {
        status: FeedbackStatus;
        resolutionOutcome: ResolutionOutcome;
        priority: Priority;
        adminNote: string;
      }
    ): Promise<void> => {
      const docPath = `${FEEDBACK_COLLECTION}/${item.id}`;
      try {
        await updateDoc(doc(db, FEEDBACK_COLLECTION, item.id), {
          status: updates.status,
          resolutionOutcome: updates.resolutionOutcome,
          priority: updates.priority,
          adminNote: updates.adminNote,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, docPath);
      }
    },
    []
  );

  const handleDeleteFeedback = useCallback(async (item: FeedbackRecord): Promise<void> => {
    const docPath = `${FEEDBACK_COLLECTION}/${item.id}`;
    try {
      await deleteDoc(doc(db, FEEDBACK_COLLECTION, item.id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, docPath);
    }
  }, []);

  const handleGoogleSignIn = useCallback(async (): Promise<void> => {
    setAuthNotice(null);
    try {
      const credential = await signInWithPopup(auth, googleProvider);
      const signedInEmail = credential.user.email?.toLowerCase() ?? '';
      if (credential.user.emailVerified && signedInEmail === ADMIN_EMAIL.toLowerCase()) {
        setActiveView('admin');
      } else {
        setActiveView('board');
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch {
      setAuthNotice('Google sign-in was canceled or blocked by the browser. Please try again.');
    }
  }, []);

  const handleSignOut = useCallback(async (): Promise<void> => {
    await signOut(auth);
    setActiveView('board');
    setAuthNotice(null);
  }, []);

  const focusComposer = useCallback((): void => {
    setActiveView('board');
    window.setTimeout(() => {
      const el = textareaRef.current;
      if (!el) return;
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      el.focus({ preventScroll: true });
    }, 60);
  }, []);

  const openTrackingView = useCallback((trackingId: string): void => {
    setTrackingLookupId(trackingId);
    setActiveView('track');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleSelectView = useCallback((view: AppView): void => {
    setActiveView(view);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleSplashComplete = useCallback((): void => {
    setShowSplash(false);
  }, []);

  if (showSplash) {
    return <WelcomeSplash onComplete={handleSplashComplete} />;
  }

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center px-6">
        <div className="flex flex-col items-center gap-3 text-sm text-slate-500">
          <BrandLogo size={40} />
          <span>Loading OpenNote...</span>
        </div>
      </div>
    );
  }

  if (!user) {
    return <LoginScreen onSignIn={handleGoogleSignIn} errorMessage={authNotice} />;
  }

  return (
    <div id="top" className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <Header
        activeView={activeView}
        isAuthorizedAdmin={isAuthorizedAdmin}
        onSelectView={handleSelectView}
        onWriteClick={focusComposer}
      />

      <main className="flex-1 max-w-6xl w-full mx-auto px-5 sm:px-6 py-8 md:py-12">
        {activeView === 'board' && (
          <>
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
              <div className="lg:col-span-5 lg:sticky lg:top-24">
                <FeedbackComposer
                  textareaRef={textareaRef}
                  onSubmitFeedback={handleSubmitFeedback}
                  onTrackId={openTrackingView}
                />
              </div>

              <div className="lg:col-span-7 min-w-0">
                <FeedbackList
                  items={items}
                  isLoading={isLoading}
                  loadError={loadError}
                  sessionSubmittedIds={sessionSubmittedIds}
                  upvotedIds={upvotedIds}
                  onUpvote={handleUpvote}
                  onTrackId={openTrackingView}
                  onRetry={() => setRetryCounter((count) => count + 1)}
                  onFocusComposer={focusComposer}
                />
              </div>
            </div>

            {/* Quiet How It Works Summary */}
            <section className="mt-20 pt-12 border-t border-slate-200">
              <h2 className="font-display text-xl font-semibold tracking-tight text-slate-900 mb-8">
                How feedback flows
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-6 text-sm">
                <div>
                  <p className="font-mono text-xs text-slate-400 mb-1">01</p>
                  <h3 className="font-semibold text-slate-900 mb-1">Submit anonymously</h3>
                  <p className="text-slate-600 leading-relaxed">
                    Type or speak in English, Hindi, Telugu, or any language.
                  </p>
                </div>
                <div>
                  <p className="font-mono text-xs text-slate-400 mb-1">02</p>
                  <h3 className="font-semibold text-slate-900 mb-1">AI triage</h3>
                  <p className="text-slate-600 leading-relaxed">
                    Automatically detects sentiment, category, language, and urgency.
                  </p>
                </div>
                <div>
                  <p className="font-mono text-xs text-slate-400 mb-1">03</p>
                  <h3 className="font-semibold text-slate-900 mb-1">Tracking ID</h3>
                  <p className="text-slate-600 leading-relaxed">
                    Save your unique ID to check progress privately at any time.
                  </p>
                </div>
                <div>
                  <p className="font-mono text-xs text-slate-400 mb-1">04</p>
                  <h3 className="font-semibold text-slate-900 mb-1">Admin action</h3>
                  <p className="text-slate-600 leading-relaxed">
                    Authorized reviewers prioritize urgent items and update status.
                  </p>
                </div>
                <div>
                  <p className="font-mono text-xs text-slate-400 mb-1">05</p>
                  <h3 className="font-semibold text-slate-900 mb-1">Live insights</h3>
                  <p className="text-slate-600 leading-relaxed">
                    Community upvotes and analytics surface the biggest issues fast.
                  </p>
                </div>
              </div>
            </section>
          </>
        )}

        {activeView === 'track' && (
          <TrackingView
            initialTrackingId={trackingLookupId}
            onLookup={handleLookupByTrackingId}
            onWriteClick={focusComposer}
          />
        )}

        {activeView === 'analytics' && (
          <AnalyticsView
            items={items}
            isLoading={isLoading}
            onWriteClick={focusComposer}
          />
        )}

        {activeView === 'admin' && isAuthorizedAdmin && (
          <AdminDashboardView
            items={items}
            user={user}
            authReady={authReady}
            onSignIn={handleGoogleSignIn}
            onSignOut={handleSignOut}
            onUpdateFeedback={handleUpdateFeedback}
            onDeleteFeedback={handleDeleteFeedback}
          />
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white mt-16">
        <div className="max-w-6xl mx-auto px-5 sm:px-6 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <div className="inline-flex items-center gap-2">
            <BrandLogo size={22} />
            <span className="font-display font-semibold text-slate-900 text-sm">OpenNote</span>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-6">
            <button
              type="button"
              onClick={() => handleSelectView('track')}
              className="hover:text-slate-900 transition-colors cursor-pointer whitespace-nowrap"
            >
              Track ID
            </button>
            <button
              type="button"
              onClick={() => handleSelectView('analytics')}
              className="hover:text-slate-900 transition-colors cursor-pointer whitespace-nowrap"
            >
              Analytics
            </button>
            <button
              type="button"
              onClick={focusComposer}
              className="hover:text-slate-900 transition-colors cursor-pointer whitespace-nowrap"
            >
              Write feedback
            </button>
            <button
              type="button"
              onClick={() => void handleSignOut()}
              className="hover:text-slate-900 transition-colors cursor-pointer whitespace-nowrap"
            >
              Sign out
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <FeedbackEcosystem />
    </ErrorBoundary>
  );
}
