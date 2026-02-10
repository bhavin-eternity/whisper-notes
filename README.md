# Windows Note App

Local-first Electron + React chat-style note app for private journaling, reminders, and quick file/image capture.

## Features

- Chat-based note experience with multiple chats
- Full-text message search with date filters
- Reminder scheduling and reminder navigation
- Image/file attachment support
- Light/dark themes
- Responsive layout (small/medium/large + fullscreen support)
- Windows installer + portable builds, Linux `.deb` target config

## Tech Stack

- Electron
- React
- Node.js + SQLite (`node:sqlite`)
- Electron Builder

## Requirements

- Node.js 22+ (recommended)
- npm 10+

## Development

```bash
npm ci
npm run start
```

## Verification

```bash
npm run verify
npm test
```

## Build Releases

Windows:

```bash
npm run dist
```

Linux `.deb`:

```bash
npm run dist:linux
```

## Security Notes

- Renderer is sandboxed with `contextIsolation: true`
- IPC API is exposed via preload only
- Navigation/popups/webview attachment are blocked
- Runtime permission requests are denied by default

## Project Status

See `PRODUCTION_READINESS.md` for release checklist and remaining items.

## Contributing

Please read `CONTRIBUTING.md` and `CODE_OF_CONDUCT.md` before opening PRs.

## License

MIT. See `LICENSE`.
