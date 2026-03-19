import type {
  RuntimeMessage,
  NewMessagesPayload,
  MessagesReadPayload,
  AccountConnectedPayload,
  AccountDisconnectedPayload,
  ExtensionSettings,
} from '@/utils/types';
import {
  saveMessages,
  markAsRead,
  saveAccount,
  removeAccount,
  updateSettings,
  getUnreadCount,
  getFullState,
  getSettings,
} from '@/utils/storage-manager';
import { broadcastToTabs } from '@/utils/message-bus';
import { BADGE_COLOR, DEFAULT_SETTINGS } from '@/utils/constants';

export default defineBackground(() => {
  console.log('[GG Chat] Service worker started');

  // --- Init default settings on install ---
  browser.runtime.onInstalled.addListener(async () => {
    await updateSettings(DEFAULT_SETTINGS);
    browser.action.setBadgeBackgroundColor({ color: BADGE_COLOR });
    console.log('[GG Chat] Extension installed, defaults set');
  });

  // --- Single message router (more reliable than multiple listeners) ---
  browser.runtime.onMessage.addListener(
    (message: RuntimeMessage, sender: Browser.runtime.MessageSender): Promise<unknown> | undefined => {
      console.log('[GG Chat BG] Message received:', message.type);

      switch (message.type) {
        case 'NEW_MESSAGES':
          return handleNewMessages(message.payload as NewMessagesPayload);
        case 'MESSAGES_READ':
          return handleMessagesRead(message.payload as MessagesReadPayload);
        case 'ACCOUNT_CONNECTED':
          return handleAccountConnected(message.payload as AccountConnectedPayload, sender);
        case 'ACCOUNT_DISCONNECTED':
          return handleAccountDisconnected(message.payload as AccountDisconnectedPayload);
        case 'GET_STATE':
          return handleGetState();
        case 'UPDATE_SETTINGS':
          return handleUpdateSettings(message.payload as Partial<ExtensionSettings>);
        default:
          return undefined;
      }
    },
  );

  // --- Tab tracking ---
  browser.tabs.onRemoved.addListener(async (tabId: number) => {
    const state = await getFullState();
    const account = state.accounts.find((a) => a.tabId === tabId);
    if (account) {
      await saveAccount({ ...account, isActive: false, tabId: undefined });
      const updated = await getFullState();
      await broadcastToTabs('STATE_UPDATED', updated);
    }
  });

  // --- Notification click handler ---
  browser.notifications.onClicked.addListener(async (notificationId: string) => {
    const url = notificationId.replace('gg-chat-', '');
    // Only allow navigation to chat.google.com for security
    if (url.startsWith('https://chat.google.com')) {
      const tabs = await browser.tabs.query({ url: '*://chat.google.com/*' });
      if (tabs.length > 0 && tabs[0].id) {
        browser.tabs.update(tabs[0].id, { active: true });
        browser.windows.update(tabs[0].windowId!, { focused: true });
      } else {
        browser.tabs.create({ url });
      }
    }
    browser.notifications.clear(notificationId);
  });
});

// --- Handler functions ---

async function handleNewMessages(payload: NewMessagesPayload): Promise<void> {
  await saveMessages(payload.accountId, payload.messages);
  await refreshBadge();

  const settings = await getSettings();
  if (settings.notificationsEnabled) {
    for (const msg of payload.messages) {
      if (!msg.isRead) {
        showNotification(msg.senderName, msg.preview, msg.chatUrl);
      }
    }
  }

  const state = await getFullState();
  console.log('[GG Chat BG] Saved', payload.messages.length, 'messages, total:', state.messages.length);
  await broadcastToTabs('STATE_UPDATED', state);
}

async function handleMessagesRead(payload: MessagesReadPayload): Promise<void> {
  await markAsRead(payload.messageIds);
  await refreshBadge();
  const state = await getFullState();
  await broadcastToTabs('STATE_UPDATED', state);
}

async function handleAccountConnected(
  payload: AccountConnectedPayload,
  sender: Browser.runtime.MessageSender,
): Promise<void> {
  const account = { ...payload.account, tabId: sender.tab?.id };
  await saveAccount(account);
  console.log('[GG Chat BG] Account connected:', account.email, 'tabId:', account.tabId);
  const state = await getFullState();
  await broadcastToTabs('STATE_UPDATED', state);
}

async function handleAccountDisconnected(payload: AccountDisconnectedPayload): Promise<void> {
  await removeAccount(payload.accountId);
  await refreshBadge();
  const state = await getFullState();
  await broadcastToTabs('STATE_UPDATED', state);
}

async function handleGetState(): Promise<unknown> {
  const state = await getFullState();
  console.log('[GG Chat BG] GET_STATE returning:', state.messages.length, 'msgs,', state.accounts.length, 'accounts');
  return state;
}

async function handleUpdateSettings(payload: Partial<ExtensionSettings>): Promise<void> {
  await updateSettings(payload);
  const state = await getFullState();
  await broadcastToTabs('STATE_UPDATED', state);
}

/** Update extension icon badge with current unread count */
async function refreshBadge(): Promise<void> {
  const count = await getUnreadCount();
  browser.action.setBadgeText({ text: count > 0 ? String(count) : '' });
}

/** Show a desktop notification for a new message */
function showNotification(sender: string, preview: string, chatUrl: string): void {
  const notificationId = `gg-chat-${chatUrl}`;
  browser.notifications.create(notificationId, {
    type: 'basic',
    iconUrl: browser.runtime.getURL('/icon/128.png'),
    title: sender,
    message: preview,
  });
}
