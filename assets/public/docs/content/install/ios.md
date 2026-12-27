# Install Dawgcord on iPhone and iPad

Works on **iOS 17 or newer** (iPhone XS / XR and later, and iPads from 2018 on). Dawgcord isn't on the App Store, so you install it yourself by **sideloading**: a sideloading app signs Dawgcord with your own Apple Account, for free, without a jailbreak.

## The simplest route

- **iOS 27 or newer, no computer:** use the official [SideInstaller](https://sideinstaller.net) page to install SideStore, then add Dawgcord from the [downloads page](https://dawgcord.lol/download/). Follow the [full SideInstaller steps below](#sideinstaller-no-computer).
- **iOS 17–26:** the recommended free sideloading route needs a computer once to pair SideStore. After setup, renew and install on the phone. Start at [SideStore](#sidestore).
- **Want the least maintenance:** use the [Dawgcord web app](#web-app) in Safari and add it to your Home Screen. No sideloading or signing renewals needed.
- **Already use a different signer:** keep using AltStore, Sideloadly, TrollStore (where compatible), or another option described below. You do not have to switch to SideStore.

Only download SideInstaller from [sideinstaller.net](https://sideinstaller.net) or the [official GitHub repository](https://github.com/FrizzleM/SideInstaller). Avoid lookalike sites, unknown signing certificates, and configuration profiles you do not trust.

## No computer, nothing to pay

Which way works without a computer depends on your iOS version. Check it in **Settings → General → About → iOS Version**.

| Your iPhone or iPad | Without a computer, for free |
|---|---|
| **iOS 27 or newer** (27.0.1, 27.1, 27.2 …) | [SideInstaller](#sideinstaller-no-computer) installs SideStore on the phone, then you add Dawgcord. Takes about 10 minutes. |
| **iOS 17.4 to 26.x** | The app needs a computer once, for about 15 minutes ([SideStore](#sidestore)). Until then, or instead, use the [web app](#web-app). |
| **iOS 17.0 exactly** | [TrollStore](#trollstore): no computer and never expires. |
| **iOS 17.1 to 17.3** | The app needs a computer once ([SideStore](#sidestore)), or use the [web app](#web-app). |
| **Any iPhone** | The [web app](#web-app): Dawgcord in Safari, added to your Home Screen. Nothing to install or renew. |

## Pick a way to install

| Method | Computer needed? | Free? | Renewing | Best for |
|---|---|---|---|---|
| [SideInstaller → SideStore](#sideinstaller-no-computer) | No | Yes | Automatic, on the phone | iOS 27 or newer |
| [Web app](#web-app) | No | Yes | Never | Any iPhone, or until you can sideload |
| [SideStore](#sidestore) | Once, for about 15 minutes | Yes | Automatic, on the phone | iOS 17 to 26
| [SideStore + LiveContainer](#livecontainer) | Once | Yes | Automatic | You already have 3 sideloaded apps |
| [AltStore Classic](#altstore-classic) | Yes, or once with a remote AltServer | Yes | Weekly, over Wi-Fi | You already use AltStore |
| [Sideloadly](#sideloadly) | Every 7 days | Yes | From the computer | You don't want anything extra on the phone |
| [TrollStore](#trollstore) | No | Yes | Never expires | Phones that are still on iOS 17.0 exactly |
| [Signing apps (Feather, KSign, ESign)](#signing-apps) | No | Only with a certificate | Until the certificate is revoked | You already have a signing certificate |

Download links: **[dawgcord.lol/download](https://dawgcord.lol/download/)**. The source address for SideStore and AltStore is:

```
https://dawgcord.lol/download/ios/altstore.json
```

## What you need to know first

- **A free Apple Account can only run apps it signed for 7 days.** SideStore and AltStore renew them before the week is up. If one ever expires, Dawgcord just won't open until you renew it; nothing is lost.
- **Up to 3 sideloaded apps at once** with a free account, the sideloading app included, and **10 new app IDs a week**. Dawgcord uses two app IDs: the app, and its screen sharing extension.
- **Push notifications** need Dawgcord in the App Store or TestFlight, which needs a paid Apple developer membership. Until then Dawgcord notifies you while it's open or recently used, rings for calls while it's running, and checks for new messages in the background now and then (see [Notifications](#notifications)).
- Use your normal Apple Account or a spare one made just for sideloading. Your Apple password only goes to Apple, never to Dawgcord.

## SideInstaller (no computer)

For **iOS 27 or newer**. [SideInstaller](https://github.com/FrizzleM/SideInstaller) is a free, open-source community project, not made by Dawgcord and not affiliated with SideStore. It can install SideStore directly on your iPhone or iPad, so you can add Dawgcord's IPA without a computer. The live installer is at [sideinstaller.net](https://sideinstaller.net); its certificate list and exact setup prompts can change at any time.

**Before you start**

- Use only [sideinstaller.net](https://sideinstaller.net) or the [official SideInstaller repository](https://github.com/FrizzleM/SideInstaller). **sideinstaller.com is not official.** Do not install copied IPAs from mirrors, chat servers, or random app repositories.
- The installer currently asks you to install its DNS profile during setup. Read the profile prompt; keep it enabled only while following the official setup, then remove it or switch DNS back to **Automatic** once SideStore is installed.
- SideInstaller is initially signed with a shared certificate, which Apple may revoke. If it stops opening, use the official installer page again. SideStore and Dawgcord are then signed with your own Apple Account and have their own refresh cycle.
- The SideInstaller app may ask for a local loopback VPN such as **LocalDevVPN** during pairing. Follow its current in-app prompts. Do not install unrelated VPN, DNS, or certificate profiles from third-party sites.
- You need Wi-Fi for the initial setup and an Apple Account. Enter Apple credentials only into the official app on your device, not into a webpage or a copy obtained from another source.

### 1. Install SideInstaller

1. On the iPhone or iPad, open [sideinstaller.net](https://sideinstaller.net) in Safari and review the site's terms.
2. Tap **Install DNS Profile**. When Safari asks, tap **Allow**, then open **Settings → Profile Downloaded** (or **Settings → General → VPN & Device Management**) and install it. In the DNS settings, select **SideInstaller** for setup.
3. On the same official page, pick an available certificate and tap **Install**. Certificate availability changes frequently; if the app will not open, return to the official page and try another currently available option.
4. Open **Settings → General → VPN & Device Management**, select the enterprise developer entry, and tap **Trust** if iOS asks.
5. Open SideInstaller. If its current instructions ask you to connect **LocalDevVPN** or another supported local VPN, do that before continuing.

### 2. Install SideStore

1. In SideInstaller, sign in with your Apple Account when prompted. If Apple requests a verification code, complete it on the device.
2. Tap **Install SideStore**. If you need to stay within the free account's app limit and understand the trade-offs, SideInstaller may also offer **SideStore + LiveContainer**.
3. Follow the in-app pairing prompts and grant the permissions it requests. Do not approve a device or prompt that you did not initiate.
4. In **Settings → General → VPN & Device Management**, trust your Apple Account under **Developer App** if needed. Enable **Settings → Privacy & Security → Developer Mode** if prompted; the device restarts and may ask you to confirm again.
5. Open SideStore, sign in with the same Apple Account, and follow its setup/refresh prompts.
6. Once setup is complete, remove the SideInstaller DNS profile or switch DNS back to **Automatic**, as the live SideInstaller page recommends. Keep the local VPN available if SideStore needs it to refresh or install apps.

### 3. Add Dawgcord

1. Open [dawgcord.lol/download](https://dawgcord.lol/download/) in Safari and tap **Add to SideStore** under iPhone & iPad. Alternatively, download the IPA and in SideStore choose **My Apps → +**, then select the downloaded `DawgCord-….ipa` file.
2. In SideStore, install Dawgcord from the source, or from the IPA you selected.
3. Open Dawgcord from the Home Screen and sign in.

If SideStore stops pairing after an iOS update or reset, check the latest [SideInstaller instructions](https://sideinstaller.net) and [SideStore documentation](https://docs.sidestore.io/) first. If its shared certificate is revoked, reinstall SideInstaller only from the official source. New iOS releases can temporarily break community sideloading tools, so check compatibility before updating a device you rely on.

## Web app

No install at all: use Dawgcord in Safari and add it to your Home Screen. It works on any iPhone, needs no Apple Account and never expires. It's the same Dawgcord as on a computer's browser.

1. Open **[dawgcord.lol](https://dawgcord.lol)** in **Safari** and sign in.
2. Tap the **Share** button, then **Add to Home Screen**, then **Add**.
3. Open Dawgcord from the new Home Screen icon, from now on.
4. For notifications (iOS 16.4 or newer): in the Home Screen version, open **User Settings → Notifications**, turn on **Enable Desktop Notifications** and tap **Allow**. iOS only allows notifications for sites added to the Home Screen, not in a normal Safari tab.

The native app does more: the system call screen for DM calls and sharing your screen in calls (iOS browsers can't share the screen). You can use the web app until you can install the app, and keep both.

## SideStore

SideStore installs apps right on the phone and renews them by itself. On **iOS 27 or newer** you can set it up without a computer with [SideInstaller](#sideinstaller-no-computer). On older iOS versions you need a computer (Windows, Mac or Linux) and a cable **once**; after that everything happens on the phone.

### 1. Set up SideStore (once)

1. On the iPhone, install **LocalDevVPN** from the App Store. Open it, tap **Connect**, then **Allow** and enter your passcode. (SideStore uses it to talk to your phone without a computer later. It doesn't send your traffic anywhere.)
2. On the computer:
   - **Windows**: install **iTunes** from apple.com (the version from Apple's site, so the phone's USB driver comes with it).
   - **Mac**: nothing extra.
   - **Linux**: install `usbmuxd` from your package manager if it isn't there.
3. Download **iloader** from [github.com/nab138/iloader/releases](https://github.com/nab138/iloader/releases), install it and open it.
4. Connect the iPhone with a cable. On the phone, tap **Trust** and enter your passcode.
5. In iloader, sign in with your Apple Account. Tap **Allow** on the phone and type the code it shows into iloader.
6. Click your iPhone's name, then **SideStore (Stable)**. Wait for **"SideStore Installed!"**
7. On the iPhone: **Settings → General → VPN & Device Management**, tap your Apple Account under **Developer App**, then **Trust**.
8. **Settings → Privacy & Security → Developer Mode**: turn it on. The phone restarts; afterwards tap **Turn On** and enter your passcode.
9. Open **LocalDevVPN** and tap **Connect**. Open **SideStore**, allow notifications, then in SideStore's **Settings** sign in with the same Apple Account.

### 2. Add Dawgcord

1. On the iPhone, open **[dawgcord.lol/download](https://dawgcord.lol/download/)** in Safari and tap **Add to SideStore** under iPhone & iPad. (Or in SideStore, open **Sources**, tap **+** and paste the source address above.)
2. In SideStore, open the Dawgcord source and tap **Get** next to Dawgcord.
3. Open Dawgcord from the Home Screen and sign in.

Prefer the file? Tap **Download the IPA** on the download page, then in SideStore go to **My Apps**, tap **+** and pick `DawgCord-….ipa` from **Downloads**.

### 3. Keep it renewed

Keep **LocalDevVPN** installed. SideStore renews Dawgcord in the background on Wi-Fi; you can also open SideStore → **My Apps** → **Refresh All** any time. The days left are shown next to each app. After a big iOS update or a reset, SideStore may need a new pairing file: on iOS 27 or newer open [SideInstaller](#sideinstaller-no-computer) again, on older versions run iloader on the computer again.

## LiveContainer

For more than 3 apps: **LiveContainer** runs other apps inside itself, so they don't count against the 3-app limit. In iloader, choose **LiveContainer + SideStore** instead of SideStore in step 6 above; it takes one app slot for both. Then open the Dawgcord IPA in LiveContainer (share it from Files to LiveContainer, or use its **+** button).

Two things don't work inside LiveContainer: sharing the **entire screen** in calls (sharing Dawgcord's own screen still works) and the system call screen. Install Dawgcord normally through SideStore if you need those.

## AltStore Classic

[AltStore Classic](https://altstore.io) works like SideStore, but renews apps through **AltServer**, a program on your Windows PC or Mac on the same Wi-Fi as the phone, about once a week.

1. Install AltServer on the computer and AltStore on the phone, following [altstore.io](https://altstore.io).
2. On the iPhone, open the download page in Safari and tap **Add to AltStore**, or in AltStore go to **Sources → +** and add the source address above.
3. Install Dawgcord from the source. Trust the app and turn on Developer Mode as in SideStore steps 7–8.

**No computer for renewing:** in AltStore's **Settings**, choose **Set up Remote AltServer…**. After a one-time pairing with a computer, a remote AltServer renews your apps over the internet while **LocalDevVPN** is connected and the phone is on Wi-Fi ([AltStore's instructions](https://faq.altstore.io/altstore-classic/no-computer-instructions)). If a remote server goes offline, pick another one in the same settings.

## Sideloadly

[Sideloadly](https://sideloadly.io) installs from a Windows PC or Mac without anything extra on the phone.

1. Download `DawgCord-….ipa` from [dawgcord.lol/download](https://dawgcord.lol/download/) on the computer.
2. Open Sideloadly, connect the iPhone by cable, drag the IPA in, enter your Apple Account and click **Start**.
3. On the phone, trust the app and turn on Developer Mode (SideStore steps 7–8).
4. Do it again within 7 days. Sideloadly can do it automatically while the computer is on and on the same Wi-Fi.

## TrollStore

No computer, never expires: [TrollStore](https://github.com/opa334/TrollStore) installs apps permanently, with no 7-day limit and no app limit. It only works on the iOS versions it supports: Dawgcord needs iOS 17, and of those **only iOS 17.0** is supported (17.0.1 and later are not). If your phone is still on 17.0:

1. Install TrollStore with the method for your device from its page (on 17.0 most phones can install it without a computer).
2. Download the Dawgcord IPA in Safari and share it to TrollStore, or open TrollStore and tap **+**.

Updates: install the new IPA the same way over the old one.

## Signing apps

No computer: apps like [Feather](https://github.com/khcrysalis/Feather), KSign and ESign sign and install IPAs right on the phone, with no computer and no 7-day renewing, **if you have a signing certificate** (a `.p12` file and its provisioning profile).

- **Your own certificate** from a paid Apple developer account works best and lasts a year.
- **Free shared certificates** circulate in sideloading communities. Be careful: they belong to someone else, Apple revokes them often (apps signed with one then stop opening until you sign them again with a new one), and you're trusting whoever shared it. Dawgcord doesn't provide or recommend any.

To install: import your certificate in the signing app, add the Dawgcord IPA (download it in Safari and share it to the app), sign, and install. Shared certificates usually can't carry Dawgcord's app group, so sharing the **entire screen** in calls may not work; sharing **this app only** does.

## Notifications

When Dawgcord asks to **send notifications**, tap **Allow**.

- While Dawgcord is open, new messages in other chats show a banner at the top, and calls ring.
- For a short while after you leave the app, notifications still arrive like normal. During a call Dawgcord keeps running in the background, so it keeps notifying and ringing.
- After that, iOS wakes Dawgcord every now and then to check for new DMs and mentions. Turn on **Settings → General → Background App Refresh** for Dawgcord. How often iOS does this depends on how much you use the app and your battery: anywhere from minutes to hours. It is not the same as instant push.
- To check right away: **Settings → Notifications → Check for new messages now** in Dawgcord.
- Instant push notifications need a build signed by a paid Apple Developer team with push turned on, and that team's push key on the server. Apps installed with a free Apple Account (SideStore, AltStore, Sideloadly, LiveContainer) can't receive them; **Settings → Notifications → Push Notifications** in Dawgcord says which case you're in.

## Calls and screen sharing

- The first time you join a call, allow the **microphone** (and the **camera** for video).
- DM calls show on the system call screen and in Control Center, like phone calls.
- **Share Your Screen** in a call offers **Entire Screen** (iOS asks you to start a broadcast; stop it from the red status bar or Control Center) or **This App Only**.
- Calls and screen sharing work with people on the website, the desktop apps and Android.

## Updates

- **With the Dawgcord source** (SideStore or AltStore): new versions show in **My Apps → Updates**. Tap **Update**.
- **Otherwise**: download the new IPA from [dawgcord.lol/download](https://dawgcord.lol/download/) and install it the same way as the first time. Installing over the old version keeps you signed in.

## Uninstall

Press and hold the Dawgcord icon → **Remove App** → **Delete App**.

## Problems

**"Unable to Verify App" or "Untrusted Developer".** Trust it in **Settings → General → VPN & Device Management**.

**"Developer Mode Required".** Turn it on in **Settings → Privacy & Security → Developer Mode** and restart.

**The app doesn't open any more, or flashes and closes.** The 7 days ran out (or a shared certificate was revoked). Connect LocalDevVPN, open SideStore and tap **Refresh All** (AltStore: have AltServer running or a remote AltServer set up; Sideloadly: install again; signing apps: sign again with a valid certificate).

**"Maximum number of apps" / "app ID limit".** Free accounts can have 3 sideloaded apps and 10 new app IDs a week. Remove an app you don't use, use [LiveContainer](#livecontainer), or wait a few days.

**SideStore can't connect ("Could not connect to device" / pairing errors).** Make sure LocalDevVPN shows **Connected**. If it still fails, pair the phone again: on iOS 27 or newer with [SideInstaller](#sideinstaller-no-computer), on older versions by running iloader on the computer.

**"Entire Screen" isn't offered, or the broadcast stops right away.** Your sideloading app didn't keep Dawgcord's app group (common with shared certificates and LiveContainer). Use **This App Only**, or install through SideStore or AltStore.

**Encrypted DMs say "Enter your password".** The iPhone becomes a new encrypted-messages device, like a new browser. Enter your Dawgcord password in the box at the bottom of the chat (or **Settings → Encrypted Messages**).

Something else? Email [{{contact}}](mailto:{{contact}}).
