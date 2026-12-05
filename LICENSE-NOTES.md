# Licence notes (DocWize)

## Upstream licence

DocWize is built on the MIT-licensed core of Stirling PDF (Copyright 2025 Stirling PDF Inc.). The `LICENSE` file is upstream's file. It carves out commercial licences for certain folders (`app/proprietary`, `app/saas`, `engine`, and several folders under `frontend/src`). None of those folders are present in this snapshot, which was checked on 5 December 2026. Keep it that way, and do not copy files from those upstream folders into this repository.

The MIT licence requires the copyright notice and licence text to stay with copies, so keep `LICENSE`.

## DocWize's own code

The desktop shell (`shell/`), the DocWize server filters and the rebranded screens carry "written for DocWize by NJ Landman" notes, some marked MIT. NICO TO CONFIRM: whether your own additions should be MIT (the default assumed here, because they sit inside an MIT project) or something stricter.

## Name and logos

The Stirling PDF name and logo were replaced. The NJ Landman maker's mark (the seal and the lockup images) is included so the app displays correctly. It is not offered for reuse.

## Other notices

The app's own "About DocWize and licences" screen carries notices for PDFium, PDFBox, Apache POI, pdf.js, EmbedPDF, signature_pad, Logback, Jakarta and JAXB, the Noto fonts and the Temurin runtime. Re-check that list against the dependency files before any distribution.

## Removed on purpose before publishing

- Upstream environment files (`frontend/.env*`) that held public keys for upstream's own analytics and billing services.
- Test certificates (`.p12`, `.pfx`), and the Docker and integration-test setups with sample credentials.
- The `.github` workflows and the `.claude` folder.
