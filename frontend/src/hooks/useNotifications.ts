import { useCallback, useEffect, useRef, useState } from 'react';

export type NotificationTone = 'success' | 'info' | 'warning' | 'danger';

export interface AppNotification {
  id: string;
  message: string;
  tone: NotificationTone;
}

const MAX_NOTIFICATIONS = 3;
const AUTO_DISMISS_MS = 5000;

export const useNotifications = () => {
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const timeoutIds = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  const nextId = useRef(0);

  const dismissNotification = useCallback((id: string) => {
    const timeoutId = timeoutIds.current[id];
    if (timeoutId) {
      clearTimeout(timeoutId);
      delete timeoutIds.current[id];
    }

    setNotifications((current) => current.filter((notification) => notification.id !== id));
  }, []);

  const addNotification = useCallback((message: string, tone: NotificationTone = 'info') => {
    nextId.current += 1;
    const notification: AppNotification = {
      id: `notification-${Date.now()}-${nextId.current}`,
      message,
      tone,
    };

    setNotifications((current) => {
      const next = [notification, ...current].slice(0, MAX_NOTIFICATIONS);
      const visibleIds = new Set(next.map((item) => item.id));

      current
        .filter((item) => !visibleIds.has(item.id))
        .forEach((item) => {
          const timeoutId = timeoutIds.current[item.id];
          if (timeoutId) {
            clearTimeout(timeoutId);
            delete timeoutIds.current[item.id];
          }
        });

      return next;
    });

    timeoutIds.current[notification.id] = setTimeout(() => {
      dismissNotification(notification.id);
    }, AUTO_DISMISS_MS);

    return notification.id;
  }, [dismissNotification]);

  useEffect(() => () => {
    Object.values(timeoutIds.current).forEach(clearTimeout);
    timeoutIds.current = {};
  }, []);

  return {
    notifications,
    addNotification,
    dismissNotification,
  };
};
