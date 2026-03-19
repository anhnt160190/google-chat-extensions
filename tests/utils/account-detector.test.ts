import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { detectAccount } from '@/utils/account-detector';

describe('account-detector', () => {
  // Clean up body between tests to avoid DOM leakage
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  afterEach(() => {
    document.body.innerHTML = '';
  });

  describe('detectAccount', () => {
    it('detects email from aria-label containing @', () => {
      const btn = document.createElement('button');
      btn.setAttribute('aria-label', 'Google Account: user@gmail.com');
      document.body.appendChild(btn);

      const account = detectAccount();
      expect(account).not.toBeNull();
      expect(account!.email).toBe('user@gmail.com');
    });

    it('detects email from data-hovercard-id', () => {
      const el = document.createElement('div');
      el.setAttribute('data-hovercard-id', 'test@example.com');
      document.body.appendChild(el);

      const account = detectAccount();
      expect(account!.email).toBe('test@example.com');
    });

    it('detects email from title attribute', () => {
      const el = document.createElement('div');
      el.setAttribute('title', 'Contact: hello@domain.com');
      document.body.appendChild(el);

      const account = detectAccount();
      expect(account!.email).toBe('hello@domain.com');
    });

    it('detects email from data-email attribute', () => {
      const el = document.createElement('div');
      el.setAttribute('data-email', 'user@company.com');
      document.body.appendChild(el);

      const account = detectAccount();
      expect(account!.email).toBe('user@company.com');
    });

    it('falls back to URL-based account when no email found', () => {
      // No elements with email — should use fallback
      const account = detectAccount();
      expect(account).not.toBeNull();
      expect(account!.email).toMatch(/^account-\d+@chat\.google\.com$/);
    });

    it('sets isActive to true', () => {
      const account = detectAccount();
      expect(account!.isActive).toBe(true);
    });

    it('sets tabId from parameter', () => {
      const account = detectAccount(42);
      expect(account!.tabId).toBe(42);
    });

    it('extracts display name from email when no name available', () => {
      const btn = document.createElement('button');
      btn.setAttribute('aria-label', 'john.doe@gmail.com');
      document.body.appendChild(btn);

      const account = detectAccount();
      expect(account!.displayName).toBe('john.doe');
    });

    it('detects avatar from googleusercontent image', () => {
      const btn = document.createElement('button');
      btn.setAttribute('aria-label', 'user@gmail.com');
      document.body.appendChild(btn);

      const img = document.createElement('img');
      img.src = 'https://lh3.googleusercontent.com/a/avatar123';
      document.body.appendChild(img);

      const account = detectAccount();
      expect(account!.avatarUrl).toContain('googleusercontent.com');
    });

    it('returns undefined avatarUrl when no google avatar found', () => {
      const account = detectAccount();
      expect(account!.avatarUrl).toBeUndefined();
    });
  });
});
