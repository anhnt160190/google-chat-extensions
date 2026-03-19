import type {
  ChatMessage,
  AccountInfo,
  ExtensionSettings,
  ExtensionState,
} from './types';
import { STORAGE_KEYS, DEFAULT_SETTINGS, MAX_MESSAGES_PER_ACCOUNT } from './constants';

/** Simple async lock to prevent concurrent read-modify-write races */
const locks = new Map<string, Promise<void>>();
async function withLock<T>(key: string, fn: () => Promise<T>): Promise<T> {
  const prev = locks.get(key) ?? Promise.resolve();
  let resolve: () => void;
  const next = new Promise<void>((r) => { resolve = r; });
  locks.set(key, next);
  await prev;
  try {
    return await fn();
  } finally {
    resolve!();
  }
}

/** Read a value from browser.storage.local */
async function get<T>(key: string, fallback: T): Promise<T> {
  const result = await browser.storage.local.get(key);
  return (result[key] as T) ?? fallback;
}

/** Write a value to browser.storage.local */
async function set(key: string, value: unknown): Promise<void> {
  await browser.storage.local.set({ [key]: value });
}

// --- Messages ---

export async function getMessages(accountId?: string): Promise<ChatMessage[]> {
  const messages = await get<ChatMessage[]>(STORAGE_KEYS.MESSAGES, []);
  if (accountId) {
    return messages.filter((m) => m.accountId === accountId);
  }
  return messages;
}

export function saveMessages(
  accountId: string,
  newMessages: ChatMessage[],
): Promise<void> {
  return withLock(STORAGE_KEYS.MESSAGES, async () => {
    const existing = await get<ChatMessage[]>(STORAGE_KEYS.MESSAGES, []);
    const existingIds = new Set(existing.map((m) => m.id));

    // Add only new messages (dedup by id)
    const toAdd = newMessages.filter((m) => !existingIds.has(m.id));
    const merged = [...toAdd, ...existing];

    // Cap per-account messages
    const accountCounts = new Map<string, number>();
    const capped = merged.filter((m) => {
      const count = accountCounts.get(m.accountId) ?? 0;
      if (count >= MAX_MESSAGES_PER_ACCOUNT) return false;
      accountCounts.set(m.accountId, count + 1);
      return true;
    });

    await set(STORAGE_KEYS.MESSAGES, capped);
  });
}

export function markAsRead(messageIds: string[]): Promise<void> {
  return withLock(STORAGE_KEYS.MESSAGES, async () => {
    const messages = await get<ChatMessage[]>(STORAGE_KEYS.MESSAGES, []);
    const idSet = new Set(messageIds);
    const updated = messages.map((m) =>
      idSet.has(m.id) ? { ...m, isRead: true } : m,
    );
    await set(STORAGE_KEYS.MESSAGES, updated);
  });
}

// --- Accounts ---

export async function getAccounts(): Promise<AccountInfo[]> {
  return get<AccountInfo[]>(STORAGE_KEYS.ACCOUNTS, []);
}

export async function saveAccount(account: AccountInfo): Promise<void> {
  const accounts = await getAccounts();
  const idx = accounts.findIndex((a) => a.id === account.id);
  if (idx >= 0) {
    accounts[idx] = account;
  } else {
    accounts.push(account);
  }
  await set(STORAGE_KEYS.ACCOUNTS, accounts);
}

export async function removeAccount(accountId: string): Promise<void> {
  const accounts = await getAccounts();
  await set(
    STORAGE_KEYS.ACCOUNTS,
    accounts.filter((a) => a.id !== accountId),
  );
  // Also remove messages for this account
  const messages = await get<ChatMessage[]>(STORAGE_KEYS.MESSAGES, []);
  await set(
    STORAGE_KEYS.MESSAGES,
    messages.filter((m) => m.accountId !== accountId),
  );
}

// --- Settings ---

export async function getSettings(): Promise<ExtensionSettings> {
  return get<ExtensionSettings>(STORAGE_KEYS.SETTINGS, DEFAULT_SETTINGS);
}

export async function updateSettings(
  partial: Partial<ExtensionSettings>,
): Promise<ExtensionSettings> {
  const current = await getSettings();
  const updated = { ...current, ...partial };
  await set(STORAGE_KEYS.SETTINGS, updated);
  return updated;
}

// --- Aggregate ---

export async function getUnreadCount(): Promise<number> {
  const messages = await get<ChatMessage[]>(STORAGE_KEYS.MESSAGES, []);
  return messages.filter((m) => !m.isRead).length;
}

export async function getFullState(): Promise<ExtensionState> {
  const [messages, accounts, settings] = await Promise.all([
    getMessages(),
    getAccounts(),
    getSettings(),
  ]);
  const unreadCount = messages.filter((m) => !m.isRead).length;
  return { messages, accounts, settings, unreadCount };
}
