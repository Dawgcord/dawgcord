# Install Dawgcord on Mac

Works on **macOS 12 Monterey or newer**, on both Intel and Apple silicon (M1, M2, M3, M4…) Macs.

## Install

1. Go to **[dawgcord.lol/download](https://dawgcord.lol/download/)** and click **Disk image** under **macOS**. A file called `DawgCord-…-mac.dmg` downloads.
2. Open the downloaded file. A window opens with the Dawgcord icon.
3. **Drag the Dawgcord icon onto the Applications folder** in that window.
4. Close the window, and eject the disk image (the "Dawgcord" drive in Finder's sidebar).

## Open it the first time

Dawgcord isn't from the App Store, so macOS asks you to confirm the first time. You only do this once.

1. Open **Applications** and double-click **Dawgcord**.
2. macOS says it **can't check Dawgcord for malicious software** (or "can't be opened"). Click **Done** or **OK**.
3. Open the **Apple menu → System Settings → Privacy & Security**.
4. Scroll down to the message about Dawgcord and click **Open Anyway**. Enter your Mac's password if it asks.
5. Click **Open Anyway** once more.

On macOS 14 or older you can also **right-click Dawgcord in Applications → Open → Open** instead.

Then **sign in** with your Dawgcord email (or username) and password.

## Microphone, camera and screen sharing

- The first time you join voice, macOS asks **"Dawgcord would like to access the microphone"**: click **Allow**. Same for the camera.
- To **share your screen**, macOS needs permission too. The first time, go to **System Settings → Privacy & Security → Screen & System Audio Recording**, turn on **Dawgcord**, then quit and reopen Dawgcord.

Said no by accident? Turn Dawgcord back on in **System Settings → Privacy & Security → Microphone** (or **Camera**), then restart Dawgcord.

## Updates

When a new version is out, Dawgcord shows a notification. Download the new disk image from [dawgcord.lol/download](https://dawgcord.lol/download/) and drag Dawgcord into Applications again, choosing **Replace**. Your sign-in and settings stay.

## Good to know

- **Closing the window keeps Dawgcord running**, like other Mac apps. Quit it with **⌘Q** or **Dawgcord → Quit Dawgcord**.
- The Dawgcord icon in the menu bar opens the app and has **Start Dawgcord when you sign in**.

## Uninstall

Quit Dawgcord, then drag **Dawgcord** from Applications to the Trash. Your sign-in and settings are in `~/Library/Application Support/Dawgcord`, which you can delete too.

## Problems

**"Dawgcord is damaged and can't be opened. You should move it to the Trash."** macOS says this about apps from the internet that aren't from the App Store. Open **Terminal** (in Applications → Utilities), paste this line and press Enter:

```
xattr -cr /Applications/Dawgcord.app
```

Then open Dawgcord again.

**There's no "Open Anyway" button.** Try opening Dawgcord once more, then look again in **Privacy & Security**: the button only appears for about an hour after you try.

**Screen sharing shows a black screen.** Turn on Dawgcord under **Screen & System Audio Recording** (see above) and quit and reopen Dawgcord.
