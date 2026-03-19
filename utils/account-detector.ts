import type { AccountInfo } from './types';

/**
 * Detect the currently logged-in Google account from the Chat UI.
 * Uses multiple strategies with fallbacks since DOM structure may change.
 */
export function detectAccount(tabId?: number): AccountInfo | null {
  const email = extractEmail();
  if (!email) {
    console.log('[GG Chat] Account detection: no email found');
    return null;
  }

  const displayName = extractDisplayName() || email.split('@')[0];
  const avatarUrl = extractAvatarUrl();

  return {
    id: email,
    email,
    displayName,
    avatarUrl: avatarUrl || undefined,
    tabId,
    isActive: true,
  };
}

/** Try to extract email from various places in the Google Chat UI */
function extractEmail(): string | null {
  // Strategy 1: Look for aria-label containing @ on any element (account avatar, profile button)
  const elementsWithAt = document.querySelectorAll<HTMLElement>('[aria-label*="@"]');
  for (const el of elementsWithAt) {
    const label = el.getAttribute('aria-label') || '';
    const match = label.match(/[\w.+-]+@[\w.-]+\.\w+/);
    if (match) {
      console.log('[GG Chat] Email found via aria-label:', match[0]);
      return match[0];
    }
  }

  // Strategy 2: data-hovercard-id often contains email on Google products
  const hovercards = document.querySelectorAll<HTMLElement>('[data-hovercard-id]');
  for (const el of hovercards) {
    const val = el.getAttribute('data-hovercard-id') || '';
    const match = val.match(/[\w.+-]+@[\w.-]+\.\w+/);
    if (match) {
      console.log('[GG Chat] Email found via data-hovercard-id:', match[0]);
      return match[0];
    }
  }

  // Strategy 3: title attributes
  const elementsWithTitle = document.querySelectorAll<HTMLElement>('[title*="@"]');
  for (const el of elementsWithTitle) {
    const val = el.getAttribute('title') || '';
    const match = val.match(/[\w.+-]+@[\w.-]+\.\w+/);
    if (match) {
      console.log('[GG Chat] Email found via title:', match[0]);
      return match[0];
    }
  }

  // Strategy 4: data-email attribute
  const emailEl = document.querySelector<HTMLElement>('[data-email]');
  if (emailEl) {
    const email = emailEl.getAttribute('data-email');
    if (email) {
      console.log('[GG Chat] Email found via data-email:', email);
      return email;
    }
  }

  // Strategy 5: Extract from URL path (chat.google.com/u/0 = first account)
  const urlMatch = window.location.pathname.match(/\/u\/(\d+)/);
  if (urlMatch) {
    // Can't get email from URL alone, but we know account index
    console.log('[GG Chat] Account index from URL:', urlMatch[1]);
  }

  // Strategy 6: Scan page text for email patterns in specific areas
  // Look in header/toolbar area (typically first ~5 level elements)
  const header = document.querySelector('header, [role="banner"], [role="navigation"]');
  if (header) {
    const text = header.textContent || '';
    const match = text.match(/[\w.+-]+@[\w.-]+\.\w+/);
    if (match) {
      console.log('[GG Chat] Email found in header text:', match[0]);
      return match[0];
    }
  }

  // Strategy 7: If all else fails, create a fallback account based on URL
  // This ensures the extension works even if we can't detect the exact email
  const accountIndex = urlMatch ? urlMatch[1] : '0';
  const fallbackEmail = `account-${accountIndex}@chat.google.com`;
  console.log('[GG Chat] Using fallback account:', fallbackEmail);
  return fallbackEmail;
}

/** Extract display name from the profile area */
function extractDisplayName(): string | null {
  const profileEl = document.querySelector<HTMLElement>(
    '[data-name], [aria-label*="Google Account"]',
  );
  if (profileEl) {
    const name = profileEl.getAttribute('data-name');
    if (name) return name;

    // Try aria-label, extract name part before email
    const label = profileEl.getAttribute('aria-label') || '';
    const nameMatch = label.match(/^([^(]+)/);
    if (nameMatch) return nameMatch[1].trim();
  }
  return null;
}

/** Extract avatar URL from profile image */
function extractAvatarUrl(): string | null {
  const img = document.querySelector<HTMLImageElement>(
    'img[src*="googleusercontent.com/a/"], img[src*="lh3.googleusercontent.com"]',
  );
  return img?.src || null;
}
