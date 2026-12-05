import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Check,
  Eye,
  Film,
  Link2,
  Play,
  Plus,
  Star,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { api, readImageFileAsDataUrl, readVideoFileAsDataUrl, timeAgo } from '../../lib/api';
import type { VideoCategory, VideoItem, VideoStatus } from '../../types/bloop';
import { ConfirmDialog } from '../ConfirmDialog';

const VIDEO_CATEGORIES: VideoCategory[] = [
  'Cinematography',
  'Documentary',
  'Architecture',
  'Experimental',
  'Editorial',
];

export function AdminVideos({
  onNotify,
}: {
  onNotify: (text: string, tone?: 'neutral' | 'error') => void;
}) {
  const [videos, setVideos] = useState<VideoItem[]>([]);
  const [statusFilter, setStatusFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [addOpen, setAddOpen] = useState(false);
  const [sourceMode, setSourceMode] = useState<'link' | 'upload'>('link');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<VideoCategory>('Cinematography');
  const [videoUrl, setVideoUrl] = useState('');
  const [thumbnailUrl, setThumbnailUrl] = useState<string | null>(null);
  const [autoApprove, setAutoApprove] = useState(true);
  const [featuredOnCreate, setFeaturedOnCreate] = useState(false);
  const [uploadingFile, setUploadingFile] = useState(false);

  const [previewVideo, setPreviewVideo] = useState<VideoItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<VideoItem | null>(null);
  const [busy, setBusy] = useState(false);

  const videoFileRef = useRef<HTMLInputElement | null>(null);
  const thumbFileRef = useRef<HTMLInputElement | null>(null);

  const loadVideos = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.admin.getVideos(statusFilter, categoryFilter);
      setVideos(res.videos);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load videos.');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, categoryFilter]);

  useEffect(() => {
    void loadVideos();
  }, [loadVideos]);

  async function handleVideoFile(file: File | undefined) {
    if (!file) return;
    setUploadingFile(true);
    try {
      const dataUrl = await readVideoFileAsDataUrl(file);
      const uploaded = await api.admin.uploadVideoFile(dataUrl);
      setVideoUrl(uploaded.url);
      if (!title.trim()) {
        setTitle(file.name.replace(/\.(mp4|webm)$/i, ''));
      }
      onNotify('Video file uploaded and ready.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Video upload failed.', 'error');
    } finally {
      setUploadingFile(false);
    }
  }

  async function handleThumbFile(file: File | undefined) {
    if (!file) return;
    try {
      const dataUrl = await readImageFileAsDataUrl(file);
      const uploaded = await api.uploadImage(dataUrl);
      setThumbnailUrl(uploaded.url);
      onNotify('Thumbnail uploaded.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Thumbnail upload failed.', 'error');
    }
  }

  async function handleCreateVideo(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await api.admin.createVideo({
        title,
        description,
        category,
        sourceType: sourceMode,
        videoUrl,
        thumbnailUrl,
        status: autoApprove ? 'approved' : 'pending',
        isFeatured: featuredOnCreate,
      });
      setAddOpen(false);
      setTitle('');
      setDescription('');
      setVideoUrl('');
      setThumbnailUrl(null);
      setFeaturedOnCreate(false);
      onNotify('Video added to Video Manager.');
      void loadVideos();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to save video.', 'error');
    } finally {
      setBusy(false);
    }
  }

  async function handleUpdateVideo(
    video: VideoItem,
    patch: { status?: VideoStatus; isFeatured?: boolean; category?: VideoCategory }
  ) {
    try {
      const res = await api.admin.updateVideo(video.id, patch);
      setVideos((prev) => prev.map((v) => (v.id === video.id ? res.video : v)));
      onNotify('Video updated.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Update failed.', 'error');
    }
  }

  async function handleDeleteVideo() {
    if (!deleteTarget) return;
    setBusy(true);
    try {
      await api.admin.deleteVideo(deleteTarget.id);
      setVideos((prev) => prev.filter((v) => v.id !== deleteTarget.id));
      setDeleteTarget(null);
      onNotify('Video removed.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Delete failed.', 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">Video Manager</h1>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
            Upload videos or import authorized HTTPS links, approve submissions, organize categories, and curate the Video Discovery feed
          </p>
        </div>

        <button
          type="button"
          onClick={() => setAddOpen(true)}
          className="px-4 py-2.5 rounded-xl bg-indigo-600 dark:bg-indigo-500 text-white text-xs font-semibold flex items-center gap-2 hover:bg-indigo-700 whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          <span>Add Video</span>
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 rounded-xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 overflow-x-auto">
          {(['all', 'approved', 'pending', 'rejected', 'featured'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium capitalize whitespace-nowrap transition-colors ${
                statusFilter === st
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-zinc-600 dark:text-zinc-400'
              }`}
            >
              {st}
            </button>
          ))}
        </div>

        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="h-10 px-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#08080A] text-xs font-medium"
        >
          <option value="All">All Categories</option>
          {VIDEO_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>

      {/* Video Table */}
      <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#08080A] overflow-hidden">
        {loading && videos.length === 0 ? (
          <div className="p-6 space-y-3 animate-pulse">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-16 rounded-xl bg-zinc-100 dark:bg-zinc-900" />
            ))}
          </div>
        ) : error ? (
          <div className="p-8 text-center text-sm text-zinc-500">{error}</div>
        ) : videos.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <Film className="w-7 h-7 mx-auto text-zinc-400" />
            <p className="text-sm text-zinc-500">No videos match the selected filter.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-zinc-200 dark:border-zinc-800 text-xs text-zinc-500">
                  <th className="text-left font-medium px-5 py-3.5">Video</th>
                  <th className="text-left font-medium px-4 py-3.5">Category</th>
                  <th className="text-left font-medium px-4 py-3.5">Status</th>
                  <th className="text-right font-medium px-4 py-3.5">Views</th>
                  <th className="text-right font-medium px-5 py-3.5">Controls</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800/80">
                {videos.map((v) => (
                  <tr key={v.id} className="hover:bg-zinc-50 dark:hover:bg-zinc-900/40">
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-3 min-w-0">
                        <button
                          type="button"
                          onClick={() => setPreviewVideo(v)}
                          className="relative w-16 h-11 rounded-lg overflow-hidden border border-zinc-200 dark:border-zinc-800 bg-zinc-900 shrink-0 group"
                        >
                          {v.thumbnailUrl && (
                            <img
                              src={v.thumbnailUrl}
                              alt={v.title}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover opacity-90 group-hover:opacity-100"
                            />
                          )}
                          <span className="absolute inset-0 flex items-center justify-center bg-black/30 text-white">
                            <Play className="w-3.5 h-3.5 fill-white" />
                          </span>
                        </button>
                        <div className="min-w-0">
                          <div className="font-semibold truncate max-w-[240px]">{v.title}</div>
                          <div className="text-xs text-zinc-500 truncate max-w-[240px]">
                            @{v.author.username} · {v.sourceType === 'upload' ? 'Uploaded' : 'Link'} ·{' '}
                            <span className="font-mono tabular-nums">{timeAgo(v.createdAt)}</span>
                          </div>
                        </div>
                      </div>
                    </td>

                    <td className="px-4 py-3.5">
                      <select
                        value={v.category}
                        onChange={(e) =>
                          void handleUpdateVideo(v, { category: e.target.value as VideoCategory })
                        }
                        className="h-8 px-2 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-transparent text-xs"
                      >
                        {VIDEO_CATEGORIES.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </td>

                    <td className="px-4 py-3.5 text-xs capitalize whitespace-nowrap">
                      <span
                        className={`font-semibold ${
                          v.status === 'approved'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : v.status === 'rejected'
                            ? 'text-rose-600 dark:text-rose-400'
                            : 'text-amber-600 dark:text-amber-400'
                        }`}
                      >
                        {v.status}
                      </span>
                      {v.isFeatured && (
                        <span className="text-amber-600 dark:text-amber-400 font-medium"> · Featured</span>
                      )}
                    </td>

                    <td className="px-4 py-3.5 text-right font-mono tabular-nums">
                      <span className="inline-flex items-center gap-1">
                        <Eye className="w-3.5 h-3.5 text-sky-500" />
                        {v.viewsCount.toLocaleString()}
                      </span>
                    </td>

                    <td className="px-5 py-3.5">
                      <div className="flex items-center justify-end gap-1.5">
                        {v.status !== 'approved' && (
                          <button
                            type="button"
                            onClick={() => void handleUpdateVideo(v, { status: 'approved' })}
                            title="Approve for Video Discovery"
                            className="h-8 px-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>Approve</span>
                          </button>
                        )}
                        {v.status !== 'rejected' && (
                          <button
                            type="button"
                            onClick={() => void handleUpdateVideo(v, { status: 'rejected' })}
                            title="Reject video"
                            className="h-8 px-2.5 rounded-lg border border-zinc-200 dark:border-zinc-800 text-xs font-medium hover:bg-zinc-100 dark:hover:bg-zinc-900"
                          >
                            Reject
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => void handleUpdateVideo(v, { isFeatured: !v.isFeatured })}
                          title={v.isFeatured ? 'Unfeature' : 'Feature video'}
                          className={`min-h-[32px] min-w-[32px] flex items-center justify-center rounded-lg border ${
                            v.isFeatured
                              ? 'bg-amber-500 text-white border-transparent'
                              : 'border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-900'
                          }`}
                        >
                          <Star className={`w-3.5 h-3.5 ${v.isFeatured ? 'fill-current' : ''}`} />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(v)}
                          title="Delete video"
                          className="min-h-[32px] min-w-[32px] flex items-center justify-center rounded-lg border border-zinc-200 dark:border-zinc-800 hover:bg-rose-50 dark:hover:bg-rose-950/30 text-rose-600 dark:text-rose-400"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add / Import Video Modal */}
      {addOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setAddOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-2xl bg-white dark:bg-[#0B0B0D] border border-zinc-200 dark:border-zinc-800 p-6 shadow-2xl space-y-5 max-h-[92vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between pb-3 border-b border-zinc-200 dark:border-zinc-800">
              <h2 className="font-display text-lg font-bold">Add Video</h2>
              <button
                type="button"
                onClick={() => setAddOpen(false)}
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-900"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800">
              <button
                type="button"
                onClick={() => {
                  setSourceMode('link');
                  setVideoUrl('');
                }}
                className={`py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 ${
                  sourceMode === 'link'
                    ? 'bg-white dark:bg-zinc-950 text-zinc-950 dark:text-white shadow-sm'
                    : 'text-zinc-600 dark:text-zinc-400'
                }`}
              >
                <Link2 className="w-3.5 h-3.5" />
                <span>Authorized Link</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setSourceMode('upload');
                  setVideoUrl('');
                }}
                className={`py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 ${
                  sourceMode === 'upload'
                    ? 'bg-white dark:bg-zinc-950 text-zinc-950 dark:text-white shadow-sm'
                    : 'text-zinc-600 dark:text-zinc-400'
                }`}
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Upload File</span>
              </button>
            </div>

            <form onSubmit={handleCreateVideo} className="space-y-4">
              {sourceMode === 'link' ? (
                <div>
                  <label className="block text-xs font-medium mb-1">Authorized HTTPS Video URL</label>
                  <input
                    type="url"
                    required
                    value={videoUrl}
                    onChange={(e) => setVideoUrl(e.target.value)}
                    placeholder="https://cdn.example.com/monochrome-reel.mp4"
                    className="w-full h-10 px-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-transparent text-sm"
                  />
                </div>
              ) : (
                <div>
                  <button
                    type="button"
                    disabled={uploadingFile}
                    onClick={() => videoFileRef.current?.click()}
                    className="w-full py-6 rounded-xl border border-dashed border-zinc-300 dark:border-zinc-700 text-xs font-medium hover:border-zinc-950 dark:hover:border-white"
                  >
                    {uploadingFile
                      ? 'Uploading video...'
                      : videoUrl
                      ? 'Video uploaded — click to replace'
                      : 'Click to upload MP4 or WebM (max 14 MB)'}
                  </button>
                  <input
                    ref={videoFileRef}
                    type="file"
                    accept="video/mp4,video/webm"
                    onChange={(e) => void handleVideoFile(e.target.files?.[0])}
                    className="hidden"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-medium mb-1">Title</label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={100}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Berlin Architecture Motion Study"
                  className="w-full h-10 px-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-transparent text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium mb-1">Category</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as VideoCategory)}
                    className="w-full h-10 px-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 text-sm"
                  >
                    {VIDEO_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Poster Thumbnail</label>
                  <button
                    type="button"
                    onClick={() => thumbFileRef.current?.click()}
                    className="w-full h-10 px-3 rounded-xl border border-zinc-200 dark:border-zinc-800 text-xs font-medium truncate"
                  >
                    {thumbnailUrl ? 'Thumbnail uploaded' : 'Upload poster (optional)'}
                  </button>
                  <input
                    ref={thumbFileRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(e) => void handleThumbFile(e.target.files?.[0])}
                    className="hidden"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium mb-1">Description</label>
                <textarea
                  rows={2}
                  maxLength={400}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full p-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-transparent text-sm resize-none"
                />
              </div>

              <div className="space-y-2 text-sm">
                <label className="flex items-center gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={autoApprove}
                    onChange={(e) => setAutoApprove(e.target.checked)}
                    className="accent-zinc-950 dark:accent-white"
                  />
                  <span>Approve immediately for Video Discovery feed</span>
                </label>
                <label className="flex items-center gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={featuredOnCreate}
                    onChange={(e) => setFeaturedOnCreate(e.target.checked)}
                    className="accent-zinc-950 dark:accent-white"
                  />
                  <span>Feature at top of Video Discovery</span>
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-zinc-200 dark:border-zinc-800">
                <button
                  type="button"
                  onClick={() => setAddOpen(false)}
                  className="px-4 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy || !videoUrl}
                  className="px-5 py-2 rounded-xl bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 text-xs font-semibold disabled:opacity-40"
                >
                  {busy ? 'Saving...' : 'Save Video'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Video Preview Modal */}
      {previewVideo && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setPreviewVideo(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl rounded-2xl bg-white dark:bg-[#0B0B0D] border border-zinc-200 dark:border-zinc-800 overflow-hidden shadow-2xl"
          >
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-zinc-200 dark:border-zinc-800">
              <div>
                <h3 className="font-display text-sm font-bold">{previewVideo.title}</h3>
                <p className="text-xs text-zinc-500">
                  {previewVideo.category} · {previewVideo.status}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewVideo(null)}
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-900"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="bg-black aspect-video">
              <video
                src={previewVideo.videoUrl}
                poster={previewVideo.thumbnailUrl ?? undefined}
                controls
                className="w-full h-full"
              />
            </div>
            {previewVideo.description && (
              <p className="p-4 text-xs text-zinc-600 dark:text-zinc-400">
                {previewVideo.description}
              </p>
            )}
          </div>
        </div>
      )}

      {deleteTarget && (
        <ConfirmDialog
          title={`Delete "${deleteTarget.title}"?`}
          description="This video will be permanently removed from Video Manager and the Video Discovery feed."
          confirmLabel="Delete Video"
          busy={busy}
          onConfirm={() => void handleDeleteVideo()}
          onCancel={() => setDeleteTarget(null)}
        />
      )}
    </div>
  );
}
