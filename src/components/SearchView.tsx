import { useEffect, useState } from 'react';
import { Lock, Search as SearchIcon, X } from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import type { PostItem, UserPublic } from '../types/bloop';
import { Avatar } from './Avatar';
import { VerifiedBadge } from './VerifiedBadge';

interface SearchViewProps {
  onOpenProfile: (username: string) => void;
  onOpenDetail: (post: PostItem) => void;
  onNotify: (text: string, tone?: 'neutral' | 'error') => void;
}

export function SearchView({ onOpenProfile, onOpenDetail, onNotify }: SearchViewProps) {
  const { user: currentUser } = useAuth();
  const [query, setQuery] = useState('');
  const [users, setUsers] = useState<UserPublic[]>([]);
  const [posts, setPosts] = useState<PostItem[]>([]);
  const [showAllUsers, setShowAllUsers] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      setLoading(true);
      setError('');
      api
        .search(query)
        .then((res) => {
          if (!active) return;
          setUsers(res.users);
          setPosts(res.posts);
        })
        .catch((err) => {
          if (!active) return;
          setError(err instanceof Error ? err.message : 'Search failed.');
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }, 180);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query]);

  async function handleFollowToggle(target: UserPublic) {
    try {
      const res = await api.toggleFollow(target.username);
      setUsers((prev) => prev.map((u) => (u.id === target.id ? res.profile : u)));
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to update follow.', 'error');
    }
  }

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-6 lg:py-8 space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight">Search</h1>
        <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
          Find creators by username, display name, city, or caption keywords
        </p>
      </div>

      {/* Search Input */}
      <div className="relative">
        <SearchIcon className="w-4 h-4 text-zinc-400 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search people or photography..."
          className="w-full h-12 pl-11 pr-10 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900/60 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-950 dark:focus:ring-white"
        />
        {query && (
          <button
            type="button"
            onClick={() => setQuery('')}
            aria-label="Clear search"
            className="absolute right-2 top-1/2 -translate-y-1/2 min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-zinc-400 hover:text-zinc-900 dark:hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {error && (
        <div className="p-4 rounded-xl border border-rose-200 dark:border-rose-900/60 text-sm text-rose-600 dark:text-rose-400">
          {error}
        </div>
      )}

      {/* Users Results */}
      <section className="space-y-3">
        <h2 className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">
          {query.trim() ? 'Matching Creators' : 'Creators Directory'}
        </h2>

        {loading && users.length === 0 ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-16 rounded-2xl bg-zinc-100 dark:bg-zinc-900 animate-pulse"
              />
            ))}
          </div>
        ) : users.length === 0 ? (
          <div className="p-8 rounded-2xl border border-zinc-200 dark:border-zinc-800 text-center text-sm text-zinc-500 dark:text-zinc-400">
            No matching accounts found.
          </div>
        ) : (
          <div className="space-y-3">
            <div className="divide-y divide-zinc-200 dark:divide-zinc-800/80 border border-zinc-200 dark:border-zinc-800/80 rounded-2xl overflow-hidden">
              {(query.trim() || showAllUsers ? users : users.slice(0, 24)).map((u) => (
                <div
                  key={u.id}
                  className="p-4 flex items-center justify-between gap-4 bg-white dark:bg-[#08080A] hover:bg-zinc-50 dark:hover:bg-zinc-900/50 transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => onOpenProfile(u.username)}
                    className="flex items-center gap-3.5 text-left min-w-0 flex-1"
                  >
                    <Avatar src={u.avatarUrl} name={u.displayName} size="md" />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 text-sm font-semibold truncate">
                        <span>{u.displayName}</span>
                        <VerifiedBadge verified={u.isVerified} />
                        {u.isPrivate && <Lock className="w-3.5 h-3.5 text-zinc-400 shrink-0" />}
                      </div>
                      <div className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                        @{u.username}
                        {u.location ? ` · ${u.location}` : ''}
                        {' · '}
                        <span className="font-mono tabular-nums">{u.followersCount.toLocaleString()}</span> followers
                      </div>
                    </div>
                  </button>

                  {currentUser && u.id !== currentUser.id && (
                    <button
                      type="button"
                      onClick={() => void handleFollowToggle(u)}
                      className={`px-4 py-2 rounded-xl text-xs font-semibold shrink-0 transition-colors ${
                        u.isFollowing || u.hasRequestedFollow
                          ? 'border border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200'
                          : 'bg-indigo-600 dark:bg-indigo-500 text-white hover:bg-indigo-700'
                      }`}
                    >
                      {u.isFollowing ? 'Following' : u.hasRequestedFollow ? 'Requested' : 'Follow'}
                    </button>
                  )}
                </div>
              ))}
            </div>

            {!query.trim() && !showAllUsers && users.length > 24 && (
              <div className="text-center">
                <button
                  type="button"
                  onClick={() => setShowAllUsers(true)}
                  className="px-4 py-2 rounded-xl border border-zinc-300 dark:border-zinc-700 hover:border-indigo-500 text-xs font-semibold transition-colors"
                >
                  Show all {users.length} creators
                </button>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Matching Posts */}
      {query.trim() && posts.length > 0 && (
        <section className="space-y-3 pt-2">
          <h2 className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">
            Matching Posts
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {posts.map((post) => {
              const filterClass =
                post.filter === 'vivid'
                  ? 'filter-vivid'
                  : post.filter === 'warm'
                  ? 'filter-warm'
                  : post.filter === 'noir'
                  ? 'filter-noir'
                  : post.filter === 'silver'
                  ? 'filter-silver'
                  : '';
              return (
                <button
                  key={post.id}
                  type="button"
                  onClick={() => onOpenDetail(post)}
                  className="group relative aspect-square rounded-xl overflow-hidden border border-zinc-200 dark:border-zinc-800 bg-zinc-100 dark:bg-zinc-900"
                >
                  <img
                    src={post.imageUrl}
                    alt={post.caption || post.category}
                    referrerPolicy="no-referrer"
                    className={`w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-200 ${filterClass}`}
                  />
                </button>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
