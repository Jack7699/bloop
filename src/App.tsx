import { useCallback, useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { Navigation, type NavTab } from './components/Navigation';
import { HomeFeedView } from './components/HomeFeedView';
import { ExploreView } from './components/ExploreView';
import { SearchView } from './components/SearchView';
import { NotificationsView } from './components/NotificationsView';
import { ProfileView } from './components/ProfileView';
import { SettingsView } from './components/SettingsView';
import { CreatePostModal } from './components/CreatePostModal';
import { PostDetailModal } from './components/PostDetailModal';
import { ReportModal } from './components/ReportModal';
import { Toast, type ToastMessage } from './components/Toast';
import { AdminLayout } from './components/admin/AdminLayout';
import type { PostItem, UserPublic } from './types/bloop';

function BloopShell() {
  const { user, initializing, initError, retrySession, platform } = useAuth();
  const [activeTab, setActiveTab] = useState<NavTab>('home');
  const [viewedUsername, setViewedUsername] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [detailTarget, setDetailTarget] = useState<{ postId: string; initialPost?: PostItem } | null>(
    null
  );
  const [reportTarget, setReportTarget] = useState<{
    targetType: 'post' | 'user';
    targetId: string;
    targetLabel: string;
  } | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [adminMode, setAdminMode] = useState(false);

  const notify = useCallback((text: string, tone: 'neutral' | 'error' = 'neutral') => {
    const id = Date.now();
    setToast({ id, text, tone });
    setTimeout(() => {
      setToast((curr) => (curr?.id === id ? null : curr));
    }, 3500);
  }, []);

  function openProfile(username: string) {
    if (user && username === user.username) {
      setViewedUsername(null);
    } else {
      setViewedUsername(username);
    }
    setActiveTab('profile');
  }

  function handleSelectTab(tab: NavTab) {
    if (tab === 'profile') {
      setViewedUsername(null);
    }
    setActiveTab(tab);
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-white dark:bg-[#050505] text-zinc-950 dark:text-zinc-50 flex items-center justify-center p-6">
        <div className="w-full max-w-sm text-center space-y-5">
          <div className="font-display text-3xl font-extrabold tracking-tight">
            {platform.logoText || 'BLOOP'}
          </div>
          {initializing ? (
            <div className="flex flex-col items-center gap-3">
              <div className="w-6 h-6 rounded-full border-2 border-zinc-300 dark:border-zinc-700 border-t-zinc-950 dark:border-t-white animate-spin" />
              <p className="text-xs text-zinc-500 dark:text-zinc-400">Opening your feed...</p>
            </div>
          ) : (
            <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 p-5 space-y-4">
              <p className="text-sm text-rose-600 dark:text-rose-400">
                {initError || 'Unable to connect to the server.'}
              </p>
              <button
                type="button"
                onClick={() => void retrySession()}
                className="w-full h-10 rounded-xl bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 text-sm font-semibold hover:opacity-90 transition-opacity"
              >
                Retry
              </button>
            </div>
          )}
        </div>
        <Toast toast={toast} onDismiss={() => setToast(null)} />
      </div>
    );
  }

  if (user.isAdmin && adminMode) {
    return (
      <>
        <AdminLayout
          onExitAdmin={() => {
            setAdminMode(false);
            setRefreshKey((k) => k + 1);
          }}
          onViewProfile={(uname) => {
            setAdminMode(false);
            openProfile(uname);
          }}
          onNotify={notify}
        />
        <Toast toast={toast} onDismiss={() => setToast(null)} />
      </>
    );
  }

  const profileUsernameToShow = viewedUsername ?? user.username;

  return (
    <div className="min-h-screen bg-white dark:bg-[#050505] text-zinc-950 dark:text-zinc-50">
      <Navigation
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        onOpenCreate={() => setCreateOpen(true)}
        onOpenAdmin={() => setAdminMode(true)}
      />

      {/* Main Content Area offset for Desktop Sidebar & Mobile Bars */}
      <main className="md:pl-20 xl:pl-64 pb-20 md:pb-8 min-h-screen">
        {activeTab === 'home' && (
          <HomeFeedView
            feedRefreshKey={refreshKey}
            onOpenProfile={openProfile}
            onOpenExplore={() => setActiveTab('explore')}
            onOpenDetail={(post) => setDetailTarget({ postId: post.id, initialPost: post })}
            onRequestReport={(post) =>
              setReportTarget({
                targetType: 'post',
                targetId: post.id,
                targetLabel: `post by @${post.author.username}`,
              })
            }
            onNotify={notify}
          />
        )}

        {activeTab === 'explore' && (
          <ExploreView
            refreshKey={refreshKey}
            onOpenDetail={(post) => setDetailTarget({ postId: post.id, initialPost: post })}
          />
        )}

        {activeTab === 'search' && (
          <SearchView
            onOpenProfile={openProfile}
            onOpenDetail={(post) => setDetailTarget({ postId: post.id, initialPost: post })}
            onNotify={notify}
          />
        )}

        {activeTab === 'notifications' && (
          <NotificationsView
            onOpenProfile={openProfile}
            onOpenPostById={(postId) => setDetailTarget({ postId })}
            onNotify={notify}
          />
        )}

        {activeTab === 'profile' && (
          <ProfileView
            username={profileUsernameToShow}
            refreshKey={refreshKey}
            showBackButton={Boolean(viewedUsername)}
            onBack={() => {
              setViewedUsername(null);
              setActiveTab('home');
            }}
            onOpenSettings={() => setActiveTab('settings')}
            onOpenDetail={(post) => setDetailTarget({ postId: post.id, initialPost: post })}
            onOpenProfile={openProfile}
            onRequestReportUser={(target: UserPublic) =>
              setReportTarget({
                targetType: 'user',
                targetId: target.id,
                targetLabel: `@${target.username}`,
              })
            }
            onNotify={notify}
          />
        )}

        {activeTab === 'settings' && <SettingsView onNotify={notify} />}
      </main>

      {createOpen && (
        <CreatePostModal
          onClose={() => setCreateOpen(false)}
          onCreated={() => {
            setRefreshKey((k) => k + 1);
            setActiveTab('home');
            notify('Post published to BLOOP.');
          }}
        />
      )}

      {detailTarget && (
        <PostDetailModal
          postId={detailTarget.postId}
          initialPost={detailTarget.initialPost}
          currentUserId={user.id}
          onClose={() => setDetailTarget(null)}
          onOpenProfile={openProfile}
          onPostUpdated={() => setRefreshKey((k) => k + 1)}
          onPostDeleted={() => setRefreshKey((k) => k + 1)}
          onRequestReport={(post) =>
            setReportTarget({
              targetType: 'post',
              targetId: post.id,
              targetLabel: `post by @${post.author.username}`,
            })
          }
          onUserBlocked={(_id, blockedUsername) => {
            setRefreshKey((k) => k + 1);
            notify(`Blocked @${blockedUsername}.`);
          }}
          onNotify={notify}
        />
      )}

      {reportTarget && (
        <ReportModal
          targetType={reportTarget.targetType}
          targetId={reportTarget.targetId}
          targetLabel={reportTarget.targetLabel}
          onClose={() => setReportTarget(null)}
          onSubmitted={(msg) => notify(msg)}
        />
      )}

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BloopShell />
    </AuthProvider>
  );
}
