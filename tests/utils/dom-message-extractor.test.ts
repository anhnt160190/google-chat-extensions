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
  });
});
