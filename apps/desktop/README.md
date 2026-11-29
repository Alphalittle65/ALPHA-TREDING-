# ALPHA TRADING — Desktop (Electron / Windows setup)

Powered by Sasith.

Wraps the web app in an Electron desktop shell. Produces a Windows installer (NSIS)
and a portable `.exe` via electron-builder.

## Prerequisites
- Node 20+, pnpm 12+
- For Windows builds on Linux/Wine: `wine` + `mono` (electron-builder handles most of it)
- For macOS builds: run on macOS

## Run in dev
```bash
# from repo root
pnpm install
pnpm --filter @alpha/web build         # or run `pnpm --filter @alpha/web dev` for HMR
ALPHA_WEB_URL=http://localhost:5173 pnpm --filter @alpha/desktop start
```

## Build the Windows setup + portable exe
```bash
pnpm --filter @alpha/desktop dist:win
```
Outputs land in `apps/desktop/dist/`:
- `ALPHA TRADING Setup 0.1.0.exe` — the installer users run.
- `ALPHA TRADING 0.1.0.exe` — portable single-file executable.

## What users install
The installer bundles the Electron shell. At runtime it loads the web app from the
configured `ALPHA_WEB_URL` (defaults to the bundled server at `http://localhost:4000`
in production). Ship the server + web build alongside, or point `ALPHA_WEB_URL` at
your hosted deployment.

## Code signing (production)
Configure a code-signing certificate in electron-builder (`win.certificateFile` /
environment variables) so Windows SmartScreen trusts the installer. Unsigned builds
show a warning — documented as a known limitation.