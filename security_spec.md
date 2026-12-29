# Security Specification — OpenNote Anonymous Feedback Board

## 1. Data Invariants

1. **Zero PII / True Anonymity**: Documents in `/feedback/{feedbackId}` contain **only** `message`, `topic`, and `createdAt`. No `userId`, `email`, `name`, or device metadata fields are permitted.
2. **No Empty or Whitespace-Only Submissions**: `message` must be a string with `1 <= size <= 1000` and must match `^[\\s\\S]*\\S[\\s\\S]*$` (at least one non-whitespace character).
3. **Closed Topic Enum**: `topic` must be one of `general`, `idea`, `praise`, or `issue`.
4. **Strict Keys (Anti-Shadow-Fields)**: Incoming documents on `create` must contain `hasAll(['message', 'topic', 'createdAt'])` and `hasOnly(['message', 'topic', 'createdAt'])`.
5. **Temporal Integrity**: `createdAt` must strictly equal `request.time` (server timestamp). Client-forged timestamps are rejected.
6. **Path Variable Hardening**: `feedbackId` must match `^[a-zA-Z0-9_-]+$` and be at most 128 characters.
7. **Immutability (Append-Only)**: `update` and `delete` are denied for all clients so submitted feedback cannot be altered, poisoned, or wiped.
8. **Bounded Reads**: `list` queries require `request.query.limit != null && request.query.limit <= 100` to prevent unbounded collection scans.

## 2. The "Dirty Dozen" Payloads (All Must Return PERMISSION_DENIED)

1. **Empty string message**: `{ "message": "", "topic": "general", "createdAt": "<SERVER_TIMESTAMP>" }`
2. **Whitespace-only message (spaces/tabs/newlines)**: `{ "message": "   \n\t  ", "topic": "general", "createdAt": "<SERVER_TIMESTAMP>" }`
3. **Oversized message (> 1000 chars)**: `{ "message": "a".repeat(1001), "topic": "general", "createdAt": "<SERVER_TIMESTAMP>" }`
4. **Wrong message type (number)**: `{ "message": 12345, "topic": "general", "createdAt": "<SERVER_TIMESTAMP>" }`
5. **Invalid topic enum value**: `{ "message": "Great work", "topic": "admin_override", "createdAt": "<SERVER_TIMESTAMP>" }`
6. **Missing required topic field**: `{ "message": "Missing topic", "createdAt": "<SERVER_TIMESTAMP>" }`
7. **Shadow / ghost field (`isVerified`)**: `{ "message": "Legit note", "topic": "general", "createdAt": "<SERVER_TIMESTAMP>", "isVerified": true }`
8. **PII injection (`email`)**: `{ "message": "Note with email", "topic": "issue", "createdAt": "<SERVER_TIMESTAMP>", "email": "user@example.com" }`
9. **Spoofed client timestamp**: `{ "message": "Backdated note", "topic": "praise", "createdAt": "2020-01-01T00:00:00Z" }`
10. **Poisoned document ID (> 128 chars or special chars)**: `setDoc(doc(db, 'feedback', 'bad id!@#$'), ...)`
11. **Unauthorized update on existing message**: `updateDoc(doc(db, 'feedback', validId), { "message": "Tampered" })`
12. **Unauthorized delete or unbounded list**: `deleteDoc(doc(db, 'feedback', validId))` or `getDocs(collection(db, 'feedback'))` with no `limit(<=100)`.
