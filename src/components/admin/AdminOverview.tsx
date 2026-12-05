import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  Award,
  Film,
  Flag,
  Heart,
  Image,
  Layers,
  RefreshCw,
  UserCheck,
  Users,
} from 'lucide-react';
import { api, timeAgo } from '../../lib/api';
import type { AdminOverviewData } from '../../types/bloop';
import { Avatar } from '../Avatar';
import { VerifiedBadge } from '../VerifiedBadge';
import { MonochromeChart } from './AdminCharts';

const CATEGORY_COLORS = [
  'bg-indigo-500',
  'bg-emerald-500',
  'bg-amber-500',
  'bg-rose-500',
  'bg-sky-500',
  'bg-violet-500',
];

export function AdminOverview({
  onNavigate,
}: {
  onNavigate: (
    section:
      | 'users'
      | 'engagement'
      | 'verification'
      | 'posts'
      | 'videos'
      | 'reports'
      | 'analytics'
  ) => void;
}) {
  const [data, setData] = useState<AdminOverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.admin.getOverview();
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load overview.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  if (loading && !data) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="h-28 rounded-2xl bg-zinc-100 dark:bg-zinc-900" />
          ))}
        </div>
        <div className="h-72 rounded-2xl bg-zinc-100 dark:bg-zinc-900" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="p-10 rounded-2xl border border-zinc-200 dark:border-zinc-800 text-center space-y-3">
        <p className="text-sm text-zinc-600 dark:text-zinc-400">{error || 'Unable to load dashboard.'}</p>
        <button
          type="button"
          onClick={() => void loadOverview()}
          className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold"
        >
          Retry
        </button>
      </div>
    );
  }

  const { metrics, recentLogs, growthSeries, categoryBreakdown = [], topCreators = [] } = data;
  const maxCategoryPosts = Math.max(1, ...categoryBreakdown.map((c) => c.posts));

  const kpis = [
    {
      label: 'Total Users',
      value: metrics.totalUsers,
      detail: `${metrics.verifiedUsers} verified · ${metrics.npcUsers} NPCs · ${metrics.suspendedUsers} suspended`,
      icon: Users,
      iconTone: 'bg-indigo-50 text-indigo-600 dark:bg-indigo-950/50 dark:text-indigo-400',
      onClick: () => onNavigate('users'),
    },
    {
      label: 'Total Posts',
      value: metrics.totalPosts,
      detail: `${metrics.totalPostViews.toLocaleString()} views · ${metrics.totalComments.toLocaleString()} comments`,
      icon: Image,
      iconTone: 'bg-sky-50 text-sky-600 dark:bg-sky-950/50 dark:text-sky-400',
      onClick: () => onNavigate('posts'),
    },
    {
      label: 'Total Followers',
      value: metrics.totalFollowers,
      detail: `${metrics.genuineFollowers.toLocaleString()} genuine · ${metrics.simulatedFollowers.toLocaleString()} simulated`,
      icon: UserCheck,
      iconTone: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-400',
      onClick: () => onNavigate('engagement'),
    },
    {
      label: 'Total Likes',
      value: metrics.totalLikes,
      detail: `${metrics.genuineLikes.toLocaleString()} genuine · ${metrics.simulatedLikes.toLocaleString()} simulated`,
      icon: Heart,
      iconTone: 'bg-rose-50 text-rose-600 dark:bg-rose-950/50 dark:text-rose-400',
      onClick: () => onNavigate('engagement'),
    },
    {
      label: 'Total Videos',
      value: metrics.totalVideos,
      detail: `${metrics.approvedVideos} approved · ${metrics.pendingVideos} pending`,
      icon: Film,
      iconTone: 'bg-violet-50 text-violet-600 dark:bg-violet-950/50 dark:text-violet-400',
      onClick: () => onNavigate('videos'),
    },
    {
      label: 'Open Reports',
      value: metrics.openReports,
      detail: `${metrics.totalVideoViews.toLocaleString()} total video views`,
      icon: Flag,
      iconTone: 'bg-amber-50 text-amber-600 dark:bg-amber-950/50 dark:text-amber-400',
      onClick: () => onNavigate('reports'),
    },
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">Overview</h1>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
            Real-time platform metrics, growth velocity, category distribution, and creator leaderboard
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadOverview()}
          className="px-3.5 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 text-xs font-semibold flex items-center gap-2 hover:bg-zinc-100 dark:hover:bg-zinc-900"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <button
              key={kpi.label}
              type="button"
              onClick={kpi.onClick}
              className="p-5 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#08080A] text-left hover:border-indigo-400 dark:hover:border-indigo-500/50 transition-colors space-y-3"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                  {kpi.label}
                </span>
                <span className={`w-8 h-8 rounded-lg flex items-center justify-center ${kpi.iconTone}`}>
                  <Icon className="w-4 h-4" />
                </span>
              </div>
              <div className="font-mono text-3xl font-bold tracking-tight tabular-nums">
                {kpi.value.toLocaleString()}
              </div>
              <div className="text-xs text-zinc-500 dark:text-zinc-400 font-mono tabular-nums truncate">
                {kpi.detail}
              </div>
            </button>
          );
        })}
      </div>

      {/* Growth Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <MonochromeChart
          title="User & Content Growth"
          subtitle="Weekly cumulative accounts and published posts"
          data={growthSeries}
          xKey="label"
          type="line"
          series={[
            { key: 'users', label: 'Users', color: 'indigo' },
            { key: 'posts', label: 'Posts', color: 'emerald', dashed: true },
          ]}
        />
        <MonochromeChart
          title="Weekly Engagement Activity"
          subtitle="Combined likes and comments over the last 8 weeks"
          data={growthSeries}
          xKey="label"
          type="bar"
          series={[{ key: 'engagement', label: 'Engagement', color: 'amber' }]}
        />
      </div>

      {/* Category Breakdown & Top Creators */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Category Distribution */}
        <section className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#08080A] overflow-hidden">
          <div className="px-5 py-4 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Layers className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              <h2 className="font-display text-sm font-semibold">Content by Category</h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('posts')}
              className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
            >
              Manage posts
            </button>
          </div>
          <div className="p-5 space-y-4">
            {categoryBreakdown.length === 0 ? (
              <p className="text-xs text-zinc-500 text-center py-6">No categories recorded yet.</p>
            ) : (
              categoryBreakdown.map((item, idx) => {
                const widthPct = Math.max(6, Math.round((item.posts / maxCategoryPosts) * 100));
                const barColor = CATEGORY_COLORS[idx % CATEGORY_COLORS.length];
                return (
                  <div key={item.category} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                        {item.category}
                      </span>
                      <span className="font-mono tabular-nums text-zinc-500 dark:text-zinc-400">
                        {item.posts} posts · {item.views.toLocaleString()} views · {item.likes.toLocaleString()} likes
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-zinc-100 dark:bg-zinc-900 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${barColor}`}
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>

        {/* Top Creators Leaderboard */}
        <section className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#08080A] overflow-hidden">
          <div className="px-5 py-4 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Award className="w-4 h-4 text-amber-500" />
              <h2 className="font-display text-sm font-semibold">Top Creators by Reach</h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('users')}
              className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
            >
              All creators
            </button>
          </div>
          <div className="divide-y divide-zinc-200 dark:divide-zinc-800/80">
            {topCreators.length === 0 ? (
              <p className="text-xs text-zinc-500 text-center py-8">No creators found.</p>
            ) : (
              topCreators.map((c, idx) => (
                <div
                  key={c.id}
                  className="px-5 py-3 flex items-center justify-between gap-3 text-sm"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-5 text-xs font-mono font-bold tabular-nums text-zinc-400">
                      #{idx + 1}
                    </span>
                    <Avatar src={c.avatarUrl} name={c.displayName} size="xs" />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1 font-semibold truncate">
                        <span className="truncate">@{c.username}</span>
                        <VerifiedBadge verified={c.isVerified} className="w-3.5 h-3.5" />
                        {c.isNpc && (
                          <span className="text-[10px] font-mono text-violet-600 dark:text-violet-400">
                            · NPC
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-zinc-500 truncate">
                        {c.displayName} · {c.postsCount} posts
                      </div>
                    </div>
                  </div>

                  <div className="text-right font-mono text-xs tabular-nums shrink-0">
                    <div className="font-semibold text-zinc-950 dark:text-white">
                      {c.followersCount.toLocaleString()} followers
                    </div>
                    <div className="text-zinc-500">{c.totalViews.toLocaleString()} views</div>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>
      </div>

      {/* Recent Activity */}
      <section className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#08080A] overflow-hidden">
        <div className="px-5 py-4 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Activity className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <h2 className="font-display text-sm font-semibold">Recent Administrative Activity</h2>
          </div>
          <span className="text-xs font-mono text-zinc-400 tabular-nums">
            {recentLogs.length} entries
          </span>
        </div>

        {recentLogs.length === 0 ? (
          <p className="p-8 text-center text-sm text-zinc-500 dark:text-zinc-400">
            No administrative actions recorded yet.
          </p>
        ) : (
          <div className="divide-y divide-zinc-200 dark:divide-zinc-800/80">
            {recentLogs.map((log) => (
              <div
                key={log.id}
                className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-indigo-600 dark:text-indigo-400">
                      @{log.adminUsername}
                    </span>
                    <span className="text-zinc-600 dark:text-zinc-300">{log.action}</span>
                    <span className="font-mono text-xs text-zinc-500 dark:text-zinc-400">
                      · {log.targetSummary}
                    </span>
                  </div>
                  {log.details && (
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 truncate">
                      {log.details}
                    </p>
                  )}
                </div>
                <span className="text-xs font-mono tabular-nums text-zinc-400 shrink-0">
                  {timeAgo(log.createdAt)}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
