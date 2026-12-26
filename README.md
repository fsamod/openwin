<p align="center">
  <img src="docs/logo.png" width="80" height="80" alt="OpenWin" />
</p>

<h1 align="center">OpenWin</h1>

<p align="center">
  A free, open-source Ninite alternative for Windows 10 and 11. Choose your apps and copy
  the WinGet commands, or use the optional one-prompt PowerShell installer.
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
2. Open the installer section. By default OpenWin writes one visible `winget install` command per app. Read them, then select **Copy commands**. If you want a single administrator prompt and a progress view, switch to the optional **Installer script** and select **Copy script**.
3. Paste the text into Windows Terminal on a Windows PC with `winget`. The plain commands let winget and Windows prompt as needed; the optional script asks for administrator rights once and runs silently.

Use **Share selection** to send someone the same app list. The picker has 272 apps across 11 categories, quick picks for common setups, English and German controls, and light and dark themes.

<details>
  <summary>Mobile catalog and installer screenshots</summary>

  <p><img src="docs/screenshot-mobile.png" width="390" alt="OpenWin catalog on mobile with search, quick picks, and a scrollable category filter" /></p>
  <p><img src="docs/screenshot-installer.png" alt="Generated winget commands with the installer script option, Share selection, and copy controls" /></p>
</details>

## Guides

- [Windows app catalog](https://fsamod.github.io/openwin/catalog.html)
- [Install multiple Windows apps with WinGet](https://fsamod.github.io/openwin/install-multiple-apps.html)
- [Fresh Windows PC setup checklist](https://fsamod.github.io/openwin/windows-setup.html)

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

The list lives in [`src/data/apps.json`](src/data/apps.json). Each entry has a package ID, name, publisher, summary, description, homepage, category, source, and icon. `preview: true` marks beta or preview releases. Icons are in `public/icons/`.

Package IDs were last checked against winget 1.29.380 on 23 November 2026. Rockstar Games Launcher was checked against winget 1.30.320 on 19 December 2026. The check date appears in the picker footnote and every app details dialog, which also links to a pre-filled issue report for broken packages. To check one yourself:

```cmd
winget show --id <package-id> --exact --source <winget-or-msstore> --accept-source-agreements
```

If you want to add or change something, read [`CONTRIBUTING.md`](CONTRIBUTING.md).

## Privacy and security

OpenWin runs in the browser and stores selections, language, and theme locally. The app details panel lists the exact package ID, publisher, source, and catalog check date. The default output is one visible `winget install` command per app; the optional installer script calls WinGet for the apps you select.

OpenWin does not download or run anything itself. It has no executable and no backend; it only writes text. For a plain-language answer to "is it safe?" and verification steps, see the [security page](https://fsamod.github.io/openwin/security.html#is-openwin-safe).

See the [privacy page](https://fsamod.github.io/openwin/privacy.html) and [security page](https://fsamod.github.io/openwin/security.html) for details. For a catalog fix, [open an issue](https://github.com/fsamod/openwin/issues). For security reports, follow [the private reporting instructions](SECURITY.md).

## Support

OpenWin is free and built in my spare time. Tips are optional:

- **Solana:** `6rNLDFDZ8CFyQoazCWAb1dWMpEFbUMuv16gXTX8ZjF5R`
- **Ethereum:** `0x144e879397559883cEb06b1788325e6d198D4369`
- **Bitcoin:** `bc1qqmwcjct3pphtjex5puxuaxutzpkfmtmr98hfv9`

## License

MIT. App names, icons, and metadata belong to their publishers. OpenWin is not affiliated with Microsoft, Ninite, or any app publisher.
