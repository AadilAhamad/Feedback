export const FEEDBACK_TYPES = [
  'general',
  'idea',
  'praise',
  'issue',
  'question',
  'complaint',
  'feature',
  'usability',
  'content',
  'performance',
  'privacy',
  'other',
] as const;

export type FeedbackType = (typeof FEEDBACK_TYPES)[number];

export const FEEDBACK_CATEGORIES = [
  'academics',
  'infrastructure',
  'faculty',
  'canteen',
  'transport',
  'other',
] as const;

export type FeedbackCategory = (typeof FEEDBACK_CATEGORIES)[number];

export const SENTIMENTS = ['positive', 'negative', 'neutral'] as const;
export type Sentiment = (typeof SENTIMENTS)[number];

export const PRIORITIES = ['normal', 'high', 'emergency'] as const;
export type Priority = (typeof PRIORITIES)[number];

export const FEEDBACK_STATUSES = [
  'received',
  'under_review',
  'in_progress',
  'resolved',
] as const;

export type FeedbackStatus = (typeof FEEDBACK_STATUSES)[number];

export const RESOLUTION_OUTCOMES = ['pending', 'solved', 'not_solved'] as const;
export type ResolutionOutcome = (typeof RESOLUTION_OUTCOMES)[number];

export type SortOrder = 'newest' | 'oldest' | 'upvotes' | 'priority';

export type AppView = 'board' | 'track' | 'analytics' | 'admin';

export interface FeedbackAnalysis {
  sentiment: Sentiment;
  category: FeedbackCategory;
  priority: Priority;
  priorityReason: string;
  detectedLanguage: string;
  englishSummary: string;
}

export interface FeedbackRecord {
  id: string;
  trackingId: string;
  message: string;
  feedbackType: FeedbackType;
  language: string;
  category: FeedbackCategory;
  sentiment: Sentiment;
  priority: Priority;
  priorityReason: string;
  englishSummary: string;
  status: FeedbackStatus;
  resolutionOutcome: ResolutionOutcome;
  adminNote: string;
  upvotes: number;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export const FEEDBACK_TYPE_LABELS: Record<FeedbackType, string> = {
  general: 'General',
  idea: 'Suggestion',
  praise: 'Praise',
  issue: 'Bug / Issue',
  question: 'Question',
  complaint: 'Complaint',
  feature: 'Feature',
  usability: 'Usability',
  content: 'Content',
  performance: 'Performance',
  privacy: 'Privacy',
  other: 'Other',
};

export const FEEDBACK_TYPE_DESCRIPTIONS: Record<FeedbackType, string> = {
  general: 'Open thoughts, notes, or broad observations.',
  idea: 'Ways to improve an existing flow, process, or habit.',
  praise: 'Shout-outs for something working especially well.',
  issue: 'Something broken, inaccurate, or not working as expected.',
  question: 'Clarifications or topics you want addressed openly.',
  complaint: 'Concerns or frustrations that deserve honest attention.',
  feature: 'New capabilities or facilities you would like added.',
  usability: 'Design clarity, navigation, or ease-of-use feedback.',
  content: 'Updates for curriculum, guides, docs, or notices.',
  performance: 'Speed, Wi-Fi, reliability, or waiting-time delays.',
  privacy: 'Safety, anonymity, security, or data-handling notes.',
  other: 'Anything that falls outside the standard categories.',
};

export const CATEGORY_LABELS: Record<FeedbackCategory, string> = {
  academics: 'Academics',
  infrastructure: 'Infrastructure',
  faculty: 'Faculty',
  canteen: 'Canteen',
  transport: 'Transport',
  other: 'Other',
};

export const SENTIMENT_LABELS: Record<Sentiment, string> = {
  positive: 'Positive',
  negative: 'Negative',
  neutral: 'Neutral',
};

export const PRIORITY_LABELS: Record<Priority, string> = {
  normal: 'Normal',
  high: 'High Priority',
  emergency: 'Emergency',
};

export const STATUS_LABELS: Record<FeedbackStatus, string> = {
  received: 'Received',
  under_review: 'Under Review',
  in_progress: 'In Progress',
  resolved: 'Resolved',
};

export const RESOLUTION_LABELS: Record<ResolutionOutcome, string> = {
  pending: 'Pending',
  solved: 'Solved',
  not_solved: 'Not Solved',
};

export const FEEDBACK_LANGUAGES = [
  { label: 'Auto-detect', speechCode: 'en-IN' },
  { label: 'English', speechCode: 'en-IN' },
  { label: 'Hindi', speechCode: 'hi-IN' },
  { label: 'Telugu', speechCode: 'te-IN' },
  { label: 'Tamil', speechCode: 'ta-IN' },
  { label: 'Kannada', speechCode: 'kn-IN' },
  { label: 'Spanish', speechCode: 'es-ES' },
  { label: 'French', speechCode: 'fr-FR' },
] as const;

export const PRIORITY_WEIGHT: Record<Priority, number> = {
  emergency: 3,
  high: 2,
  normal: 1,
};

export const ADMIN_EMAIL = 'shaikaadilahamad@gmail.com';
