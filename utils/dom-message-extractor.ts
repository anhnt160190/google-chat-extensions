import type { ChatMessage } from './types';
import { MESSAGE_PREVIEW_MAX_LENGTH } from './constants';

/**
 * Extract message data from DOM nodes added to Google Chat.
 * Uses resilient selector strategies since Chat's DOM may change.
 */
export function extractMessagesFromMutations(
  mutations: MutationRecord[],
  accountId: string,
  seenIds: Set<string>,
): ChatMessage[] {
  const messages: ChatMessage[] = [];

  for (const mutation of mutations) {
    for (const node of mutation.addedNodes) {
      if (!(node instanceof HTMLElement)) continue;

      // Try to find message containers in the added subtree
      const msgElements = findMessageElements(node);
      for (const el of msgElements) {
        const msg = parseMessageElement(el, accountId);
        if (msg && !seenIds.has(msg.id)) {
          seenIds.add(msg.id);
          messages.push(msg);

          // Cap seen IDs to prevent unbounded memory growth
          if (seenIds.size > 500) {
            const iter = seenIds.values();
            seenIds.delete(iter.next().value!);
          }
        }
      }
    }
  }

  return messages;
}

/**
 * Find elements that look like chat messages.
 * Uses multiple selector strategies for resilience.
 */
function findMessageElements(root: HTMLElement): HTMLElement[] {
  const results: HTMLElement[] = [];

  // Strategy 1: data-message-id attribute (most reliable if present)
  // Check root itself and descendants
  if (root.hasAttribute('data-message-id')) results.push(root);
  const byDataAttr = root.querySelectorAll<HTMLElement>('[data-message-id]');
  results.push(...byDataAttr);
  if (results.length > 0) return results;

  // Strategy 2: role="listitem" inside message list areas
  const listItems = root.querySelectorAll<HTMLElement>('[role="listitem"]');
  for (const item of listItems) {
    // Filter: must contain text content that looks like a message
    if (item.textContent && item.textContent.trim().length > 0) {
      results.push(item);
    }
  }
  if (results.length > 0) return results;

  // Strategy 3: Elements with specific structure (sender + content)
  const candidates = root.querySelectorAll<HTMLElement>(
    '[data-sender-id], [data-member-id]',
  );
  results.push(...candidates);

  return results;
}

/** Parse a single message DOM element into a ChatMessage */
function parseMessageElement(el: HTMLElement, accountId: string): ChatMessage | null {
  try {
    const senderName = extractSenderName(el);
    const preview = extractPreviewText(el);

    // Skip if we can't get meaningful data
    if (!preview || preview.length < 2) return null;

    const timestamp = extractTimestamp(el);
    const chatUrl = window.location.href;

    // Generate a stable ID from content
    const id = generateMessageId(accountId, senderName, preview, timestamp);

    return {
      id,
      accountId,
      senderName: senderName || 'Unknown',
      preview: preview.slice(0, MESSAGE_PREVIEW_MAX_LENGTH),
      timestamp,
      isRead: false,
      chatUrl,
    };
  } catch {
    return null;
  }
}

/** Extract sender name from a message element */
function extractSenderName(el: HTMLElement): string {
  // Check root element attributes first
  const rootName = el.getAttribute('data-sender-name') || el.getAttribute('data-name');
  if (rootName) return rootName;

  // Try common patterns in children
  const selectors = [
    '[data-sender-name]',
    '[data-name]',
    '[data-member-id]',
    'span[data-hovercard-id]',
  ];

  for (const sel of selectors) {
    const found = el.querySelector<HTMLElement>(sel);
    if (found) {
      return (
        found.getAttribute('data-sender-name') ||
        found.getAttribute('data-name') ||
        found.textContent?.trim() ||
        ''
      );
    }
  }

  // Fallback: first child element text that looks like a name (short, no periods)
  const firstText = el.querySelector<HTMLElement>('span, div');
  const text = firstText?.textContent?.trim() || '';
  if (text.length > 0 && text.length < 50 && !text.includes('.')) {
    return text;
  }

  return '';
}

/** Extract message body text */
function extractPreviewText(el: HTMLElement): string {
  // Try specific message body selectors
  const bodySelectors = [
    '[data-message-text]',
    '.message-content',
    '[dir="auto"]',
    '[dir="ltr"]',
  ];

  for (const sel of bodySelectors) {
    const found = el.querySelector<HTMLElement>(sel);
    if (found?.textContent) {
      return found.textContent.trim();
    }
  }

  // Fallback: get full text content, skip first line (likely sender name)
  const fullText = el.textContent?.trim() || '';
  const lines = fullText.split('\n').filter((l) => l.trim().length > 0);
  return lines.length > 1 ? lines.slice(1).join(' ').trim() : fullText;
}

/** Extract timestamp from a message element */
function extractTimestamp(el: HTMLElement): number {
  // Try data attributes
  const timeEl = el.querySelector<HTMLElement>('time, [data-absolute-timestamp]');
  if (timeEl) {
    const ts = timeEl.getAttribute('data-absolute-timestamp');
    if (ts) return parseInt(ts, 10);

    const datetime = timeEl.getAttribute('datetime');
    if (datetime) return new Date(datetime).getTime();
  }

  // Fallback: current time
  return Date.now();
}

/** Generate a stable message ID from content */
function generateMessageId(
  accountId: string,
  sender: string,
  preview: string,
  timestamp: number,
): string {
  // Simple hash from content to detect duplicates
  const raw = `${accountId}:${sender}:${preview}:${Math.floor(timestamp / 60000)}`;
  let hash = 0;
  for (let i = 0; i < raw.length; i++) {
    hash = ((hash << 5) - hash + raw.charCodeAt(i)) | 0;
  }
  return `msg-${Math.abs(hash).toString(36)}`;
}
