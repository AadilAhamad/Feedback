import { FEEDBACK_TYPES, type FeedbackType } from '../types/feedback';

// Synced verbatim with firebase-blueprint.json and firestore.rules
export const MESSAGE_MIN_LENGTH = 1;
export const MESSAGE_MAX_LENGTH = 1000;
export const ADMIN_NOTE_MAX_LENGTH = 500;
export const NON_EMPTY_PATTERN = /^[\s\S]*\S[\s\S]*$/;
export const TRACKING_ID_PATTERN = /^[A-Z0-9_-]{4,32}$/;
export const ALLOWED_FEEDBACK_TYPES = new Set<string>(FEEDBACK_TYPES);

export interface ValidationResult {
  valid: boolean;
  sanitizedMessage: string;
  error: string | null;
}

export function validateFeedbackInput(rawMessage: string, feedbackType: FeedbackType): ValidationResult {
  const sanitizedMessage = rawMessage.trim();

  if (sanitizedMessage.length < MESSAGE_MIN_LENGTH || !NON_EMPTY_PATTERN.test(rawMessage)) {
    return {
      valid: false,
      sanitizedMessage: '',
      error: 'Please write or speak a message before submitting. Blank or whitespace-only feedback is not allowed.',
    };
  }

  if (sanitizedMessage.length > MESSAGE_MAX_LENGTH) {
    return {
      valid: false,
      sanitizedMessage: sanitizedMessage.slice(0, MESSAGE_MAX_LENGTH),
      error: `Please keep your message within ${MESSAGE_MAX_LENGTH.toLocaleString()} characters.`,
    };
  }

  if (!ALLOWED_FEEDBACK_TYPES.has(feedbackType)) {
    return {
      valid: false,
      sanitizedMessage,
      error: 'Please select a valid feedback type.',
    };
  }

  return {
    valid: true,
    sanitizedMessage,
    error: null,
  };
}

export function generateTrackingId(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  let suffix = '';
  for (const b of bytes) {
    suffix += alphabet[b % alphabet.length];
  }
  return `VN-${suffix}`;
}

export function normalizeTrackingId(input: string): string {
  return input.trim().toUpperCase();
}
