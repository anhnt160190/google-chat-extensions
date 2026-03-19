import type { ChatMessage, ExtensionState } from '@/utils/types';
import { getInitials, formatRelativeTime, escapeHtml, getLatestPerConversation } from '@/utils/format-helpers';

/** Chat icon SVG for the bubble */
export const CHAT_ICON_SVG = `<svg class="bubble-icon" viewBox="0 0 24 24"><path d="M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm0 14H6l-2 2V4h16v12z"/></svg>`;

/** Empty state SVG icon */
const EMPTY_ICON_SVG = `<svg class="empty-icon" viewBox="0 0 24 24"><path d="M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm0 14H6l-2 2V4h16v12z"/></svg>`;

/** Render the expanded panel HTML */
export function renderPanel(
  state: ExtensionState,
  selectedAccountId: string | null,
): string {
  const accounts = state.accounts;
  const messages = filterMessages(state.messages, selectedAccountId);

  const accountTabs = renderAccountTabs(accounts, selectedAccountId);
  const messageList =
    messages.length > 0
      ? renderMessageList(messages)
      : renderEmptyState();

  return `
    <div class="panel-header">
      <span class="panel-title">Messages</span>
      <button class="close-btn" data-action="close" title="Close">✕</button>
    </div>
    ${accounts.length > 1 ? `<div class="account-tabs">${accountTabs}</div>` : ''}
    <div class="message-list">${messageList}</div>
    <div class="panel-footer">
      <a class="open-chat-link" data-action="open-chat">Open Google Chat</a>
      <button class="mark-read-btn" data-action="mark-all-read">Mark all read</button>
    </div>
  `;
}

function filterMessages(
  messages: ChatMessage[],
  accountId: string | null,
): ChatMessage[] {
  let filtered = accountId
    ? messages.filter((m) => m.accountId === accountId)
    : messages;
  // Show only the latest message per conversation, sort newest first
  filtered = getLatestPerConversation(filtered)
    .sort((a, b) => b.timestamp - a.timestamp)
    .slice(0, 20);
  return filtered;
}

function renderAccountTabs(
  accounts: { id: string; email: string }[],
  selectedId: string | null,
): string {
  const allTab = `<button class="account-tab ${!selectedId ? 'active' : ''}" data-action="filter-account" data-account="">All</button>`;
  const tabs = accounts
    .map(
      (a) =>
        `<button class="account-tab ${a.id === selectedId ? 'active' : ''}" data-action="filter-account" data-account="${escapeHtml(a.id)}">${escapeHtml(a.email.split('@')[0])}</button>`,
    )
    .join('');
  return allTab + tabs;
}

function renderMessageList(messages: ChatMessage[]): string {
  return messages
    .map(
      (m) => `
    <div class="message-row ${m.isRead ? '' : 'unread'}" data-action="open-message" data-url="${escapeHtml(m.chatUrl)}" data-msg-id="${escapeHtml(m.id)}">
      <div class="avatar">${getInitials(m.senderName)}</div>
      <div class="msg-content">
        <div class="msg-sender">${escapeHtml(m.senderName)}</div>
        <div class="msg-preview">${escapeHtml(m.preview)}</div>
      </div>
      <div class="msg-time">${formatRelativeTime(m.timestamp)}</div>
    </div>
  `,
    )
    .join('');
}

function renderEmptyState(): string {
  return `
    <div class="empty-state">
      ${EMPTY_ICON_SVG}
      <span>No messages yet</span>
    </div>
  `;
}

