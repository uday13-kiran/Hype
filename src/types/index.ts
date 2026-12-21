import { Timestamp } from 'firebase/firestore';

export type PostVisibility = 'public' | 'followers' | 'private';

export type FeedTab = 'forYou' | 'following' | 'trending';

export interface UserProfile {
  uid: string;
  displayName: string;
  displayNameLower: string;
  email: string;
  photoURL: string;
  bio: string;
  createdAt: Timestamp | null;
}

export interface Post {
  id: string;
  userId: string;
  caption: string;
  imageUrl: string;
  createdAt: Timestamp | null;
  visibility: PostVisibility;
  likesCount: number;
  commentsCount: number;
}

export interface PostWithAuthor extends Post {
  author: UserProfile | null;
}

export interface PostComment {
  id: string;
  userId: string;
  text: string;
  createdAt: Timestamp | null;
  author?: UserProfile | null;
}

export type NotificationType = 'like' | 'comment' | 'follow';

export interface NotificationItem {
  id: string;
  senderId: string;
  receiverId: string;
  type: NotificationType;
  postId: string | null;
  createdAt: Timestamp | null;
  isRead: boolean;
  sender?: UserProfile | null;
  post?: Post | null;
}

export interface UserCounts {
  posts: number;
  followers: number;
  following: number;
}

// ============================================================================
// Chat Types
// ============================================================================

export interface SharedPostPreview {
  postId: string;
  authorName: string;
  caption: string;
  imageUrl: string;
}

export interface ChatMessage {
  id: string;
  senderId: string;
  text: string;
  createdAt: Timestamp | null;
  senderName?: string;
  senderPhotoUrl?: string;
  sharedPost?: SharedPostPreview;
}

export interface ChatConversation {
  id: string;
  type: 'direct' | 'group';
  title: string;
  participantIds: string[];
  participantProfiles: UserProfile[];
  lastMessage: string;
  lastMessageAt: Timestamp | null;
  unreadCount: number;
}

// ============================================================================
// React Navigation Param Lists
// ============================================================================

export type AuthStackParamList = {
  Login: undefined;
  Register: undefined;
};

export type MainTabParamList = {
  HomeTab: undefined;
  ExploreTab: undefined;
  CreateTab: undefined;
  NotificationsTab: undefined;
  ProfileTab: undefined;
};

export type RootStackParamList = {
  MainTabs: undefined;
  PostDetail: { postId: string };
  UserProfile: { userId: string };
  EditProfile: undefined;
  FollowList: { userId: string; mode: 'followers' | 'following'; title: string };
  ChatList: undefined;
  ChatConversation: { conversationId: string };
};
