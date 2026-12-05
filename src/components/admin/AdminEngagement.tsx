import React, { useCallback, useEffect, useState } from 'react';
import { Bot, ChevronLeft, ChevronRight, History, Minus, Plus, RefreshCw, Shuffle, Sparkles } from 'lucide-react';
import { api, timeAgo } from '../../lib/api';
import type { AdminLogItem, AuthUser, PostItem } from '../../types/bloop';
import { Avatar } from '../Avatar';
import { VerifiedBadge } from '../VerifiedBadge';

export function AdminEngagement({
  onNotify,
}: {
  onNotify: (text: string, tone?: 'neutral' | 'error') => void;
}) {
  const [users, setUsers] = useState<AuthUser[]>([]);
  const [posts, setPosts] = useState<PostItem[]>([]);
  const [logs, setLogs] = useState<AdminLogItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Follower adjustment form
  const [selectedUserId, setSelectedUserId] = useState('');
  const [followMode, setFollowMode] = useState<'simulated' | 'genuine'>('simulated');
  const [followerSourceId, setFollowerSourceId] = useState('');
  const [followerDelta, setFollowerDelta] = useState('500');
  const [followerNote, setFollowerNote] = useState('');
  const [syncPostsToFollowers, setSyncPostsToFollowers] = useState(true);

  // NPC simulation state
  const [npcTier, setNpcTier] = useState<'random' | 'micro' | 'mid' | 'viral'>('random');

  // Post like adjustment form
  const [selectedPostId, setSelectedPostId] = useState('');
  const [likeDelta, setLikeDelta] = useState('10');
  const [likeNote, setLikeNote] = useState('');
  const [breakdownPage, setBreakdownPage] = useState(1);
  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [uRes, pRes, lRes] = await Promise.all([
        api.admin.getUsers('', 'all', 'followers'),
        api.admin.getPosts('', 'All', 'likes'),
        api.admin.getLogs(),
      ]);
      setUsers(uRes.users);
      setPosts(pRes.posts);
      setLogs(lRes.logs.filter((l) => l.targetType === 'engagement'));
      setSelectedUserId((prev) => prev || uRes.users[0]?.id || '');
      setFollowerSourceId((prev) => prev || uRes.users[1]?.id || '');
      setSelectedPostId((prev) => prev || pRes.posts[0]?.id || '');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load engagement data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  async function handleFollowerSubmit(deltaOverride?: number) {
    if (!selectedUserId) return;
    const delta = deltaOverride ?? Number(followerDelta);
    setSubmitting(true);
    try {
      const res = await api.admin.adjustFollowers({
        userId: selectedUserId,
        mode: followMode,
        delta,
        followerId: followMode === 'genuine' ? followerSourceId : undefined,
        note: followerNote,
        syncPosts: syncPostsToFollowers,
      });
      setFollowerNote('');
      onNotify(
        res.postsSynced
          ? `Follower count updated and synced ${res.postsSynced} post(s) for views, likes & comments.`
          : 'Follower engagement updated and logged.'
      );
      void loadData();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Follower adjustment failed.', 'error');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSpawnNpc() {
    setSubmitting(true);
    try {
      const res = await api.admin.spawnNpc(npcTier);
      onNotify(
        `Spawned NPC @${res.user.username} with ${res.user.followersCount.toLocaleString()} followers and ${res.postsCreated} meme post(s).`
      );
      void loadData();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to spawn NPC.', 'error');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleNpcWave() {
    setSubmitting(true);
    try {
      const res = await api.admin.triggerNpcWave(3);
      onNotify(
        `Published ${res.postsCreated} NPC meme posts and ${res.commentsAdded} follower-scaled comments.`
      );
      void loadData();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to publish NPC wave.', 'error');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRandomizeNpcFollowers() {
    setSubmitting(true);
    try {
      const res = await api.admin.randomizeNpcFollowers();
      onNotify(
        `Randomized followers for ${res.npcsUpdated} NPCs and recalculated ${res.postsSynced} posts.`
      );
      void loadData();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to rebalance NPCs.', 'error');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleLikeSubmit(deltaOverride?: number) {
    if (!selectedPostId) return;
    const delta = deltaOverride ?? Number(likeDelta);
    setSubmitting(true);
    try {
      await api.admin.adjustPostLikes({
        postId: selectedPostId,
        delta,
        note: likeNote,
      });
      setLikeNote('');
      onNotify('Post like count updated and logged.');
      void loadData();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Like adjustment failed.', 'error');
    } finally {
      setSubmitting(false);
    }
  }

  const selectedUser = users.find((u) => u.id === selectedUserId) ?? null;
  const selectedPost = posts.find((p) => p.id === selectedPostId) ?? null;
  const npcUsers = users.filter((u) => u.isNpc);

  const totalGenuineFollowers = users.reduce((s, u) => s + u.genuineFollowersCount, 0);
  const totalSimulatedFollowers = users.reduce((s, u) => s + u.simulatedFollowersCount, 0);
  const totalGenuineLikes = posts.reduce((s, p) => s + p.genuineLikesCount, 0);
  const totalSimulatedLikes = posts.reduce((s, p) => s + p.simulatedLikesCount, 0);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">Engagement Manager</h1>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
            Adjust follower counts and post likes for testing or corrections with transparent genuine vs simulated separation
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadData()}
          className="px-3.5 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 text-xs font-semibold flex items-center gap-2 hover:bg-zinc-100 dark:hover:bg-zinc-900"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {error ? (
        <div className="p-8 rounded-2xl border border-zinc-200 dark:border-zinc-800 text-center space-y-3">
          <p className="text-sm text-zinc-600 dark:text-zinc-400">{error}</p>
          <button
            type="button"
            onClick={() => void loadData()}
            className="px-4 py-2 rounded-xl bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 text-xs font-semibold"
          >
            Retry
          </button>
        </div>
      ) : (
        <>
          {/* Engagement Separation Summary */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-4 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#08080A]">
              <div className="text-xs font-medium text-emerald-600 dark:text-emerald-400">Genuine Followers</div>
              <div className="font-mono text-2xl font-bold tabular-nums mt-1">
                {totalGenuineFollowers.toLocaleString()}
              </div>
            </div>
            <div className="p-4 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#08080A]">
              <div className="text-xs font-medium text-indigo-600 dark:text-indigo-400">Simulated Followers</div>
              <div className="font-mono text-2xl font-bold tabular-nums mt-1">
                {totalSimulatedFollowers.toLocaleString()}
              </div>
            </div>
            <div className="p-4 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#08080A]">
              <div className="text-xs font-medium text-rose-600 dark:text-rose-400">Genuine Likes</div>
              <div className="font-mono text-2xl font-bold tabular-nums mt-1">
                {totalGenuineLikes.toLocaleString()}
              </div>
            </div>
            <div className="p-4 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#08080A]">
              <div className="text-xs font-medium text-amber-600 dark:text-amber-400">Simulated Likes</div>
              <div className="font-mono text-2xl font-bold tabular-nums mt-1">
                {totalSimulatedLikes.toLocaleString()}
              </div>
            </div>
          </div>

          {/* NPC Meme Simulation Controls */}
          <section className="p-6 rounded-2xl border border-indigo-200 dark:border-indigo-500/30 bg-indigo-50/40 dark:bg-indigo-950/20 space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <Bot className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                  <h2 className="font-display text-base font-bold">NPC Meme Ecosystem</h2>
                </div>
                <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-0.5">
                  {npcUsers.length} active NPC meme accounts · Follower count automatically scales each post&apos;s views, likes, saves, and cross-NPC comments
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={npcTier}
                  onChange={(e) => setNpcTier(e.target.value as 'random' | 'micro' | 'mid' | 'viral')}
                  aria-label="NPC follower tier"
                  className="h-9 px-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 text-xs font-medium"
                >
                  <option value="random">Random Tier</option>
                  <option value="micro">Micro (95–740)</option>
                  <option value="mid">Mid (2.2k–14.8k)</option>
                  <option value="viral">Viral (36k–148k)</option>
                </select>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleSpawnNpc()}
                  className="h-9 px-3.5 rounded-xl bg-indigo-600 dark:bg-indigo-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-indigo-700 disabled:opacity-50"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Spawn NPC</span>
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleNpcWave()}
                  className="h-9 px-3.5 rounded-xl bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-xs font-semibold inline-flex items-center gap-1.5 hover:border-indigo-500 disabled:opacity-50"
                >
                  <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                  <span>Post Meme Wave (3)</span>
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleRandomizeNpcFollowers()}
                  className="h-9 px-3.5 rounded-xl bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-xs font-semibold inline-flex items-center gap-1.5 hover:border-indigo-500 disabled:opacity-50"
                >
                  <Shuffle className="w-3.5 h-3.5 text-emerald-500" />
                  <span>Randomize Followers & Sync</span>
                </button>
              </div>
            </div>
          </section>

          {/* Two Control Panels */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Follower Controls */}
            <section className="p-6 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#08080A] space-y-5">
              <div>
                <h2 className="font-display text-base font-bold">Account Followers</h2>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                  Add or remove simulated offsets or administered follow links
                </p>
              </div>

              <div>
                <label className="block text-xs font-medium mb-1.5">Target Account</label>
                <select
                  value={selectedUserId}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    setSelectedUserId(nextId);
                    const nextUser = users.find((item) => item.id === nextId);
                    if (nextUser) {
                      setSyncPostsToFollowers(Boolean(nextUser.isNpc));
                    }
                  }}
                  className="w-full h-10 px-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 text-sm"
                >
                  {users.map((u) => (
                    <option key={u.id} value={u.id}>
                      @{u.username} — {u.displayName}
                      {u.isNpc ? ' [NPC]' : ''} ({u.followersCount.toLocaleString()} followers)
                    </option>
                  ))}
                </select>
              </div>

              {selectedUser && (
                <div className="grid grid-cols-3 gap-3 p-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-200 dark:border-zinc-800 text-xs">
                  <div>
                    <div className="text-zinc-500">Genuine</div>
                    <div className="font-mono font-bold text-sm tabular-nums mt-0.5">
                      {selectedUser.genuineFollowersCount}
                    </div>
                  </div>
                  <div>
                    <div className="text-zinc-500">Simulated</div>
                    <div className="font-mono font-bold text-sm tabular-nums mt-0.5">
                      {selectedUser.simulatedFollowersCount}
                    </div>
                  </div>
                  <div>
                    <div className="text-zinc-500">Displayed Total</div>
                    <div className="font-mono font-bold text-sm tabular-nums mt-0.5">
                      {selectedUser.followersCount}
                    </div>
                  </div>
                </div>
              )}

              <div className="flex items-center gap-1 p-1 rounded-xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800">
                <button
                  type="button"
                  onClick={() => setFollowMode('simulated')}
                  className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-semibold transition-colors ${
                    followMode === 'simulated'
                      ? 'bg-white dark:bg-zinc-950 text-zinc-950 dark:text-white shadow-sm'
                      : 'text-zinc-600 dark:text-zinc-400'
                  }`}
                >
                  Simulated Adjustment
                </button>
                <button
                  type="button"
                  onClick={() => setFollowMode('genuine')}
                  className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-semibold transition-colors ${
                    followMode === 'genuine'
                      ? 'bg-white dark:bg-zinc-950 text-zinc-950 dark:text-white shadow-sm'
                      : 'text-zinc-600 dark:text-zinc-400'
                  }`}
                >
                  Genuine Account Link
                </button>
              </div>

              {followMode === 'simulated' ? (
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-medium mb-1.5">
                      Simulated Delta (use negative to remove)
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        value={followerDelta}
                        onChange={(e) => setFollowerDelta(e.target.value)}
                        className="flex-1 h-10 px-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-transparent text-sm font-mono tabular-nums"
                      />
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => void handleFollowerSubmit(25)}
                        className="h-10 px-3 rounded-xl border border-zinc-200 dark:border-zinc-800 text-xs font-mono hover:bg-zinc-100 dark:hover:bg-zinc-900"
                      >
                        +25
                      </button>
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => void handleFollowerSubmit(-25)}
                        className="h-10 px-3 rounded-xl border border-zinc-200 dark:border-zinc-800 text-xs font-mono hover:bg-zinc-100 dark:hover:bg-zinc-900"
                      >
                        -25
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium mb-1.5">Audit Note</label>
                    <input
                      type="text"
                      value={followerNote}
                      onChange={(e) => setFollowerNote(e.target.value)}
                      placeholder="e.g. Testing profile growth threshold"
                      className="w-full h-10 px-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-transparent text-sm"
                    />
                  </div>

                  <label className="flex items-center gap-2.5 text-xs text-zinc-600 dark:text-zinc-300 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={syncPostsToFollowers}
                      onChange={(e) => setSyncPostsToFollowers(e.target.checked)}
                      className="w-4 h-4 accent-zinc-950 dark:accent-white rounded"
                    />
                    <span>Recalculate this account&apos;s post views, likes &amp; comments from new follower total</span>
                  </label>

                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => void handleFollowerSubmit()}
                    className="w-full h-10 rounded-xl bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 text-xs font-semibold hover:bg-zinc-800 dark:hover:bg-zinc-200 disabled:opacity-50"
                  >
                    Apply Simulated Follower Change
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-medium mb-1.5">
                      Account That Follows Target
                    </label>
                    <select
                      value={followerSourceId}
                      onChange={(e) => setFollowerSourceId(e.target.value)}
                      className="w-full h-10 px-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 text-sm"
                    >
                      {users
                        .filter((u) => u.id !== selectedUserId)
                        .map((u) => (
                          <option key={u.id} value={u.id}>
                            @{u.username} ({u.displayName})
                          </option>
                        ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium mb-1.5">Audit Note</label>
                    <input
                      type="text"
                      value={followerNote}
                      onChange={(e) => setFollowerNote(e.target.value)}
                      placeholder="Reason for connection change"
                      className="w-full h-10 px-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-transparent text-sm"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => void handleFollowerSubmit(1)}
                      className="h-10 rounded-xl bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 text-xs font-semibold flex items-center justify-center gap-1.5"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add Follower</span>
                    </button>
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => void handleFollowerSubmit(-1)}
                      className="h-10 rounded-xl border border-zinc-300 dark:border-zinc-700 text-xs font-semibold flex items-center justify-center gap-1.5"
                    >
                      <Minus className="w-3.5 h-3.5" />
                      <span>Remove Follower</span>
                    </button>
                  </div>
                </div>
              )}
            </section>

            {/* Post Like Controls */}
            <section className="p-6 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#08080A] space-y-5">
              <div>
                <h2 className="font-display text-base font-bold">Post Likes</h2>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                  Adjust simulated likes on posts for testing and corrections
                </p>
              </div>

              <div>
                <label className="block text-xs font-medium mb-1.5">Select Post</label>
                <select
                  value={selectedPostId}
                  onChange={(e) => setSelectedPostId(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 text-sm"
                >
                  {posts.map((p) => (
                    <option key={p.id} value={p.id}>
                      @{p.author.username} · {p.caption.slice(0, 42) || p.category} ({p.likesCount} likes)
                    </option>
                  ))}
                </select>
              </div>

              {selectedPost && (
                <div className="flex items-center gap-4 p-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-200 dark:border-zinc-800">
                  <img
                    src={selectedPost.imageUrl}
                    alt={selectedPost.category}
                    referrerPolicy="no-referrer"
                    className="w-12 h-12 rounded-lg object-cover border border-zinc-200 dark:border-zinc-800 shrink-0"
                  />
                  <div className="grid grid-cols-3 gap-3 flex-1 text-xs">
                    <div>
                      <div className="text-zinc-500">Genuine</div>
                      <div className="font-mono font-bold text-sm tabular-nums mt-0.5">
                        {selectedPost.genuineLikesCount}
                      </div>
                    </div>
                    <div>
                      <div className="text-zinc-500">Simulated</div>
                      <div className="font-mono font-bold text-sm tabular-nums mt-0.5">
                        {selectedPost.simulatedLikesCount}
                      </div>
                    </div>
                    <div>
                      <div className="text-zinc-500">Total</div>
                      <div className="font-mono font-bold text-sm tabular-nums mt-0.5">
                        {selectedPost.likesCount}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium mb-1.5">
                  Simulated Like Delta (negative to subtract)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    value={likeDelta}
                    onChange={(e) => setLikeDelta(e.target.value)}
                    className="flex-1 h-10 px-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-transparent text-sm font-mono tabular-nums"
                  />
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => void handleLikeSubmit(25)}
                    className="h-10 px-3 rounded-xl border border-zinc-200 dark:border-zinc-800 text-xs font-mono hover:bg-zinc-100 dark:hover:bg-zinc-900"
                  >
                    +25
                  </button>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => void handleLikeSubmit(-25)}
                    className="h-10 px-3 rounded-xl border border-zinc-200 dark:border-zinc-800 text-xs font-mono hover:bg-zinc-100 dark:hover:bg-zinc-900"
                  >
                    -25
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium mb-1.5">Audit Note</label>
                <input
                  type="text"
                  value={likeNote}
                  onChange={(e) => setLikeNote(e.target.value)}
                  placeholder="e.g. Post-migration like count correction"
                  className="w-full h-10 px-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-transparent text-sm"
                />
              </div>

              <button
                type="button"
                disabled={submitting || !selectedPostId}
                onClick={() => void handleLikeSubmit()}
                className="w-full h-10 rounded-xl bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 text-xs font-semibold hover:bg-zinc-800 dark:hover:bg-zinc-200 disabled:opacity-50"
              >
                Apply Simulated Like Change
              </button>
            </section>
          </div>

          {/* Genuine vs Simulated Account Breakdown Table */}
          <section className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#08080A] overflow-hidden">
            <div className="px-5 py-4 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
              <h2 className="font-display text-sm font-semibold">
                Account Engagement Breakdown
              </h2>
              <span className="text-xs font-mono text-zinc-500 tabular-nums">
                {users.length} accounts
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-zinc-200 dark:border-zinc-800 text-xs text-zinc-500">
                    <th className="text-left font-medium px-5 py-3">Account</th>
                    <th className="text-right font-medium px-4 py-3">Genuine Followers</th>
                    <th className="text-right font-medium px-4 py-3">Simulated Followers</th>
                    <th className="text-right font-medium px-5 py-3">Combined Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800/80">
                  {users
                    .slice((breakdownPage - 1) * 15, breakdownPage * 15)
                    .map((u) => (
                      <tr key={u.id}>
                        <td className="px-5 py-3">
                          <div className="flex items-center gap-2.5">
                            <Avatar src={u.avatarUrl} name={u.displayName} size="xs" />
                            <span className="font-medium">@{u.username}</span>
                            <VerifiedBadge verified={u.isVerified} className="w-3.5 h-3.5" />
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                          {u.genuineFollowersCount.toLocaleString()}
                        </td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums text-indigo-600 dark:text-indigo-400">
                          {u.simulatedFollowersCount.toLocaleString()}
                        </td>
                        <td className="px-5 py-3 text-right font-mono font-semibold tabular-nums">
                          {u.followersCount.toLocaleString()}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
            {users.length > 15 && (
              <div className="px-5 py-3 border-t border-zinc-200 dark:border-zinc-800 flex items-center justify-between text-xs text-zinc-500">
                <span className="font-mono tabular-nums">
                  Page {breakdownPage} of {Math.ceil(users.length / 15)}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={breakdownPage <= 1}
                    onClick={() => setBreakdownPage((p) => Math.max(1, p - 1))}
                    className="h-8 px-2.5 rounded-lg border border-zinc-200 dark:border-zinc-800 inline-flex items-center gap-1 disabled:opacity-40"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                    <span>Prev</span>
                  </button>
                  <button
                    type="button"
                    disabled={breakdownPage >= Math.ceil(users.length / 15)}
                    onClick={() => setBreakdownPage((p) => Math.min(Math.ceil(users.length / 15), p + 1))}
                    className="h-8 px-2.5 rounded-lg border border-zinc-200 dark:border-zinc-800 inline-flex items-center gap-1 disabled:opacity-40"
                  >
                    <span>Next</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}
          </section>

          {/* Engagement Audit Log */}
          <section className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#08080A] overflow-hidden">
            <div className="px-5 py-4 border-b border-zinc-200 dark:border-zinc-800 flex items-center gap-2">
              <History className="w-4 h-4 text-zinc-500" />
              <h2 className="font-display text-sm font-semibold">Engagement Change Log</h2>
            </div>
            {logs.length === 0 ? (
              <p className="p-8 text-center text-xs text-zinc-500">
                No administrative engagement changes recorded yet.
              </p>
            ) : (
              <div className="divide-y divide-zinc-200 dark:divide-zinc-800/80">
                {logs.map((log) => (
                  <div
                    key={log.id}
                    className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm"
                  >
                    <div>
                      <span className="font-semibold">@{log.adminUsername}</span>{' '}
                      <span className="text-zinc-600 dark:text-zinc-300">{log.action}</span>{' '}
                      <span className="font-mono text-xs text-zinc-500">· {log.targetSummary}</span>
                      {log.details && (
                        <div className="text-xs text-zinc-500 mt-0.5">{log.details}</div>
                      )}
                    </div>
                    <span className="text-xs font-mono tabular-nums text-zinc-400">
                      {timeAgo(log.createdAt)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
