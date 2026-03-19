import type { RuntimeMessage, MessageType } from './types';

/**
 * Send a typed message to the background service worker.
 * Used by content scripts and popup.
 */
export function sendToBackground<T = unknown>(
  type: MessageType,
  payload: T,
): Promise<unknown> {
  return browser.runtime.sendMessage({ type, payload } as RuntimeMessage<T>);
}

/**
 * Send a typed message to a specific tab's content script.
 * Used by the service worker.
 */
export function sendToTab<T = unknown>(
  tabId: number,
  type: MessageType,
  payload: T,
): Promise<unknown> {
  return browser.tabs.sendMessage(tabId, { type, payload } as RuntimeMessage<T>);
}

/**
 * Broadcast a typed message to all tabs.
 * Used by the service worker to notify all bubble content scripts.
 */
export async function broadcastToTabs<T = unknown>(
  type: MessageType,
  payload: T,
): Promise<void> {
  const tabs = await browser.tabs.query({});
  for (const tab of tabs) {
    if (tab.id) {
      // Ignore errors for tabs where content script isn't injected
      browser.tabs.sendMessage(tab.id, { type, payload } as RuntimeMessage<T>).catch(() => {});
    }
  }
}

type MessageHandler<T = unknown> = (
  payload: T,
  sender: browser.runtime.MessageSender,
) => void | Promise<unknown>;

/**
 * Register a handler for a specific message type.
 * Returns a cleanup function to remove the listener.
 */
export function onMessage<T = unknown>(
  type: MessageType,
  handler: MessageHandler<T>,
): () => void {
  const listener = (
    message: RuntimeMessage<T>,
    sender: browser.runtime.MessageSender,
  ): void | Promise<unknown> => {
    if (message.type !== type) return;
    return handler(message.payload, sender);
  };

  browser.runtime.onMessage.addListener(listener);
  return () => browser.runtime.onMessage.removeListener(listener);
}
