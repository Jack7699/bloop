import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  LogOut,
  Moon,
  ShieldAlert,
  ShieldBan,
  Sun,
  Trash2,
} from 'lucide-react';
import { api, readImageFileAsDataUrl, timeAgo } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import type { CommentPolicy, ReportItem, UserPublic } from '../types/bloop';
import { Avatar } from './Avatar';

interface SettingsViewProps {
  onNotify: (text: string, tone?: 'neutral' | 'error') => void;
}

export function SettingsView({ onNotify }: SettingsViewProps) {
  const { user, theme, setTheme, updateSettings, logout } = useAuth();
  const avatarInputRef = useRef<HTMLInputElement | null>(null);

  const [username, setUsername] = useState(user?.username ?? '');
  const [displayName, setDisplayName] = useState(user?.displayName ?? '');
  const [bio, setBio] = useState(user?.bio ?? '');
  const [location, setLocation] = useState(user?.location ?? '');
  const [website, setWebsite] = useState(user?.website ?? '');
  const [avatarUrl, setAvatarUrl] = useState<string | null>(user?.avatarUrl ?? null);
  const [isPrivate, setIsPrivate] = useState(user?.isPrivate ?? false);
  const [hideLikes, setHideLikes] = useState(user?.hideLikes ?? false);
  const [commentPolicy, setCommentPolicy] = useState<CommentPolicy>(user?.commentPolicy ?? 'everyone');
  const [saving, setSaving] = useState(false);

  const [blockedUsers, setBlockedUsers] = useState<UserPublic[]>([]);
  const [reports, setReports] = useState<ReportItem[]>([]);
  const [isModerator, setIsModerator] = useState(false);
  const [loadingSafety, setLoadingSafety] = useState(true);

  useEffect(() => {
    if (!user) return;
    setUsername(user.username);
    setDisplayName(user.displayName);
    setBio(user.bio);
    setLocation(user.location);
    setWebsite(user.website);
    setAvatarUrl(user.avatarUrl);
    setIsPrivate(user.isPrivate);
    setHideLikes(user.hideLikes);
    setCommentPolicy(user.commentPolicy);
  }, [user]);

  useEffect(() => {
    let active = true;
    setLoadingSafety(true);
    Promise.all([api.getBlockedUsers(), api.getReports()])
      .then(([blk, rpt]) => {
        if (!active) return;
        setBlockedUsers(blk.blockedUsers);
        setReports(rpt.reports);
        setIsModerator(rpt.isModerator);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingSafety(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (!user) return null;

  async function handleAvatarUpload(file: File | undefined) {
    if (!file) return;
    try {
      const dataUrl = await readImageFileAsDataUrl(file);
      const uploaded = await api.uploadImage(dataUrl);
      setAvatarUrl(uploaded.url);
      await updateSettings({ avatarUrl: uploaded.url });
      onNotify('Profile photo updated.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to upload avatar.', 'error');
    }
  }

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await updateSettings({
        username,
        displayName,
        bio,
        location,
        website,
        avatarUrl,
        isPrivate,
        hideLikes,
        commentPolicy,
      });
      onNotify('Profile and privacy settings saved.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not save settings.', 'error');
    } finally {
      setSaving(false);
    }
  }

  async function handlePrivacyToggle(patch: {
    isPrivate?: boolean;
    hideLikes?: boolean;
    commentPolicy?: CommentPolicy;
  }) {
    try {
      await updateSettings(patch);
      onNotify('Privacy preference updated.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not update privacy.', 'error');
    }
  }

  async function handleUnblock(target: UserPublic) {
    try {
      await api.toggleBlock(target.id);
      setBlockedUsers((prev) => prev.filter((u) => u.id !== target.id));
      onNotify(`Unblocked @${target.username}.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to unblock user.', 'error');
    }
  }

  async function handleModerationAction(
    reportId: string,
    action: 'dismiss' | 'remove_post' | 'suspend_user'
  ) {
    try {
      const res = await api.moderateReport(reportId, action);
      setReports((prev) => prev.map((r) => (r.id === reportId ? res.report : r)));
      onNotify('Moderation action applied.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Moderation action failed.', 'error');
    }
  }

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-6 lg:py-8 space-y-10">
      <div className="flex items-center justify-between gap-4 border-b border-zinc-200 dark:border-zinc-800/80 pb-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">Settings & Privacy</h1>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
            Manage your profile, visibility controls, blocked accounts, and community safety
          </p>
        </div>

        <button
          type="button"
          onClick={logout}
          className="px-4 py-2 rounded-xl border border-zinc-300 dark:border-zinc-700 text-xs font-semibold flex items-center gap-2 hover:bg-zinc-100 dark:hover:bg-zinc-900"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Sign Out</span>
        </button>
      </div>

      {/* Section 1: Edit Profile */}
      <section className="space-y-5">
        <h2 className="font-display text-lg font-semibold">Profile Details</h2>
        <form onSubmit={handleSaveProfile} className="space-y-5">
          <div className="flex items-center gap-5">
            <Avatar src={avatarUrl} name={displayName || user.displayName} size="lg" />
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => avatarInputRef.current?.click()}
                  className="px-4 py-2 rounded-xl bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 text-xs font-semibold flex items-center gap-2"
                >
                  <Camera className="w-3.5 h-3.5" />
                  <span>Upload Photo</span>
                </button>
                {avatarUrl && (
                  <button
                    type="button"
                    onClick={() => {
                      setAvatarUrl(null);
                      void updateSettings({ avatarUrl: null });
                    }}
                    className="px-3 py-2 rounded-xl border border-zinc-300 dark:border-zinc-700 text-xs font-medium"
                  >
                    Remove
                  </button>
                )}
              </div>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                @{user.username} · {user.email}
              </p>
            </div>
            <input
              ref={avatarInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => void handleAvatarUpload(e.target.files?.[0])}
              className="hidden"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                Username
              </label>
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-zinc-400 select-none">
                  @
                </span>
                <input
                  type="text"
                  required
                  minLength={3}
                  maxLength={24}
                  value={username}
                  onChange={(e) =>
                    setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9._]/g, ''))
                  }
                  placeholder="your.handle"
                  className="w-full h-11 pl-8 pr-3.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-950 dark:focus:ring-white"
                />
              </div>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-1">
                3–24 characters using lowercase letters, numbers, dots, or underscores.
              </p>
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                Display Name
              </label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={48}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-950 dark:focus:ring-white"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
              Location
            </label>
            <input
              type="text"
              maxLength={60}
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="City, Country"
              className="w-full h-11 px-3.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-950 dark:focus:ring-white"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
              Website
            </label>
            <input
              type="url"
              maxLength={120}
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
              placeholder="https://yourstudio.com"
              className="w-full h-11 px-3.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-950 dark:focus:ring-white"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-medium text-zinc-700 dark:text-zinc-300">Bio</label>
              <span className="text-[11px] font-mono tabular-nums text-zinc-400">
                {bio.length}/200
              </span>
            </div>
            <textarea
              rows={3}
              maxLength={200}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              className="w-full p-3.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-950 dark:focus:ring-white resize-none"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="px-6 py-2.5 rounded-xl bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 text-sm font-semibold hover:bg-zinc-800 dark:hover:bg-zinc-200 disabled:opacity-50"
          >
            {saving ? 'Saving...' : 'Save Profile'}
          </button>
        </form>
      </section>

      <div className="border-t border-zinc-200 dark:border-zinc-800/80" />

      {/* Section 2: Privacy & Appearance */}
      <section className="space-y-5">
        <h2 className="font-display text-lg font-semibold">Privacy & Appearance</h2>

        <div className="divide-y divide-zinc-200 dark:divide-zinc-800/80 border border-zinc-200 dark:border-zinc-800/80 rounded-2xl overflow-hidden">
          {/* Private Account */}
          <div className="p-4 flex items-center justify-between gap-4">
            <div>
              <div className="text-sm font-semibold">Private Account</div>
              <div className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                Only approved followers can view your posts and follower lists.
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={isPrivate}
              onClick={() => {
                const next = !isPrivate;
                setIsPrivate(next);
                void handlePrivacyToggle({ isPrivate: next });
              }}
              className={`w-12 h-7 rounded-full transition-colors p-1 shrink-0 ${
                isPrivate ? 'bg-zinc-950 dark:bg-white' : 'bg-zinc-300 dark:bg-zinc-700'
              }`}
            >
              <span
                className={`block w-5 h-5 rounded-full bg-white dark:bg-zinc-950 transition-transform ${
                  isPrivate ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {/* Hide Likes */}
          <div className="p-4 flex items-center justify-between gap-4">
            <div>
              <div className="text-sm font-semibold">Hide Like Counts</div>
              <div className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                Hide total like counts on your posts from other viewers.
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={hideLikes}
              onClick={() => {
                const next = !hideLikes;
                setHideLikes(next);
                void handlePrivacyToggle({ hideLikes: next });
              }}
              className={`w-12 h-7 rounded-full transition-colors p-1 shrink-0 ${
                hideLikes ? 'bg-zinc-950 dark:bg-white' : 'bg-zinc-300 dark:bg-zinc-700'
              }`}
            >
              <span
                className={`block w-5 h-5 rounded-full bg-white dark:bg-zinc-950 transition-transform ${
                  hideLikes ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {/* Comment Policy */}
          <div className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="text-sm font-semibold">Who Can Comment</div>
              <div className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                Control who can leave comments on your posts.
              </div>
            </div>
            <div className="flex items-center gap-1 p-1 rounded-xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shrink-0">
              {(['everyone', 'followers', 'off'] as CommentPolicy[]).map((policy) => (
                <button
                  key={policy}
                  type="button"
                  onClick={() => {
                    setCommentPolicy(policy);
                    void handlePrivacyToggle({ commentPolicy: policy });
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium capitalize transition-colors ${
                    commentPolicy === policy
                      ? 'bg-white dark:bg-zinc-950 text-zinc-950 dark:text-white shadow-sm'
                      : 'text-zinc-600 dark:text-zinc-400'
                  }`}
                >
                  {policy}
                </button>
              ))}
            </div>
          </div>

          {/* Theme Switch */}
          <div className="p-4 flex items-center justify-between gap-4">
            <div>
              <div className="text-sm font-semibold">Theme</div>
              <div className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                Switch between crisp Gallery Light and Obsidian Dark.
              </div>
            </div>
            <div className="flex items-center gap-1 p-1 rounded-xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800">
              <button
                type="button"
                onClick={() => setTheme('light')}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 ${
                  theme === 'light'
                    ? 'bg-white text-zinc-950 shadow-sm'
                    : 'text-zinc-600 dark:text-zinc-400'
                }`}
              >
                <Sun className="w-3.5 h-3.5" />
                <span>Light</span>
              </button>
              <button
                type="button"
                onClick={() => setTheme('dark')}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 ${
                  theme === 'dark'
                    ? 'bg-zinc-950 text-white shadow-sm'
                    : 'text-zinc-600 dark:text-zinc-400'
                }`}
              >
                <Moon className="w-3.5 h-3.5" />
                <span>Dark</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      <div className="border-t border-zinc-200 dark:border-zinc-800/80" />

      {/* Section 3: Blocked Accounts */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <ShieldBan className="w-4 h-4 text-zinc-500" />
          <h2 className="font-display text-lg font-semibold">Blocked Accounts</h2>
        </div>

        {loadingSafety ? (
          <div className="h-16 rounded-2xl bg-zinc-100 dark:bg-zinc-900 animate-pulse" />
        ) : blockedUsers.length === 0 ? (
          <p className="text-sm text-zinc-500 dark:text-zinc-400 p-5 rounded-2xl border border-zinc-200 dark:border-zinc-800">
            You have not blocked any accounts.
          </p>
        ) : (
          <div className="divide-y divide-zinc-200 dark:divide-zinc-800/80 border border-zinc-200 dark:border-zinc-800/80 rounded-2xl overflow-hidden">
            {blockedUsers.map((u) => (
              <div key={u.id} className="p-4 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3 min-w-0">
                  <Avatar src={u.avatarUrl} name={u.displayName} size="sm" />
                  <div className="min-w-0">
                    <div className="text-sm font-semibold truncate">@{u.username}</div>
                    <div className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                      {u.displayName}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void handleUnblock(u)}
                  className="px-3.5 py-2 rounded-xl border border-zinc-300 dark:border-zinc-700 text-xs font-semibold hover:bg-zinc-100 dark:hover:bg-zinc-900"
                >
                  Unblock
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      <div className="border-t border-zinc-200 dark:border-zinc-800/80" />

      {/* Section 4: Safety & Moderation */}
      <section className="space-y-4 pb-8">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-zinc-500" />
            <h2 className="font-display text-lg font-semibold">
              {isModerator ? 'Moderation Queue' : 'Your Submitted Reports'}
            </h2>
          </div>
          {isModerator && (
            <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
              Moderator Access Active
            </span>
          )}
        </div>

        {loadingSafety ? (
          <div className="h-20 rounded-2xl bg-zinc-100 dark:bg-zinc-900 animate-pulse" />
        ) : reports.length === 0 ? (
          <p className="text-sm text-zinc-500 dark:text-zinc-400 p-5 rounded-2xl border border-zinc-200 dark:border-zinc-800">
            No open or past reports to display.
          </p>
        ) : (
          <div className="space-y-3">
            {reports.map((report) => (
              <div
                key={report.id}
                className="p-4 rounded-2xl border border-zinc-200 dark:border-zinc-800/80 space-y-3"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
                      <span className="font-semibold text-zinc-900 dark:text-zinc-100 capitalize">
                        {report.targetType} report
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>by @{report.reporterUsername}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{timeAgo(report.createdAt)}</span>
                    </div>
                    <div className="text-sm font-medium truncate">{report.targetSummary}</div>
                    <div className="text-xs text-zinc-600 dark:text-zinc-400">
                      Reason: {report.reason}
                    </div>
                    {report.details && (
                      <p className="text-xs text-zinc-500 dark:text-zinc-400 italic">
                        "{report.details}"
                      </p>
                    )}
                  </div>

                  <span className="text-xs font-mono shrink-0 text-zinc-600 dark:text-zinc-300">
                    {report.status === 'open'
                      ? 'Open'
                      : report.status === 'dismissed'
                      ? 'Dismissed'
                      : 'Action taken'}
                  </span>
                </div>

                {isModerator && report.status === 'open' && (
                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-zinc-200 dark:border-zinc-800/80">
                    <button
                      type="button"
                      onClick={() => void handleModerationAction(report.id, 'dismiss')}
                      className="px-3 py-1.5 rounded-lg border border-zinc-300 dark:border-zinc-700 text-xs font-semibold flex items-center gap-1.5"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Dismiss</span>
                    </button>
                    {report.targetType === 'post' && (
                      <button
                        type="button"
                        onClick={() => void handleModerationAction(report.id, 'remove_post')}
                        className="px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-semibold flex items-center gap-1.5"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Remove Post</span>
                      </button>
                    )}
                    {report.targetType === 'user' && (
                      <button
                        type="button"
                        onClick={() => void handleModerationAction(report.id, 'suspend_user')}
                        className="px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-semibold flex items-center gap-1.5"
                      >
                        <ShieldBan className="w-3.5 h-3.5" />
                        <span>Suspend Account</span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
