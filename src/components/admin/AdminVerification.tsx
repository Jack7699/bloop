import React, { useCallback, useEffect, useState } from 'react';
import { BadgeCheck, ChevronLeft, ChevronRight, Search, ShieldOff, X } from 'lucide-react';
import { api } from '../../lib/api';
import type { AuthUser } from '../../types/bloop';
import { Avatar } from '../Avatar';
import { ConfirmDialog } from '../ConfirmDialog';
import { VerifiedBadge } from '../VerifiedBadge';

const PAGE_SIZE = 20;

export function AdminVerification({
  onNotify,
}: {
  onNotify: (text: string, tone?: 'neutral' | 'error') => void;
}) {
  const [users, setUsers] = useState<AuthUser[]>([]);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'all' | 'verified' | 'unverified'>('all');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [grantTarget, setGrantTarget] = useState<AuthUser | null>(null);
  const [note, setNote] = useState('');
  const [revokeTarget, setRevokeTarget] = useState<AuthUser | null>(null);
  const [busy, setBusy] = useState(false);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.admin.getUsers(query, 'all', 'followers');
      setUsers(res.users);
      setPage(1);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load verification records.');
    } finally {
      setLoading(false);
    }
  }, [query]);

  useEffect(() => {
    const t = setTimeout(() => void loadUsers(), 160);
    return () => clearTimeout(t);
  }, [loadUsers]);

  const filtered = users.filter((u) => {
    if (filter === 'verified') return u.isVerified;
    if (filter === 'unverified') return !u.isVerified;
    return true;
  });

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginated = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  async function handleGrantSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!grantTarget) return;
    setBusy(true);
    try {
      await api.admin.setVerification(grantTarget.id, {
        isVerified: true,
        verificationNote: note.trim() || 'Verified by BLOOP administration',
      });
      onNotify(`Granted verification badge to @${grantTarget.username}.`);
      setGrantTarget(null);
      setNote('');
      void loadUsers();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to verify user.', 'error');
    } finally {
      setBusy(false);
    }
  }

  async function handleRevoke() {
    if (!revokeTarget) return;
    setBusy(true);
    try {
      await api.admin.setVerification(revokeTarget.id, {
        isVerified: false,
        verificationNote: '',
      });
      onNotify(`Removed verification badge from @${revokeTarget.username}.`);
      setRevokeTarget(null);
      void loadUsers();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to remove badge.', 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight">Verification Manager</h1>
        <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
          Grant or revoke verified badges, attach internal verification notes, and track verification dates
        </p>
      </div>

      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter accounts..."
            className="w-full h-10 pl-10 pr-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#08080A] text-sm"
          />
        </div>

        <div className="flex items-center gap-1 p-1 rounded-xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800">
          {(['all', 'verified', 'unverified'] as const).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => {
                setFilter(f);
                setPage(1);
              }}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-medium capitalize transition-colors ${
                filter === f
                  ? 'bg-sky-600 text-white shadow-sm'
                  : 'text-zinc-600 dark:text-zinc-400'
              }`}
            >
              {f}
            </button>
          ))}
        </div>
      </div>

      <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#08080A] overflow-hidden">
        {loading && users.length === 0 ? (
          <div className="p-6 space-y-3 animate-pulse">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-12 rounded-xl bg-zinc-100 dark:bg-zinc-900" />
            ))}
          </div>
        ) : error ? (
          <div className="p-8 text-center text-sm text-zinc-500">{error}</div>
        ) : filtered.length === 0 ? (
          <div className="p-10 text-center text-sm text-zinc-500">
            No accounts match this verification filter.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-zinc-200 dark:border-zinc-800 text-xs text-zinc-500">
                  <th className="text-left font-medium px-5 py-3.5">Creator</th>
                  <th className="text-left font-medium px-4 py-3.5">Status</th>
                  <th className="text-left font-medium px-4 py-3.5">Verification Note</th>
                  <th className="text-left font-medium px-4 py-3.5">Verified Date</th>
                  <th className="text-right font-medium px-5 py-3.5">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800/80">
                {paginated.map((u) => (
                  <tr key={u.id} className="hover:bg-zinc-50 dark:hover:bg-zinc-900/40">
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-3">
                        <Avatar src={u.avatarUrl} name={u.displayName} size="sm" />
                        <div>
                          <div className="flex items-center gap-1.5 font-semibold">
                            <span>@{u.username}</span>
                            <VerifiedBadge verified={u.isVerified} />
                          </div>
                          <div className="text-xs text-zinc-500">
                            {u.displayName} · <span className="font-mono tabular-nums">{u.followersCount.toLocaleString()}</span> followers
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-xs">
                      <span
                        className={
                          u.isVerified
                            ? 'font-semibold text-sky-600 dark:text-sky-400'
                            : 'text-zinc-500'
                        }
                      >
                        {u.isVerified ? 'Verified' : 'Standard'}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-zinc-600 dark:text-zinc-300 max-w-xs truncate">
                      {u.verificationNote || '—'}
                    </td>
                    <td className="px-4 py-3.5 text-xs font-mono tabular-nums text-zinc-500">
                      {u.verifiedAt
                        ? new Date(u.verifiedAt).toLocaleDateString('en-US', {
                            year: 'numeric',
                            month: 'short',
                            day: 'numeric',
                          })
                        : '—'}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      {u.isVerified ? (
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setGrantTarget(u);
                              setNote(u.verificationNote);
                            }}
                            className="px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 text-xs font-medium hover:bg-zinc-100 dark:hover:bg-zinc-900"
                          >
                            Edit Note
                          </button>
                          <button
                            type="button"
                            onClick={() => setRevokeTarget(u)}
                            className="px-3 py-1.5 rounded-lg border border-rose-200 dark:border-rose-500/30 text-rose-600 dark:text-rose-400 text-xs font-semibold hover:bg-rose-50 dark:hover:bg-rose-950/30 inline-flex items-center gap-1"
                          >
                            <ShieldOff className="w-3.5 h-3.5" />
                            <span>Remove</span>
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setGrantTarget(u);
                            setNote('');
                          }}
                          className="px-3.5 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                        >
                          <BadgeCheck className="w-3.5 h-3.5" />
                          <span>Grant Badge</span>
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {totalPages > 1 && (
              <div className="px-5 py-3.5 border-t border-zinc-200 dark:border-zinc-800 flex items-center justify-between text-xs text-zinc-500">
                <span className="font-mono tabular-nums">
                  Showing {(safePage - 1) * PAGE_SIZE + 1}–{Math.min(safePage * PAGE_SIZE, filtered.length)} of {filtered.length}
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

      {/* Grant / Edit Verification Modal */}
      {grantTarget && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setGrantTarget(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl bg-white dark:bg-[#0B0B0D] border border-zinc-200 dark:border-zinc-800 p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between pb-3 border-b border-zinc-200 dark:border-zinc-800">
              <h2 className="font-display text-base font-bold">
                Verify @{grantTarget.username}
              </h2>
              <button
                type="button"
                onClick={() => setGrantTarget(null)}
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-900"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleGrantSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-medium mb-1.5">
                  Verification Note
                </label>
                <textarea
                  rows={3}
                  maxLength={200}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Identity confirmed, notable editorial creator, etc."
                  className="w-full p-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-transparent text-sm resize-none"
                />
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setGrantTarget(null)}
                  className="px-4 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="px-4 py-2 rounded-xl bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 text-xs font-semibold"
                >
                  {busy ? 'Saving...' : 'Save Verification'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {revokeTarget && (
        <ConfirmDialog
          title={`Remove badge from @${revokeTarget.username}?`}
          description="The verified checkmark will immediately disappear next to their username across BLOOP, and their verification record will be cleared."
          confirmLabel="Remove Badge"
          busy={busy}
          onConfirm={() => void handleRevoke()}
          onCancel={() => setRevokeTarget(null)}
        />
      )}
    </div>
  );
}
