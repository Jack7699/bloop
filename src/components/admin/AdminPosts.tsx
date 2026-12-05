import React, { useCallback, useEffect, useState } from 'react';
import {
  Bookmark,
  ChevronLeft,
  ChevronRight,
  Eye,
  Heart,
  MessageCircle,
  Pencil,
  Search,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { api, timeAgo } from '../../lib/api';
import type { CommentItem, PostCategory, PostItem } from '../../types/bloop';
import { ConfirmDialog } from '../ConfirmDialog';
import { VerifiedBadge } from '../VerifiedBadge';

const CATEGORIES = ['All', 'Featured', 'Memes', 'Architecture', 'Street', 'Portrait', 'Still Life', 'Editorial'];
const POST_CATEGORIES: PostCategory[] = ['Memes', 'Architecture', 'Street', 'Portrait', 'Still Life', 'Editorial'];

const PAGE_SIZE = 20;

export function AdminPosts({
  onNotify,
}: {
  onNotify: (text: string, tone?: 'neutral' | 'error') => void;
}) {
  const [posts, setPosts] = useState<PostItem[]>([]);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All');
  const [sortBy, setSortBy] = useState<'newest' | 'views' | 'likes' | 'comments'>('newest');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [editingPost, setEditingPost] = useState<PostItem | null>(null);
  const [editCaption, setEditCaption] = useState('');
  const [editLocation, setEditLocation] = useState('');
  const [editCategory, setEditCategory] = useState<PostCategory>('Editorial');

  const [commentsPost, setCommentsPost] = useState<PostItem | null>(null);
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [loadingComments, setLoadingComments] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<PostItem | null>(null);
  const [busy, setBusy] = useState(false);

  const loadPosts = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.admin.getPosts(query, category, sortBy);
      setPosts(res.posts);
      setPage(1);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load posts.');
    } finally {
      setLoading(false);
    }
  }, [query, category, sortBy]);

  useEffect(() => {
    const t = setTimeout(() => void loadPosts(), 160);
    return () => clearTimeout(t);
  }, [loadPosts]);

  function openEdit(p: PostItem) {
    setEditingPost(p);
    setEditCaption(p.caption);
    setEditLocation(p.location);
    setEditCategory(p.category);
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingPost) return;
    setBusy(true);
    try {
      const res = await api.admin.updatePost(editingPost.id, {
        caption: editCaption,
        location: editLocation,
        category: editCategory,
      });
      setPosts((prev) => prev.map((p) => (p.id === editingPost.id ? res.post : p)));
      setEditingPost(null);
      onNotify('Post caption and metadata updated.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to update post.', 'error');
    } finally {
      setBusy(false);
    }
  }

  async function handleToggleFeature(p: PostItem) {
    try {
      const res = await api.admin.updatePost(p.id, { isFeatured: !p.isFeatured });
      setPosts((prev) => prev.map((item) => (item.id === p.id ? res.post : item)));
      onNotify(res.post.isFeatured ? 'Post featured in Explore.' : 'Post unfeatured.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to toggle feature.', 'error');
    }
  }

  async function openComments(p: PostItem) {
    setCommentsPost(p);
    setLoadingComments(true);
    try {
      const res = await api.getPost(p.id);
      setComments(res.comments);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not load comments.', 'error');
    } finally {
      setLoadingComments(false);
    }
  }

  async function handleDeleteComment(commentId: string) {
    try {
      await api.deleteComment(commentId);
      setComments((prev) => prev.filter((c) => c.id !== commentId));
      if (commentsPost) {
        setPosts((prev) =>
          prev.map((p) =>
            p.id === commentsPost.id
              ? { ...p, commentsCount: Math.max(0, p.commentsCount - 1) }
              : p
          )
        );
      }
      onNotify('Comment removed.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not delete comment.', 'error');
    }
  }

  async function handleDeletePost() {
    if (!deleteTarget) return;
    setBusy(true);
    try {
      await api.deletePost(deleteTarget.id);
      setPosts((prev) => prev.filter((p) => p.id !== deleteTarget.id));
      setDeleteTarget(null);
      onNotify('Post deleted.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not delete post.', 'error');
    } finally {
      setBusy(false);
    }
  }

  const totalPages = Math.max(1, Math.ceil(posts.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedPosts = posts.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight">Posts & Media</h1>
        <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
          {posts.length} posts matched · Edit captions, feature content, moderate comments, and sort by reach
        </p>
      </div>

      <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
        <div className="flex flex-1 items-center gap-2.5 max-w-xl">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by author, caption, or location..."
              className="w-full h-10 pl-10 pr-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#08080A] text-sm"
            />
          </div>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'newest' | 'views' | 'likes' | 'comments')}
            aria-label="Sort posts"
            className="h-10 px-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#08080A] text-xs font-medium shrink-0"
          >
            <option value="newest">Newest First</option>
            <option value="views">Most Viewed</option>
            <option value="likes">Most Liked</option>
            <option value="comments">Most Commented</option>
          </select>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 overflow-x-auto">
          {CATEGORIES.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCategory(c)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                category === c
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-zinc-600 dark:text-zinc-400'
              }`}
            >
              {c}
            </button>
          ))}
        </div>
      </div>

      <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#08080A] overflow-hidden">
        {loading && posts.length === 0 ? (
          <div className="p-6 space-y-3 animate-pulse">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-16 rounded-xl bg-zinc-100 dark:bg-zinc-900" />
            ))}
          </div>
        ) : error ? (
          <div className="p-8 text-center text-sm text-zinc-500">{error}</div>
        ) : posts.length === 0 ? (
          <div className="p-10 text-center text-sm text-zinc-500">
            No posts match this filter.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-zinc-200 dark:border-zinc-800 text-xs text-zinc-500">
                  <th className="text-left font-medium px-5 py-3.5">Media & Caption</th>
                  <th className="text-left font-medium px-4 py-3.5">Author</th>
                  <th className="text-right font-medium px-4 py-3.5">Statistics</th>
                  <th className="text-right font-medium px-5 py-3.5">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800/80">
                {paginatedPosts.map((p) => (
                  <tr key={p.id} className="hover:bg-zinc-50 dark:hover:bg-zinc-900/40">
                    <td className="px-5 py-3.5">
                      <div className="flex items-start gap-3 min-w-0">
                        <img
                          src={p.imageUrl}
                          alt={p.category}
                          referrerPolicy="no-referrer"
                          className="w-12 h-12 rounded-lg object-cover border border-zinc-200 dark:border-zinc-800 shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="text-xs text-zinc-500 dark:text-zinc-400">
                            <span className="font-medium text-indigo-600 dark:text-indigo-400">
                              {p.category}
                            </span>
                            {p.isFeatured && (
                              <span className="font-medium text-amber-600 dark:text-amber-400">
                                {' '}· Featured
                              </span>
                            )}
                            {' · '}
                            <span className="font-mono tabular-nums">{timeAgo(p.createdAt)}</span>
                          </div>
                          <p className="text-sm line-clamp-2 max-w-md mt-0.5">
                            {p.caption || 'No caption'}
                          </p>
                        </div>
                      </div>
                    </td>

                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <div className="inline-flex items-center gap-1 font-medium">
                        <span>@{p.author.username}</span>
                        <VerifiedBadge verified={p.author.isVerified} />
                      </div>
                      {p.author.isPrivate && (
                        <div className="text-[11px] text-zinc-500">Private account</div>
                      )}
                    </td>

                    <td className="px-4 py-3.5 text-right whitespace-nowrap font-mono text-xs tabular-nums text-zinc-600 dark:text-zinc-300">
                      <div className="inline-flex items-center gap-3">
                        <span className="inline-flex items-center gap-1" title="Post views">
                          <Eye className="w-3.5 h-3.5 text-sky-500" />
                          {p.viewsCount.toLocaleString()}
                        </span>
                        <span className="inline-flex items-center gap-1" title="Total likes (genuine + simulated)">
                          <Heart className="w-3.5 h-3.5 text-rose-500" />
                          {p.likesCount.toLocaleString()}
                          {p.simulatedLikesCount > 0 && (
                            <span className="text-zinc-400">({p.simulatedLikesCount.toLocaleString()} sim)</span>
                          )}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <MessageCircle className="w-3.5 h-3.5 text-indigo-500" />
                          {p.commentsCount}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Bookmark className="w-3.5 h-3.5 text-amber-500" />
                          {p.savesCount.toLocaleString()}
                        </span>
                      </div>
                    </td>

                    <td className="px-5 py-3.5">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => void handleToggleFeature(p)}
                          title={p.isFeatured ? 'Unfeature post' : 'Feature post'}
                          className={`min-h-[34px] px-2.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1 ${
                            p.isFeatured
                              ? 'bg-amber-500 text-white border-transparent'
                              : 'border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-900'
                          }`}
                        >
                          <Star className={`w-3.5 h-3.5 ${p.isFeatured ? 'fill-current' : ''}`} />
                          <span>{p.isFeatured ? 'Featured' : 'Feature'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => openEdit(p)}
                          title="Edit caption"
                          className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-900"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void openComments(p)}
                          title="Manage comments"
                          className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-900"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(p)}
                          title="Delete post"
                          className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg border border-zinc-200 dark:border-zinc-800 hover:bg-rose-50 dark:hover:bg-rose-950/30 text-rose-600 dark:text-rose-400"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {totalPages > 1 && (
              <div className="px-5 py-3.5 border-t border-zinc-200 dark:border-zinc-800 flex items-center justify-between text-xs text-zinc-500">
                <span className="font-mono tabular-nums">
                  Showing {(safePage - 1) * PAGE_SIZE + 1}–{Math.min(safePage * PAGE_SIZE, posts.length)} of {posts.length}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={safePage <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="h-8 px-2.5 rounded-lg border border-zinc-200 dark:border-zinc-800 inline-flex items-center gap-1 disabled:opacity-40 hover:bg-zinc-100 dark:hover:bg-zinc-900"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                    <span>Prev</span>
                  </button>
                  <span className="font-mono tabular-nums px-2">
                    {safePage} / {totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={safePage >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    className="h-8 px-2.5 rounded-lg border border-zinc-200 dark:border-zinc-800 inline-flex items-center gap-1 disabled:opacity-40 hover:bg-zinc-100 dark:hover:bg-zinc-900"
                  >
                    <span>Next</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Edit Caption Modal */}
      {editingPost && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setEditingPost(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-2xl bg-white dark:bg-[#0B0B0D] border border-zinc-200 dark:border-zinc-800 p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between pb-3 border-b border-zinc-200 dark:border-zinc-800">
              <h2 className="font-display text-base font-bold">
                Edit Post · @{editingPost.author.username}
              </h2>
              <button
                type="button"
                onClick={() => setEditingPost(null)}
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-900"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium mb-1">Category</label>
                  <select
                    value={editCategory}
                    onChange={(e) => setEditCategory(e.target.value as PostCategory)}
                    className="w-full h-10 px-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 text-sm"
                  >
                    {POST_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Location</label>
                  <input
                    type="text"
                    value={editLocation}
                    onChange={(e) => setEditLocation(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-transparent text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium mb-1">Caption</label>
                <textarea
                  rows={4}
                  maxLength={1000}
                  value={editCaption}
                  onChange={(e) => setEditCaption(e.target.value)}
                  className="w-full p-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-transparent text-sm resize-none"
                />
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingPost(null)}
                  className="px-4 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="px-5 py-2 rounded-xl bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 text-xs font-semibold"
                >
                  {busy ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Manage Comments Modal */}
      {commentsPost && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setCommentsPost(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-2xl bg-white dark:bg-[#0B0B0D] border border-zinc-200 dark:border-zinc-800 p-6 shadow-2xl space-y-4 max-h-[85vh] flex flex-col"
          >
            <div className="flex items-center justify-between pb-3 border-b border-zinc-200 dark:border-zinc-800">
              <h2 className="font-display text-base font-bold">
                Comments · @{commentsPost.author.username}
              </h2>
              <button
                type="button"
                onClick={() => setCommentsPost(null)}
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-900"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-zinc-200 dark:divide-zinc-800/80">
              {loadingComments ? (
                <p className="py-8 text-center text-xs text-zinc-500">Loading comments...</p>
              ) : comments.length === 0 ? (
                <p className="py-8 text-center text-xs text-zinc-500">No comments on this post.</p>
              ) : (
                comments.map((c) => (
                  <div key={c.id} className="py-3 flex items-start justify-between gap-3">
                    <div className="text-sm">
                      <span className="font-semibold mr-2">@{c.author.username}</span>
                      <span className="text-zinc-700 dark:text-zinc-300">{c.text}</span>
                      <div className="text-[11px] font-mono text-zinc-400 mt-0.5">
                        {timeAgo(c.createdAt)}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleDeleteComment(c.id)}
                      aria-label="Delete comment"
                      className="p-2 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-900 text-zinc-500"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {deleteTarget && (
        <ConfirmDialog
          title="Delete this post?"
          description={`Permanently delete this post by @${deleteTarget.author.username} along with all likes and comments.`}
          confirmLabel="Delete Post"
          busy={busy}
          onConfirm={() => void handleDeletePost()}
          onCancel={() => setDeleteTarget(null)}
        />
      )}
    </div>
  );
}
