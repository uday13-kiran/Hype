import { User } from 'firebase/auth';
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
  loginWithEmail,
  logoutUser,
  registerWithEmail,
  subscribeToAuthState,
} from '../services/authService';
import {
  followUser,
  subscribeToFollowingIds,
  unfollowUser,
} from '../services/followService';
import { createUserProfile, getUserProfile } from '../services/userService';
import { UserProfile } from '../types';

interface AuthContextValue {
  user: User | null;
  profile: UserProfile | null;
  initializing: boolean;
  followingIds: string[];
  followingSet: Set<string>;
  login: (email: string, password: string) => Promise<void>;
  register: (displayName: string, email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  setProfileState: (profile: UserProfile) => void;
  toggleFollow: (targetUid: string) => Promise<boolean>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [initializing, setInitializing] = useState(firebaseConfigured);
  const [followingIds, setFollowingIds] = useState<string[]>([]);

  const uid = user?.uid ?? null;

  useEffect(() => {
    if (!firebaseConfigured) {
      return;
    }

    let active = true;
    const unsubscribe = subscribeToAuthState(async (firebaseUser) => {
      if (!active) return;

      setUser(firebaseUser);
      if (!firebaseUser) {
        setProfile(null);
        setFollowingIds([]);
        setInitializing(false);
        return;
      }

      try {
        let userProfile = await getUserProfile(firebaseUser.uid, true);
        if (!userProfile) {
          userProfile = await createUserProfile({
            uid: firebaseUser.uid,
            displayName:
              firebaseUser.displayName ||
              firebaseUser.email?.split('@')[0] ||
              'Hype User',
            email: firebaseUser.email ?? '',
            photoURL: firebaseUser.photoURL ?? '',
          });
        }
        if (active) {
          setProfile(userProfile);
        }
      } catch (error) {
        console.warn('Error loading user profile:', error);
      } finally {
        if (active) {
          setInitializing(false);
        }
      }
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!firebaseConfigured || !uid) {
      return;
    }

    const unsubscribe = subscribeToFollowingIds(
      uid,
      (ids) => setFollowingIds(ids),
      (err) => console.warn('Following listener error:', err)
    );

    return () => {
      unsubscribe();
    };
  }, [uid]);

  const login = useCallback(async (email: string, password: string) => {
    const res = await loginWithEmail({ email, password });
    setUser(res.user);
    setProfile(res.profile);
  }, []);

  const register = useCallback(
    async (displayName: string, email: string, password: string) => {
      const res = await registerWithEmail({ displayName, email, password });
      setUser(res.user);
      setProfile(res.profile);
    },
    []
  );

  const logout = useCallback(async () => {
    await logoutUser();
    setUser(null);
    setProfile(null);
    setFollowingIds([]);
  }, []);

  const refreshProfile = useCallback(async () => {
    if (!uid) return;
    const fresh = await getUserProfile(uid, true);
    if (fresh) {
      setProfile(fresh);
    }
  }, [uid]);

  const activeFollowingIds = useMemo(
    () => (uid ? followingIds : []),
    [followingIds, uid]
  );

  const followingSet = useMemo(
    () => new Set(activeFollowingIds),
    [activeFollowingIds]
  );

  const toggleFollow = useCallback(
    async (targetUid: string): Promise<boolean> => {
      if (!uid || !targetUid || uid === targetUid) {
        return false;
      }

      const currentlyFollowing = followingSet.has(targetUid);
      if (currentlyFollowing) {
        await unfollowUser(uid, targetUid);
        return false;
      }

      await followUser(uid, targetUid);
      return true;
    },
    [followingSet, uid]
  );

  const value: AuthContextValue = {
    user,
    profile,
    initializing,
    followingIds: activeFollowingIds,
    followingSet,
    login,
    register,
    logout,
    refreshProfile,
    setProfileState: setProfile,
    toggleFollow,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
