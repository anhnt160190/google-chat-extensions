import type { ExtensionState } from '@/utils/types';
import { getFullState } from '@/utils/storage-manager';
import { sendToBackground, onMessage } from '@/utils/message-bus';
import { BUBBLE_CSS } from './bubble-styles';
import { makeDraggable, type DraggableElement } from './bubble-drag-handler';
import { renderPanel, CHAT_ICON_SVG } from './bubble-panel-renderer';

export default defineContentScript({
  matches: ['<all_urls>'],
  excludeMatches: ['*://chat.google.com/*'],
  runAt: 'document_idle',

  async main() {
    console.log('[GG Chat] Bubble content script loaded');

    let state: ExtensionState = {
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
    let isExpanded = false;
    let selectedAccountId: string | null = null;

    // Read initial state directly from storage
    try {
      state = await getFullState();
      console.log('[GG Chat Bubble] State loaded:', state.messages.length, 'msgs,', state.accounts.length, 'accounts, bubble:', state.settings.bubbleEnabled);
    } catch (err) {
      console.error('[GG Chat Bubble] Failed to load state:', err);
    }

    // Don't render if bubble is disabled
    if (!state.settings.bubbleEnabled) {
      console.log('[GG Chat Bubble] Bubble disabled in settings, not rendering');
      return;
    }

    console.log('[GG Chat Bubble] Rendering bubble...');

    // --- Create Shadow DOM host ---
    const host = document.createElement('div');
    host.id = 'gg-chat-bubble-host';
    // Set position via inline style to avoid CSS cascade issues
    host.style.cssText = 'position:fixed !important; bottom:24px !important; right:24px !important; z-index:2147483647 !important; display:block !important; width:56px !important; height:56px !important;';
    const shadow = host.attachShadow({ mode: 'open' });

    // Inject styles
    const style = document.createElement('style');
    style.textContent = BUBBLE_CSS;
    shadow.appendChild(style);

    // --- Build bubble container ---
    const container = document.createElement('div');
    container.style.pointerEvents = 'auto';
    shadow.appendChild(container);

    // Collapsed bubble
    const bubble = document.createElement('div');
    bubble.className = 'bubble';
    bubble.innerHTML = `${CHAT_ICON_SVG}<span class="badge"></span>`;
    bubble.setAttribute('role', 'button');
    bubble.setAttribute('aria-label', 'GG Chat notifications');
    bubble.setAttribute('tabindex', '0');
    container.appendChild(bubble);

    // Expanded panel
    const panel = document.createElement('div');
    panel.className = 'panel';
    panel.hidden = true;
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-label', 'Chat messages');
    container.appendChild(panel);

    // Restore saved position
    if (state.settings.bubblePosition.x >= 0) {
      host.style.left = `${state.settings.bubblePosition.x}px`;
      host.style.top = `${state.settings.bubblePosition.y}px`;
      host.style.right = 'auto';
      host.style.bottom = 'auto';
    }

    // --- Make bubble draggable (drags bubble, moves host element) ---
    const cleanupDrag = makeDraggable(bubble, (x, y) => {
      sendToBackground('UPDATE_SETTINGS', { bubblePosition: { x, y } });
    }, host);

    // --- Update functions ---
    const updateBadge = () => {
      const badge = shadow.querySelector('.badge') as HTMLElement;
      if (badge) {
        const count = state.unreadCount;
        badge.textContent = count > 0 ? (count > 99 ? '99+' : String(count)) : '';
        badge.setAttribute('data-count', String(count));
      }
    };

    const updatePanel = () => {
      if (!isExpanded) return;
      panel.innerHTML = renderPanel(state, selectedAccountId);
    };

    /** Position panel based on bubble's viewport location to avoid off-screen rendering */
    const positionPanel = () => {
      const hostRect = host.getBoundingClientRect();
      const vw = window.innerWidth;

      // Horizontal: open towards the side with more space
      if (hostRect.left + hostRect.width / 2 < vw / 2) {
        // Bubble is on left half — panel opens to the right
        panel.style.left = '0';
        panel.style.right = 'auto';
        panel.style.transformOrigin = 'bottom left';
      } else {
        // Bubble is on right half — panel opens to the left (default)
        panel.style.left = 'auto';
        panel.style.right = '0';
        panel.style.transformOrigin = 'bottom right';
      }
    };

    const togglePanel = () => {
      isExpanded = !isExpanded;
      if (isExpanded) {
        panel.hidden = false;
        panel.classList.remove('closing');
        positionPanel();
        updatePanel();
      } else {
        panel.classList.add('closing');
        setTimeout(() => {
          panel.hidden = true;
          panel.classList.remove('closing');
        }, 200);
      }
    };

    // --- Event delegation ---
    bubble.addEventListener('click', (e) => {
      e.stopPropagation(); // Prevent double-toggle from host handler
      console.log('[GG Chat Bubble] Bubble click event fired');
      const draggable = bubble as DraggableElement;
      if (draggable.__wasDragged?.()) {
        draggable.__resetDrag?.();
        return;
      }
      togglePanel();
    });

    bubble.addEventListener('keydown', (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        togglePanel();
      }
    });

    panel.addEventListener('click', (e: Event) => {
      const target = (e.target as HTMLElement).closest<HTMLElement>('[data-action]');
      if (!target) return;

      const action = target.dataset.action;

      switch (action) {
        case 'close':
          togglePanel();
          break;

        case 'filter-account':
          selectedAccountId = target.dataset.account || null;
          updatePanel();
          break;

        case 'open-message': {
          const url = target.dataset.url;
          const msgId = target.dataset.msgId;
          if (url) window.open(url, '_blank', 'noopener,noreferrer');
          if (msgId) sendToBackground('MESSAGES_READ', { messageIds: [msgId] });
          break;
        }

        case 'open-chat':
          window.open('https://chat.google.com', '_blank', 'noopener,noreferrer');
          break;

        case 'mark-all-read': {
          const unreadIds = state.messages
            .filter((m) => !m.isRead)
            .map((m) => m.id);
          if (unreadIds.length > 0) {
            sendToBackground('MESSAGES_READ', { messageIds: unreadIds });
          }
          break;
        }
      }
    });

    // Close panel on Escape
    document.addEventListener('keydown', (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isExpanded) {
        togglePanel();
      }
    });

    // --- Listen for state updates from background ---
    onMessage<ExtensionState>('STATE_UPDATED', (newState) => {
      state = newState;
      updateBadge();
      updatePanel();

      // Hide bubble if disabled in settings
      if (!state.settings.bubbleEnabled) {
        host.style.display = 'none';
      }
    });

    // --- Initial render ---
    updateBadge();
    document.body.appendChild(host);
  },
});
