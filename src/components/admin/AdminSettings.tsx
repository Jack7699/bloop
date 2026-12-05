import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Download,
  Moon,
  RotateCcw,
  Sun,
  Upload,
} from 'lucide-react';
import { api, readImageFileAsDataUrl } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import type { PlatformSettings, ThemeMode } from '../../types/bloop';
import { ConfirmDialog } from '../ConfirmDialog';

export function AdminSettings({
  onNotify,
}: {
  onNotify: (text: string, tone?: 'neutral' | 'error') => void;
}) {
  const { theme, setTheme, setPlatform } = useAuth();
  const [settings, setSettings] = useState<PlatformSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [pendingBackup, setPendingBackup] = useState<unknown | null>(null);
  const [restoring, setRestoring] = useState(false);

  const logoFileRef = useRef<HTMLInputElement | null>(null);
  const backupFileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    api.admin
      .getSettings()
      .then((res) => setSettings(res.settings))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!settings) return;
    setSaving(true);
    try {
      const res = await api.admin.updatePlatformSettings(settings);
      setSettings(res.settings);
      setPlatform(res.settings);
      onNotify('Platform settings updated across BLOOP.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to save settings.', 'error');
    } finally {
      setSaving(false);
    }
  }

  async function handleLogoUpload(file: File | undefined) {
    if (!file || !settings) return;
    try {
      const dataUrl = await readImageFileAsDataUrl(file);
      const uploaded = await api.uploadImage(dataUrl);
      const updated = { ...settings, logoUrl: uploaded.url };
      setSettings(updated);
      const res = await api.admin.updatePlatformSettings({ logoUrl: uploaded.url });
      setPlatform(res.settings);
      onNotify('Platform logo updated.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Logo upload failed.', 'error');
    }
  }

  async function handleExportJson() {
    try {
      const data = await api.admin.exportData();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `bloop-export-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      onNotify('Platform data JSON exported.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Export failed.', 'error');
    }
  }

  async function handleExportUsersCsv() {
    try {
      const res = await api.admin.getUsers('', 'all');
      const headers = ['id', 'username', 'displayName', 'email', 'isVerified', 'isSuspended', 'followersCount', 'postsCount', 'createdAt'];
      const rows = res.users.map((u) =>
        [
          u.id,
          u.username,
          `"${u.displayName.replace(/"/g, '""')}"`,
          u.email,
          u.isVerified,
          Boolean(u.isSuspended),
          u.followersCount,
          u.postsCount,
          u.createdAt,
        ].join(',')
      );
      const csv = [headers.join(','), ...rows].join('\n');
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `bloop-users-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      onNotify('Users CSV exported.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'CSV export failed.', 'error');
    }
  }

  function handleSelectBackupFile(file: File | undefined) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        setPendingBackup(parsed);
      } catch {
        onNotify('Selected file is not valid JSON.', 'error');
      }
    };
    reader.readAsText(file);
  }

  async function handleConfirmRestore() {
    if (!pendingBackup) return;
    setRestoring(true);
    try {
      const res = await api.admin.restoreBackup(pendingBackup);
      setSettings(res.settings);
      setPlatform(res.settings);
      setPendingBackup(null);
      onNotify('Database backup restored successfully.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Restore failed.', 'error');
    } finally {
      setRestoring(false);
    }
  }

  if (loading || !settings) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-40 rounded-2xl bg-zinc-100 dark:bg-zinc-900" />
        <div className="h-40 rounded-2xl bg-zinc-100 dark:bg-zinc-900" />
      </div>
    );
  }

  return (
    <div className="space-y-8 max-w-4xl">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight">Platform Settings</h1>
        <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
          Configure platform identity, theme defaults, privacy policies, data exports, and backups
        </p>
      </div>

      {/* Platform Identity & Privacy Form */}
      <form onSubmit={handleSave} className="space-y-6">
        <section className="p-6 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#08080A] space-y-5">
          <h2 className="font-display text-base font-bold">Brand & Logo</h2>

          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-zinc-100 dark:bg-zinc-900 flex items-center justify-center overflow-hidden">
              {settings.logoUrl ? (
                <img
                  src={settings.logoUrl}
                  alt={settings.platformName}
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="font-display font-bold text-lg">{settings.logoText.slice(0, 2)}</span>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => logoFileRef.current?.click()}
                className="px-3.5 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 text-xs font-semibold flex items-center gap-2 hover:bg-zinc-100 dark:hover:bg-zinc-900"
              >
                <Camera className="w-3.5 h-3.5" />
                <span>Upload Logo Mark</span>
              </button>
              {settings.logoUrl && (
                <button
                  type="button"
                  onClick={() => setSettings({ ...settings, logoUrl: null })}
                  className="px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 text-xs"
                >
                  Clear
                </button>
              )}
            </div>
            <input
              ref={logoFileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => void handleLogoUpload(e.target.files?.[0])}
              className="hidden"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium mb-1.5">Platform Name</label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={32}
                value={settings.platformName}
                onChange={(e) => setSettings({ ...settings, platformName: e.target.value })}
                className="w-full h-10 px-3.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-transparent text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1.5">Header Wordmark</label>
              <input
                type="text"
                required
                minLength={1}
                maxLength={24}
                value={settings.logoText}
                onChange={(e) => setSettings({ ...settings, logoText: e.target.value })}
                className="w-full h-10 px-3.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-transparent text-sm"
              />
            </div>
          </div>
        </section>

        {/* Themes & Global Privacy Controls */}
        <section className="p-6 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#08080A] space-y-5">
          <h2 className="font-display text-base font-bold">Themes & Privacy Policies</h2>

          <div className="divide-y divide-zinc-200 dark:divide-zinc-800/80 border border-zinc-200 dark:border-zinc-800 rounded-xl overflow-hidden">
            <div className="p-4 flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="text-sm font-semibold">Admin Console Theme</div>
                <div className="text-xs text-zinc-500">Switch current viewing theme</div>
              </div>
              <div className="flex items-center gap-1 p-1 rounded-xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800">
                <button
                  type="button"
                  onClick={() => setTheme('light')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 ${
                    theme === 'light' ? 'bg-white text-zinc-950 shadow-sm' : 'text-zinc-500'
                  }`}
                >
                  <Sun className="w-3.5 h-3.5" />
                  <span>Light</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTheme('dark')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 ${
                    theme === 'dark' ? 'bg-zinc-950 text-white shadow-sm' : 'text-zinc-500'
                  }`}
                >
                  <Moon className="w-3.5 h-3.5" />
                  <span>Dark</span>
                </button>
              </div>
            </div>

            <div className="p-4 flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="text-sm font-semibold">Default Theme for New Users</div>
                <div className="text-xs text-zinc-500">Applied upon account registration</div>
              </div>
              <select
                value={settings.defaultTheme}
                onChange={(e) =>
                  setSettings({ ...settings, defaultTheme: e.target.value as ThemeMode })
                }
                className="h-9 px-3 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 text-xs font-medium"
              >
                <option value="light">Gallery Light</option>
                <option value="dark">Obsidian Dark</option>
              </select>
            </div>

            <label className="p-4 flex items-center justify-between gap-4 cursor-pointer">
              <div>
                <div className="text-sm font-semibold">Allow New Registrations</div>
                <div className="text-xs text-zinc-500">
                  Enable or pause public account creation on the sign-in page
                </div>
              </div>
              <input
                type="checkbox"
                checked={settings.allowRegistration}
                onChange={(e) =>
                  setSettings({ ...settings, allowRegistration: e.target.checked })
                }
                className="w-4 h-4 accent-zinc-950 dark:accent-white"
              />
            </label>

            <label className="p-4 flex items-center justify-between gap-4 cursor-pointer">
              <div>
                <div className="text-sm font-semibold">Default New Accounts to Private</div>
                <div className="text-xs text-zinc-500">
                  Require follower approval for newly created accounts
                </div>
              </div>
              <input
                type="checkbox"
                checked={settings.requirePrivateByDefault}
                onChange={(e) =>
                  setSettings({ ...settings, requirePrivateByDefault: e.target.checked })
                }
                className="w-4 h-4 accent-zinc-950 dark:accent-white"
              />
            </label>

            <label className="p-4 flex items-center justify-between gap-4 cursor-pointer">
              <div>
                <div className="text-sm font-semibold">Enable Video Discovery Feed</div>
                <div className="text-xs text-zinc-500">
                  Show approved videos inside the public Explore view
                </div>
              </div>
              <input
                type="checkbox"
                checked={settings.videoDiscoveryEnabled}
                onChange={(e) =>
                  setSettings({ ...settings, videoDiscoveryEnabled: e.target.checked })
                }
                className="w-4 h-4 accent-zinc-950 dark:accent-white"
              />
            </label>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="px-6 py-2.5 rounded-xl bg-indigo-600 dark:bg-indigo-500 text-white text-xs font-semibold hover:bg-indigo-700 disabled:opacity-50"
          >
            {saving ? 'Saving...' : 'Save Platform Settings'}
          </button>
        </section>
      </form>

      {/* Export, Backup & Restore */}
      <section className="p-6 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#08080A] space-y-5">
        <div>
          <h2 className="font-display text-base font-bold">Data Export, Backup & Restore</h2>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
            Download sanitized platform snapshots or restore from a previous JSON backup
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => void handleExportJson()}
            className="px-4 py-2.5 rounded-xl bg-indigo-600 dark:bg-indigo-500 text-white text-xs font-semibold inline-flex items-center gap-2 hover:bg-indigo-700"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download Full Backup (JSON)</span>
          </button>
          <button
            type="button"
            onClick={() => void handleExportUsersCsv()}
            className="px-4 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-800 text-xs font-semibold inline-flex items-center gap-2 hover:bg-zinc-100 dark:hover:bg-zinc-900"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export Users (CSV)</span>
          </button>
          <button
            type="button"
            onClick={() => backupFileRef.current?.click()}
            className="px-4 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-800 text-xs font-semibold inline-flex items-center gap-2 hover:bg-zinc-100 dark:hover:bg-zinc-900"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Restore from Backup</span>
          </button>
          <input
            ref={backupFileRef}
            type="file"
            accept="application/json,.json"
            onChange={(e) => {
              handleSelectBackupFile(e.target.files?.[0]);
              e.target.value = '';
            }}
            className="hidden"
          />
        </div>
      </section>

      {pendingBackup !== null && (
        <ConfirmDialog
          title="Restore platform backup?"
          description="Restoring replaces current posts, videos, reports, and non-admin accounts with the selected JSON snapshot. Your admin access will remain active."
          confirmLabel="Restore Backup"
          busy={restoring}
          onConfirm={() => void handleConfirmRestore()}
          onCancel={() => setPendingBackup(null)}
        />
      )}

      <div className="flex items-center gap-2 text-xs text-zinc-400">
        <RotateCcw className="w-3.5 h-3.5" />
        <span>All platform settings and backups are persisted safely on the server.</span>
      </div>
    </div>
  );
}
