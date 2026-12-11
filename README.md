# CineHub Desktop

Windows, Linux and macOS app for CineHub. Built with **Tauri 2 + React**, the same stack and the same
native-networking method as Vega Desktop. UI, accounts, servers, Live TV, Watch Together, downloads and the
Admin Panel come from the CineHub app (Cinebox repo) and use the same Supabase project.

## Installers (no setup on your PC)

1. Upload this folder to a new GitHub repo (the files below must be at the repo root, not inside another folder).
2. GitHub -> **Actions** -> **Build CineHub Desktop** -> **Run workflow**.
3. When it finishes, download from the run's **Artifacts**:
   `cinehub-windows` (.exe, .msi), `cinehub-linux` (.deb, .AppImage), `cinehub-macos` (.dmg).
4. Want a public download page? Push a tag (`git tag v1.1.0 && git push --tags`): the installers are attached to a GitHub Release.

## Run / build on your PC

```
npm install
npm run tauri dev        # opens the desktop app with live reload
npm run tauri build      # installer for your own OS
```
Needs Node 20+ and Rust (https://rustup.rs). On Linux also install the WebKitGTK libraries
(see `.github/workflows/build-desktop.yml`, step "Linux system libraries").

## Supabase

The public (publishable) key of project `brggwbhrdxozibqesbpu` is built in (`src/lib/supabase.ts`).
To use another project: GitHub repo -> Settings -> Secrets and variables -> Actions -> **Variables** ->
add `VITE_SUPABASE_URL` and `VITE_SUPABASE_KEY`, then run the workflow again
(locally: copy `.env.example` to `.env`).

**Never put the secret key (`sb_secret_...`) in this app or in GitHub.** Only the publishable key belongs here.
It is the same project as the phone app, so accounts, servers, and admin role are shared. Sign-in is by email and password only.

## What the Vega method adds (src-tauri)

| Piece | Why |
|---|---|
| `tauri-plugin-http` with **`unsafe-headers`** | Without it the webview strips `Referer`, `Origin` and `Cookie` from provider and stream requests. Providers and streams that need them failed silently. |
| `src/stream_proxy.rs` local media proxy (127.0.0.1) | A `<video>` tag cannot send headers. Direct mp4/mkv files that need Referer / User-Agent / Cookie play through this proxy; `Range` is passed through so seeking works. Covered by Rust tests. |
| hls.js native loader (already in the app) | HLS playlists and segments are fetched by Rust with the provider's headers. Streams with headers never use the system HLS player now. |
| GStreamer packages in the Linux bundle config | WebKitGTK plays video through GStreamer; without these codecs Linux shows a black screen. |
| `tauri-plugin-window-state`, `tauri-plugin-single-instance` | Window size/position is remembered; a second launch focuses the open window. |
| `Cargo.lock` is committed | Keeps the Rust crates and the npm `@tauri-apps/*` packages on matching versions. A mismatch makes `tauri build` fail. |

## Not included (Vega has them, this app does not)

mpv player engine, DNS-over-HTTPS / DPI bypass, torrent streaming, auto-updater (needs your own signing key:
`npx tauri signer generate`).

## Icon / logo

`public/logo.png` is the CineHub logo. All app icons (`src-tauri/icons`) are generated from it:
`npx tauri icon public/logo.png`.
