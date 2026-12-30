# MILO Photo web

Standalone Korean landing and original sample project using the unmodified official PhotoCraft 0.25.0 web distribution (Rust/WASM). The upstream main branch remains at repository root. All engine code and licenses remain upstream; the official release is pinned and SHA-256 verified at build time. The web release is an upstream component under its own name, not a renamed/falsely attributed build.

`npm run build` downloads and verifies the official archive. `npm test` checks static payload and a three-layer PSD fixture. `PHOTOCRAFT_LOCAL_ARCHIVE` optionally supplies the same release archive locally. Serve `dist` as a static site, with WASM MIME and no SPA fallback. Vercel root directory: `milophoto-web`.

No login, Firebase, account data, cloud project storage or API credentials. Open and export documents locally. The browser version does not offer the desktop CLI/MCP control server, and automatic AI agent actions are not included. Upstream is early alpha; use the WebGL fallback as needed. The sample is original synthetic test data, not a real photographed product or client asset.

Engine verification: the official native CLI v0.25.0 was used for actual composition, hide, drop shadow, mask, opacity and PSD save/reload. The measured results are in `public/verification.json`; the two PNGs under `public/verification/` are actual engine exports. The browser landing and PSD download worked; the remote browser lacked a working GPU backend, so interactive browser editing remains unverified.
