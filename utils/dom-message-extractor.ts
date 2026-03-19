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
  if (root.hasAttribute('data-message-id')) results.push(root);
  const byDataAttr = root.querySelectorAll<HTMLElement>('[data-message-id]');
  results.push(...byDataAttr);
  if (results.length > 0) return results;

  // Strategy 2: role="listitem" inside message list areas
  const listItems = root.querySelectorAll<HTMLElement>('[role="listitem"]');
  for (const item of listItems) {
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
    // Debug: log DOM structure to help identify correct selectors
    logElementStructure(el);

    const senderName = extractSenderName(el);
    let preview = extractPreviewText(el);

    // If preview is identical to sender name, try to extract a deeper preview
    // This happens when sidebar items are captured (name shown as both sender & body)
    if (preview === senderName) {
      preview = extractDeepPreview(el, senderName);
    }

    // Skip if we can't get meaningful data
    if (!preview || preview.length < 2) return null;

    const timestamp = extractTimestamp(el);
    const chatUrl = window.location.href;
    const conversationId = extractConversationId(el);

    // Generate a stable ID from content
    const id = generateMessageId(accountId, senderName, preview, timestamp);

    return {
      id,
      accountId,
      conversationId,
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

/** Selectors that typically contain sender name info in Google Chat */
const SENDER_SELECTORS = [
  '[data-sender-name]',
  '[data-name]',
  '[data-member-id]',
  'span[data-hovercard-id]',
];

/** Extract name text from a matched sender element */
function readNameFromElement(el: HTMLElement): string {
  return (
    el.getAttribute('data-sender-name') ||
    el.getAttribute('data-name') ||
    el.textContent?.trim() ||
    ''
  );
}

/** Extract sender name from a message element */
function extractSenderName(el: HTMLElement): string {
  // Check root element attributes first
  const rootName = el.getAttribute('data-sender-name') || el.getAttribute('data-name');
  if (rootName) return rootName;

  // Try aria-label parsing: "Message from [Name]: ..." or "[Name]: ..."
  const ariaName = extractNameFromAriaLabel(el);
  if (ariaName) return ariaName;

  // Try common patterns in children
  for (const sel of SENDER_SELECTORS) {
    const found = el.querySelector<HTMLElement>(sel);
    if (found) {
      const name = readNameFromElement(found);
      if (name) return name;
    }
  }

  // Try data-tooltip or title attributes on child elements
  const tooltipName = extractNameFromTooltip(el);
  if (tooltipName) return tooltipName;

  // Try avatar image alt text (avatars often have name as alt)
  const avatarName = extractNameFromAvatar(el);
  if (avatarName) return avatarName;

  // Google Chat group conversations: sender name in sibling/parent elements
  const siblingName = extractSenderFromSiblings(el);
  if (siblingName) return siblingName;

  const parentName = extractSenderFromParent(el);
  if (parentName) return parentName;

  // Fallback: first child element text that looks like a name (short, no periods)
  const firstText = el.querySelector<HTMLElement>('span, div');
  const text = firstText?.textContent?.trim() || '';
  if (text.length > 0 && text.length < 50 && !text.includes('.')) {
    return text;
  }

  return '';
}

/** Extract name from aria-label like "Message from John: Hello" */
function extractNameFromAriaLabel(el: HTMLElement): string {
  // Check element itself and ancestors (up to 3 levels)
  let current: HTMLElement | null = el;
  for (let i = 0; i < 4 && current; i++) {
    const label = current.getAttribute('aria-label') || '';
    if (label) {
      // Pattern: "Message from [Name]: ..."
      const fromMatch = label.match(/(?:Message from|Tin nhắn từ)\s+([^:]+)/i);
      if (fromMatch) return fromMatch[1].trim();

      // Pattern: "[Name], [time]" (conversation list items)
      const nameTimeMatch = label.match(/^([^,]+),\s*\d/);
      if (nameTimeMatch && nameTimeMatch[1].length < 50) return nameTimeMatch[1].trim();
    }
    current = current.parentElement;
  }
  return '';
}

/** Extract name from data-tooltip or title on child elements */
function extractNameFromTooltip(el: HTMLElement): string {
  const tooltipEl = el.querySelector<HTMLElement>('[data-tooltip], [title]');
  if (tooltipEl) {
    const tooltip = tooltipEl.getAttribute('data-tooltip') || tooltipEl.getAttribute('title') || '';
    // Skip if it looks like a timestamp or action rather than a name
    if (tooltip && tooltip.length < 50 && !tooltip.match(/^\d|click|open|close/i)) {
      return tooltip;
    }
  }
  return '';
}

/** Extract name from avatar image alt text */
function extractNameFromAvatar(el: HTMLElement): string {
  const img = el.querySelector<HTMLImageElement>('img[alt]');
  if (img) {
    const alt = img.alt.trim();
    // Skip generic alts
    if (alt && alt.length < 50 && !alt.match(/^(avatar|photo|profile|image)/i)) {
      return alt;
    }
  }
  return '';
}

/**
 * Look at previous sibling elements to find sender name.
 * In group chats, messages from the same sender are grouped under a header.
 */
function extractSenderFromSiblings(el: HTMLElement): string {
  let sibling = el.previousElementSibling as HTMLElement | null;
  let checked = 0;

  while (sibling && checked < 5) {
    if (sibling.hasAttribute('data-message-id')) {
      sibling = sibling.previousElementSibling as HTMLElement | null;
      checked++;
      continue;
    }

    const directName =
      sibling.getAttribute('data-sender-name') || sibling.getAttribute('data-name');
    if (directName) return directName;

    // Check aria-label on sibling
    const ariaName = extractNameFromAriaLabel(sibling);
    if (ariaName) return ariaName;

    for (const sel of SENDER_SELECTORS) {
      const found = sibling.querySelector<HTMLElement>(sel);
      if (found) {
        const name = readNameFromElement(found);
        if (name) return name;
      }
    }

    sibling = sibling.previousElementSibling as HTMLElement | null;
    checked++;
  }

  return '';
}

/** Look at parent element for sender info */
function extractSenderFromParent(el: HTMLElement): string {
  const parent = el.parentElement;
  if (!parent) return '';

  const parentName =
    parent.getAttribute('data-sender-name') || parent.getAttribute('data-name');
  if (parentName) return parentName;

  // Check aria-label on parent
  const ariaName = extractNameFromAriaLabel(parent);
  if (ariaName) return ariaName;

  for (const child of parent.children) {
    if (child === el || child.hasAttribute('data-message-id')) continue;
    const htmlChild = child as HTMLElement;
    for (const sel of SENDER_SELECTORS) {
      const found = htmlChild.querySelector<HTMLElement>(sel);
      if (found) {
        const name = readNameFromElement(found);
        if (name) return name;
      }
    }
  }

  return '';
}

/**
 * Extract a conversation identifier from DOM context.
 * Uses URL path, data attributes, or ancestor links to identify the conversation.
 */
function extractConversationId(el: HTMLElement): string {
  // Strategy 1: data attributes on element or ancestors for conversation/thread ID
  let current: HTMLElement | null = el;
  for (let i = 0; i < 6 && current; i++) {
    const topicId = current.getAttribute('data-topic-id')
      || current.getAttribute('data-thread-id')
      || current.getAttribute('data-conversation-id')
      || current.getAttribute('data-group-id')
      || current.getAttribute('data-space-id');
    if (topicId) return topicId;
    current = current.parentElement;
  }

  // Strategy 2: closest ancestor link pointing to a specific conversation
  const link = el.closest<HTMLAnchorElement>('a[href*="/dm/"], a[href*="/room/"]');
  if (link) {
    const match = link.href.match(/\/(dm|room)\/([^/?#]+)/);
    if (match) return `${match[1]}/${match[2]}`;
  }

  // Strategy 3: extract from current URL path
  const urlPath = window.location.pathname;
  const pathMatch = urlPath.match(/\/(dm|room)\/([^/?#]+)/);
  if (pathMatch) return `${pathMatch[1]}/${pathMatch[2]}`;

  // Strategy 4: use element's unique attributes
  const elId = el.getAttribute('data-message-id') || el.getAttribute('id') || '';
  if (elId) return `msg-context-${elId}`;

  // Strategy 5: use element text content hash to differentiate
  // sidebar conversation items on the same page (each has different name/text)
  const textContent = el.textContent?.trim().slice(0, 100) || '';
  const textHash = simpleHash(textContent);
  return `page-${urlPath}-${textHash}`;
}

/** Simple string hash for generating stable conversation IDs */
function simpleHash(str: string): string {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = ((hash << 5) - hash + str.charCodeAt(i)) | 0;
  }
  return Math.abs(hash).toString(36);
}

/**
 * Try to extract a deeper preview when the initial preview matches the sender name.
 * This happens with sidebar conversation items where the name is the only text.
 */
function extractDeepPreview(el: HTMLElement, senderName: string): string {
  // Try to find text content that differs from the sender name
  const allText = el.textContent?.trim() || '';
  const remaining = allText.replace(senderName, '').trim();
  if (remaining.length >= 2) return remaining;

  // Check child elements for different text
  for (const child of el.querySelectorAll<HTMLElement>('span, div, p')) {
    const text = child.textContent?.trim() || '';
    if (text.length >= 2 && text !== senderName) return text;
  }

  // Use sender name as preview (conversation name is the best we have)
  return senderName;
}

/** Extract message body text */
function extractPreviewText(el: HTMLElement): string {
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
  const timeEl = el.querySelector<HTMLElement>('time, [data-absolute-timestamp]');
  if (timeEl) {
    const ts = timeEl.getAttribute('data-absolute-timestamp');
    if (ts) return parseInt(ts, 10);

    const datetime = timeEl.getAttribute('datetime');
    if (datetime) return new Date(datetime).getTime();
  }

  return Date.now();
}

/** Generate a stable message ID from content */
function generateMessageId(
  accountId: string,
  sender: string,
  preview: string,
  timestamp: number,
): string {
  const raw = `${accountId}:${sender}:${preview}:${Math.floor(timestamp / 60000)}`;
  let hash = 0;
  for (let i = 0; i < raw.length; i++) {
    hash = ((hash << 5) - hash + raw.charCodeAt(i)) | 0;
  }
  return `msg-${Math.abs(hash).toString(36)}`;
}

/**
 * Debug: log DOM structure of captured elements.
 * Check Chrome DevTools console on chat.google.com for output.
 * Remove once DOM selectors are verified.
 */
function logElementStructure(el: HTMLElement): void {
  try {
    const attrs: Record<string, string> = {};
    for (const attr of el.attributes) {
      attrs[attr.name] = attr.value.slice(0, 100);
    }
    const childTags = Array.from(el.children).slice(0, 5).map((c) => {
      const childAttrs: string[] = [];
      for (const a of (c as HTMLElement).attributes) {
        childAttrs.push(`${a.name}="${a.value.slice(0, 50)}"`);
      }
      return `<${c.tagName.toLowerCase()} ${childAttrs.join(' ')}>`;
    });

    console.log('[GG Chat DEBUG] Message element:', {
      tag: el.tagName.toLowerCase(),
      attrs,
      childTags,
      textPreview: el.textContent?.slice(0, 200),
      ariaLabel: el.getAttribute('aria-label'),
      parentTag: el.parentElement?.tagName.toLowerCase(),
      parentAriaLabel: el.parentElement?.getAttribute('aria-label'),
    });
  } catch {
    // Ignore logging errors
  }
}
