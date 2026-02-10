# Production Readiness Checklist

This project is close to production for UX, but should pass this checklist before shipping to users.

## 1. Build and startup gates

- [x] Renderer build succeeds (`npm run build:renderer`)
- [x] Main/preload syntax checks succeed (`npm run check:main`)
- [x] Combined verification script exists (`npm run verify`)

## 2. Electron security baseline

- [x] `contextIsolation: true`
- [x] `sandbox: true`
- [x] `nodeIntegration: false`
- [x] Navigation blocked (`will-navigate`)
- [x] New windows blocked (`setWindowOpenHandler`)
- [x] WebView attach blocked (`will-attach-webview`)
- [x] Runtime permission requests denied (`setPermissionRequestHandler`)
- [x] CSP present in `src/renderer/index.html`

## 3. Runtime stability

- [x] Single-instance lock enabled
- [x] Main-process uncaught exception logging
- [x] Main-process unhandled rejection logging
- [x] Renderer crash logging (`render-process-gone`)
- [x] Unresponsive/responsive window logging

Log file location:

- `%APPDATA%\\<app>\\runtime.log` (actual `app.getPath("userData")/runtime.log`)

## 4. UX/reliability checks (manual)

- [ ] Resize stress test (drag edges quickly 60s, no overlap/no jitter)
- [ ] Fullscreen/windowed toggling 20x (input remains usable)
- [ ] Sidebar behavior at small/medium/large breakpoints
- [ ] Long chat scroll test (thousands of messages, no freezing)
- [ ] Attachment flow test (image/file + reminder)
- [ ] Dark/light theme persistence across restarts

## 5. Release requirements still pending

- [ ] Code signing for Windows installers/executables
- [ ] Auto-update strategy (or explicit manual update process)
- [x] Automated smoke tests for models and repository (`npm test`)
- [x] Dependency vulnerability audit in CI (`npm audit --omit=dev --audit-level=high`)
- [ ] Crash telemetry pipeline (optional, but recommended)

## Suggested release flow

1. `npm ci`
2. `npm run verify`
3. Manual QA checklist (section 4)
4. `npm run dist`
5. Sign artifacts
6. Final install/uninstall smoke test on clean VM
