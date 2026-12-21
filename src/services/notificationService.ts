import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';

import { getFirestoreDb } from '../config/firebase';
import { NotificationItem, NotificationType } from '../types';
import { getPostsByIds } from './postService';
import { getUsersByIds } from './userService';

export function subscribeToNotifications(
  uid: string,
  limitCount: number,
  onUpdate: (items: NotificationItem[]) => void,
  onError: (error: Error) => void
): () => void {
  const db = getFirestoreDb();
  const q = query(
    collection(db, 'notifications'),
    where('receiverId', '==', uid),
    orderBy('createdAt', 'desc'),
    limit(limitCount)
  );

  let active = true;
  const unsub = onSnapshot(
    q,
    (snapshot) => {
      const baseItems: NotificationItem[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          senderId: String(data.senderId ?? ''),
          receiverId: String(data.receiverId ?? ''),
          type: (data.type as NotificationType) ?? 'like',
          postId: data.postId ? String(data.postId) : null,
          createdAt: (data.createdAt as NotificationItem['createdAt']) ?? null,
          isRead: Boolean(data.isRead),
        };
      });

      if (baseItems.length === 0) {
        if (active) onUpdate([]);
        return;
      }

      const senderIds = baseItems.map((i) => i.senderId);
      const postIds = baseItems
        .map((i) => i.postId)
        .filter((id): id is string => Boolean(id));

      Promise.all([getUsersByIds(senderIds), getPostsByIds(postIds)])
        .then(([senderMap, postMap]) => {
          if (!active) return;
          const hydrated = baseItems.map((item) => ({
            ...item,
            sender: senderMap.get(item.senderId) ?? null,
            post: item.postId ? postMap.get(item.postId) ?? null : null,
          }));
          onUpdate(hydrated);
        })
        .catch((err) => onError(err));
    },
    onError
  );

  return () => {
    active = false;
    unsub();
  };
}

export async function markNotificationRead(notificationId: string): Promise<void> {
  const db = getFirestoreDb();
  await updateDoc(doc(db, 'notifications', notificationId), { isRead: true });
}

export async function markAllNotificationsRead(unreadIds: string[]): Promise<void> {
  if (unreadIds.length === 0) return;
  const db = getFirestoreDb();
  const batch = writeBatch(db);
  unreadIds.slice(0, 50).forEach((id) => {
    batch.update(doc(db, 'notifications', id), { isRead: true });
  });
  await batch.commit();
}
