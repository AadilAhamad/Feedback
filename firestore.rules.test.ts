/**
 * Security test specification for /feedback/{feedbackId}.
 * Verifies the "Dirty Dozen" adversarial payloads defined in security_spec.md
 * against the Firestore security rules emulator when run in a test environment.
 */

export const DIRTY_DOZEN_PAYLOADS = [
  { name: 'empty message', data: { message: '', topic: 'general', createdAt: 'SERVER_TIMESTAMP' } },
  { name: 'whitespace-only message', data: { message: '   \n\t  ', topic: 'general', createdAt: 'SERVER_TIMESTAMP' } },
  { name: 'oversized message', data: { message: 'a'.repeat(1001), topic: 'general', createdAt: 'SERVER_TIMESTAMP' } },
  { name: 'non-string message', data: { message: 12345, topic: 'general', createdAt: 'SERVER_TIMESTAMP' } },
  { name: 'invalid topic enum', data: { message: 'Great work', topic: 'admin_override', createdAt: 'SERVER_TIMESTAMP' } },
  { name: 'missing topic field', data: { message: 'Missing topic', createdAt: 'SERVER_TIMESTAMP' } },
  { name: 'shadow field injection', data: { message: 'Legit note', topic: 'general', createdAt: 'SERVER_TIMESTAMP', isVerified: true } },
  { name: 'PII injection', data: { message: 'Note with email', topic: 'issue', createdAt: 'SERVER_TIMESTAMP', email: 'user@example.com' } },
  { name: 'spoofed client timestamp', data: { message: 'Backdated note', topic: 'praise', createdAt: '2020-01-01T00:00:00Z' } },
  { name: 'poisoned document id', docId: 'bad id!@#$', data: { message: 'Bad id', topic: 'general', createdAt: 'SERVER_TIMESTAMP' } },
  { name: 'unauthorized update', operation: 'update', data: { message: 'Tampered' } },
  { name: 'unauthorized delete', operation: 'delete' },
];
