import { defineConfig } from 'wxt';

export default defineConfig({
  dev: {
    server: {
      port: 3737,
    },
  },
  manifest: {
    name: 'GG Chat Extensions',
    description: 'Monitor Google Chat across multiple accounts with floating bubble notifications',
    version: '1.0.0',
    permissions: ['storage', 'notifications', 'alarms'],
    host_permissions: ['*://chat.google.com/*'],
    icons: {
      16: '/icon/16.png',
      32: '/icon/32.png',
      48: '/icon/48.png',
      128: '/icon/128.png',
    },
  },
});
