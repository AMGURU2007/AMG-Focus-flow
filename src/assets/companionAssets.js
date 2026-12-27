/**
 * Optimized 256x256 transparent PNG assets derived from user-uploaded 3D mascots,
 * birds, flowers, sacred heritage icons, and trees.
 * Zero network fetches, tiny RAM footprint (~40-85KB each).
 */

export const COMPANION_IMAGE_ASSETS = {
  // Core & Heritage Mascots
  study_book: require('../../assets/companions/study_book.png'),
  peacock: require('../../assets/companions/peacock.png'),
  peacock_thinking: require('../../assets/companions/peacock_thinking.png'),
  smiley: require('../../assets/companions/smiley.png'),
  saraswati: require('../../assets/companions/saraswati.png'),
  krishna: require('../../assets/companions/krishna.png'),
  murugan: require('../../assets/companions/murugan.png'),
  temple_gopuram: require('../../assets/companions/temple_gopuram.png'),

  // Birds (replaces old vector owl!)
  focus_owl: require('../../assets/companions/focus_owl.png'),
  parrot: require('../../assets/companions/parrot.png'),
  pigeon: require('../../assets/companions/pigeon.png'),

  // Flowers (replaces old vector lotus!)
  zen_lotus: require('../../assets/companions/zen_lotus.png'),
  lotus_stem: require('../../assets/companions/lotus_stem.png'),
  lotus_pond: require('../../assets/companions/lotus_pond.png'),
  sunflower_happy: require('../../assets/companions/sunflower_happy.png'),
  sunflower: require('../../assets/companions/sunflower.png'),
  jasmine: require('../../assets/companions/jasmine.png'),
  red_rose: require('../../assets/companions/red_rose.png'),

  // Trees
  banyan_tree: require('../../assets/companions/banyan_tree.png'),
  coconut_tree: require('../../assets/companions/coconut_tree.png'),
  banana_tree: require('../../assets/companions/banana_tree.png'),
  palm_tree: require('../../assets/companions/palm_tree.png'),
};

export function getCompanionImageAsset(companionId, state = 'idle', mood = 'happy') {
  const key = String(companionId || 'study_book').trim().toLowerCase();
  if ((state === 'thinking' || mood === 'thinking') && key === 'peacock') {
    return COMPANION_IMAGE_ASSETS.peacock_thinking;
  }
  if (key === 'peacock_thinking') {
    return COMPANION_IMAGE_ASSETS.peacock_thinking;
  }
  return COMPANION_IMAGE_ASSETS[key] || null;
}

export const MOTIVATIONAL_POPUP_PRESETS = {
  dance_peacock: {
    id: 'dance_peacock',
    companionId: 'peacock',
    state: 'dance',
    emojiBadge: '🦚',
    defaultTitle: 'Awesome Focus!',
    defaultSubtitle: 'Peacock dance unlocked — keep learning!',
    accent: '#0D9488',
  },
  dance_spark: {
    id: 'dance_spark',
    companionId: 'sunflower_happy',
    state: 'dance',
    emojiBadge: '🌻',
    defaultTitle: 'Bright Momentum!',
    defaultSubtitle: 'Energy high — crush the next sprint!',
    accent: '#F59E0B',
  },
  thinking_peacock: {
    id: 'thinking_peacock',
    companionId: 'peacock_thinking',
    state: 'thinking',
    emojiBadge: '💡',
    defaultTitle: 'Pause & Think!',
    defaultSubtitle: 'Flip the distraction into a quick win.',
    accent: '#6366F1',
  },
  heart_eyes: {
    id: 'heart_eyes',
    companionId: 'study_book',
    state: 'celebrate',
    emojiBadge: '😍',
    defaultTitle: 'Love That Focus!',
    defaultSubtitle: 'Your future self is proud of you!',
    accent: '#E11D48',
  },
  thumbs_up: {
    id: 'thumbs_up',
    companionId: 'parrot',
    state: 'celebrate',
    emojiBadge: '👍',
    defaultTitle: 'Nailed It!',
    defaultSubtitle: 'One solid step closer to mastery.',
    accent: '#10B981',
  },
  hearts_burst: {
    id: 'hearts_burst',
    companionId: 'zen_lotus',
    state: 'celebrate',
    emojiBadge: '🪷',
    defaultTitle: 'Streak Powered!',
    defaultSubtitle: 'Positive habit loop reinforced!',
    accent: '#EC4899',
  },
  milestone: {
    id: 'milestone',
    companionId: 'temple_gopuram',
    state: 'dance',
    emojiBadge: '🏆',
    defaultTitle: 'Milestone Hit!',
    defaultSubtitle: 'Unstoppable consistency today.',
    accent: '#FF5A36',
  },
  welcome: {
    id: 'welcome',
    companionId: 'focus_owl',
    state: 'dance',
    emojiBadge: '✨',
    defaultTitle: 'Welcome Back!',
    defaultSubtitle: 'Let’s make today focused & joyful.',
    accent: '#FF5A36',
  },
};
