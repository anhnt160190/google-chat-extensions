// @vitest-environment node
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { fakeBrowser } from 'wxt/testing';
import {
  sendToBackground,
  sendToTab,
  broadcastToTabs,
  onMessage,
} from '@/utils/message-bus';
import type { RuntimeMessage, MessageType } from '@/utils/types';

vi.stubGlobal('browser', fakeBrowser);

describe('message-bus', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  describe('sendToBackground', () => {
    it('sends message with correct type and payload', async () => {
      // Mock sendMessage to avoid "No listeners" error from fakeBrowser
      const mockSendMessage = vi.fn().mockResolvedValue(undefined);
      fakeBrowser.runtime.sendMessage = mockSendMessage;

      await sendToBackground('NEW_MESSAGES', { accountId: 'test@gmail.com', messages: [] });

      expect(mockSendMessage).toHaveBeenCalledWith({
        type: 'NEW_MESSAGES',
        payload: { accountId: 'test@gmail.com', messages: [] },
      });
    });

    it('handles generic payload types', async () => {
      const mockSendMessage = vi.fn().mockResolvedValue(undefined);
      fakeBrowser.runtime.sendMessage = mockSendMessage;
      const payload = { custom: 'data', nested: { value: 123 } };

      await sendToBackground('GET_STATE', payload);

      expect(mockSendMessage).toHaveBeenCalledWith({
        type: 'GET_STATE',
        payload,
      });
    });
  });

  describe('sendToTab', () => {
    it('sends message to specific tab', async () => {
      // Mock tabs.sendMessage (not implemented in fakeBrowser)
      const mockTabSend = vi.fn().mockResolvedValue(undefined);
      fakeBrowser.tabs.sendMessage = mockTabSend;

      await sendToTab(123, 'STATE_UPDATED', { messages: [] });

      expect(mockTabSend).toHaveBeenCalledWith(123, {
        type: 'STATE_UPDATED',
        payload: { messages: [] },
      });
    });

    it('includes correct tabId', async () => {
      const mockTabSend = vi.fn().mockResolvedValue(undefined);
      fakeBrowser.tabs.sendMessage = mockTabSend;

      await sendToTab(456, 'MESSAGES_READ', { test: 'data' });

      expect(mockTabSend.mock.calls[0][0]).toBe(456);
    });
  });

  describe('broadcastToTabs', () => {
    it('queries all tabs and sends to each', async () => {
      const mockTabs = [
        { id: 1, url: 'https://chat.google.com' },
        { id: 2, url: 'https://example.com' },
      ];

      const mockQuery = vi.fn().mockResolvedValue(mockTabs);
      const mockSend = vi.fn().mockResolvedValue(undefined);
      fakeBrowser.tabs.query = mockQuery;
      fakeBrowser.tabs.sendMessage = mockSend;

      await broadcastToTabs('STATE_UPDATED', { messages: [] });

      expect(mockQuery).toHaveBeenCalledWith({});
      expect(mockSend).toHaveBeenCalledTimes(2);
    });

    it('skips tabs without id', async () => {
      const mockTabs = [
        { id: 1 },
        { id: undefined },
        { id: 3 },
      ];

      const mockQuery = vi.fn().mockResolvedValue(mockTabs);
      const mockSend = vi.fn().mockResolvedValue(undefined);
      fakeBrowser.tabs.query = mockQuery;
      fakeBrowser.tabs.sendMessage = mockSend;

      await broadcastToTabs('STATE_UPDATED', {});

      expect(mockSend).toHaveBeenCalledTimes(2);
    });

    it('handles empty tab list', async () => {
      const mockQuery = vi.fn().mockResolvedValue([]);
      const mockSend = vi.fn();
      fakeBrowser.tabs.query = mockQuery;
      fakeBrowser.tabs.sendMessage = mockSend;

      await broadcastToTabs('STATE_UPDATED', {});

      expect(mockSend).not.toHaveBeenCalled();
    });
  });

  describe('onMessage', () => {
    it('registers listener via addListener', () => {
      const spy = vi.spyOn(fakeBrowser.runtime.onMessage, 'addListener');
      const handler = vi.fn();

      onMessage('NEW_MESSAGES', handler);

      expect(spy).toHaveBeenCalled();
    });

    it('returns cleanup function that removes listener', () => {
      const removeSpy = vi.spyOn(fakeBrowser.runtime.onMessage, 'removeListener');
      const handler = vi.fn();

      const cleanup = onMessage('GET_STATE', handler);
      expect(typeof cleanup).toBe('function');

      cleanup();
      expect(removeSpy).toHaveBeenCalled();
    });

    it('all message types are accepted', () => {
      const types: MessageType[] = [
        'NEW_MESSAGES', 'MESSAGES_READ', 'ACCOUNT_CONNECTED',
        'ACCOUNT_DISCONNECTED', 'GET_STATE', 'UPDATE_SETTINGS', 'STATE_UPDATED',
      ];

      for (const type of types) {
        expect(() => onMessage(type, vi.fn())).not.toThrow();
      }
    });
  });
});
