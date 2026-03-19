import type { ExtensionSettings } from './types';

/** Chrome storage keys */
export const STORAGE_KEYS = {
  MESSAGES: 'gg_messages',
  ACCOUNTS: 'gg_accounts',
  SETTINGS: 'gg_settings',
} as const;

/** Default extension settings */
export const DEFAULT_SETTINGS: ExtensionSettings = {
  notificationsEnabled: true,
  soundEnabled: true,
  bubbleEnabled: true,
  bubblePosition: { x: -1, y: -1 }, // -1 means default (bottom-right)
};

/** Max messages stored per account */
export const MAX_MESSAGES_PER_ACCOUNT = 50;

/** Max seen message IDs tracked for deduplication */
export const MAX_SEEN_MESSAGE_IDS = 500;

/** Message preview truncation length */
export const MESSAGE_PREVIEW_MAX_LENGTH = 100;

/** Badge color for unread count */
export const BADGE_COLOR = '#ea4335';
