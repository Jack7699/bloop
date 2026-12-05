import { useCallback, useEffect, useState } from 'react';
import { Compass, RefreshCw } from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import type { PostItem, UserPublic } from '../types/bloop';
import { Avatar } from './Avatar';
import { PostCard } from './PostCard';
import { VerifiedBadge } from './VerifiedBadge';

interface HomeFeedViewProps {
  feedRefreshKey: number;
  onOpenProfile: (username: string) => void;
  onOpenExplore: () => void;
  onOpenDetail: (post: PostItem) => void;
  onRequestReport: (post: PostItem) => void;
  onNotify: (text: string, tone?: 'neutral' | 'error') => void;
}

const FEED_CATEGORIES = ['All', 'Memes', 'Street', 'Architecture', 'Portrait', 'Editorial', 'Still Life'];
const PAGE_SIZE = 18;

export function HomeFeedView({
  feedRefreshKey,
  onOpenProfile,
  onOpenExplore,
  onOpenDetail,
  onRequestReport,
  onNotify,
}: HomeFeedViewProps) {
  const { user } = useAuth();
  const [tab, setTab] = useState<'following' | 'all'>('following');
  const [category, setCategory] = useState('All');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [posts, setPosts] = useState<PostItem[]>([]);
  const [suggestions, setSuggestions] = useState<UserPublic[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadFeed = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [feedRes, sugRes] = await Promise.all([api.getFeed(tab, category), api.suggestions()]);
      setPosts(feedRes.posts);
      setVisibleCount(PAGE_SIZE);
      setSuggestions(sugRes.users);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load feed.');
    } finally {
      setLoading(false);
    }
  }, [tab, category]);

  useEffect(() => {
    void loadFeed();
  }, [loadFeed, feedRefreshKey]);

  async function handleFollowSuggested(target: UserPublic) {
    try {
      const res = await api.toggleFollow(target.username);
      setSuggestions((prev) => prev.map((u) => (u.id === target.id ? res.profile : u)));
      if (res.status === 'following' || res.status === 'unfollowed') {
        void loadFeed();
      }
      onNotify(
        res.status === 'requested'
          ? `Follow request sent to @${target.username}.`
          : res.status === 'following'
          ? `Following @${target.username}.`
          : `Unfollowed @${target.username}.`
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to follow user.', 'error');
    }
  }

  function handlePostUpdated(updated: PostItem) {
    setPosts((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
  }

  function handlePostDeleted(postId: string) {
    setPosts((prev) => prev.filter((p) => p.id !== postId));
  }

  function handleUserBlocked(targetUserId: string, username: string) {
    setPosts((prev) => prev.filter((p) => p.authorId !== targetUserId));
    setSuggestions((prev) => prev.filter((u) => u.id !== targetUserId));
    onNotify(`Blocked @${username}. You will no longer see their posts.`);
  }

  if (!user) return null;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 lg:py-8 grid grid-cols-1 xl:grid-cols-12 gap-10">
      {/* Main Feed Column */}
      <div className="xl:col-span-8 max-w-[580px] w-full mx-auto">
        {/* Feed Switcher + Category Strip */}
        <div className="space-y-3 mb-6 pb-4 border-b border-zinc-200 dark:border-zinc-800/80">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1 p-1 rounded-xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800">
              <button
                type="button"
                onClick={() => setTab('following')}
                className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                  tab === 'following'
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white'
                }`}
              >
                Following
              </button>
              <button
                type="button"
                onClick={() => setTab('all')}
                className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                  tab === 'all'
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white'
                }`}
              >
                All Stories
              </button>
            </div>

            <button
              type="button"
              onClick={() => void loadFeed()}
              aria-label="Refresh feed"
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-900"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {FEED_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                  category === cat
                    ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950'
                    : 'bg-zinc-100 dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {/* Feed States */}
        {loading && posts.length === 0 ? (
          <div className="space-y-8">
            {[1, 2].map((i) => (
              <div key={i} className="space-y-3 animate-pulse">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-full bg-zinc-200 dark:bg-zinc-800" />
                  <div className="space-y-1.5">
                    <div className="w-28 h-3 rounded bg-zinc-200 dark:bg-zinc-800" />
                    <div className="w-20 h-2.5 rounded bg-zinc-200 dark:bg-zinc-800" />
                  </div>
                </div>
                <div className="aspect-[4/3] w-full rounded-2xl bg-zinc-200 dark:bg-zinc-800" />
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="p-8 rounded-2xl border border-zinc-200 dark:border-zinc-800 text-center space-y-3">
            <p className="text-sm text-rose-600 dark:text-rose-400">{error}</p>
            <button
              type="button"
              onClick={() => void loadFeed()}
              className="px-4 py-2 rounded-xl bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 text-xs font-semibold"
            >
              Try again
            </button>
          </div>
        ) : posts.length === 0 ? (
          <div className="p-10 rounded-2xl border border-zinc-200 dark:border-zinc-800 text-center space-y-4">
            <Compass className="w-8 h-8 mx-auto text-zinc-400" />
            <div className="space-y-1">
              <h3 className="font-display text-lg font-semibold">Your following feed is quiet</h3>
              <p className="text-sm text-zinc-500 dark:text-zinc-400 max-w-sm mx-auto">
                Follow photographers from Explore or switch to All Stories to view recent posts across BLOOP.
              </p>
            </div>
            <div className="flex items-center justify-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => setTab('all')}
                className="px-4 py-2.5 rounded-xl bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 text-xs font-semibold"
              >
                View All Stories
              </button>
              <button
                type="button"
                onClick={onOpenExplore}
                className="px-4 py-2.5 rounded-xl border border-zinc-300 dark:border-zinc-700 text-xs font-semibold"
              >
                Open Explore
              </button>
            </div>
          </div>
        ) : (
          <div>
            {posts.slice(0, visibleCount).map((post) => (
              <PostCard
                key={post.id}
                post={post}
                currentUserId={user.id}
                onOpenProfile={onOpenProfile}
                onOpenDetail={onOpenDetail}
                onPostUpdated={handlePostUpdated}
                onPostDeleted={handlePostDeleted}
                onRequestReport={onRequestReport}
                onUserBlocked={handleUserBlocked}
                onNotify={onNotify}
              />
            ))}

            {posts.length > visibleCount && (
              <div className="pt-4 text-center">
                <button
                  type="button"
                  onClick={() => setVisibleCount((n) => n + PAGE_SIZE)}
                  className="px-5 py-2.5 rounded-xl border border-zinc-300 dark:border-zinc-700 hover:border-indigo-500 text-xs font-semibold transition-colors"
                >
                  Show more stories ({posts.length - visibleCount} remaining)
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Right Desktop Contextual Rail */}
      <aside className="hidden xl:block xl:col-span-4">
        <div className="sticky top-8 space-y-6">
          <button
            type="button"
            onClick={() => onOpenProfile(user.username)}
            className="w-full p-4 rounded-2xl border border-zinc-200 dark:border-zinc-800/80 flex items-center gap-3 text-left hover:bg-zinc-50 dark:hover:bg-zinc-900/50 transition-colors"
          >
            <Avatar src={user.avatarUrl} name={user.displayName} size="md" />
            <div className="min-w-0">
              <div className="text-sm font-semibold truncate">{user.displayName}</div>
              <div className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                @{user.username}
              </div>
            </div>
          </button>

          {suggestions.length > 0 && (
            <div className="p-5 rounded-2xl border border-zinc-200 dark:border-zinc-800/80 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">
                  Suggested Creators
                </h2>
                <button
                  type="button"
                  onClick={onOpenExplore}
                  className="text-xs font-semibold hover:underline"
                >
                  See all
                </button>
              </div>

              <div className="space-y-3.5">
                {suggestions.map((creator) => (
                  <div key={creator.id} className="flex items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => onOpenProfile(creator.username)}
                      className="flex items-center gap-2.5 text-left min-w-0 group"
                    >
                      <Avatar src={creator.avatarUrl} name={creator.displayName} size="sm" />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1 text-sm font-semibold truncate group-hover:underline">
                          <span className="truncate">@{creator.username}</span>
                          <VerifiedBadge verified={creator.isVerified} className="w-3.5 h-3.5" />
                        </div>
                        <div className="text-xs text-zinc-500 dark:text-zinc-400 truncate font-mono tabular-nums">
                          {creator.followersCount.toLocaleString()} followers
                        </div>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => void handleFollowSuggested(creator)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold shrink-0 transition-colors ${
                        creator.isFollowing || creator.hasRequestedFollow
                          ? 'border border-zinc-300 dark:border-zinc-700 text-zinc-600 dark:text-zinc-300'
                          : 'bg-indigo-600 dark:bg-indigo-500 text-white hover:bg-indigo-700'
                      }`}
                    >
                      {creator.isFollowing
                        ? 'Following'
                        : creator.hasRequestedFollow
                        ? 'Requested'
                        : 'Follow'}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          <p className="text-xs text-zinc-400 dark:text-zinc-500 px-1">
            BLOOP · Visual Photography, Reels & Memes · Respectful Community Standards
          </p>
        </div>
      </aside>
    </div>
  );
}
