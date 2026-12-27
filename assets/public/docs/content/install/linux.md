# Install Dawgcord on Linux

There are four ways to install Dawgcord on Linux. **Pick one:**

| You use | Best choice | Updates |
|---|---|---|
| Ubuntu, Debian, Linux Mint, Pop!_OS, Zorin, elementary | [.deb package](#deb-package) | By itself (asks for your password) |
| Fedora, Arch, Manjaro, openSUSE, Steam Deck, anything else | [Flatpak](#flatpak) | With your other Flatpak apps |
| Anything, without installing | [AppImage](#appimage) | By itself |
| You know what you're doing | [.tar.gz](#targz-archive) | Download the new one |

You need a 64-bit (x86-64) computer.

## .deb package

For Ubuntu, Debian, Linux Mint and similar.

1. Go to **[dawgcord.lol/download](https://dawgcord.lol/download/)** and click **Debian/Ubuntu package** under **Linux**.
2. Double-click the downloaded `DawgCord-….deb` file. Your software center opens: click **Install** and enter your password.

   Or, in a terminal, from the folder you downloaded it to:

   ```
   sudo apt install ./DawgCord-*.deb
   ```

3. Open **Dawgcord** from your apps menu and sign in.

When there's an update, Dawgcord downloads it at start-up and asks for your password to install it.

## Flatpak

Works on almost every Linux, including the Steam Deck (in Desktop Mode). Copy these lines into a terminal one by one:

1. Make sure Flathub is set up (it provides the parts Dawgcord runs on):

   ```
   flatpak remote-add --user --if-not-exists flathub https://dl.flathub.org/repo/flathub.flatpakrepo
   ```

2. Add Dawgcord:

   ```
   flatpak remote-add --user --if-not-exists --no-gpg-verify dawgcord https://dawgcord.lol/download/linux/flatpak/
   ```

3. Install it:

   ```
   flatpak install --user dawgcord lol.dawgcord.Desktop
   ```

4. Open **Dawgcord** from your apps menu (you may need to log out and back in the first time), or run `flatpak run lol.dawgcord.Desktop`.

**Updates** come with your other Flatpak apps: in your software center, or with `flatpak update`.

Prefer a single file? Download **Flatpak bundle** from the download page and open it with your software center, or run `flatpak install --user DawgCord-*.flatpak`. It updates the same way.

## AppImage

One file, nothing to install.

1. Download **AppImage** from **[dawgcord.lol/download](https://dawgcord.lol/download/)**.
2. Make it runnable: right-click the file → **Properties** → **Permissions** → tick **Allow executing file as program**. Or in a terminal: `chmod +x DawgCord-*.AppImage`
3. Double-click it.

Dawgcord updates the AppImage by itself. Keep it somewhere it can stay, like a `~/Applications` folder.

**It doesn't open?** On Ubuntu 22.04 and newer, install FUSE first: `sudo apt install libfuse2` (on 24.04: `sudo apt install libfuse2t64`). If it still closes right away, Ubuntu 24.04's security settings are blocking it: use the [.deb package](#deb-package) or [Flatpak](#flatpak) instead.

## .tar.gz archive

Unpack `DawgCord-….tar.gz` anywhere and run `dawgcord` inside it. Dawgcord tells you when a new version is out; download and unpack it again.

## Voice, camera and screen sharing

- **Microphone and camera** work right away. If nobody hears you, check that the right microphone is picked in your system's sound settings and in Dawgcord's **Voice & Video** settings.
- **Screen sharing on Wayland** (the default on Ubuntu, Fedora and most new systems): your system shows its own window to pick a screen or window. If nothing appears, install the screen sharing helper for your desktop: `xdg-desktop-portal-gnome` (GNOME), `xdg-desktop-portal-kde` (KDE) or `xdg-desktop-portal-wlr` / `-hyprland` (tiling window managers).
- Sharing your computer's sound together with your screen isn't possible on Linux.

## Good to know

- **Closing the window keeps Dawgcord running** in the tray, so you still get messages. Quit from the tray icon → **Quit Dawgcord**, or untick **Keep running in the tray when closed**.
- **Title bar looks odd** (some tiling window managers)? Tray icon → **Use the system title bar**, then restart Dawgcord.
- **Game activity:** Dawgcord shows the game you're playing. In the Flatpak it can't see other programs, so games aren't detected automatically.

## Uninstall

- .deb: `sudo apt remove dawgcord-desktop`
- Flatpak: `flatpak uninstall --user lol.dawgcord.Desktop`
- AppImage or .tar.gz: delete the file or folder.

Your sign-in and settings are in `~/.config/Dawgcord` (Flatpak: `~/.var/app/lol.dawgcord.Desktop`).
