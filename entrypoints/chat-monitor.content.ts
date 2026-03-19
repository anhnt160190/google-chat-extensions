import { detectAccount } from '@/utils/account-detector';
import { extractMessagesFromMutations } from '@/utils/dom-message-extractor';

export default defineContentScript({
  matches: ['*://chat.google.com/*'],
  runAt: 'document_idle',

  main() {
    console.log('[GG Chat] Chat monitor content script loaded');

    const seenIds = new Set<string>();
    let debounceTimer: ReturnType<typeof setTimeout> | null = null;
    let pendingMutations: MutationRecord[] = [];

    // Detect and register account
    const registerAccount = async () => {
      const account = detectAccount();
      if (account) {
        console.log('[GG Chat] Account detected:', account.email);
        try {
          const response = await browser.runtime.sendMessage({
            type: 'ACCOUNT_CONNECTED',
            payload: { account },
          });
          console.log('[GG Chat] ACCOUNT_CONNECTED sent, response:', response);
        } catch (err) {
          console.error('[GG Chat] Failed to send ACCOUNT_CONNECTED:', err);
        }
      } else {
        console.log('[GG Chat] No account detected, retrying in 3s...');
        setTimeout(registerAccount, 3000);
      }
    };

    // Start account detection after a short delay for SPA to render
    setTimeout(registerAccount, 1500);

    // MutationObserver callback — debounced to batch rapid DOM changes
    const handleMutations = (mutations: MutationRecord[]) => {
      pendingMutations.push(...mutations);

      if (debounceTimer) clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        processPendingMutations();
      }, 300);
    };

    const processPendingMutations = async () => {
      if (pendingMutations.length === 0) return;

      const account = detectAccount();
      const accountId = account?.email || 'unknown';

      const messages = extractMessagesFromMutations(
        pendingMutations,
        accountId,
        seenIds,
      );
      pendingMutations = [];

      if (messages.length > 0) {
        console.log(`[GG Chat] Detected ${messages.length} new message(s)`);
        try {
          await browser.runtime.sendMessage({
            type: 'NEW_MESSAGES',
            payload: { accountId, messages },
          });
          console.log('[GG Chat] NEW_MESSAGES sent successfully');
        } catch (err) {
          console.error('[GG Chat] Failed to send NEW_MESSAGES:', err);
        }
      }
    };

    // Start observing DOM for new messages
    const observer = new MutationObserver(handleMutations);
    observer.observe(document.body, {
      childList: true,
      subtree: true,
    });

    console.log('[GG Chat] MutationObserver started');
  },
});
