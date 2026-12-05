import React, { useRef, useState } from 'react';
import { ImagePlus, Loader2, Upload, X } from 'lucide-react';
import { motion } from 'motion/react';
import { api, readImageFileAsDataUrl } from '../lib/api';
import type { PostCategory, PostFilter, PostItem } from '../types/bloop';

const CATEGORIES: PostCategory[] = ['Architecture', 'Street', 'Portrait', 'Still Life', 'Editorial', 'Memes'];
const FILTERS: { id: PostFilter; label: string; dot: string }[] = [
  { id: 'original', label: 'Original', dot: 'bg-sky-500' },
  { id: 'vivid', label: 'Vivid', dot: 'bg-indigo-500' },
  { id: 'warm', label: 'Warm', dot: 'bg-amber-500' },
  { id: 'noir', label: 'Noir', dot: 'bg-zinc-900 dark:bg-zinc-200' },
  { id: 'silver', label: 'Silver', dot: 'bg-zinc-400' },
];

interface CreatePostModalProps {
  onClose: () => void;
  onCreated: (post: PostItem) => void;
}

export function CreatePostModal({ onClose, onCreated }: CreatePostModalProps) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [previewDataUrl, setPreviewDataUrl] = useState<string | null>(null);
  const [caption, setCaption] = useState('');
  const [category, setCategory] = useState<PostCategory>('Editorial');
  const [location, setLocation] = useState('');
  const [filter, setFilter] = useState<PostFilter>('original');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [dragging, setDragging] = useState(false);

  async function handleFileSelect(file: File | undefined) {
    if (!file) return;
    setError('');
    try {
      const dataUrl = await readImageFileAsDataUrl(file);
      setPreviewDataUrl(dataUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to read image.');
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!previewDataUrl) {
      setError('Please select an image to share.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const uploaded = await api.uploadImage(previewDataUrl);
      const created = await api.createPost({
        imageUrl: uploaded.url,
        caption,
        category,
        location,
        filter,
      });
      onCreated(created.post);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to publish post.');
    } finally {
      setSubmitting(false);
    }
  }

  const filterClass =
    filter === 'vivid'
      ? 'filter-vivid'
      : filter === 'warm'
      ? 'filter-warm'
      : filter === 'noir'
      ? 'filter-noir'
      : filter === 'silver'
      ? 'filter-silver'
      : '';

  return (
    <div
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.97, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.97 }}
        transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl rounded-2xl bg-white dark:bg-[#0B0B0D] border border-zinc-200 dark:border-zinc-800 shadow-2xl overflow-hidden max-h-[92vh] flex flex-col"
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-zinc-200 dark:border-zinc-800">
          <h2 className="font-display text-lg font-bold tracking-tight">New Post</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close create post modal"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-900"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto p-6 space-y-5">
          {error && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/60 text-xs text-rose-700 dark:text-rose-300"
            >
              {error}
            </div>
          )}

          {/* Upload / Preview Zone */}
          {!previewDataUrl ? (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragging(false);
                void handleFileSelect(e.dataTransfer.files?.[0]);
              }}
              onClick={() => fileRef.current?.click()}
              className={`border border-dashed rounded-2xl p-10 text-center cursor-pointer transition-colors ${
                dragging
                  ? 'border-zinc-950 dark:border-white bg-zinc-50 dark:bg-zinc-900'
                  : 'border-zinc-300 dark:border-zinc-700 hover:border-zinc-950 dark:hover:border-white'
              }`}
            >
              <ImagePlus className="w-10 h-10 mx-auto text-zinc-400 mb-3" />
              <p className="text-sm font-medium">Drop a photograph here, or click to upload</p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
                JPEG, PNG, or WebP up to 10 MB
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="relative rounded-2xl overflow-hidden border border-zinc-200 dark:border-zinc-800 bg-zinc-100 dark:bg-zinc-900 max-h-80 flex items-center justify-center">
                <img
                  src={previewDataUrl}
                  alt="Post preview"
                  className={`w-full max-h-80 object-contain ${filterClass}`}
                />
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="absolute bottom-3 right-3 px-3 py-1.5 rounded-lg bg-zinc-950/85 text-white text-xs font-medium flex items-center gap-1.5 hover:bg-zinc-950"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Change photo</span>
                </button>
              </div>

              {/* Tone Selector */}
              <div className="grid grid-cols-5 gap-1 p-1 rounded-xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800">
                {FILTERS.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setFilter(f.id)}
                    className={`py-2 px-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap flex items-center justify-center gap-1.5 ${
                      filter === f.id
                        ? 'bg-white dark:bg-zinc-950 text-zinc-950 dark:text-white shadow-sm ring-1 ring-indigo-500/30'
                        : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white'
                    }`}
                  >
                    <span className={`w-2 h-2 rounded-full ${f.dot}`} />
                    <span>{f.label}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          <input
            ref={fileRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(e) => void handleFileSelect(e.target.files?.[0])}
            className="hidden"
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as PostCategory)}
                className="w-full h-11 px-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-950 dark:focus:ring-white"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                Location (optional)
              </label>
              <input
                type="text"
                maxLength={60}
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Tokyo, Studio, etc."
                className="w-full h-11 px-3.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-950 dark:focus:ring-white"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                Caption
              </label>
              <span className="text-[11px] font-mono tabular-nums text-zinc-400">
                {caption.length}/1000
              </span>
            </div>
            <textarea
              rows={3}
              maxLength={1000}
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder="Write a story behind this frame..."
              className="w-full p-3.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-950 dark:focus:ring-white resize-none"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-zinc-200 dark:border-zinc-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl text-sm font-medium text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-900"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || !previewDataUrl}
              className="px-6 py-2.5 rounded-xl bg-indigo-600 dark:bg-indigo-500 text-white text-sm font-semibold flex items-center gap-2 hover:bg-indigo-700 dark:hover:bg-indigo-600 disabled:opacity-40 transition-colors"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{submitting ? 'Publishing...' : 'Share Post'}</span>
            </button>
          </div>
        </form>
      </motion.div>
    </div>
  );
}
