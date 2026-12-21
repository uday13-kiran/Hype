import {
  collection,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  DocumentData,
  QueryDocumentSnapshot,
  Timestamp,
} from 'firebase/firestore';

import { getFirestoreDb } from '../config/firebase';
import { ChatConversation, ChatMessage, SharedPostPreview } from '../types';
import { getUsersByIds } from './userService';

export type ChatCursor = QueryDocumentSnapshot<DocumentData> | null;

export function directChatId(uidA: string, uidB: string): string {
  return `direct_${[uidA, uidB].sort().join('_')}`;
}

function mapConversation(
  id: string,
  data: Record<string, unknown>,
  participantProfiles: ChatConversation['participantProfiles'],
  currentUid: string
): ChatConversation {
  const unreadMap =
    data.unreadCount && typeof data.unreadCount === 'object'
      ? (data.unreadCount as Record<string, number>)
      : {};

  return {
    id,
    type: data.type === 'group' ? 'group' : 'direct',
    title: String(data.title ?? 'Conversation'),
    participantIds: Array.isArray(data.participantIds)
      ? data.participantIds.map(String)
      : [],
    participantProfiles,
    lastMessage: String(data.lastMessage ?? ''),
    lastMessageAt: (data.lastMessageAt as Timestamp) ?? null,
    unreadCount: Math.max(0, Number(unreadMap[currentUid] ?? 0)),
  };
}

export async function openDirectChat(
  currentUid: string,
  peerProfile: { uid: string; displayName: string }
): Promise<string> {
  const db = getFirestoreDb();
  const id = directChatId(currentUid, peerProfile.uid);
  const ref = doc(db, 'chats', id);
  const snap = await getDoc(ref);

  if (!snap.exists()) {
    await setDoc(ref, {
      type: 'direct',
      title: peerProfile.displayName,
      participantIds: [currentUid, peerProfile.uid],
      unreadCount: { [currentUid]: 0, [peerProfile.uid]: 0 },
      lastMessage: '',
      lastMessageAt: serverTimestamp(),
      createdAt: serverTimestamp(),
    });
  }

  return id;
}

export async function createGroupChat(
  currentUid: string,
  title: string,
  memberIds: string[]
): Promise<string> {
  const cleanTitle = title.trim().slice(0, 80);
  if (!cleanTitle) throw new Error('Enter a group name.');
  const participantIds = Array.from(new Set([currentUid, ...memberIds])).slice(0, 50);
  if (participantIds.length < 2) throw new Error('Add at least one other member.');

  const db = getFirestoreDb();
  const ref = doc(collection(db, 'chats'));
  const unreadCount: Record<string, number> = {};
  participantIds.forEach((uid) => {
    unreadCount[uid] = 0;
  });

  await setDoc(ref, {
    type: 'group',
    title: cleanTitle,
    participantIds,
    unreadCount,
    lastMessage: '',
    lastMessageAt: serverTimestamp(),
    createdAt: serverTimestamp(),
  });
  return ref.id;
}

export function subscribeToChats(
  uid: string,
  onUpdate: (chats: ChatConversation[]) => void,
  onError: (error: Error) => void
): () => void {
  const db = getFirestoreDb();
  const q = query(
    collection(db, 'chats'),
    where('participantIds', 'array-contains', uid)
  );

  let active = true;
  return onSnapshot(
    q,
    async (snapshot) => {
      const raw = snapshot.docs.map((item) => ({ id: item.id, data: item.data() }));
      const ids = Array.from(new Set(raw.flatMap((item) =>
        Array.isArray(item.data.participantIds) ? item.data.participantIds.map(String) : []
      )));
      const profiles = await getUsersByIds(ids);
      if (!active) return;
      const chats = raw.map((item) => {
          const participantProfiles =
            Array.isArray(item.data.participantIds)
              ? item.data.participantIds
                  .map((id: unknown) => profiles.get(String(id)))
                  .filter((profile): profile is NonNullable<typeof profile> => Boolean(profile))
              : [];
          return mapConversation(item.id, item.data, participantProfiles, uid);
        }).sort((a, b) => {
          const aMs = a.lastMessageAt?.toMillis?.() ?? 0;
          const bMs = b.lastMessageAt?.toMillis?.() ?? 0;
          return bMs - aMs;
        }).slice(0, 50);
      onUpdate(chats);
    },
    (error) => onError(error)
  );
}

export function subscribeToChatMessages(
  chatId: string,
  pageSize: number,
  onUpdate: (messages: ChatMessage[], lastCursor: ChatCursor) => void,
  onError: (error: Error) => void
): () => void {
  const db = getFirestoreDb();
  const q = query(
    collection(db, 'chats', chatId, 'messages'),
    orderBy('createdAt', 'desc'),
    limit(pageSize)
  );

  let active = true;
  return onSnapshot(
    q,
    (snapshot) => {
      if (!active) return;
      const messages = snapshot.docs
        .map((item) => {
          const data = item.data();
          return {
            id: item.id,
            senderId: String(data.senderId ?? ''),
            text: String(data.text ?? ''),
            createdAt: (data.createdAt as Timestamp) ?? null,
            senderName: data.senderName ? String(data.senderName) : undefined,
            senderPhotoUrl: data.senderPhotoUrl ? String(data.senderPhotoUrl) : undefined,
            sharedPost: data.sharedPost
              ? (data.sharedPost as SharedPostPreview)
              : undefined,
          };
        })
        .reverse();
      const cursor =
        snapshot.docs.length > 0
          ? snapshot.docs[snapshot.docs.length - 1]
          : null;
      onUpdate(messages, cursor);
    },
    onError
  );
}

export async function sendChatMessage(input: {
  chatId: string;
  senderId: string;
  senderName: string;
  senderPhotoUrl: string;
  text: string;
  participantIds: string[];
  sharedPost?: SharedPostPreview;
}): Promise<void> {
  const cleanText = input.text.trim();
  if (!cleanText && !input.sharedPost) {
    throw new Error('Write a message before sending.');
  }

  const db = getFirestoreDb();
  const chatRef = doc(db, 'chats', input.chatId);
  const messageRef = doc(collection(db, 'chats', input.chatId, 'messages'));
  const chatSnap = await getDoc(chatRef);
  if (!chatSnap.exists()) throw new Error('Conversation no longer exists.');

  const participantIds: string[] = Array.isArray(chatSnap.data().participantIds)
    ? chatSnap.data().participantIds.map((uid: unknown) => String(uid))
    : input.participantIds;
  const unreadCount =
    chatSnap.data().unreadCount && typeof chatSnap.data().unreadCount === 'object'
      ? { ...(chatSnap.data().unreadCount as Record<string, number>) }
      : {};

  participantIds.forEach((uid) => {
    unreadCount[uid] = uid === input.senderId ? 0 : Number(unreadCount[uid] ?? 0) + 1;
  });

  const preview = cleanText || (input.sharedPost ? 'Shared a post' : '');
  const batch = writeBatch(db);
  batch.set(messageRef, {
    senderId: input.senderId,
    senderName: input.senderName,
    senderPhotoUrl: input.senderPhotoUrl,
    text: cleanText,
    sharedPost: input.sharedPost ?? null,
    createdAt: serverTimestamp(),
  });
  batch.update(chatRef, {
    lastMessage: preview,
    lastMessageAt: serverTimestamp(),
    unreadCount,
  });
  await batch.commit();
}

export async function markChatRead(chatId: string, uid: string): Promise<void> {
  const db = getFirestoreDb();
  const chatRef = doc(db, 'chats', chatId);
  await updateDoc(chatRef, {
    [`unreadCount.${uid}`]: 0,
  });
}

