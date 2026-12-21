import { FirebaseError } from 'firebase/app';

export function getFriendlyErrorMessage(error: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (!error) return fallback;

  if (error instanceof FirebaseError) {
    switch (error.code) {
      case 'auth/invalid-email':
        return 'Please enter a valid email address.';
      case 'auth/user-disabled':
        return 'This account has been disabled.';
      case 'auth/user-not-found':
      case 'auth/wrong-password':
      case 'auth/invalid-credential':
        return 'Invalid email or password. Please check your credentials.';
      case 'auth/email-already-in-use':
        return 'An account with this email already exists.';
      case 'auth/weak-password':
        return 'Password is too weak. Use at least 6 characters.';
      case 'auth/too-many-requests':
        return 'Too many attempts. Please wait a moment and try again.';
      case 'auth/network-request-failed':
        return 'Network unavailable. Check your internet connection and retry.';
      case 'permission-denied':
      case 'firestore/permission-denied':
        return 'Permission denied by Firestore rules. Verify your account session and deployed rules.';
      case 'unavailable':
      case 'firestore/unavailable':
        return 'Cloud Firestore is temporarily unreachable. Please retry in a moment.';
      case 'failed-precondition':
      case 'firestore/failed-precondition':
        return 'Missing Firestore composite index. Deploy firestore.indexes.json or click the Firebase Console link in logs.';
      default:
        return error.message || fallback;
    }
  }

  if (error instanceof Error) {
    if (error.message.toLowerCase().includes('network')) {
      return 'Network request failed. Check your connection and try again.';
    }
    return error.message || fallback;
  }

  return fallback;
}
