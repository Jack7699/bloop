import { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  Bookmark,
  ExternalLink,
  Flag,
  Grid,
  Heart,
  Lock,
  MessageCircle,
  MoreHorizontal,
  ShieldBan,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import type { PostItem, UserPublic } from '../types/bloop';
import { Avatar } from './Avatar';
import { VerifiedBadge } from './VerifiedBadge';

interface ProfileViewProps {
  username: string;
  refreshKey: number;
  showBackButton: boolean;
  onBack: () => void;
  onOpenSettings: () => void;
  onOpenDetail: (post: PostItem) => void;
  onOpenProfile: (username: string) => void;
  onRequestReportUser: (target: UserPublic) => void;
  onNotify: (text: string, tone?: 'neutral' | 'error') => void;
}

export function ProfileView({
  username,
  refreshKey,
  showBackButton,
  onBack,
  onOpenSettings,
  onOpenDetail,
  onOpenProfile,
  onRequestReportUser,
  onNotify,
}: ProfileViewProps) {
  const { user: currentUser } = useAuth();
  const [profile, setProfile] = useState<UserPublic | null>(null);
  const [canViewContent, setCanViewContent] = useState(true);
  const [posts, setPosts] = useState<PostItem[]>([]);
  const [savedPosts, setSavedPosts] = useState<PostItem[]>([]);
  const [followers, setFollowers] = useState<UserPublic[]>([]);
  const [following, setFollowing] = useState<UserPublic[]>([]);
  const [activeSubTab, setActiveSubTab] = useState<'posts' | 'saved'>('posts');
  const [followListModal, setFollowListModal] = useState<'followers' | 'following' | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadProfile = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.getProfile(username);
      setProfile(res.profile);
      setCanViewContent(res.canViewContent);
      setPosts(res.posts);
      setSavedPosts(res.savedPosts);
      setFollowers(res.followers);
      setFollowing(res.following);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load profile.');
    } finally {
      setLoading(false);
    }
  }, [username]);

  useEffect(() => {
    setActiveSubTab('posts');
    setFollowListModal(null);
    void loadProfile();
  }, [loadProfile, refreshKey]);

  async function handleFollowToggle() {
    if (!profile) return;
    try {
      const res = await api.toggleFollow(profile.username);
      setProfile(res.profile);
      void loadProfile();
      onNotify(
        res.status === 'requested'
          ? `Follow request sent to @${profile.username}.`
          : res.status === 'following'
          ? `Following @${profile.username}.`
          : res.status === 'request_cancelled'
          ? 'Follow request cancelled.'
          : `Unfollowed @${profile.username}.`
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not update follow.', 'error');
    }
  }

  async function handleBlockToggle() {
    if (!profile) return;
    setMenuOpen(false);
    try {
      const res = await api.toggleBlock(profile.id);
      onNotify(
        res.isBlocked
          ? `Blocked @${profile.username}.`
          : `Unblocked @${profile.username}.`
      );
      void loadProfile();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not update block.', 'error');
    }
  }

  if (loading && !profile) {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-8 animate-pulse">
        <div className="flex items-center gap-6">
          <div className="w-24 h-24 rounded-full bg-zinc-200 dark:bg-zinc-800" />
          <div className="space-y-3 flex-1">
            <div className="w-40 h-5 rounded bg-zinc-200 dark:bg-zinc-800" />
            <div className="w-64 h-4 rounded bg-zinc-200 dark:bg-zinc-800" />
          </div>
        </div>
        <div className="grid grid-cols-3 gap-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="aspect-square rounded-2xl bg-zinc-200 dark:bg-zinc-800" />
          ))}
        </div>
      </div>
    );
  }

  if (error || !profile) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-12 text-center space-y-4">
        <p className="text-sm text-rose-600 dark:text-rose-400">{error || 'Profile not found.'}</p>
        {showBackButton && (
          <button
            type="button"
            onClick={onBack}
            className="px-4 py-2 rounded-xl bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 text-xs font-semibold"
          >
            Go Back
          </button>
        )}
      </div>
    );
  }

  const isOwnProfile = currentUser?.id === profile.id;
  const displayedPosts = activeSubTab === 'saved' && isOwnProfile ? savedPosts : posts;

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-6 lg:py-8 space-y-8">
      {showBackButton && (
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-xs font-semibold text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back</span>
        </button>
      )}

      {/* Editorial Profile Header */}
      <header className="flex flex-col sm:flex-row sm:items-start gap-6 sm:gap-10 pb-8 border-b border-zinc-200 dark:border-zinc-800/80">
        <Avatar src={profile.avatarUrl} name={profile.displayName} size="xl" />

        <div className="flex-1 min-w-0 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 min-w-0">
              <h1 className="font-display text-2xl font-bold tracking-tight truncate">
                @{profile.username}
              </h1>
              <VerifiedBadge verified={profile.isVerified} className="w-5 h-5" />
              {profile.isPrivate && (
                <Lock className="w-4 h-4 text-zinc-500 shrink-0" aria-label="Private account" />
              )}
            </div>

            <div className="flex items-center gap-2">
              {isOwnProfile ? (
                <button
                  type="button"
                  onClick={onOpenSettings}
                  className="px-4 py-2 rounded-xl border border-zinc-300 dark:border-zinc-700 text-xs font-semibold hover:bg-zinc-100 dark:hover:bg-zinc-900 transition-colors whitespace-nowrap"
                >
                  Edit Profile & Privacy
                </button>
              ) : (
                <>
                  {!profile.isBlocked && (
                    <button
                      type="button"
                      onClick={() => void handleFollowToggle()}
                      className={`px-5 py-2 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap ${
                        profile.isFollowing || profile.hasRequestedFollow
                          ? 'border border-zinc-300 dark:border-zinc-700 text-zinc-800 dark:text-zinc-100'
                          : 'bg-indigo-600 dark:bg-indigo-500 text-white hover:bg-indigo-700'
                      }`}
                    >
                      {profile.isFollowing
                        ? 'Following'
                        : profile.hasRequestedFollow
                        ? 'Requested'
                        : 'Follow'}
                    </button>
                  )}

                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setMenuOpen((v) => !v)}
                      aria-label="Account options"
                      className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl border border-zinc-300 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-900"
                    >
                      <MoreHorizontal className="w-4 h-4" />
                    </button>
                    <AnimatePresence>
                      {menuOpen && (
                        <>
                          <div className="fixed inset-0 z-20" onClick={() => setMenuOpen(false)} />
                          <motion.div
                            initial={{ opacity: 0, scale: 0.96 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0, scale: 0.96 }}
                            className="absolute right-0 mt-1.5 w-48 z-30 rounded-xl bg-white dark:bg-[#0D0D10] border border-zinc-200 dark:border-zinc-800 shadow-xl py-1.5 text-sm"
                          >
                            <button
                              type="button"
                              onClick={() => {
                                setMenuOpen(false);
                                onRequestReportUser(profile);
                              }}
                              className="w-full px-4 py-2.5 text-left hover:bg-zinc-100 dark:hover:bg-zinc-900 flex items-center gap-2.5 text-rose-600 dark:text-rose-400"
                            >
                              <Flag className="w-4 h-4" />
                              <span>Report user</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleBlockToggle()}
                              className="w-full px-4 py-2.5 text-left hover:bg-zinc-100 dark:hover:bg-zinc-900 flex items-center gap-2.5 text-rose-600 dark:text-rose-400"
                            >
                              <ShieldBan className="w-4 h-4" />
                              <span>{profile.isBlocked ? 'Unblock user' : 'Block user'}</span>
                            </button>
                          </motion.div>
                        </>
                      )}
                    </AnimatePresence>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Metrics Strip */}
          <div className="flex items-center gap-6 text-sm">
            <div>
              <span className="font-mono font-semibold tabular-nums">{profile.postsCount}</span>{' '}
              <span className="text-zinc-500 dark:text-zinc-400">posts</span>
            </div>
            <button
              type="button"
              disabled={!canViewContent}
              onClick={() => setFollowListModal('followers')}
              className="hover:underline disabled:no-underline disabled:cursor-default"
            >
              <span className="font-mono font-semibold tabular-nums">{profile.followersCount}</span>{' '}
              <span className="text-zinc-500 dark:text-zinc-400">followers</span>
            </button>
            <button
              type="button"
              disabled={!canViewContent}
              onClick={() => setFollowListModal('following')}
              className="hover:underline disabled:no-underline disabled:cursor-default"
            >
              <span className="font-mono font-semibold tabular-nums">{profile.followingCount}</span>{' '}
              <span className="text-zinc-500 dark:text-zinc-400">following</span>
            </button>
          </div>

          {/* Bio & Metadata */}
          <div className="space-y-1 text-sm">
            <div className="font-semibold">{profile.displayName}</div>
            {profile.bio && (
              <p className="text-zinc-700 dark:text-zinc-300 leading-relaxed max-w-xl">
                {profile.bio}
              </p>
            )}
            <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400 pt-0.5">
              {profile.location && <span>{profile.location}</span>}
              {profile.location && profile.website && <span aria-hidden="true">·</span>}
              {profile.website && (
                <a
                  href={profile.website}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-zinc-900 dark:text-zinc-100 hover:underline"
                >
                  <span>{profile.website.replace(/^https?:\/\//, '')}</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Content Gate or Gallery */}
      {profile.isBlocked ? (
        <div className="p-12 rounded-2xl border border-zinc-200 dark:border-zinc-800 text-center space-y-3">
          <ShieldBan className="w-8 h-8 mx-auto text-zinc-400" />
          <h2 className="font-display text-lg font-semibold">You blocked @{profile.username}</h2>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Unblock this account to view their profile and posts.
          </p>
          <button
            type="button"
            onClick={() => void handleBlockToggle()}
            className="px-4 py-2 rounded-xl border border-zinc-300 dark:border-zinc-700 text-xs font-semibold"
          >
            Unblock @{profile.username}
          </button>
        </div>
      ) : !canViewContent ? (
        <div className="p-12 rounded-2xl border border-zinc-200 dark:border-zinc-800 text-center space-y-3">
          <Lock className="w-8 h-8 mx-auto text-zinc-400" />
          <h2 className="font-display text-lg font-semibold">This account is private</h2>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 max-w-sm mx-auto">
            Follow @{profile.username} to request access to their photography and follower list.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {isOwnProfile && (
            <div className="flex items-center gap-1 p-1 rounded-xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 w-fit">
              <button
                type="button"
                onClick={() => setActiveSubTab('posts')}
                className={`px-4 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors ${
                  activeSubTab === 'posts'
                    ? 'bg-white dark:bg-zinc-950 text-zinc-950 dark:text-white shadow-sm'
                    : 'text-zinc-600 dark:text-zinc-400'
                }`}
              >
                <Grid className="w-3.5 h-3.5" />
                <span>Posts</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveSubTab('saved')}
                className={`px-4 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors ${
                  activeSubTab === 'saved'
                    ? 'bg-white dark:bg-zinc-950 text-zinc-950 dark:text-white shadow-sm'
                    : 'text-zinc-600 dark:text-zinc-400'
                }`}
              >
                <Bookmark className="w-3.5 h-3.5" />
                <span>Saved</span>
              </button>
            </div>
          )}

          {displayedPosts.length === 0 ? (
            <div className="p-12 rounded-2xl border border-zinc-200 dark:border-zinc-800 text-center text-sm text-zinc-500 dark:text-zinc-400">
              {activeSubTab === 'saved' ? 'No saved posts yet.' : 'No posts shared yet.'}
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 sm:gap-4">
              {displayedPosts.map((post) => {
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
                    className="group relative aspect-square rounded-xl sm:rounded-2xl overflow-hidden border border-zinc-200 dark:border-zinc-800 bg-zinc-100 dark:bg-zinc-900"
                  >
                    <img
                      src={post.imageUrl}
                      alt={post.caption || post.category}
                      referrerPolicy="no-referrer"
                      className={`w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-200 ${filterClass}`}
                    />
                    <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-5 text-white text-xs font-mono tabular-nums">
                      <span className="flex items-center gap-1.5">
                        <Heart className="w-4 h-4 fill-white" />
                        {post.hideLikes ? '—' : post.likesCount}
                      </span>
                      <span className="flex items-center gap-1.5">
                        <MessageCircle className="w-4 h-4 fill-white" />
                        {post.commentsCount}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Followers / Following Modal */}
      {followListModal && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setFollowListModal(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl bg-white dark:bg-[#0B0B0D] border border-zinc-200 dark:border-zinc-800 overflow-hidden shadow-2xl"
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-200 dark:border-zinc-800">
              <h3 className="font-display text-base font-semibold capitalize">
                {followListModal}
              </h3>
              <button
                type="button"
                onClick={() => setFollowListModal(null)}
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-900"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="max-h-80 overflow-y-auto divide-y divide-zinc-200 dark:divide-zinc-800/80">
              {(followListModal === 'followers' ? followers : following).length === 0 ? (
                <p className="p-8 text-center text-sm text-zinc-500 dark:text-zinc-400">
                  No accounts to display.
                </p>
              ) : (
                (followListModal === 'followers' ? followers : following).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setFollowListModal(null);
                      onOpenProfile(item.username);
                    }}
                    className="w-full p-4 flex items-center gap-3 text-left hover:bg-zinc-50 dark:hover:bg-zinc-900/50"
                  >
                    <Avatar src={item.avatarUrl} name={item.displayName} size="sm" />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1 text-sm font-semibold truncate">
                        <span className="truncate">@{item.username}</span>
                        <VerifiedBadge verified={item.isVerified} className="w-3.5 h-3.5" />
                      </div>
                      <div className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                        {item.displayName}
                      </div>
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
