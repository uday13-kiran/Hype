import { updateProfile } from 'firebase/auth';
import {
  collection,
  doc,
  documentId,
  endAt,
  getCountFromServer,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  startAt,
  updateDoc,
  where,
} from 'firebase/firestore';

import { getFirebaseAuth, getFirestoreDb } from '../config/firebase';
import { UserCounts, UserProfile } from '../types';

const CACHE_TTL_MS = 2 * 60 * 1000;

const userCache = new Map<string, { data: UserProfile; fetchedAt: number }>();

function mapUserDoc(uid: string, raw: Record<string, unknown>): UserProfile {
  const displayName = String(raw.displayName ?? 'Hype User');
  return {
    uid,
    displayName,
    displayNameLower: String(raw.displayNameLower ?? displayName.toLowerCase()),
    email: String(raw.email ?? ''),
    photoURL: String(raw.photoURL ?? ''),
    bio: String(raw.bio ?? ''),
    createdAt: (raw.createdAt as UserProfile['createdAt']) ?? null,
  };
}

export function invalidateUserCache(uid?: string) {
  if (uid) {
    userCache.delete(uid);
  } else {
    userCache.clear();
  }
}

export async function createUserProfile(input: {
  uid: string;
  displayName: string;
  email: string;
  photoURL?: string;
}): Promise<UserProfile> {
  const db = getFirestoreDb();
  const cleanName = input.displayName.trim() || 'Hype User';
  const payload = {
    uid: input.uid,
    displayName: cleanName,
    displayNameLower: cleanName.toLowerCase(),
    email: input.email.trim(),
    photoURL: input.photoURL ?? '',
    bio: '',
    createdAt: serverTimestamp(),
  };

  await setDoc(doc(db, 'users', input.uid), payload);

  const createdSnap = await getDoc(doc(db, 'users', input.uid));
  const profile = createdSnap.exists()
    ? mapUserDoc(createdSnap.id, createdSnap.data())
    : {
        ...payload,
        createdAt: null,
      };

  userCache.set(input.uid, { data: profile, fetchedAt: Date.now() });
  return profile;
}

export async function getUserProfile(
  uid: string,
  forceRefresh = false
): Promise<UserProfile | null> {
  if (!uid) return null;

  if (!forceRefresh) {
    const cached = userCache.get(uid);
    if (cached && Date.now() - cached.fetchedAt < CACHE_TTL_MS) {
      return cached.data;
    }
  }

  const db = getFirestoreDb();
  const snap = await getDoc(doc(db, 'users', uid));
  if (!snap.exists()) return null;

  const profile = mapUserDoc(snap.id, snap.data());
  userCache.set(uid, { data: profile, fetchedAt: Date.now() });
  return profile;
}

/**
 * Deduplicates and batch-fetches user profiles in groups of 30 (`documentId() in [...]`)
 * to minimize Firestore reads across feeds and comment threads.
 */
export async function getUsersByIds(uids: string[]): Promise<Map<string, UserProfile>> {
  const result = new Map<string, UserProfile>();
  const uniqueIds = Array.from(new Set(uids.filter(Boolean)));
  const missingIds: string[] = [];
  const now = Date.now();

  for (const uid of uniqueIds) {
    const cached = userCache.get(uid);
    if (cached && now - cached.fetchedAt < CACHE_TTL_MS) {
      result.set(uid, cached.data);
    } else {
      missingIds.push(uid);
    }
  }

  if (missingIds.length === 0) {
    return result;
  }

  const db = getFirestoreDb();
  const usersRef = collection(db, 'users');

  for (let i = 0; i < missingIds.length; i += 30) {
    const chunk = missingIds.slice(i, i + 30);
    const snap = await getDocs(query(usersRef, where(documentId(), 'in', chunk)));
    for (const docSnap of snap.docs) {
      const profile = mapUserDoc(docSnap.id, docSnap.data());
      userCache.set(docSnap.id, { data: profile, fetchedAt: Date.now() });
      result.set(docSnap.id, profile);
    }
  }

  return result;
}

export async function updateUserProfile(
  uid: string,
  updates: { displayName: string; bio: string; photoURL: string }
): Promise<UserProfile> {
  const db = getFirestoreDb();
  const auth = getFirebaseAuth();
  const cleanName = updates.displayName.trim();
  if (!cleanName) {
    throw new Error('Display name cannot be empty.');
  }

  const cleanBio = updates.bio.trim().slice(0, 200);
  const cleanPhoto = updates.photoURL.trim();

  await updateDoc(doc(db, 'users', uid), {
    displayName: cleanName,
    displayNameLower: cleanName.toLowerCase(),
    bio: cleanBio,
    photoURL: cleanPhoto,
  });

  if (auth.currentUser && auth.currentUser.uid === uid) {
    await updateProfile(auth.currentUser, {
      displayName: cleanName,
      photoURL: cleanPhoto || null,
    });
  }

  invalidateUserCache(uid);
  const updated = await getUserProfile(uid, true);
  if (!updated) {
    throw new Error('Failed to reload updated profile.');
  }
  return updated;
}

export async function searchUsers(
  searchText: string,
  limitCount = 20
): Promise<UserProfile[]> {
  const db = getFirestoreDb();
  const usersRef = collection(db, 'users');
  const clean = searchText.trim().toLowerCase();

  const q = clean
    ? query(
        usersRef,
        orderBy('displayNameLower'),
        startAt(clean),
        endAt(`${clean}\uf8ff`),
        limit(limitCount)
      )
    : query(usersRef, orderBy('createdAt', 'desc'), limit(limitCount));

  const snap = await getDocs(q);
  const users = snap.docs.map((docSnap) => {
    const profile = mapUserDoc(docSnap.id, docSnap.data());
    userCache.set(docSnap.id, { data: profile, fetchedAt: Date.now() });
    return profile;
  });

  return users;
}

export async function getUserCounts(
  targetUid: string,
  viewerUid: string,
  isFollowingTarget: boolean
): Promise<UserCounts> {
  const db = getFirestoreDb();

  const followersQuery = collection(db, 'follows', targetUid, 'followers');
  const followingQuery = collection(db, 'follows', targetUid, 'following');

  const postsRef = collection(db, 'posts');

  let postsCountPromise: Promise<number>;
  if (targetUid === viewerUid) {
    postsCountPromise = getCountFromServer(query(postsRef, where('userId', '==', targetUid))).then(
      (res) => res.data().count
    );
  } else if (isFollowingTarget) {
    postsCountPromise = Promise.all([
      getCountFromServer(
        query(postsRef, where('userId', '==', targetUid), where('visibility', '==', 'public'))
      ),
      getCountFromServer(
        query(postsRef, where('userId', '==', targetUid), where('visibility', '==', 'followers'))
      ),
    ]).then(([pubRes, folRes]) => pubRes.data().count + folRes.data().count);
  } else {
    postsCountPromise = getCountFromServer(
      query(postsRef, where('userId', '==', targetUid), where('visibility', '==', 'public'))
    ).then((res) => res.data().count);
  }

  const [posts, followersSnap, followingSnap] = await Promise.all([
    postsCountPromise,
    getCountFromServer(followersQuery),
    getCountFromServer(followingQuery),
  ]);

  return {
    posts,
    followers: followersSnap.data().count,
    following: followingSnap.data().count,
  };
}
