# DocWize changes to the Stirling PDF MIT core

Base: Stirling PDF `main` at commit 2e57d558 (release v3.5.0 line), MIT core only.
Branch: `docwize`. Every change below is ours and sits on top of the MIT licensed code.

## Milestone 1 (started 26 Nov 2026)

- Removed every folder under the Stirling PDF User License from this branch: `app/proprietary`, `app/saas`, `engine`, `frontend/src/editor/{proprietary,desktop,saas,cloud}`, `frontend/src/processor`, plus their Vite tsconfig files. Gradle is forced to the core flavour, so those modules can't come back by accident.
- Added `docwize-build.sh` to build the jar on the box.
- Removed PostHog analytics from the server: the PostHog library, its hardcoded key and host, PostHogService, the metrics interceptor and aggregator that fed it, and the calls in the pipeline code.
- Removed the server update service and the `/update-enable-analytics` endpoint. The analytics, Scarf, update, feedback, desktop-install-slide and mobile-scanner getters are fixed to `false`, so no settings file can switch them back on.
- Removed the "open an outside browser" start-up code. DocWize only shows inside its own window.
- Local only: the server binds to 127.0.0.1 on a random port (`DOCWIZE_PORT` to pin one), ignores proxy headers, and writes the real port to `DOCWIZE_PORT_FILE` for the shell.
- New `LocalSessionGuardFilter`: serves loopback connections only, checks the Host header (DNS rebinding), refuses cross-site Origins, and needs the per-session secret (`DOCWIZE_SESSION_TOKEN`) as a header or as an HttpOnly SameSite=Strict cookie set through `/__docwize/start?t=...`.
- Removed from the screens: PostHog (`posthog-js`, `@posthog/react`, the analytics service and hook), the Scarf tracking pixel, the cookie banner and its script, the "share analytics?" first-run question, the update check, update popup and Software Updates card, the Feedback button and settings page, the login agreement, the "turn on login" admin banner and the login-required banner. The start-up code no longer waits for a login, password change or two-factor setup.
- Deleted the tests and stories that only covered those removed parts.
- Redaction made safe: removed the `/api/v1/security/redact` area endpoint (it painted a box and could leave text readable) from the server and from the screen types; `redact-execute` refuses the cover-only `OVERLAY_ONLY` strategy.
- New `RedactionVerifier`: after every auto-redact and redact-execute save, the saved file is opened again and searched with the same matcher. Any search word or pattern still readable, any text left inside a redacted box, any text left on a wiped page, or any range start or end phrase still present fails the whole request with a plain message and returns no file.
- Known gap: the upstream unit tests `RedactControllerTest` and `RedactControllerMoreTest` still call the removed `/redact` method. The build skips tests; these tests need trimming before the test suite is switched back on.
- Signatures: the saved-signature store no longer probes a server endpoint; saved signatures live only in this computer's browser storage (up to 10). Tool recommendations no longer call a server endpoint.
- Rebrand (start): the app is now called DocWize. The NJ Landman seal replaces the logo mark, favicon, app icons and splash; the wordmark reads "DocWize"; navy, gold, teal and cream from the seal set the accent colours (navy in light mode, teal in dark mode). Page title, manifest, PDF creator and producer metadata, server app name and the English strings now say DocWize. Default Stirling links (terms, privacy, Discord, GitHub) are gone; legal links show only when set.
- English only: the screens ship in UK English (US English as a fallback). The other 40 languages were removed; they still carried the old name and added about 45 MB.
- New "About DocWize and licences" card under Settings, About: maker, offline note, the Stirling PDF MIT notice in full, and the notices for PDFium, PDFBox, POI, pdf.js, EmbedPDF, signature_pad, Logback, Jakarta and JAXB, Noto fonts and the Temurin runtime. The engine licence list now matches the libraries actually in the build (JPDFium 1.3.2, Office Convert 0.5.0 and 124 other version fixes); PostHog and the cookie banner were taken out of the screen list.
- Manual redaction checked too: marks drawn or selected in the viewer are removed on this computer by the PDF engine inside the window. DocWize now remembers each committed area and, before the saved result replaces the file, sends it to the new local endpoint `POST /api/v1/security/verify-redaction` (`RedactionVerifier.pagesWithTextInAreas`). If any text can still be read inside an area, the save is stopped, the file stays as it was and an error names the pages.

## Milestone 2 (started 26 Nov 2026)

- All languages are back (41 more next to UK and US English, 43 in all), on Nico's instruction. `tools/rebrand_locales.py` swaps the old name for DocWize in every language file: only the text values change, never the keys. It also catches the name where it was written out in Tibetan and Malayalam script and one Azerbaijani misspelling, and turns "Stirling PDF Inc." into "NJ Landman". Re-run it after pulling new upstream strings.
- Removed the upstream desktop folder (`frontend/src-tauri`). It is Stirling's own desktop layer, which DocWize must not use; our shell is written from scratch in `shell/`.
- Turned off the per-tool web-search pages (each carried an old-name page title) and removed `og_images` (about 15 MB) and the cloud marketing manifest. Set `DOCWIZE_OG_PAGES=1` to build them again.
- Tool list trimmed to what Nico approved: edit text and images (PDF Text Editor), sign, fill in forms then sign (Form Editor), redact, compress and PDF to Word (Convert). The screens show only these (`DOCWIZE_TOOL_IDS` in `useTranslatedToolRegistry.tsx`), and the server switches every other tool endpoint off (`config/docwize/DocWizeToolScope.java`). Both lists are one place each, so a tool can come back by adding its name.
- Removed Google Drive and OneDrive (pickers, saving, account linking and their settings page), upload to a server, share links and sharing screens. The hooks the file screens still call now always answer "off", and uploading fails with "DocWize keeps your files on this computer only."
- Removed the outside timestamp server code (TimestampController, TSA client, the timestamp step in certificate signing; the app config now offers no timestamp servers) and the Telegram bot (code, settings hook-up and the library).
- Removed the cloud, AI, billing and account-link strings from every language (`tools/prune_cloud_strings.py`), which also removes the leftover "DocWize.com" text. The AI and cloud screens themselves were already gone with the paid folders.
- Analytics beans now always answer "off", even with premium or a settings file switched on.
- Signatures are merged into the page when saved: each one is drawn into the page content and its stamp is removed, so it can no longer be moved or lifted out. A signature turned at an angle is merged too, with its angle taken from the stamp's own appearance; the page content is still never rewritten. Only if the angle is missing from the appearance is the locked stamp kept.
- The jar is now `docwize-<version>-<platform>.jar` (for example `docwize-3.5.0-windows-x64.jar`), and the licence list inside it names the PDFium build that jar actually carries. `docwize-build.sh` first clears screen files left over from earlier builds.
- Tests back on: the two old redaction tests now cover the endpoints that still exist (the cover-only path tests went with the path); new `RedactionVerifierTest` proves the after-save check catches readable text; tests for removed analytics, Telegram and timestamp code were removed or updated to DocWize's fixed behaviour. `docwize-test.sh` runs the server suite with no network at all.
- New desktop shell in `shell/` (Tauri 2, our own code): NJ Landman splash, fixed port 47816, a fresh secret per session, starts the Java server on 127.0.0.1 only, opens the screens when the server is ready, refuses to leave 127.0.0.1, one window at a time, and stops the server and empties `%LOCALAPPDATA%\DocWize\temp` on exit. On Windows the server is tied to the shell with a job object, so it dies with the shell even after a crash.

## Milestone 2 finish (4 Dec 2026)

- Only the six approved tools are left: Edit PDF, Sign, Fill & Sign, Redact, Compress and PDF to Word. The server refuses every other tool with a 403 ("This tool is not part of DocWize"). The list of what was removed is in work/results/m2/REMOVED.md.
- Convert is a single PDF to Word action. Compress offers Light, Medium and Strong and shows the size before and after (PDFBox only, no Ghostscript). Medium is about 200 dpi at JPEG 80%; Strong is about 120 dpi at JPEG 50% (was 150/70 and 72/30, which shrank a 1 MB page with one picture down to 19 KB and 8 KB).
- The editor bar has text, images, undo and save only. Fill & Sign is one screen: fill the fields, then sign with the document still open. Form designing and data export are hidden.
- Save is usable again after the redaction check blocks a save (it already reset; now a test covers it).
- Turned signatures are merged into the page with their angle too.
- The NJ Landman Ligature mark is used where the publisher is meant: the splash hero, the small mark, the MFA QR logo and the tooltip header. App icons are unchanged.
- The fallback start page says DocWize.
- New: installer/docwize.iss, an Inno Setup 6 script for a per-user installer. It needs no admin rights, sets up no file associations, doesn't claim to be the default app, is unsigned, and ships all licence notices.
