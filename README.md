<p align="center">
  <img src="https://raw.githubusercontent.com/kuk1song/Tab-Mission/main/assets/production/logo.png" alt="Tab Mission logo" width="96">
</p>

<h1 align="center">Tab Mission</h1>

<p align="center"><strong>Any tab, one key away.</strong></p>

<p align="center">
  <a href="https://chromewebstore.google.com/detail/tab-mission/hhnkkpdkfhjlmlanebphmmhgkhinijca?utm_source=github&utm_medium=readme"><img src="https://img.shields.io/badge/Chrome_Web_Store-Install-4285F4?style=for-the-badge&logo=google-chrome&logoColor=white" alt="Install from Chrome Web Store"></a>
  <img src="https://img.shields.io/badge/License-MIT-yellow.svg?style=for-the-badge" alt="License: MIT">
</p>

<p align="center">
  <a href="https://youtu.be/QC_P-6s4Slc"><img src="assets/production/overview.gif" alt="A short loop of Tab Mission. Pressing the shortcut twice goes back to the last tab. Then the tabs spread out as cards on the page, and pointing at a card and pressing the shortcut again opens that tab" width="760"></a>
  <br>
  <a href="https://youtu.be/QC_P-6s4Slc">▶ Watch it in 23 seconds</a>
</p>

---

Too many tabs to find the one you want?

On macOS, Mission Control shows every open window at a glance. Tab Mission does the same for your Chrome tabs: press the shortcut and they spread out as cards, right on the page. Smooth to open, easy to scan, one key away. It works the same on Windows, Linux and ChromeOS.

## Install

1. **[Add Tab Mission from the Chrome Web Store](https://chromewebstore.google.com/detail/tab-mission/hhnkkpdkfhjlmlanebphmmhgkhinijca?utm_source=github&utm_medium=readme)**. It is free. Version 2 needs Chrome 130 or later; an older Chrome keeps version 1.
2. Press **`Cmd + E`** on a Mac, or **`Ctrl + Shift + E`** on Windows, Linux and ChromeOS. The toolbar icon opens it too.

A welcome page opens after the install and walks you through the first steps.

## Three moves

- **Back and forth.** The first card is the tab you were on before, and it is already selected. Press the shortcut twice to flip between your last two tabs.
- **Point and tap.** Keep holding `Cmd` (or `Ctrl + Shift`), point at a card and tap `E`. Or let go, point, and press the whole shortcut again.
- **Just type.** The search box is ready as soon as Tab Mission opens. A few words from a tab's title or address find it in any window, sleeping tabs included; press the shortcut again, or `Enter`, to go there.

## What you see

- **Recent tabs first, and larger.** Every time you open it, your tabs are sorted by how recently you used them: the more recent a tab, the nearer the front and the larger its card. Every tab is in view at once while they fit.
- **Pages you recognize.** Each card shows its page as you last saw it, with its title underneath. Until a tab has a picture, its card shows the preview image the page provides, or the site's icon.
- **Right on the page.** Tab Mission opens on the page you are on, the tab strip still in view, over a blurred picture of that page. Browser pages, the new tab page and the Chrome Web Store cannot be covered, so there it opens in a window of the same size.
- **Just this site.** With two or more tabs from the site you are on, press `Tab` in the search box to see only those. `Tab` again, `Backspace` at the start of the box, or `Esc` once the box is empty, returns to the view you had.
- **Tidy up.** Close a tab with the `×` on its card, a middle-click, or `Shift + Delete` on the selected card (`Shift + fn + Delete` on a Mac laptop; `Shift + Backspace` also works while the search box is empty).
- **Keys or mouse.** `↑↓←→` and `Enter` work, and so does a click. `Esc` steps back: it clears the search, then leaves the site view, then closes Tab Mission.

## Make it yours

Above the cards, "Show all windows" and "Show sleeping" add the tabs of your other windows and the tabs Chrome has put to sleep. The gear opens the settings:

| Setting | Choices |
| --- | --- |
| Mode | Art mode (the cards spread out), or Classic mode: the grid of version 1 in a window of its own |
| Display area | The page only, or the whole browser window |
| Backdrop | Blurred page, blue gradient or plain |
| Light or dark | Follow the system, light or dark |
| Page pictures | On or off; turning them off deletes the ones already kept |
| Pre-select the previous tab | On, or off for a toggle: nothing is selected when Tab Mission opens, and pressing the shortcut again closes it |
| Group tabs by site | In Classic mode: your five most recent tabs first, then a panel for each site with two or more tabs |
| Show tips | Every time, or only the first few times after installing |

In Classic mode you can drag the Tab Mission window to any size or place, even a tall strip at the side of your screen. It remembers both, and the reset button next to the gear brings back the default.

## The shortcut

- If another extension already owns the default, pick your own at `chrome://extensions/shortcuts`. The settings show your shortcut and have a button to that page.
- While assigned, the shortcut takes priority over the same key on web pages, such as GitHub's `Cmd + E` for inline code or Google Docs' `Ctrl + Shift + E` for center align. Choose another key if you rely on one.
- The site view can have a shortcut of its own, assigned on the same page. It has no default, so it never clashes with other extensions.

## Privacy

No developer-run server, analytics or tracking. Tab Mission processes tab information and page pictures in your browser, does not upload your tab list, search text or pictures to the developer, and does not sell user data. A tab's picture is deleted when you close the tab, none is taken of incognito tabs, and turning page pictures off in the settings deletes them all. Preview images load from websites or their image hosts, and site icons come from Chrome's own store. Details, including local storage and why each permission is needed, are in the [**Privacy Policy**](PRIVACY.md).

Permissions: `tabs` to list, switch and close tabs; `favicon` for site icons from Chrome's own store; `scripting` and access to all sites for the page pictures, the preview images and showing Tab Mission on the page; `system.display` to place the window on your screen; `storage` for settings, page pictures and the other data the Privacy Policy lists.

## Development

Plain JavaScript, no build step: `extension/` is exactly what ships. With Node 24:

```sh
npm ci
npm run check      # lint, manifest checks, unit tests
npx playwright install chromium
npm run test:e2e   # end-to-end tests in Playwright's Chromium
npm run package    # builds/tab-mission-<version>.zip
```

To try your changes, load `extension/` at `chrome://extensions` (Developer mode, then "Load unpacked").

## Feedback

Questions, bugs and ideas are welcome: **[open an issue](https://github.com/kuk1song/Tab-Mission/issues)**, where others with the same question can find the answer.

## License and trademarks

Tab Mission is free and open source under the [MIT license](LICENSE). The license covers the code. It does not grant rights to the Tab Mission name or logo as a trademark, so please give forks and derived extensions a different name and icon.

Mission Control and macOS are trademarks of Apple Inc., registered in the U.S. and other countries and regions. Tab Mission is an independent project, not affiliated with Apple.

---

<p align="center">
  Made by <a href="https://github.com/kuk1song">Haokun Song</a>
</p>
