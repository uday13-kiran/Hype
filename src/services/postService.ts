import {
  DocumentData,
  QueryDocumentSnapshot,
  addDoc,
  collection,
  doc,
  documentId,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  startAfter,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';

import { getFirestoreDb } from '../config/firebase';
import {
  FeedTab,
  Post,
  PostComment,
  PostVisibility,
  PostWithAuthor,
} from '../types';
import { getUsersByIds } from './userService';

export type FeedCursor = QueryDocumentSnapshot<DocumentData> | null;

function mapPostDoc(id: string, raw: Record<string, unknown>): Post {
  return {
    id,
    userId: String(raw.userId ?? ''),
    caption: String(raw.caption ?? ''),
    imageUrl: String(raw.imageUrl ?? ''),
    createdAt: (raw.createdAt as Post['createdAt']) ?? null,
    visibility: (raw.visibility as PostVisibility) ?? 'public',
    likesCount: Math.max(0, Number(raw.likesCount ?? 0)),
    commentsCount: Math.max(0, Number(raw.commentsCount ?? 0)),
  };
}

function mapCommentDoc(id: string, raw: Record<string, unknown>): PostComment {
  return {
    id,
    userId: String(raw.userId ?? ''),
    text: String(raw.text ?? ''),
    createdAt: (raw.createdAt as PostComment['createdAt']) ?? null,
  };
}

async function attachAuthorsToPosts(posts: Post[]): Promise<PostWithAuthor[]> {
  if (posts.length === 0) return [];
  const authorMap = await getUsersByIds(posts.map((p) => p.userId));
  return posts.map((post) => ({
    ...post,
    author: authorMap.get(post.userId) ?? null,
  }));
}

export async function createPost(input: {
  userId: string;
  caption: string;
  imageUrl: string;
  visibility: PostVisibility;
}): Promise<string> {
  const db = getFirestoreDb();
  const docRef = await addDoc(collection(db, 'posts'), {
    userId: input.userId,
    caption: input.caption.trim().slice(0, 500),
    imageUrl: input.imageUrl,
    createdAt: serverTimestamp(),
    visibility: input.visibility,
    likesCount: 0,
    commentsCount: 0,
  });
  return docRef.id;
}

export async function updatePost(
  postId: string,
  updates: { caption: string; visibility: PostVisibility }
): Promise<void> {
  const db = getFirestoreDb();
  await updateDoc(doc(db, 'posts', postId), {
    caption: updates.caption.trim().slice(0, 500),
    visibility: updates.visibility,
  });
}

/**
 * Deletes a post and cleans up up to 8 likes + 8 comments atomically in one batch
 * so we stay well within Firestore's 20-document rule evaluation limit per batch.
 */
export async function deletePost(postId: string): Promise<void> {
  const db = getFirestoreDb();
  const postRef = doc(db, 'posts', postId);

  const [likesSnap, commentsSnap] = await Promise.all([
    getDocs(query(collection(db, 'posts', postId, 'likes'), limit(8))),
    getDocs(query(collection(db, 'posts', postId, 'comments'), limit(8))),
  ]);

  const batch = writeBatch(db);
  likesSnap.docs.forEach((d) => batch.delete(d.ref));
  commentsSnap.docs.forEach((d) => batch.delete(d.ref));
  batch.delete(postRef);

  await batch.commit();
}

export function subscribeToFeed(
  tab: FeedTab,
  followingIds: string[],
  pageSize: number,
  onUpdate: (posts: PostWithAuthor[], lastCursor: FeedCursor, hasMore: boolean) => void,
  onError: (error: Error) => void
): () => void {
  const db = getFirestoreDb();
  const postsRef = collection(db, 'posts');

  if (tab === 'following') {
    if (followingIds.length === 0) {
      onUpdate([], null, false);
      return () => {};
    }

    const chunk = followingIds.slice(0, 30);
    let publicPosts: Post[] = [];
    let followerPosts: Post[] = [];
    let loadedPublic = false;
    let loadedFollower = false;
    let active = true;

    const emitMerged = async () => {
      if (!active || !loadedPublic || !loadedFollower) return;
      const mergedMap = new Map<string, Post>();
      [...publicPosts, ...followerPosts].forEach((p) => mergedMap.set(p.id, p));
      const merged = Array.from(mergedMap.values()).sort((a, b) => {
        const msA = a.createdAt?.toMillis?.() ?? Date.now();
        const msB = b.createdAt?.toMillis?.() ?? Date.now();
        return msB - msA;
      });
      const sliced = merged.slice(0, pageSize);
      const hydrated = await attachAuthorsToPosts(sliced);
      if (active) {
        onUpdate(hydrated, null, merged.length > pageSize);
      }
    };

    const publicQuery = query(
      postsRef,
      where('visibility', '==', 'public'),
      where('userId', 'in', chunk),
      orderBy('createdAt', 'desc'),
      limit(pageSize)
    );

    const followersQuery = query(
      postsRef,
      where('visibility', '==', 'followers'),
      where('userId', 'in', chunk),
      orderBy('createdAt', 'desc'),
      limit(pageSize)
    );

    const unsubPublic = onSnapshot(
      publicQuery,
      (snap) => {
        publicPosts = snap.docs.map((d) => mapPostDoc(d.id, d.data()));
        loadedPublic = true;
        emitMerged().catch((err) => onError(err));
      },
      onError
    );

    const unsubFollowers = onSnapshot(
      followersQuery,
      (snap) => {
        followerPosts = snap.docs.map((d) => mapPostDoc(d.id, d.data()));
        loadedFollower = true;
        emitMerged().catch((err) => onError(err));
      },
      onError
    );

    return () => {
      active = false;
      unsubPublic();
      unsubFollowers();
    };
  }

  const feedQuery =
    tab === 'trending'
      ? query(
          postsRef,
          where('visibility', '==', 'public'),
          orderBy('likesCount', 'desc'),
          orderBy('createdAt', 'desc'),
          limit(pageSize)
        )
      : query(
          postsRef,
          where('visibility', '==', 'public'),
          orderBy('createdAt', 'desc'),
          limit(pageSize)
        );

  let active = true;
  const unsub = onSnapshot(
    feedQuery,
    (snapshot) => {
      const posts = snapshot.docs.map((d) => mapPostDoc(d.id, d.data()));
      const lastDoc =
        snapshot.docs.length > 0 ? snapshot.docs[snapshot.docs.length - 1] : null;
      const hasMore = snapshot.docs.length >= pageSize;

      attachAuthorsToPosts(posts)
        .then((hydrated) => {
          if (active) {
            onUpdate(hydrated, lastDoc, hasMore);
          }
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

export async function fetchMoreFeedPosts(
  tab: Exclude<FeedTab, 'following'>,
  cursor: FeedCursor,
  pageSize: number
): Promise<{ posts: PostWithAuthor[]; lastCursor: FeedCursor; hasMore: boolean }> {
  if (!cursor) {
    return { posts: [], lastCursor: null, hasMore: false };
  }

  const db = getFirestoreDb();
  const postsRef = collection(db, 'posts');

  const q =
    tab === 'trending'
      ? query(
          postsRef,
          where('visibility', '==', 'public'),
          orderBy('likesCount', 'desc'),
          orderBy('createdAt', 'desc'),
          startAfter(cursor),
          limit(pageSize)
        )
      : query(
          postsRef,
          where('visibility', '==', 'public'),
          orderBy('createdAt', 'desc'),
          startAfter(cursor),
          limit(pageSize)
        );

  const snap = await getDocs(q);
  const rawPosts = snap.docs.map((d) => mapPostDoc(d.id, d.data()));
  const posts = await attachAuthorsToPosts(rawPosts);
  const lastCursor = snap.docs.length > 0 ? snap.docs[snap.docs.length - 1] : null;

  return {
    posts,
    lastCursor,
    hasMore: snap.docs.length >= pageSize,
  };
}

export function subscribeToPostById(
  postId: string,
  onUpdate: (post: PostWithAuthor | null) => void,
  onError: (error: Error) => void
): () => void {
  const db = getFirestoreDb();
  let active = true;

  const unsub = onSnapshot(
    doc(db, 'posts', postId),
    (snapshot) => {
      if (!snapshot.exists()) {
        if (active) onUpdate(null);
        return;
      }
      const post = mapPostDoc(snapshot.id, snapshot.data());
      attachAuthorsToPosts([post])
        .then(([hydrated]) => {
          if (active) onUpdate(hydrated ?? null);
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

export function subscribeToPostLikeStatus(
  postId: string,
  uid: string,
  onUpdate: (isLiked: boolean) => void
): () => void {
  const db = getFirestoreDb();
  return onSnapshot(
    doc(db, 'posts', postId, 'likes', uid),
    (snapshot) => {
      onUpdate(snapshot.exists());
    },
    () => {
      onUpdate(false);
    }
  );
}

/**
 * Atomically likes or unlikes a post using a Firestore transaction.
 * Prevents duplicate likes via `likes/{uid}` document ID and safely creates
 * a validated 'like' notification when liking another user's post.
 */
export async function toggleLikePost(
  postId: string,
  postOwnerId: string,
  currentUid: string
): Promise<boolean> {
  const db = getFirestoreDb();
  const postRef = doc(db, 'posts', postId);
  const likeRef = doc(db, 'posts', postId, 'likes', currentUid);

  return runTransaction(db, async (transaction) => {
    const [postSnap, likeSnap] = await Promise.all([
      transaction.get(postRef),
      transaction.get(likeRef),
    ]);

    if (!postSnap.exists()) {
      throw new Error('This post is no longer available.');
    }

    const currentLikes = Math.max(0, Number(postSnap.data().likesCount ?? 0));

    if (likeSnap.exists()) {
      transaction.delete(likeRef);
      transaction.update(postRef, {
        likesCount: Math.max(0, currentLikes - 1),
      });
      return false;
    }

    transaction.set(likeRef, {
      userId: currentUid,
      createdAt: serverTimestamp(),
    });
    transaction.update(postRef, {
      likesCount: currentLikes + 1,
    });

    if (postOwnerId && postOwnerId !== currentUid) {
      const notifRef = doc(collection(db, 'notifications'));
      transaction.set(notifRef, {
        senderId: currentUid,
        receiverId: postOwnerId,
        type: 'like',
        postId,
        createdAt: serverTimestamp(),
        isRead: false,
      });
    }

    return true;
  });
}

export function subscribeToComments(
  postId: string,
  limitCount: number,
  onUpdate: (comments: PostComment[]) => void,
  onError: (error: Error) => void
): () => void {
  const db = getFirestoreDb();
  const q = query(
    collection(db, 'posts', postId, 'comments'),
    orderBy('createdAt', 'asc'),
    limit(limitCount)
  );

  let active = true;
  const unsub = onSnapshot(
    q,
    (snapshot) => {
      const rawComments = snapshot.docs.map((d) => mapCommentDoc(d.id, d.data()));
      if (rawComments.length === 0) {
        if (active) onUpdate([]);
        return;
      }

      getUsersByIds(rawComments.map((c) => c.userId))
        .then((authorMap) => {
          if (!active) return;
          onUpdate(
            rawComments.map((comment) => ({
              ...comment,
              author: authorMap.get(comment.userId) ?? null,
            }))
          );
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

export async function addComment(
  postId: string,
  postOwnerId: string,
  currentUid: string,
  text: string
): Promise<void> {
  const cleanText = text.trim();
  if (!cleanText) {
    throw new Error('Please write a comment before sending.');
  }

  const db = getFirestoreDb();
  const postRef = doc(db, 'posts', postId);
  const commentRef = doc(collection(db, 'posts', postId, 'comments'));

  await runTransaction(db, async (transaction) => {
    const postSnap = await transaction.get(postRef);
    if (!postSnap.exists()) {
      throw new Error('This post is no longer available.');
    }

    const currentCount = Math.max(0, Number(postSnap.data().commentsCount ?? 0));
    transaction.set(commentRef, {
      userId: currentUid,
      text: cleanText.slice(0, 500),
      createdAt: serverTimestamp(),
    });
    transaction.update(postRef, {
      commentsCount: currentCount + 1,
    });

    if (postOwnerId && postOwnerId !== currentUid) {
      const notifRef = doc(collection(db, 'notifications'));
      transaction.set(notifRef, {
        senderId: currentUid,
        receiverId: postOwnerId,
        type: 'comment',
        postId,
        createdAt: serverTimestamp(),
        isRead: false,
      });
    }
  });
}

export async function deleteComment(postId: string, commentId: string): Promise<void> {
  const db = getFirestoreDb();
  const postRef = doc(db, 'posts', postId);
  const commentRef = doc(db, 'posts', postId, 'comments', commentId);

  await runTransaction(db, async (transaction) => {
    const postSnap = await transaction.get(postRef);
    if (!postSnap.exists()) return;

    const currentCount = Math.max(0, Number(postSnap.data().commentsCount ?? 0));
    transaction.delete(commentRef);
    transaction.update(postRef, {
      commentsCount: Math.max(0, currentCount - 1),
    });
  });
}

export async function getUserPosts(
  targetUid: string,
  viewerUid: string,
  isFollowingTarget: boolean,
  limitCount = 30
): Promise<PostWithAuthor[]> {
  const db = getFirestoreDb();
  const postsRef = collection(db, 'posts');

  let rawPosts: Post[] = [];

  if (targetUid === viewerUid) {
    const snap = await getDocs(
      query(
        postsRef,
        where('userId', '==', targetUid),
        orderBy('createdAt', 'desc'),
        limit(limitCount)
      )
    );
    rawPosts = snap.docs.map((d) => mapPostDoc(d.id, d.data()));
  } else if (isFollowingTarget) {
    const [pubSnap, folSnap] = await Promise.all([
      getDocs(
        query(
          postsRef,
          where('userId', '==', targetUid),
          where('visibility', '==', 'public'),
          orderBy('createdAt', 'desc'),
          limit(limitCount)
        )
      ),
      getDocs(
        query(
          postsRef,
          where('userId', '==', targetUid),
          where('visibility', '==', 'followers'),
          orderBy('createdAt', 'desc'),
          limit(limitCount)
        )
      ),
    ]);

    const merged = [...pubSnap.docs, ...folSnap.docs].map((d) =>
      mapPostDoc(d.id, d.data())
    );
    merged.sort((a, b) => {
      const msA = a.createdAt?.toMillis?.() ?? 0;
      const msB = b.createdAt?.toMillis?.() ?? 0;
      return msB - msA;
    });
    rawPosts = merged.slice(0, limitCount);
  } else {
    const snap = await getDocs(
      query(
        postsRef,
        where('userId', '==', targetUid),
        where('visibility', '==', 'public'),
        orderBy('createdAt', 'desc'),
        limit(limitCount)
      )
    );
    rawPosts = snap.docs.map((d) => mapPostDoc(d.id, d.data()));
  }

  return attachAuthorsToPosts(rawPosts);
}

export async function getPublicExplorePosts(
  limitCount = 30
): Promise<PostWithAuthor[]> {
  const db = getFirestoreDb();
  const snap = await getDocs(
    query(
      collection(db, 'posts'),
      where('visibility', '==', 'public'),
      orderBy('createdAt', 'desc'),
      limit(limitCount)
    )
  );
  const posts = snap.docs.map((d) => mapPostDoc(d.id, d.data()));
  return attachAuthorsToPosts(posts);
}

export async function getPostsByIds(postIds: string[]): Promise<Map<string, Post>> {
  const result = new Map<string, Post>();
  const uniqueIds = Array.from(new Set(postIds.filter(Boolean)));
  if (uniqueIds.length === 0) return result;

  const db = getFirestoreDb();
  for (let i = 0; i < uniqueIds.length; i += 30) {
    const chunk = uniqueIds.slice(i, i + 30);
    // Individual getDoc preserves visibility checks per post if one post turned private
    await Promise.all(
      chunk.map(async (id) => {
        try {
          const snap = await getDoc(doc(db, 'posts', id));
          if (snap.exists()) {
            result.set(snap.id, mapPostDoc(snap.id, snap.data()));
          }
        } catch {
          // Post may have become private or deleted; gracefully skip
        }
      })
    );
  }

  void documentId;
  return result;
}
