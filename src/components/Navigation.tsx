import {
  Bell,
  Compass,
  Home,
  Moon,
  PlusSquare,
  Search,
  Settings,
  Shield,
  Sun,
  User,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Avatar } from './Avatar';
import { VerifiedBadge } from './VerifiedBadge';

export type NavTab = 'home' | 'explore' | 'search' | 'notifications' | 'profile' | 'settings';

interface NavigationProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  onOpenCreate: () => void;
  onOpenAdmin: () => void;
}

export function Navigation({
  activeTab,
  onSelectTab,
  onOpenCreate,
  onOpenAdmin,
}: NavigationProps) {
  const { user, platform, unreadCount, theme, setTheme } = useAuth();

  if (!user) return null;

  const desktopItems: { id: NavTab; label: string; icon: typeof Home; badge?: number }[] = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'explore', label: 'Explore', icon: Compass },
    { id: 'search', label: 'Search', icon: Search },
    { id: 'notifications', label: 'Notifications', icon: Bell, badge: unreadCount },
    { id: 'profile', label: 'Profile', icon: User },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  return (
    <>
      {/* Desktop Left Navigation Rail */}
      <aside className="hidden md:flex md:w-20 xl:w-64 flex-col justify-between fixed inset-y-0 left-0 z-30 bg-white dark:bg-[#050505] border-r border-zinc-200 dark:border-zinc-800/80 px-3 xl:px-5 py-6">
        <div className="space-y-8">
          <button
            type="button"
            onClick={() => onSelectTab('home')}
            className="w-full flex items-center justify-center xl:justify-start gap-2.5 px-2"
          >
            {platform.logoUrl ? (
              <img
                src={platform.logoUrl}
                alt={platform.platformName}
                referrerPolicy="no-referrer"
                className="w-7 h-7 rounded-lg object-cover border border-zinc-200 dark:border-zinc-800 shrink-0"
              />
            ) : (
              <span className="w-7 h-7 rounded-lg bg-gradient-to-br from-indigo-500 to-violet-600 text-white font-display font-bold text-sm flex items-center justify-center shrink-0">
                {platform.logoText.slice(0, 1)}
              </span>
            )}
            <span className="font-display text-2xl font-bold tracking-tight hidden xl:inline truncate">
              {platform.logoText}
            </span>
          </button>

          <nav className="space-y-1.5" aria-label="Primary navigation">
            {desktopItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  className={`w-full min-h-[44px] px-3 rounded-xl flex items-center justify-center xl:justify-between transition-colors ${
                    isActive
                      ? 'bg-indigo-600 text-white dark:bg-indigo-500 dark:text-white font-semibold shadow-sm'
                      : 'text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-900'
                  }`}
                >
                  <span className="flex items-center gap-3.5">
                    <Icon className="w-5 h-5 shrink-0" strokeWidth={isActive ? 2.4 : 1.9} />
                    <span className="hidden xl:inline text-sm whitespace-nowrap">{item.label}</span>
                  </span>
                  {typeof item.badge === 'number' && item.badge > 0 && (
                    <span
                      className={`hidden xl:inline font-mono text-xs tabular-nums px-1.5 py-0.5 rounded-md ${
                        isActive
                          ? 'bg-white/20 text-white'
                          : 'bg-rose-500/10 text-rose-600 dark:text-rose-400 font-semibold'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}

            <button
              type="button"
              onClick={onOpenCreate}
              className="w-full min-h-[44px] px-3 rounded-xl flex items-center justify-center xl:justify-start gap-3.5 border border-indigo-200 dark:border-indigo-500/30 bg-indigo-50/70 dark:bg-indigo-950/30 hover:border-indigo-500 dark:hover:border-indigo-400 text-indigo-700 dark:text-indigo-300 transition-colors mt-3"
            >
              <PlusSquare className="w-5 h-5 shrink-0" strokeWidth={2} />
              <span className="hidden xl:inline text-sm font-semibold whitespace-nowrap">
                Create Post
              </span>
            </button>

            {user.isAdmin && (
              <button
                type="button"
                onClick={onOpenAdmin}
                className="w-full min-h-[44px] px-3 rounded-xl flex items-center justify-center xl:justify-start gap-3.5 bg-violet-50/80 dark:bg-violet-950/30 border border-violet-200 dark:border-violet-500/30 hover:border-violet-500 text-violet-800 dark:text-violet-300 transition-colors"
              >
                <Shield className="w-5 h-5 shrink-0" strokeWidth={2} />
                <span className="hidden xl:inline text-sm font-semibold whitespace-nowrap">
                  Admin Panel
                </span>
              </button>
            )}
          </nav>
        </div>

        <div className="space-y-3 pt-4 border-t border-zinc-200 dark:border-zinc-800/80">
          <button
            type="button"
            onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}
            className="w-full min-h-[44px] px-3 rounded-xl flex items-center justify-center xl:justify-start gap-3.5 text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-900 transition-colors"
          >
            {theme === 'light' ? <Moon className="w-5 h-5 shrink-0" /> : <Sun className="w-5 h-5 shrink-0" />}
            <span className="hidden xl:inline text-sm whitespace-nowrap">
              {theme === 'light' ? 'Dark mode' : 'Light mode'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onSelectTab('profile')}
            className="w-full p-2 rounded-xl flex items-center justify-center xl:justify-start gap-3 hover:bg-zinc-100 dark:hover:bg-zinc-900 transition-colors"
          >
            <Avatar src={user.avatarUrl} name={user.displayName} size="sm" />
            <div className="hidden xl:block text-left min-w-0">
              <div className="text-sm font-semibold truncate">{user.displayName}</div>
              <div className="flex items-center gap-1 text-xs text-zinc-500 dark:text-zinc-400 truncate">
                <span className="truncate">@{user.username}</span>
                <VerifiedBadge verified={user.isVerified} className="w-3 h-3" />
              </div>
            </div>
          </button>
        </div>
      </aside>

      {/* Mobile Compact Sticky Top Bar (52px) */}
      <header className="md:hidden sticky top-0 z-30 h-[52px] px-4 bg-white/95 dark:bg-[#050505]/95 backdrop-blur-md border-b border-zinc-200 dark:border-zinc-800/80 flex items-center justify-between">
        <button
          type="button"
          onClick={() => onSelectTab('home')}
          className="font-display text-xl font-bold tracking-tight flex items-center gap-2"
        >
          {platform.logoUrl ? (
            <img
              src={platform.logoUrl}
              alt={platform.platformName}
              referrerPolicy="no-referrer"
              className="w-6 h-6 rounded-md object-cover"
            />
          ) : (
            <span className="w-6 h-6 rounded-md bg-gradient-to-br from-indigo-500 to-violet-600 text-white text-xs font-bold flex items-center justify-center">
              {platform.logoText.slice(0, 1)}
            </span>
          )}
          <span>{platform.logoText}</span>
        </button>

        <div className="flex items-center gap-1">
          {user.isAdmin && (
            <button
              type="button"
              onClick={onOpenAdmin}
              aria-label="Open Admin Panel"
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-violet-600 dark:text-violet-400"
            >
              <Shield className="w-5 h-5" />
            </button>
          )}
          <button
            type="button"
            onClick={() => onSelectTab('notifications')}
            aria-label="Notifications"
            className="relative min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl"
          >
            <Bell className="w-5 h-5" strokeWidth={activeTab === 'notifications' ? 2.4 : 1.9} />
            {unreadCount > 0 && (
              <span className="absolute top-2.5 right-2.5 w-2 h-2 rounded-full bg-rose-500" />
            )}
          </button>
          <button
            type="button"
            onClick={() => onSelectTab('settings')}
            aria-label="Settings"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl"
          >
            <Settings className="w-5 h-5" strokeWidth={activeTab === 'settings' ? 2.4 : 1.9} />
          </button>
        </div>
      </header>

      {/* Mobile Fixed Bottom Thumb Bar (56px) */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 h-[56px] bg-white/95 dark:bg-[#050505]/95 backdrop-blur-md border-t border-zinc-200 dark:border-zinc-800/80 grid grid-cols-5 items-center"
      >
        <button
          type="button"
          onClick={() => onSelectTab('home')}
          aria-label="Home"
          className={`h-full flex items-center justify-center ${
            activeTab === 'home' ? 'text-indigo-600 dark:text-indigo-400' : ''
          }`}
        >
          <Home className="w-5 h-5" strokeWidth={activeTab === 'home' ? 2.5 : 1.8} />
        </button>
        <button
          type="button"
          onClick={() => onSelectTab('explore')}
          aria-label="Explore"
          className={`h-full flex items-center justify-center ${
            activeTab === 'explore' ? 'text-indigo-600 dark:text-indigo-400' : ''
          }`}
        >
          <Compass className="w-5 h-5" strokeWidth={activeTab === 'explore' ? 2.5 : 1.8} />
        </button>
        <button
          type="button"
          onClick={onOpenCreate}
          aria-label="Create post"
          className="h-full flex items-center justify-center text-indigo-600 dark:text-indigo-400"
        >
          <PlusSquare className="w-6 h-6" strokeWidth={2.1} />
        </button>
        <button
          type="button"
          onClick={() => onSelectTab('search')}
          aria-label="Search"
          className={`h-full flex items-center justify-center ${
            activeTab === 'search' ? 'text-indigo-600 dark:text-indigo-400' : ''
          }`}
        >
          <Search className="w-5 h-5" strokeWidth={activeTab === 'search' ? 2.5 : 1.8} />
        </button>
        <button
          type="button"
          onClick={() => onSelectTab('profile')}
          aria-label="Profile"
          className="h-full flex items-center justify-center"
        >
          <Avatar
            src={user.avatarUrl}
            name={user.displayName}
            size="xs"
            className={activeTab === 'profile' ? 'ring-2 ring-indigo-600 dark:ring-indigo-400' : ''}
          />
        </button>
      </nav>
    </>
  );
}
