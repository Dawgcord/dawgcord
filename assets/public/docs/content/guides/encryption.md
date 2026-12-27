# Encryption and your messages

Dawgcord does not store every kind of conversation the same way. This guide explains which messages are end-to-end encrypted, why you may see a locked-message placeholder on a new device, and what to try before resetting anything.

## What's end-to-end encrypted

**Direct messages and group DMs** are end-to-end encrypted by default, including their attachments. Your browser or app encrypts the message with keys tied to your devices; the server stores the encrypted message rather than the readable text. You do not need to turn this on for each conversation.

## What isn't

- **Server channels** are stored as normal text. Server moderators and Dawgcord operators may be able to read them.
- **Voice and video** are encrypted between your device and Dawgcord's servers, but they are not end-to-end encrypted. Dawgcord says it does not record calls.
- **Polls and clips** are not available in end-to-end encrypted DMs because those message types are not currently supported in encrypted conversations.

## Why you might not be able to read a DM

Encrypted messages can only be displayed as text when the current browser/app has the right decryption key. Signing in to the same account on a new browser, reinstalling an app, clearing site data, using a private/incognito window, or switching devices can leave that device without its saved keys. In that case, Dawgcord cannot show the readable message until you unlock or restore the keys.

You may see messages such as **“🔒 Encrypted message”**, **“This browser can't read your encrypted messages yet”**, or **“Unlock this browser to send encrypted messages.”** This usually means the current device has not loaded or unlocked the keys; it does not, by itself, mean the message is deleted or that the sender did something wrong.

### Try these steps first

1. **Open Encryption settings.** In Dawgcord, go to **User Settings → Encryption** (the exact label may differ slightly between clients).
2. **Unlock this browser.** If you see an **Unlock this browser** prompt, use the password or recovery code that matches the backup mode you previously chose.
3. **Use a device that still works.** If another browser or device can read the same conversation, keep it signed in and use it to approve/unlock the new device. Do this only for a device you recognise and control.
4. **Check backup mode.** A password-protected backup needs your account password. A recovery-code backup needs the recovery code; your password will not replace that code.
5. **Keep the old device for now.** Do not clear browser storage, uninstall the only working client, or reset encryption until you have confirmed you can restore your keys.
6. **Retry the conversation.** Once the new device is unlocked or approved, reload the DM. Messages sent before the device had the right keys may remain unreadable on that device until its keys are restored.

### If only one person's messages are affected

Ask the other person to open Dawgcord on a device they control, make sure their encrypted messaging setup is complete, and retry. If either account has just added a device, it may need to be approved before it can participate. Compare the contact's safety number over a separate trusted channel if you need to confirm that the keys belong to the person you expect.

### If the prompt says your keys aren't backed up

You may see a message explaining that your keys aren't backed up yet. Open the device/browser where the messages are still readable, then follow the prompt in Encryption settings to create the backup before switching devices. If you only have one working device, do not sign out of it until you have checked your recovery options.

### When to reset encryption

Resetting encryption can let you start a fresh key setup, but **it does not make old messages readable again if you have lost every key that could decrypt them**. Try an existing unlocked device and the correct backup/recovery option first. If every device and valid recovery method is lost, the older history may be unrecoverable.

If the problem persists, contact [{{contact}}](mailto:{{contact}}) and include your client/platform, the exact error text, and whether this is a new device. **Never send support your password, bot token, recovery code, private key, or the contents of your encrypted-message backup.**

## What Dawgcord can still see

Even in encrypted DMs, the service can still process metadata such as participants, when messages are sent, message sizes, reactions, and read status. End-to-end encryption protects the message content; it does not hide every fact about the conversation.

## Recovery and who holds the keys

Dawgcord can create a backup of your encryption keys so you can read your history on a new device. In password mode, the backup is locked with your password. By default, the service also keeps a recovery copy protected by a key held by the server, which is intended to help you recover if you are locked out. That convenience has a trade-off: **operators technically could recover DM keys through that recovery mechanism**.

In **User Settings → Encryption**, you can choose stricter options:

- **Require safety checks in this browser**: review changes to a contact's keys and approve new devices yourself instead of automatically trusting the server's key directory.
- **Recovery-code backup**: use a long random code shown to you once. Only the code unlocks that backup; your account password does not replace it. Keep it somewhere private and safe.

With recovery-code mode, losing the code and every signed-in device can mean losing your message history. Do not post the code in support tickets, screenshots, or messages.

## Verifying a contact

Open a contact's safety number in Encryption settings and compare the 60 digits with them in person or over a separate trusted voice/video call. If the numbers match, you have a stronger way to verify the keys you are using. If they do not match, stop and verify the contact before sending sensitive messages.

## Limits

The Dawgcord website delivers the encryption code to your browser, so a compromised or malicious site update could in theory ship code that leaks keys. This is a general limitation of web-based encryption. Dawgcord's encryption has not been independently audited yet.

The [Privacy Policy](https://dawgcord.lol/privacy) explains other data the service collects.
