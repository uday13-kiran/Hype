import {
  User,
  createUserWithEmailAndPassword,
  deleteUser,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
} from 'firebase/auth';

import { getFirebaseAuth } from '../config/firebase';
import { UserProfile } from '../types';
import { createUserProfile, getUserProfile, invalidateUserCache } from './userService';

export async function registerWithEmail(input: {
  displayName: string;
  email: string;
  password: string;
}): Promise<{ user: User; profile: UserProfile }> {
  const auth = getFirebaseAuth();
  const cleanName = input.displayName.trim();
  const cleanEmail = input.email.trim();

  if (!cleanName) {
    throw new Error('Please enter your display name.');
  }

  const credential = await createUserWithEmailAndPassword(auth, cleanEmail, input.password);
  try {
    await updateProfile(credential.user, { displayName: cleanName });
    const profile = await createUserProfile({
      uid: credential.user.uid,
      displayName: cleanName,
      email: credential.user.email ?? cleanEmail,
    });
    return { user: credential.user, profile };
  } catch (error) {
    // Roll back orphan auth user if initial profile document creation fails
    try {
      await deleteUser(credential.user);
    } catch {
      // Ignore rollback failure
    }
    throw error;
  }
}

export async function loginWithEmail(input: {
  email: string;
  password: string;
}): Promise<{ user: User; profile: UserProfile }> {
  const auth = getFirebaseAuth();
  const credential = await signInWithEmailAndPassword(
    auth,
    input.email.trim(),
    input.password
  );

  let profile = await getUserProfile(credential.user.uid, true);
  if (!profile) {
    profile = await createUserProfile({
      uid: credential.user.uid,
      displayName:
        credential.user.displayName ||
        credential.user.email?.split('@')[0] ||
        'Hype User',
      email: credential.user.email ?? input.email.trim(),
      photoURL: credential.user.photoURL ?? '',
    });
  }

  return { user: credential.user, profile };
}

export async function logoutUser(): Promise<void> {
  const auth = getFirebaseAuth();
  invalidateUserCache();
  await signOut(auth);
}

export function subscribeToAuthState(callback: (user: User | null) => void): () => void {
  const auth = getFirebaseAuth();
  return onAuthStateChanged(auth, callback);
}
