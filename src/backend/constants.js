const { applyBalanceCsv } = require('./balanceConfig');

const STAT_MIN = 0;
const STAT_MAX = 10;

const DEFAULT_STATS = {
  hunger: 5,
  energy: 5,
  mood: 5,
};

const DEFAULT_SETTINGS = {
  soundEffects: 50,
  backgroundMusic: 50,
  showCatOnDesktop: true,
  launchAtStartup: false,
};

const DEFAULT_ROOM = {
  currentRoom: 'living', // 'living' | 'bathroom'
  wall: 'warm_brown',    // 'warm_brown' | 'honey_gold' | 'soft_sage' | 'plain_cream'
  floor: 'tan_oak',      // 'tan_oak' | 'dark_oak' | 'plain_sand'
  couch: 'original',     // 'original' | 'ash_gray' | 'none'
  fireplace: 'original', // 'original' | 'stone' | 'terracotta' | 'slate' | 'none'
  bookshelf: 'original', // 'original' | 'pastel' | 'oak_cabinet' | 'white_shelf' | 'white_cabinet' | 'walnut_cabinet' | 'none'
  equippedToy: 'yarn',   // 'yarn' | 'fish_doll' | 'mouse' | 'fishing_rod' | 'teddy_bear'
};

const ARCHETYPES = {
  default: {
    id: 'default',
    label: 'Cozy Cat',
    tagline: 'Balanced & easygoing',
    decayMultiplier: { hunger: 1, energy: 1, mood: 1 },
    speedMultiplier: 1,
    cursorFollowSpeed: 2.8,
  },
  fat: {
    id: 'fat',
    label: 'Chonky Cat',
    tagline: 'Foodie who loves snacks & gets hangry',
    decayMultiplier: { hunger: 1.25, energy: 1, mood: 1 },
    speedMultiplier: 0.78,
    cursorFollowSpeed: 1.55,
    fishDollFollowSpeed: 2.3,
    hangryHungerThreshold: 2,
    hangryMoodMult: 1.8,
  },
  energetic: {
    id: 'energetic',
    label: 'Zoomie Cat',
    tagline: 'Hyper, bouncy & loves to chase toys',
    decayMultiplier: { hunger: 1, energy: 1.2, mood: 1 },
    speedMultiplier: 1.45,
    cursorFollowSpeed: 4.6,
    refuseSleepAboveEnergy: 7,
  },
  pampered: {
    id: 'pampered',
    label: 'Fancy Cat',
    tagline: 'High-and-mighty; loves baths & only plays with Teddy Bear',
    decayMultiplier: { hunger: 1, energy: 0.95, mood: 1 },
    speedMultiplier: 0.85,
    cursorFollowSpeed: 2.0,
    refuseFeedAtHunger: 5,
    teddyMoodMin: 3,
  },
};

const PERSONALITY_WINDOW_SIZE = 12;
const PERSONALITY_MIN_COUNT = 4;
const PERSONALITY_HYSTERESIS = 2;

const DEFAULT_PERSONALITY = {
  current: 'default',
  history: [],
  discovered: ['default'],
};

const DEFAULT_OVERLAY = {
  roaming: true,
  x: null,
  y: null,
  seenHintBubble: false,
};

/**
 * Care actions directly matched to the Cozy Cat Final High Fidelity Figma prototype
 * and Project Report (living room + bathroom).
 */
const ACTIONS = {
  feed: {
    id: 'feed',
    room: 'living',
    label: 'Feed',
    description: 'Feed: Hunger +2',
    deltas: { hunger: 2 },
    traitTags: ['default'],
    durationMs: 2200,
    animation: 'eat',
    fullCheckStat: 'hunger',
    fullMessage: 'Cat already full, try feeding later',
  },
  fish: {
    id: 'fish',
    room: 'living',
    label: 'Fish',
    description: 'Fish: Hunger +1, Mood +1',
    deltas: { hunger: 1, mood: 1 },
    traitTags: ['fat', 'fat'],
    durationMs: 2200,
    animation: 'fish',
    fullCheckStat: 'hunger',
    fullMessage: 'Cat already full, try feeding later',
  },
  play: {
    id: 'play',
    room: 'living',
    label: 'Play',
    description: 'Chase your equipped toy cursor for Mood!',
    deltas: { energy: -1, mood: 2 },
    traitTags: [],
    durationMs: 4200,
    animation: 'play',
    fullCheckStat: 'mood',
    fullMessage: 'Cat is already in the best mood!',
    minCheck: { stat: 'energy', min: 1, message: 'Cat is too tired to play, let it rest!' },
  },
  pet: {
    id: 'pet',
    room: 'any',
    label: 'Pet',
    description: 'Pet: Mood +1',
    deltas: { mood: 1 },
    traitTags: ['default'],
    durationMs: 1800,
    animation: 'pet',
    fullCheckStat: 'mood',
    fullMessage: 'Cat is already completely happy!',
  },
  sleep: {
    id: 'sleep',
    room: 'living',
    label: 'Sleep',
    description: 'Sleep: Hunger -1, Energy +3',
    deltas: { hunger: -1, energy: 3 },
    traitTags: ['default'],
    durationMs: 2800,
    animation: 'sleep',
    fullCheckStat: 'energy',
    fullMessage: 'Cat already has full energy!',
    minCheck: { stat: 'hunger', min: 1, message: 'Cat is too hungry to sleep, feed it first!' },
  },
  bath: {
    id: 'bath',
    room: 'bathroom',
    label: 'Bath',
    description: 'Bath: Energy +1, Mood -2',
    deltas: { energy: 1, mood: -2 },
    traitTags: ['pampered'],
    durationMs: 2400,
    animation: 'bath',
    fullCheckStat: 'energy',
    fullMessage: 'Cat already has full energy!',
    minCheck: { stat: 'mood', min: 2, message: 'Cat is too grumpy for a bath right now!' },
  },
  toilet: {
    id: 'toilet',
    room: 'bathroom',
    label: 'Toilet',
    description: 'Toilet: Hunger -1, Mood +1',
    deltas: { hunger: -1, mood: 1 },
    traitTags: ['pampered'],
    durationMs: 2200,
    animation: 'toilet',
    fullCheckStat: 'mood',
    fullMessage: 'Cat is already feeling great!',
    minCheck: { stat: 'hunger', min: 1, message: "Cat's tummy is empty, feed it first!" },
  },
  wash_hands: {
    id: 'wash_hands',
    room: 'bathroom',
    label: 'Wash Hands',
    description: 'Wash Hands: Energy +1',
    deltas: { energy: 1 },
    traitTags: ['pampered'],
    durationMs: 2000,
    animation: 'wash_hands',
    fullCheckStat: 'energy',
    fullMessage: 'Cat already has full energy!',
  },
};

const CUSTOMIZATION_CATALOG = {
  walls: [
    { id: 'warm_brown', label: 'Warm brown', color: '#794a2b', texture: 'w_brown', price: 0 },
    { id: 'honey_gold', label: 'Honey gold', color: '#9c713a', texture: 'w_gold', price: 8 },
    { id: 'soft_sage', label: 'Soft sage', color: '#788a74', texture: 'w_sage', price: 10 },
    { id: 'plain_cream', label: 'Plain warm', color: '#8f6b47', texture: null, price: 0 },
  ],
  floors: [
    { id: 'tan_oak', label: 'Tan oak', color: '#c49658', texture: 'f_tan', price: 0 },
    { id: 'dark_oak', label: 'Dark oak', color: '#6b472b', texture: 'f_dark', price: 8 },
    { id: 'plain_sand', label: 'Plain oak', color: '#b48850', texture: null, price: 0 },
  ],
  couches: [
    { id: 'original', label: 'Cream sofa', price: 0 },
    { id: 'ash_gray', label: 'Gray sofa', price: 12 },
    { id: 'none', label: 'None (Minimal)', price: 0 },
  ],
  fireplaces: [
    { id: 'original', label: 'Original fireplace', price: 0 },
    { id: 'stone', label: 'Stone hearth', price: 15 },
    { id: 'terracotta', label: 'Warm clay hearth', price: 15 },
    { id: 'slate', label: 'Slate hearth', price: 18 },
    { id: 'none', label: 'None (Minimal)', price: 0 },
  ],
  bookshelves: [
    { id: 'original', label: 'Original bookshelf', price: 0 },
    { id: 'pastel', label: 'Pastel bookshelf', price: 14 },
    { id: 'oak_cabinet', label: 'Oak cabinet', price: 12 },
    { id: 'white_shelf', label: 'White bookshelf', price: 16 },
    { id: 'white_cabinet', label: 'White cabinet', price: 16 },
    { id: 'walnut_cabinet', label: 'Walnut cabinet', price: 18 },
    { id: 'none', label: 'None (Minimal)', price: 0 },
  ],
  toys: [
    {
      id: 'yarn',
      label: 'Yarn ball',
      price: 0,
      deltas: { mood: 2, energy: -1 },
      traitTags: ['energetic'],
      description: 'Classic yarn chase (Mood +2, Energy -1)',
    },
    {
      id: 'fish_doll',
      label: 'Fish doll',
      price: 10,
      deltas: { mood: 2, hunger: 1 },
      traitTags: ['fat', 'fat'],
      description: 'Snack-themed plush (Mood +2, Hunger +1 • Foodie)',
    },
    {
      id: 'mouse',
      label: 'Mouse toy',
      price: 10,
      deltas: { mood: 2, energy: -1 },
      traitTags: ['energetic'],
      description: 'Nimble toy mouse (Mood +2, Energy -1 • Zoomie)',
    },
    {
      id: 'fishing_rod',
      label: 'Mouse rod',
      price: 14,
      deltas: { mood: 3, energy: -2 },
      traitTags: ['energetic', 'energetic'],
      description: 'High-energy teaser pole (Mood +3, Energy -2 • Zoomie)',
    },
    {
      id: 'teddy_bear',
      label: 'Teddy bear',
      price: 12,
      deltas: { mood: 2, energy: 1 },
      traitTags: ['pampered', 'pampered'],
      description: 'Plush royal teddy (Mood +2, Energy +1 • Fancy)',
    },
  ],
};

const ROOM_KEY_TO_CATALOG = {
  wall: 'walls',
  floor: 'floors',
  couch: 'couches',
  fireplace: 'fireplaces',
  bookshelf: 'bookshelves',
  equippedToy: 'toys',
};

const DEFAULT_NATURAL_DECAY = {
  hunger: STAT_MAX - DEFAULT_STATS.hunger,
  energy: STAT_MAX - DEFAULT_STATS.energy,
  mood: STAT_MAX - DEFAULT_STATS.mood,
};

// Passive decay rates per minute (simulated pet needs over time)
const DECAY_PER_MINUTE = {
  hunger: 0.25, // ~1 full unit every 4 minutes
  energy: 0.20, // ~1 full unit every 5 minutes
  mood: 0.22,   // ~1 full unit every ~4.5 minutes
};

const balanceBundle = applyBalanceCsv({
  PP_RECOVERY_BARS_THRESHOLD: 4,
  OFFLINE_DECAY_CAP_MINUTES: 120,
  PERSONALITY_WINDOW_SIZE,
  PERSONALITY_MIN_COUNT,
  PERSONALITY_HYSTERESIS,
  DECAY_PER_MINUTE,
  ACTIONS,
  CUSTOMIZATION_CATALOG,
  ARCHETYPES,
});

const RESOLVED_PP_THRESHOLD = balanceBundle.PP_RECOVERY_BARS_THRESHOLD;
const OFFLINE_DECAY_CAP_MINUTES = balanceBundle.OFFLINE_DECAY_CAP_MINUTES;
const RESOLVED_PERSONALITY_WINDOW = balanceBundle.PERSONALITY_WINDOW_SIZE;
const RESOLVED_PERSONALITY_MIN = balanceBundle.PERSONALITY_MIN_COUNT;
const RESOLVED_PERSONALITY_HYSTERESIS = balanceBundle.PERSONALITY_HYSTERESIS;

const DEFAULT_UNLOCKED = Object.fromEntries(
  Object.entries(CUSTOMIZATION_CATALOG).map(([category, items]) => [
    category,
    items.filter((item) => item.price === 0).map((item) => item.id),
  ])
);

const DEFAULT_PROGRESSION = {
  pawPoints: 0,
  recoveryProgress: 0,
  unlocked: DEFAULT_UNLOCKED,
};

module.exports = {
  STAT_MIN,
  STAT_MAX,
  PP_RECOVERY_BARS_THRESHOLD: RESOLVED_PP_THRESHOLD,
  OFFLINE_DECAY_CAP_MINUTES,
  PERSONALITY_WINDOW_SIZE: RESOLVED_PERSONALITY_WINDOW,
  PERSONALITY_MIN_COUNT: RESOLVED_PERSONALITY_MIN,
  PERSONALITY_HYSTERESIS: RESOLVED_PERSONALITY_HYSTERESIS,
  ARCHETYPES,
  DEFAULT_STATS,
  DEFAULT_SETTINGS,
  DEFAULT_ROOM,
  DEFAULT_OVERLAY,
  DEFAULT_PERSONALITY,
  DEFAULT_NATURAL_DECAY,
  DEFAULT_UNLOCKED,
  DEFAULT_PROGRESSION,
  ROOM_KEY_TO_CATALOG,
  ACTIONS,
  CUSTOMIZATION_CATALOG,
  DECAY_PER_MINUTE,
};
