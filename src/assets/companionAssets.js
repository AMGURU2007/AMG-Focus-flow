/**
 * Optimized 256x256 transparent PNG assets derived from user-uploaded 3D mascots.
 * Zero network fetches, ultra-low RAM footprint (~25-65KB each).
 * Vector fallback remains available for `focus_owl` and `zen_lotus` (and inside Android SvgWidget).
 */

export const COMPANION_IMAGE_ASSETS = {
  study_book: require('../../assets/companions/study_book.png'),
  peacock: require('../../assets/companions/peacock.png'),
  peacock_thinking: require('../../assets/companions/peacock_thinking.png'),
  smiley: require('../../assets/companions/smiley.png'),
  saraswati: require('../../assets/companions/saraswati.png'),
  krishna: require('../../assets/companions/krishna.png'),
  murugan: require('../../assets/companions/murugan.png'),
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
    companionId: 'smiley',
    state: 'dance',
    emojiBadge: '⚡',
    defaultTitle: 'Spark Momentum!',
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
    companionId: 'smiley',
    state: 'celebrate',
    emojiBadge: '👍',
    defaultTitle: 'Nailed It!',
    defaultSubtitle: 'One solid step closer to mastery.',
    accent: '#10B981',
  },
  hearts_burst: {
    id: 'hearts_burst',
    companionId: 'peacock',
    state: 'celebrate',
    emojiBadge: '💖',
    defaultTitle: 'Streak Powered!',
    defaultSubtitle: 'Positive habit loop reinforced!',
    accent: '#EC4899',
  },
  milestone: {
    id: 'milestone',
    companionId: 'murugan',
    state: 'dance',
    emojiBadge: '🏆',
    defaultTitle: 'Milestone Hit!',
    defaultSubtitle: 'Unstoppable consistency today.',
    accent: '#FF5A36',
  },
  welcome: {
    id: 'welcome',
    companionId: 'peacock',
    state: 'dance',
    emojiBadge: '✨',
    defaultTitle: 'Welcome Back!',
    defaultSubtitle: 'Let’s make today focused & joyful.',
    accent: '#FF5A36',
  },
};
