import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import {
  collection,
  onSnapshot,
  orderBy,
  query,
  where,
} from 'firebase/firestore';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { db } from '../config/firebase';
import { registerPushTokenForUser } from '../services/pushNotificationsService';
import { useAuth } from './AuthContext';

export type AppNotificationType = 'bill' | 'announcement' | 'event';

export interface AppNotification {
  id: string;
  type: AppNotificationType;
  title: string;
  body: string;
  createdAt: Date;
  route: '/(tabs)/bills' | '/(tabs)/announcements';
  unread: boolean;
}

interface NotificationsContextType {
  notifications: AppNotification[];
  unreadCount: number;
  markAllAsRead: () => Promise<void>;
  markAsRead: (id: string) => Promise<void>;
}

const NotificationsContext = createContext<NotificationsContextType>({
  notifications: [],
  unreadCount: 0,
  markAllAsRead: async () => {},
  markAsRead: async () => {},
});

const getTime = (value: any): Date => {
  if (!value) return new Date();
  if (typeof value?.toDate === 'function') return value.toDate();
  if (value instanceof Date) return value;
  const parsed = new Date(value);
  return isNaN(parsed.getTime()) ? new Date() : parsed;
};

export const NotificationsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [lastProcessedAt, setLastProcessedAt] = useState<Date | null>(null);

  useEffect(() => {
    if (!user?.uid) return;
    registerPushTokenForUser(user.uid).catch((error) => {
      console.error('Push token registration failed:', error);
    });
  }, [user?.uid]);

  useEffect(() => {
    let unsubBills: (() => void) | null = null;
    let unsubAnnouncements: (() => void) | null = null;

    const setup = async () => {
      if (!user?.uid) {
        setNotifications([]);
        setLastProcessedAt(null);
        return;
      }

      const storageKey = `notifications:lastProcessedAt:${user.uid}`;
      const stored = await AsyncStorage.getItem(storageKey);
      const baseline = stored ? new Date(stored) : new Date();
      const safeBaseline = isNaN(baseline.getTime()) ? new Date() : baseline;
      setLastProcessedAt(safeBaseline);

      const updateCheckpoint = async (candidate: Date) => {
        setLastProcessedAt((prev) => {
          const next = !prev || candidate > prev ? candidate : prev;
          AsyncStorage.setItem(storageKey, next.toISOString()).catch(() => {});
          return next;
        });
      };

      const addRealtimeItems = (items: AppNotification[]) => {
        if (items.length === 0) return;
        setNotifications((prev) => {
          const existing = new Set(prev.map((n) => n.id));
          const fresh = items.filter((n) => !existing.has(n.id));
          if (fresh.length === 0) return prev;
          return [...fresh, ...prev].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
        });

        items.forEach((item) => {
          Notifications.scheduleNotificationAsync({
            content: {
              title: item.title,
              body: item.body,
              data: { route: item.route },
            },
            trigger: null,
          }).catch((error) => {
            console.error('Failed to schedule local notification:', error);
          });
        });
      };

      const billsQuery = query(
        collection(db, 'bills'),
        where('userId', '==', user.uid),
        orderBy('createdAt', 'desc')
      );
      unsubBills = onSnapshot(billsQuery, (snap) => {
        const newItems: AppNotification[] = [];
        snap.docChanges().forEach((change) => {
          if (change.type !== 'added') return;
          const data = change.doc.data();
          const createdAt = getTime(data.createdAt);
          if (createdAt <= safeBaseline) return;
          const amount = typeof data.amount === 'number' ? `RM ${data.amount.toFixed(2)}` : 'a new amount';
          newItems.push({
            id: `bill:${change.doc.id}`,
            type: 'bill',
            title: 'New Bill Added',
            body: `A new bill of ${amount} is available.`,
            createdAt,
            route: '/(tabs)/bills',
            unread: true,
          });
        });
        if (newItems.length > 0) {
          addRealtimeItems(newItems);
          const latest = newItems.reduce((max, curr) => (curr.createdAt > max ? curr.createdAt : max), newItems[0].createdAt);
          updateCheckpoint(latest).catch(() => {});
        }
      });

      const announcementsQuery = query(
        collection(db, 'announcements'),
        orderBy('createdAt', 'desc')
      );
      unsubAnnouncements = onSnapshot(announcementsQuery, (snap) => {
        const newItems: AppNotification[] = [];
        snap.docChanges().forEach((change) => {
          if (change.type !== 'added') return;
          const data = change.doc.data();
          const createdAt = getTime(data.createdAt);
          if (createdAt <= safeBaseline) return;
          const isEvent = data.type === 'event';
          newItems.push({
            id: `${isEvent ? 'event' : 'announcement'}:${change.doc.id}`,
            type: isEvent ? 'event' : 'announcement',
            title: isEvent ? 'New Event Posted' : 'New Announcement',
            body: data.title || (isEvent ? 'A new event has been posted.' : 'A new announcement has been posted.'),
            createdAt,
            route: '/(tabs)/announcements',
            unread: true,
          });
        });
        if (newItems.length > 0) {
          addRealtimeItems(newItems);
          const latest = newItems.reduce((max, curr) => (curr.createdAt > max ? curr.createdAt : max), newItems[0].createdAt);
          updateCheckpoint(latest).catch(() => {});
        }
      });
    };

    setup().catch((error) => {
      console.error('Failed to initialize notifications:', error);
    });

    return () => {
      if (unsubBills) unsubBills();
      if (unsubAnnouncements) unsubAnnouncements();
    };
  }, [user?.uid]);

  const markAllAsRead = useCallback(async () => {
    setNotifications((prev) => prev.map((item) => ({ ...item, unread: false })));
  }, []);

  const markAsRead = useCallback(async (id: string) => {
    setNotifications((prev) => prev.map((item) => (item.id === id ? { ...item, unread: false } : item)));
  }, []);

  const value = useMemo(
    () => ({
      notifications,
      unreadCount: notifications.filter((n) => n.unread).length,
      markAllAsRead,
      markAsRead,
    }),
    [markAllAsRead, markAsRead, notifications]
  );

  return <NotificationsContext.Provider value={value}>{children}</NotificationsContext.Provider>;
};

export const useNotifications = () => {
  const context = useContext(NotificationsContext);
  if (!context) {
    throw new Error('useNotifications must be used within NotificationsProvider');
  }
  return context;
};
