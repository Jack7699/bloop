import { useState } from 'react';
import {
  ArrowLeft,
  BadgeCheck,
  BarChart3,
  Film,
  Flag,
  Image,
  LayoutDashboard,
  Menu,
  Moon,
  Settings,
  Sun,
  TrendingUp,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { Avatar } from '../Avatar';
import { VerifiedBadge } from '../VerifiedBadge';
import { AdminOverview } from './AdminOverview';
import { AdminUsers } from './AdminUsers';
import { AdminEngagement } from './AdminEngagement';
import { AdminVerification } from './AdminVerification';
import { AdminPosts } from './AdminPosts';
import { AdminVideos } from './AdminVideos';
import { AdminReports } from './AdminReports';
import { AdminAnalytics } from './AdminAnalytics';
import { AdminSettings } from './AdminSettings';

export type AdminSection =
  | 'overview'
  | 'users'
  | 'engagement'
  | 'verification'
  | 'posts'
  | 'videos'
  | 'reports'
  | 'analytics'
  | 'settings';

const NAV_ITEMS: { id: AdminSection; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'users', label: 'User Management', icon: Users },
  { id: 'engagement', label: 'Engagement Manager', icon: TrendingUp },
  { id: 'verification', label: 'Verification Manager', icon: BadgeCheck },
  { id: 'posts', label: 'Posts & Media', icon: Image },
  { id: 'videos', label: 'Video Manager', icon: Film },
  { id: 'reports', label: 'Reports', icon: Flag },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  { id: 'settings', label: 'Settings', icon: Settings },
];

interface AdminLayoutProps {
  onExitAdmin: () => void;
  onViewProfile: (username: string) => void;
  onNotify: (text: string, tone?: 'neutral' | 'error') => void;
}

export function AdminLayout({ onExitAdmin, onViewProfile, onNotify }: AdminLayoutProps) {
  const { user, platform, theme, setTheme } = useAuth();
  const [section, setSection] = useState<AdminSection>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  if (!user || !user.isAdmin) return null;

  const activeItem = NAV_ITEMS.find((n) => n.id === section) ?? NAV_ITEMS[0];

  const sidebarContent = (
    <div className="flex flex-col justify-between h-full px-4 py-6">
      <div className="space-y-6">
        <div className="px-2 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white font-display font-bold text-sm flex items-center justify-center shrink-0">
              {platform.logoText.slice(0, 1)}
            </span>
            <div>
              <div className="font-display text-base font-bold tracking-tight">
                {platform.logoText} Admin
              </div>
              <div className="text-[11px] text-indigo-600 dark:text-indigo-400 font-medium">
                Control Console
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="lg:hidden min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-900"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <nav aria-label="Admin sidebar" className="space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setSection(item.id);
                  setMobileMenuOpen(false);
                }}
                className={`w-full min-h-[40px] px-3 rounded-xl flex items-center gap-3 text-sm transition-colors ${
                  active
                    ? 'bg-indigo-600 text-white dark:bg-indigo-500 font-semibold shadow-sm'
                    : 'text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-900'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      <div className="pt-4 border-t border-zinc-200 dark:border-zinc-800 space-y-2">
        <button
          type="button"
          onClick={onExitAdmin}
          className="w-full min-h-[40px] px-3 rounded-xl border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-900 text-xs font-semibold flex items-center gap-2.5"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to {platform.platformName}</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-[#050505] text-zinc-950 dark:text-zinc-50 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 fixed inset-y-0 left-0 z-30 bg-white dark:bg-[#08080A] border-r border-zinc-200 dark:border-zinc-800">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex"
          onClick={() => setMobileMenuOpen(false)}
        >
          <aside
            onClick={(e) => e.stopPropagation()}
            className="w-72 bg-white dark:bg-[#08080A] border-r border-zinc-200 dark:border-zinc-800 h-full"
          >
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Top Bar Contract */}
        <header className="sticky top-0 z-20 h-14 px-4 sm:px-8 bg-white/95 dark:bg-[#08080A]/95 backdrop-blur-md border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open admin menu"
              className="lg:hidden min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-900"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400 truncate">
              <span className="font-semibold text-zinc-950 dark:text-white">{platform.platformName} Admin</span>
              <span aria-hidden="true">/</span>
              <span className="truncate">{activeItem.label}</span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}
              aria-label="Toggle theme"
              className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-900"
            >
              {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </button>

            <div className="hidden sm:flex items-center gap-2 pl-2 border-l border-zinc-200 dark:border-zinc-800">
              <Avatar src={user.avatarUrl} name={user.displayName} size="xs" />
              <span className="text-xs font-semibold">@{user.username}</span>
              <VerifiedBadge verified={user.isVerified} className="w-3.5 h-3.5" />
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-8 max-w-7xl w-full mx-auto">
          {section === 'overview' && <AdminOverview onNavigate={setSection} />}
          {section === 'users' && (
            <AdminUsers onViewProfile={onViewProfile} onNotify={onNotify} />
          )}
          {section === 'engagement' && <AdminEngagement onNotify={onNotify} />}
          {section === 'verification' && <AdminVerification onNotify={onNotify} />}
          {section === 'posts' && <AdminPosts onNotify={onNotify} />}
          {section === 'videos' && <AdminVideos onNotify={onNotify} />}
          {section === 'reports' && <AdminReports onNotify={onNotify} />}
          {section === 'analytics' && <AdminAnalytics />}
          {section === 'settings' && <AdminSettings onNotify={onNotify} />}
        </main>
      </div>
    </div>
  );
}
