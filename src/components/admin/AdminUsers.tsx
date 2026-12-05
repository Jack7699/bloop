import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  BadgeCheck,
  Bot,
  Camera,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Pencil,
  Plus,
  Search,
  ShieldAlert,
  Trash2,
  UserCheck,
  UserX,
  X,
} from 'lucide-react';
import { api, readImageFileAsDataUrl } from '../../lib/api';
import type { AuthUser } from '../../types/bloop';
import { Avatar } from '../Avatar';
import { ConfirmDialog } from '../ConfirmDialog';
import { VerifiedBadge } from '../VerifiedBadge';

interface AdminUsersProps {
  onViewProfile: (username: string) => void;
  onNotify: (text: string, tone?: 'neutral' | 'error') => void;
}

const PAGE_SIZE = 20;

export function AdminUsers({ onViewProfile, onNotify }: AdminUsersProps) {
  const [users, setUsers] = useState<AuthUser[]>([]);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sortBy, setSortBy] = useState<'newest' | 'followers' | 'posts' | 'name'>('followers');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [createOpen, setCreateOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<AuthUser | null>(null);
  const [confirmAction, setConfirmAction] = useState<{
    type: 'suspend' | 'delete';
    user: AuthUser;
  } | null>(null);
  const [busy, setBusy] = useState(false);

  // Create form state
  const [newUsername, setNewUsername] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newDisplayName, setNewDisplayName] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newBio, setNewBio] = useState('');
  const [newLocation, setNewLocation] = useState('');
  const [newAvatarUrl, setNewAvatarUrl] = useState<string | null>(null);
  const [newVerified, setNewVerified] = useState(false);

  // Edit form state
  const [editUsername, setEditUsername] = useState('');
  const [editDisplayName, setEditDisplayName] = useState('');
  const [editBio, setEditBio] = useState('');
  const [editLocation, setEditLocation] = useState('');
  const [editAvatarUrl, setEditAvatarUrl] = useState<string | null>(null);
  const [editPrivate, setEditPrivate] = useState(false);

  const createAvatarRef = useRef<HTMLInputElement | null>(null);
  const editAvatarRef = useRef<HTMLInputElement | null>(null);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.admin.getUsers(query, statusFilter, sortBy);
      setUsers(res.users);
      setPage(1);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load users.');
    } finally {
      setLoading(false);
    }
  }, [query, statusFilter, sortBy]);

  useEffect(() => {
    const t = setTimeout(() => void loadUsers(), 160);
    return () => clearTimeout(t);
  }, [loadUsers]);

  function openEdit(u: AuthUser) {
    setEditingUser(u);
    setEditUsername(u.username);
    setEditDisplayName(u.displayName);
    setEditBio(u.bio);
    setEditLocation(u.location);
    setEditAvatarUrl(u.avatarUrl);
    setEditPrivate(u.isPrivate);
  }

  async function handleAvatarUpload(file: File | undefined, target: 'create' | 'edit') {
    if (!file) return;
    try {
      const dataUrl = await readImageFileAsDataUrl(file);
      const uploaded = await api.uploadImage(dataUrl);
      if (target === 'create') {
        setNewAvatarUrl(uploaded.url);
      } else {
        setEditAvatarUrl(uploaded.url);
      }
      onNotify('Avatar image uploaded.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Avatar upload failed.', 'error');
    }
  }

  async function handleCreateUser(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await api.admin.createUser({
        username: newUsername,
        email: newEmail,
        displayName: newDisplayName,
        password: newPassword,
        bio: newBio,
        location: newLocation,
        avatarUrl: newAvatarUrl,
        isVerified: newVerified,
      });
      setCreateOpen(false);
      setNewUsername('');
      setNewEmail('');
      setNewDisplayName('');
      setNewPassword('');
      setNewBio('');
      setNewLocation('');
      setNewAvatarUrl(null);
      setNewVerified(false);
      onNotify('User account created.');
      void loadUsers();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to create user.', 'error');
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingUser) return;
    setBusy(true);
    try {
      await api.admin.updateUser(editingUser.id, {
        username: editUsername,
        displayName: editDisplayName,
        bio: editBio,
        location: editLocation,
        avatarUrl: editAvatarUrl,
        isPrivate: editPrivate,
      });
      setEditingUser(null);
      onNotify(`Updated @${editUsername}.`);
      void loadUsers();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to update user.', 'error');
    } finally {
      setBusy(false);
    }
  }

  async function executeConfirmAction() {
    if (!confirmAction) return;
    setBusy(true);
    try {
      if (confirmAction.type === 'suspend') {
        const res = await api.admin.toggleSuspendUser(confirmAction.user.id);
        onNotify(
          res.user.isSuspended
            ? `Suspended @${res.user.username}.`
            : `Restored @${res.user.username}.`
        );
      } else {
        await api.admin.deleteUser(confirmAction.user.id);
        onNotify(`Deleted account @${confirmAction.user.username}.`);
      }
      setConfirmAction(null);
      void loadUsers();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Action failed.', 'error');
    } finally {
      setBusy(false);
    }
  }

  async function handleSpawnNpc() {
    setBusy(true);
    try {
      const res = await api.admin.spawnNpc('random');
      onNotify(
        `Spawned NPC @${res.user.username} (${res.user.followersCount.toLocaleString()} followers, ${res.postsCreated} meme post${res.postsCreated === 1 ? '' : 's'}).`
      );
      void loadUsers();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to spawn NPC.', 'error');
    } finally {
      setBusy(false);
    }
  }

  async function handleQuickVerify(u: AuthUser) {
    try {
      const next = !u.isVerified;
      const res = await api.admin.setVerification(u.id, {
        isVerified: next,
        verificationNote: next ? 'Verified from User Management' : '',
      });
      setUsers((prev) => prev.map((item) => (item.id === u.id ? res.user : item)));
      onNotify(next ? `Verified @${u.username}.` : `Removed verification from @${u.username}.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to update verification.', 'error');
    }
  }

  const totalPages = Math.max(1, Math.ceil(users.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedUsers = users.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">User Management</h1>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
            {users.length} accounts matched · Create accounts, spawn NPCs, verify badges, or manage access
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleSpawnNpc()}
            className="px-4 py-2.5 rounded-xl border border-violet-200 dark:border-violet-500/30 bg-violet-50/70 dark:bg-violet-950/30 text-violet-700 dark:text-violet-300 text-xs font-semibold flex items-center gap-2 hover:border-violet-500 whitespace-nowrap"
          >
            <Bot className="w-4 h-4" />
            <span>Spawn Meme NPC</span>
          </button>
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="px-4 py-2.5 rounded-xl bg-indigo-600 dark:bg-indigo-500 text-white text-xs font-semibold flex items-center gap-2 hover:bg-indigo-700 whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>Create User</span>
          </button>
        </div>
      </div>

      {/* Search, Sort & Status Filters */}
      <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
        <div className="flex flex-1 items-center gap-2.5 max-w-xl">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search username, display name, city, or email..."
              className="w-full h-10 pl-10 pr-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#08080A] text-sm focus:outline-none focus:ring-2 focus:ring-indigo-600"
            />
          </div>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'newest' | 'followers' | 'posts' | 'name')}
            aria-label="Sort users"
            className="h-10 px-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#08080A] text-xs font-medium shrink-0"
          >
            <option value="followers">Most Followers</option>
            <option value="posts">Most Posts</option>
            <option value="newest">Newest Joined</option>
            <option value="name">Username (A–Z)</option>
          </select>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 overflow-x-auto">
          {(['all', 'active', 'npc', 'verified', 'suspended', 'admin'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium capitalize whitespace-nowrap transition-colors ${
                statusFilter === st
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white'
              }`}
            >
              {st === 'npc' ? 'NPCs' : st}
            </button>
          ))}
        </div>
      </div>

      {/* Users Table */}
      <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#08080A] overflow-hidden">
        {loading && users.length === 0 ? (
          <div className="p-6 space-y-3 animate-pulse">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-12 rounded-xl bg-zinc-100 dark:bg-zinc-900" />
            ))}
          </div>
        ) : error ? (
          <div className="p-10 text-center space-y-3">
            <p className="text-sm text-zinc-600 dark:text-zinc-400">{error}</p>
            <button
              type="button"
              onClick={() => void loadUsers()}
              className="px-4 py-2 rounded-xl bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 text-xs font-semibold"
            >
              Retry
            </button>
          </div>
        ) : users.length === 0 ? (
          <div className="p-10 text-center text-sm text-zinc-500 dark:text-zinc-400">
            No users match the current filter.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-zinc-200 dark:border-zinc-800 text-xs text-zinc-500 dark:text-zinc-400">
                  <th className="text-left font-medium px-5 py-3.5">Account</th>
                  <th className="text-left font-medium px-4 py-3.5">Status</th>
                  <th className="text-right font-medium px-4 py-3.5">Followers</th>
                  <th className="text-right font-medium px-4 py-3.5">Posts</th>
                  <th className="text-right font-medium px-5 py-3.5">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800/80">
                {paginatedUsers.map((u) => (
                  <tr
                    key={u.id}
                    className="hover:bg-zinc-50 dark:hover:bg-zinc-900/40 transition-colors"
                  >
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-3 min-w-0">
                        <Avatar src={u.avatarUrl} name={u.displayName} size="sm" />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 font-semibold truncate">
                            <span>@{u.username}</span>
                            <VerifiedBadge verified={u.isVerified} />
                            {u.isAdmin && (
                              <span className="text-[11px] font-mono text-indigo-600 dark:text-indigo-400">
                                · Admin
                              </span>
                            )}
                            {u.isNpc && (
                              <span className="text-[11px] font-mono text-violet-600 dark:text-violet-400">
                                · NPC
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                            {u.displayName} {u.location ? `· ${u.location}` : ''}
                          </div>
                        </div>
                      </div>
                    </td>

                    <td className="px-4 py-3.5 text-xs whitespace-nowrap">
                      <span
                        className={
                          u.isSuspended
                            ? 'font-semibold text-rose-600 dark:text-rose-400'
                            : 'font-medium text-emerald-600 dark:text-emerald-400'
                        }
                      >
                        {u.isSuspended ? 'Suspended' : u.isPrivate ? 'Active · Private' : 'Active'}
                      </span>
                    </td>

                    <td className="px-4 py-3.5 text-right font-mono tabular-nums">
                      {u.followersCount.toLocaleString()}
                    </td>

                    <td className="px-4 py-3.5 text-right font-mono tabular-nums">
                      {u.postsCount.toLocaleString()}
                    </td>

                    <td className="px-5 py-3.5">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => void handleQuickVerify(u)}
                          title={u.isVerified ? 'Remove verification badge' : 'Grant verification badge'}
                          aria-label={u.isVerified ? `Unverify @${u.username}` : `Verify @${u.username}`}
                          className={`min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg border transition-colors ${
                            u.isVerified
                              ? 'border-sky-200 dark:border-sky-500/40 bg-sky-50 dark:bg-sky-950/40 text-sky-600 dark:text-sky-400'
                              : 'border-zinc-200 dark:border-zinc-800 text-zinc-400 hover:text-sky-600 hover:bg-zinc-100 dark:hover:bg-zinc-900'
                          }`}
                        >
                          <BadgeCheck className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onViewProfile(u.username)}
                          title="View profile"
                          aria-label={`View profile for @${u.username}`}
                          className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-900"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEdit(u)}
                          title="Edit user"
                          aria-label={`Edit @${u.username}`}
                          className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-900"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        {!u.isAdmin && (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                if (u.isSuspended) {
                                  void api.admin.toggleSuspendUser(u.id).then(() => {
                                    onNotify(`Restored @${u.username}.`);
                                    void loadUsers();
                                  });
                                } else {
                                  setConfirmAction({ type: 'suspend', user: u });
                                }
                              }}
                              title={u.isSuspended ? 'Restore account' : 'Suspend account'}
                              aria-label={u.isSuspended ? `Restore @${u.username}` : `Suspend @${u.username}`}
                              className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-900"
                            >
                              {u.isSuspended ? (
                                <UserCheck className="w-3.5 h-3.5 text-emerald-600" />
                              ) : (
                                <UserX className="w-3.5 h-3.5 text-amber-600" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmAction({ type: 'delete', user: u })}
                              title="Delete account"
                              aria-label={`Delete @${u.username}`}
                              className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg border border-zinc-200 dark:border-zinc-800 hover:bg-rose-50 dark:hover:bg-rose-950/30 text-rose-600 dark:text-rose-400"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {totalPages > 1 && (
              <div className="px-5 py-3.5 border-t border-zinc-200 dark:border-zinc-800 flex items-center justify-between text-xs text-zinc-500">
                <span className="font-mono tabular-nums">
                  Showing {(safePage - 1) * PAGE_SIZE + 1}–{Math.min(safePage * PAGE_SIZE, users.length)} of {users.length}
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

      {/* Create User Modal */}
      {createOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setCreateOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-2xl bg-white dark:bg-[#0B0B0D] border border-zinc-200 dark:border-zinc-800 p-6 shadow-2xl space-y-5 max-h-[92vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between pb-3 border-b border-zinc-200 dark:border-zinc-800">
              <h2 className="font-display text-lg font-bold">Create User Account</h2>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-900"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateUser} className="space-y-4">
              <div className="flex items-center gap-4">
                <Avatar src={newAvatarUrl} name={newDisplayName || 'New User'} size="md" />
                <button
                  type="button"
                  onClick={() => createAvatarRef.current?.click()}
                  className="px-3.5 py-2 rounded-xl border border-zinc-300 dark:border-zinc-700 text-xs font-semibold flex items-center gap-2"
                >
                  <Camera className="w-3.5 h-3.5" />
                  <span>Upload Avatar</span>
                </button>
                <input
                  ref={createAvatarRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => void handleAvatarUpload(e.target.files?.[0], 'create')}
                  className="hidden"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium mb-1">Username</label>
                  <input
                    type="text"
                    required
                    value={newUsername}
                    onChange={(e) =>
                      setNewUsername(e.target.value.toLowerCase().replace(/[^a-z0-9._]/g, ''))
                    }
                    placeholder="studio.k"
                    className="w-full h-10 px-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-transparent text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Display Name</label>
                  <input
                    type="text"
                    required
                    value={newDisplayName}
                    onChange={(e) => setNewDisplayName(e.target.value)}
                    placeholder="Klara Studio"
                    className="w-full h-10 px-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-transparent text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium mb-1">Email</label>
                  <input
                    type="email"
                    required
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                    placeholder="klara@bloop.gallery"
                    className="w-full h-10 px-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-transparent text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Initial Password</label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Min 6 characters"
                    className="w-full h-10 px-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-transparent text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium mb-1">Location</label>
                <input
                  type="text"
                  value={newLocation}
                  onChange={(e) => setNewLocation(e.target.value)}
                  placeholder="Vienna"
                  className="w-full h-10 px-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-transparent text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium mb-1">Bio</label>
                <textarea
                  rows={2}
                  maxLength={200}
                  value={newBio}
                  onChange={(e) => setNewBio(e.target.value)}
                  className="w-full p-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-transparent text-sm resize-none"
                />
              </div>

              <label className="flex items-center gap-2.5 text-sm cursor-pointer">
                <input
                  type="checkbox"
                  checked={newVerified}
                  onChange={(e) => setNewVerified(e.target.checked)}
                  className="accent-zinc-950 dark:accent-white"
                />
                <span>Grant verified badge immediately</span>
              </label>

              <div className="flex justify-end gap-2 pt-2 border-t border-zinc-200 dark:border-zinc-800">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold border border-zinc-200 dark:border-zinc-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="px-5 py-2 rounded-xl bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 text-xs font-semibold disabled:opacity-50"
                >
                  {busy ? 'Creating...' : 'Create User'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit User Modal */}
      {editingUser && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setEditingUser(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-2xl bg-white dark:bg-[#0B0B0D] border border-zinc-200 dark:border-zinc-800 p-6 shadow-2xl space-y-5 max-h-[92vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between pb-3 border-b border-zinc-200 dark:border-zinc-800">
              <h2 className="font-display text-lg font-bold">Edit @{editingUser.username}</h2>
              <button
                type="button"
                onClick={() => setEditingUser(null)}
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-900"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="space-y-4">
              <div className="flex items-center gap-4">
                <Avatar src={editAvatarUrl} name={editDisplayName} size="md" />
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => editAvatarRef.current?.click()}
                    className="px-3.5 py-2 rounded-xl border border-zinc-300 dark:border-zinc-700 text-xs font-semibold flex items-center gap-2"
                  >
                    <Camera className="w-3.5 h-3.5" />
                    <span>Change Photo</span>
                  </button>
                  {editAvatarUrl && (
                    <button
                      type="button"
                      onClick={() => setEditAvatarUrl(null)}
                      className="px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 text-xs"
                    >
                      Remove
                    </button>
                  )}
                </div>
                <input
                  ref={editAvatarRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => void handleAvatarUpload(e.target.files?.[0], 'edit')}
                  className="hidden"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium mb-1">Username</label>
                  <input
                    type="text"
                    required
                    value={editUsername}
                    onChange={(e) =>
                      setEditUsername(e.target.value.toLowerCase().replace(/[^a-z0-9._]/g, ''))
                    }
                    className="w-full h-10 px-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-transparent text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Display Name</label>
                  <input
                    type="text"
                    required
                    value={editDisplayName}
                    onChange={(e) => setEditDisplayName(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-transparent text-sm"
                  />
                </div>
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

              <div>
                <label className="block text-xs font-medium mb-1">Bio</label>
                <textarea
                  rows={3}
                  maxLength={200}
                  value={editBio}
                  onChange={(e) => setEditBio(e.target.value)}
                  className="w-full p-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-transparent text-sm resize-none"
                />
              </div>

              <label className="flex items-center gap-2.5 text-sm cursor-pointer">
                <input
                  type="checkbox"
                  checked={editPrivate}
                  onChange={(e) => setEditPrivate(e.target.checked)}
                  className="accent-zinc-950 dark:accent-white"
                />
                <span>Private account</span>
              </label>

              <div className="flex justify-end gap-2 pt-2 border-t border-zinc-200 dark:border-zinc-800">
                <button
                  type="button"
                  onClick={() => setEditingUser(null)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold border border-zinc-200 dark:border-zinc-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="px-5 py-2 rounded-xl bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 text-xs font-semibold disabled:opacity-50"
                >
                  {busy ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Confirmation Dialog for Suspend / Delete */}
      {confirmAction && (
        <ConfirmDialog
          title={
            confirmAction.type === 'delete'
              ? `Delete @${confirmAction.user.username}?`
              : `Suspend @${confirmAction.user.username}?`
          }
          description={
            confirmAction.type === 'delete'
              ? 'This permanently removes the account, all posts, comments, likes, and follow connections. This action cannot be undone.'
              : 'Suspended accounts cannot sign in and their posts are hidden from public feeds until restored.'
          }
          confirmLabel={confirmAction.type === 'delete' ? 'Delete Account' : 'Suspend Account'}
          busy={busy}
          onConfirm={() => void executeConfirmAction()}
          onCancel={() => setConfirmAction(null)}
        />
      )}

      {users.some((u) => u.isSuspended) && (
        <div className="flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
          <ShieldAlert className="w-3.5 h-3.5" />
          <span>Suspended accounts remain hidden from standard BLOOP feeds until restored.</span>
        </div>
      )}
    </div>
  );
}
