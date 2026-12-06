import type {
  AdminAnalyticsData,
  AdminLogItem,
  AdminOverviewData,
  AuthUser,
  CommentItem,
  CommentPolicy,
  FollowRequestItem,
  NotificationItem,
  PlatformSettings,
  PostCategory,
  PostFilter,
  PostItem,
  ReportItem,
  ThemeMode,
  UserPublic,
  VideoCategory,
  VideoItem,
  VideoStatus,
} from '../types/bloop';

let memoryToken: string | null = null;

export function setSessionToken(token: string | null): void {
  memoryToken = token;
}

export function getSessionToken(): string | null {
  return memoryToken;
}

async function request<T>(url: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (memoryToken) {
    headers.set('Authorization', `Bearer ${memoryToken}`);
  }

  let res: Response;
  try {
    res = await fetch(url, {
      ...options,
      headers,
    });
  } catch {
    throw new Error('Unable to reach the server. Please check your connection and try again.');
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(
      typeof data?.error === 'string' && data.error
        ? data.error
        : `Request failed (${res.status}). Please try again.`
    );
  }
  return data as T;
}

export const api = {
  getPlatformSettings() {
    return request<{ settings: PlatformSettings }>('/api/platform');
  },
  register(payload: { username: string; email: string; displayName: string; password: string }) {
    return request<{ token: string; user: AuthUser }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  login(payload: { identifier: string; password: string }) {
    return request<{ token: string; user: AuthUser }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  initSession() {
    return request<{ token: string; user: AuthUser }>('/api/auth/session', {
      method: 'POST',
    });
  },
  me() {
    return request<{ user: AuthUser }>('/api/auth/me');
  },
  updateSettings(payload: {
    username?: string;
    displayName?: string;
    bio?: string;
    location?: string;
    website?: string;
    avatarUrl?: string | null;
    isPrivate?: boolean;
    hideLikes?: boolean;
    commentPolicy?: CommentPolicy;
    theme?: ThemeMode;
  }) {
    return request<{ user: AuthUser }>('/api/settings', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },
  uploadImage(dataUrl: string) {
    return request<{ url: string }>('/api/uploads', {
      method: 'POST',
      body: JSON.stringify({ dataUrl }),
    });
  },
  getFeed(tab: 'following' | 'all', category = 'All') {
    return request<{ posts: PostItem[] }>(
      `/api/feed?tab=${encodeURIComponent(tab)}&category=${encodeURIComponent(category)}`
    );
  },
  getExplore(category: string, sort: 'featured' | 'trending' | 'latest' = 'featured') {
    return request<{ posts: PostItem[] }>(
      `/api/explore?category=${encodeURIComponent(category)}&sort=${encodeURIComponent(sort)}`
    );
  },
  getVideos(category = 'All') {
    return request<{ videos: VideoItem[]; disabled: boolean }>(
      `/api/videos?category=${encodeURIComponent(category)}`
    );
  },
  recordVideoView(id: string) {
    return request<{ viewsCount: number }>(`/api/videos/${encodeURIComponent(id)}/view`, {
      method: 'POST',
    });
  },
  createPost(payload: {
    imageUrl: string;
    caption: string;
    category: PostCategory;
    location: string;
    filter: PostFilter;
  }) {
    return request<{ post: PostItem }>('/api/posts', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  getPost(id: string) {
    return request<{ post: PostItem; comments: CommentItem[] }>(`/api/posts/${encodeURIComponent(id)}`);
  },
  recordPostView(id: string) {
    return request<{ viewsCount: number }>(`/api/posts/${encodeURIComponent(id)}/view`, {
      method: 'POST',
    });
  },
  deletePost(id: string) {
    return request<{ ok: boolean }>(`/api/posts/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },
  toggleLike(postId: string) {
    return request<{ isLiked: boolean; likesCount: number }>(
      `/api/posts/${encodeURIComponent(postId)}/like`,
      { method: 'POST' }
    );
  },
  toggleSave(postId: string) {
    return request<{ isSaved: boolean }>(`/api/posts/${encodeURIComponent(postId)}/save`, {
      method: 'POST',
    });
  },
  addComment(postId: string, text: string) {
    return request<{ comment: CommentItem }>(`/api/posts/${encodeURIComponent(postId)}/comments`, {
      method: 'POST',
      body: JSON.stringify({ text }),
    });
  },
  deleteComment(commentId: string) {
    return request<{ ok: boolean }>(`/api/comments/${encodeURIComponent(commentId)}`, {
      method: 'DELETE',
    });
  },
  search(q: string) {
    return request<{ users: UserPublic[]; posts: PostItem[] }>(
      `/api/search?q=${encodeURIComponent(q)}`
    );
  },
  suggestions() {
    return request<{ users: UserPublic[] }>('/api/suggestions');
  },
  getProfile(username: string) {
    return request<{
      profile: UserPublic;
      canViewContent: boolean;
      posts: PostItem[];
      savedPosts: PostItem[];
      followers: UserPublic[];
      following: UserPublic[];
    }>(`/api/users/${encodeURIComponent(username)}`);
  },
  toggleFollow(username: string) {
    return request<{ status: string; profile: UserPublic }>(
      `/api/users/${encodeURIComponent(username)}/follow`,
      { method: 'POST' }
    );
  },
  getNotifications() {
    return request<{
      notifications: NotificationItem[];
      followRequests: FollowRequestItem[];
      unreadCount: number;
    }>('/api/notifications');
  },
  markNotificationsRead() {
    return request<{ ok: boolean }>('/api/notifications/read', {
      method: 'POST',
    });
  },
  respondFollowRequest(requesterId: string, action: 'accept' | 'decline') {
    return request<{ ok: boolean; action: string }>(
      `/api/follow-requests/${encodeURIComponent(requesterId)}/respond`,
      {
        method: 'POST',
        body: JSON.stringify({ action }),
      }
    );
  },
  getBlockedUsers() {
    return request<{ blockedUsers: UserPublic[] }>('/api/blocks');
  },
  toggleBlock(targetId: string) {
    return request<{ isBlocked: boolean }>(`/api/blocks/${encodeURIComponent(targetId)}`, {
      method: 'POST',
    });
  },
  createReport(payload: {
    targetType: 'post' | 'user';
    targetId: string;
    reason: string;
    details: string;
  }) {
    return request<{ report: ReportItem }>('/api/reports', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  getReports() {
    return request<{ reports: ReportItem[]; isModerator: boolean }>('/api/reports');
  },
  moderateReport(
    reportId: string,
    action: 'dismiss' | 'remove_post' | 'suspend_user',
    resolutionNote = ''
  ) {
    return request<{ report: ReportItem }>(`/api/reports/${encodeURIComponent(reportId)}`, {
      method: 'PATCH',
      body: JSON.stringify({ action, resolutionNote }),
    });
  },

  // Admin API
  admin: {
    getOverview() {
      return request<AdminOverviewData>('/api/admin/overview');
    },
    getAnalytics(granularity: 'daily' | 'weekly' | 'monthly') {
      return request<AdminAnalyticsData>(
        `/api/admin/analytics?granularity=${encodeURIComponent(granularity)}`
      );
    },
    getLogs() {
      return request<{ logs: AdminLogItem[] }>('/api/admin/logs');
    },
    getUsers(q = '', status = 'all', sort: 'newest' | 'followers' | 'posts' | 'name' = 'newest') {
      return request<{ users: AuthUser[] }>(
        `/api/admin/users?q=${encodeURIComponent(q)}&status=${encodeURIComponent(status)}&sort=${encodeURIComponent(sort)}`
      );
    },
    createUser(payload: {
      username: string;
      email: string;
      displayName: string;
      password: string;
      bio?: string;
      location?: string;
      avatarUrl?: string | null;
      isVerified?: boolean;
      isPrivate?: boolean;
    }) {
      return request<{ user: AuthUser }>('/api/admin/users', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
    },
    updateUser(
      id: string,
      payload: {
        username?: string;
        displayName?: string;
        bio?: string;
        location?: string;
        avatarUrl?: string | null;
        isPrivate?: boolean;
      }
    ) {
      return request<{ user: AuthUser }>(`/api/admin/users/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
    },
    toggleSuspendUser(id: string) {
      return request<{ user: AuthUser }>(
        `/api/admin/users/${encodeURIComponent(id)}/suspend`,
        { method: 'POST' }
      );
    },
    deleteUser(id: string) {
      return request<{ ok: boolean }>(`/api/admin/users/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
    },
    adjustFollowers(payload: {
      userId: string;
      mode: 'simulated' | 'genuine';
      delta: number;
      followerId?: string;
      note?: string;
      syncPosts?: boolean;
    }) {
      return request<{ user: AuthUser; postsSynced?: number }>('/api/admin/engagement/followers', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
    },
    spawnNpc(tier: 'random' | 'micro' | 'mid' | 'viral' = 'random') {
      return request<{ user: AuthUser; postsCreated: number }>('/api/admin/npcs/spawn', {
        method: 'POST',
        body: JSON.stringify({ tier }),
      });
    },
    triggerNpcWave(count = 3) {
      return request<{ postsCreated: number; commentsAdded: number }>('/api/admin/npcs/wave', {
        method: 'POST',
        body: JSON.stringify({ count }),
      });
    },
    randomizeNpcFollowers() {
      return request<{ npcsUpdated: number; postsSynced: number }>('/api/admin/npcs/rebalance', {
        method: 'POST',
      });
    },
    adjustPostLikes(payload: { postId: string; delta: number; note?: string }) {
      return request<{ post: PostItem }>('/api/admin/engagement/likes', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
    },
    setVerification(id: string, payload: { isVerified: boolean; verificationNote: string }) {
      return request<{ user: AuthUser }>(`/api/admin/users/${encodeURIComponent(id)}/verify`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
    },
    getPosts(q = '', category = 'All', sort: 'newest' | 'views' | 'likes' | 'comments' = 'newest') {
      return request<{ posts: PostItem[] }>(
        `/api/admin/posts?q=${encodeURIComponent(q)}&category=${encodeURIComponent(category)}&sort=${encodeURIComponent(sort)}`
      );
    },
    updatePost(
      id: string,
      payload: {
        caption?: string;
        location?: string;
        category?: PostCategory;
        isFeatured?: boolean;
      }
    ) {
      return request<{ post: PostItem }>(`/api/admin/posts/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
    },
    uploadVideoFile(dataUrl: string) {
      return request<{ url: string }>('/api/admin/videos/upload', {
        method: 'POST',
        body: JSON.stringify({ dataUrl }),
      });
    },
    getVideos(status = 'all', category = 'All') {
      return request<{ videos: VideoItem[] }>(
        `/api/admin/videos?status=${encodeURIComponent(status)}&category=${encodeURIComponent(category)}`
      );
    },
    createVideo(payload: {
      title: string;
      description: string;
      category: VideoCategory;
      sourceType: 'upload' | 'link';
      videoUrl: string;
      thumbnailUrl?: string | null;
      status?: VideoStatus;
      isFeatured?: boolean;
    }) {
      return request<{ video: VideoItem }>('/api/admin/videos', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
    },
    updateVideo(
      id: string,
      payload: {
        title?: string;
        description?: string;
        category?: VideoCategory;
        status?: VideoStatus;
        isFeatured?: boolean;
      }
    ) {
      return request<{ video: VideoItem }>(`/api/admin/videos/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
    },
    deleteVideo(id: string) {
      return request<{ ok: boolean }>(`/api/admin/videos/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
    },
    getSettings() {
      return request<{ settings: PlatformSettings }>('/api/admin/settings');
    },
    updatePlatformSettings(payload: Partial<PlatformSettings>) {
      return request<{ settings: PlatformSettings }>('/api/admin/settings', {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
    },
    exportData() {
      return request<Record<string, unknown>>('/api/admin/export');
    },
    restoreBackup(backup: unknown) {
      return request<{ ok: boolean; settings: PlatformSettings }>('/api/admin/restore', {
        method: 'POST',
        body: JSON.stringify({ backup }),
      });
    },
  },
};

export function timeAgo(iso: string): string {
  const diffSec = Math.max(1, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return `${diffSec}s`;
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d`;
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export async function readImageFileAsDataUrl(file: File): Promise<string> {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    throw new Error('Please choose a JPEG, PNG, or WebP image.');
  }
  if (file.size > 10 * 1024 * 1024) {
    throw new Error('Selected file is too large (max 10 MB).');
  }

  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Invalid image file.'));
    el.src = rawDataUrl;
  });

  const maxSide = 1600;
  let { width, height } = img;
  if (width <= maxSide && height <= maxSide && file.size <= 3.5 * 1024 * 1024) {
    return rawDataUrl;
  }

  if (width > height && width > maxSide) {
    height = Math.round((height * maxSide) / width);
    width = maxSide;
  } else if (height > maxSide) {
    width = Math.round((width * maxSide) / height);
    height = maxSide;
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return rawDataUrl;
  ctx.drawImage(img, 0, 0, width, height);
  return canvas.toDataURL('image/jpeg', 0.88);
}

export function readVideoFileAsDataUrl(file: File): Promise<string> {
  if (!['video/mp4', 'video/webm'].includes(file.type)) {
    throw new Error('Please select an MP4 or WebM video file.');
  }
  if (file.size > 14 * 1024 * 1024) {
    throw new Error('Video file must be smaller than 14 MB.');
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Failed to read video file.'));
    reader.readAsDataURL(file);
  });
}
