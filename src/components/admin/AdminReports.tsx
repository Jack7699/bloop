import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Flag, ShieldBan, Trash2, X } from 'lucide-react';
import { api, timeAgo } from '../../lib/api';
import type { ReportItem } from '../../types/bloop';
import { ConfirmDialog } from '../ConfirmDialog';

export function AdminReports({
  onNotify,
}: {
  onNotify: (text: string, tone?: 'neutral' | 'error') => void;
}) {
  const [reports, setReports] = useState<ReportItem[]>([]);
  const [filter, setFilter] = useState<'open' | 'all' | 'action_taken' | 'dismissed'>('open');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [reviewing, setReviewing] = useState<ReportItem | null>(null);
  const [resolutionNote, setResolutionNote] = useState('');
  const [confirmAction, setConfirmAction] = useState<{
    report: ReportItem;
    action: 'dismiss' | 'remove_post' | 'suspend_user';
  } | null>(null);
  const [busy, setBusy] = useState(false);

  const loadReports = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.getReports();
      setReports(res.reports);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load reports.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadReports();
  }, [loadReports]);

  const filtered = reports.filter((r) => (filter === 'all' ? true : r.status === filter));

  async function executeAction() {
    if (!confirmAction) return;
    setBusy(true);
    try {
      const res = await api.moderateReport(
        confirmAction.report.id,
        confirmAction.action,
        resolutionNote
      );
      setReports((prev) => prev.map((r) => (r.id === res.report.id ? res.report : r)));
      setConfirmAction(null);
      setReviewing(null);
      setResolutionNote('');
      onNotify('Report moderation decision recorded.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Moderation action failed.', 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">Reports & Moderation</h1>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
            Review reported content, resolve or reject claims, and log moderation decisions
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800">
          {(
            [
              { id: 'open', label: 'Open' },
              { id: 'action_taken', label: 'Resolved' },
              { id: 'dismissed', label: 'Rejected' },
              { id: 'all', label: 'All' },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                filter === f.id
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-zinc-600 dark:text-zinc-400'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#08080A] overflow-hidden">
        {loading && reports.length === 0 ? (
          <div className="p-6 space-y-3 animate-pulse">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-16 rounded-xl bg-zinc-100 dark:bg-zinc-900" />
            ))}
          </div>
        ) : error ? (
          <div className="p-8 text-center text-sm text-zinc-500">{error}</div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center space-y-2">
            <Flag className="w-7 h-7 mx-auto text-zinc-400" />
            <p className="text-sm font-medium">No reports in this queue</p>
            <p className="text-xs text-zinc-500">
              Submitted user and post reports will appear here for review.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-zinc-200 dark:divide-zinc-800/80">
            {filtered.map((report) => (
              <div
                key={report.id}
                className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                <div className="flex items-start gap-3.5 min-w-0">
                  {report.targetImageUrl && (
                    <img
                      src={report.targetImageUrl}
                      alt={report.targetSummary}
                      referrerPolicy="no-referrer"
                      className="w-12 h-12 rounded-xl object-cover border border-zinc-200 dark:border-zinc-800 shrink-0"
                    />
                  )}
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-500">
                      <span className="font-semibold text-zinc-950 dark:text-white capitalize">
                        {report.targetType} report
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>by @{report.reporterUsername}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{timeAgo(report.createdAt)}</span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={`font-mono font-semibold ${
                          report.status === 'open'
                            ? 'text-amber-600 dark:text-amber-400'
                            : report.status === 'action_taken'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-zinc-500'
                        }`}
                      >
                        {report.status === 'open'
                          ? 'Open'
                          : report.status === 'action_taken'
                          ? 'Resolved'
                          : 'Rejected'}
                      </span>
                    </div>
                    <div className="text-sm font-medium truncate">{report.targetSummary}</div>
                    <div className="text-xs text-zinc-600 dark:text-zinc-400">
                      Reason: {report.reason}
                    </div>
                    {report.details && (
                      <p className="text-xs text-zinc-500 italic">"{report.details}"</p>
                    )}
                    {report.resolutionNote && (
                      <p className="text-xs text-zinc-500 font-mono">
                        Resolution: {report.resolutionNote}
                        {report.resolvedBy ? ` (@${report.resolvedBy})` : ''}
                      </p>
                    )}
                  </div>
                </div>

                {report.status === 'open' && (
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setReviewing(report);
                        setResolutionNote('');
                      }}
                      className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold"
                    >
                      Review Report
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Review Drawer / Modal */}
      {reviewing && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setReviewing(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-2xl bg-white dark:bg-[#0B0B0D] border border-zinc-200 dark:border-zinc-800 p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between pb-3 border-b border-zinc-200 dark:border-zinc-800">
              <h2 className="font-display text-base font-bold">Review Report</h2>
              <button
                type="button"
                onClick={() => setReviewing(null)}
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-900"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2 text-sm">
              <div className="font-semibold">{reviewing.targetSummary}</div>
              <div className="text-xs text-zinc-500">
                Reported by @{reviewing.reporterUsername} for: {reviewing.reason}
              </div>
              {reviewing.details && (
                <p className="p-3 rounded-xl bg-zinc-50 dark:bg-zinc-900 text-xs text-zinc-600 dark:text-zinc-300">
                  {reviewing.details}
                </p>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium mb-1.5">
                Moderation Note (recorded in audit log)
              </label>
              <textarea
                rows={2}
                maxLength={240}
                value={resolutionNote}
                onChange={(e) => setResolutionNote(e.target.value)}
                placeholder="Document decision rationale..."
                className="w-full p-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-transparent text-sm resize-none"
              />
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-zinc-200 dark:border-zinc-800">
              <button
                type="button"
                onClick={() => setConfirmAction({ report: reviewing, action: 'dismiss' })}
                className="px-3.5 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Reject / Dismiss</span>
              </button>
              {reviewing.targetType === 'post' && (
                <button
                  type="button"
                  onClick={() => setConfirmAction({ report: reviewing, action: 'remove_post' })}
                  className="px-3.5 py-2 rounded-xl bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Resolve & Remove Post</span>
                </button>
              )}
              {reviewing.targetType === 'user' && (
                <button
                  type="button"
                  onClick={() => setConfirmAction({ report: reviewing, action: 'suspend_user' })}
                  className="px-3.5 py-2 rounded-xl bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <ShieldBan className="w-3.5 h-3.5" />
                  <span>Resolve & Suspend User</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {confirmAction && (
        <ConfirmDialog
          title={
            confirmAction.action === 'dismiss'
              ? 'Reject this report?'
              : confirmAction.action === 'remove_post'
              ? 'Remove reported post?'
              : 'Suspend reported account?'
          }
          description={
            confirmAction.action === 'dismiss'
              ? 'The report will be marked as dismissed and no content will be removed.'
              : confirmAction.action === 'remove_post'
              ? 'The reported post will be permanently deleted and the author notified.'
              : 'The reported user will be suspended and hidden from public feeds.'
          }
          confirmLabel="Confirm Action"
          busy={busy}
          onConfirm={() => void executeAction()}
          onCancel={() => setConfirmAction(null)}
        />
      )}
    </div>
  );
}
