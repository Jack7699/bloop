import React, { useState } from 'react';
import {
  Bookmark,
  Flag,
  Heart,
  ImageOff,
  MessageCircle,
  MoreHorizontal,
  Send,
  ShieldBan,
  Trash2,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { api, timeAgo } from '../lib/api';
import type { PostItem } from '../types/bloop';
import { Avatar } from './Avatar';
import { VerifiedBadge } from './VerifiedBadge';

interface PostCardProps {
  post: PostItem;
  currentUserId: string;
  onOpenProfile: (username: string) => void;
  onOpenDetail: (post: PostItem) => void;
  onPostUpdated: (updated: PostItem) => void;
  onPostDeleted: (postId: string) => void;
  onRequestReport: (post: PostItem) => void;
  onUserBlocked: (targetUserId: string, username: string) => void;
  onNotify: (text: string, tone?: 'neutral' | 'error') => void;
}

export function PostCard({
  post,
  currentUserId,
  onOpenProfile,
  onOpenDetail,
  onPostUpdated,
  onPostDeleted,
  onRequestReport,
  onUserBlocked,
  onNotify,
}: PostCardProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [postingComment, setPostingComment] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);
  const [heartBurst, setHeartBurst] = useState(false);

  const [followingBusy, setFollowingBusy] = useState(false);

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

  async function handleToggleLike(forceLikeOnly = false) {
    if (forceLikeOnly && post.isLiked) {
      setHeartBurst(true);
      setTimeout(() => setHeartBurst(false), 600);
      return;
    }
    const prevLiked = post.isLiked;
    const prevCount = post.likesCount;
    onPostUpdated({
      ...post,
      isLiked: !prevLiked,
      likesCount: prevLiked ? Math.max(0, prevCount - 1) : prevCount + 1,
    });
    if (!prevLiked) {
      setHeartBurst(true);
      setTimeout(() => setHeartBurst(false), 600);
    }

    try {
      const res = await api.toggleLike(post.id);
      onPostUpdated({
        ...post,
        isLiked: res.isLiked,
        likesCount: res.likesCount,
      });
    } catch (err) {
      onPostUpdated({ ...post, isLiked: prevLiked, likesCount: prevCount });
      onNotify(err instanceof Error ? err.message : 'Unable to update like.', 'error');
    }
  }

  async function handleToggleSave() {
    const prevSaved = post.isSaved;
    onPostUpdated({ ...post, isSaved: !prevSaved });
    try {
      const res = await api.toggleSave(post.id);
      onPostUpdated({ ...post, isSaved: res.isSaved });
      onNotify(res.isSaved ? 'Saved to your collection.' : 'Removed from saved.');
    } catch (err) {
      onPostUpdated({ ...post, isSaved: prevSaved });
      onNotify(err instanceof Error ? err.message : 'Unable to save post.', 'error');
    }
  }

  async function handleAddComment(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = commentText.trim();
    if (!trimmed || postingComment) return;
    setPostingComment(true);
    try {
      const res = await api.addComment(post.id, trimmed);
      setCommentText('');
      onPostUpdated({
        ...post,
        commentsCount: post.commentsCount + 1,
        previewComments: [...post.previewComments, res.comment].slice(-2),
      });
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not post comment.', 'error');
    } finally {
      setPostingComment(false);
    }
  }

  async function handleDeletePost() {
    setMenuOpen(false);
    try {
      await api.deletePost(post.id);
      onPostDeleted(post.id);
      onNotify('Post deleted.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to delete post.', 'error');
    }
  }

  async function handleBlockUser() {
    setMenuOpen(false);
    try {
      await api.toggleBlock(post.author.id);
      onUserBlocked(post.author.id, post.author.username);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not block user.', 'error');
    }
  }

  async function handleFollowAuthor() {
    if (followingBusy) return;
    setFollowingBusy(true);
    try {
      const res = await api.toggleFollow(post.author.username);
      onPostUpdated({ ...post, author: res.profile });
      onNotify(
        res.status === 'requested'
          ? `Follow request sent to @${post.author.username}.`
          : res.status === 'following'
          ? `Following @${post.author.username}.`
          : `Unfollowed @${post.author.username}.`
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to update follow.', 'error');
    } finally {
      setFollowingBusy(false);
    }
  }

  const isOwnPost = post.authorId === currentUserId;

  return (
    <article className="border-b border-zinc-200 dark:border-zinc-800/80 pb-8 mb-8 last:border-b-0 last:mb-0">
      {/* Header */}
      <div className="flex items-center justify-between gap-3 mb-3">
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <button
            type="button"
            onClick={() => onOpenProfile(post.author.username)}
            className="flex items-center gap-3 text-left group min-w-0"
          >
            <Avatar src={post.author.avatarUrl} name={post.author.displayName} size="sm" />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-sm font-semibold text-zinc-950 dark:text-zinc-50 group-hover:underline truncate">
                <span>@{post.author.username}</span>
                <VerifiedBadge verified={post.author.isVerified} />
              </div>
              <div className="flex items-center gap-1.5 text-xs text-zinc-500 dark:text-zinc-400 truncate">
                {post.location && (
                  <>
                    <span className="truncate">{post.location}</span>
                    <span aria-hidden="true">·</span>
                  </>
                )}
                <span className="font-medium text-indigo-600 dark:text-indigo-400">{post.category}</span>
                {post.isFeatured && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-medium text-amber-600 dark:text-amber-400">Featured</span>
                  </>
                )}
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">{timeAgo(post.createdAt)}</span>
              </div>
            </div>
          </button>

          {!isOwnPost && !post.author.isFollowing && !post.author.hasRequestedFollow && (
            <button
              type="button"
              disabled={followingBusy}
              onClick={() => void handleFollowAuthor()}
              className="px-2.5 py-1 rounded-lg text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 transition-colors shrink-0 disabled:opacity-50"
            >
              Follow
            </button>
          )}
        </div>

        {/* More Menu */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            aria-label="Post options"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-900 transition-colors"
          >
            <MoreHorizontal className="w-5 h-5" />
          </button>

          <AnimatePresence>
            {menuOpen && (
              <>
                <div className="fixed inset-0 z-20" onClick={() => setMenuOpen(false)} />
                <motion.div
                  initial={{ opacity: 0, scale: 0.96, y: -4 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.96, y: -4 }}
                  transition={{ duration: 0.14 }}
                  className="absolute right-0 mt-1 w-48 z-30 rounded-xl bg-white dark:bg-[#0D0D10] border border-zinc-200 dark:border-zinc-800 shadow-xl py-1.5 text-sm"
                >
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onOpenDetail(post);
                    }}
                    className="w-full px-4 py-2.5 text-left hover:bg-zinc-100 dark:hover:bg-zinc-900 flex items-center gap-2.5"
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span>Open details</span>
                  </button>
                  {!isOwnPost && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setMenuOpen(false);
                          onRequestReport(post);
                        }}
                        className="w-full px-4 py-2.5 text-left hover:bg-zinc-100 dark:hover:bg-zinc-900 flex items-center gap-2.5 text-rose-600 dark:text-rose-400"
                      >
                        <Flag className="w-4 h-4" />
                        <span>Report post</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleBlockUser}
                        className="w-full px-4 py-2.5 text-left hover:bg-zinc-100 dark:hover:bg-zinc-900 flex items-center gap-2.5 text-rose-600 dark:text-rose-400"
                      >
                        <ShieldBan className="w-4 h-4" />
                        <span>Block @{post.author.username}</span>
                      </button>
                    </>
                  )}
                  {post.canDelete && (
                    <button
                      type="button"
                      onClick={handleDeletePost}
                      className="w-full px-4 py-2.5 text-left hover:bg-zinc-100 dark:hover:bg-zinc-900 flex items-center gap-2.5 text-rose-600 dark:text-rose-400"
                    >
                      <Trash2 className="w-4 h-4" />
                      <span>Delete post</span>
                    </button>
                  )}
                </motion.div>
              </>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Photography Frame */}
      <div
        onDoubleClick={() => void handleToggleLike(true)}
        className="relative rounded-2xl overflow-hidden border border-zinc-200 dark:border-zinc-800 bg-zinc-100 dark:bg-zinc-900 select-none cursor-pointer"
      >
        {imgFailed ? (
          <div className="aspect-[4/3] w-full flex flex-col items-center justify-center p-8 text-center bg-zinc-100 dark:bg-zinc-900 text-zinc-500 dark:text-zinc-400">
            <ImageOff className="w-8 h-8 mb-3 opacity-60" />
            <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">{post.category}</p>
            {post.caption && (
              <p className="text-xs mt-1 max-w-xs line-clamp-2">{post.caption}</p>
            )}
          </div>
        ) : (
          <img
            src={post.imageUrl}
            alt={post.caption || `Photograph by @${post.author.username}`}
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className={`w-full max-h-[620px] object-cover ${filterClass}`}
          />
        )}

        <AnimatePresence>
          {heartBurst && (
            <motion.div
              initial={{ opacity: 0, scale: 0.5 }}
              animate={{ opacity: 1, scale: 1.15 }}
              exit={{ opacity: 0, scale: 0.9 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              className="absolute inset-0 flex items-center justify-center pointer-events-none"
            >
              <Heart className="w-20 h-20 text-rose-500 fill-rose-500 drop-shadow-2xl" />
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Action Bar */}
      <div className="flex items-center justify-between mt-3 -mx-2">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => void handleToggleLike(false)}
            aria-label={post.isLiked ? 'Unlike post' : 'Like post'}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl hover:bg-zinc-100 dark:hover:bg-zinc-900 transition-colors active:scale-95"
          >
            <Heart
              className={`w-5 h-5 transition-colors ${
                post.isLiked
                  ? 'fill-rose-600 text-rose-600'
                  : 'text-zinc-900 dark:text-zinc-100'
              }`}
            />
          </button>
          <button
            type="button"
            onClick={() => onOpenDetail(post)}
            aria-label="View comments"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl hover:bg-zinc-100 dark:hover:bg-zinc-900 transition-colors"
          >
            <MessageCircle className="w-5 h-5 text-zinc-900 dark:text-zinc-100" />
          </button>
          <button
            type="button"
            onClick={() => {
              void navigator.clipboard?.writeText(`${window.location.origin}/?post=${post.id}`).catch(() => {});
              onNotify('Post link copied to clipboard.');
            }}
            aria-label="Share post link"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl hover:bg-zinc-100 dark:hover:bg-zinc-900 transition-colors"
          >
            <Send className="w-5 h-5 text-zinc-900 dark:text-zinc-100" />
          </button>
        </div>

        <button
          type="button"
          onClick={() => void handleToggleSave()}
          aria-label={post.isSaved ? 'Remove saved post' : 'Save post'}
          className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl hover:bg-zinc-100 dark:hover:bg-zinc-900 transition-colors"
        >
          <Bookmark
            className={`w-5 h-5 transition-colors ${
              post.isSaved
                ? 'fill-amber-500 text-amber-500'
                : 'text-zinc-900 dark:text-zinc-100'
            }`}
          />
        </button>
      </div>

      {/* Metrics & Caption */}
      <div className="space-y-1.5 mt-1">
        <div className="flex flex-wrap items-center gap-2 text-sm font-semibold tabular-nums">
          <span>
            {post.viewsCount.toLocaleString()} {post.viewsCount === 1 ? 'view' : 'views'}
          </span>
          <span aria-hidden="true" className="text-zinc-400 dark:text-zinc-500">
            ·
          </span>
          <span>
            {post.hideLikes
              ? post.isLiked
                ? 'Liked by you and others'
                : 'Likes hidden'
              : `${post.likesCount.toLocaleString()} ${post.likesCount === 1 ? 'like' : 'likes'}`}
          </span>
          <span aria-hidden="true" className="text-zinc-400 dark:text-zinc-500">
            ·
          </span>
          <button
            type="button"
            onClick={() => onOpenDetail(post)}
            className="text-zinc-600 dark:text-zinc-400 font-medium hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors"
          >
            {post.commentsCount.toLocaleString()} {post.commentsCount === 1 ? 'comment' : 'comments'}
          </button>
        </div>

        {post.caption && (
          <p className="text-sm leading-relaxed text-zinc-800 dark:text-zinc-200">
            <button
              type="button"
              onClick={() => onOpenProfile(post.author.username)}
              className="font-semibold text-zinc-950 dark:text-white hover:underline mr-2"
            >
              @{post.author.username}
            </button>
            <span>{post.caption}</span>
          </p>
        )}

        {post.commentsCount > 2 && (
          <button
            type="button"
            onClick={() => onOpenDetail(post)}
            className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
          >
            View all {post.commentsCount.toLocaleString()} comments
          </button>
        )}

        {post.previewComments.length > 0 && (
          <div className="space-y-1 pt-0.5">
            {post.previewComments.map((c) => (
              <div key={c.id} className="text-sm flex items-baseline gap-1.5">
                <button
                  type="button"
                  onClick={() => onOpenProfile(c.author.username)}
                  className="font-semibold text-zinc-950 dark:text-white hover:underline shrink-0 inline-flex items-center gap-1"
                >
                  <span>@{c.author.username}</span>
                  <VerifiedBadge verified={c.author.isVerified} className="w-3 h-3" />
                </button>
                <span className="text-zinc-700 dark:text-zinc-300 break-words">{c.text}</span>
              </div>
            ))}
          </div>
        )}

        {/* Inline Comment Composer */}
        {post.canComment ? (
          <form onSubmit={handleAddComment} className="flex items-center gap-2 pt-2">
            <input
              type="text"
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              maxLength={500}
              placeholder="Add a comment..."
              className="flex-1 h-10 bg-transparent border-b border-zinc-200 dark:border-zinc-800 text-sm focus:outline-none focus:border-indigo-600 dark:focus:border-indigo-400 placeholder:text-zinc-400"
            />
            {commentText.trim().length > 0 && (
              <button
                type="submit"
                disabled={postingComment}
                className="px-3 py-1.5 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:opacity-75 disabled:opacity-40"
              >
                {postingComment ? 'Posting...' : 'Post'}
              </button>
            )}
          </form>
        ) : (
          <p className="text-xs text-zinc-400 dark:text-zinc-500 pt-1">
            {post.commentPolicy === 'off'
              ? 'Comments are turned off for this post.'
              : 'Only followers can comment on this post.'}
          </p>
        )}
      </div>
    </article>
  );
}
