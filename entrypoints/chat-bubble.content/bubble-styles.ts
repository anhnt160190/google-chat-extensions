/** CSS for the floating chat bubble, injected into Shadow DOM */
export const BUBBLE_CSS = /* css */ `
  :host {
    font-family: "Google Sans Text", "Google Sans", Roboto, system-ui, sans-serif;
    font-size: 14px;
    line-height: 1.4;
    color: var(--on-surface);
  }

  *, *::before, *::after {
    box-sizing: border-box;
    margin: 0;
    padding: 0;
  }

  /* --- Design tokens --- */
  :host {
    --primary: #1a73e8;
    --on-primary: #fff;
    --surface: #fff;
    --surface-dim: #f1f3f4;
    --surface-container: #f8f9fa;
    --surface-container-high: #e8eaed;
    --on-surface: #202124;
    --on-surface-variant: #5f6368;
    --outline: #dadce0;
    --notification: #ea4335;
    --success: #1e8e3e;
    --radius-lg: 16px;
    --radius-full: 9999px;
    --shadow-2: 0 4px 8px rgba(0,0,0,.12), 0 2px 4px rgba(0,0,0,.08);
    --shadow-3: 0 8px 24px rgba(0,0,0,.16), 0 2px 8px rgba(0,0,0,.08);
  }

  @media (prefers-color-scheme: dark) {
    :host {
      --primary: #8ab4f8;
      --on-primary: #062e6f;
      --surface: #202124;
      --surface-dim: #171717;
      --surface-container: #292a2d;
      --surface-container-high: #3c4043;
      --on-surface: #e8eaed;
      --on-surface-variant: #9aa0a6;
      --outline: #5f6368;
      --notification: #ea4335;
      --shadow-2: 0 4px 12px rgba(0,0,0,.5);
      --shadow-3: 0 8px 28px rgba(0,0,0,.6);
    }
  }

  /* --- Bubble (collapsed) --- */
  .bubble {
    pointer-events: auto;
    width: 56px;
    height: 56px;
    border-radius: var(--radius-full);
    background: var(--primary);
    display: flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    box-shadow: var(--shadow-2);
    transition: transform 150ms ease-out, box-shadow 150ms ease-out;
    position: relative;
    user-select: none;
  }

  .bubble:hover {
    transform: scale(1.05);
    box-shadow: var(--shadow-3);
  }

  .bubble-icon {
    width: 28px;
    height: 28px;
    fill: var(--on-primary);
  }

  .badge {
    position: absolute;
    top: -2px;
    right: -2px;
    min-width: 20px;
    height: 20px;
    border-radius: var(--radius-full);
    background: var(--notification);
    color: #fff;
    font-size: 11px;
    font-weight: 700;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 0 5px;
    line-height: 1;
  }

  .badge:empty, .badge[data-count="0"] {
    display: none;
  }

  /* --- Panel (expanded) --- */
  .panel {
    pointer-events: auto;
    width: 360px;
    max-height: 420px;
    background: var(--surface);
    border-radius: var(--radius-lg);
    box-shadow: var(--shadow-3);
    overflow: hidden;
    display: flex;
    flex-direction: column;
    position: absolute;
    bottom: 64px;
    right: 0;
    transform-origin: bottom right;
    animation: panel-in 250ms cubic-bezier(0.2, 0, 0, 1) forwards;
  }

  .panel.closing {
    animation: panel-out 200ms ease-in forwards;
  }

  .panel[hidden] {
    display: none;
  }

  @keyframes panel-in {
    from { opacity: 0; transform: scale(0.9); }
    to { opacity: 1; transform: scale(1); }
  }

  @keyframes panel-out {
    from { opacity: 1; transform: scale(1); }
    to { opacity: 0; transform: scale(0.9); }
  }

  @media (prefers-reduced-motion: reduce) {
    .panel { animation: none; opacity: 1; transform: scale(1); }
    .panel.closing { animation: none; }
  }

  /* --- Panel header --- */
  .panel-header {
    display: flex;
    align-items: center;
    padding: 12px 16px;
    border-bottom: 1px solid var(--outline);
    gap: 8px;
  }

  .panel-title {
    font-size: 16px;
    font-weight: 500;
    color: var(--on-surface);
    flex: 1;
  }

  .close-btn {
    width: 32px;
    height: 32px;
    border: none;
    background: transparent;
    border-radius: var(--radius-full);
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    color: var(--on-surface-variant);
    font-size: 18px;
    transition: background 150ms ease-out;
  }

  .close-btn:hover {
    background: var(--surface-container-high);
  }

  /* --- Account filter tabs --- */
  .account-tabs {
    display: flex;
    gap: 4px;
    padding: 8px 16px;
    border-bottom: 1px solid var(--outline);
    overflow-x: auto;
  }

  .account-tab {
    padding: 4px 12px;
    border-radius: var(--radius-full);
    border: 1px solid var(--outline);
    background: transparent;
    color: var(--on-surface-variant);
    font-size: 12px;
    font-weight: 500;
    cursor: pointer;
    white-space: nowrap;
    transition: all 150ms ease-out;
  }

  .account-tab.active {
    background: var(--primary);
    color: var(--on-primary);
    border-color: var(--primary);
  }

  .account-tab:hover:not(.active) {
    background: var(--surface-container-high);
  }

  /* --- Message list --- */
  .message-list {
    flex: 1;
    overflow-y: auto;
    padding: 4px 0;
  }

  .message-row {
    display: flex;
    align-items: flex-start;
    gap: 12px;
    padding: 10px 16px;
    cursor: pointer;
    transition: background 150ms ease-out;
    position: relative;
  }

  .message-row:hover {
    background: var(--surface-container-high);
  }

  .message-row.unread {
    font-weight: 500;
  }

  .message-row.unread::before {
    content: "";
    position: absolute;
    left: 0;
    top: 8px;
    bottom: 8px;
    width: 3px;
    background: var(--primary);
    border-radius: 0 2px 2px 0;
  }

  .avatar {
    width: 32px;
    height: 32px;
    border-radius: var(--radius-full);
    background: var(--surface-dim);
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 13px;
    font-weight: 500;
    color: var(--on-surface-variant);
    flex-shrink: 0;
  }

  .msg-content {
    flex: 1;
    min-width: 0;
  }

  .msg-sender {
    font-size: 13px;
    color: var(--on-surface);
    line-height: 18px;
  }

  .msg-preview {
    font-size: 12px;
    color: var(--on-surface-variant);
    line-height: 16px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    font-weight: 400;
  }

  .msg-time {
    font-size: 11px;
    color: var(--on-surface-variant);
    white-space: nowrap;
    flex-shrink: 0;
    margin-top: 2px;
  }

  /* --- Panel footer --- */
  .panel-footer {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 8px 16px;
    border-top: 1px solid var(--outline);
  }

  .open-chat-link {
    font-size: 13px;
    color: var(--primary);
    text-decoration: none;
    font-weight: 500;
    cursor: pointer;
  }

  .open-chat-link:hover {
    text-decoration: underline;
  }

  .mark-read-btn {
    font-size: 12px;
    color: var(--on-surface-variant);
    border: none;
    background: transparent;
    cursor: pointer;
    padding: 4px 8px;
    border-radius: 4px;
  }

  .mark-read-btn:hover {
    background: var(--surface-container-high);
  }

  /* --- Empty state --- */
  .empty-state {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    padding: 40px 20px;
    color: var(--on-surface-variant);
    font-size: 14px;
    text-align: center;
    gap: 8px;
  }

  .empty-icon {
    width: 48px;
    height: 48px;
    fill: var(--outline);
  }
`;
