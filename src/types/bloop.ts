export type CommentPolicy = 'everyone' | 'followers' | 'off';
export type PostFilter = 'original' | 'vivid' | 'warm' | 'noir' | 'silver';
export type PostCategory = 'Architecture' | 'Street' | 'Portrait' | 'Still Life' | 'Editorial' | 'Memes';
export type VideoCategory = 'Cinematography' | 'Documentary' | 'Architecture' | 'Experimental' | 'Editorial';
export type VideoStatus = 'pending' | 'approved' | 'rejected';
export type ThemeMode = 'light' | 'dark';
export type ReportStatus = 'open' | 'dismissed' | 'action_taken';

export interface UserPublic {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  bio: string;
  website: string;
  location: string;
  isPrivate: boolean;
  isModerator: boolean;
  isAdmin: boolean;
  isNpc?: boolean;
  isVerified: boolean;
  verifiedAt: string | null;
  verificationNote: string;
  hideLikes: boolean;
  commentPolicy: CommentPolicy;
  followersCount: number;
  genuineFollowersCount: number;
  simulatedFollowersCount: number;
  followingCount: number;
  postsCount: number;
  isFollowing: boolean;
  hasRequestedFollow: boolean;
  followsYou: boolean;
  isBlocked: boolean;
  isSuspended?: boolean;
  createdAt: string;
}

export interface AuthUser extends UserPublic {
  email: string;
  theme: ThemeMode;
}

export interface CommentItem {
  id: string;
  postId: string;
  authorId: string;
  author: {
    id: string;
    username: string;
    displayName: string;
    avatarUrl: string | null;
    isVerified?: boolean;
  };
  text: string;
  createdAt: string;
  canDelete: boolean;
}

export interface PostItem {
  id: string;
  authorId: string;
  author: UserPublic;
  imageUrl: string;
  caption: string;
  category: PostCategory;
  location: string;
  filter: PostFilter;
  isFeatured: boolean;
  likesCount: number;
  genuineLikesCount: number;
  simulatedLikesCount: number;
  viewsCount: number;
  hideLikes: boolean;
  isLiked: boolean;
  isSaved: boolean;
  commentsCount: number;
  savesCount: number;
  commentPolicy: CommentPolicy;
  canComment: boolean;
  canDelete: boolean;
  previewComments: CommentItem[];
  createdAt: string;
}

export interface VideoItem {
  id: string;
  authorId: string;
  author: {
    id: string;
    username: string;
    displayName: string;
    avatarUrl: string | null;
    isVerified: boolean;
  };
  title: string;
  description: string;
  category: VideoCategory;
  sourceType: 'upload' | 'link';
  videoUrl: string;
  thumbnailUrl: string | null;
  status: VideoStatus;
  isFeatured: boolean;
  viewsCount: number;
  createdAt: string;
}

export interface NotificationItem {
  id: string;
  type: 'like' | 'comment' | 'follow' | 'follow_request' | 'follow_accepted' | 'moderation';
  actor: {
    id: string;
    username: string;
    displayName: string;
    avatarUrl: string | null;
    isVerified?: boolean;
  } | null;
  postId: string | null;
  postThumbnail: string | null;
  message: string;
  read: boolean;
  createdAt: string;
}

export interface FollowRequestItem {
  requesterId: string;
  requester: UserPublic;
  createdAt: string;
}

export interface ReportItem {
  id: string;
  reporterId: string;
  reporterUsername: string;
  targetType: 'post' | 'user';
  targetId: string;
  targetSummary: string;
  targetImageUrl: string | null;
  reason: string;
  details: string;
  status: ReportStatus;
  resolutionNote: string;
  resolvedBy: string | null;
  resolvedAt: string | null;
  createdAt: string;
}

export interface AdminLogItem {
  id: string;
  adminId: string;
  adminUsername: string;
  action: string;
  targetType: 'user' | 'post' | 'video' | 'report' | 'engagement' | 'verification' | 'settings' | 'system';
  targetSummary: string;
  details: string;
  createdAt: string;
}

export interface PlatformSettings {
  platformName: string;
  logoText: string;
  logoUrl: string | null;
  defaultTheme: ThemeMode;
  allowRegistration: boolean;
  requirePrivateByDefault: boolean;
  videoDiscoveryEnabled: boolean;
}

export interface AdminOverviewData {
  metrics: {
    totalUsers: number;
    verifiedUsers: number;
    suspendedUsers: number;
    npcUsers: number;
    totalPosts: number;
    featuredPosts: number;
    totalFollowers: number;
    genuineFollowers: number;
    simulatedFollowers: number;
    totalLikes: number;
    genuineLikes: number;
    simulatedLikes: number;
    totalComments: number;
    totalPostViews: number;
    totalVideos: number;
    approvedVideos: number;
    pendingVideos: number;
    totalVideoViews: number;
    openReports: number;
  };
  recentLogs: AdminLogItem[];
  growthSeries: {
    label: string;
    users: number;
    posts: number;
    engagement: number;
  }[];
  categoryBreakdown: {
    category: PostCategory;
    posts: number;
    views: number;
    likes: number;
  }[];
  topCreators: {
    id: string;
    username: string;
    displayName: string;
    avatarUrl: string | null;
    isVerified: boolean;
    isNpc: boolean;
    followersCount: number;
    postsCount: number;
    totalViews: number;
  }[];
}

export interface AdminAnalyticsSeriesPoint {
  label: string;
  users: number;
  posts: number;
  likes: number;
  comments: number;
  genuineFollowers: number;
  simulatedFollowers: number;
  postViews: number;
  videoViews: number;
}

export interface AdminAnalyticsData {
  granularity: 'daily' | 'weekly' | 'monthly';
  series: AdminAnalyticsSeriesPoint[];
  topPosts: PostItem[];
  topVideos: VideoItem[];
}
