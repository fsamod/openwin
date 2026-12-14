<p align="center">
  <img src="docs/logo.png" width="80" height="80" alt="OpenWin" />
</p>

<h1 align="center">OpenWin</h1>

<p align="center">
  Choose your Windows apps and install them with one PowerShell script.
</p>

<p align="center">
  <a href="https://fsamod.github.io/openwin/"><strong>Open the app picker</strong></a>
  |
  <a href="https://fsamod.github.io/openwin/why.html">Why OpenWin</a>
  |
  <a href="CONTRIBUTING.md">Contributing</a>
  |
  <a href="SECURITY.md">Security</a>
</p>

<a href="https://fsamod.github.io/openwin/">
  <img src="docs/screenshot.png" alt="OpenWin catalog on desktop with app search, category filters, and quick picks" />
</a>

## Use OpenWin

1. Open the [GitHub Pages app](https://fsamod.github.io/openwin/) and select the apps you want. Start with a quick pick or search the catalog.
2. Open the installer section, review the generated script, and select **Copy installer**.
3. Paste the script into PowerShell on a Windows PC with `winget`. The installer shows progress and reports which apps need attention.

Use **Share selection** to send someone the same app list. The picker has 271 apps across 11 categories, quick picks for common setups, English and German controls, and light and dark themes.

<details>
  <summary>Mobile catalog and installer screenshots</summary>

  <p><img src="docs/screenshot-mobile.png" width="390" alt="OpenWin catalog on mobile with search, quick picks, and a scrollable category filter" /></p>
  <p><img src="docs/screenshot-installer.png" alt="PowerShell installer preview with Share selection and Copy installer controls" /></p>
</details>

## Run locally

Node.js 20.19 or newer, or 22.12 or newer.

```cmd
git clone https://github.com/fsamod/openwin.git
cd openwin
npm ci
npm run dev
```

Open `http://localhost:5173`.

`npm run check` runs the tests and production build. Use `npm run preview` to serve the build locally. The [Pages workflow](.github/workflows/deploy-pages.yml) publishes the same build to GitHub Pages from `main`.

## Catalog

The list lives in [`src/data/apps.json`](src/data/apps.json). Each entry has a package ID, name, publisher, description, homepage, category, source, and icon. `preview: true` marks beta or preview releases. Icons are in `public/icons/`.

Package IDs were last checked against winget 1.29.380 on 23 November 2026. The same date appears in the picker footnote and every app details dialog, which also links to a pre-filled issue report for broken packages. To check one yourself:

```cmd
winget show --id <package-id> --exact --source <winget-or-msstore> --accept-source-agreements
```

If you want to add or change something, read [`CONTRIBUTING.md`](CONTRIBUTING.md).

## Privacy and security

OpenWin runs in the browser and stores selections, language, and theme locally. The app details panel lists the exact package ID, publisher, source, and catalog check date. The generated installer calls WinGet for the apps you select.

See the [privacy page](https://fsamod.github.io/openwin/privacy.html) and [security page](https://fsamod.github.io/openwin/security.html) for details. For a catalog fix, [open an issue](https://github.com/fsamod/openwin/issues). For security reports, follow [the private reporting instructions](SECURITY.md).

## Support

OpenWin is free and built in my spare time. Tips are optional:

- **Solana:** `6rNLDFDZ8CFyQoazCWAb1dWMpEFbUMuv16gXTX8ZjF5R`
- **Ethereum:** `0x144e879397559883cEb06b1788325e6d198D4369`
- **Bitcoin:** `bc1qqmwcjct3pphtjex5puxuaxutzpkfmtmr98hfv9`

## License

MIT. App names, icons, and metadata belong to their publishers. OpenWin is not affiliated with Microsoft, Ninite, or any app publisher.
