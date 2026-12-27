import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, BellOff, CheckCheck, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import {
  getCurrentWebSubscription,
  isWebPushSupported,
  NotificationItem,
  notificationService,
} from '../../services/notificationService';
import { formatRelativeDate } from '../../utils/formatDate';
import { getApiErrorMessage } from '../../services/api';

export function NotificationBell() {
  const navigate = useNavigate();
  const containerRef = useRef<HTMLDivElement>(null);

  const [isOpen, setIsOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [isPushEnabled, setIsPushEnabled] = useState(false);
  const [isTogglingPush, setIsTogglingPush] = useState(false);

  const fetchNotifications = useCallback(async () => {
    try {
      const data = await notificationService.list(20);
      setNotifications(data.notifications);
      setUnreadCount(data.unreadCount);
    } catch {
      // Silently fail background polling
    }
  }, []);

  useEffect(() => {
    void fetchNotifications();
    const interval = setInterval(() => {
      void fetchNotifications();
    }, 30000);
    return () => clearInterval(interval);
  }, [fetchNotifications]);

  useEffect(() => {
    if (!isWebPushSupported()) return;
    getCurrentWebSubscription()
      .then((sub) => setIsPushEnabled(Boolean(sub)))
      .catch(() => setIsPushEnabled(false));
  }, []);

  useEffect(() => {
    function handleOutsideClick(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    if (isOpen) {
      document.addEventListener('mousedown', handleOutsideClick);
    }
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [isOpen]);

  const handleToggleOpen = async () => {
    const next = !isOpen;
    setIsOpen(next);
    if (next) {
      setIsLoading(true);
      await fetchNotifications();
      setIsLoading(false);
    }
  };

  const handleTogglePush = async () => {
    setIsTogglingPush(true);
    try {
      if (isPushEnabled) {
        await notificationService.disableWebPush();
        setIsPushEnabled(false);
        toast.success('Push notifications disabled for this browser');
      } else {
        const result = await notificationService.enableWebPush();
        if (result.ok) {
          setIsPushEnabled(true);
          toast.success('Push notifications enabled!');
        } else {
          toast.error(result.reason || 'Could not enable push notifications');
        }
      }
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to update push notification setting'));
    } finally {
      setIsTogglingPush(false);
    }
  };

  const handleNotificationClick = async (item: NotificationItem) => {
    if (!item.isRead) {
      setNotifications((prev) =>
        prev.map((n) => (n._id === item._id ? { ...n, isRead: true } : n))
      );
      setUnreadCount((c) => Math.max(0, c - 1));
      try {
        await notificationService.markRead(item._id);
      } catch {
        // Ignore
      }
    }
    setIsOpen(false);
    if (item.documentId && item.type !== 'access_removed' && item.type !== 'doc_deleted') {
      navigate(`/documents/${item.documentId}`);
    }
  };

  const handleMarkAllRead = async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    setUnreadCount(0);
    try {
      await notificationService.markAllRead();
    } catch {
      void fetchNotifications();
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => void handleToggleOpen()}
        aria-label="Notifications"
        title="Notifications"
        className="relative flex h-9 w-9 items-center justify-center rounded-full border border-zinc-200 bg-white text-zinc-700 transition-colors hover:bg-zinc-50"
      >
        <Bell className="h-4 w-4" />
        {unreadCount > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-blue-600 px-1 text-[10px] font-bold leading-none text-white">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div className="absolute right-0 z-40 mt-2 w-80 overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-xl sm:w-96">
          <div className="flex items-center justify-between border-b border-zinc-100 px-4 py-3">
            <div>
              <h3 className="text-sm font-semibold text-zinc-900">Notifications</h3>
              <p className="text-[11px] text-zinc-500">
                {unreadCount > 0 ? `${unreadCount} unread` : 'All caught up'}
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={() => void handleMarkAllRead()}
                  className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium text-blue-600 transition-colors hover:bg-blue-50"
                >
                  <CheckCheck className="h-3.5 w-3.5" />
                  Mark all
                </button>
              )}
            </div>
          </div>

          {isWebPushSupported() && (
            <div className="flex items-center justify-between border-b border-zinc-100 bg-zinc-50/70 px-4 py-2.5">
              <span className="text-xs font-medium text-zinc-700">Browser push alerts</span>
              <button
                type="button"
                disabled={isTogglingPush}
                onClick={() => void handleTogglePush()}
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors disabled:opacity-60 ${
                  isPushEnabled
                    ? 'bg-emerald-100 text-emerald-700 hover:bg-emerald-200'
                    : 'bg-zinc-900 text-white hover:bg-zinc-800'
                }`}
              >
                {isTogglingPush ? (
                  <Loader2 className="h-3 w-3 animate-spin" />
                ) : isPushEnabled ? (
                  <Bell className="h-3 w-3" />
                ) : (
                  <BellOff className="h-3 w-3" />
                )}
                {isPushEnabled ? 'On' : 'Enable'}
              </button>
            </div>
          )}

          <div className="max-h-80 overflow-y-auto">
            {isLoading ? (
              <div className="flex items-center justify-center py-8 text-zinc-400">
                <Loader2 className="h-5 w-5 animate-spin" />
              </div>
            ) : notifications.length === 0 ? (
              <div className="px-4 py-8 text-center">
                <p className="text-sm font-medium text-zinc-700">No notifications yet</p>
                <p className="mt-1 text-xs text-zinc-400">
                  Document shares and updates will appear here.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-zinc-100">
                {notifications.map((item) => (
                  <li key={item._id}>
                    <button
                      type="button"
                      onClick={() => void handleNotificationClick(item)}
                      className={`flex w-full items-start gap-2.5 px-4 py-3 text-left transition-colors hover:bg-zinc-50 ${
                        item.isRead ? 'bg-white' : 'bg-blue-50/40'
                      }`}
                    >
                      <span
                        className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                          item.isRead ? 'bg-transparent' : 'bg-blue-600'
                        }`}
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-semibold text-zinc-900">
                          {item.title}
                        </p>
                        <p className="mt-0.5 line-clamp-2 text-xs text-zinc-600">
                          {item.body}
                        </p>
                        <p className="mt-1 text-[10px] text-zinc-400">
                          {formatRelativeDate(item.createdAt)}
                        </p>
                      </div>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
