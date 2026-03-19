/** Core message from a Google Chat conversation */
export interface ChatMessage {
  id: string;
  accountId: string;
  /** Unique identifier for the conversation (room/dm path or generated) */
  conversationId?: string;
  senderName: string;
  senderAvatar?: string;
  preview: string;
  timestamp: number;
  isRead: boolean;
  chatUrl: string;
}

/** Connected Google account info */
export interface AccountInfo {
  id: string;
  email: string;
  displayName: string;
  avatarUrl?: string;
  tabId?: number;
  isActive: boolean;
}

/** User-configurable extension settings */
export interface ExtensionSettings {
  notificationsEnabled: boolean;
  soundEnabled: boolean;
  bubbleEnabled: boolean;
  bubblePosition: { x: number; y: number };
}

/** Full extension state returned by GET_STATE */
export interface ExtensionState {
  messages: ChatMessage[];
  accounts: AccountInfo[];
  settings: ExtensionSettings;
  unreadCount: number;
}

/** Message types for chrome.runtime messaging between components */
export type MessageType =
  | 'NEW_MESSAGES'
  | 'MESSAGES_READ'
  | 'ACCOUNT_CONNECTED'
  | 'ACCOUNT_DISCONNECTED'
  | 'GET_STATE'
  | 'UPDATE_SETTINGS'
  | 'STATE_UPDATED';

/** Typed message payload sent via chrome.runtime.sendMessage */
export interface RuntimeMessage<T = unknown> {
  type: MessageType;
  payload: T;
}

/** Payload for NEW_MESSAGES */
export interface NewMessagesPayload {
  accountId: string;
  messages: ChatMessage[];
}

/** Payload for MESSAGES_READ */
export interface MessagesReadPayload {
  messageIds: string[];
}

/** Payload for ACCOUNT_CONNECTED */
export interface AccountConnectedPayload {
  account: AccountInfo;
}

/** Payload for ACCOUNT_DISCONNECTED */
export interface AccountDisconnectedPayload {
  accountId: string;
}
