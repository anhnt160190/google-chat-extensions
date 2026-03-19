import type { ExtensionState, ChatMessage, AccountInfo, ExtensionSettings } from '@/utils/types';
import { getFullState } from '@/utils/storage-manager';
import { sendToBackground, onMessage } from '@/utils/message-bus';
import { getInitials, formatRelativeTime, escapeHtml, getLatestPerConversation } from '@/utils/format-helpers';
import { POPUP_CSS } from './popup-styles';

let state: ExtensionState;
let activeTab = 'messages';

async function init() {
  // Inject styles
  const style = document.createElement('style');
  style.textContent = POPUP_CSS;
  document.head.appendChild(style);

  // Read state directly from storage (more reliable than message passing)
  try {
    state = await getFullState();
    console.log('[GG Chat Popup] State loaded:', state.messages.length, 'msgs,', state.accounts.length, 'accounts');
  } catch (err) {
    console.error('[GG Chat Popup] Failed to load state:', err);
    state = emptyState();
  }

  // Listen for real-time state updates from background
  onMessage<ExtensionState>('STATE_UPDATED', (newState) => {
    state = newState;
    render();
  });

  render();
}

function emptyState(): ExtensionState {
  return {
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
}

function render() {
  const app = document.getElementById('app')!;
  app.innerHTML = `
    <div class="header">
      <span class="header-title">GG Chat Extensions</span>
      <span class="header-badge">${state.unreadCount > 0 ? (state.unreadCount > 99 ? '99+' : state.unreadCount) : ''}</span>
    </div>
    <div class="tabs" role="tablist">
      <button class="tab ${activeTab === 'messages' ? 'active' : ''}" role="tab" data-tab="messages">Messages</button>
      <button class="tab ${activeTab === 'accounts' ? 'active' : ''}" role="tab" data-tab="accounts">Accounts</button>
      <button class="tab ${activeTab === 'settings' ? 'active' : ''}" role="tab" data-tab="settings">Settings</button>
    </div>
    <div class="tab-content ${activeTab === 'messages' ? 'active' : ''}" role="tabpanel" data-panel="messages">
      ${renderMessages()}
    </div>
    <div class="tab-content ${activeTab === 'accounts' ? 'active' : ''}" role="tabpanel" data-panel="accounts">
      ${renderAccounts()}
    </div>
    <div class="tab-content ${activeTab === 'settings' ? 'active' : ''}" role="tabpanel" data-panel="settings">
      ${renderSettings()}
    </div>
  `;

  bindEvents();
}

function renderMessages(): string {
  if (state.messages.length === 0) {
    return '<div class="empty"><span>No messages yet</span><span style="font-size:12px">Open chat.google.com to start monitoring</span></div>';
  }

  // Show only the latest message per conversation (group chat shows 1 row)
  const latestMessages = getLatestPerConversation(state.messages)
    .sort((a, b) => b.timestamp - a.timestamp);

  // Group by account for display sections
  const groups = new Map<string, ChatMessage[]>();
  for (const msg of latestMessages) {
    const list = groups.get(msg.accountId) ?? [];
    list.push(msg);
    groups.set(msg.accountId, list);
  }

  let html = '';
  for (const [accountId, msgs] of groups) {
    const account = state.accounts.find((a) => a.id === accountId);
    // Count all unread (not just latest) for the badge
    const allAccountMsgs = state.messages.filter((m) => m.accountId === accountId);
    const unread = allAccountMsgs.filter((m) => !m.isRead).length;
    const label = account?.email?.split('@')[0] || accountId;

    html += `<div class="account-section">
      <span class="dot ${account?.isActive ? '' : 'inactive'}"></span>
      ${escapeHtml(label)} ${unread > 0 ? `(${unread})` : ''}
    </div>`;

    for (const m of msgs.slice(0, 10)) {
      html += `<div class="msg-row ${m.isRead ? '' : 'unread'}" data-action="open-msg" data-url="${escapeHtml(m.chatUrl)}" data-id="${escapeHtml(m.id)}">
        <div class="avatar">${getInitials(m.senderName)}</div>
        <div class="msg-body">
          <div class="msg-sender">${escapeHtml(m.senderName)}</div>
          <div class="msg-preview">${escapeHtml(m.preview)}</div>
        </div>
        <div class="msg-time">${formatRelativeTime(m.timestamp)}</div>
      </div>`;
    }
  }

  return html;
}

function renderAccounts(): string {
  let html = '';
  for (const a of state.accounts) {
    html += `<div class="account-row">
      <div class="avatar">${getInitials(a.displayName || a.email)}</div>
      <span class="account-email">${escapeHtml(a.email)}</span>
      <span class="account-status ${a.isActive ? '' : 'inactive'}">${a.isActive ? 'Active' : 'Inactive'}</span>
      <button class="remove-btn" data-action="remove-account" data-id="${escapeHtml(a.id)}" title="Remove">✕</button>
    </div>`;
  }

  if (state.accounts.length === 0) {
    html += '<div class="empty"><span>No accounts connected</span></div>';
  }

  html += '<button class="add-account-btn" data-action="add-account">Open Google Chat</button>';
  return html;
}

function renderSettings(): string {
  const s = state.settings;
  return `
    <div class="setting-row">
      <span class="setting-label">Desktop notifications</span>
      <input type="checkbox" class="toggle" data-setting="notificationsEnabled" ${s.notificationsEnabled ? 'checked' : ''} />
    </div>
    <div class="setting-row">
      <span class="setting-label">Sound notifications</span>
      <input type="checkbox" class="toggle" data-setting="soundEnabled" ${s.soundEnabled ? 'checked' : ''} />
    </div>
    <div class="setting-row">
      <span class="setting-label">Floating bubble</span>
      <input type="checkbox" class="toggle" data-setting="bubbleEnabled" ${s.bubbleEnabled ? 'checked' : ''} />
    </div>
    <button class="reset-btn" data-action="reset-position">Reset bubble position</button>
    <button class="add-account-btn" data-action="export-logs">Export debug logs</button>
  `;
}

function bindEvents() {
  const app = document.getElementById('app')!;

  // Tab switching
  app.querySelectorAll<HTMLElement>('.tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      activeTab = tab.dataset.tab!;
      render();
    });
  });

  // Message click
  app.querySelectorAll<HTMLElement>('[data-action="open-msg"]').forEach((el) => {
    el.addEventListener('click', () => {
      const url = el.dataset.url;
      const id = el.dataset.id;
      if (url) browser.tabs.create({ url });
      if (id) sendToBackground('MESSAGES_READ', { messageIds: [id] });
    });
  });

  // Remove account
  app.querySelectorAll<HTMLElement>('[data-action="remove-account"]').forEach((el) => {
    el.addEventListener('click', async () => {
      const id = el.dataset.id;
      if (id && confirm(`Remove account ${id}?`)) {
        await sendToBackground('ACCOUNT_DISCONNECTED', { accountId: id });
        const result = await sendToBackground('GET_STATE', null);
        if (result) state = result as ExtensionState;
        render();
      }
    });
  });

  // Add account
  app.querySelector('[data-action="add-account"]')?.addEventListener('click', () => {
    browser.tabs.create({ url: 'https://chat.google.com' });
  });

  // Settings toggles
  app.querySelectorAll<HTMLInputElement>('.toggle').forEach((toggle) => {
    toggle.addEventListener('change', async () => {
      const key = toggle.dataset.setting as keyof ExtensionSettings;
      const update = { [key]: toggle.checked };
      await sendToBackground('UPDATE_SETTINGS', update);
    });
  });

  // Reset position
  app.querySelector('[data-action="reset-position"]')?.addEventListener('click', async () => {
    await sendToBackground('UPDATE_SETTINGS', { bubblePosition: { x: -1, y: -1 } });
  });

  // Export debug logs
  app.querySelector('[data-action="export-logs"]')?.addEventListener('click', () => {
    const debugData = {
      exportedAt: new Date().toISOString(),
      unreadCount: state.unreadCount,
      accounts: state.accounts,
      messages: state.messages,
      settings: state.settings,
    };
    const blob = new Blob([JSON.stringify(debugData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `gg-chat-debug-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  });
}

init();
