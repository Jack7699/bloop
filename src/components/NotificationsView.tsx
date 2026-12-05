import { useCallback, useEffect, useState } from 'react';
import { Bell, Check, CheckCheck, ShieldAlert, X } from 'lucide-react';
import { api, timeAgo } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import type { FollowRequestItem, NotificationItem } from '../types/bloop';
import { Avatar } from './Avatar';

interface NotificationsViewProps {
  onOpenProfile: (username: string) => void;
  onOpenPostById: (postId: string) => void;
  onNotify: (text: string, tone?: 'neutral' | 'error') => void;
}

export function NotificationsView({
  onOpenProfile,
  onOpenPostById,
  onNotify,
}: NotificationsViewProps) {
  const { refreshUnreadCount } = useAuth();
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [followRequests, setFollowRequests] = useState<FollowRequestItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadNotifications = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.getNotifications();
      setNotifications(res.notifications);
      setFollowRequests(res.followRequests);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load notifications.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadNotifications();
  }, [loadNotifications]);

  async function handleMarkAllRead() {
    try {
      await api.markNotificationsRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
      await refreshUnreadCount();
      onNotify('All notifications marked as read.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to update notifications.', 'error');
    }
  }

  async function handleRespondFollowRequest(requesterId: string, action: 'accept' | 'decline') {
    try {
      await api.respondFollowRequest(requesterId, action);
      setFollowRequests((prev) => prev.filter((r) => r.requesterId !== requesterId));
      await refreshUnreadCount();
      onNotify(action === 'accept' ? 'Follow request accepted.' : 'Follow request declined.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to process request.', 'error');
    }
  }

  const hasUnread = notifications.some((n) => !n.read);

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-6 lg:py-8 space-y-6">
      <div className="flex items-center justify-between gap-4 border-b border-zinc-200 dark:border-zinc-800/80 pb-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">Notifications</h1>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
            Activity across your posts, followers, and safety updates
          </p>
        </div>

        {hasUnread && (
          <button
            type="button"
            onClick={() => void handleMarkAllRead()}
            className="px-3.5 py-2 rounded-xl border border-zinc-300 dark:border-zinc-700 text-xs font-semibold flex items-center gap-1.5 hover:bg-zinc-100 dark:hover:bg-zinc-900 whitespace-nowrap"
          >
            <CheckCheck className="w-3.5 h-3.5" />
            <span>Mark all read</span>
          </button>
        )}
      </div>

      {loading && notifications.length === 0 && followRequests.length === 0 ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-16 rounded-2xl bg-zinc-100 dark:bg-zinc-900 animate-pulse" />
          ))}
        </div>
      ) : error ? (
        <div className="p-8 rounded-2xl border border-zinc-200 dark:border-zinc-800 text-center space-y-3">
          <p className="text-sm text-rose-600 dark:text-rose-400">{error}</p>
          <button
            type="button"
            onClick={() => void loadNotifications()}
            className="px-4 py-2 rounded-xl bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 text-xs font-semibold"
          >
            Retry
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Pending Follow Requests */}
          {followRequests.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">
                Follow Requests ({followRequests.length})
              </h2>
              <div className="divide-y divide-zinc-200 dark:divide-zinc-800/80 border border-zinc-200 dark:border-zinc-800/80 rounded-2xl overflow-hidden">
                {followRequests.map((req) => (
                  <div
                    key={req.requesterId}
                    className="p-4 flex items-center justify-between gap-4 bg-white dark:bg-[#08080A]"
                  >
                    <button
                      type="button"
                      onClick={() => onOpenProfile(req.requester.username)}
                      className="flex items-center gap-3 text-left min-w-0 flex-1"
                    >
                      <Avatar
                        src={req.requester.avatarUrl}
                        name={req.requester.displayName}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <div className="text-sm font-semibold truncate">
                          @{req.requester.username}
                        </div>
                        <div className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                          {req.requester.displayName} · {timeAgo(req.createdAt)}
                        </div>
                      </div>
                    </button>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => void handleRespondFollowRequest(req.requesterId, 'accept')}
                        className="px-3.5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold flex items-center gap-1 hover:bg-emerald-700"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Approve</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleRespondFollowRequest(req.requesterId, 'decline')}
                        aria-label="Decline follow request"
                        className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl border border-zinc-300 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-900"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Chronological Activity */}
          {notifications.length === 0 ? (
            <div className="p-12 rounded-2xl border border-zinc-200 dark:border-zinc-800 text-center space-y-2">
              <Bell className="w-7 h-7 mx-auto text-zinc-400" />
              <p className="text-sm font-medium">No activity yet</p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Likes, comments, and new followers will appear here.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-zinc-200 dark:divide-zinc-800/80 border border-zinc-200 dark:border-zinc-800/80 rounded-2xl overflow-hidden">
              {notifications.map((n) => (
                <div
                  key={n.id}
                  onClick={() => {
                    if (n.postId) {
                      onOpenPostById(n.postId);
                    } else if (n.actor) {
                      onOpenProfile(n.actor.username);
                    }
                  }}
                  className={`p-4 flex items-center justify-between gap-4 cursor-pointer transition-colors ${
                    n.read
                      ? 'bg-white dark:bg-[#08080A] hover:bg-zinc-50 dark:hover:bg-zinc-900/50'
                      : 'bg-zinc-50 dark:bg-zinc-900/70 hover:bg-zinc-100 dark:hover:bg-zinc-900'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    {n.actor ? (
                      <Avatar src={n.actor.avatarUrl} name={n.actor.displayName} size="sm" />
                    ) : (
                      <div className="w-9 h-9 rounded-full bg-indigo-600 text-white flex items-center justify-center shrink-0">
                        <ShieldAlert className="w-4 h-4" />
                      </div>
                    )}

                    <div className="min-w-0 text-sm">
                      <p className="leading-snug">
                        {n.actor && (
                          <span className="font-semibold mr-1.5">@{n.actor.username}</span>
                        )}
                        <span className="text-zinc-700 dark:text-zinc-300">{n.message}</span>
                      </p>
                      <span className="text-xs font-mono tabular-nums text-zinc-400">
                        {timeAgo(n.createdAt)}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    {!n.read && <span className="w-2 h-2 rounded-full bg-indigo-600 dark:bg-indigo-400" />}
                    {n.postThumbnail && (
                      <img
                        src={n.postThumbnail}
                        alt="Related post"
                        referrerPolicy="no-referrer"
                        className="w-11 h-11 rounded-lg object-cover border border-zinc-200 dark:border-zinc-800"
                      />
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
