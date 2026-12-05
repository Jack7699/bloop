import { useCallback, useEffect, useState } from 'react';
import { Eye, Film, Heart, ImageOff, MessageCircle, Play, X } from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import type { PostItem, VideoItem } from '../types/bloop';
import { VerifiedBadge } from './VerifiedBadge';

const PHOTO_CATEGORIES = ['All', 'Memes', 'Architecture', 'Street', 'Portrait', 'Still Life', 'Editorial'];
const VIDEO_CATEGORIES = [
  'All',
  'Cinematography',
  'Documentary',
  'Architecture',
  'Experimental',
  'Editorial',
];

interface ExploreViewProps {
  refreshKey: number;
  onOpenDetail: (post: PostItem) => void;
}

const PHOTO_SORTS: { id: 'featured' | 'trending' | 'latest'; label: string }[] = [
  { id: 'featured', label: 'Featured' },
  { id: 'trending', label: 'Trending' },
  { id: 'latest', label: 'Latest' },
];

export function ExploreView({ refreshKey, onOpenDetail }: ExploreViewProps) {
  const { platform } = useAuth();
  const [mediaTab, setMediaTab] = useState<'photos' | 'videos'>('photos');
  const [category, setCategory] = useState('All');
  const [sort, setSort] = useState<'featured' | 'trending' | 'latest'>('featured');
  const [visibleCount, setVisibleCount] = useState(24);
  const [posts, setPosts] = useState<PostItem[]>([]);
  const [videos, setVideos] = useState<VideoItem[]>([]);
  const [activeVideo, setActiveVideo] = useState<VideoItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const loadExplore = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      if (mediaTab === 'photos') {
        const res = await api.getExplore(category, sort);
        setPosts(res.posts);
        setVisibleCount(24);
      } else {
        const res = await api.getVideos(category);
        setVideos(res.videos);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load explore.');
    } finally {
      setLoading(false);
    }
  }, [mediaTab, category, sort]);

  useEffect(() => {
    void loadExplore();
  }, [loadExplore, refreshKey]);

  async function handleOpenVideo(v: VideoItem) {
    setActiveVideo(v);
    try {
      const res = await api.recordVideoView(v.id);
      setVideos((prev) =>
        prev.map((item) => (item.id === v.id ? { ...item, viewsCount: res.viewsCount } : item))
      );
      setActiveVideo((curr) => (curr?.id === v.id ? { ...curr, viewsCount: res.viewsCount } : curr));
    } catch {
      // Ignore view counter error
    }
  }

  const categories = mediaTab === 'photos' ? PHOTO_CATEGORIES : VIDEO_CATEGORIES;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 lg:py-8 space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-zinc-200 dark:border-zinc-800/80 pb-4">
        <div className="flex items-center gap-4">
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight">Explore</h1>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
              Curated photography, colorful reels, and trending memes
            </p>
          </div>

          {platform.videoDiscoveryEnabled && (
            <div className="flex items-center gap-1 p-1 rounded-xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800">
              <button
                type="button"
                onClick={() => {
                  setMediaTab('photos');
                  setCategory('All');
                }}
                className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors ${
                  mediaTab === 'photos'
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-zinc-600 dark:text-zinc-400'
                }`}
              >
                Photos
              </button>
              <button
                type="button"
                onClick={() => {
                  setMediaTab('videos');
                  setCategory('All');
                }}
                className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 ${
                  mediaTab === 'videos'
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-zinc-600 dark:text-zinc-400'
                }`}
              >
                <Film className="w-3.5 h-3.5" />
                <span>Videos</span>
              </button>
            </div>
          )}
        </div>

        {/* Category & Sort Controls */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 rounded-xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 overflow-x-auto">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  category === cat
                    ? 'bg-white dark:bg-zinc-950 text-zinc-950 dark:text-white shadow-sm'
                    : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {mediaTab === 'photos' && (
            <div className="flex items-center gap-1 p-1 rounded-xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800">
              {PHOTO_SORTS.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setSort(s.id)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                    sort === s.id
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {loading && (mediaTab === 'photos' ? posts.length === 0 : videos.length === 0) ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 sm:gap-4">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div
              key={i}
              className="aspect-square rounded-2xl bg-zinc-200 dark:bg-zinc-800 animate-pulse"
            />
          ))}
        </div>
      ) : error ? (
        <div className="p-10 rounded-2xl border border-zinc-200 dark:border-zinc-800 text-center space-y-3">
          <p className="text-sm text-zinc-600 dark:text-zinc-400">{error}</p>
          <button
            type="button"
            onClick={() => void loadExplore()}
            className="px-4 py-2 rounded-xl bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 text-xs font-semibold"
          >
            Retry
          </button>
        </div>
      ) : mediaTab === 'photos' ? (
        posts.length === 0 ? (
          <div className="p-12 rounded-2xl border border-zinc-200 dark:border-zinc-800 text-center">
            <p className="text-sm text-zinc-500 dark:text-zinc-400">
              No public posts found in {category} yet.
            </p>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 sm:gap-4">
              {posts.slice(0, visibleCount).map((post) => {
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
                    className="group relative aspect-square rounded-xl sm:rounded-2xl overflow-hidden border border-zinc-200 dark:border-zinc-800 bg-zinc-100 dark:bg-zinc-900 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600"
                  >
                    {failedImages[post.id] ? (
                      <div className="w-full h-full flex flex-col items-center justify-center p-4 text-zinc-400">
                        <ImageOff className="w-6 h-6 mb-1.5" />
                        <span className="text-xs">{post.category}</span>
                      </div>
                    ) : (
                      <img
                        src={post.imageUrl}
                        alt={post.caption || `Photograph by @${post.author.username}`}
                        referrerPolicy="no-referrer"
                        onError={() => setFailedImages((prev) => ({ ...prev, [post.id]: true }))}
                        className={`w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03] ${filterClass}`}
                      />
                    )}

                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-150 flex flex-col justify-between p-3 sm:p-4 text-white">
                      <div className="flex items-center justify-between gap-2 text-xs font-medium">
                        <span className="inline-flex items-center gap-1 truncate">
                          <span>@{post.author.username}</span>
                          <VerifiedBadge verified={post.author.isVerified} className="w-3.5 h-3.5" />
                        </span>
                        {post.isFeatured && (
                          <span className="text-[11px] text-amber-300 font-semibold">Featured</span>
                        )}
                      </div>
                      <div className="flex items-center gap-3.5 text-xs font-mono tabular-nums">
                        <span className="flex items-center gap-1">
                          <Eye className="w-4 h-4 text-sky-300" />
                          {post.viewsCount.toLocaleString()}
                        </span>
                        <span className="flex items-center gap-1">
                          <Heart className="w-4 h-4 fill-rose-400 text-rose-400" />
                          {post.hideLikes ? '—' : post.likesCount.toLocaleString()}
                        </span>
                        <span className="flex items-center gap-1">
                          <MessageCircle className="w-4 h-4 fill-white" />
                          {post.commentsCount}
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {posts.length > visibleCount && (
              <div className="text-center">
                <button
                  type="button"
                  onClick={() => setVisibleCount((n) => n + 24)}
                  className="px-5 py-2.5 rounded-xl border border-zinc-300 dark:border-zinc-700 hover:border-indigo-500 text-xs font-semibold transition-colors"
                >
                  Load more ({posts.length - visibleCount} more)
                </button>
              </div>
            )}
          </div>
        )
      ) : videos.length === 0 ? (
        <div className="p-12 rounded-2xl border border-zinc-200 dark:border-zinc-800 text-center space-y-2">
          <Film className="w-7 h-7 mx-auto text-zinc-400" />
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            No approved videos in {category} yet.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {videos.map((video) => (
            <button
              key={video.id}
              type="button"
              onClick={() => void handleOpenVideo(video)}
              className="group text-left rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#08080A] overflow-hidden hover:border-zinc-400 dark:hover:border-zinc-600 transition-colors"
            >
              <div className="relative aspect-video bg-zinc-900 overflow-hidden">
                {video.thumbnailUrl && (
                  <img
                    src={video.thumbnailUrl}
                    alt={video.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                  />
                )}
                <div className="absolute inset-0 bg-black/35 flex items-center justify-center">
                  <div className="w-11 h-11 rounded-full bg-indigo-600 text-white flex items-center justify-center shadow-lg group-hover:scale-105 transition-transform">
                    <Play className="w-4 h-4 fill-white ml-0.5" />
                  </div>
                </div>
              </div>
              <div className="p-4 space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-xs text-zinc-500">
                  <span>
                    <span className="text-indigo-600 dark:text-indigo-400 font-medium">{video.category}</span>
                    {video.isFeatured && <span className="text-amber-600 dark:text-amber-400"> · Featured</span>}
                  </span>
                  <span className="font-mono tabular-nums inline-flex items-center gap-1">
                    <Eye className="w-3.5 h-3.5" />
                    {video.viewsCount.toLocaleString()}
                  </span>
                </div>
                <h3 className="font-display text-sm font-semibold line-clamp-1">
                  {video.title}
                </h3>
                <div className="flex items-center gap-1 text-xs text-zinc-500">
                  <span>@{video.author.username}</span>
                  <VerifiedBadge verified={video.author.isVerified} className="w-3 h-3" />
                </div>
              </div>
            </button>
          ))}
        </div>
      )}

      {/* Video Discovery Player Modal */}
      {activeVideo && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setActiveVideo(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-3xl rounded-2xl bg-white dark:bg-[#0B0B0D] border border-zinc-200 dark:border-zinc-800 overflow-hidden shadow-2xl"
          >
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-zinc-200 dark:border-zinc-800">
              <div>
                <h3 className="font-display text-base font-bold">{activeVideo.title}</h3>
                <div className="flex items-center gap-1.5 text-xs text-zinc-500">
                  <span>@{activeVideo.author.username}</span>
                  <VerifiedBadge verified={activeVideo.author.isVerified} className="w-3 h-3" />
                  <span>· {activeVideo.category}</span>
                  <span>·</span>
                  <span className="font-mono tabular-nums">{activeVideo.viewsCount.toLocaleString()} views</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveVideo(null)}
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-900"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="bg-black aspect-video">
              <video
                src={activeVideo.videoUrl}
                poster={activeVideo.thumbnailUrl ?? undefined}
                controls
                autoPlay
                className="w-full h-full"
              />
            </div>
            {activeVideo.description && (
              <p className="p-4 text-sm text-zinc-600 dark:text-zinc-300">
                {activeVideo.description}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
