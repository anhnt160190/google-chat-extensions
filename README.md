# GG Chat Extensions

Monitor Google Chat across multiple accounts with floating bubble notifications.

## Overview

A Chrome MV3 extension that keeps you connected to Google Chat messages across all your accounts. Displays unread message badges and expandable chat bubbles on any webpage—never miss an important message.

**Key Features:**
- Monitor multiple Google Chat accounts simultaneously
- Floating bubble notifications on all web pages
- Real-time message detection and badge updates
- Account management from popup UI
- Persistent storage of user preferences

## Quick Start

### Prerequisites
- Node.js 18+
- pnpm 10.30+
- Chrome browser

### Development
```bash
# Install dependencies
pnpm install

# Start dev server
pnpm dev

# Load extension in Chrome
# Visit chrome://extensions → Enable "Developer mode" → Load unpacked → Select .output/chrome-mv3
```

### Building
```bash
# Build for Chrome
pnpm build

# Build for Firefox
pnpm build:firefox

# Create distribution zip
pnpm zip
```

## Testing
```bash
# Run tests
pnpm test

# Watch mode
pnpm test:watch
```

## Architecture

### Core Components

**Service Worker** (`entrypoints/background.ts`)
- Message routing between content scripts and popup
- Notification badge management
- Storage synchronization

**Content Script** (`entrypoints/chat-monitor.content.ts`)
- Monitors chat.google.com for new messages
- Uses MutationObserver for real-time detection
- Sends messages to service worker

**Floating Bubble** (`entrypoints/chat-bubble.content/`)
- Injected Shadow DOM on all pages
- Displays unread badge and expandable panel
- Drag-to-move functionality

**Popup UI** (`entrypoints/popup/`)
- Messages, accounts, and settings tabs
- Account management interface

### Utilities

- `storage-manager.ts` - Chrome storage API wrapper
- `message-bus.ts` - Inter-process communication
- `types.ts` - Shared TypeScript interfaces
- `format-helpers.ts` - Text/time formatting
- `dom-message-extractor.ts` - DOM parsing for messages
- `account-detector.ts` - Multi-account detection

## Tech Stack
- **Framework:** WXT (Chrome extension framework)
- **Language:** TypeScript
- **Testing:** Vitest
- **UI:** Vanilla HTML/CSS, Shadow DOM
- **APIs:** Chrome MV3 (storage, notifications, alarms)

## Development Commands
| Command | Purpose |
|---------|---------|
| `pnpm dev` | Start dev server with hot reload |
| `pnpm build` | Build extension distribution |
| `pnpm test` | Run test suite |
| `pnpm compile` | Type check without emit |
| `pnpm lint` | Check code style |
| `pnpm format` | Auto-format code |

## File Structure
```
src/
├── entrypoints/
│   ├── background.ts          # Service worker
│   ├── chat-monitor.content.ts     # Content script for chat.google.com
│   ├── chat-bubble.content/   # Floating bubble components
│   └── popup/                 # Extension popup UI
├── utils/                     # Shared utilities and helpers
└── tests/                     # Unit test suite (97 tests passing)
```

## Documentation
- [System Architecture](./docs/system-architecture.md) - Detailed extension architecture
- [Code Standards](./docs/code-standards.md) - Development guidelines
- [Codebase Summary](./docs/codebase-summary.md) - Project structure overview

## License
ISC
