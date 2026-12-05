# DocWize

DocWize is a Windows PDF app that works on your own computer only. It does six jobs: edit text and images, sign, fill in a form and sign it, redact, compress, and convert a PDF to Word. It has no AI model and sends nothing to the internet.

It is a fork of the MIT-licensed core of [Stirling PDF](https://github.com/Stirling-Tools/Stirling-PDF), trimmed down and rebranded. The original Stirling PDF readme is kept as `README-STIRLING-PDF-UPSTREAM.md`, and `CHANGES.md` lists every change from upstream.

## What is different from upstream

- Only the six approved tools are reachable. The server answers every other tool with a 403.
- Local only: the server binds to `127.0.0.1` on its own port, rejects other origins, checks the Host header and needs a fresh secret for each session.
- Analytics, update checks, cloud storage pickers, share links, upload to a server and the timestamp and chat integrations were removed.
- Redaction removes the hidden text. The cover-only "draw a box" path was removed, and every redaction is checked again after saving: the saved file is reopened and searched for anything that should be gone.
- Signatures are merged into the page when saved, so they cannot be lifted out again.
- A small desktop shell written for DocWize (`shell/`, Tauri 2) starts the Java server and shows the screens in its own window.
- A per-user Windows installer script (`installer/docwize.iss`, Inno Setup 6). It needs no admin rights, sets up no file associations and does not ask to become the default PDF app.

## How it was built

Nico Landman built DocWize with Grok Bot. A dedicated DocWize bot did the licence check, the base proof, the stripping of the cloud and tracking code, the six screens and the tests, working from his brief, and he approved each milestone. `CHANGES.md` is the build log.

## Status

- Built and tested on a build computer. There is no public installer, and the installer script produces an unsigned installer.
- Some upstream tests were switched off or pruned along with removed features. See `CHANGES.md`.

## Building

You need Java 25, Node.js and Rust (for the shell). The core build is `./docwize-build.sh`, and the tests are `./docwize-test.sh`. The Gradle wrapper jar was left out of this repository, so run `gradle wrapper` once to recreate it. Set `JAVA_HOME` to your JDK first.

## What is not in this repository

Build output, jars, installers, Docker and integration-test setups from upstream, upstream's environment files, test certificates, and any commercial (non-MIT) Stirling PDF folders. Those folders were already removed from the source tree before this snapshot.

## Licence

MIT, from upstream (Copyright 2025 Stirling PDF Inc.). See `LICENSE` and `LICENSE-NOTES.md`. DocWize's own additions are offered under the same MIT terms unless the author decides otherwise (see the notes).
