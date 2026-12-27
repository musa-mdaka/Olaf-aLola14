/**
 * Security Rules Verification Suite — Olaf'aLola14
 * Verifies the "Dirty Dozen" adversarial payloads against firestore.rules invariants.
 * Run with Firebase Emulator Suite when testing locally.
 */
export interface SecurityTestCase {
  id: number;
  name: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  expected: 'PERMISSION_DENIED';
  payload?: Record<string, unknown>;
}

export const dirtyDozenTestCases: SecurityTestCase[] = [
  {
    id: 1,
    name: 'Unauthenticated read on journal entry',
    operation: 'get',
    path: 'journals/journal_1/entries/entry_1',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Unverified email user creates journal',
    operation: 'create',
    path: 'journals/journal_1',
    expected: 'PERMISSION_DENIED',
    payload: {
      id: 'journal_1',
      coupleName: "Olaf'aLola14",
      issueTitle: 'Volume I',
      tagline: 'Since Feb 14, 2026',
      startDate: '2026-02-14',
      ownerId: 'user_unverified',
    },
  },
  {
    id: 3,
    name: 'Shadow field injection (isAdmin) on entry create',
    operation: 'create',
    path: 'journals/journal_1/entries/entry_shadow',
    expected: 'PERMISSION_DENIED',
    payload: {
      id: 'entry_shadow',
      journalId: 'journal_1',
      authorId: 'user_olaf',
      authorName: 'Olaf',
      entryType: 'diary',
      chapterNumber: 1,
      title: 'Test',
      subtitle: '',
      entryDate: '2026-02-14',
      location: 'Home',
      body: 'Memory text',
      pullQuote: '',
      mood: 'Warm',
      photoDataUrl: '',
      photoCaption: '',
      isAdmin: true,
    },
  },
  {
    id: 4,
    name: 'Identity spoofing authorId on entry create',
    operation: 'create',
    path: 'journals/journal_1/entries/entry_spoof',
    expected: 'PERMISSION_DENIED',
    payload: {
      id: 'entry_spoof',
      journalId: 'journal_1',
      authorId: 'someone_else_uid',
    },
  },
  {
    id: 5,
    name: 'Cross-journal orphaned write',
    operation: 'create',
    path: 'journals/journal_1/entries/entry_cross',
    expected: 'PERMISSION_DENIED',
    payload: {
      id: 'entry_cross',
      journalId: 'journal_2',
    },
  },
  {
    id: 6,
    name: 'Path ID poisoning with invalid characters',
    operation: 'create',
    path: 'journals/journal_1/entries/bad$id!with/spaces',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Client-forged createdAt timestamp',
    operation: 'create',
    path: 'journals/journal_1/letters/letter_1',
    expected: 'PERMISSION_DENIED',
    payload: {
      createdAt: '2020-01-01T00:00:00Z',
    },
  },
  {
    id: 8,
    name: 'Immutable authorId mutation on update',
    operation: 'update',
    path: 'journals/journal_1/entries/entry_1',
    expected: 'PERMISSION_DENIED',
    payload: {
      authorId: 'hijacked_uid',
    },
  },
  {
    id: 9,
    name: 'Invite enumeration list query',
    operation: 'list',
    path: 'invites',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Unauthorized partner join with bogus invite code',
    operation: 'create',
    path: 'journals/journal_1/members/attacker_uid',
    expected: 'PERMISSION_DENIED',
    payload: {
      uid: 'attacker_uid',
      journalId: 'journal_1',
      role: 'partner',
      nickname: 'Intruder',
      inviteCode: 'FAKECODE99',
    },
  },
  {
    id: 11,
    name: 'Privilege escalation claiming owner role via invite',
    operation: 'create',
    path: 'journals/journal_1/members/partner_uid',
    expected: 'PERMISSION_DENIED',
    payload: {
      uid: 'partner_uid',
      journalId: 'journal_1',
      role: 'owner',
      nickname: 'Lola',
      inviteCode: 'VALIDCODE',
    },
  },
  {
    id: 12,
    name: 'Resource poisoning oversized body payload',
    operation: 'create',
    path: 'journals/journal_1/entries/entry_huge',
    expected: 'PERMISSION_DENIED',
    payload: {
      body: 'x'.repeat(50000),
    },
  },
];
