# Equicord for staff only

Admin > Settings > Web client branding > **Equicord for staff only** (`client.equicordStaffOnly`) keeps Equicord's own settings to staff, without removing Equicord (the instance's plugins run through it).

When it's on, for everyone without admin panel access:

- the Equicord section of User Settings (Equicord, Plugins, Themes, Quick CSS, Updater, Cloud, Backup) is gone, and the plugin and settings-tab modals other parts of Equicord open stay closed (`client/equicord-patches/staff-only-equicord.patch`);
- on every load their Equicord settings are reset to the instance's plugin selection (`client/vencord.json`): plugins the instance doesn't list go back to their defaults, themes and theme links are cleared and Quick CSS is off (`seedDefaults` in `scripts/vencord.js`), so a change made by editing storage is undone on the next load.

`GET /users/@me/equicord-access` says whether the signed-in account may change Equicord: always when the switch is off, and with it on only for accounts with any admin panel right, directly or through a staff role. `client/plugins/fosscordEquicordAccess` asks after every gateway connection, remembers the answer in `localStorage.DawgcordEquicordAccess` and reloads the page when it changes, so staff get their settings back at once and an account that loses access is locked on the spot. Plugin features that keep their own state in settings (Silent Typing's switch, for example) still work.

Someone with the browser's developer tools can still run their own code in the page; this switch removes Equicord's settings, it doesn't sandbox the client.
