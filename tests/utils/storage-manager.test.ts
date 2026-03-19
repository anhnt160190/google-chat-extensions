// @vitest-environment node
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { fakeBrowser } from 'wxt/testing';
import {
  getMessages,
  saveMessages,
  markAsRead,
  getAccounts,
  saveAccount,
  removeAccount,
  getSettings,
  updateSettings,
  getUnreadCount,
  getFullState,
} from '@/utils/storage-manager';
import { STORAGE_KEYS, DEFAULT_SETTINGS, MAX_MESSAGES_PER_ACCOUNT } from '@/utils/constants';
import type { ChatMessage, AccountInfo, ExtensionSettings } from '@/utils/types';

// Setup browser API mock
vi.stubGlobal('browser', fakeBrowser);

describe('storage-manager', () => {
  beforeEach(() => {
    // Clear storage before each test
    fakeBrowser.storage.local.clear();
  });

  describe('getMessages', () => {
    it('returns empty array when no messages stored', async () => {
      const messages = await getMessages();
      expect(messages).toEqual([]);
    });

    it('returns all messages when no accountId specified', async () => {
      const testMessages: ChatMessage[] = [
        {
          id: 'msg-1',
          accountId: 'account1@gmail.com',
          senderName: 'Alice',
          preview: 'Hello',
          timestamp: 1000,
          isRead: false,
          chatUrl: 'https://chat.google.com/1',
        },
        {
          id: 'msg-2',
          accountId: 'account2@gmail.com',
          senderName: 'Bob',
          preview: 'Hi',
          timestamp: 2000,
          isRead: true,
          chatUrl: 'https://chat.google.com/2',
        },
      ];

      await fakeBrowser.storage.local.set({ [STORAGE_KEYS.MESSAGES]: testMessages });
      const messages = await getMessages();
      expect(messages).toEqual(testMessages);
    });

    it('filters messages by accountId', async () => {
      const testMessages: ChatMessage[] = [
        {
          id: 'msg-1',
          accountId: 'account1@gmail.com',
          senderName: 'Alice',
          preview: 'Hello',
          timestamp: 1000,
          isRead: false,
          chatUrl: 'https://chat.google.com/1',
        },
        {
          id: 'msg-2',
          accountId: 'account2@gmail.com',
          senderName: 'Bob',
          preview: 'Hi',
          timestamp: 2000,
          isRead: true,
          chatUrl: 'https://chat.google.com/2',
        },
      ];

      await fakeBrowser.storage.local.set({ [STORAGE_KEYS.MESSAGES]: testMessages });
      const account1Messages = await getMessages('account1@gmail.com');
      expect(account1Messages).toHaveLength(1);
      expect(account1Messages[0].senderName).toBe('Alice');
    });
  });

  describe('saveMessages', () => {
    it('saves new messages without duplicates', async () => {
      const existingMessages: ChatMessage[] = [
        {
          id: 'msg-1',
          accountId: 'account1@gmail.com',
          senderName: 'Alice',
          preview: 'Hello',
          timestamp: 1000,
          isRead: false,
          chatUrl: 'https://chat.google.com/1',
        },
      ];

      await fakeBrowser.storage.local.set({ [STORAGE_KEYS.MESSAGES]: existingMessages });

      const newMessages: ChatMessage[] = [
        {
          id: 'msg-2',
          accountId: 'account1@gmail.com',
          senderName: 'Charlie',
          preview: 'New message',
          timestamp: 2000,
          isRead: false,
          chatUrl: 'https://chat.google.com/2',
        },
      ];

      await saveMessages('account1@gmail.com', newMessages);
      const allMessages = await getMessages();

      expect(allMessages).toHaveLength(2);
      expect(allMessages.map((m) => m.id)).toEqual(['msg-2', 'msg-1']);
    });

    it('prevents duplicate message IDs', async () => {
      const message: ChatMessage = {
        id: 'msg-1',
        accountId: 'account1@gmail.com',
        senderName: 'Alice',
        preview: 'Hello',
        timestamp: 1000,
        isRead: false,
        chatUrl: 'https://chat.google.com/1',
      };

      await fakeBrowser.storage.local.set({ [STORAGE_KEYS.MESSAGES]: [message] });

      await saveMessages('account1@gmail.com', [message]);
      const allMessages = await getMessages();

      expect(allMessages).toHaveLength(1);
    });

    it('caps messages per account', async () => {
      const existingMessages: ChatMessage[] = Array.from({ length: MAX_MESSAGES_PER_ACCOUNT }, (_, i) => ({
        id: `msg-${i}`,
        accountId: 'account1@gmail.com',
        senderName: 'Alice',
        preview: `Message ${i}`,
        timestamp: 1000 + i,
        isRead: false,
        chatUrl: 'https://chat.google.com/1',
      }));

      await fakeBrowser.storage.local.set({ [STORAGE_KEYS.MESSAGES]: existingMessages });

      const newMessages: ChatMessage[] = [
        {
          id: `msg-extra`,
          accountId: 'account1@gmail.com',
          senderName: 'Charlie',
          preview: 'Extra message',
          timestamp: 2000,
          isRead: false,
          chatUrl: 'https://chat.google.com/2',
        },
      ];

      await saveMessages('account1@gmail.com', newMessages);
      const allMessages = await getMessages('account1@gmail.com');

      expect(allMessages).toHaveLength(MAX_MESSAGES_PER_ACCOUNT);
      expect(allMessages[0].id).toBe('msg-extra');
    });

    it('preserves other accounts messages when capping', async () => {
      const account1Msgs: ChatMessage[] = Array.from({ length: 30 }, (_, i) => ({
        id: `account1-${i}`,
        accountId: 'account1@gmail.com',
        senderName: 'Alice',
        preview: `Message ${i}`,
        timestamp: 1000 + i,
        isRead: false,
        chatUrl: 'https://chat.google.com/1',
      }));

      const account2Msgs: ChatMessage[] = Array.from({ length: 20 }, (_, i) => ({
        id: `account2-${i}`,
        accountId: 'account2@gmail.com',
        senderName: 'Bob',
        preview: `Message ${i}`,
        timestamp: 1000 + i,
        isRead: false,
        chatUrl: 'https://chat.google.com/2',
      }));

      await fakeBrowser.storage.local.set({
        [STORAGE_KEYS.MESSAGES]: [...account1Msgs, ...account2Msgs],
      });

      await saveMessages('account1@gmail.com', []);
      const allMessages = await getMessages();

      const account2Count = allMessages.filter((m) => m.accountId === 'account2@gmail.com').length;
      expect(account2Count).toBe(20);
    });
  });

  describe('markAsRead', () => {
    it('marks specified messages as read', async () => {
      const messages: ChatMessage[] = [
        {
          id: 'msg-1',
          accountId: 'account1@gmail.com',
          senderName: 'Alice',
          preview: 'Hello',
          timestamp: 1000,
          isRead: false,
          chatUrl: 'https://chat.google.com/1',
        },
        {
          id: 'msg-2',
          accountId: 'account1@gmail.com',
          senderName: 'Bob',
          preview: 'Hi',
          timestamp: 2000,
          isRead: false,
          chatUrl: 'https://chat.google.com/2',
        },
      ];

      await fakeBrowser.storage.local.set({ [STORAGE_KEYS.MESSAGES]: messages });
      await markAsRead(['msg-1']);

      const updated = await getMessages();
      expect(updated[0].isRead).toBe(true);   // msg-1 was marked read
      expect(updated[1].isRead).toBe(false);   // msg-2 unchanged
    });

    it('handles empty message list', async () => {
      await markAsRead(['msg-1']);
      const messages = await getMessages();
      expect(messages).toEqual([]);
    });

    it('handles non-existent message IDs gracefully', async () => {
      const messages: ChatMessage[] = [
        {
          id: 'msg-1',
          accountId: 'account1@gmail.com',
          senderName: 'Alice',
          preview: 'Hello',
          timestamp: 1000,
          isRead: false,
          chatUrl: 'https://chat.google.com/1',
        },
      ];

      await fakeBrowser.storage.local.set({ [STORAGE_KEYS.MESSAGES]: messages });
      await markAsRead(['msg-999']);

      const updated = await getMessages();
      expect(updated[0].isRead).toBe(false);
    });
  });

  describe('getAccounts', () => {
    it('returns empty array when no accounts stored', async () => {
      const accounts = await getAccounts();
      expect(accounts).toEqual([]);
    });

    it('returns all stored accounts', async () => {
      const testAccounts: AccountInfo[] = [
        {
          id: 'account1@gmail.com',
          email: 'account1@gmail.com',
          displayName: 'Alice',
          isActive: true,
        },
        {
          id: 'account2@gmail.com',
          email: 'account2@gmail.com',
          displayName: 'Bob',
          isActive: true,
        },
      ];

      await fakeBrowser.storage.local.set({ [STORAGE_KEYS.ACCOUNTS]: testAccounts });
      const accounts = await getAccounts();
      expect(accounts).toEqual(testAccounts);
    });
  });

  describe('saveAccount', () => {
    it('adds new account', async () => {
      const newAccount: AccountInfo = {
        id: 'account1@gmail.com',
        email: 'account1@gmail.com',
        displayName: 'Alice',
        isActive: true,
      };

      await saveAccount(newAccount);
      const accounts = await getAccounts();

      expect(accounts).toHaveLength(1);
      expect(accounts[0]).toEqual(newAccount);
    });

    it('updates existing account', async () => {
      const account: AccountInfo = {
        id: 'account1@gmail.com',
        email: 'account1@gmail.com',
        displayName: 'Alice',
        isActive: true,
      };

      await saveAccount(account);

      const updated: AccountInfo = {
        id: 'account1@gmail.com',
        email: 'account1@gmail.com',
        displayName: 'Alice Updated',
        isActive: false,
      };

      await saveAccount(updated);
      const accounts = await getAccounts();

      expect(accounts).toHaveLength(1);
      expect(accounts[0].displayName).toBe('Alice Updated');
      expect(accounts[0].isActive).toBe(false);
    });

    it('preserves other accounts when updating one', async () => {
      const account1: AccountInfo = {
        id: 'account1@gmail.com',
        email: 'account1@gmail.com',
        displayName: 'Alice',
        isActive: true,
      };

      const account2: AccountInfo = {
        id: 'account2@gmail.com',
        email: 'account2@gmail.com',
        displayName: 'Bob',
        isActive: true,
      };

      await saveAccount(account1);
      await saveAccount(account2);

      const updated: AccountInfo = {
        id: 'account1@gmail.com',
        email: 'account1@gmail.com',
        displayName: 'Alice Updated',
        isActive: false,
      };

      await saveAccount(updated);
      const accounts = await getAccounts();

      expect(accounts).toHaveLength(2);
      expect(accounts.find((a) => a.id === 'account2@gmail.com')?.displayName).toBe('Bob');
    });
  });

  describe('removeAccount', () => {
    it('removes account', async () => {
      const account: AccountInfo = {
        id: 'account1@gmail.com',
        email: 'account1@gmail.com',
        displayName: 'Alice',
        isActive: true,
      };

      await saveAccount(account);
      await removeAccount('account1@gmail.com');
      const accounts = await getAccounts();

      expect(accounts).toHaveLength(0);
    });

    it('removes associated messages', async () => {
      const messages: ChatMessage[] = [
        {
          id: 'msg-1',
          accountId: 'account1@gmail.com',
          senderName: 'Alice',
          preview: 'Hello',
          timestamp: 1000,
          isRead: false,
          chatUrl: 'https://chat.google.com/1',
        },
        {
          id: 'msg-2',
          accountId: 'account2@gmail.com',
          senderName: 'Bob',
          preview: 'Hi',
          timestamp: 2000,
          isRead: false,
          chatUrl: 'https://chat.google.com/2',
        },
      ];

      await fakeBrowser.storage.local.set({ [STORAGE_KEYS.MESSAGES]: messages });
      await removeAccount('account1@gmail.com');

      const remaining = await getMessages();
      expect(remaining).toHaveLength(1);
      expect(remaining[0].senderName).toBe('Bob');
    });

    it('preserves other accounts', async () => {
      const account1: AccountInfo = {
        id: 'account1@gmail.com',
        email: 'account1@gmail.com',
        displayName: 'Alice',
        isActive: true,
      };

      const account2: AccountInfo = {
        id: 'account2@gmail.com',
        email: 'account2@gmail.com',
        displayName: 'Bob',
        isActive: true,
      };

      await saveAccount(account1);
      await saveAccount(account2);
      await removeAccount('account1@gmail.com');

      const accounts = await getAccounts();
      expect(accounts).toHaveLength(1);
      expect(accounts[0].displayName).toBe('Bob');
    });
  });

  describe('getSettings', () => {
    it('returns default settings when none stored', async () => {
      const settings = await getSettings();
      expect(settings).toEqual(DEFAULT_SETTINGS);
    });

    it('returns stored settings', async () => {
      const customSettings: ExtensionSettings = {
        notificationsEnabled: false,
        soundEnabled: false,
        bubbleEnabled: true,
        bubblePosition: { x: 100, y: 200 },
      };

      await fakeBrowser.storage.local.set({ [STORAGE_KEYS.SETTINGS]: customSettings });
      const settings = await getSettings();

      expect(settings).toEqual(customSettings);
    });
  });

  describe('updateSettings', () => {
    it('updates partial settings', async () => {
      const initial = await getSettings();
      const updated = await updateSettings({ notificationsEnabled: false });

      expect(updated.notificationsEnabled).toBe(false);
      expect(updated.soundEnabled).toBe(initial.soundEnabled);
    });

    it('returns updated settings object', async () => {
      const result = await updateSettings({ bubblePosition: { x: 50, y: 75 } });

      expect(result.bubblePosition).toEqual({ x: 50, y: 75 });
      expect(result.notificationsEnabled).toBe(DEFAULT_SETTINGS.notificationsEnabled);
    });

    it('persists changes to storage', async () => {
      await updateSettings({ soundEnabled: false });
      const retrieved = await getSettings();

      expect(retrieved.soundEnabled).toBe(false);
    });
  });

  describe('getUnreadCount', () => {
    it('returns 0 when no messages', async () => {
      const count = await getUnreadCount();
      expect(count).toBe(0);
    });

    it('counts only unread messages', async () => {
      const messages: ChatMessage[] = [
        {
          id: 'msg-1',
          accountId: 'account1@gmail.com',
          senderName: 'Alice',
          preview: 'Hello',
          timestamp: 1000,
          isRead: false,
          chatUrl: 'https://chat.google.com/1',
        },
        {
          id: 'msg-2',
          accountId: 'account1@gmail.com',
          senderName: 'Bob',
          preview: 'Hi',
          timestamp: 2000,
          isRead: true,
          chatUrl: 'https://chat.google.com/2',
        },
        {
          id: 'msg-3',
          accountId: 'account1@gmail.com',
          senderName: 'Charlie',
          preview: 'Hey',
          timestamp: 3000,
          isRead: false,
          chatUrl: 'https://chat.google.com/3',
        },
      ];

      await fakeBrowser.storage.local.set({ [STORAGE_KEYS.MESSAGES]: messages });
      const count = await getUnreadCount();

      expect(count).toBe(2);
    });
  });

  describe('getFullState', () => {
    it('returns complete extension state', async () => {
      const messages: ChatMessage[] = [
        {
          id: 'msg-1',
          accountId: 'account1@gmail.com',
          senderName: 'Alice',
          preview: 'Hello',
          timestamp: 1000,
          isRead: false,
          chatUrl: 'https://chat.google.com/1',
        },
      ];

      const accounts: AccountInfo[] = [
        {
          id: 'account1@gmail.com',
          email: 'account1@gmail.com',
          displayName: 'Alice',
          isActive: true,
        },
      ];

      const settings: ExtensionSettings = {
        notificationsEnabled: true,
        soundEnabled: false,
        bubbleEnabled: true,
        bubblePosition: { x: 10, y: 20 },
      };

      await fakeBrowser.storage.local.set({
        [STORAGE_KEYS.MESSAGES]: messages,
        [STORAGE_KEYS.ACCOUNTS]: accounts,
        [STORAGE_KEYS.SETTINGS]: settings,
      });

      const state = await getFullState();

      expect(state.messages).toEqual(messages);
      expect(state.accounts).toEqual(accounts);
      expect(state.settings).toEqual(settings);
      expect(state.unreadCount).toBe(1);
    });

    it('calculates correct unread count in state', async () => {
      const messages: ChatMessage[] = [
        {
          id: 'msg-1',
          accountId: 'account1@gmail.com',
          senderName: 'Alice',
          preview: 'Hello',
          timestamp: 1000,
          isRead: false,
          chatUrl: 'https://chat.google.com/1',
        },
        {
          id: 'msg-2',
          accountId: 'account1@gmail.com',
          senderName: 'Bob',
          preview: 'Hi',
          timestamp: 2000,
          isRead: true,
          chatUrl: 'https://chat.google.com/2',
        },
      ];

      await fakeBrowser.storage.local.set({ [STORAGE_KEYS.MESSAGES]: messages });
      const state = await getFullState();

      expect(state.unreadCount).toBe(1);
    });
  });
});
