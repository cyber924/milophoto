# MILO Photo web

Standalone Korean landing and original sample project using the unmodified official PhotoCraft 0.25.0 web distribution (Rust/WASM). The upstream main branch remains at repository root. All engine code and licenses remain upstream; the official release is pinned and SHA-256 verified at build time. The web release is an upstream component under its own name, not a renamed/falsely attributed build.

`npm run build` downloads and verifies the official archive. `npm test` checks static payload and a three-layer PSD fixture. `PHOTOCRAFT_LOCAL_ARCHIVE` optionally supplies the same release archive locally. Serve `dist` as a static site, with WASM MIME and no SPA fallback. Vercel root directory: `milophoto-web`.

No login, Firebase, account data, cloud project storage or API credentials. Open and export documents locally. The browser version does not offer the desktop CLI/MCP control server, and automatic AI agent actions are not included. Upstream is early alpha; use the WebGL fallback as needed. The sample is original synthetic test data, not a real photographed product or client asset.

Engine verification: the official native CLI v0.25.0 was used for actual composition, hide, drop shadow, mask, opacity and PSD save/reload. The measured results are in `public/verification.json`; the two PNGs under `public/verification/` are actual engine exports. The browser landing and PSD download worked; the remote browser lacked a working GPU backend, so interactive browser editing remains unverified.

## Precision composition V2
The native PhotoCraft v0.25.0 command pipeline is in `tools/compose-v2.py`. It expects Python with Pillow (source alpha geometry measurement) and NumPy (verification only), a transparent foreground PNG, a background PNG, a recipe JSON and the official native CLI. Image modifications and outputs are exclusively performed by the PhotoCraft CLI. Each recipe JSON under `public/gallery/v2-*.json` contains a `calibration` object that can be extracted as a recipe. The current camera/horizon/ground/support calibration is manually provided for the test plates. Example:
```sh
python tools/compose-v2.py --cli /path/to/photocraft-cli --recipe recipe.json --foreground model.png --background hotel.png --work ./local-projects --output ./local-gallery
```
The pipeline uses smart-object background and subject, multizone Field Blur on a separate raster layer to retain PSD editability, projected silhouette cast shadow with mask fade, per-anchor contact shadow, optional floor reflection, Refine Edge mask and clipped color/lighting plus unified grain. V1 is rendered with the same sources and placement for comparison. Both embedded sources are SHA-256 compared byte-for-byte after reopening the PSD, and visible cast-shadow effect is measured via a hidden-layer export. Native command pipeline is not a Vercel server endpoint or a browser auto-compositor. The four-panel gallery contains four separately generated pose reference assets (seated subject includes chair) composed by native PhotoCraft; no generated AI final composites.
