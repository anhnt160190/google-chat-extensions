/** Get initials from a name (max 2 chars) */
export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
}

/** Format timestamp as relative time (e.g., "2m", "1h", "3d") */
export function formatRelativeTime(timestamp: number): string {
  const diff = Date.now() - timestamp;
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'now';
  if (mins < 60) return `${mins}m`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.floor(hours / 24);
  return `${days}d`;
}

/** Escape HTML to prevent XSS */
export function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Deduplicate messages by conversation, keeping only the latest per conversation.
 * Uses conversationId if available, falls back to chatUrl.
 */
export function getLatestPerConversation<T extends { conversationId?: string; chatUrl: string; timestamp: number }>(
  messages: T[],
): T[] {
  const byConversation = new Map<string, T>();
  for (const msg of messages) {
    const key = msg.conversationId || msg.chatUrl;
    const existing = byConversation.get(key);
    if (!existing || msg.timestamp > existing.timestamp) {
      byConversation.set(key, msg);
    }
  }
  return [...byConversation.values()];
}
