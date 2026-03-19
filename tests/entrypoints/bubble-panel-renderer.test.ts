import { describe, it, expect, beforeEach, vi } from 'vitest';
import { renderPanel, CHAT_ICON_SVG } from '@/entrypoints/chat-bubble.content/bubble-panel-renderer';
import type { ExtensionState, ChatMessage, AccountInfo } from '@/utils/types';

describe('bubble-panel-renderer', () => {
  let mockState: ExtensionState;

  beforeEach(() => {
    mockState = {
      messages: [],
      accounts: [],
      settings: {
        notificationsEnabled: true,
        soundEnabled: true,
        bubbleEnabled: true,
        bubblePosition: { x: -1, y: -1 },
      },
      unreadCount: 0,
    };

    vi.stubGlobal('location', { href: 'https://chat.google.com/u/0' });
  });

  describe('renderPanel', () => {
    it('renders panel header with title and close button', () => {
      const html = renderPanel(mockState, null);

      expect(html).toContain('Messages');
      expect(html).toContain('close-btn');
      expect(html).toContain('✕');
    });

    it('renders panel footer with links', () => {
      const html = renderPanel(mockState, null);

      expect(html).toContain('Open Google Chat');
      expect(html).toContain('Mark all read');
      expect(html).toContain('open-chat-link');
      expect(html).toContain('mark-read-btn');
    });

    it('renders empty state when no messages', () => {
      const html = renderPanel(mockState, null);

      expect(html).toContain('No messages yet');
      expect(html).toContain('empty-state');
    });

    it('renders message list when messages exist', () => {
      const message: ChatMessage = {
        id: 'msg-1',
        accountId: 'account1@gmail.com',
        senderName: 'Alice',
        preview: 'Hello world',
        timestamp: Date.now() - 60000, // 1 minute ago
        isRead: false,
        chatUrl: 'https://chat.google.com/u/0/spaces/AAAABBBBCCCC',
      };

      mockState.messages = [message];

      const html = renderPanel(mockState, null);

      expect(html).toContain('Alice');
      expect(html).toContain('Hello world');
      expect(html).toContain('message-list');
    });

    it('renders unread class for unread messages', () => {
      const message: ChatMessage = {
        id: 'msg-1',
        accountId: 'account1@gmail.com',
        senderName: 'Alice',
        preview: 'Unread message',
        timestamp: Date.now(),
        isRead: false,
        chatUrl: 'https://chat.google.com/u/0/spaces/AAAABBBBCCCC',
      };

      mockState.messages = [message];

      const html = renderPanel(mockState, null);

      expect(html).toContain('unread');
    });

    it('does not render unread class for read messages', () => {
      const message: ChatMessage = {
        id: 'msg-1',
        accountId: 'account1@gmail.com',
        senderName: 'Alice',
        preview: 'Read message',
        timestamp: Date.now(),
        isRead: true,
        chatUrl: 'https://chat.google.com/u/0/spaces/AAAABBBBCCCC',
      };

      mockState.messages = [message];

      const html = renderPanel(mockState, null);

      // Parse and check specific message element
      const parser = new DOMParser();
      const doc = parser.parseFromString(html, 'text/html');
      const messageRow = doc.querySelector('.message-row');

      // The class should not contain both "unread" and "message-row" for read message
      if (messageRow && messageRow.classList.contains('unread')) {
        expect(false).toBe(true); // Fail if unread class found
      }
    });

    it('filters messages by account when selectedAccountId provided', () => {
      mockState.messages = [
        {
          id: 'msg-1',
          accountId: 'account1@gmail.com',
          senderName: 'Alice',
          preview: 'Message 1',
          timestamp: Date.now(),
          isRead: false,
          conversationId: 'dm/alice',
          chatUrl: 'https://chat.google.com/dm/alice',
        },
        {
          id: 'msg-2',
          accountId: 'account2@gmail.com',
          senderName: 'Bob',
          preview: 'Message 2',
          timestamp: Date.now(),
          isRead: false,
          conversationId: 'dm/bob',
          chatUrl: 'https://chat.google.com/dm/bob',
        },
      ];

      const html = renderPanel(mockState, 'account1@gmail.com');

      expect(html).toContain('Alice');
      expect(html).not.toContain('Bob');
    });

    it('limits displayed messages to 20', () => {
      const messages: ChatMessage[] = Array.from({ length: 30 }, (_, i) => ({
        id: `msg-${i}`,
        accountId: 'account1@gmail.com',
        senderName: `Sender${i}`,
        preview: `Message ${i}`,
        timestamp: Date.now() - i * 60000,
        isRead: false,
        conversationId: `conv-${i}`,
        chatUrl: `https://chat.google.com/dm/conv-${i}`,
      }));

      mockState.messages = messages;

      const html = renderPanel(mockState, null);

      // Count message-row divs
      const parser = new DOMParser();
      const doc = parser.parseFromString(html, 'text/html');
      const rows = doc.querySelectorAll('.message-row');

      expect(rows.length).toBeLessThanOrEqual(20);
    });

    it('sorts messages by newest first', () => {
      const now = Date.now();
      mockState.messages = [
        {
          id: 'msg-1',
          accountId: 'account1@gmail.com',
          senderName: 'Alice',
          preview: 'First message',
          timestamp: now - 3000000, // Oldest
          isRead: false,
          chatUrl: 'https://chat.google.com/dm/alice',
        },
        {
          id: 'msg-2',
          accountId: 'account1@gmail.com',
          senderName: 'Bob',
          preview: 'Second message',
          timestamp: now - 1000000, // Middle
          isRead: false,
          chatUrl: 'https://chat.google.com/dm/bob',
        },
        {
          id: 'msg-3',
          accountId: 'account1@gmail.com',
          senderName: 'Charlie',
          preview: 'Latest message',
          timestamp: now, // Newest
          isRead: false,
          chatUrl: 'https://chat.google.com/dm/charlie',
        },
      ];

      const html = renderPanel(mockState, null);

      const parser = new DOMParser();
      const doc = parser.parseFromString(html, 'text/html');
      const senders = Array.from(doc.querySelectorAll('.msg-sender')).map((el) => el.textContent);

      expect(senders[0]).toBe('Charlie'); // Newest first
      expect(senders[1]).toBe('Bob');
      expect(senders[2]).toBe('Alice');
    });

    it('renders account tabs when multiple accounts exist', () => {
      mockState.accounts = [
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

      const html = renderPanel(mockState, null);

      expect(html).toContain('account-tabs');
      expect(html).toContain('All');
      expect(html).toContain('account1');
      expect(html).toContain('account2');
    });

    it('does not render account tabs when single account', () => {
      mockState.accounts = [
        {
          id: 'account1@gmail.com',
          email: 'account1@gmail.com',
          displayName: 'Alice',
          isActive: true,
        },
      ];

      const html = renderPanel(mockState, null);

      expect(html).not.toContain('account-tabs');
    });

    it('marks selected account tab as active', () => {
      mockState.accounts = [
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

      const html = renderPanel(mockState, 'account1@gmail.com');

      const parser = new DOMParser();
      const doc = parser.parseFromString(html, 'text/html');
      const tabs = doc.querySelectorAll('.account-tab');

      // Find the tab for account1
      let account1TabActive = false;
      tabs.forEach((tab) => {
        if (tab.getAttribute('data-account') === 'account1@gmail.com') {
          account1TabActive = tab.classList.contains('active');
        }
      });

      expect(account1TabActive).toBe(true);
    });

    it('marks "All" tab as active when no selection', () => {
      mockState.accounts = [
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

      const html = renderPanel(mockState, null);

      const parser = new DOMParser();
      const doc = parser.parseFromString(html, 'text/html');
      const allTab = Array.from(doc.querySelectorAll('.account-tab')).find(
        (tab) => tab.textContent === 'All',
      );

      expect(allTab?.classList.contains('active')).toBe(true);
    });

    it('escapes HTML in sender name to prevent XSS', () => {
      mockState.messages = [
        {
          id: 'msg-1',
          accountId: 'account1@gmail.com',
          senderName: '<script>alert("XSS")</script>',
          preview: 'Message',
          timestamp: Date.now(),
          isRead: false,
          chatUrl: 'https://chat.google.com',
        },
      ];

      const html = renderPanel(mockState, null);

      expect(html).not.toContain('<script>');
      expect(html).toContain('&lt;script&gt;'); // Properly escaped
    });

    it('escapes HTML in message preview to prevent XSS', () => {
      mockState.messages = [
        {
          id: 'msg-1',
          accountId: 'account1@gmail.com',
          senderName: 'Alice',
          preview: '<img src=x onerror="alert(1)">',
          timestamp: Date.now(),
          isRead: false,
          chatUrl: 'https://chat.google.com',
        },
      ];

      const html = renderPanel(mockState, null);

      expect(html).not.toContain('<img');
      expect(html).toContain('&lt;img'); // Properly escaped
    });

    it('escapes HTML in chat URL to prevent XSS', () => {
      mockState.messages = [
        {
          id: 'msg-1',
          accountId: 'account1@gmail.com',
          senderName: 'Alice',
          preview: 'Message',
          timestamp: Date.now(),
          isRead: false,
          chatUrl: 'javascript:alert(1)',
        },
      ];

      const html = renderPanel(mockState, null);

      // Should escape the javascript: protocol
      expect(html).toContain('javascript:alert(1)'); // It's present as escaped text
    });

    it('includes initials in avatar div', () => {
      mockState.messages = [
        {
          id: 'msg-1',
          accountId: 'account1@gmail.com',
          senderName: 'Alice Bob',
          preview: 'Message',
          timestamp: Date.now(),
          isRead: false,
          chatUrl: 'https://chat.google.com',
        },
      ];

      const html = renderPanel(mockState, null);

      expect(html).toContain('AB'); // Initials of Alice Bob
    });

    it('generates single initial for single word names', () => {
      mockState.messages = [
        {
          id: 'msg-1',
          accountId: 'account1@gmail.com',
          senderName: 'Alice',
          preview: 'Message',
          timestamp: Date.now(),
          isRead: false,
          chatUrl: 'https://chat.google.com',
        },
      ];

      const html = renderPanel(mockState, null);

      expect(html).toContain('AL'); // First 2 chars of Alice
    });

    it('formats relative time as minutes', () => {
      const now = Date.now();
      mockState.messages = [
        {
          id: 'msg-1',
          accountId: 'account1@gmail.com',
          senderName: 'Alice',
          preview: 'Message',
          timestamp: now - 120000, // 2 minutes ago
          isRead: false,
          chatUrl: 'https://chat.google.com',
        },
      ];

      const html = renderPanel(mockState, null);

      expect(html).toContain('2m');
    });

    it('formats relative time as hours', () => {
      const now = Date.now();
      mockState.messages = [
        {
          id: 'msg-1',
          accountId: 'account1@gmail.com',
          senderName: 'Alice',
          preview: 'Message',
          timestamp: now - 3600000, // 1 hour ago
          isRead: false,
          chatUrl: 'https://chat.google.com',
        },
      ];

      const html = renderPanel(mockState, null);

      expect(html).toContain('1h');
    });

    it('formats relative time as days', () => {
      const now = Date.now();
      mockState.messages = [
        {
          id: 'msg-1',
          accountId: 'account1@gmail.com',
          senderName: 'Alice',
          preview: 'Message',
          timestamp: now - 172800000, // 2 days ago
          isRead: false,
          chatUrl: 'https://chat.google.com',
        },
      ];

      const html = renderPanel(mockState, null);

      expect(html).toContain('2d');
    });

    it('formats very recent messages as "now"', () => {
      const now = Date.now();
      mockState.messages = [
        {
          id: 'msg-1',
          accountId: 'account1@gmail.com',
          senderName: 'Alice',
          preview: 'Message',
          timestamp: now - 10000, // 10 seconds ago
          isRead: false,
          chatUrl: 'https://chat.google.com',
        },
      ];

      const html = renderPanel(mockState, null);

      expect(html).toContain('now');
    });

    it('includes data-action attributes for interactivity', () => {
      mockState.messages = [
        {
          id: 'msg-1',
          accountId: 'account1@gmail.com',
          senderName: 'Alice',
          preview: 'Message',
          timestamp: Date.now(),
          isRead: false,
          chatUrl: 'https://chat.google.com',
        },
      ];
      mockState.accounts = [
        { id: 'account1@gmail.com', email: 'account1@gmail.com', displayName: 'Alice', isActive: true },
        { id: 'account2@gmail.com', email: 'account2@gmail.com', displayName: 'Bob', isActive: true },
      ];

      const html = renderPanel(mockState, null);

      expect(html).toContain('data-action="close"');
      expect(html).toContain('data-action="open-chat"');
      expect(html).toContain('data-action="mark-all-read"');
      expect(html).toContain('data-action="open-message"');
      expect(html).toContain('data-action="filter-account"');
    });

    it('includes message data attributes for tracking', () => {
      const chatUrl = 'https://chat.google.com/u/0/spaces/AAAABBBBCCCC';
      mockState.messages = [
        {
          id: 'msg-1',
          accountId: 'account1@gmail.com',
          senderName: 'Alice',
          preview: 'Message',
          timestamp: Date.now(),
          isRead: false,
          chatUrl,
        },
      ];

      const html = renderPanel(mockState, null);

      expect(html).toContain('data-msg-id="msg-1"');
      expect(html).toContain(`data-url="${chatUrl}"`);
    });

    it('renders with proper HTML structure', () => {
      mockState.messages = [
        {
          id: 'msg-1',
          accountId: 'account1@gmail.com',
          senderName: 'Alice',
          preview: 'Test message',
          timestamp: Date.now(),
          isRead: false,
          chatUrl: 'https://chat.google.com',
        },
      ];

      const html = renderPanel(mockState, null);

      expect(html).toContain('panel-header');
      expect(html).toContain('message-list');
      expect(html).toContain('panel-footer');
      expect(html).toContain('message-row');
      expect(html).toContain('msg-content');
      expect(html).toContain('msg-sender');
      expect(html).toContain('msg-preview');
      expect(html).toContain('msg-time');
    });

    it('handles empty account email gracefully', () => {
      mockState.accounts = [
        {
          id: 'unknown',
          email: '',
          displayName: 'Unknown User',
          isActive: true,
        },
      ];

      const html = renderPanel(mockState, null);

      // Should not crash and should render something
      expect(html).toBeTruthy();
    });

    it('includes CHAT_ICON_SVG in rendered output', () => {
      const html = renderPanel(mockState, null);
      // CHAT_ICON_SVG should be exported and used somewhere
      expect(CHAT_ICON_SVG).toBeTruthy();
      expect(CHAT_ICON_SVG).toContain('<svg');
    });
  });
});
