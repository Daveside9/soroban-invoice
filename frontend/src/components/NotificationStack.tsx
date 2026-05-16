import React from 'react';
import type { AppNotification } from '../hooks/useNotifications';

interface NotificationStackProps {
  notifications: AppNotification[];
  onDismiss: (id: string) => void;
}

export const NotificationStack: React.FC<NotificationStackProps> = ({
  notifications,
  onDismiss,
}) => {
  if (notifications.length === 0) {
    return null;
  }

  return (
    <div
      className="notification-stack"
      aria-label="Notifications"
      aria-live="polite"
    >
      {notifications.map((notification) => (
        <div
          key={notification.id}
          className={`notification notification--${notification.tone}`}
          role="alert"
        >
          <span className="notification__message">{notification.message}</span>
          <button
            type="button"
            className="notification__dismiss"
            onClick={() => onDismiss(notification.id)}
            aria-label="Dismiss notification"
          >
            ×
          </button>
        </div>
      ))}
    </div>
  );
};
