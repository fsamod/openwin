# Changelog

## Unreleased

- OpenWin now copies plain winget commands by default: one visible `winget install` line per app. The PowerShell installer is still available as an optional "Installer script" mode with one administrator prompt and a progress view.
- Added an "Is OpenWin safe?" note to the picker and a plain-language section to the security page explaining what OpenWin does and how to verify it.
- Added Rockstar Games Launcher (`RockstarGames.Launcher`) to the Games category. The catalog now has 272 apps.

## 1.3.0 - 2026-11-28

- Added quick-pick bundles for a fresh PC, development, gaming, and student setups. They add their apps to the current selection without clearing it.
- Added select-all-shown and clear-selection tools. Select all follows the active search and category filter.
- The installer now refreshes winget sources first, retries a failed app once, and treats reboot-required exit codes as a successful install with a restart reminder.
- App details now show the catalog check date and link to a pre-filled GitHub issue with the package name, ID, and source.
- The installer panel is hidden until you pick an app and now has a simpler two-action bar.

## 1.2.0 - 2026-11-23

- The picker now builds one PowerShell installer. It asks for administrator rights once, installs every app silently, and shows a live terminal list of what finished and what is left.
- The installer preview is syntax highlighted. The elevated window has a boxed header, per-app timing, a legend, and a summary.
- The header rope got a softer mount, a tapered cord, click and keyboard toggling, magnetic cursor follow, and progressive pull resistance.
- Better icon contrast in both themes, restored focus rings, clearer selected rows, and a calmer footer.
- Added 40 apps from the Ninite and WinUtil lists, including Spotify, Opera, Krita, Inkscape, KeePass, CCleaner, R, Arduino IDE, and Temurin JDK.
- Catalog entries are sorted alphabetically inside each category.

## 1.1.0 - 2026-11-12

- Light and dark themes. Pull the header cord to switch instantly; phones get a small theme button.
- New Why, Privacy, Security, and Contact pages, plus a 404 page.
- New icons, favicons, web app manifest, and social image.
- Search now covers descriptions and categories, with a category filter.
- Beta labels for preview apps.
- Fixed dead links, publishers, categories, and descriptions in the catalog.
- The cord settles straight and no longer shows a focus box.

## 1.0.0 - 2026-10-21

- First stable release with 231 apps in 11 categories.
- Exact winget commands, shareable selections, and English/German UI.
