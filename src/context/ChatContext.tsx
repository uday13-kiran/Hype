import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';

import { firebaseConfigured } from '../config/firebase';
import {
  createGroupChat,
  markChatRead,
  openDirectChat,
  sendChatMessage,
  subscribeToChats,
} from '../services/chatService';
import { searchUsers } from '../services/userService';
import {
  ChatConversation,
  PostWithAuthor,
  SharedPostPreview,
  UserProfile,
} from '../types';
import { useAuth } from './AuthContext';

interface ChatContextValue {
  conversations: ChatConversation[];
  suggestedUsers: UserProfile[];
  totalUnreadCount: number;
  sendMessage: (
    conversationId: string,
    text: string,
    sharedPost?: SharedPostPreview
  ) => Promise<void>;
  markConversationRead: (conversationId: string) => Promise<void>;
  openOrCreateConversationForUser: (profile: UserProfile) => Promise<string>;
  createGroup: (title: string, memberIds: string[]) => Promise<string>;
  sharePostToUsers: (
    userIds: string[],
    post: PostWithAuthor,
    note?: string
  ) => Promise<number>;
}

const ChatContext = createContext<ChatContextValue | undefined>(undefined);

export function ChatProvider({ children }: { children: React.ReactNode }) {
  const { user, profile } = useAuth();
  const uid = user?.uid ?? '';
  const [conversations, setConversations] = useState<ChatConversation[]>([]);
  const [suggestedUsers, setSuggestedUsers] = useState<UserProfile[]>([]);

  useEffect(() => {
    if (!firebaseConfigured || !uid) {
      return;
    }

    const unsubscribe = subscribeToChats(
      uid,
      setConversations,
      (error) => console.warn('Chat subscription error:', error)
    );

    searchUsers('', 30)
      .then((users) => setSuggestedUsers(users.filter((item) => item.uid !== uid)))
      .catch((error) => console.warn('Could not load chat users:', error));

    return () => unsubscribe();
  }, [uid]);

  const totalUnreadCount = useMemo(
    () => conversations.reduce((sum, chat) => sum + chat.unreadCount, 0),
    [conversations]
  );

  const openOrCreateConversationForUser = useCallback(
    async (peer: UserProfile) => {
      if (!uid) throw new Error('You must be signed in.');
      return openDirectChat(uid, peer);
    },
    [uid]
  );

  const sendMessage = useCallback(
    async (
      conversationId: string,
      text: string,
      sharedPost?: SharedPostPreview
    ) => {
      if (!uid) throw new Error('You must be signed in.');
      const conversation = conversations.find((item) => item.id === conversationId);
      await sendChatMessage({
        chatId: conversationId,
        senderId: uid,
        senderName: profile?.displayName || user?.displayName || 'Hype User',
        senderPhotoUrl: profile?.photoURL || '',
        text,
        participantIds: conversation?.participantIds ?? [],
        sharedPost,
      });
    },
    [conversations, profile, uid, user]
  );

  const markConversationRead = useCallback(
    async (conversationId: string) => {
      if (!uid) return;
      await markChatRead(conversationId, uid);
    },
    [uid]
  );

  const createGroup = useCallback(
    async (title: string, memberIds: string[]) => {
      if (!uid) throw new Error('You must be signed in.');
      return createGroupChat(uid, title, memberIds);
    },
    [uid]
  );

  const sharePostToUsers = useCallback(
    async (
      userIds: string[],
      post: PostWithAuthor,
      note?: string
    ): Promise<number> => {
      if (!uid) throw new Error('You must be signed in.');
      const preview: SharedPostPreview = {
        postId: post.id,
        authorName: post.author?.displayName ?? 'Hype Creator',
        caption: post.caption,
        imageUrl: post.imageUrl,
      };
      for (const peerId of userIds) {
        if (peerId === uid) continue;
        const chatId = await openDirectChat(uid, {
          uid: peerId,
          displayName:
            suggestedUsers.find((item) => item.uid === peerId)?.displayName ??
            'Hype User',
        });
        await sendChatMessage({
          chatId,
          senderId: uid,
          senderName: profile?.displayName || user?.displayName || 'Hype User',
          senderPhotoUrl: profile?.photoURL || '',
          text: note?.trim() || '',
          participantIds: [uid, peerId],
          sharedPost: preview,
        });
      }
      return userIds.filter((item) => item !== uid).length;
    },
    [profile, suggestedUsers, uid, user]
  );

  return (
    <ChatContext.Provider
      value={{
        conversations,
        suggestedUsers,
        totalUnreadCount,
        sendMessage,
        markConversationRead,
        openOrCreateConversationForUser,
        createGroup,
        sharePostToUsers,
      }}
    >
      {children}
    </ChatContext.Provider>
  );
}

export function useChat(): ChatContextValue {
  const context = useContext(ChatContext);
  if (!context) throw new Error('useChat must be used within a ChatProvider');
  return context;
}
