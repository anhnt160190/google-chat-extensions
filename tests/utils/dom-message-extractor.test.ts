import { describe, it, expect } from 'vitest';
import { extractMessagesFromMutations } from '@/utils/dom-message-extractor';

/** Create a fake MutationRecord with proper addedNodes */
function makeMutation(addedNodes: Node[]): MutationRecord {
  const container = document.createElement('div');
  for (const node of addedNodes) container.appendChild(node);

  return {
    type: 'childList',
    addedNodes: container.childNodes,
    removedNodes: document.createElement('div').childNodes,
    previousSibling: null,
    nextSibling: null,
    target: document.body,
    attributeName: null,
    attributeNamespace: null,
    oldValue: null,
  };
}

/** Create a message element matching extractor's selectors */
function createMessageElement(senderName: string, text: string): HTMLElement {
  const el = document.createElement('div');
  el.setAttribute('data-message-id', `msg-${Math.random()}`);
  el.setAttribute('data-sender-name', senderName);
  // The extractor looks for [data-message-text] or [dir="auto"] for body
  const body = document.createElement('div');
  body.setAttribute('data-message-text', '');
  body.textContent = text;
  el.appendChild(body);
  return el;
}

describe('dom-message-extractor', () => {
  describe('extractMessagesFromMutations', () => {
    it('extracts messages with data-message-id and data-sender-name', () => {
      const el = createMessageElement('Alice', 'Hello world from Alice');

      const messages = extractMessagesFromMutations(
        [makeMutation([el])],
        'account@gmail.com',
        new Set(),
      );

      expect(messages.length).toBeGreaterThan(0);
      expect(messages[0].senderName).toBe('Alice');
      expect(messages[0].preview).toContain('Hello world');
      expect(messages[0].accountId).toBe('account@gmail.com');
      expect(messages[0].isRead).toBe(false);
    });

    it('deduplicates messages using seenIds set', () => {
      const el1 = createMessageElement('Alice', 'Same message content here');
      const el2 = createMessageElement('Alice', 'Same message content here');

      const seenIds = new Set<string>();

      const first = extractMessagesFromMutations(
        [makeMutation([el1])],
        'account@gmail.com',
        seenIds,
      );
      const second = extractMessagesFromMutations(
        [makeMutation([el2])],
        'account@gmail.com',
        seenIds,
      );

      expect(first.length).toBeGreaterThan(0);
      expect(second.length).toBe(0); // Deduplicated
    });

    it('ignores non-HTMLElement nodes', () => {
      const textNode = document.createTextNode('just text');

      const messages = extractMessagesFromMutations(
        [makeMutation([textNode])],
        'account@gmail.com',
        new Set(),
      );

      expect(messages.length).toBe(0);
    });

    it('returns empty array for empty mutations', () => {
      const messages = extractMessagesFromMutations(
        [],
        'account@gmail.com',
        new Set(),
      );

      expect(messages).toEqual([]);
    });

    it('returns empty for elements without message structure', () => {
      const emptyDiv = document.createElement('div');

      const messages = extractMessagesFromMutations(
        [makeMutation([emptyDiv])],
        'account@gmail.com',
        new Set(),
      );

      expect(messages.length).toBe(0);
    });

    it('extracts sender name from sibling element in group chats', () => {
      // Group chat structure: sender header is a sibling above the message
      const container = document.createElement('div');
      container.setAttribute('role', 'listitem');

      // Sender header (sibling above message)
      const senderHeader = document.createElement('div');
      const senderSpan = document.createElement('span');
      senderSpan.setAttribute('data-hovercard-id', 'bob@gmail.com');
      senderSpan.textContent = 'Bob';
      senderHeader.appendChild(senderSpan);
      container.appendChild(senderHeader);

      // Message element (no sender info inside)
      const msgEl = document.createElement('div');
      msgEl.setAttribute('data-message-id', 'msg-group-1');
      const body = document.createElement('div');
      body.setAttribute('data-message-text', '');
      body.textContent = 'Hello from group chat';
      msgEl.appendChild(body);
      container.appendChild(msgEl);

      const messages = extractMessagesFromMutations(
        [makeMutation([container])],
        'account@gmail.com',
        new Set(),
      );

      expect(messages.length).toBeGreaterThan(0);
      expect(messages[0].senderName).toBe('Bob');
    });

    it('extracts sender name from parent element in group chats', () => {
      // Alternate group chat structure: sender info in parent's child
      const parent = document.createElement('div');

      // Sender info as a child of the parent
      const senderDiv = document.createElement('div');
      senderDiv.setAttribute('data-sender-name', 'Carol');
      parent.appendChild(senderDiv);

      // Message element
      const msgEl = document.createElement('div');
      msgEl.setAttribute('data-message-id', 'msg-group-2');
      const body = document.createElement('div');
      body.setAttribute('data-message-text', '');
      body.textContent = 'Message in group conversation';
      msgEl.appendChild(body);
      parent.appendChild(msgEl);

      const messages = extractMessagesFromMutations(
        [makeMutation([parent])],
        'account@gmail.com',
        new Set(),
      );

      expect(messages.length).toBeGreaterThan(0);
      expect(messages[0].senderName).toBe('Carol');
    });

    it('skips other messages when searching siblings for sender', () => {
      // Multiple messages under same sender header
      const container = document.createElement('div');

      const senderHeader = document.createElement('div');
      const senderSpan = document.createElement('span');
      senderSpan.setAttribute('data-hovercard-id', 'dave@gmail.com');
      senderSpan.textContent = 'Dave';
      senderHeader.appendChild(senderSpan);
      container.appendChild(senderHeader);

      // First message
      const msg1 = document.createElement('div');
      msg1.setAttribute('data-message-id', 'msg-g-1');
      const body1 = document.createElement('div');
      body1.setAttribute('data-message-text', '');
      body1.textContent = 'First message from Dave';
      msg1.appendChild(body1);
      container.appendChild(msg1);

      // Second message (should still find Dave as sender)
      const msg2 = document.createElement('div');
      msg2.setAttribute('data-message-id', 'msg-g-2');
      const body2 = document.createElement('div');
      body2.setAttribute('data-message-text', '');
      body2.textContent = 'Second message from Dave';
      msg2.appendChild(body2);
      container.appendChild(msg2);

      const messages = extractMessagesFromMutations(
        [makeMutation([container])],
        'account@gmail.com',
        new Set(),
      );

      expect(messages.length).toBe(2);
      expect(messages[0].senderName).toBe('Dave');
      expect(messages[1].senderName).toBe('Dave');
    });
  });
});
