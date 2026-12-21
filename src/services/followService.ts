import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  writeBatch,
} from 'firebase/firestore';

import { getFirestoreDb } from '../config/firebase';
import { UserProfile } from '../types';
import { getUsersByIds } from './userService';

export async function isFollowingUser(
  currentUid: string,
  targetUid: string
): Promise<boolean> {
  if (!currentUid || !targetUid || currentUid === targetUid) return false;
  const db = getFirestoreDb();
  const snap = await getDoc(doc(db, 'follows', currentUid, 'following', targetUid));
  return snap.exists();
}

export function subscribeToFollowingIds(
  currentUid: string,
  onUpdate: (followingIds: string[]) => void,
  onError?: (error: Error) => void
): () => void {
  const db = getFirestoreDb();
  const q = query(
    collection(db, 'follows', currentUid, 'following'),
    orderBy('createdAt', 'desc'),
    limit(300)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const ids = snapshot.docs.map((d) => d.id);
      onUpdate(ids);
    },
    (error) => {
      onError?.(error);
    }
  );
}

export async function followUser(currentUid: string, targetUid: string): Promise<void> {
  if (!currentUid || !targetUid || currentUid === targetUid) {
    throw new Error('Cannot follow yourself.');
  }

  const db = getFirestoreDb();
  const batch = writeBatch(db);
  const followingRef = doc(db, 'follows', currentUid, 'following', targetUid);
  const followerRef = doc(db, 'follows', targetUid, 'followers', currentUid);
  const notificationRef = doc(collection(db, 'notifications'));

  batch.set(followingRef, { createdAt: serverTimestamp() });
  batch.set(followerRef, { createdAt: serverTimestamp() });
  batch.set(notificationRef, {
    senderId: currentUid,
    receiverId: targetUid,
    type: 'follow',
    postId: null,
    createdAt: serverTimestamp(),
    isRead: false,
  });

  await batch.commit();
}

export async function unfollowUser(currentUid: string, targetUid: string): Promise<void> {
  if (!currentUid || !targetUid || currentUid === targetUid) {
    return;
  }

  const db = getFirestoreDb();
  const batch = writeBatch(db);
  batch.delete(doc(db, 'follows', currentUid, 'following', targetUid));
  batch.delete(doc(db, 'follows', targetUid, 'followers', currentUid));

  await batch.commit();
}

export async function getFollowUsers(
  uid: string,
  mode: 'followers' | 'following',
  limitCount = 50
): Promise<UserProfile[]> {
  const db = getFirestoreDb();
  const subCol = collection(db, 'follows', uid, mode);
  const snap = await getDocs(query(subCol, orderBy('createdAt', 'desc'), limit(limitCount)));
  const ids = snap.docs.map((d) => d.id);
  if (ids.length === 0) return [];

  const profileMap = await getUsersByIds(ids);
  return ids
    .map((id) => profileMap.get(id))
    .filter((profile): profile is UserProfile => Boolean(profile));
}
