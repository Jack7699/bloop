import React, { useEffect, useState } from 'react';
import {
  Bookmark,
  Eye,
  Flag,
  Heart,
  ImageOff,
  Loader2,
  ShieldBan,
  Trash2,
  X,
} from 'lucide-react';
import { motion } from 'motion/react';
import { api, timeAgo } from '../lib/api';
import type { CommentItem, PostItem } from '../types/bloop';
import { Avatar } from './Avatar';
import { VerifiedBadge } from './VerifiedBadge';

interface PostDetailModalProps {
  postId: string;
  initialPost?: PostItem;
  currentUserId: string;
  onClose: () => void;
  onOpenProfile: (username: string) => void;
  onPostUpdated: (updated: PostItem) => void;
  onPostDeleted: (postId: string) => void;
  onRequestReport: (post: PostItem) => void;
  onUserBlocked: (targetUserId: string, username: string) => void;
  onNotify: (text: string, tone?: 'neutral' | 'error') => void;
}

export function PostDetailModal({
  postId,
  initialPost,
  currentUserId,
  onClose,
  onOpenProfile,
  onPostUpdated,
  onPostDeleted,
  onRequestReport,
  onUserBlocked,
  onNotify,
}: PostDetailModalProps) {
  const [post, setPost] = useState<PostItem | null>(initialPost ?? null);
  const [comments, setComments] = useState<CommentItem[]>(initialPost?.previewComments ?? []);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [commentText, setCommentText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    api
      .getPost(postId)
      .then((res) => {
        if (!active) return;
        setPost(res.post);
        setComments(res.comments);
        api
          .recordPostView(postId)
          .then((vRes) => {
            if (!active) return;
            setPost((curr) => (curr ? { ...curr, viewsCount: vRes.viewsCount } : curr));
          })
          .catch(() => {});
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Unable to load post.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [postId]);

  async function handleFollowToggle() {
    if (!post) return;
    try {
      const res = await api.toggleFollow(post.author.username);
      const updated = { ...post, author: res.profile };
      setPost(updated);
      onPostUpdated(updated);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to update follow.', 'error');
    }
  }

  async function handleToggleLike() {
    if (!post) return;
    try {
      const res = await api.toggleLike(post.id);
      const updated = { ...post, isLiked: res.isLiked, likesCount: res.likesCount };
      setPost(updated);
      onPostUpdated(updated);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to like post.', 'error');
    }
  }

  async function handleToggleSave() {
    if (!post) return;
    try {
      const res = await api.toggleSave(post.id);
      const updated = { ...post, isSaved: res.isSaved };
      setPost(updated);
      onPostUpdated(updated);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to save post.', 'error');
    }
  }

  async function handleAddComment(e: React.FormEvent) {
    e.preventDefault();
    if (!post || !commentText.trim() || submitting) return;
    setSubmitting(true);
    try {
      const res = await api.addComment(post.id, commentText.trim());
      const nextComments = [...comments, res.comment];
      setComments(nextComments);
      setCommentText('');
      const updated = {
        ...post,
        commentsCount: nextComments.length,
        previewComments: nextComments.slice(-2),
      };
      setPost(updated);
      onPostUpdated(updated);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not add comment.', 'error');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDeleteComment(commentId: string) {
    if (!post) return;
    try {
      await api.deleteComment(commentId);
      const nextComments = comments.filter((c) => c.id !== commentId);
      setComments(nextComments);
      const updated = {
        ...post,
        commentsCount: nextComments.length,
        previewComments: nextComments.slice(-2),
      };
      setPost(updated);
      onPostUpdated(updated);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not delete comment.', 'error');
    }
  }

  async function handleDeletePost() {
    if (!post) return;
    try {
      await api.deletePost(post.id);
      onPostDeleted(post.id);
      onNotify('Post deleted.');
      onClose();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not delete post.', 'error');
    }
  }

  async function handleBlockUser() {
    if (!post) return;
    try {
      await api.toggleBlock(post.author.id);
      onUserBlocked(post.author.id, post.author.username);
      onClose();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not block user.', 'error');
    }
  }

  const filterClass =
    post?.filter === 'vivid'
      ? 'filter-vivid'
      : post?.filter === 'warm'
      ? 'filter-warm'
      : post?.filter === 'noir'
      ? 'filter-noir'
      : post?.filter === 'silver'
      ? 'filter-silver'
      : '';

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-2 sm:p-6"
      onClick={onClose}
    >
      <button
        type="button"
        onClick={onClose}
        aria-label="Close post detail"
        className="fixed top-4 right-4 z-50 min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full bg-zinc-900/90 text-white hover:bg-zinc-800 transition-colors"
      >
        <X className="w-5 h-5" />
      </button>

      <motion.div
        initial={{ opacity: 0, scale: 0.98 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.98 }}
        transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-5xl max-h-[92vh] bg-white dark:bg-[#0B0B0D] border border-zinc-200 dark:border-zinc-800 rounded-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 shadow-2xl"
      >
        {error && !post ? (
          <div className="col-span-12 p-12 text-center space-y-3">
            <p className="text-sm text-rose-600 dark:text-rose-400">{error}</p>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 text-sm font-medium"
            >
              Close
            </button>
          </div>
        ) : post ? (
          <>
            {/* Media Pane */}
            <div className="lg:col-span-7 bg-zinc-950 flex items-center justify-center min-h-[280px] max-h-[55vh] lg:max-h-[92vh] overflow-hidden">
              {imgFailed ? (
                <div className="flex flex-col items-center justify-center p-8 text-zinc-400">
                  <ImageOff className="w-10 h-10 mb-2 opacity-60" />
                  <span className="text-xs">Image unavailable</span>
                </div>
              ) : (
                <img
                  src={post.imageUrl}
                  alt={post.caption || `Post by @${post.author.username}`}
                  referrerPolicy="no-referrer"
                  onError={() => setImgFailed(true)}
                  className={`w-full h-full object-contain ${filterClass}`}
                />
              )}
            </div>

            {/* Right Discussion & Details Pane */}
            <div className="lg:col-span-5 flex flex-col max-h-[40vh] lg:max-h-[92vh] border-t lg:border-t-0 lg:border-l border-zinc-200 dark:border-zinc-800">
              {/* Author Bar */}
              <div className="p-4 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenProfile(post.author.username);
                  }}
                  className="flex items-center gap-3 text-left min-w-0"
                >
                  <Avatar src={post.author.avatarUrl} name={post.author.displayName} size="sm" />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1 text-sm font-semibold truncate hover:underline">
                      <span className="truncate">@{post.author.username}</span>
                      <VerifiedBadge verified={post.author.isVerified} />
                    </div>
                    <div className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                      {post.location || post.category}
                    </div>
                  </div>
                </button>

                <div className="flex items-center gap-1.5 shrink-0">
                  {post.authorId !== currentUserId && (
                    <button
                      type="button"
                      onClick={handleFollowToggle}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                        post.author.isFollowing
                          ? 'border border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200'
                          : post.author.hasRequestedFollow
                          ? 'border border-zinc-300 dark:border-zinc-700 text-zinc-500'
                          : 'bg-indigo-600 dark:bg-indigo-500 text-white hover:bg-indigo-700'
                      }`}
                    >
                      {post.author.isFollowing
                        ? 'Following'
                        : post.author.hasRequestedFollow
                        ? 'Requested'
                        : 'Follow'}
                    </button>
                  )}

                  {post.authorId !== currentUserId && (
                    <>
                      <button
                        type="button"
                        onClick={() => onRequestReport(post)}
                        aria-label="Report post"
                        title="Report post"
                        className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-900 text-zinc-500"
                      >
                        <Flag className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={handleBlockUser}
                        aria-label="Block user"
                        title="Block user"
                        className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-900 text-zinc-500"
                      >
                        <ShieldBan className="w-4 h-4" />
                      </button>
                    </>
                  )}

                  {post.canDelete && (
                    <button
                      type="button"
                      onClick={handleDeletePost}
                      aria-label="Delete post"
                      title="Delete post"
                      className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/30 text-rose-600 dark:text-rose-400"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>

              {/* Caption + Scrollable Comments */}
              <div className="flex-1 overflow-y-auto p-4 space-y-4">
                {post.caption && (
                  <div className="flex items-start gap-3 pb-4 border-b border-zinc-100 dark:border-zinc-800/70">
                    <Avatar src={post.author.avatarUrl} name={post.author.displayName} size="xs" />
                    <div className="text-sm leading-relaxed">
                      <span className="inline-flex items-center gap-1 font-semibold mr-2">
                        <span>@{post.author.username}</span>
                        <VerifiedBadge verified={post.author.isVerified} className="w-3.5 h-3.5" />
                      </span>
                      <span className="text-zinc-800 dark:text-zinc-200">{post.caption}</span>
                      <div className="text-xs text-zinc-400 mt-1 font-mono tabular-nums">
                        <span className="text-indigo-600 dark:text-indigo-400">{post.category}</span> · {timeAgo(post.createdAt)}
                      </div>
                    </div>
                  </div>
                )}

                {loading && comments.length === 0 ? (
                  <div className="flex items-center justify-center py-8 text-zinc-400">
                    <Loader2 className="w-5 h-5 animate-spin" />
                  </div>
                ) : comments.length === 0 ? (
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 text-center py-6">
                    No comments yet. Start the conversation below.
                  </p>
                ) : (
                  <div className="space-y-3.5">
                    {comments.map((c) => (
                      <div key={c.id} className="flex items-start justify-between gap-2 group">
                        <div className="flex items-start gap-2.5 min-w-0">
                          <Avatar src={c.author.avatarUrl} name={c.author.displayName} size="xs" />
                          <div className="text-sm min-w-0">
                            <button
                              type="button"
                              onClick={() => {
                                onClose();
                                onOpenProfile(c.author.username);
                              }}
                              className="font-semibold hover:underline mr-2 inline-flex items-center gap-1"
                            >
                              <span>@{c.author.username}</span>
                              <VerifiedBadge verified={c.author.isVerified} className="w-3 h-3" />
                            </button>
                            <span className="text-zinc-800 dark:text-zinc-200 break-words">
                              {c.text}
                            </span>
                            <div className="text-[11px] text-zinc-400 font-mono tabular-nums mt-0.5">
                              {timeAgo(c.createdAt)}
                            </div>
                          </div>
                        </div>
                        {c.canDelete && (
                          <button
                            type="button"
                            onClick={() => void handleDeleteComment(c.id)}
                            aria-label="Delete comment"
                            className="opacity-0 group-hover:opacity-100 p-1.5 text-zinc-400 hover:text-rose-500 transition-opacity"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Footer Actions + Comment Input */}
              <div className="p-4 border-t border-zinc-200 dark:border-zinc-800 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <button
                      type="button"
                      onClick={() => void handleToggleLike()}
                      className="flex items-center gap-1.5 text-sm font-semibold"
                    >
                      <Heart
                        className={`w-5 h-5 ${
                          post.isLiked ? 'fill-rose-600 text-rose-600' : ''
                        }`}
                      />
                      <span className="tabular-nums">
                        {post.hideLikes
                          ? post.isLiked
                            ? 'Liked'
                            : 'Like'
                          : post.likesCount.toLocaleString()}
                      </span>
                    </button>

                    <span className="flex items-center gap-1.5 text-xs font-mono tabular-nums text-zinc-500 dark:text-zinc-400">
                      <Eye className="w-4 h-4" />
                      <span>{post.viewsCount.toLocaleString()} views</span>
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleToggleSave()}
                    aria-label={post.isSaved ? 'Unsave post' : 'Save post'}
                  >
                    <Bookmark
                      className={`w-5 h-5 ${
                        post.isSaved ? 'fill-amber-500 text-amber-500' : ''
                      }`}
                    />
                  </button>
                </div>

                {post.canComment ? (
                  <form onSubmit={handleAddComment} className="flex items-center gap-2">
                    <input
                      type="text"
                      value={commentText}
                      onChange={(e) => setCommentText(e.target.value)}
                      maxLength={500}
                      placeholder="Write a comment..."
                      className="flex-1 h-10 px-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-transparent text-sm focus:outline-none focus:ring-2 focus:ring-indigo-600 dark:focus:ring-indigo-400"
                    />
                    <button
                      type="submit"
                      disabled={submitting || !commentText.trim()}
                      className="h-10 px-4 rounded-xl bg-indigo-600 dark:bg-indigo-500 text-white text-xs font-semibold disabled:opacity-40 hover:bg-indigo-700"
                    >
                      Post
                    </button>
                  </form>
                ) : (
                  <p className="text-xs text-zinc-400">
                    Comments are restricted on this post.
                  </p>
                )}
              </div>
            </div>
          </>
        ) : (
          <div className="col-span-12 p-16 flex items-center justify-center">
            <Loader2 className="w-6 h-6 animate-spin text-zinc-400" />
          </div>
        )}
      </motion.div>
    </div>
  );
}
