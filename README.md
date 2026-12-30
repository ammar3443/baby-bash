# Baby Smash

A calm full-screen keyboard-smashing game for toddlers, for Windows.

Press a key and that letter pops up as a chunky cartoon character. Click and stars come out. Now and then a visitor drops by.
Everything else on the keyboard (Windows key, Alt+Tab, Ctrl, F-keys) is switched off until a grown-up holds Escape for one second and clicks **Quit**.
With a second screen, choose in the menu whether it keeps showing (a film, a match) or goes dark. The mouse and keyboard stay with the game either way.

**Play online:** https://ammar3443.github.io/baby-smash/ (best in Chrome or Edge on a computer; tablets work by touch).
A browser cannot lock everything, so for real child-proofing get the Windows version from
[Releases](https://github.com/ammar3443/baby-smash/releases/latest): unzip it and open `Baby Smash.exe`.

## Build and run

Run `build.cmd` once. It uses the C# compiler that ships with Windows, so there is nothing to install. Then open `Baby Smash.exe`.
The game needs Microsoft Edge, which it opens full screen with its own separate profile.

- `game/` is the game itself: plain HTML, CSS and canvas, no libraries. It is also what the website serves, published by `.github/workflows/website.yml` on every push to main.
- `launcher/` is the Windows program that goes full screen and locks the keyboard.
