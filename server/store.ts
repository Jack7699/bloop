import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import type {
  AdminAnalyticsData,
  AdminAnalyticsSeriesPoint,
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
  ReportStatus,
  ThemeMode,
  UserPublic,
  VideoCategory,
  VideoItem,
  VideoStatus,
} from '../src/types/bloop';

export interface StoredUser {
  id: string;
  username: string;
  email: string;
  displayName: string;
  passwordHash: string | null;
  isDemo?: boolean;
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
  simulatedFollowersCount: number;
  hideLikes: boolean;
  commentPolicy: CommentPolicy;
  theme: ThemeMode;
  isSuspended: boolean;
  createdAt: string;
}

export interface StoredPost {
  id: string;
  authorId: string;
  imageUrl: string;
  caption: string;
  category: PostCategory;
  location: string;
  filter: PostFilter;
  isFeatured: boolean;
  simulatedLikesCount: number;
  viewsCount: number;
  simulatedSavesCount: number;
  createdAt: string;
}

export interface StoredVideo {
  id: string;
  authorId: string;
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

export interface StoredComment {
  id: string;
  postId: string;
  authorId: string;
  text: string;
  createdAt: string;
}

export interface StoredLike {
  userId: string;
  postId: string;
  createdAt: string;
}

export interface StoredSave {
  userId: string;
  postId: string;
  createdAt: string;
}

export interface StoredFollow {
  followerId: string;
  followingId: string;
  createdAt: string;
}

export interface StoredFollowRequest {
  requesterId: string;
  targetId: string;
  createdAt: string;
}

export interface StoredBlock {
  blockerId: string;
  blockedId: string;
  createdAt: string;
}

export interface StoredNotification {
  id: string;
  recipientId: string;
  actorId: string | null;
  type: NotificationItem['type'];
  postId: string | null;
  message: string;
  read: boolean;
  createdAt: string;
}

export interface StoredReport {
  id: string;
  reporterId: string;
  targetType: 'post' | 'user';
  targetId: string;
  reason: string;
  details: string;
  status: ReportStatus;
  resolutionNote: string;
  resolvedBy: string | null;
  resolvedAt: string | null;
  createdAt: string;
}

export interface BloopDatabase {
  users: StoredUser[];
  posts: StoredPost[];
  videos: StoredVideo[];
  comments: StoredComment[];
  likes: StoredLike[];
  saves: StoredSave[];
  follows: StoredFollow[];
  followRequests: StoredFollowRequest[];
  blocks: StoredBlock[];
  notifications: StoredNotification[];
  reports: StoredReport[];
  adminLogs: AdminLogItem[];
  platformSettings: PlatformSettings;
  migrations?: {
    clearedVerifiedBadgesV1?: boolean;
  };
}

const IS_SERVERLESS_FS = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);
const BUNDLED_DB_FILE = path.resolve(process.cwd(), 'data', 'bloop-db.json');

function resolveWritableDataDir(): string {
  if (!IS_SERVERLESS_FS) {
    const localDir = path.resolve(process.cwd(), 'data');
    try {
      fs.mkdirSync(localDir, { recursive: true });
      fs.accessSync(localDir, fs.constants.W_OK);
      return localDir;
    } catch {
      // Fallback to tmp when workspace directory is read-only
    }
  }
  const tmpDir = path.join(os.tmpdir(), 'bloop-data');
  try {
    fs.mkdirSync(tmpDir, { recursive: true });
  } catch {
    // Ignore if tmp creation fails
  }
  return tmpDir;
}

export const DATA_DIR = resolveWritableDataDir();
export const UPLOAD_DIR = path.resolve(DATA_DIR, 'uploads');
const DB_FILE = path.resolve(DATA_DIR, 'bloop-db.json');

const MARA_DEFAULT_PASSWORD_HASH =
  'fcb6031c0adecd4c3d2bda887c6595ec:7cf447ac00f6433df51b8416f8d5734e7744bcb9adea51fac6ef6505688849ebe1a71c022c303ba236c6e0ee3697a2a9ae3198d84cfec75ba28f3a921a9b92f4';

function getInitialMaraPasswordHash(): string {
  const envPw = process.env.ADMIN_INITIAL_PASSWORD;
  if (typeof envPw === 'string' && envPw.length >= 6) {
    const salt = crypto.randomBytes(16).toString('hex');
    const derived = crypto.scryptSync(envPw, salt, 64).toString('hex');
    return `${salt}:${derived}`;
  }
  return MARA_DEFAULT_PASSWORD_HASH;
}

function hoursAgo(hours: number): string {
  return new Date(Date.now() - hours * 3600 * 1000).toISOString();
}

function randomInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function pickRandom<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

export type NpcTier = 'random' | 'micro' | 'mid' | 'viral';

function rollFollowersForTier(tier: NpcTier): number {
  const chosen: Exclude<NpcTier, 'random'> =
    tier === 'random'
      ? pickRandom(['micro', 'micro', 'mid', 'mid', 'viral'] as const)
      : tier;
  if (chosen === 'micro') return randomInt(95, 740);
  if (chosen === 'mid') return randomInt(2200, 14800);
  return randomInt(36000, 148000);
}

export function calculateEngagementFromFollowers(followersCount: number): {
  viewsCount: number;
  simulatedLikesCount: number;
  targetCommentsCount: number;
  simulatedSavesCount: number;
} {
  const safeFollowers = Math.max(10, followersCount);
  const reachMultiplier = 0.52 + Math.random() * 0.96;
  const viewsCount = Math.max(28, Math.round(safeFollowers * reachMultiplier) + randomInt(14, 72));
  const likeRate = 0.065 + Math.random() * 0.065;
  const simulatedLikesCount = Math.max(3, Math.round(viewsCount * likeRate));
  const saveRate = 0.09 + Math.random() * 0.14;
  const simulatedSavesCount = Math.max(1, Math.round(simulatedLikesCount * saveRate));
  const targetCommentsCount = Math.min(
    24,
    Math.max(1, Math.round(Math.pow(simulatedLikesCount, 0.43) * (0.42 + Math.random() * 0.48)))
  );
  return {
    viewsCount,
    simulatedLikesCount,
    targetCommentsCount,
    simulatedSavesCount,
  };
}

const MEME_POST_TEMPLATES: {
  imageUrl: string;
  caption: string;
  location: string;
  filter: PostFilter;
  category: PostCategory;
}[] = [
  {
    imageUrl: '/src/assets/images/color_meme_cat_coffee_1796512527584.jpg',
    caption: 'Me staring into my third iced coffee pretending it will retroactively fix my entire sleep schedule.',
    location: 'Corner Roastery',
    filter: 'vivid',
    category: 'Memes',
  },
  {
    imageUrl: '/src/assets/images/color_meme_frog_desk_1796512527175.jpg',
    caption: 'Sending "hope this helps!" after pasting the exact link the person already clicked.',
    location: 'Open Tab HQ',
    filter: 'original',
    category: 'Memes',
  },
  {
    imageUrl: '/src/assets/images/color_meme_shiba_laptop_1796512529454.jpg',
    caption: 'Closing 34 browser tabs at 5:01 PM like I am sealing a vault of ancient secrets.',
    location: 'Home Studio',
    filter: 'warm',
    category: 'Memes',
  },
  {
    imageUrl: '/src/assets/images/meme_cat_3am_laptop_1796512251101.jpg',
    caption: 'Me at 03:14 AM renaming one variable and convincing myself it counts as deep focus work.',
    location: 'Desk Lamp District',
    filter: 'original',
    category: 'Memes',
  },
  {
    imageUrl: '/src/assets/images/meme_pigeon_boss_1796512251125.jpg',
    caption: 'Nobody: ... That one pigeon outside the coffee shop waiting to audit your morning commute:',
    location: 'Downtown Ledge',
    filter: 'noir',
    category: 'Memes',
  },
  {
    imageUrl: '/src/assets/images/meme_statue_phone_1796512251643.jpg',
    caption: 'Opening your phone after a 20-minute nap to 47 unread group chat messages about dinner plans.',
    location: 'Gallery Wing IV',
    filter: 'original',
    category: 'Memes',
  },
  {
    imageUrl: '/src/assets/images/meme_dog_meeting_1796512251554.jpg',
    caption: '"Let us take this offline and circle back" — me silently watching the meeting hit minute 58.',
    location: 'Boardroom B',
    filter: 'silver',
    category: 'Memes',
  },
  {
    imageUrl: '/src/assets/images/meme_skeleton_waiting_1796512251872.jpg',
    caption: 'Still waiting for "just left the house, 5 minutes away" to actually materialize.',
    location: 'Bench 02',
    filter: 'original',
    category: 'Memes',
  },
  {
    imageUrl: '/src/assets/images/meme_raccoon_developer_1796512251457.jpg',
    caption: 'Me squinting at the Friday 16:59 Slack message that starts with "Quick question before you log off..."',
    location: 'Home Studio',
    filter: 'noir',
    category: 'Memes',
  },
  {
    imageUrl: '/src/assets/images/color_meme_cat_coffee_1796512527584.jpg',
    caption: 'Ordering an oat latte solely as an emotional support beverage while answering two emails.',
    location: 'Canal Espresso',
    filter: 'warm',
    category: 'Memes',
  },
  {
    imageUrl: '/src/assets/images/color_meme_frog_desk_1796512527175.jpg',
    caption: 'When someone says "quick 5-minute sync" and sends a 45-minute calendar invite.',
    location: 'Remote Desk',
    filter: 'vivid',
    category: 'Memes',
  },
  {
    imageUrl: '/src/assets/images/color_meme_shiba_laptop_1796512529454.jpg',
    caption: 'Reading my own commit messages from six months ago like I am decoding a treasure map.',
    location: 'Workstation 09',
    filter: 'original',
    category: 'Memes',
  },
];

const COLORFUL_PHOTO_TEMPLATES: {
  imageUrl: string;
  caption: string;
  location: string;
  filter: PostFilter;
  category: PostCategory;
}[] = [
  {
    imageUrl: '/src/assets/images/color_neon_street_tokyo_1796512528193.jpg',
    caption: 'Electric magenta and cyan reflections bleeding across rain-slick asphalt after midnight.',
    location: 'Shinjuku, Tokyo',
    filter: 'vivid',
    category: 'Street',
  },
  {
    imageUrl: '/src/assets/images/color_coastal_arch_1796512528700.jpg',
    caption: 'Terracotta plaster catching the last Mediterranean sun over deep cobalt water.',
    location: 'Amalfi Coast',
    filter: 'warm',
    category: 'Architecture',
  },
  {
    imageUrl: '/src/assets/images/color_portrait_sunlight_1796512529413.jpg',
    caption: 'Golden hour rim light hitting emerald silk and warm studio amber.',
    location: 'Lisbon',
    filter: 'original',
    category: 'Portrait',
  },
  {
    imageUrl: '/src/assets/images/color_neon_street_tokyo_1796512528193.jpg',
    caption: 'Wet crosswalk geometry lit by convenience store signage and taillight trails.',
    location: 'Euljiro, Seoul',
    filter: 'original',
    category: 'Street',
  },
  {
    imageUrl: '/src/assets/images/color_coastal_arch_1796512528700.jpg',
    caption: 'Curved limestone arches framing noon sky against warm ochre stone.',
    location: 'Palma, Mallorca',
    filter: 'vivid',
    category: 'Architecture',
  },
  {
    imageUrl: '/src/assets/images/color_portrait_sunlight_1796512529413.jpg',
    caption: 'Soft 50mm frame captured twenty minutes before sunset on rooftop terrace.',
    location: 'Roma Norte, CDMX',
    filter: 'warm',
    category: 'Editorial',
  },
  {
    imageUrl: '/src/assets/images/post_espresso_still_1796510768181.jpg',
    caption: 'Morning ceramic study with fresh notebooks before the city wakes up.',
    location: 'Brera, Milan',
    filter: 'warm',
    category: 'Still Life',
  },
  {
    imageUrl: '/src/assets/images/post_street_rain_1796510767027.jpg',
    caption: 'Umbrellas and warm streetlamp glow after an unexpected evening downpour.',
    location: 'Taipei',
    filter: 'original',
    category: 'Street',
  },
];

const NPC_COMMENT_POOL = [
  'Too real, delete this immediately.',
  'I feel personally called out by this frame.',
  'Sent this to three group chats with zero context.',
  'The color palette on this shot is unreal.',
  'Actually laughed out loud at 2am.',
  'This belongs in a museum wing.',
  'Zero lies detected here.',
  'Peak internet right here.',
  'Why is this literally my entire Tuesday.',
  'Save button hit before the caption even finished loading.',
  'The lighting and composition hit so cleanly.',
  'Frame it and hang it above my desk.',
  'Not me seeing this while doing the exact same thing.',
  'Unreasonably accurate.',
  '10/10 cinema.',
  'Instant bookmark, love the tones here.',
];

const BATCH_FIFTY_HANDLES: {
  username: string;
  displayName: string;
  location: string;
  focus: 'meme' | 'photo';
  tier: Exclude<NpcTier, 'random'>;
  verified?: boolean;
  bio: string;
}[] = [
  { username: 'neon.ramen', displayName: 'Kenji Sato', location: 'Tokyo', focus: 'photo', tier: 'viral', verified: false, bio: 'Rainy neon alleyways, 35mm night walks, and late-night ramen spots.' },
  { username: 'citrus.frames', displayName: 'Sofia Rossi', location: 'Amalfi', focus: 'photo', tier: 'viral', verified: false, bio: 'Sun-drenched Mediterranean coastlines, terracotta stone, and cobalt shadows.' },
  { username: 'amber.portrait', displayName: 'Camila Vega', location: 'Mexico City', focus: 'photo', tier: 'mid', verified: false, bio: 'Natural sunlight portraits and editorial color studies.' },
  { username: 'latte.panic', displayName: 'Latte Panic', location: 'Brooklyn', focus: 'meme', tier: 'viral', verified: false, bio: 'Daily espresso-fueled internet humor and feline overthinking.' },
  { username: 'shiba.builds', displayName: 'Shiba Builds', location: 'San Francisco', focus: 'meme', tier: 'viral', verified: false, bio: 'Shipping features, breaking staging, blaming cache.' },
  { username: 'frog.calendar', displayName: 'Calendar Frog', location: 'Austin', focus: 'meme', tier: 'mid', verified: false, bio: 'Surviving back-to-back syncs one lily pad at a time.' },
  { username: 'pastel.arch', displayName: 'Lukas Lind', location: 'Copenhagen', focus: 'photo', tier: 'mid', verified: false, bio: 'Nordic color blocks, curves, and playful urban geometry.' },
  { username: 'seoul.afterdark', displayName: 'Minji Park', location: 'Seoul', focus: 'photo', tier: 'mid', verified: false, bio: 'Neon signage, subway reflections, and warm tungsten nights.' },
  { username: 'solar.grain', displayName: 'Mateo Silva', location: 'Lisbon', focus: 'photo', tier: 'mid', verified: false, bio: 'Warm Kodachrome tones across Atlantic stairs and tram lines.' },
  { username: 'tab.hoarder', displayName: '99 Open Tabs', location: 'Toronto', focus: 'meme', tier: 'mid', verified: false, bio: 'My RAM is screaming and I will close zero tabs today.' },
  { username: 'azure.tiles', displayName: 'Ines Duarte', location: 'Porto', focus: 'photo', tier: 'micro', verified: false, bio: 'Hand-painted azulejos and sunlit laundry mornings.' },
  { username: 'mondays.jpg', displayName: 'Monday Club', location: 'Chicago', focus: 'meme', tier: 'mid', verified: false, bio: 'Documenting the exact face you make when someone says "quick call."' },
  { username: 'coral.studio', displayName: 'Nadia Haddad', location: 'Marseille', focus: 'photo', tier: 'mid', verified: false, bio: 'Sculptural light, warm clay facades, and seaside portraiture.' },
  { username: 'midnight.snack', displayName: 'Midnight Snack', location: 'Los Angeles', focus: 'meme', tier: 'viral', verified: false, bio: 'Memes for people who eat cereal at 1:45 AM.' },
  { username: 'prism.walk', displayName: 'Hana Watanabe', location: 'Osaka', focus: 'photo', tier: 'micro', verified: false, bio: 'Vibrant crosswalks, vending machines, and umbrella hues.' },
  { username: 'ctrl.z.daily', displayName: 'Ctrl Z Daily', location: 'Berlin', focus: 'meme', tier: 'mid', verified: false, bio: 'Creative disasters, design revisions, and client feedback memes.' },
  { username: 'terracotta.sun', displayName: 'Marco Bellini', location: 'Palermo', focus: 'photo', tier: 'micro', verified: false, bio: 'Warm afternoon light on limestone arches and balconies.' },
  { username: 'snooze.button', displayName: 'Snooze Dept', location: 'London', focus: 'meme', tier: 'micro', verified: false, bio: 'Professional alarm ignorer and iced matcha advocate.' },
  { username: 'cobalt.cinema', displayName: 'Theo Laurent', location: 'Lyon', focus: 'photo', tier: 'mid', verified: false, bio: 'Cinematic street stills graded in deep blues and crimson.' },
  { username: 'pigeon.ceo', displayName: 'Pigeon CEO', location: 'New York', focus: 'meme', tier: 'viral', verified: false, bio: 'Breadcrumbs quarterly earnings and sidewalk executive leadership.' },
  { username: 'velvet.hour', displayName: 'Aria Chen', location: 'Taipei', focus: 'photo', tier: 'mid', verified: false, bio: 'Twilight rooftops, wet asphalt, and glowing storefronts.' },
  { username: 'oops.replied', displayName: 'Oops Replied', location: 'Dublin', focus: 'meme', tier: 'micro', verified: false, bio: 'Overanalyzing a two-word text for six hours straight.' },
  { username: 'ochre.light', displayName: 'Diego Morales', location: 'Oaxaca', focus: 'photo', tier: 'micro', verified: false, bio: 'Courtyard shadows, vibrant walls, and morning market light.' },
  { username: 'snack.overflow', displayName: 'Snack Overflow', location: 'Seattle', focus: 'meme', tier: 'mid', verified: false, bio: 'Debugged for four hours. Forgot a semicolon. Going outside now.' },
  { username: 'indigo.lens', displayName: 'Priya Nair', location: 'Mumbai', focus: 'photo', tier: 'mid', verified: false, bio: 'Monsoon reflections, textile colors, and lively street portraits.' },
  { username: 'nap.agenda', displayName: 'Nap Agenda', location: 'Melbourne', focus: 'meme', tier: 'micro', verified: false, bio: 'Turning a 15-minute power nap into a 3-hour time jump.' },
  { username: 'sunlit.linen', displayName: 'Clara Lindholm', location: 'Stockholm', focus: 'photo', tier: 'micro', verified: false, bio: 'Warm still lifes, ceramic vessels, and golden curtains.' },
  { username: 'pixel.yawn', displayName: 'Pixel Yawn', location: 'Warsaw', focus: 'meme', tier: 'micro', verified: false, bio: 'Quiet relatable chaos in crisp 4:3 frames.' },
  { username: 'magenta.rain', displayName: 'Yuna Kim', location: 'Busan', focus: 'photo', tier: 'mid', verified: false, bio: 'Harbor fog meets neon billboards.' },
  { username: 'inbox.zero.lies', displayName: 'Inbox Lies', location: 'Boston', focus: 'meme', tier: 'mid', verified: false, bio: 'Currently 412 unread messages away from inner peace.' },
  { username: 'saffron.street', displayName: 'Omar Farooq', location: 'Marrakesh', focus: 'photo', tier: 'mid', verified: false, bio: 'Spice market textures, sunlit archways, and candid street warmth.' },
  { username: 'cat.spreadsheet', displayName: 'Spreadsheet Cat', location: 'Amsterdam', focus: 'meme', tier: 'viral', verified: false, bio: 'Staring blankly at Q4 forecasts until snacks arrive.' },
  { username: 'gold.coast.film', displayName: 'Maya Brooks', location: 'Santa Barbara', focus: 'photo', tier: 'micro', verified: false, bio: 'Pacific sunsets, salt air, and medium-format color.' },
  { username: 'wifi.dropped', displayName: 'WiFi Dropped', location: 'Denver', focus: 'meme', tier: 'micro', verified: false, bio: 'Reconnecting to reality since 2021.' },
  { username: 'mint.facade', displayName: 'Hugo Becker', location: 'Hamburg', focus: 'photo', tier: 'micro', verified: false, bio: 'Pastel apartment facades and harbor geometry.' },
  { username: 'deadline.ghost', displayName: 'Deadline Ghost', location: 'Montreal', focus: 'meme', tier: 'mid', verified: false, bio: 'Working fastest in the final 12 minutes before any due date.' },
  { username: 'emerald.portrait', displayName: 'Zoe Alvarez', location: 'Buenos Aires', focus: 'photo', tier: 'mid', verified: false, bio: 'Warm skin tones, botanical studios, and candid smiles.' },
  { username: 'vibe.compiler', displayName: 'Vibe Compiler', location: 'Zurich', focus: 'meme', tier: 'micro', verified: false, bio: 'It works on my machine and that is emotionally enough.' },
  { username: 'tangerine.sky', displayName: 'Liam OConnor', location: 'Sydney', focus: 'photo', tier: 'mid', verified: false, bio: 'Dawn ocean pools and warm sandstone horizons.' },
  { username: 'tea.overthink', displayName: 'Tea Overthink', location: 'Edinburgh', focus: 'meme', tier: 'micro', verified: false, bio: 'Steeping chamomile while replaying a conversation from 2018.' },
  { username: 'ruby.crosswalk', displayName: 'Riku Tanaka', location: 'Yokohama', focus: 'photo', tier: 'micro', verified: false, bio: 'Saturated night streetscapes and neon umbrella reflections.' },
  { username: 'dog.standup', displayName: 'Standup Dog', location: 'Portland', focus: 'meme', tier: 'mid', verified: false, bio: '"No blockers today" (everything is on fire).' },
  { username: 'skyline.pastel', displayName: 'Elena Novak', location: 'Prague', focus: 'photo', tier: 'micro', verified: false, bio: 'Early tram lines, pink sunrises, and copper roofs.' },
  { username: 'ghosted.by.sleep', displayName: 'No Sleep Club', location: 'Seoul', focus: 'meme', tier: 'viral', verified: false, bio: 'Wide awake at 3:30 AM watching documentary clips about bridges.' },
  { username: 'warm.polaroid', displayName: 'Jules Martin', location: 'Nice', focus: 'photo', tier: 'micro', verified: false, bio: 'Instant film warmth, citrus trees, and quiet cafes.' },
  { username: 'syntax.gremlin', displayName: 'Syntax Gremlin', location: 'Helsinki', focus: 'meme', tier: 'micro', verified: false, bio: 'Missing curly brace enthusiast and dark-mode maximalist.' },
  { username: 'amber.arch', displayName: 'Nora Lindqvist', location: 'Gothenburg', focus: 'photo', tier: 'micro', verified: false, bio: 'Architectural symmetry bathed in late Nordic sunlight.' },
  { username: 'snack.diplomat', displayName: 'Snack Diplomat', location: 'Vancouver', focus: 'meme', tier: 'mid', verified: false, bio: 'Negotiating peace treaties with office pastries.' },
  { username: 'crimson.dusk', displayName: 'Kaito Mori', location: 'Nagoya', focus: 'photo', tier: 'mid', verified: false, bio: 'Deep red taillights, rain reflections, and expressive street frames.' },
  { username: 'groupchat.lurk', displayName: 'GroupChat Lurker', location: 'Miami', focus: 'meme', tier: 'viral', verified: false, bio: 'Reacting with a thumbs-up 9 hours after the plan already happened.' },
];

const SEEDED_NPC_PROFILES: {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string;
  bio: string;
  location: string;
  tier: Exclude<NpcTier, 'random'>;
  isVerified: boolean;
  verificationNote: string;
  hoursOld: number;
  followedByMara: boolean;
}[] = [
  {
    id: 'usr_npc_deadpan',
    username: 'deadpan.daily',
    displayName: 'Deadpan Daily',
    avatarUrl: '/src/assets/images/meme_pigeon_boss_1796512251125.jpg',
    bio: 'Viral monochrome memes, dry corporate satire, and pigeon diplomacy.',
    location: 'New York',
    tier: 'viral',
    isVerified: false,
    verificationNote: '',
    hoursOld: 460,
    followedByMara: true,
  },
  {
    id: 'usr_npc_overthink',
    username: 'overthinker.jpg',
    displayName: 'Overthinker Studio',
    avatarUrl: '/src/assets/images/meme_cat_3am_laptop_1796512251101.jpg',
    bio: '3AM laptop stare-downs and unread notifications turned into fine art.',
    location: 'London',
    tier: 'viral',
    isVerified: false,
    verificationNote: '',
    hoursOld: 390,
    followedByMara: false,
  },
  {
    id: 'usr_npc_marble',
    username: 'marble.burnout',
    displayName: 'Classical Burnout',
    avatarUrl: '/src/assets/images/meme_statue_phone_1796512251643.jpg',
    bio: 'Ancient marble sculptures reacting to modern calendars.',
    location: 'Rome',
    tier: 'mid',
    isVerified: false,
    verificationNote: '',
    hoursOld: 310,
    followedByMara: true,
  },
  {
    id: 'usr_npc_boardroom',
    username: 'goodboy.exec',
    displayName: 'Executive Retriever',
    avatarUrl: '/src/assets/images/meme_dog_meeting_1796512251554.jpg',
    bio: 'Silent judgment across minimalist boardroom tables since Q1.',
    location: 'Chicago',
    tier: 'mid',
    isVerified: false,
    verificationNote: '',
    hoursOld: 260,
    followedByMara: false,
  },
  {
    id: 'usr_npc_raccoon',
    username: 'raccoon.ops',
    displayName: 'Raccoon DevOps',
    avatarUrl: '/src/assets/images/meme_raccoon_developer_1796512251457.jpg',
    bio: 'Shipping fixes at 4:59 PM on Fridays in high-contrast greyscale.',
    location: 'Seattle',
    tier: 'mid',
    isVerified: false,
    verificationNote: '',
    hoursOld: 210,
    followedByMara: true,
  },
  {
    id: 'usr_npc_waiting',
    username: 'still.waiting',
    displayName: 'Still Waiting',
    avatarUrl: '/src/assets/images/meme_skeleton_waiting_1796512251872.jpg',
    bio: 'Tracking delivery windows and 5-minute ETAs.',
    location: 'Toronto',
    tier: 'micro',
    isVerified: false,
    verificationNote: '',
    hoursOld: 165,
    followedByMara: false,
  },
  {
    id: 'usr_npc_tiny',
    username: 'tiny.context',
    displayName: 'Tiny Context',
    avatarUrl: '/src/assets/images/meme_cat_3am_laptop_1796512251101.jpg',
    bio: 'Low-follower corner of the internet posting small everyday absurdities.',
    location: 'Portland',
    tier: 'micro',
    isVerified: false,
    verificationNote: '',
    hoursOld: 110,
    followedByMara: false,
  },
];

function defaultPlatformSettings(): PlatformSettings {
  return {
    platformName: 'BLOOP',
    logoText: 'BLOOP',
    logoUrl: null,
    defaultTheme: 'light',
    allowRegistration: true,
    requirePrivateByDefault: false,
    videoDiscoveryEnabled: true,
  };
}

function createSeedVideos(): StoredVideo[] {
  return [
    {
      id: 'vid_101',
      authorId: 'usr_julian',
      title: 'Concrete Light Study — Kunsthaus East Wing',
      description: 'Time-lapse shadow movement across raw architectural concrete over four hours.',
      category: 'Architecture',
      sourceType: 'link',
      videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4',
      thumbnailUrl: '/src/assets/images/post_brutalist_arch_1796510766570.jpg',
      status: 'approved',
      isFeatured: true,
      viewsCount: 418,
      createdAt: hoursAgo(36),
    },
    {
      id: 'vid_102',
      authorId: 'usr_sora',
      title: 'Kyoto Midnight Rain — 35mm Motion Sketch',
      description: 'Handheld monochrome street study captured after the final tram.',
      category: 'Cinematography',
      sourceType: 'link',
      videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4',
      thumbnailUrl: '/src/assets/images/post_street_rain_1796510767027.jpg',
      status: 'approved',
      isFeatured: false,
      viewsCount: 274,
      createdAt: hoursAgo(22),
    },
    {
      id: 'vid_103',
      authorId: 'usr_elena',
      title: 'Monograph Binding & Studio Process',
      description: 'Behind the scenes assembling hand-numbered silver gelatin folios in Milan.',
      category: 'Documentary',
      sourceType: 'link',
      videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerJoy.mp4',
      thumbnailUrl: '/src/assets/images/post_espresso_still_1796510768181.jpg',
      status: 'pending',
      isFeatured: false,
      viewsCount: 0,
      createdAt: hoursAgo(6),
    },
  ];
}

function createSeedDatabase(): BloopDatabase {
  const maraId = 'usr_mara';
  const julianId = 'usr_julian';
  const soraId = 'usr_sora';
  const elenaId = 'usr_elena';
  const noahId = 'usr_noah';

  const users: StoredUser[] = [
    {
      id: maraId,
      username: 'mara.k',
      email: 'mara@bloop.gallery',
      displayName: 'Mara Lindqvist',
      passwordHash: getInitialMaraPasswordHash(),
      isDemo: false,
      avatarUrl: '/src/assets/images/avatar_mara_1796510768151.jpg',
      bio: 'Editorial & street photographer. Shooting exclusively on 35mm Tri-X and digital monochromes.',
      website: 'https://maralindqvist.studio',
      location: 'Berlin',
      isPrivate: false,
      isModerator: true,
      isAdmin: true,
      isVerified: false,
      verifiedAt: null,
      verificationNote: '',
      simulatedFollowersCount: 0,
      hideLikes: false,
      commentPolicy: 'everyone',
      theme: 'light',
      isSuspended: false,
      createdAt: hoursAgo(720),
    },
    {
      id: julianId,
      username: 'julian.voss',
      email: 'julian@bloop.gallery',
      displayName: 'Julian Voss',
      passwordHash: null,
      avatarUrl: '/src/assets/images/avatar_julian_1796510768336.jpg',
      bio: 'Architect & spatial light researcher. Concrete, shadow geometry, and quiet interiors.',
      website: 'https://voss-arch.ch',
      location: 'Zurich',
      isPrivate: false,
      isModerator: false,
      isAdmin: false,
      isVerified: false,
      verifiedAt: null,
      verificationNote: '',
      simulatedFollowersCount: 0,
      hideLikes: false,
      commentPolicy: 'everyone',
      theme: 'light',
      isSuspended: false,
      createdAt: hoursAgo(680),
    },
    {
      id: soraId,
      username: 'sora.film',
      email: 'sora@bloop.gallery',
      displayName: 'Sora Takahashi',
      passwordHash: null,
      avatarUrl: null,
      bio: 'Rain, sodium streetlamps, and late-night silver gelatin prints.',
      website: '',
      location: 'Kyoto',
      isPrivate: false,
      isModerator: false,
      isAdmin: false,
      isVerified: false,
      verifiedAt: null,
      verificationNote: '',
      simulatedFollowersCount: 0,
      hideLikes: false,
      commentPolicy: 'everyone',
      theme: 'dark',
      isSuspended: false,
      createdAt: hoursAgo(500),
    },
    {
      id: elenaId,
      username: 'elena.studio',
      email: 'elena@bloop.gallery',
      displayName: 'Elena Moretti',
      passwordHash: null,
      avatarUrl: null,
      bio: 'Object studies, photobooks, and morning light rituals.',
      website: 'https://elenamoretti.it',
      location: 'Milan',
      isPrivate: false,
      isModerator: false,
      isAdmin: false,
      isVerified: false,
      verifiedAt: null,
      verificationNote: '',
      simulatedFollowersCount: 0,
      hideLikes: false,
      commentPolicy: 'everyone',
      theme: 'light',
      isSuspended: false,
      createdAt: hoursAgo(420),
    },
    {
      id: noahId,
      username: 'noah.archive',
      email: 'noah@bloop.gallery',
      displayName: 'Noah Vance',
      passwordHash: null,
      avatarUrl: null,
      bio: 'Private contact sheets and unreleased architectural field notes.',
      website: '',
      location: 'Copenhagen',
      isPrivate: true,
      isModerator: false,
      isAdmin: false,
      isVerified: false,
      verifiedAt: null,
      verificationNote: '',
      simulatedFollowersCount: 0,
      hideLikes: true,
      commentPolicy: 'followers',
      theme: 'dark',
      isSuspended: false,
      createdAt: hoursAgo(300),
    },
  ];

  const posts: StoredPost[] = [
    {
      id: 'pst_101',
      authorId: julianId,
      imageUrl: '/src/assets/images/post_brutalist_arch_1796510766570.jpg',
      caption: 'Afternoon geometry cutting across poured concrete. The stairwell stays silent until 16:00 when the sun hits the east clerestory.',
      category: 'Architecture',
      location: 'Kunsthaus Wing, Zurich',
      filter: 'original',
      isFeatured: true,
      simulatedLikesCount: 0,
      viewsCount: 168,
      simulatedSavesCount: 0,
      createdAt: hoursAgo(3),
    },
    {
      id: 'pst_102',
      authorId: soraId,
      imageUrl: '/src/assets/images/post_street_rain_1796510767027.jpg',
      caption: 'Last tram passed ten minutes ago. Waiting for the reflections on wet granite to settle before exposing frame 24.',
      category: 'Street',
      location: 'Gion, Kyoto',
      filter: 'original',
      isFeatured: false,
      simulatedLikesCount: 0,
      viewsCount: 94,
      simulatedSavesCount: 0,
      createdAt: hoursAgo(8),
    },
    {
      id: 'pst_103',
      authorId: maraId,
      imageUrl: '/src/assets/images/post_editorial_portrait_1796510768152.jpg',
      caption: 'Winter silhouette study in natural north window light. Tailored wool against raw brick.',
      category: 'Portrait',
      location: 'Kreuzberg Studio, Berlin',
      filter: 'original',
      isFeatured: true,
      simulatedLikesCount: 0,
      viewsCount: 242,
      simulatedSavesCount: 0,
      createdAt: hoursAgo(19),
    },
    {
      id: 'pst_104',
      authorId: elenaId,
      imageUrl: '/src/assets/images/post_espresso_still_1796510768181.jpg',
      caption: 'Morning table before the studio opens. Reading Elias Vance with a double espresso and fresh film loaded.',
      category: 'Still Life',
      location: 'Brera, Milan',
      filter: 'original',
      isFeatured: false,
      simulatedLikesCount: 0,
      viewsCount: 82,
      simulatedSavesCount: 0,
      createdAt: hoursAgo(31),
    },
    {
      id: 'pst_105',
      authorId: noahId,
      imageUrl: '/src/assets/images/post_brutalist_arch_1796510766570.jpg',
      caption: 'Contact sheet #09 — structural shadow study reserved for followers.',
      category: 'Architecture',
      location: 'Nordhavn, Copenhagen',
      filter: 'noir',
      isFeatured: false,
      simulatedLikesCount: 0,
      viewsCount: 38,
      simulatedSavesCount: 0,
      createdAt: hoursAgo(42),
    },
  ];

  const follows: StoredFollow[] = [
    { followerId: maraId, followingId: julianId, createdAt: hoursAgo(200) },
    { followerId: maraId, followingId: soraId, createdAt: hoursAgo(180) },
    { followerId: maraId, followingId: elenaId, createdAt: hoursAgo(150) },
    { followerId: julianId, followingId: maraId, createdAt: hoursAgo(170) },
    { followerId: soraId, followingId: maraId, createdAt: hoursAgo(120) },
    { followerId: elenaId, followingId: maraId, createdAt: hoursAgo(90) },
    { followerId: julianId, followingId: elenaId, createdAt: hoursAgo(80) },
  ];

  const likes: StoredLike[] = [
    { userId: maraId, postId: 'pst_101', createdAt: hoursAgo(2) },
    { userId: soraId, postId: 'pst_101', createdAt: hoursAgo(2) },
    { userId: elenaId, postId: 'pst_101', createdAt: hoursAgo(1) },
    { userId: maraId, postId: 'pst_102', createdAt: hoursAgo(6) },
    { userId: julianId, postId: 'pst_102', createdAt: hoursAgo(5) },
    { userId: julianId, postId: 'pst_103', createdAt: hoursAgo(14) },
    { userId: soraId, postId: 'pst_103', createdAt: hoursAgo(12) },
    { userId: elenaId, postId: 'pst_103', createdAt: hoursAgo(10) },
    { userId: maraId, postId: 'pst_104', createdAt: hoursAgo(24) },
  ];

  const saves: StoredSave[] = [
    { userId: maraId, postId: 'pst_101', createdAt: hoursAgo(2) },
  ];

  const comments: StoredComment[] = [
    {
      id: 'cmt_1',
      postId: 'pst_101',
      authorId: maraId,
      text: 'The diagonal cut on that upper landing is extraordinary.',
      createdAt: hoursAgo(2),
    },
    {
      id: 'cmt_2',
      postId: 'pst_101',
      authorId: elenaId,
      text: 'Pure tonal control in the concrete grain.',
      createdAt: hoursAgo(1),
    },
    {
      id: 'cmt_3',
      postId: 'pst_102',
      authorId: julianId,
      text: 'The highlights along the cobblestones read like mercury.',
      createdAt: hoursAgo(5),
    },
    {
      id: 'cmt_4',
      postId: 'pst_103',
      authorId: soraId,
      text: 'Window shadow framing the collar is timeless.',
      createdAt: hoursAgo(11),
    },
  ];

  const notifications: StoredNotification[] = [
    {
      id: 'ntf_1',
      recipientId: maraId,
      actorId: julianId,
      type: 'like',
      postId: 'pst_103',
      message: 'liked your portrait study.',
      read: false,
      createdAt: hoursAgo(14),
    },
    {
      id: 'ntf_2',
      recipientId: maraId,
      actorId: soraId,
      type: 'comment',
      postId: 'pst_103',
      message: 'commented: "Window shadow framing the collar is timeless."',
      read: false,
      createdAt: hoursAgo(11),
    },
    {
      id: 'ntf_3',
      recipientId: maraId,
      actorId: elenaId,
      type: 'follow',
      postId: null,
      message: 'started following you.',
      read: true,
      createdAt: hoursAgo(90),
    },
  ];

  const adminLogs: AdminLogItem[] = [
    {
      id: 'log_seed_1',
      adminId: maraId,
      adminUsername: 'mara.k',
      action: 'Granted verification badge',
      targetType: 'verification',
      targetSummary: '@julian.voss',
      details: 'Verified Architectural Creator',
      createdAt: hoursAgo(400),
    },
    {
      id: 'log_seed_2',
      adminId: maraId,
      adminUsername: 'mara.k',
      action: 'Featured post',
      targetType: 'post',
      targetSummary: 'pst_101 (@julian.voss)',
      details: 'Selected for editorial Architecture spotlight',
      createdAt: hoursAgo(3),
    },
  ];

  const baseDb: BloopDatabase = {
    users,
    posts,
    videos: createSeedVideos(),
    comments,
    likes,
    saves,
    follows,
    followRequests: [],
    blocks: [],
    notifications,
    reports: [],
    adminLogs,
    platformSettings: defaultPlatformSettings(),
    migrations: { clearedVerifiedBadgesV1: true },
  };

  seedNpcsIntoDatabase(baseDb);
  seedFiftyExtraAccounts(baseDb);
  return baseDb;
}

function seedNpcsIntoDatabase(db: BloopDatabase): void {
  const existingUserIds = new Set(db.users.map((u) => u.id));
  const existingUsernames = new Set(db.users.map((u) => u.username));
  const addedNpcs: StoredUser[] = [];

  for (const spec of SEEDED_NPC_PROFILES) {
    if (existingUserIds.has(spec.id) || existingUsernames.has(spec.username)) continue;
    const initialFollowers = rollFollowersForTier(spec.tier);
    const npcUser: StoredUser = {
      id: spec.id,
      username: spec.username,
      email: `${spec.username}@npc.bloop.local`,
      displayName: spec.displayName,
      passwordHash: null,
      avatarUrl: spec.avatarUrl,
      bio: spec.bio,
      website: '',
      location: spec.location,
      isPrivate: false,
      isModerator: false,
      isAdmin: false,
      isNpc: true,
      isVerified: spec.isVerified,
      verifiedAt: spec.isVerified ? hoursAgo(spec.hoursOld - 4) : null,
      verificationNote: spec.verificationNote,
      simulatedFollowersCount: initialFollowers,
      hideLikes: false,
      commentPolicy: 'everyone',
      theme: 'light',
      isSuspended: false,
      createdAt: hoursAgo(spec.hoursOld),
    };
    db.users.push(npcUser);
    addedNpcs.push(npcUser);

    if (spec.followedByMara && db.users.some((u) => u.id === 'usr_mara')) {
      const alreadyFollowing = db.follows.some(
        (f) => f.followerId === 'usr_mara' && f.followingId === npcUser.id
      );
      if (!alreadyFollowing) {
        db.follows.push({
          followerId: 'usr_mara',
          followingId: npcUser.id,
          createdAt: hoursAgo(Math.max(12, spec.hoursOld - 20)),
        });
      }
    }
  }

  if (addedNpcs.length === 0) return;

  // Cross-NPC follows for genuine network edges
  for (let i = 0; i < addedNpcs.length; i++) {
    const follower = addedNpcs[i];
    const targets = [addedNpcs[(i + 1) % addedNpcs.length], addedNpcs[(i + 2) % addedNpcs.length]];
    for (const target of targets) {
      if (follower.id === target.id) continue;
      if (
        !db.follows.some((f) => f.followerId === follower.id && f.followingId === target.id)
      ) {
        db.follows.push({
          followerId: follower.id,
          followingId: target.id,
          createdAt: hoursAgo(randomInt(40, 140)),
        });
      }
    }
  }

  // Give each seeded NPC 1–2 meme posts with engagement driven directly by follower count
  const commentAuthors = db.users.filter((u) => !u.isAdmin && !u.isSuspended);
  let templateIdx = 0;
  for (let i = 0; i < addedNpcs.length; i++) {
    const npc = addedNpcs[i];
    const genuineFollowers = db.follows.filter((f) => f.followingId === npc.id).length;
    const totalFollowers = genuineFollowers + npc.simulatedFollowersCount;
    const postCount = i < 3 ? 2 : 1;

    for (let p = 0; p < postCount; p++) {
      const tpl = MEME_POST_TEMPLATES[templateIdx % MEME_POST_TEMPLATES.length];
      templateIdx += 1;
      const postAgeHours = randomInt(1, 28) + p * 18;
      const metrics = calculateEngagementFromFollowers(totalFollowers);
      const postId = `pst_npc_${crypto.randomUUID().replace(/-/g, '').slice(0, 8)}`;

      db.posts.push({
        id: postId,
        authorId: npc.id,
        imageUrl: tpl.imageUrl,
        caption: tpl.caption,
        category: 'Memes',
        location: tpl.location,
        filter: tpl.filter,
        isFeatured: totalFollowers > 35000 && p === 0,
        simulatedLikesCount: metrics.simulatedLikesCount,
        viewsCount: metrics.viewsCount,
        simulatedSavesCount: metrics.simulatedSavesCount,
        createdAt: hoursAgo(postAgeHours),
      });

      const candidates = commentAuthors.filter((u) => u.id !== npc.id);
      for (let c = 0; c < metrics.targetCommentsCount && candidates.length > 0; c++) {
        const commenter = candidates[(c + i) % candidates.length];
        db.comments.push({
          id: `cmt_npc_${crypto.randomUUID().replace(/-/g, '').slice(0, 10)}`,
          postId,
          authorId: commenter.id,
          text: NPC_COMMENT_POOL[(c + i * 3 + templateIdx) % NPC_COMMENT_POOL.length],
          createdAt: hoursAgo(Math.max(0.2, postAgeHours - (c + 1) * 0.25)),
        });
      }
    }
  }
}

function seedFiftyExtraAccounts(db: BloopDatabase): void {
  const existingIds = new Set(db.users.map((u) => u.id));
  const existingUsernames = new Set(db.users.map((u) => u.username));
  const addedUsers: StoredUser[] = [];

  const colorImages = [
    '/src/assets/images/color_neon_street_tokyo_1796512528193.jpg',
    '/src/assets/images/color_coastal_arch_1796512528700.jpg',
    '/src/assets/images/color_portrait_sunlight_1796512529413.jpg',
    '/src/assets/images/color_meme_cat_coffee_1796512527584.jpg',
    '/src/assets/images/color_meme_frog_desk_1796512527175.jpg',
    '/src/assets/images/color_meme_shiba_laptop_1796512529454.jpg',
  ];

  for (let idx = 0; idx < BATCH_FIFTY_HANDLES.length; idx++) {
    const spec = BATCH_FIFTY_HANDLES[idx];
    const num = String(idx + 1).padStart(2, '0');
    const userId = `usr_batch50_${num}`;
    if (existingIds.has(userId) || existingUsernames.has(spec.username)) continue;

    const initialFollowers = rollFollowersForTier(spec.tier);
    const ageHours = 45 + idx * 7;
    // Give half the accounts vibrant generated avatars and half colorful gradient/palette initials avatars
    const avatarUrl =
      idx % 2 === 0
        ? spec.focus === 'meme'
          ? colorImages[3 + (idx % 3)]
          : colorImages[idx % 3]
        : null;

    const user: StoredUser = {
      id: userId,
      username: spec.username,
      email: `${spec.username}@community.bloop.social`,
      displayName: spec.displayName,
      passwordHash: null,
      avatarUrl,
      bio: spec.bio,
      website: '',
      location: spec.location,
      isPrivate: false,
      isModerator: false,
      isAdmin: false,
      isNpc: true,
      isVerified: Boolean(spec.verified),
      verifiedAt: spec.verified ? hoursAgo(ageHours - 2) : null,
      verificationNote: spec.verified ? 'Verified Colorful Community Creator' : '',
      simulatedFollowersCount: initialFollowers,
      hideLikes: false,
      commentPolicy: 'everyone',
      theme: idx % 3 === 0 ? 'dark' : 'light',
      isSuspended: false,
      createdAt: hoursAgo(ageHours),
    };

    db.users.push(user);
    addedUsers.push(user);

    // Follow first 5 standout accounts automatically from @mara.k so Following feed bursts with color
    if (idx < 5 && db.users.some((u) => u.id === 'usr_mara')) {
      if (!db.follows.some((f) => f.followerId === 'usr_mara' && f.followingId === user.id)) {
        db.follows.push({
          followerId: 'usr_mara',
          followingId: user.id,
          createdAt: hoursAgo(Math.max(4, ageHours - 6)),
        });
      }
    }
  }

  if (addedUsers.length === 0) return;

  // Cross-account network connections
  for (let i = 0; i < addedUsers.length; i++) {
    const u = addedUsers[i];
    const t1 = addedUsers[(i + 1) % addedUsers.length];
    const t2 = addedUsers[(i + 7) % addedUsers.length];
    for (const target of [t1, t2]) {
      if (u.id !== target.id && !db.follows.some((f) => f.followerId === u.id && f.followingId === target.id)) {
        db.follows.push({
          followerId: u.id,
          followingId: target.id,
          createdAt: hoursAgo(randomInt(8, 96)),
        });
      }
    }
  }

  const commentCandidates = db.users.filter((u) => !u.isAdmin && !u.isSuspended);
  for (let i = 0; i < addedUsers.length; i++) {
    const creator = addedUsers[i];
    const spec = BATCH_FIFTY_HANDLES[i % BATCH_FIFTY_HANDLES.length];
    const genuineFollowers = db.follows.filter((f) => f.followingId === creator.id).length;
    const totalFollowers = genuineFollowers + creator.simulatedFollowersCount;
    const postCount = i < 20 ? 2 : 1;

    for (let p = 0; p < postCount; p++) {
      const pool = spec.focus === 'meme' ? MEME_POST_TEMPLATES : COLORFUL_PHOTO_TEMPLATES;
      const tpl = pool[(i + p * 3) % pool.length];
      const metrics = calculateEngagementFromFollowers(totalFollowers);
      const postAgeHours = randomInt(1, 36) + p * 14;
      const postId = `pst_b50_${String(i + 1).padStart(2, '0')}_${p + 1}`;

      db.posts.push({
        id: postId,
        authorId: creator.id,
        imageUrl: tpl.imageUrl,
        caption: tpl.caption,
        category: tpl.category,
        location: spec.location || tpl.location,
        filter: tpl.filter,
        isFeatured: totalFollowers > 40000 && p === 0,
        simulatedLikesCount: metrics.simulatedLikesCount,
        viewsCount: metrics.viewsCount,
        simulatedSavesCount: metrics.simulatedSavesCount,
        createdAt: hoursAgo(postAgeHours),
      });

      const candidates = commentCandidates.filter((u) => u.id !== creator.id);
      for (let c = 0; c < Math.min(8, metrics.targetCommentsCount) && candidates.length > 0; c++) {
        const commenter = candidates[(c * 3 + i) % candidates.length];
        db.comments.push({
          id: `cmt_npc_${crypto.randomUUID().replace(/-/g, '').slice(0, 10)}`,
          postId,
          authorId: commenter.id,
          text: NPC_COMMENT_POOL[(c + i * 5 + p) % NPC_COMMENT_POOL.length],
          createdAt: hoursAgo(Math.max(0.1, postAgeHours - (c + 1) * 0.2)),
        });
      }
    }
  }
}

class BloopStore {
  private data: BloopDatabase;
  private writeQueue: Promise<void> = Promise.resolve();

  constructor() {
    try {
      fs.mkdirSync(DATA_DIR, { recursive: true });
      fs.mkdirSync(UPLOAD_DIR, { recursive: true });
    } catch {
      // Continue in-memory if filesystem is strictly non-writable
    }

    if (DATA_DIR !== path.resolve(process.cwd(), 'data') && !fs.existsSync(DB_FILE) && fs.existsSync(BUNDLED_DB_FILE)) {
      try {
        fs.copyFileSync(BUNDLED_DB_FILE, DB_FILE);
      } catch {
        // Fallback to seeding cleanly in tmp
      }
    }

    if (fs.existsSync(DB_FILE)) {
      try {
        const raw = fs.readFileSync(DB_FILE, 'utf8');
        const parsed = JSON.parse(raw) as Partial<BloopDatabase>;
        this.data = this.normalizeDatabase(parsed);
        this.persistSync();
      } catch {
        this.data = createSeedDatabase();
        this.persistSync();
      }
    } else {
      this.data = createSeedDatabase();
      this.persistSync();
    }
  }

  private normalizeDatabase(parsed: Partial<BloopDatabase>): BloopDatabase {
    const clearAllBadges = !parsed.migrations?.clearedVerifiedBadgesV1;
    const users: StoredUser[] = (parsed.users ?? []).map((u) => {
      const isMaraAccount = u.id === 'usr_mara' || u.username === 'mara.k';
      return {
        ...u,
        passwordHash: isMaraAccount && !u.passwordHash ? getInitialMaraPasswordHash() : u.passwordHash,
        isDemo: isMaraAccount ? false : u.isDemo,
        isAdmin: isMaraAccount ? true : Boolean(u.isAdmin),
        isNpc: Boolean(u.isNpc),
        isVerified: clearAllBadges ? false : Boolean(u.isVerified),
        verifiedAt: clearAllBadges ? null : (u.verifiedAt ?? null),
        verificationNote: clearAllBadges ? '' : (u.verificationNote ?? ''),
        simulatedFollowersCount: typeof u.simulatedFollowersCount === 'number' ? u.simulatedFollowersCount : 0,
      };
    });

    const follows = parsed.follows ?? [];
    const likes = parsed.likes ?? [];

    const posts: StoredPost[] = (parsed.posts ?? []).map((p) => {
      const author = users.find((u) => u.id === p.authorId);
      const authorFollowers =
        (author ? follows.filter((f) => f.followingId === author.id).length : 0) +
        (author?.simulatedFollowersCount ?? 0);
      const existingLikes =
        likes.filter((l) => l.postId === p.id).length + (p.simulatedLikesCount ?? 0);
      const fallbackViews = Math.max(
        24,
        existingLikes * 12 + Math.round(authorFollowers * 0.65) + 30
      );

      return {
        ...p,
        isFeatured: Boolean(p.isFeatured),
        simulatedLikesCount: typeof p.simulatedLikesCount === 'number' ? p.simulatedLikesCount : 0,
        viewsCount: typeof p.viewsCount === 'number' ? p.viewsCount : fallbackViews,
        simulatedSavesCount:
          typeof p.simulatedSavesCount === 'number' ? p.simulatedSavesCount : 0,
      };
    });

    const reports = (parsed.reports ?? []).map((r) => ({
      ...r,
      resolutionNote: r.resolutionNote ?? '',
      resolvedBy: r.resolvedBy ?? null,
      resolvedAt: r.resolvedAt ?? null,
    }));

    const db: BloopDatabase = {
      users,
      posts,
      videos: parsed.videos && parsed.videos.length > 0 ? parsed.videos : createSeedVideos(),
      comments: parsed.comments ?? [],
      likes,
      saves: parsed.saves ?? [],
      follows,
      followRequests: parsed.followRequests ?? [],
      blocks: parsed.blocks ?? [],
      notifications: parsed.notifications ?? [],
      reports,
      adminLogs: parsed.adminLogs ?? [],
      platformSettings: {
        ...defaultPlatformSettings(),
        ...(parsed.platformSettings ?? {}),
      },
      migrations: {
        ...(parsed.migrations ?? {}),
        clearedVerifiedBadgesV1: true,
      },
    };

    if (!db.users.some((u) => u.isNpc)) {
      seedNpcsIntoDatabase(db);
    }
    if (!db.users.some((u) => u.id === 'usr_batch50_01')) {
      seedFiftyExtraAccounts(db);
    }

    return db;
  }

  private persistSync(): void {
    try {
      const tmpFile = `${DB_FILE}.${crypto.randomUUID()}.tmp`;
      fs.writeFileSync(tmpFile, JSON.stringify(this.data, null, 2), 'utf8');
      fs.renameSync(tmpFile, DB_FILE);
    } catch {
      // Keep running in-memory if disk persistence is unavailable
    }
  }

  async persist(): Promise<void> {
    this.writeQueue = this.writeQueue.then(async () => {
      try {
        const tmpFile = `${DB_FILE}.${crypto.randomUUID()}.tmp`;
        await fs.promises.writeFile(tmpFile, JSON.stringify(this.data, null, 2), 'utf8');
        await fs.promises.rename(tmpFile, DB_FILE);
      } catch {
        // Keep running in-memory if disk persistence is unavailable
      }
    });
    return this.writeQueue;
  }

  get db(): BloopDatabase {
    return this.data;
  }

  newId(prefix: string): string {
    return `${prefix}_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`;
  }

  recordAdminLog(
    admin: StoredUser,
    action: string,
    targetType: AdminLogItem['targetType'],
    targetSummary: string,
    details = ''
  ): void {
    this.data.adminLogs.unshift({
      id: this.newId('log'),
      adminId: admin.id,
      adminUsername: admin.username,
      action,
      targetType,
      targetSummary,
      details,
      createdAt: new Date().toISOString(),
    });
    if (this.data.adminLogs.length > 300) {
      this.data.adminLogs = this.data.adminLogs.slice(0, 300);
    }
  }

  restoreFromBackup(rawBackup: Partial<BloopDatabase>, admin: StoredUser): void {
    if (!Array.isArray(rawBackup.users) || !Array.isArray(rawBackup.posts)) {
      throw new Error('Backup JSON must contain valid users and posts arrays.');
    }
    const normalized = this.normalizeDatabase(rawBackup);
    // Preserve current admin access so admin never locks themselves out
    const mara = normalized.users.find((u) => u.id === admin.id || u.username === admin.username);
    if (!mara) {
      normalized.users.unshift(admin);
    } else {
      mara.isAdmin = true;
      mara.isModerator = true;
      mara.isSuspended = false;
    }
    this.data = normalized;
    this.recordAdminLog(admin, 'Restored database backup', 'system', 'Full platform snapshot');
  }

  isBlockedBetween(userA: string, userB: string): boolean {
    if (userA === userB) return false;
    return this.data.blocks.some(
      (b) =>
        (b.blockerId === userA && b.blockedId === userB) ||
        (b.blockerId === userB && b.blockedId === userA)
    );
  }

  hasBlocked(blockerId: string, targetId: string): boolean {
    return this.data.blocks.some((b) => b.blockerId === blockerId && b.blockedId === targetId);
  }

  isFollowing(followerId: string, followingId: string): boolean {
    return this.data.follows.some(
      (f) => f.followerId === followerId && f.followingId === followingId
    );
  }

  hasRequestedFollow(requesterId: string, targetId: string): boolean {
    return this.data.followRequests.some(
      (r) => r.requesterId === requesterId && r.targetId === targetId
    );
  }

  canViewUserPosts(viewerId: string, target: StoredUser): boolean {
    if (target.isSuspended && viewerId !== target.id) return false;
    if (this.isBlockedBetween(viewerId, target.id)) return false;
    if (viewerId === target.id) return true;
    if (!target.isPrivate) return true;
    return this.isFollowing(viewerId, target.id);
  }

  syncUserPostsEngagement(userId: string): number {
    const user = this.data.users.find((u) => u.id === userId);
    if (!user) return 0;
    const genuineFollowers = this.data.follows.filter((f) => f.followingId === user.id).length;
    const totalFollowers = genuineFollowers + Math.max(0, user.simulatedFollowersCount || 0);
    const userPosts = this.data.posts.filter((p) => p.authorId === user.id);
    const commentCandidates = this.data.users.filter(
      (u) => u.id !== user.id && !u.isSuspended && !u.isAdmin
    );

    for (const post of userPosts) {
      const metrics = calculateEngagementFromFollowers(totalFollowers);
      post.viewsCount = metrics.viewsCount;
      post.simulatedLikesCount = metrics.simulatedLikesCount;
      post.simulatedSavesCount = metrics.simulatedSavesCount;

      const existingNpcComments = this.data.comments.filter(
        (c) => c.postId === post.id && c.id.startsWith('cmt_npc_')
      );
      if (existingNpcComments.length > metrics.targetCommentsCount) {
        const removeIds = new Set(
          existingNpcComments.slice(metrics.targetCommentsCount).map((c) => c.id)
        );
        this.data.comments = this.data.comments.filter((c) => !removeIds.has(c.id));
      } else if (
        existingNpcComments.length < metrics.targetCommentsCount &&
        commentCandidates.length > 0
      ) {
        const needed = metrics.targetCommentsCount - existingNpcComments.length;
        for (let i = 0; i < needed; i++) {
          const commenter = commentCandidates[(i + existingNpcComments.length) % commentCandidates.length];
          this.data.comments.push({
            id: `cmt_npc_${crypto.randomUUID().replace(/-/g, '').slice(0, 10)}`,
            postId: post.id,
            authorId: commenter.id,
            text: pickRandom(NPC_COMMENT_POOL),
            createdAt: new Date(Date.now() - randomInt(5, 180) * 60 * 1000).toISOString(),
          });
        }
      }
    }

    return userPosts.length;
  }

  spawnNpcAccount(tier: NpcTier, admin?: StoredUser): { user: AuthUser; postsCreated: number } {
    const prefixes = [
      'neon', 'vivid', 'citrus', 'cobalt', 'pastel', 'amber', 'coral', 'prism', 'latte', 'cosmic',
    ];
    const suffixes = [
      'memes', 'daily', 'archive', 'club', 'logic', 'brain', 'vault', 'take', 'mood', 'press',
    ];
    const cities = ['Berlin', 'Tokyo', 'New York', 'London', 'Paris', 'Seoul', 'Lisbon'];

    let username = '';
    for (let attempt = 0; attempt < 20; attempt++) {
      const candidate = `${pickRandom(prefixes)}.${pickRandom(suffixes)}${attempt > 3 ? randomInt(2, 99) : ''}`;
      if (!this.data.users.some((u) => u.username === candidate)) {
        username = candidate;
        break;
      }
    }
    if (!username) {
      username = `npc.meme.${Date.now().toString().slice(-4)}`;
    }

    const displayName = username
      .split('.')
      .map((s) => s.charAt(0).toUpperCase() + s.slice(1))
      .join(' ');

    const followers = rollFollowersForTier(tier);
    const avatarTpl = pickRandom(MEME_POST_TEMPLATES);
    const now = new Date().toISOString();
    const npcUser: StoredUser = {
      id: this.newId('usr_npc'),
      username,
      email: `${username}@npc.bloop.local`,
      displayName,
      passwordHash: null,
      avatarUrl: avatarTpl.imageUrl,
      bio: `Automated creator sharing vibrant memes & visual humor for ${followers.toLocaleString()} followers.`,
      website: '',
      location: pickRandom(cities),
      isPrivate: false,
      isModerator: false,
      isAdmin: false,
      isNpc: true,
      isVerified: false,
      verifiedAt: null,
      verificationNote: '',
      simulatedFollowersCount: followers,
      hideLikes: false,
      commentPolicy: 'everyone',
      theme: 'light',
      isSuspended: false,
      createdAt: now,
    };

    this.data.users.push(npcUser);

    const memeCount = randomInt(1, 2);
    const commentCandidates = this.data.users.filter(
      (u) => u.id !== npcUser.id && !u.isSuspended && !u.isAdmin
    );
    for (let p = 0; p < memeCount; p++) {
      const tpl = pickRandom(MEME_POST_TEMPLATES);
      const metrics = calculateEngagementFromFollowers(followers);
      const postId = this.newId('pst_npc');
      this.data.posts.push({
        id: postId,
        authorId: npcUser.id,
        imageUrl: tpl.imageUrl,
        caption: tpl.caption,
        category: 'Memes',
        location: tpl.location,
        filter: tpl.filter,
        isFeatured: followers > 50000 && p === 0,
        simulatedLikesCount: metrics.simulatedLikesCount,
        viewsCount: metrics.viewsCount,
        simulatedSavesCount: metrics.simulatedSavesCount,
        createdAt: new Date(Date.now() - p * 3600 * 1000).toISOString(),
      });

      for (let c = 0; c < metrics.targetCommentsCount && commentCandidates.length > 0; c++) {
        const commenter = commentCandidates[c % commentCandidates.length];
        this.data.comments.push({
          id: `cmt_npc_${crypto.randomUUID().replace(/-/g, '').slice(0, 10)}`,
          postId,
          authorId: commenter.id,
          text: pickRandom(NPC_COMMENT_POOL),
          createdAt: new Date(Date.now() - randomInt(1, 45) * 60 * 1000).toISOString(),
        });
      }
    }

    if (admin) {
      this.recordAdminLog(
        admin,
        'Spawned NPC meme account',
        'engagement',
        `@${npcUser.username}`,
        `${followers.toLocaleString()} followers · ${memeCount} meme post(s)`
      );
    }

    return { user: this.toAuthUser(npcUser), postsCreated: memeCount };
  }

  triggerNpcMemeWave(count: number, admin?: StoredUser): { postsCreated: number; commentsAdded: number } {
    const npcs = this.data.users.filter((u) => u.isNpc && !u.isSuspended);
    if (npcs.length === 0) return { postsCreated: 0, commentsAdded: 0 };

    const safeCount = Math.min(10, Math.max(1, count));
    const commentCandidates = this.data.users.filter((u) => !u.isSuspended && !u.isAdmin);
    let postsCreated = 0;
    let commentsAdded = 0;

    for (let i = 0; i < safeCount; i++) {
      const npc = pickRandom(npcs);
      const genuineFollowers = this.data.follows.filter((f) => f.followingId === npc.id).length;
      const totalFollowers = genuineFollowers + Math.max(0, npc.simulatedFollowersCount || 0);
      const metrics = calculateEngagementFromFollowers(totalFollowers);
      const tpl = pickRandom(MEME_POST_TEMPLATES);
      const postId = this.newId('pst_npc');

      this.data.posts.push({
        id: postId,
        authorId: npc.id,
        imageUrl: tpl.imageUrl,
        caption: tpl.caption,
        category: 'Memes',
        location: tpl.location,
        filter: tpl.filter,
        isFeatured: totalFollowers > 45000 && Math.random() > 0.5,
        simulatedLikesCount: metrics.simulatedLikesCount,
        viewsCount: metrics.viewsCount,
        simulatedSavesCount: metrics.simulatedSavesCount,
        createdAt: new Date(Date.now() - i * 4 * 60 * 1000).toISOString(),
      });
      postsCreated += 1;

      const others = commentCandidates.filter((u) => u.id !== npc.id);
      for (let c = 0; c < metrics.targetCommentsCount && others.length > 0; c++) {
        const commenter = others[(c + i) % others.length];
        this.data.comments.push({
          id: `cmt_npc_${crypto.randomUUID().replace(/-/g, '').slice(0, 10)}`,
          postId,
          authorId: commenter.id,
          text: pickRandom(NPC_COMMENT_POOL),
          createdAt: new Date(Date.now() - randomInt(1, 20) * 60 * 1000).toISOString(),
        });
        commentsAdded += 1;
      }
    }

    if (admin) {
      this.recordAdminLog(
        admin,
        'Published NPC meme wave',
        'engagement',
        `${postsCreated} meme post(s)`,
        `${commentsAdded} follower-scaled comments generated`
      );
    }

    return { postsCreated, commentsAdded };
  }

  randomizeNpcFollowersAndSync(admin?: StoredUser): { npcsUpdated: number; postsSynced: number } {
    const npcs = this.data.users.filter((u) => u.isNpc && !u.isSuspended);
    let postsSynced = 0;
    for (const npc of npcs) {
      npc.simulatedFollowersCount = rollFollowersForTier('random');
      postsSynced += this.syncUserPostsEngagement(npc.id);
    }
    if (admin) {
      this.recordAdminLog(
        admin,
        'Randomized NPC followers & synced engagement',
        'engagement',
        `${npcs.length} NPC accounts`,
        `Recalculated views, likes, and comments across ${postsSynced} posts`
      );
    }
    return { npcsUpdated: npcs.length, postsSynced };
  }

  toPublicUser(user: StoredUser, viewerId: string): UserPublic {
    const genuineFollowersCount = this.data.follows.filter((f) => f.followingId === user.id).length;
    const simulatedFollowersCount = Math.max(0, user.simulatedFollowersCount || 0);
    const followingCount = this.data.follows.filter((f) => f.followerId === user.id).length;
    const postsCount = this.data.posts.filter((p) => p.authorId === user.id).length;
    return {
      id: user.id,
      username: user.username,
      displayName: user.displayName,
      avatarUrl: user.avatarUrl,
      bio: user.bio,
      website: user.website,
      location: user.location,
      isPrivate: user.isPrivate,
      isModerator: user.isModerator,
      isAdmin: user.isAdmin,
      isNpc: Boolean(user.isNpc),
      isVerified: user.isVerified,
      verifiedAt: user.verifiedAt,
      verificationNote: user.verificationNote,
      hideLikes: user.hideLikes,
      commentPolicy: user.commentPolicy,
      followersCount: genuineFollowersCount + simulatedFollowersCount,
      genuineFollowersCount,
      simulatedFollowersCount,
      followingCount,
      postsCount,
      isFollowing: this.isFollowing(viewerId, user.id),
      hasRequestedFollow: this.hasRequestedFollow(viewerId, user.id),
      followsYou: this.isFollowing(user.id, viewerId),
      isBlocked: this.hasBlocked(viewerId, user.id),
      isSuspended: user.isSuspended,
      createdAt: user.createdAt,
    };
  }

  toAuthUser(user: StoredUser): AuthUser {
    return {
      ...this.toPublicUser(user, user.id),
      email: user.email,
      theme: user.theme,
    };
  }

  toCommentItem(comment: StoredComment, viewer: StoredUser, postAuthorId: string): CommentItem | null {
    const author = this.data.users.find((u) => u.id === comment.authorId);
    if (!author || (author.isSuspended && !viewer.isAdmin)) return null;
    if (!viewer.isAdmin && this.isBlockedBetween(viewer.id, author.id)) return null;
    return {
      id: comment.id,
      postId: comment.postId,
      authorId: comment.authorId,
      author: {
        id: author.id,
        username: author.username,
        displayName: author.displayName,
        avatarUrl: author.avatarUrl,
        isVerified: author.isVerified,
      },
      text: comment.text,
      createdAt: comment.createdAt,
      canDelete:
        comment.authorId === viewer.id ||
        postAuthorId === viewer.id ||
        viewer.isModerator ||
        viewer.isAdmin,
    };
  }

  canCommentOnPost(viewerId: string, author: StoredUser): boolean {
    if (this.isBlockedBetween(viewerId, author.id)) return false;
    if (viewerId === author.id) return true;
    if (author.commentPolicy === 'off') return false;
    if (author.commentPolicy === 'followers') {
      return this.isFollowing(viewerId, author.id);
    }
    return true;
  }

  toPostItem(post: StoredPost, viewer: StoredUser, bypassPrivacy = false): PostItem | null {
    const author = this.data.users.find((u) => u.id === post.authorId);
    if (!author) return null;
    if (!bypassPrivacy && !this.canViewUserPosts(viewer.id, author)) return null;

    const postLikes = this.data.likes.filter((l) => l.postId === post.id);
    const genuineLikesCount = postLikes.length;
    const simulatedLikesCount = Math.max(0, post.simulatedLikesCount || 0);
    const savesCount =
      this.data.saves.filter((s) => s.postId === post.id).length +
      Math.max(0, post.simulatedSavesCount || 0);

    const allComments = this.data.comments
      .filter((c) => c.postId === post.id)
      .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())
      .map((c) => this.toCommentItem(c, viewer, author.id))
      .filter((c): c is CommentItem => c !== null);

    return {
      id: post.id,
      authorId: post.authorId,
      author: this.toPublicUser(author, viewer.id),
      imageUrl: post.imageUrl,
      caption: post.caption,
      category: post.category,
      location: post.location,
      filter: post.filter,
      isFeatured: post.isFeatured,
      likesCount: genuineLikesCount + simulatedLikesCount,
      genuineLikesCount,
      simulatedLikesCount,
      viewsCount: Math.max(0, post.viewsCount || 0),
      hideLikes: author.hideLikes && author.id !== viewer.id && !viewer.isAdmin,
      isLiked: postLikes.some((l) => l.userId === viewer.id),
      isSaved: this.data.saves.some((s) => s.postId === post.id && s.userId === viewer.id),
      commentsCount: allComments.length,
      savesCount,
      commentPolicy: author.commentPolicy,
      canComment: this.canCommentOnPost(viewer.id, author),
      canDelete: author.id === viewer.id || viewer.isModerator || viewer.isAdmin,
      previewComments: allComments.slice(-2),
      createdAt: post.createdAt,
    };
  }

  toVideoItem(video: StoredVideo): VideoItem {
    const author = this.data.users.find((u) => u.id === video.authorId);
    return {
      id: video.id,
      authorId: video.authorId,
      author: {
        id: author?.id ?? video.authorId,
        username: author?.username ?? 'bloop',
        displayName: author?.displayName ?? 'BLOOP Creator',
        avatarUrl: author?.avatarUrl ?? null,
        isVerified: Boolean(author?.isVerified),
      },
      title: video.title,
      description: video.description,
      category: video.category,
      sourceType: video.sourceType,
      videoUrl: video.videoUrl,
      thumbnailUrl: video.thumbnailUrl,
      status: video.status,
      isFeatured: video.isFeatured,
      viewsCount: video.viewsCount,
      createdAt: video.createdAt,
    };
  }

  toNotificationItem(n: StoredNotification): NotificationItem {
    const actor = n.actorId ? this.data.users.find((u) => u.id === n.actorId) ?? null : null;
    const post = n.postId ? this.data.posts.find((p) => p.id === n.postId) ?? null : null;
    return {
      id: n.id,
      type: n.type,
      actor: actor
        ? {
            id: actor.id,
            username: actor.username,
            displayName: actor.displayName,
            avatarUrl: actor.avatarUrl,
            isVerified: actor.isVerified,
          }
        : null,
      postId: n.postId,
      postThumbnail: post ? post.imageUrl : null,
      message: n.message,
      read: n.read,
      createdAt: n.createdAt,
    };
  }

  toFollowRequestItem(req: StoredFollowRequest, viewerId: string): FollowRequestItem | null {
    const requester = this.data.users.find((u) => u.id === req.requesterId);
    if (!requester || requester.isSuspended) return null;
    return {
      requesterId: req.requesterId,
      requester: this.toPublicUser(requester, viewerId),
      createdAt: req.createdAt,
    };
  }

  toReportItem(r: StoredReport): ReportItem {
    const reporter = this.data.users.find((u) => u.id === r.reporterId);
    let targetSummary = 'Deleted item';
    let targetImageUrl: string | null = null;

    if (r.targetType === 'post') {
      const post = this.data.posts.find((p) => p.id === r.targetId);
      if (post) {
        const author = this.data.users.find((u) => u.id === post.authorId);
        targetSummary = `@${author?.username ?? 'unknown'}: ${post.caption.slice(0, 80) || 'Photo post'}`;
        targetImageUrl = post.imageUrl;
      }
    } else {
      const user = this.data.users.find((u) => u.id === r.targetId);
      if (user) {
        targetSummary = `@${user.username} (${user.displayName})`;
        targetImageUrl = user.avatarUrl;
      }
    }

    return {
      id: r.id,
      reporterId: r.reporterId,
      reporterUsername: reporter?.username ?? 'unknown',
      targetType: r.targetType,
      targetId: r.targetId,
      targetSummary,
      targetImageUrl,
      reason: r.reason,
      details: r.details,
      status: r.status,
      resolutionNote: r.resolutionNote || '',
      resolvedBy: r.resolvedBy,
      resolvedAt: r.resolvedAt,
      createdAt: r.createdAt,
    };
  }

  getAdminOverview(): AdminOverviewData {
    const genuineFollowers = this.data.follows.length;
    const simulatedFollowers = this.data.users.reduce(
      (sum, u) => sum + Math.max(0, u.simulatedFollowersCount || 0),
      0
    );
    const genuineLikes = this.data.likes.length;
    const simulatedLikes = this.data.posts.reduce(
      (sum, p) => sum + Math.max(0, p.simulatedLikesCount || 0),
      0
    );

    const analytics = this.getAdminAnalytics('weekly', this.data.users[0]);

    const categories: PostCategory[] = ['Memes', 'Street', 'Architecture', 'Portrait', 'Editorial', 'Still Life'];
    const categoryBreakdown = categories.map((cat) => {
      const catPosts = this.data.posts.filter((p) => p.category === cat);
      const views = catPosts.reduce((s, p) => s + Math.max(0, p.viewsCount || 0), 0);
      const likes = catPosts.reduce(
        (s, p) =>
          s +
          Math.max(0, p.simulatedLikesCount || 0) +
          this.data.likes.filter((l) => l.postId === p.id).length,
        0
      );
      return { category: cat, posts: catPosts.length, views, likes };
    });

    const topCreators = [...this.data.users]
      .map((u) => {
        const uGenuine = this.data.follows.filter((f) => f.followingId === u.id).length;
        const followersCount = uGenuine + Math.max(0, u.simulatedFollowersCount || 0);
        const userPosts = this.data.posts.filter((p) => p.authorId === u.id);
        const totalViews = userPosts.reduce((s, p) => s + Math.max(0, p.viewsCount || 0), 0);
        return {
          id: u.id,
          username: u.username,
          displayName: u.displayName,
          avatarUrl: u.avatarUrl,
          isVerified: u.isVerified,
          isNpc: Boolean(u.isNpc),
          followersCount,
          postsCount: userPosts.length,
          totalViews,
        };
      })
      .sort((a, b) => b.followersCount - a.followersCount)
      .slice(0, 6);

    return {
      metrics: {
        totalUsers: this.data.users.length,
        verifiedUsers: this.data.users.filter((u) => u.isVerified).length,
        suspendedUsers: this.data.users.filter((u) => u.isSuspended).length,
        npcUsers: this.data.users.filter((u) => u.isNpc).length,
        totalPosts: this.data.posts.length,
        featuredPosts: this.data.posts.filter((p) => p.isFeatured).length,
        totalFollowers: genuineFollowers + simulatedFollowers,
        genuineFollowers,
        simulatedFollowers,
        totalLikes: genuineLikes + simulatedLikes,
        genuineLikes,
        simulatedLikes,
        totalComments: this.data.comments.length,
        totalPostViews: this.data.posts.reduce((s, p) => s + Math.max(0, p.viewsCount || 0), 0),
        totalVideos: this.data.videos.length,
        approvedVideos: this.data.videos.filter((v) => v.status === 'approved').length,
        pendingVideos: this.data.videos.filter((v) => v.status === 'pending').length,
        totalVideoViews: this.data.videos.reduce((s, v) => s + v.viewsCount, 0),
        openReports: this.data.reports.filter((r) => r.status === 'open').length,
      },
      recentLogs: this.data.adminLogs.slice(0, 12),
      growthSeries: analytics.series.map((pt) => ({
        label: pt.label,
        users: pt.users,
        posts: pt.posts,
        engagement: pt.likes + pt.comments,
      })),
      categoryBreakdown,
      topCreators,
    };
  }

  getAdminAnalytics(
    granularity: 'daily' | 'weekly' | 'monthly',
    viewer: StoredUser
  ): AdminAnalyticsData {
    const now = Date.now();
    const bucketCount = granularity === 'daily' ? 14 : granularity === 'weekly' ? 8 : 6;
    const bucketMs =
      granularity === 'daily'
        ? 24 * 3600 * 1000
        : granularity === 'weekly'
        ? 7 * 24 * 3600 * 1000
        : 30 * 24 * 3600 * 1000;

    const totalSimFollowers = this.data.users.reduce(
      (sum, u) => sum + Math.max(0, u.simulatedFollowersCount || 0),
      0
    );
    const totalVideoViews = this.data.videos.reduce((sum, v) => sum + v.viewsCount, 0);

    const series: AdminAnalyticsSeriesPoint[] = [];

    for (let i = bucketCount - 1; i >= 0; i--) {
      const bucketEnd = now - i * bucketMs;
      const bucketStart = bucketEnd - bucketMs;
      const d = new Date(bucketEnd);

      const label =
        granularity === 'daily'
          ? d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
          : granularity === 'weekly'
          ? `W${bucketCount - i}`
          : d.toLocaleDateString('en-US', { month: 'short' });

      const inBucket = (iso: string) => {
        const t = new Date(iso).getTime();
        return t >= bucketStart && t <= bucketEnd;
      };
      const upToBucket = (iso: string) => new Date(iso).getTime() <= bucketEnd;

      const usersCount = this.data.users.filter((u) => upToBucket(u.createdAt)).length;
      const bucketPosts = this.data.posts.filter((p) => inBucket(p.createdAt));
      const postsInBucket = bucketPosts.length;
      const genuineLikesInBucket = this.data.likes.filter((l) => inBucket(l.createdAt)).length;
      const simulatedLikesInBucket = bucketPosts.reduce(
        (s, p) => s + Math.max(0, p.simulatedLikesCount || 0),
        0
      );
      const postViewsInBucket = bucketPosts.reduce(
        (s, p) => s + Math.max(0, p.viewsCount || 0),
        0
      );
      const commentsInBucket = this.data.comments.filter((c) => inBucket(c.createdAt)).length;
      const genuineFollowersInBucket = this.data.follows.filter((f) => upToBucket(f.createdAt)).length;

      const isLatest = i === 0;
      const simulatedFollowersPoint = isLatest ? totalSimFollowers : 0;
      const videoViewsPoint =
        totalVideoViews > 0
          ? this.data.videos
              .filter((v) => upToBucket(v.createdAt))
              .reduce((s, v) => s + Math.round(v.viewsCount / Math.max(1, i + 1)), 0)
          : 0;

      series.push({
        label,
        users: usersCount,
        posts: postsInBucket,
        likes: genuineLikesInBucket + simulatedLikesInBucket,
        comments: commentsInBucket,
        genuineFollowers: genuineFollowersInBucket,
        simulatedFollowers: simulatedFollowersPoint,
        postViews: postViewsInBucket,
        videoViews: videoViewsPoint,
      });
    }

    const topPosts = [...this.data.posts]
      .map((p) => this.toPostItem(p, viewer, true))
      .filter((p): p is PostItem => p !== null)
      .sort((a, b) => b.viewsCount + b.likesCount - (a.viewsCount + a.likesCount))
      .slice(0, 6);

    const topVideos = [...this.data.videos]
      .map((v) => this.toVideoItem(v))
      .sort((a, b) => b.viewsCount - a.viewsCount)
      .slice(0, 6);

    return {
      granularity,
      series,
      topPosts,
      topVideos,
    };
  }

  exportSanitizedDatabase(): Record<string, unknown> {
    return {
      exportedAt: new Date().toISOString(),
      platformSettings: this.data.platformSettings,
      users: this.data.users.map(({ passwordHash: _pw, ...rest }) => rest),
      posts: this.data.posts,
      videos: this.data.videos,
      comments: this.data.comments,
      likes: this.data.likes,
      saves: this.data.saves,
      follows: this.data.follows,
      reports: this.data.reports,
      adminLogs: this.data.adminLogs,
    };
  }
}

export const store = new BloopStore();
