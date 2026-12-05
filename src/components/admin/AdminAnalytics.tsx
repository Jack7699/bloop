import { useCallback, useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { api } from '../../lib/api';
import type { AdminAnalyticsData } from '../../types/bloop';
import { MonochromeChart } from './AdminCharts';

export function AdminAnalytics() {
  const [granularity, setGranularity] = useState<'daily' | 'weekly' | 'monthly'>('weekly');
  const [data, setData] = useState<AdminAnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.admin.getAnalytics(granularity);
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load analytics.');
    } finally {
      setLoading(false);
    }
  }, [granularity]);

  useEffect(() => {
    void loadAnalytics();
  }, [loadAnalytics]);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">Analytics</h1>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
            Daily, weekly, and monthly trends across users, posts, engagement, and videos
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1 p-1 rounded-xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800">
            {(['daily', 'weekly', 'monthly'] as const).map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => setGranularity(g)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold capitalize transition-colors ${
                  granularity === g
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white'
                }`}
              >
                {g}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => void loadAnalytics()}
            aria-label="Refresh analytics"
            className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-900"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {loading && !data ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 animate-pulse">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-64 rounded-2xl bg-zinc-100 dark:bg-zinc-900" />
          ))}
        </div>
      ) : error || !data ? (
        <div className="p-10 rounded-2xl border border-zinc-200 dark:border-zinc-800 text-center space-y-3">
          <p className="text-sm text-zinc-600 dark:text-zinc-400">{error || 'No analytics data.'}</p>
          <button
            type="button"
            onClick={() => void loadAnalytics()}
            className="px-4 py-2 rounded-xl bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 text-xs font-semibold"
          >
            Retry
          </button>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <MonochromeChart
              title="User Growth"
              subtitle={`Cumulative registered users (${granularity})`}
              data={data.series as unknown as Record<string, string | number>[]}
              xKey="label"
              type="line"
              series={[{ key: 'users', label: 'Total Users', color: 'indigo' }]}
            />
            <MonochromeChart
              title="Post Performance"
              subtitle={`Published posts per ${granularity === 'daily' ? 'day' : granularity === 'weekly' ? 'week' : 'month'}`}
              data={data.series as unknown as Record<string, string | number>[]}
              xKey="label"
              type="bar"
              series={[{ key: 'posts', label: 'Posts Published', color: 'sky' }]}
            />
            <MonochromeChart
              title="Likes & Comments"
              subtitle="Combined reaction and discussion volume"
              data={data.series as unknown as Record<string, string | number>[]}
              xKey="label"
              type="bar"
              series={[
                { key: 'likes', label: 'Likes', color: 'rose' },
                { key: 'comments', label: 'Comments', color: 'amber' },
              ]}
            />
            <MonochromeChart
              title="Follower Growth & Reach Views"
              subtitle="Genuine vs simulated followers alongside post & video views"
              data={data.series as unknown as Record<string, string | number>[]}
              xKey="label"
              type="line"
              series={[
                { key: 'genuineFollowers', label: 'Genuine Followers', color: 'emerald' },
                { key: 'simulatedFollowers', label: 'Simulated', color: 'indigo', dashed: true },
                { key: 'postViews', label: 'Post Views', color: 'sky' },
                { key: 'videoViews', label: 'Video Views', color: 'violet' },
              ]}
            />
          </div>

          {/* Performance Tables */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#08080A] overflow-hidden">
              <div className="px-5 py-4 border-b border-zinc-200 dark:border-zinc-800">
                <h2 className="font-display text-sm font-semibold">Top Performing Posts</h2>
              </div>
              {data.topPosts.length === 0 ? (
                <p className="p-8 text-center text-xs text-zinc-500">No posts recorded.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-zinc-200 dark:border-zinc-800 text-xs text-zinc-500">
                        <th className="text-left font-medium px-5 py-3">Post</th>
                        <th className="text-right font-medium px-3 py-3">Views</th>
                        <th className="text-right font-medium px-3 py-3">Likes</th>
                        <th className="text-right font-medium px-5 py-3">Comments</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800/80">
                      {data.topPosts.map((p) => (
                        <tr key={p.id} className="hover:bg-zinc-50 dark:hover:bg-zinc-900/40">
                          <td className="px-5 py-3">
                            <div className="flex items-center gap-3 min-w-0">
                              <img
                                src={p.imageUrl}
                                alt={p.category}
                                referrerPolicy="no-referrer"
                                className="w-9 h-9 rounded-lg object-cover border border-zinc-200 dark:border-zinc-800 shrink-0"
                              />
                              <div className="min-w-0">
                                <div className="font-medium truncate max-w-[180px]">
                                  @{p.author.username}
                                </div>
                                <div className="text-xs text-zinc-500 truncate max-w-[180px]">
                                  {p.caption || p.category}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="px-3 py-3 text-right font-mono tabular-nums">
                            {p.viewsCount.toLocaleString()}
                          </td>
                          <td className="px-3 py-3 text-right font-mono tabular-nums text-zinc-500">
                            {p.likesCount.toLocaleString()}
                          </td>
                          <td className="px-5 py-3 text-right font-mono tabular-nums">
                            {p.commentsCount.toLocaleString()}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#08080A] overflow-hidden">
              <div className="px-5 py-4 border-b border-zinc-200 dark:border-zinc-800">
                <h2 className="font-display text-sm font-semibold">Video Views Performance</h2>
              </div>
              {data.topVideos.length === 0 ? (
                <p className="p-8 text-center text-xs text-zinc-500">No videos recorded.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-zinc-200 dark:border-zinc-800 text-xs text-zinc-500">
                        <th className="text-left font-medium px-5 py-3">Video</th>
                        <th className="text-left font-medium px-4 py-3">Status</th>
                        <th className="text-right font-medium px-5 py-3">Views</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800/80">
                      {data.topVideos.map((v) => (
                        <tr key={v.id} className="hover:bg-zinc-50 dark:hover:bg-zinc-900/40">
                          <td className="px-5 py-3">
                            <div className="font-medium truncate max-w-[220px]">{v.title}</div>
                            <div className="text-xs text-zinc-500">{v.category}</div>
                          </td>
                          <td className="px-4 py-3 text-xs capitalize text-zinc-600 dark:text-zinc-300">
                            {v.status}
                          </td>
                          <td className="px-5 py-3 text-right font-mono tabular-nums">
                            {v.viewsCount.toLocaleString()}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
