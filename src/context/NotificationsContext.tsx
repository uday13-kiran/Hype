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
  markAllNotificationsRead,
  markNotificationRead,
  subscribeToNotifications,
} from '../services/notificationService';
import { NotificationItem } from '../types';
import { getFriendlyErrorMessage } from '../utils/errors';
import { useAuth } from './AuthContext';

interface NotificationsContextValue {
  notifications: NotificationItem[];
  unreadCount: number;
  loading: boolean;
  error: string | null;
  markAsRead: (notificationId: string) => Promise<void>;
  markAllAsRead: () => Promise<void>;
  retry: () => void;
}

const NotificationsContext = createContext<NotificationsContextValue | undefined>(
  undefined
);

export function NotificationsProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const uid = user?.uid ?? '';
  const [retryToken, setRetryToken] = useState(0);
  const subscriptionKey = uid ? `${uid}:${retryToken}` : '';

  const [state, setState] = useState<{
    key: string;
    items: NotificationItem[];
    error: string | null;
  }>({
    key: '',
    items: [],
    error: null,
  });

  useEffect(() => {
    if (!firebaseConfigured || !uid) {
      return;
    }

    const key = `${uid}:${retryToken}`;
    const unsubscribe = subscribeToNotifications(
      uid,
      40,
      (items) => {
        setState({ key, items, error: null });
      },
      (err) => {
        setState({
          key,
          items: [],
          error: getFriendlyErrorMessage(err, 'Unable to load notifications.'),
        });
      }
    );

    return () => {
      unsubscribe();
    };
  }, [retryToken, uid]);

  const notifications = useMemo(
    () => (subscriptionKey && state.key === subscriptionKey ? state.items : []),
    [state.items, state.key, subscriptionKey]
  );
  const loading = Boolean(subscriptionKey) && state.key !== subscriptionKey;
  const error =
    subscriptionKey && state.key === subscriptionKey ? state.error : null;

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.isRead).length,
    [notifications]
  );

  const markAsRead = useCallback(async (notificationId: string) => {
    setState((prev) => ({
      ...prev,
      items: prev.items.map((item) =>
        item.id === notificationId ? { ...item, isRead: true } : item
      ),
    }));
    try {
      await markNotificationRead(notificationId);
    } catch {
      // Revert only if needed on next snapshot
    }
  }, []);

  const markAllAsRead = useCallback(async () => {
    const unreadIds = notifications.filter((n) => !n.isRead).map((n) => n.id);
    if (unreadIds.length === 0) return;

    setState((prev) => ({
      ...prev,
      items: prev.items.map((item) => ({ ...item, isRead: true })),
    }));
    await markAllNotificationsRead(unreadIds);
  }, [notifications]);

  const retry = useCallback(() => {
    setRetryToken((n) => n + 1);
  }, []);

  return (
    <NotificationsContext.Provider
      value={{
        notifications,
        unreadCount,
        loading,
        error,
        markAsRead,
        markAllAsRead,
        retry,
      }}
    >
      {children}
    </NotificationsContext.Provider>
  );
}

export function useNotifications(): NotificationsContextValue {
  const ctx = useContext(NotificationsContext);
  if (!ctx) {
    throw new Error('useNotifications must be used within a NotificationsProvider');
  }
  return ctx;
}
