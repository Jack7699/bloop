import express from 'express';
import type { Request, Response, NextFunction, Express } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { hashPassword, signSessionToken, verifyPassword, verifySessionToken } from './auth';
import { store, UPLOAD_DIR, type NpcTier, type StoredUser } from './store';
import type {
  CommentPolicy,
  PostCategory,
  PostFilter,
  ReportStatus,
  ThemeMode,
  VideoCategory,
  VideoStatus,
} from '../src/types/bloop';

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_VIDEO_BYTES = 14 * 1024 * 1024;
const VIDEO_UPLOAD_DIR = path.resolve(UPLOAD_DIR, 'videos');

const ALLOWED_CATEGORIES: PostCategory[] = ['Architecture', 'Street', 'Portrait', 'Still Life', 'Editorial', 'Memes'];
const ALLOWED_VIDEO_CATEGORIES: VideoCategory[] = [
  'Cinematography',
  'Documentary',
  'Architecture',
  'Experimental',
  'Editorial',
];
const ALLOWED_FILTERS: PostFilter[] = ['original', 'vivid', 'warm', 'noir', 'silver'];
const ALLOWED_COMMENT_POLICIES: CommentPolicy[] = ['everyone', 'followers', 'off'];
const ALLOWED_THEMES: ThemeMode[] = ['light', 'dark'];

interface AuthenticatedRequest extends Request {
  currentUser?: StoredUser;
}

function sanitizeText(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function isValidSafeHttpOrLocalUrl(url: string): boolean {
  if (!url) return true;
  if (url.startsWith('/api/uploads/') || url.startsWith('/src/assets/images/')) return true;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function isBlockedPrivateHostname(hostname: string): boolean {
  const host = hostname.toLowerCase();
  if (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === '0.0.0.0' ||
    host === '::1' ||
    host.endsWith('.local') ||
    host.endsWith('.internal')
  ) {
    return true;
  }
  const ipv4Match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host);
  if (ipv4Match) {
    const [a, b] = [Number(ipv4Match[1]), Number(ipv4Match[2])];
    if (a === 10 || a === 127 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 192 && b === 168) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
  }
  return false;
}

function isValidAuthorizedVideoUrl(url: string): boolean {
  if (!url) return false;
  if (url.startsWith('/api/uploads/videos/')) return true;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:') return false;
    if (isBlockedPrivateHostname(parsed.hostname)) return false;
    return true;
  } catch {
    return false;
  }
}

function detectImageExtension(buf: Buffer): { ext: string; mime: string } | null {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { ext: 'jpg', mime: 'image/jpeg' };
  }
  if (
    buf.length >= 8 &&
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47
  ) {
    return { ext: 'png', mime: 'image/png' };
  }
  if (
    buf.length >= 12 &&
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { ext: 'webp', mime: 'image/webp' };
  }
  return null;
}

function detectVideoExtension(buf: Buffer, declaredMime: string): { ext: string; mime: string } | null {
  if (buf.length >= 12 && buf.subarray(4, 8).toString('ascii') === 'ftyp') {
    return { ext: 'mp4', mime: 'video/mp4' };
  }
  if (
    buf.length >= 4 &&
    buf[0] === 0x1a &&
    buf[1] === 0x45 &&
    buf[2] === 0xdf &&
    buf[3] === 0xa3
  ) {
    return { ext: 'webm', mime: 'video/webm' };
  }
  void declaredMime;
  return null;
}

function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  const token = header.slice('Bearer '.length).trim();
  const userId = verifySessionToken(token);
  if (!userId) {
    res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
    return;
  }
  const user = store.db.users.find((u) => u.id === userId);
  if (!user || user.isSuspended) {
    res.status(401).json({ error: 'Account unavailable.' });
    return;
  }
  req.currentUser = user;
  next();
}

function requireAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  if (!req.currentUser || !req.currentUser.isAdmin) {
    res.status(403).json({ error: 'Administrator access required.' });
    return;
  }
  next();
}

export function createBloopApp(): Express {
  try {
    fs.mkdirSync(VIDEO_UPLOAD_DIR, { recursive: true });
  } catch {
    // Ignore if upload dir cannot be created
  }
  const app = express();

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    next();
  });

  app.use(express.json({ limit: '20mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      service: store.db.platformSettings.platformName || 'BLOOP',
      supabaseConfigured: Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY),
    });
  });

  // Public platform branding/settings
  app.get('/api/platform', (_req, res) => {
    res.json({ settings: store.db.platformSettings });
  });

  // Serve uploaded images safely
  app.get('/api/uploads/:filename', (req, res) => {
    const safeName = path.basename(req.params.filename || '');
    if (!/^[a-zA-Z0-9_-]+\.(jpg|png|webp)$/.test(safeName)) {
      res.status(400).json({ error: 'Invalid file name.' });
      return;
    }
    const resolved = path.resolve(UPLOAD_DIR, safeName);
    if (!resolved.startsWith(UPLOAD_DIR + path.sep)) {
      res.status(403).json({ error: 'Forbidden path.' });
      return;
    }
    if (!fs.existsSync(resolved)) {
      res.status(404).json({ error: 'Image not found.' });
      return;
    }
    res.sendFile(resolved);
  });

  // Serve uploaded videos safely with Range support
  app.get('/api/uploads/videos/:filename', (req, res) => {
    const safeName = path.basename(req.params.filename || '');
    if (!/^[a-zA-Z0-9_-]+\.(mp4|webm)$/.test(safeName)) {
      res.status(400).json({ error: 'Invalid video file name.' });
      return;
    }
    const resolved = path.resolve(VIDEO_UPLOAD_DIR, safeName);
    if (!resolved.startsWith(VIDEO_UPLOAD_DIR + path.sep)) {
      res.status(403).json({ error: 'Forbidden path.' });
      return;
    }
    if (!fs.existsSync(resolved)) {
      res.status(404).json({ error: 'Video not found.' });
      return;
    }

    const stat = fs.statSync(resolved);
    const contentType = safeName.endsWith('.webm') ? 'video/webm' : 'video/mp4';
    const range = req.headers.range;

    if (range) {
      const parts = range.replace(/bytes=/, '').split('-');
      const start = parseInt(parts[0], 10);
      const end = parts[1] ? parseInt(parts[1], 10) : stat.size - 1;
      if (Number.isNaN(start) || start >= stat.size || end >= stat.size) {
        res.status(416).send('Requested range not satisfiable');
        return;
      }
      const chunkSize = end - start + 1;
      res.writeHead(206, {
        'Content-Range': `bytes ${start}-${end}/${stat.size}`,
        'Accept-Ranges': 'bytes',
        'Content-Length': chunkSize,
        'Content-Type': contentType,
      });
      fs.createReadStream(resolved, { start, end }).pipe(res);
    } else {
      res.writeHead(200, {
        'Content-Length': stat.size,
        'Content-Type': contentType,
      });
      fs.createReadStream(resolved).pipe(res);
    }
  });

  // Auth: Register
  app.post('/api/auth/register', async (req, res) => {
    if (!store.db.platformSettings.allowRegistration) {
      res.status(403).json({ error: 'New registrations are currently paused by an administrator.' });
      return;
    }

    const username = sanitizeText(req.body?.username, 24).toLowerCase().replace(/^@/, '');
    const email = sanitizeText(req.body?.email, 120).toLowerCase();
    const displayName = sanitizeText(req.body?.displayName, 48);
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!/^[a-z0-9._]{3,24}$/.test(username)) {
      res.status(400).json({
        error: 'Username must be 3–24 characters using lowercase letters, numbers, dots, or underscores.',
      });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    if (!displayName || displayName.length < 2) {
      res.status(400).json({ error: 'Display name must be at least 2 characters.' });
      return;
    }
    if (password.length < 6 || password.length > 128) {
      res.status(400).json({ error: 'Password must be between 6 and 128 characters.' });
      return;
    }

    if (store.db.users.some((u) => u.username === username)) {
      res.status(409).json({ error: 'That username is already taken.' });
      return;
    }
    if (store.db.users.some((u) => u.email === email)) {
      res.status(409).json({ error: 'An account with that email already exists.' });
      return;
    }

    const newUser: StoredUser = {
      id: store.newId('usr'),
      username,
      email,
      displayName,
      passwordHash: hashPassword(password),
      avatarUrl: null,
      bio: `Visual storyteller on ${store.db.platformSettings.platformName}.`,
      website: '',
      location: '',
      isPrivate: store.db.platformSettings.requirePrivateByDefault,
      isModerator: false,
      isAdmin: false,
      isVerified: false,
      verifiedAt: null,
      verificationNote: '',
      simulatedFollowersCount: 0,
      hideLikes: false,
      commentPolicy: 'everyone',
      theme: store.db.platformSettings.defaultTheme,
      isSuspended: false,
      createdAt: new Date().toISOString(),
    };

    store.db.users.push(newUser);
    store.db.notifications.push({
      id: store.newId('ntf'),
      recipientId: newUser.id,
      actorId: 'usr_mara',
      type: 'moderation',
      postId: null,
      message: `Welcome to ${store.db.platformSettings.platformName}. Explore vibrant photography & memes or share your first frame.`,
      read: false,
      createdAt: new Date().toISOString(),
    });
    await store.persist();

    const token = signSessionToken(newUser.id);
    res.status(201).json({
      token,
      user: store.toAuthUser(newUser),
    });
  });

  // Auth: Login
  app.post('/api/auth/login', async (req, res) => {
    const identifier = sanitizeText(req.body?.identifier, 120).toLowerCase().replace(/^@/, '');
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!identifier || !password) {
      res.status(400).json({ error: 'Username/email and password are required.' });
      return;
    }

    const user = store.db.users.find(
      (u) => u.username === identifier || u.email === identifier
    );
    if (!user || !user.passwordHash || !verifyPassword(password, user.passwordHash)) {
      res.status(401).json({ error: 'Invalid credentials. Please check your details and try again.' });
      return;
    }
    if (user.isSuspended) {
      res.status(403).json({ error: 'This account has been suspended by moderation.' });
      return;
    }

    const token = signSessionToken(user.id);
    res.json({
      token,
      user: store.toAuthUser(user),
    });
  });

  // Auth: Instant Session Bootstrap (auto-signs into primary account on app load)
  const handleSessionBootstrap = (_req: Request, res: Response) => {
    const owner =
      store.db.users.find((u) => u.id === 'usr_mara' && !u.isSuspended) ??
      store.db.users.find((u) => u.isAdmin && !u.isSuspended) ??
      store.db.users.find((u) => !u.isSuspended);
    if (!owner) {
      res.status(404).json({ error: 'Account unavailable.' });
      return;
    }
    const token = signSessionToken(owner.id);
    res.json({
      token,
      user: store.toAuthUser(owner),
    });
  };
  app.post('/api/auth/session', handleSessionBootstrap);
  app.get('/api/auth/session', handleSessionBootstrap);

  // Auth: Current User
  app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
    res.json({ user: store.toAuthUser(req.currentUser!) });
  });

  // Settings & Profile Update (including username changes)
  app.patch('/api/settings', requireAuth, async (req: AuthenticatedRequest, res) => {
    const user = req.currentUser!;
    const body = req.body ?? {};

    if (typeof body.username === 'string') {
      const nextUsername = sanitizeText(body.username, 24).toLowerCase().replace(/^@/, '');
      if (!/^[a-z0-9._]{3,24}$/.test(nextUsername)) {
        res.status(400).json({
          error: 'Username must be 3–24 characters using lowercase letters, numbers, dots, or underscores.',
        });
        return;
      }
      if (store.db.users.some((u) => u.username === nextUsername && u.id !== user.id)) {
        res.status(409).json({ error: 'That username is already taken.' });
        return;
      }
      user.username = nextUsername;
    }

    if (typeof body.displayName === 'string') {
      const dn = sanitizeText(body.displayName, 48);
      if (dn.length < 2) {
        res.status(400).json({ error: 'Display name must be at least 2 characters.' });
        return;
      }
      user.displayName = dn;
    }
    if (typeof body.bio === 'string') {
      user.bio = sanitizeText(body.bio, 200);
    }
    if (typeof body.location === 'string') {
      user.location = sanitizeText(body.location, 60);
    }
    if (typeof body.website === 'string') {
      const website = sanitizeText(body.website, 120);
      if (website && !isValidSafeHttpOrLocalUrl(website)) {
        res.status(400).json({ error: 'Website URL must start with https:// or http://.' });
        return;
      }
      user.website = website;
    }
    if (body.avatarUrl === null || typeof body.avatarUrl === 'string') {
      if (body.avatarUrl === null || body.avatarUrl === '') {
        user.avatarUrl = null;
      } else if (isValidSafeHttpOrLocalUrl(body.avatarUrl)) {
        user.avatarUrl = body.avatarUrl;
      } else {
        res.status(400).json({ error: 'Invalid avatar URL.' });
        return;
      }
    }
    if (typeof body.isPrivate === 'boolean') {
      user.isPrivate = body.isPrivate;
    }
    if (typeof body.hideLikes === 'boolean') {
      user.hideLikes = body.hideLikes;
    }
    if (typeof body.commentPolicy === 'string' && ALLOWED_COMMENT_POLICIES.includes(body.commentPolicy as CommentPolicy)) {
      user.commentPolicy = body.commentPolicy as CommentPolicy;
    }
    if (typeof body.theme === 'string' && ALLOWED_THEMES.includes(body.theme as ThemeMode)) {
      user.theme = body.theme as ThemeMode;
    }

    await store.persist();
    res.json({ user: store.toAuthUser(user) });
  });

  // Upload image
  app.post('/api/uploads', requireAuth, async (req: AuthenticatedRequest, res) => {
    const dataUrl = typeof req.body?.dataUrl === 'string' ? req.body.dataUrl : '';
    const match = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
    if (!match) {
      res.status(400).json({ error: 'Please upload a valid JPEG, PNG, or WebP image.' });
      return;
    }

    const base64Data = match[2];
    const buffer = Buffer.from(base64Data, 'base64');
    if (buffer.length === 0 || buffer.length > MAX_IMAGE_BYTES) {
      res.status(400).json({ error: 'Image must be smaller than 5 MB.' });
      return;
    }

    const detected = detectImageExtension(buffer);
    if (!detected) {
      res.status(400).json({ error: 'Unsupported or corrupted image format.' });
      return;
    }

    const filename = `${crypto.randomUUID()}.${detected.ext}`;
    const targetPath = path.resolve(UPLOAD_DIR, filename);
    if (!targetPath.startsWith(UPLOAD_DIR + path.sep)) {
      res.status(403).json({ error: 'Invalid upload destination.' });
      return;
    }

    await fs.promises.writeFile(targetPath, buffer);
    res.status(201).json({ url: `/api/uploads/${filename}` });
  });

  // Home Feed
  app.get('/api/feed', requireAuth, (req: AuthenticatedRequest, res) => {
    const viewer = req.currentUser!;
    const tab = req.query.tab === 'all' ? 'all' : 'following';
    const category = typeof req.query.category === 'string' ? req.query.category : 'All';

    const followingSet = new Set(
      store.db.follows
        .filter((f) => f.followerId === viewer.id)
        .map((f) => f.followingId)
    );
    followingSet.add(viewer.id);

    const posts = [...store.db.posts]
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .filter((p) => (tab === 'following' ? followingSet.has(p.authorId) : true))
      .filter((p) => (category === 'All' ? true : p.category === category))
      .map((p) => store.toPostItem(p, viewer))
      .filter((p): p is NonNullable<typeof p> => p !== null);

    res.json({ posts });
  });

  // Explore Grid (public posts from non-blocked users, featured/trending/latest)
  app.get('/api/explore', requireAuth, (req: AuthenticatedRequest, res) => {
    const viewer = req.currentUser!;
    const category = typeof req.query.category === 'string' ? req.query.category : 'All';
    const sort = typeof req.query.sort === 'string' ? req.query.sort : 'featured';

    const posts = [...store.db.posts]
      .filter((p) => {
        const author = store.db.users.find((u) => u.id === p.authorId);
        if (!author || author.isSuspended || author.isPrivate) return false;
        if (store.isBlockedBetween(viewer.id, author.id)) return false;
        if (category !== 'All' && p.category !== category) return false;
        return true;
      })
      .map((p) => store.toPostItem(p, viewer))
      .filter((p): p is NonNullable<typeof p> => p !== null)
      .sort((a, b) => {
        if (sort === 'trending') {
          return b.viewsCount + b.likesCount * 4 - (a.viewsCount + a.likesCount * 4);
        }
        if (sort === 'latest') {
          return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
        }
        if (a.isFeatured !== b.isFeatured) return a.isFeatured ? -1 : 1;
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      });

    res.json({ posts });
  });

  // Public Video Discovery Feed (only approved videos)
  app.get('/api/videos', requireAuth, (req: AuthenticatedRequest, res) => {
    if (!store.db.platformSettings.videoDiscoveryEnabled) {
      res.json({ videos: [], disabled: true });
      return;
    }
    const category = typeof req.query.category === 'string' ? req.query.category : 'All';
    const videos = [...store.db.videos]
      .filter((v) => v.status === 'approved')
      .filter((v) => (category === 'All' ? true : v.category === category))
      .sort((a, b) => {
        if (a.isFeatured !== b.isFeatured) return a.isFeatured ? -1 : 1;
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      })
      .map((v) => store.toVideoItem(v));

    res.json({ videos, disabled: false });
  });

  app.post('/api/videos/:id/view', requireAuth, async (req: AuthenticatedRequest, res) => {
    const video = store.db.videos.find((v) => v.id === req.params.id && v.status === 'approved');
    if (!video) {
      res.status(404).json({ error: 'Video not found.' });
      return;
    }
    video.viewsCount += 1;
    await store.persist();
    res.json({ viewsCount: video.viewsCount });
  });

  // Create Post
  app.post('/api/posts', requireAuth, async (req: AuthenticatedRequest, res) => {
    const viewer = req.currentUser!;
    const imageUrl = sanitizeText(req.body?.imageUrl, 300);
    const caption = sanitizeText(req.body?.caption, 1000);
    const location = sanitizeText(req.body?.location, 60);
    const rawCategory = req.body?.category;
    const rawFilter = req.body?.filter;

    if (!imageUrl || !imageUrl.startsWith('/api/uploads/')) {
      res.status(400).json({ error: 'Please upload an image for your post.' });
      return;
    }

    const category: PostCategory = ALLOWED_CATEGORIES.includes(rawCategory)
      ? rawCategory
      : 'Editorial';
    const filter: PostFilter = ALLOWED_FILTERS.includes(rawFilter)
      ? rawFilter
      : 'original';

    const post = {
      id: store.newId('pst'),
      authorId: viewer.id,
      imageUrl,
      caption,
      category,
      location,
      filter,
      isFeatured: false,
      simulatedLikesCount: 0,
      viewsCount: 1,
      simulatedSavesCount: 0,
      createdAt: new Date().toISOString(),
    };

    store.db.posts.push(post);
    await store.persist();

    const serialized = store.toPostItem(post, viewer);
    res.status(201).json({ post: serialized });
  });

  // Record Post View
  app.post('/api/posts/:id/view', requireAuth, async (req: AuthenticatedRequest, res) => {
    const viewer = req.currentUser!;
    const post = store.db.posts.find((p) => p.id === req.params.id);
    if (!post) {
      res.status(404).json({ error: 'Post not found.' });
      return;
    }
    const author = store.db.users.find((u) => u.id === post.authorId);
    if (!author || (!viewer.isAdmin && !store.canViewUserPosts(viewer.id, author))) {
      res.status(403).json({ error: 'You do not have access to this post.' });
      return;
    }
    post.viewsCount = (post.viewsCount || 0) + 1;
    await store.persist();
    res.json({ viewsCount: post.viewsCount });
  });

  // Get Single Post + Full Comments
  app.get('/api/posts/:id', requireAuth, (req: AuthenticatedRequest, res) => {
    const viewer = req.currentUser!;
    const post = store.db.posts.find((p) => p.id === req.params.id);
    if (!post) {
      res.status(404).json({ error: 'Post not found.' });
      return;
    }
    const serialized = store.toPostItem(post, viewer, viewer.isAdmin);
    if (!serialized) {
      res.status(403).json({ error: 'You do not have access to this post.' });
      return;
    }

    const comments = store.db.comments
      .filter((c) => c.postId === post.id)
      .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())
      .map((c) => store.toCommentItem(c, viewer, post.authorId))
      .filter((c): c is NonNullable<typeof c> => c !== null);

    res.json({ post: serialized, comments });
  });

  // Delete Post
  app.delete('/api/posts/:id', requireAuth, async (req: AuthenticatedRequest, res) => {
    const viewer = req.currentUser!;
    const idx = store.db.posts.findIndex((p) => p.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Post not found.' });
      return;
    }
    const post = store.db.posts[idx];
    if (post.authorId !== viewer.id && !viewer.isModerator && !viewer.isAdmin) {
      res.status(403).json({ error: 'Not authorized to delete this post.' });
      return;
    }

    store.db.posts.splice(idx, 1);
    store.db.likes = store.db.likes.filter((l) => l.postId !== post.id);
    store.db.saves = store.db.saves.filter((s) => s.postId !== post.id);
    store.db.comments = store.db.comments.filter((c) => c.postId !== post.id);
    store.db.notifications = store.db.notifications.filter((n) => n.postId !== post.id);
    if (viewer.isAdmin && post.authorId !== viewer.id) {
      store.recordAdminLog(viewer, 'Deleted post', 'post', post.id, post.caption.slice(0, 80));
    }
    await store.persist();

    res.json({ ok: true });
  });

  // Toggle Like
  app.post('/api/posts/:id/like', requireAuth, async (req: AuthenticatedRequest, res) => {
    const viewer = req.currentUser!;
    const post = store.db.posts.find((p) => p.id === req.params.id);
    if (!post) {
      res.status(404).json({ error: 'Post not found.' });
      return;
    }
    const author = store.db.users.find((u) => u.id === post.authorId);
    if (!author || !store.canViewUserPosts(viewer.id, author)) {
      res.status(403).json({ error: 'Cannot interact with this post.' });
      return;
    }

    const existingIdx = store.db.likes.findIndex(
      (l) => l.postId === post.id && l.userId === viewer.id
    );
    let isLiked = false;

    if (existingIdx >= 0) {
      store.db.likes.splice(existingIdx, 1);
      isLiked = false;
    } else {
      store.db.likes.push({
        userId: viewer.id,
        postId: post.id,
        createdAt: new Date().toISOString(),
      });
      isLiked = true;

      if (author.id !== viewer.id) {
        store.db.notifications.push({
          id: store.newId('ntf'),
          recipientId: author.id,
          actorId: viewer.id,
          type: 'like',
          postId: post.id,
          message: 'liked your post.',
          read: false,
          createdAt: new Date().toISOString(),
        });
      }
    }

    await store.persist();
    const genuine = store.db.likes.filter((l) => l.postId === post.id).length;
    const likesCount = genuine + Math.max(0, post.simulatedLikesCount || 0);
    res.json({ isLiked, likesCount });
  });

  // Toggle Save
  app.post('/api/posts/:id/save', requireAuth, async (req: AuthenticatedRequest, res) => {
    const viewer = req.currentUser!;
    const post = store.db.posts.find((p) => p.id === req.params.id);
    if (!post) {
      res.status(404).json({ error: 'Post not found.' });
      return;
    }
    const author = store.db.users.find((u) => u.id === post.authorId);
    if (!author || !store.canViewUserPosts(viewer.id, author)) {
      res.status(403).json({ error: 'Cannot save this post.' });
      return;
    }

    const idx = store.db.saves.findIndex((s) => s.postId === post.id && s.userId === viewer.id);
    let isSaved = false;
    if (idx >= 0) {
      store.db.saves.splice(idx, 1);
      isSaved = false;
    } else {
      store.db.saves.push({
        userId: viewer.id,
        postId: post.id,
        createdAt: new Date().toISOString(),
      });
      isSaved = true;
    }
    await store.persist();
    res.json({ isSaved });
  });

  // Add Comment
  app.post('/api/posts/:id/comments', requireAuth, async (req: AuthenticatedRequest, res) => {
    const viewer = req.currentUser!;
    const post = store.db.posts.find((p) => p.id === req.params.id);
    if (!post) {
      res.status(404).json({ error: 'Post not found.' });
      return;
    }
    const author = store.db.users.find((u) => u.id === post.authorId);
    if (!author || !store.canViewUserPosts(viewer.id, author)) {
      res.status(403).json({ error: 'Cannot view or comment on this post.' });
      return;
    }
    if (!store.canCommentOnPost(viewer.id, author)) {
      res.status(403).json({ error: 'Comments are restricted for this account.' });
      return;
    }

    const text = sanitizeText(req.body?.text, 500);
    if (!text) {
      res.status(400).json({ error: 'Comment cannot be empty.' });
      return;
    }

    const comment = {
      id: store.newId('cmt'),
      postId: post.id,
      authorId: viewer.id,
      text,
      createdAt: new Date().toISOString(),
    };

    store.db.comments.push(comment);
    if (author.id !== viewer.id) {
      store.db.notifications.push({
        id: store.newId('ntf'),
        recipientId: author.id,
        actorId: viewer.id,
        type: 'comment',
        postId: post.id,
        message: `commented: "${text.slice(0, 72)}"`,
        read: false,
        createdAt: new Date().toISOString(),
      });
    }
    await store.persist();

    const serialized = store.toCommentItem(comment, viewer, author.id);
    res.status(201).json({ comment: serialized });
  });

  // Delete Comment
  app.delete('/api/comments/:id', requireAuth, async (req: AuthenticatedRequest, res) => {
    const viewer = req.currentUser!;
    const idx = store.db.comments.findIndex((c) => c.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Comment not found.' });
      return;
    }
    const comment = store.db.comments[idx];
    const post = store.db.posts.find((p) => p.id === comment.postId);
    if (
      comment.authorId !== viewer.id &&
      post?.authorId !== viewer.id &&
      !viewer.isModerator &&
      !viewer.isAdmin
    ) {
      res.status(403).json({ error: 'Not authorized to delete this comment.' });
      return;
    }

    store.db.comments.splice(idx, 1);
    if (viewer.isAdmin && comment.authorId !== viewer.id) {
      store.recordAdminLog(viewer, 'Removed comment', 'post', post?.id ?? comment.postId, comment.text.slice(0, 60));
    }
    await store.persist();
    res.json({ ok: true });
  });

  // Search Users & Posts
  app.get('/api/search', requireAuth, (req: AuthenticatedRequest, res) => {
    const viewer = req.currentUser!;
    const q = sanitizeText(req.query.q, 60).toLowerCase();

    const users = store.db.users
      .filter((u) => {
        if (u.isSuspended) return false;
        if (store.isBlockedBetween(viewer.id, u.id)) return false;
        if (!q) return u.id !== viewer.id;
        return (
          u.username.toLowerCase().includes(q) ||
          u.displayName.toLowerCase().includes(q) ||
          u.location.toLowerCase().includes(q)
        );
      })
      .map((u) => store.toPublicUser(u, viewer.id));

    const posts = q
      ? store.db.posts
          .filter((p) => {
            const author = store.db.users.find((u) => u.id === p.authorId);
            if (!author || author.isSuspended || author.isPrivate) return false;
            if (store.isBlockedBetween(viewer.id, author.id)) return false;
            return (
              p.caption.toLowerCase().includes(q) ||
              p.location.toLowerCase().includes(q) ||
              p.category.toLowerCase().includes(q)
            );
          })
          .map((p) => store.toPostItem(p, viewer))
          .filter((p): p is NonNullable<typeof p> => p !== null)
      : [];

    res.json({ users, posts });
  });

  // Suggested Creators
  app.get('/api/suggestions', requireAuth, (req: AuthenticatedRequest, res) => {
    const viewer = req.currentUser!;
    const users = store.db.users
      .filter(
        (u) =>
          u.id !== viewer.id &&
          !u.isSuspended &&
          !store.isBlockedBetween(viewer.id, u.id) &&
          !store.isFollowing(viewer.id, u.id)
      )
      .slice(0, 5)
      .map((u) => store.toPublicUser(u, viewer.id));
    res.json({ users });
  });

  // User Profile & Posts & Followers/Following
  app.get('/api/users/:username', requireAuth, (req: AuthenticatedRequest, res) => {
    const viewer = req.currentUser!;
    const username = sanitizeText(req.params.username, 24).toLowerCase();
    const target = store.db.users.find((u) => u.username === username);
    if (!target || (target.isSuspended && !viewer.isAdmin)) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }

    const blockedByTarget = store.hasBlocked(target.id, viewer.id);
    const blockedByViewer = store.hasBlocked(viewer.id, target.id);
    if (blockedByTarget && !viewer.isAdmin) {
      res.status(404).json({ error: 'Profile unavailable.' });
      return;
    }

    const profile = store.toPublicUser(target, viewer.id);
    const canViewContent =
      (!blockedByViewer && store.canViewUserPosts(viewer.id, target)) || viewer.isAdmin;

    const posts = canViewContent
      ? store.db.posts
          .filter((p) => p.authorId === target.id)
          .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
          .map((p) => store.toPostItem(p, viewer, viewer.isAdmin))
          .filter((p): p is NonNullable<typeof p> => p !== null)
      : [];

    const savedPosts =
      viewer.id === target.id
        ? store.db.saves
            .filter((s) => s.userId === viewer.id)
            .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
            .map((s) => store.db.posts.find((p) => p.id === s.postId))
            .filter((p): p is NonNullable<typeof p> => Boolean(p))
            .map((p) => store.toPostItem(p, viewer))
            .filter((p): p is NonNullable<typeof p> => p !== null)
        : [];

    const followers = canViewContent
      ? store.db.follows
          .filter((f) => f.followingId === target.id)
          .map((f) => store.db.users.find((u) => u.id === f.followerId))
          .filter((u): u is StoredUser => Boolean(u && !u.isSuspended && !store.isBlockedBetween(viewer.id, u.id)))
          .map((u) => store.toPublicUser(u, viewer.id))
      : [];

    const following = canViewContent
      ? store.db.follows
          .filter((f) => f.followerId === target.id)
          .map((f) => store.db.users.find((u) => u.id === f.followingId))
          .filter((u): u is StoredUser => Boolean(u && !u.isSuspended && !store.isBlockedBetween(viewer.id, u.id)))
          .map((u) => store.toPublicUser(u, viewer.id))
      : [];

    res.json({
      profile,
      canViewContent,
      posts,
      savedPosts,
      followers,
      following,
    });
  });

  // Follow / Unfollow / Request Follow
  app.post('/api/users/:username/follow', requireAuth, async (req: AuthenticatedRequest, res) => {
    const viewer = req.currentUser!;
    const username = sanitizeText(req.params.username, 24).toLowerCase();
    const target = store.db.users.find((u) => u.username === username);
    if (!target || target.isSuspended) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    if (target.id === viewer.id) {
      res.status(400).json({ error: 'You cannot follow yourself.' });
      return;
    }
    if (store.isBlockedBetween(viewer.id, target.id)) {
      res.status(403).json({ error: 'Unable to follow due to block settings.' });
      return;
    }

    const existingFollowIdx = store.db.follows.findIndex(
      (f) => f.followerId === viewer.id && f.followingId === target.id
    );
    if (existingFollowIdx >= 0) {
      store.db.follows.splice(existingFollowIdx, 1);
      await store.persist();
      res.json({ status: 'unfollowed', profile: store.toPublicUser(target, viewer.id) });
      return;
    }

    const existingReqIdx = store.db.followRequests.findIndex(
      (r) => r.requesterId === viewer.id && r.targetId === target.id
    );
    if (existingReqIdx >= 0) {
      store.db.followRequests.splice(existingReqIdx, 1);
      await store.persist();
      res.json({ status: 'request_cancelled', profile: store.toPublicUser(target, viewer.id) });
      return;
    }

    if (target.isPrivate) {
      store.db.followRequests.push({
        requesterId: viewer.id,
        targetId: target.id,
        createdAt: new Date().toISOString(),
      });
      store.db.notifications.push({
        id: store.newId('ntf'),
        recipientId: target.id,
        actorId: viewer.id,
        type: 'follow_request',
        postId: null,
        message: 'requested to follow you.',
        read: false,
        createdAt: new Date().toISOString(),
      });
      await store.persist();
      res.json({ status: 'requested', profile: store.toPublicUser(target, viewer.id) });
      return;
    }

    store.db.follows.push({
      followerId: viewer.id,
      followingId: target.id,
      createdAt: new Date().toISOString(),
    });
    store.db.notifications.push({
      id: store.newId('ntf'),
      recipientId: target.id,
      actorId: viewer.id,
      type: 'follow',
      postId: null,
      message: 'started following you.',
      read: false,
      createdAt: new Date().toISOString(),
    });
    await store.persist();
    res.json({ status: 'following', profile: store.toPublicUser(target, viewer.id) });
  });

  // Notifications & Follow Requests
  app.get('/api/notifications', requireAuth, (req: AuthenticatedRequest, res) => {
    const viewer = req.currentUser!;
    const notifications = store.db.notifications
      .filter((n) => n.recipientId === viewer.id)
      .filter((n) => !n.actorId || !store.isBlockedBetween(viewer.id, n.actorId))
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .map((n) => store.toNotificationItem(n));

    const followRequests = store.db.followRequests
      .filter((r) => r.targetId === viewer.id)
      .map((r) => store.toFollowRequestItem(r, viewer.id))
      .filter((r): r is NonNullable<typeof r> => r !== null);

    const unreadCount =
      notifications.filter((n) => !n.read).length + followRequests.length;

    res.json({ notifications, followRequests, unreadCount });
  });

  app.post('/api/notifications/read', requireAuth, async (req: AuthenticatedRequest, res) => {
    const viewer = req.currentUser!;
    for (const n of store.db.notifications) {
      if (n.recipientId === viewer.id) {
        n.read = true;
      }
    }
    await store.persist();
    res.json({ ok: true });
  });

  app.post('/api/follow-requests/:requesterId/respond', requireAuth, async (req: AuthenticatedRequest, res) => {
    const viewer = req.currentUser!;
    const requesterId = req.params.requesterId;
    const action = req.body?.action === 'accept' ? 'accept' : 'decline';

    const reqIdx = store.db.followRequests.findIndex(
      (r) => r.requesterId === requesterId && r.targetId === viewer.id
    );
    if (reqIdx === -1) {
      res.status(404).json({ error: 'Follow request not found.' });
      return;
    }

    store.db.followRequests.splice(reqIdx, 1);

    if (action === 'accept') {
      if (!store.isFollowing(requesterId, viewer.id)) {
        store.db.follows.push({
          followerId: requesterId,
          followingId: viewer.id,
          createdAt: new Date().toISOString(),
        });
      }
      store.db.notifications.push({
        id: store.newId('ntf'),
        recipientId: requesterId,
        actorId: viewer.id,
        type: 'follow_accepted',
        postId: null,
        message: 'accepted your follow request.',
        read: false,
        createdAt: new Date().toISOString(),
      });
    }

    await store.persist();
    res.json({ ok: true, action });
  });

  // Blocking
  app.get('/api/blocks', requireAuth, (req: AuthenticatedRequest, res) => {
    const viewer = req.currentUser!;
    const blockedUsers = store.db.blocks
      .filter((b) => b.blockerId === viewer.id)
      .map((b) => store.db.users.find((u) => u.id === b.blockedId))
      .filter((u): u is StoredUser => Boolean(u))
      .map((u) => store.toPublicUser(u, viewer.id));

    res.json({ blockedUsers });
  });

  app.post('/api/blocks/:targetId', requireAuth, async (req: AuthenticatedRequest, res) => {
    const viewer = req.currentUser!;
    const targetId = req.params.targetId;
    if (targetId === viewer.id) {
      res.status(400).json({ error: 'You cannot block yourself.' });
      return;
    }
    const target = store.db.users.find((u) => u.id === targetId);
    if (!target) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }

    const idx = store.db.blocks.findIndex(
      (b) => b.blockerId === viewer.id && b.blockedId === targetId
    );
    let isBlocked = false;

    if (idx >= 0) {
      store.db.blocks.splice(idx, 1);
      isBlocked = false;
    } else {
      store.db.blocks.push({
        blockerId: viewer.id,
        blockedId: targetId,
        createdAt: new Date().toISOString(),
      });
      store.db.follows = store.db.follows.filter(
        (f) =>
          !(f.followerId === viewer.id && f.followingId === targetId) &&
          !(f.followerId === targetId && f.followingId === viewer.id)
      );
      store.db.followRequests = store.db.followRequests.filter(
        (r) =>
          !(r.requesterId === viewer.id && r.targetId === targetId) &&
          !(r.requesterId === targetId && r.targetId === viewer.id)
      );
      isBlocked = true;
    }

    await store.persist();
    res.json({ isBlocked });
  });

  // Reporting & User-Level Moderation
  app.post('/api/reports', requireAuth, async (req: AuthenticatedRequest, res) => {
    const viewer = req.currentUser!;
    const targetType = req.body?.targetType === 'user' ? 'user' : 'post';
    const targetId = sanitizeText(req.body?.targetId, 60);
    const reason = sanitizeText(req.body?.reason, 80);
    const details = sanitizeText(req.body?.details, 500);

    if (!targetId || !reason) {
      res.status(400).json({ error: 'Report target and reason are required.' });
      return;
    }

    const report = {
      id: store.newId('rpt'),
      reporterId: viewer.id,
      targetType: targetType as 'post' | 'user',
      targetId,
      reason,
      details,
      status: 'open' as ReportStatus,
      resolutionNote: '',
      resolvedBy: null,
      resolvedAt: null,
      createdAt: new Date().toISOString(),
    };

    store.db.reports.push(report);
    await store.persist();
    res.status(201).json({ report: store.toReportItem(report) });
  });

  app.get('/api/reports', requireAuth, (req: AuthenticatedRequest, res) => {
    const viewer = req.currentUser!;
    const list = store.db.reports
      .filter((r) => (viewer.isModerator || viewer.isAdmin ? true : r.reporterId === viewer.id))
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .map((r) => store.toReportItem(r));
    res.json({ reports: list, isModerator: viewer.isModerator || viewer.isAdmin });
  });

  app.patch('/api/reports/:id', requireAuth, async (req: AuthenticatedRequest, res) => {
    const viewer = req.currentUser!;
    if (!viewer.isModerator && !viewer.isAdmin) {
      res.status(403).json({ error: 'Moderator privileges required.' });
      return;
    }

    const report = store.db.reports.find((r) => r.id === req.params.id);
    if (!report) {
      res.status(404).json({ error: 'Report not found.' });
      return;
    }

    const action = req.body?.action;
    const resolutionNote = sanitizeText(req.body?.resolutionNote, 240);

    if (action === 'dismiss') {
      report.status = 'dismissed';
      report.resolutionNote = resolutionNote || 'Dismissed after review';
      report.resolvedBy = viewer.username;
      report.resolvedAt = new Date().toISOString();
      store.recordAdminLog(viewer, 'Dismissed report', 'report', report.id, report.resolutionNote);
    } else if (action === 'remove_post' && report.targetType === 'post') {
      const postIdx = store.db.posts.findIndex((p) => p.id === report.targetId);
      if (postIdx >= 0) {
        const removed = store.db.posts[postIdx];
        store.db.posts.splice(postIdx, 1);
        store.db.likes = store.db.likes.filter((l) => l.postId !== removed.id);
        store.db.saves = store.db.saves.filter((s) => s.postId !== removed.id);
        store.db.comments = store.db.comments.filter((c) => c.postId !== removed.id);
        store.db.notifications.push({
          id: store.newId('ntf'),
          recipientId: removed.authorId,
          actorId: null,
          type: 'moderation',
          postId: null,
          message: `A post was removed following a community guidelines review (${report.reason}).`,
          read: false,
          createdAt: new Date().toISOString(),
        });
      }
      report.status = 'action_taken';
      report.resolutionNote = resolutionNote || 'Post removed by moderation';
      report.resolvedBy = viewer.username;
      report.resolvedAt = new Date().toISOString();
      store.recordAdminLog(viewer, 'Resolved report & removed post', 'report', report.id, report.resolutionNote);
    } else if (action === 'suspend_user' && report.targetType === 'user') {
      const targetUser = store.db.users.find((u) => u.id === report.targetId);
      if (targetUser && targetUser.id !== viewer.id && !targetUser.isAdmin) {
        targetUser.isSuspended = true;
      }
      report.status = 'action_taken';
      report.resolutionNote = resolutionNote || 'Account suspended by moderation';
      report.resolvedBy = viewer.username;
      report.resolvedAt = new Date().toISOString();
      store.recordAdminLog(viewer, 'Resolved report & suspended user', 'report', report.id, report.resolutionNote);
    } else {
      res.status(400).json({ error: 'Invalid moderation action.' });
      return;
    }

    await store.persist();
    res.json({ report: store.toReportItem(report) });
  });

  // =========================================================================
  // ADMIN PANEL ROUTES (Strictly protected by requireAuth + requireAdmin)
  // =========================================================================

  app.get('/api/admin/overview', requireAuth, requireAdmin, (_req, res) => {
    res.json(store.getAdminOverview());
  });

  app.get('/api/admin/analytics', requireAuth, requireAdmin, (req: AuthenticatedRequest, res) => {
    const raw = req.query.granularity;
    const granularity = raw === 'daily' || raw === 'monthly' ? raw : 'weekly';
    res.json(store.getAdminAnalytics(granularity, req.currentUser!));
  });

  app.get('/api/admin/logs', requireAuth, requireAdmin, (_req, res) => {
    res.json({ logs: store.db.adminLogs });
  });

  // Admin: User Management
  app.get('/api/admin/users', requireAuth, requireAdmin, (req: AuthenticatedRequest, res) => {
    const viewer = req.currentUser!;
    const q = sanitizeText(req.query.q, 60).toLowerCase();
    const status = typeof req.query.status === 'string' ? req.query.status : 'all';
    const sort = typeof req.query.sort === 'string' ? req.query.sort : 'newest';

    const users = store.db.users
      .filter((u) => {
        if (status === 'active' && u.isSuspended) return false;
        if (status === 'suspended' && !u.isSuspended) return false;
        if (status === 'verified' && !u.isVerified) return false;
        if (status === 'admin' && !u.isAdmin) return false;
        if (status === 'npc' && !u.isNpc) return false;
        if (q) {
          return (
            u.username.toLowerCase().includes(q) ||
            u.displayName.toLowerCase().includes(q) ||
            u.email.toLowerCase().includes(q) ||
            u.location.toLowerCase().includes(q)
          );
        }
        return true;
      })
      .map((u) => store.toAuthUser(u))
      .sort((a, b) => {
        if (sort === 'followers') return b.followersCount - a.followersCount;
        if (sort === 'posts') return b.postsCount - a.postsCount;
        if (sort === 'name') return a.username.localeCompare(b.username);
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      });

    void viewer;
    res.json({ users });
  });

  app.post('/api/admin/users', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res) => {
    const admin = req.currentUser!;
    const username = sanitizeText(req.body?.username, 24).toLowerCase();
    const email = sanitizeText(req.body?.email, 120).toLowerCase();
    const displayName = sanitizeText(req.body?.displayName, 48);
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const bio = sanitizeText(req.body?.bio, 200);
    const location = sanitizeText(req.body?.location, 60);
    const avatarUrl =
      typeof req.body?.avatarUrl === 'string' && isValidSafeHttpOrLocalUrl(req.body.avatarUrl)
        ? req.body.avatarUrl
        : null;
    const isVerified = Boolean(req.body?.isVerified);
    const isPrivate = Boolean(req.body?.isPrivate);

    if (!/^[a-z0-9._]{3,24}$/.test(username)) {
      res.status(400).json({ error: 'Username must be 3–24 lowercase characters (a-z, 0-9, ., _).' });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: 'Valid email address is required.' });
      return;
    }
    if (displayName.length < 2) {
      res.status(400).json({ error: 'Display name must be at least 2 characters.' });
      return;
    }
    if (password.length < 6) {
      res.status(400).json({ error: 'Password must be at least 6 characters.' });
      return;
    }
    if (store.db.users.some((u) => u.username === username)) {
      res.status(409).json({ error: 'Username already exists.' });
      return;
    }
    if (store.db.users.some((u) => u.email === email)) {
      res.status(409).json({ error: 'Email already exists.' });
      return;
    }

    const now = new Date().toISOString();
    const newUser: StoredUser = {
      id: store.newId('usr'),
      username,
      email,
      displayName,
      passwordHash: hashPassword(password),
      avatarUrl,
      bio,
      website: '',
      location,
      isPrivate,
      isModerator: false,
      isAdmin: false,
      isVerified,
      verifiedAt: isVerified ? now : null,
      verificationNote: isVerified ? 'Verified on creation by administrator' : '',
      simulatedFollowersCount: 0,
      hideLikes: false,
      commentPolicy: 'everyone',
      theme: store.db.platformSettings.defaultTheme,
      isSuspended: false,
      createdAt: now,
    };

    store.db.users.push(newUser);
    store.recordAdminLog(admin, 'Created user account', 'user', `@${username}`, displayName);
    await store.persist();

    res.status(201).json({ user: store.toAuthUser(newUser) });
  });

  app.patch('/api/admin/users/:id', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res) => {
    const admin = req.currentUser!;
    const target = store.db.users.find((u) => u.id === req.params.id);
    if (!target) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }

    const body = req.body ?? {};
    if (typeof body.username === 'string') {
      const nextUsername = sanitizeText(body.username, 24).toLowerCase();
      if (!/^[a-z0-9._]{3,24}$/.test(nextUsername)) {
        res.status(400).json({ error: 'Invalid username format.' });
        return;
      }
      if (store.db.users.some((u) => u.username === nextUsername && u.id !== target.id)) {
        res.status(409).json({ error: 'That username is already taken.' });
        return;
      }
      target.username = nextUsername;
    }
    if (typeof body.displayName === 'string') {
      const dn = sanitizeText(body.displayName, 48);
      if (dn.length < 2) {
        res.status(400).json({ error: 'Display name must be at least 2 characters.' });
        return;
      }
      target.displayName = dn;
    }
    if (typeof body.bio === 'string') {
      target.bio = sanitizeText(body.bio, 200);
    }
    if (typeof body.location === 'string') {
      target.location = sanitizeText(body.location, 60);
    }
    if (body.avatarUrl === null || typeof body.avatarUrl === 'string') {
      if (body.avatarUrl === null || body.avatarUrl === '') {
        target.avatarUrl = null;
      } else if (isValidSafeHttpOrLocalUrl(body.avatarUrl)) {
        target.avatarUrl = body.avatarUrl;
      } else {
        res.status(400).json({ error: 'Invalid avatar URL.' });
        return;
      }
    }
    if (typeof body.isPrivate === 'boolean') {
      target.isPrivate = body.isPrivate;
    }

    store.recordAdminLog(admin, 'Updated user profile', 'user', `@${target.username}`);
    await store.persist();
    res.json({ user: store.toAuthUser(target) });
  });

  app.post('/api/admin/users/:id/suspend', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res) => {
    const admin = req.currentUser!;
    const target = store.db.users.find((u) => u.id === req.params.id);
    if (!target) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    if (target.id === admin.id || target.isAdmin) {
      res.status(400).json({ error: 'Administrator accounts cannot be suspended.' });
      return;
    }

    target.isSuspended = !target.isSuspended;
    store.recordAdminLog(
      admin,
      target.isSuspended ? 'Suspended user account' : 'Restored user account',
      'user',
      `@${target.username}`
    );
    await store.persist();
    res.json({ user: store.toAuthUser(target) });
  });

  app.delete('/api/admin/users/:id', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res) => {
    const admin = req.currentUser!;
    const idx = store.db.users.findIndex((u) => u.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    const target = store.db.users[idx];
    if (target.id === admin.id || target.isAdmin) {
      res.status(400).json({ error: 'Administrator accounts cannot be deleted.' });
      return;
    }

    const userPostIds = new Set(
      store.db.posts.filter((p) => p.authorId === target.id).map((p) => p.id)
    );
    store.db.users.splice(idx, 1);
    store.db.posts = store.db.posts.filter((p) => p.authorId !== target.id);
    store.db.videos = store.db.videos.filter((v) => v.authorId !== target.id);
    store.db.comments = store.db.comments.filter(
      (c) => c.authorId !== target.id && !userPostIds.has(c.postId)
    );
    store.db.likes = store.db.likes.filter(
      (l) => l.userId !== target.id && !userPostIds.has(l.postId)
    );
    store.db.saves = store.db.saves.filter(
      (s) => s.userId !== target.id && !userPostIds.has(s.postId)
    );
    store.db.follows = store.db.follows.filter(
      (f) => f.followerId !== target.id && f.followingId !== target.id
    );
    store.db.followRequests = store.db.followRequests.filter(
      (r) => r.requesterId !== target.id && r.targetId !== target.id
    );
    store.db.blocks = store.db.blocks.filter(
      (b) => b.blockerId !== target.id && b.blockedId !== target.id
    );
    store.db.notifications = store.db.notifications.filter(
      (n) => n.recipientId !== target.id && n.actorId !== target.id
    );

    store.recordAdminLog(admin, 'Deleted user account', 'user', `@${target.username}`);
    await store.persist();
    res.json({ ok: true });
  });

  // Admin: Engagement Manager
  app.post('/api/admin/engagement/followers', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res) => {
    const admin = req.currentUser!;
    const targetUserId = sanitizeText(req.body?.userId, 60);
    const mode = req.body?.mode === 'genuine' ? 'genuine' : 'simulated';
    const delta = Number(req.body?.delta ?? 0);
    const note = sanitizeText(req.body?.note, 160);
    const followerId = sanitizeText(req.body?.followerId, 60);

    const target = store.db.users.find((u) => u.id === targetUserId);
    if (!target) {
      res.status(404).json({ error: 'Target account not found.' });
      return;
    }

    const syncPosts =
      typeof req.body?.syncPosts === 'boolean' ? req.body.syncPosts : Boolean(target.isNpc);
    let postsSynced = 0;

    if (mode === 'genuine') {
      if (!followerId || followerId === target.id) {
        res.status(400).json({ error: 'Select a valid follower account.' });
        return;
      }
      const follower = store.db.users.find((u) => u.id === followerId);
      if (!follower) {
        res.status(404).json({ error: 'Follower account not found.' });
        return;
      }
      const existingIdx = store.db.follows.findIndex(
        (f) => f.followerId === follower.id && f.followingId === target.id
      );
      if (delta >= 0) {
        if (existingIdx === -1) {
          store.db.follows.push({
            followerId: follower.id,
            followingId: target.id,
            createdAt: new Date().toISOString(),
          });
          store.recordAdminLog(
            admin,
            'Added genuine follow link',
            'engagement',
            `@${follower.username} → @${target.username}`,
            note || 'Administered account follow connection'
          );
        }
      } else if (existingIdx >= 0) {
        store.db.follows.splice(existingIdx, 1);
        store.recordAdminLog(
          admin,
          'Removed genuine follow link',
          'engagement',
          `@${follower.username} ✕ @${target.username}`,
          note || 'Removed administered follow connection'
        );
      }
    } else {
      if (!Number.isFinite(delta) || delta === 0 || Math.abs(delta) > 250000) {
        res.status(400).json({ error: 'Enter a valid non-zero follower adjustment (max 250,000).' });
        return;
      }
      const prev = target.simulatedFollowersCount || 0;
      target.simulatedFollowersCount = Math.max(0, prev + Math.trunc(delta));
      const actualChange = target.simulatedFollowersCount - prev;
      store.recordAdminLog(
        admin,
        actualChange >= 0 ? 'Added simulated followers' : 'Removed simulated followers',
        'engagement',
        `@${target.username} (${actualChange >= 0 ? `+${actualChange}` : actualChange})`,
        note || 'Testing/correction adjustment (simulated)'
      );
    }

    if (syncPosts) {
      postsSynced = store.syncUserPostsEngagement(target.id);
    }

    await store.persist();
    res.json({ user: store.toAuthUser(target), postsSynced });
  });

  // Admin: NPC Meme Ecosystem Controls
  app.post('/api/admin/npcs/spawn', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res) => {
    const admin = req.currentUser!;
    const rawTier = req.body?.tier;
    const tier: NpcTier =
      rawTier === 'micro' || rawTier === 'mid' || rawTier === 'viral' ? rawTier : 'random';
    const result = store.spawnNpcAccount(tier, admin);
    await store.persist();
    res.status(201).json(result);
  });

  app.post('/api/admin/npcs/wave', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res) => {
    const admin = req.currentUser!;
    const count = Number(req.body?.count ?? 3);
    const result = store.triggerNpcMemeWave(Number.isFinite(count) ? count : 3, admin);
    await store.persist();
    res.json(result);
  });

  app.post('/api/admin/npcs/rebalance', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res) => {
    const admin = req.currentUser!;
    const result = store.randomizeNpcFollowersAndSync(admin);
    await store.persist();
    res.json(result);
  });

  app.post('/api/admin/engagement/likes', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res) => {
    const admin = req.currentUser!;
    const postId = sanitizeText(req.body?.postId, 60);
    const delta = Number(req.body?.delta ?? 0);
    const note = sanitizeText(req.body?.note, 160);

    const post = store.db.posts.find((p) => p.id === postId);
    if (!post) {
      res.status(404).json({ error: 'Post not found.' });
      return;
    }
    if (!Number.isFinite(delta) || delta === 0 || Math.abs(delta) > 100000) {
      res.status(400).json({ error: 'Enter a valid non-zero like adjustment (max 100,000).' });
      return;
    }

    const prev = post.simulatedLikesCount || 0;
    post.simulatedLikesCount = Math.max(0, prev + Math.trunc(delta));
    const actualChange = post.simulatedLikesCount - prev;
    const author = store.db.users.find((u) => u.id === post.authorId);

    store.recordAdminLog(
      admin,
      actualChange >= 0 ? 'Added simulated post likes' : 'Removed simulated post likes',
      'engagement',
      `${post.id} (@${author?.username ?? 'unknown'}) ${actualChange >= 0 ? `+${actualChange}` : actualChange}`,
      note || 'Testing/correction adjustment (simulated)'
    );
    await store.persist();

    res.json({ post: store.toPostItem(post, admin, true) });
  });

  // Admin: Verification Manager
  app.post('/api/admin/users/:id/verify', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res) => {
    const admin = req.currentUser!;
    const target = store.db.users.find((u) => u.id === req.params.id);
    if (!target) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }

    const isVerified = Boolean(req.body?.isVerified);
    const verificationNote = sanitizeText(req.body?.verificationNote, 200);

    target.isVerified = isVerified;
    target.verifiedAt = isVerified ? new Date().toISOString() : null;
    target.verificationNote = isVerified ? verificationNote : '';

    store.recordAdminLog(
      admin,
      isVerified ? 'Granted verification badge' : 'Removed verification badge',
      'verification',
      `@${target.username}`,
      verificationNote || (isVerified ? 'Verified by administrator' : 'Badge revoked')
    );
    await store.persist();

    res.json({ user: store.toAuthUser(target) });
  });

  // Admin: Posts & Media
  app.get('/api/admin/posts', requireAuth, requireAdmin, (req: AuthenticatedRequest, res) => {
    const admin = req.currentUser!;
    const q = sanitizeText(req.query.q, 60).toLowerCase();
    const category = typeof req.query.category === 'string' ? req.query.category : 'All';
    const sort = typeof req.query.sort === 'string' ? req.query.sort : 'newest';

    const posts = [...store.db.posts]
      .map((p) => store.toPostItem(p, admin, true))
      .filter((p): p is NonNullable<typeof p> => p !== null)
      .filter((p) => {
        if (category === 'Featured' && !p.isFeatured) return false;
        if (category !== 'All' && category !== 'Featured' && p.category !== category) return false;
        if (q) {
          return (
            p.caption.toLowerCase().includes(q) ||
            p.author.username.toLowerCase().includes(q) ||
            p.location.toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => {
        if (sort === 'views') return b.viewsCount - a.viewsCount;
        if (sort === 'likes') return b.likesCount - a.likesCount;
        if (sort === 'comments') return b.commentsCount - a.commentsCount;
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      });

    res.json({ posts });
  });

  app.patch('/api/admin/posts/:id', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res) => {
    const admin = req.currentUser!;
    const post = store.db.posts.find((p) => p.id === req.params.id);
    if (!post) {
      res.status(404).json({ error: 'Post not found.' });
      return;
    }

    const body = req.body ?? {};
    const changes: string[] = [];

    if (typeof body.caption === 'string') {
      post.caption = sanitizeText(body.caption, 1000);
      changes.push('caption updated');
    }
    if (typeof body.location === 'string') {
      post.location = sanitizeText(body.location, 60);
      changes.push('location updated');
    }
    if (typeof body.category === 'string' && ALLOWED_CATEGORIES.includes(body.category as PostCategory)) {
      post.category = body.category as PostCategory;
      changes.push(`category → ${body.category}`);
    }
    if (typeof body.isFeatured === 'boolean') {
      post.isFeatured = body.isFeatured;
      changes.push(body.isFeatured ? 'featured' : 'unfeatured');
    }

    store.recordAdminLog(admin, 'Updated post', 'post', post.id, changes.join(', '));
    await store.persist();
    res.json({ post: store.toPostItem(post, admin, true) });
  });

  // Admin: Video Manager
  app.post('/api/admin/videos/upload', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res) => {
    const dataUrl = typeof req.body?.dataUrl === 'string' ? req.body.dataUrl : '';
    const match = /^data:(video\/(?:mp4|webm));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
    if (!match) {
      res.status(400).json({ error: 'Please upload a valid MP4 or WebM video.' });
      return;
    }

    const buffer = Buffer.from(match[2], 'base64');
    if (buffer.length === 0 || buffer.length > MAX_VIDEO_BYTES) {
      res.status(400).json({ error: 'Video file must be smaller than 14 MB.' });
      return;
    }

    const detected = detectVideoExtension(buffer, match[1]);
    if (!detected) {
      res.status(400).json({ error: 'Unsupported or corrupted video container format.' });
      return;
    }

    const filename = `${crypto.randomUUID()}.${detected.ext}`;
    const targetPath = path.resolve(VIDEO_UPLOAD_DIR, filename);
    if (!targetPath.startsWith(VIDEO_UPLOAD_DIR + path.sep)) {
      res.status(403).json({ error: 'Invalid video upload path.' });
      return;
    }

    await fs.promises.writeFile(targetPath, buffer);
    res.status(201).json({ url: `/api/uploads/videos/${filename}` });
  });

  app.get('/api/admin/videos', requireAuth, requireAdmin, (req, res) => {
    const status = typeof req.query.status === 'string' ? req.query.status : 'all';
    const category = typeof req.query.category === 'string' ? req.query.category : 'All';

    const videos = [...store.db.videos]
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .filter((v) => {
        if (status === 'featured' && !v.isFeatured) return false;
        if (status !== 'all' && status !== 'featured' && v.status !== status) return false;
        if (category !== 'All' && v.category !== category) return false;
        return true;
      })
      .map((v) => store.toVideoItem(v));

    res.json({ videos });
  });

  app.post('/api/admin/videos', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res) => {
    const admin = req.currentUser!;
    const title = sanitizeText(req.body?.title, 100);
    const description = sanitizeText(req.body?.description, 400);
    const videoUrl = sanitizeText(req.body?.videoUrl, 400);
    const rawThumbnail = sanitizeText(req.body?.thumbnailUrl, 300);
    const sourceType = req.body?.sourceType === 'upload' ? 'upload' : 'link';
    const category: VideoCategory = ALLOWED_VIDEO_CATEGORIES.includes(req.body?.category)
      ? req.body.category
      : 'Cinematography';
    const status: VideoStatus =
      req.body?.status === 'pending' || req.body?.status === 'rejected'
        ? req.body.status
        : 'approved';
    const isFeatured = Boolean(req.body?.isFeatured);

    if (title.length < 2) {
      res.status(400).json({ error: 'Video title must be at least 2 characters.' });
      return;
    }
    if (!isValidAuthorizedVideoUrl(videoUrl)) {
      res.status(400).json({
        error: 'Provide an uploaded video or an authorized public HTTPS video URL.',
      });
      return;
    }
    const thumbnailUrl =
      rawThumbnail && isValidSafeHttpOrLocalUrl(rawThumbnail)
        ? rawThumbnail
        : '/src/assets/images/post_brutalist_arch_1796510766570.jpg';

    const video = {
      id: store.newId('vid'),
      authorId: admin.id,
      title,
      description,
      category,
      sourceType: sourceType as 'upload' | 'link',
      videoUrl,
      thumbnailUrl,
      status,
      isFeatured,
      viewsCount: 0,
      createdAt: new Date().toISOString(),
    };

    store.db.videos.unshift(video);
    store.recordAdminLog(
      admin,
      sourceType === 'upload' ? 'Uploaded video' : 'Imported video link',
      'video',
      title,
      `${category} · ${status}`
    );
    await store.persist();

    res.status(201).json({ video: store.toVideoItem(video) });
  });

  app.patch('/api/admin/videos/:id', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res) => {
    const admin = req.currentUser!;
    const video = store.db.videos.find((v) => v.id === req.params.id);
    if (!video) {
      res.status(404).json({ error: 'Video not found.' });
      return;
    }

    const body = req.body ?? {};
    const changes: string[] = [];

    if (typeof body.title === 'string') {
      const t = sanitizeText(body.title, 100);
      if (t.length >= 2) {
        video.title = t;
        changes.push('title');
      }
    }
    if (typeof body.description === 'string') {
      video.description = sanitizeText(body.description, 400);
      changes.push('description');
    }
    if (typeof body.category === 'string' && ALLOWED_VIDEO_CATEGORIES.includes(body.category as VideoCategory)) {
      video.category = body.category as VideoCategory;
      changes.push(`category → ${body.category}`);
    }
    if (body.status === 'approved' || body.status === 'rejected' || body.status === 'pending') {
      video.status = body.status;
      changes.push(`status → ${body.status}`);
    }
    if (typeof body.isFeatured === 'boolean') {
      video.isFeatured = body.isFeatured;
      changes.push(body.isFeatured ? 'featured' : 'unfeatured');
    }

    store.recordAdminLog(admin, 'Updated video', 'video', video.title, changes.join(', '));
    await store.persist();
    res.json({ video: store.toVideoItem(video) });
  });

  app.delete('/api/admin/videos/:id', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res) => {
    const admin = req.currentUser!;
    const idx = store.db.videos.findIndex((v) => v.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Video not found.' });
      return;
    }
    const [removed] = store.db.videos.splice(idx, 1);
    store.recordAdminLog(admin, 'Deleted video', 'video', removed.title);
    await store.persist();
    res.json({ ok: true });
  });

  // Admin: Platform Settings, Export & Backup/Restore
  app.get('/api/admin/settings', requireAuth, requireAdmin, (_req, res) => {
    res.json({ settings: store.db.platformSettings });
  });

  app.patch('/api/admin/settings', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res) => {
    const admin = req.currentUser!;
    const body = req.body ?? {};
    const ps = store.db.platformSettings;

    if (typeof body.platformName === 'string') {
      const name = sanitizeText(body.platformName, 32);
      if (name.length >= 2) ps.platformName = name;
    }
    if (typeof body.logoText === 'string') {
      const lt = sanitizeText(body.logoText, 24);
      if (lt.length >= 1) ps.logoText = lt;
    }
    if (body.logoUrl === null || typeof body.logoUrl === 'string') {
      if (body.logoUrl === null || body.logoUrl === '') {
        ps.logoUrl = null;
      } else if (isValidSafeHttpOrLocalUrl(body.logoUrl)) {
        ps.logoUrl = body.logoUrl;
      }
    }
    if (typeof body.defaultTheme === 'string' && ALLOWED_THEMES.includes(body.defaultTheme as ThemeMode)) {
      ps.defaultTheme = body.defaultTheme as ThemeMode;
    }
    if (typeof body.allowRegistration === 'boolean') {
      ps.allowRegistration = body.allowRegistration;
    }
    if (typeof body.requirePrivateByDefault === 'boolean') {
      ps.requirePrivateByDefault = body.requirePrivateByDefault;
    }
    if (typeof body.videoDiscoveryEnabled === 'boolean') {
      ps.videoDiscoveryEnabled = body.videoDiscoveryEnabled;
    }

    store.recordAdminLog(admin, 'Updated platform settings', 'settings', ps.platformName);
    await store.persist();
    res.json({ settings: ps });
  });

  app.get('/api/admin/export', requireAuth, requireAdmin, (req: AuthenticatedRequest, res) => {
    const admin = req.currentUser!;
    store.recordAdminLog(admin, 'Exported platform data', 'system', 'JSON Snapshot');
    void store.persist();
    res.json(store.exportSanitizedDatabase());
  });

  app.post('/api/admin/restore', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res) => {
    const admin = req.currentUser!;
    const backup = req.body?.backup;
    if (!backup || typeof backup !== 'object') {
      res.status(400).json({ error: 'Invalid backup payload.' });
      return;
    }
    try {
      store.restoreFromBackup(backup, admin);
      await store.persist();
      res.json({ ok: true, settings: store.db.platformSettings });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Failed to restore backup.',
      });
    }
  });

  // Consistent JSON error handler for API requests
  app.use('/api', (err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    const message = err instanceof Error ? err.message : 'Internal server error.';
    res.status(500).json({ error: message });
  });

  return app;
}
