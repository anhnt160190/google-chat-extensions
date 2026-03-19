/** Popup CSS following design-guidelines.md */
export const POPUP_CSS = /* css */ `
  :root {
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
    --radius-sm: 8px;
    --radius-full: 9999px;
  }

  @media (prefers-color-scheme: dark) {
    :root {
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
      --success: #81c995;
    }
  }

  * { box-sizing: border-box; margin: 0; padding: 0; }

  body {
    width: 360px;
    min-height: 200px;
    max-height: 480px;
    font-family: "Google Sans Text", "Google Sans", Roboto, system-ui, sans-serif;
    background: var(--surface);
    color: var(--on-surface);
    overflow: hidden;
  }

  #app {
    display: flex;
    flex-direction: column;
    height: 480px;
  }

  /* --- Header --- */
  .header {
    display: flex;
    align-items: center;
    padding: 12px 16px;
    border-bottom: 1px solid var(--outline);
    gap: 8px;
  }

  .header-title {
    font-size: 16px;
    font-weight: 500;
    flex: 1;
  }

  .header-badge {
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
  }

  .header-badge:empty { display: none; }

  /* --- Tabs --- */
  .tabs {
    display: flex;
    border-bottom: 1px solid var(--outline);
  }

  .tab {
    flex: 1;
    padding: 10px;
    text-align: center;
    font-size: 13px;
    font-weight: 500;
    color: var(--on-surface-variant);
    background: transparent;
    border: none;
    border-bottom: 2px solid transparent;
    cursor: pointer;
    transition: all 150ms ease-out;
  }

  .tab:hover { background: var(--surface-container); }
  .tab.active {
    color: var(--primary);
    border-bottom-color: var(--primary);
  }

  /* --- Tab content --- */
  .tab-content {
    flex: 1;
    overflow-y: auto;
    display: none;
  }

  .tab-content.active { display: block; }

  /* --- Message row --- */
  .msg-row {
    display: flex;
    align-items: flex-start;
    gap: 12px;
    padding: 10px 16px;
    cursor: pointer;
    transition: background 150ms;
    position: relative;
  }

  .msg-row:hover { background: var(--surface-container-high); }
  .msg-row.unread { font-weight: 500; }
  .msg-row.unread::before {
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

  .msg-body { flex: 1; min-width: 0; }
  .msg-sender { font-size: 13px; color: var(--on-surface); }
  .msg-preview {
    font-size: 12px;
    color: var(--on-surface-variant);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    font-weight: 400;
  }
  .msg-time {
    font-size: 11px;
    color: var(--on-surface-variant);
    flex-shrink: 0;
    margin-top: 2px;
  }

  /* --- Account section header --- */
  .account-section {
    padding: 8px 16px 4px;
    font-size: 11px;
    font-weight: 500;
    color: var(--on-surface-variant);
    text-transform: uppercase;
    letter-spacing: 0.5px;
    display: flex;
    align-items: center;
    gap: 6px;
  }

  .account-section .dot {
    width: 8px;
    height: 8px;
    border-radius: var(--radius-full);
    background: var(--success);
  }

  .account-section .dot.inactive { background: var(--outline); }

  /* --- Account row --- */
  .account-row {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 10px 16px;
  }

  .account-email {
    flex: 1;
    font-size: 13px;
    color: var(--on-surface);
  }

  .account-status {
    font-size: 11px;
    color: var(--success);
  }

  .account-status.inactive { color: var(--on-surface-variant); }

  .remove-btn {
    border: none;
    background: transparent;
    color: var(--on-surface-variant);
    cursor: pointer;
    font-size: 16px;
    padding: 4px;
    border-radius: var(--radius-sm);
    opacity: 0;
    transition: opacity 150ms;
  }

  .account-row:hover .remove-btn { opacity: 1; }
  .remove-btn:hover { background: var(--surface-container-high); }

  .add-account-btn {
    display: block;
    width: calc(100% - 32px);
    margin: 12px 16px;
    padding: 10px;
    border: 1px solid var(--outline);
    border-radius: var(--radius-sm);
    background: transparent;
    color: var(--primary);
    font-size: 13px;
    font-weight: 500;
    cursor: pointer;
    text-align: center;
    transition: background 150ms;
  }

  .add-account-btn:hover { background: var(--surface-container); }

  /* --- Settings --- */
  .setting-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 12px 16px;
    border-bottom: 1px solid var(--outline);
  }

  .setting-label { font-size: 13px; color: var(--on-surface); }

  .toggle {
    position: relative;
    width: 36px;
    height: 20px;
    appearance: none;
    -webkit-appearance: none;
    background: var(--outline);
    border-radius: var(--radius-full);
    cursor: pointer;
    transition: background 150ms;
    border: none;
  }

  .toggle::after {
    content: "";
    position: absolute;
    top: 2px;
    left: 2px;
    width: 16px;
    height: 16px;
    border-radius: var(--radius-full);
    background: var(--surface);
    transition: transform 150ms;
  }

  .toggle:checked {
    background: var(--primary);
  }

  .toggle:checked::after {
    transform: translateX(16px);
  }

  .reset-btn {
    margin: 12px 16px;
    padding: 8px 16px;
    border: 1px solid var(--outline);
    border-radius: var(--radius-sm);
    background: transparent;
    color: var(--on-surface-variant);
    font-size: 12px;
    cursor: pointer;
  }

  .reset-btn:hover { background: var(--surface-container); }

  /* --- Empty state --- */
  .empty {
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
`;
