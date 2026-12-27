# App errors

Crashes, errors and warnings from every Dawgcord app go to `POST /api/v9/app-errors` (`src/api/routes/app-errors.ts`) and are stored as text files, one per report, in `apperrors/<platform>/` next to the server (`APP_ERRORS_DIR` overrides the folder). Admin > App errors lists, filters and deletes them.

| Folder | Sent by |
| --- | --- |
| `apperrors/android/` | The Android app: crashes (written before the process dies and sent on the next start), caught errors and failed calls. |
| `apperrors/ios/` | The iPhone and iPad app. |
| `apperrors/desktop/` | The Electron app's main process (uncaught exceptions, rejected promises, a crashed renderer or GPU process), the native app (Rust panics), and the web app's own reporter when it runs inside either desktop app. Reports that still say `windows`, `macos` or `linux` as their platform are stored here too, with that as the OS, and older reports in those folders are moved here. |
| `apperrors/web/` | `assets/client_patches/90-web-app-error-reporter.js` in browsers: uncaught errors, rejected promises, console errors and failed WebRTC calls. |

Each file starts with the level, platform, app version, device, OS, the signed-in user's ID (when the report came with a token), when it happened and when it arrived, then the message and the details (stack trace and breadcrumbs).

Before a report is stored the server takes out bot, bearer and user tokens, JWTs, `password=`/`token:`-style values, secret query parameters (`token`, `code`, `ticket`, `discord_proxy_ticket`, …), email addresses and public IP addresses (`redactAppErrorText` in `src/api/util/utility/appErrors.ts`). The apps do the same before sending, and the desktop apps also replace the home folder with `~`. Reports are limited to 64 KB, the intake is rate limited, and the desktop apps keep at most 50 unsent reports.
