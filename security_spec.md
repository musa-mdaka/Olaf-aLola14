# Security Specification — Olaf'aLola14 Digital Diary & Magazine

## 1. Data Invariants
1. **Owner-Isolated Profiles**: A `users/{userId}` document can only be read, created, or updated by `request.auth.uid == userId` with a verified email.
2. **Master Gate Membership**: Every subcollection under `journals/{journalId}` (`entries`, `letters`, `frames`, `members`) requires `exists(/databases/$(database)/documents/journals/$(journalId)/members/$(request.auth.uid))` (or `existsAfter` during atomic journal+owner creation).
3. **Immutable Ownership & Timestamps**: `ownerId`, `authorId`, `journalId`, and `createdAt` can never be mutated after creation; `createdAt == request.time` on create, `updatedAt == request.time` on update.
4. **No Arbitrary Journal Enumeration**: `invites/{inviteCode}` forbids `allow list` completely; `journals` forbids `allow list` unless `resource.data.ownerId == request.auth.uid`.
5. **Strict Payload Boundaries**: Every string has bounded `.size()`, every document enforces `keys().hasAll(...)` + `keys().hasOnly(...)` on create and `affectedKeys().hasOnly(...)` on update, preventing shadow fields and denial-of-wallet oversized payloads.

## 2. The "Dirty Dozen" Attack Payloads
1. **Unauthenticated Journal Read**: Anonymous client tries `getDoc(doc(db, 'journals/j1/entries/e1'))` -> `PERMISSION_DENIED`.
2. **Unverified Email Write**: Authenticated user with `email_verified: false` tries to create a journal -> `PERMISSION_DENIED`.
3. **Shadow Field Injection on Entry**: Valid member sends `{ ...validEntry, isAdmin: true }` -> `PERMISSION_DENIED` (`hasOnly` blocks unknown keys).
4. **Identity Spoofing on Entry**: Valid member creates entry with `authorId: 'other_uid'` -> `PERMISSION_DENIED` (`incoming().authorId == request.auth.uid`).
5. **Cross-Journal Orphaned Write**: Valid member of `j1` tries to create entry in `j2` or pass `journalId: 'j2'` inside `j1/entries/e1` -> `PERMISSION_DENIED`.
6. **ID Poisoning**: Attacker passes a 300-char or `/` containing `entryId` -> `PERMISSION_DENIED` (`isValidId`).
7. **Timestamp Forgery**: Member sets `createdAt` to a past timestamp instead of `serverTimestamp()` -> `PERMISSION_DENIED` (`incoming().createdAt == request.time`).
8. **Immutable Field Mutation**: Member updates an entry and tries to change `authorId`, `journalId`, or `createdAt` -> `PERMISSION_DENIED`.
9. **Invite Enumeration (`list`)**: Signed-in user runs `getDocs(collection(db, 'invites'))` to scrape partner invite codes -> `PERMISSION_DENIED`.
10. **Unauthorized Partner Join**: Non-owner tries to create `journals/j1/members/{theirUid}` with a fake or non-existent `inviteCode` -> `PERMISSION_DENIED`.
11. **Privilege Escalation on Member Role**: Partner tries to create their member doc with `role: 'owner'` via invite -> `PERMISSION_DENIED`.
12. **Resource Poisoning (1MB Body)**: Member tries to write a 50,000-char `body` or 900KB `photoDataUrl` -> `PERMISSION_DENIED` (`.size()` cap).
