<p align="center">
  <img src="docs/logo.png" width="80" height="80" alt="OpenWin" />
</p>

<h1 align="center">OpenWin</h1>

<p align="center">
  Pick Windows apps and build one silent winget installer.
</p>

<p align="center">
  <a href="https://fsamod.github.io/openwin/"><strong>Website</strong></a>
  |
  <a href="https://fsamod.github.io/openwin/why.html">Why OpenWin</a>
  |
  <a href="CONTRIBUTING.md">Contributing</a>
  |
  <a href="SECURITY.md">Security</a>
</p>

<a href="https://fsamod.github.io/openwin/">
  <img src="docs/screenshot.png" alt="OpenWin picker with app categories and an installer console" />
</a>

OpenWin is a small app picker for Windows. Tick what you need, copy the generated installer script, and run it in Windows Terminal. The script asks for administrator rights once, installs every app silently, and shows progress and failures at the end. No account, no installer, no cookies or personal tracking.

## What it includes

- 271 apps in 11 categories.
- Search by name, publisher, package ID, description, or category.
- Quick picks for a fresh PC, development, gaming, and student setups.
- Details for each app, including its package ID, homepage, and catalog check date.
- Shareable selection links and an English or German interface.
- Light and dark themes, with a header toggle on desktop.

## Running it

Node.js 20.19 or newer, or 22.12 or newer.

```cmd
git clone https://github.com/fsamod/openwin.git
cd openwin
npm ci
npm run dev
```

Open `http://localhost:5173`.

`npm run check` runs the tests and a production build. `npm run preview` serves the built site.

## Catalog

The list lives in [`src/data/apps.json`](src/data/apps.json). Each entry has a package ID, name, publisher, description, homepage, category, source, and icon. `preview: true` marks beta or preview releases. Icons are in `public/icons/`.

Package IDs were last checked against winget 1.29.380 on 23 November 2026. The same date appears in the picker footnote and every app details dialog, which also links to a pre-filled issue report for broken packages. To check one yourself:

```cmd
winget show --id <package-id> --exact --source <winget-or-msstore> --accept-source-agreements
```

If you want to add or change something, read [`CONTRIBUTING.md`](CONTRIBUTING.md).

## Notes

The site is plain HTML, CSS, and JavaScript built with Vite. There is no backend or database, and the only browser storage is local: selected apps, language, and theme. See the privacy page.

The generated installer refreshes winget sources first, retries a failed app once, and treats reboot-required exit codes as a successful install with a restart reminder.

The site follows your system theme by default. On desktop, use the theme button in the header to switch. The picker is available in English and German. The information pages are English only.

Privacy, security, and the longer explanation are on the site: [privacy](https://fsamod.github.io/openwin/privacy.html), [security](https://fsamod.github.io/openwin/security.html), [why OpenWin](https://fsamod.github.io/openwin/why.html).

For questions or catalog fixes, email [fsamod@proton.me](mailto:fsamod@proton.me) or open an issue. Don't put exploit details in a public issue; see [`SECURITY.md`](SECURITY.md).

## Support

OpenWin is free and built in my spare time. Tips are optional:

- **Solana:** `6rNLDFDZ8CFyQoazCWAb1dWMpEFbUMuv16gXTX8ZjF5R`
- **Ethereum:** `0x144e879397559883cEb06b1788325e6d198D4369`
- **Bitcoin:** `bc1qqmwcjct3pphtjex5puxuaxutzpkfmtmr98hfv9`

## License

MIT. App names, icons, and metadata belong to their publishers. OpenWin is not affiliated with Microsoft, Ninite, or any app publisher.
