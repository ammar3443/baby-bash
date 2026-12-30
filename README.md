# Baby Smash

A calm full-screen keyboard-smashing game for toddlers, for Windows.

Press a key and that letter pops up as a chunky cartoon character. Click and stars come out. Now and then a visitor drops by.
Everything else on the keyboard (Windows key, Alt+Tab, Ctrl, F-keys) is switched off until a grown-up holds Escape for two seconds and clicks **Quit**.
With a second screen, choose in the menu whether it keeps showing (a film, a match) or goes dark. The mouse and keyboard stay with the game either way.

## Build and run

Run `build.cmd` once. It uses the C# compiler that ships with Windows, so there is nothing to install. Then open `Baby Smash.exe`.
The game needs Microsoft Edge, which it opens full screen with its own separate profile.

- `game/` is the game itself: plain HTML, CSS and canvas, no libraries. Opening `game/index.html` in a browser works too, without the keyboard lock.
- `launcher/` is the Windows program that goes full screen and locks the keyboard.
