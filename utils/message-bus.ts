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
 * Broadcast a typed message to all content scripts AND extension pages (popup, options).
 * Uses tabs.sendMessage for content scripts and runtime.sendMessage for extension pages.
 */
export async function broadcastToTabs<T = unknown>(
  type: MessageType,
  payload: T,
): Promise<void> {
  const message = { type, payload } as RuntimeMessage<T>;

  const tabs = await browser.tabs.query({});
  const tabPromises = tabs
    .filter((tab) => tab.id)
    .map((tab) => browser.tabs.sendMessage(tab.id!, message).catch(() => {}));

  // Also notify extension pages (popup, options) — runtime.sendMessage
  // only reaches extension contexts, not content scripts, so no duplicates
  const runtimePromise = browser.runtime.sendMessage(message).catch(() => {});

  await Promise.all([...tabPromises, runtimePromise]);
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
