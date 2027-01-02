export type FrameSection = 'cover' | 'choose' | 'keepsake';
export type ReactionKey = 'heart' | 'laugh' | 'fire' | 'soft';
export type AlbumSubject = 'partner1' | 'partner2' | 'together';
export type DishStatus = 'cooked' | 'wishlist';
export type AppTab = 'home' | 'chat' | 'album' | 'bucket' | 'letters' | 'bbb';

export interface UserProfile {
  uid: string;
  displayName: string;
  activeJournalId: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Journal {
  id: string;
  coupleName: string;
  issueTitle: string;
  tagline: string;
  startDate: string; // YYYY-MM-DD
  ownerId: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface JournalMember {
  uid: string;
  journalId: string;
  role: 'owner' | 'partner';
  nickname: string;
  inviteCode: string;
  joinedAt?: unknown;
}

export interface JournalInvite {
  code: string;
  journalId: string;
  ownerId: string;
  createdByName: string;
  createdAt?: unknown;
}

export interface PartnerProfile {
  id: string;
  journalId: string;
  ownerId: string;
  displayName: string;
  roleLabel: string;
  bio: string;
  favoriteNote: string;
  birthday: string;
  avatarColor: string;
  avatarDataUrl: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ReactionMap {
  heart: string[];
  laugh: string[];
  fire: string[];
  soft: string[];
}

export interface FeedPost {
  id: string;
  journalId: string;
  authorId: string;
  profileId: string;
  authorName: string;
  caption: string;
  location: string;
  memoryDate: string; // YYYY-MM-DD
  mood: string;
  mediaDataUrl: string;
  reactions: ReactionMap;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface FeedComment {
  id: string;
  journalId: string;
  postId: string;
  authorId: string;
  profileId: string;
  authorName: string;
  text: string;
  createdAt?: unknown;
}

export interface FavoriteThing {
  id: string;
  journalId: string;
  authorId: string;
  authorName: string;
  aboutName: string;
  title: string;
  note: string;
  photoDataUrl: string;
  sortOrder: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AlbumPhoto {
  id: string;
  journalId: string;
  authorId: string;
  uploadedByName: string;
  subject: AlbumSubject;
  title: string;
  caption: string;
  takenDate: string; // YYYY-MM-DD
  photoDataUrl: string;
  isFavorite: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface BucketItem {
  id: string;
  journalId: string;
  authorId: string;
  title: string;
  emoji: string;
  completed: boolean;
  completedDate: string; // '' or YYYY-MM-DD
  thoughts: string;
  photoDataUrl: string;
  addedByName: string;
  sortOrder: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CookbookDish {
  id: string;
  journalId: string;
  authorId: string;
  title: string;
  ingredients: string[];
  instructions: string;
  dateCooked: string; // '' or YYYY-MM-DD
  photoDataUrl: string;
  partner1Rating: number; // 0..5
  partner2Rating: number; // 0..5
  status: DishStatus;
  notes: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface DishComment {
  id: string;
  journalId: string;
  dishId: string;
  authorId: string;
  authorName: string;
  text: string;
  createdAt?: unknown;
}

export interface LoveLetter {
  id: string;
  journalId: string;
  authorId: string;
  fromName: string;
  toName: string;
  title: string;
  body: string;
  occasion: string;
  writtenDate: string; // YYYY-MM-DD
  mediaDataUrl?: string;
  isPinned: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface TriptychFrame {
  id: string;
  journalId: string;
  authorId: string;
  section: FrameSection;
  slotIndex: number;
  title: string;
  caption: string;
  dateLabel: string;
  photoDataUrl: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ChatMessage {
  id: string;
  journalId: string;
  authorId: string;
  profileId: string;
  authorName: string;
  text: string;
  createdAt?: unknown;
}
