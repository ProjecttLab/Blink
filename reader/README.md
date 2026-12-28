# Blink reader and Windows icons

This is a standalone reading component. It opens saved emails. The existing Windows app, Gmail connection, notification service and updater are unchanged.

## Try it

Open **Blink-Reader.html** in Microsoft Edge or Chrome. No installation or sign-in is needed. It starts with seven fictional emails. Click **Open emails** or drop one or more .eml files into the window to replace the samples. Use the menu at the top left if the sidebar is hidden. Select **Local files** at the bottom of the sidebar to clear the messages and return to samples.

Use **Aa** to choose the text size. Click the line below a sender’s name to see their address, the recipients and the date. The star and envelope controls change the current view only. In Unread, use the envelope to mark a message as read. Opening a message from Unread keeps it in place while you read. Press **Copy code** to copy a detected verification number. Confirm the number against the original message before using it. Detection can miss codes or misclassify numbers.

| Shortcut | Action |
| --- | --- |
| Ctrl + O | Open email files |
| Ctrl + K | Search sender, subject, message text and filenames |
| J or K | Next or previous email |
| F | Focus on the message in a wide window |
| Esc | Leave focus mode or return to the message list |

The reader stores only appearance preferences in local storage. Files, read state and stars stay in memory for the current session. Copy buttons use the system clipboard. Reading mail requires no external services or fonts. Only manual update checks and downloads contact GitHub. Header addresses and dates come from the message and are unverified.

Each import accepts up to 100 files, 16 MiB per file and 48 MiB in total. Common plain text, HTML, base64, quoted-printable and multipart emails are supported. HTML is reduced to readable text. HTTP and HTTPS links from HTML can be inspected and copied without opening them. Remote images, interactive content, attachment previews and encrypted email are outside this reader. Use the original mail client for those.

## Icon files

**icons/Blink.ico** contains 17 Windows sizes from 16 to 256 pixels. The 16, 20 and 24 pixel frames have simpler geometry. For a Windows desktop shortcut, keep the ICO in a permanent folder and use the shortcut’s **Properties → Shortcut → Change Icon → Browse**. This changes that shortcut only. The installed app needs to load the new icon itself for the window and tray.

## Integration

**Blink-Reader.html** is a single local document that can be loaded into a compatible desktop web view. The host can pass already fetched data after the document loads. Call `window.BlinkReader.load(messages)` to replace the current inbox. Use a structured data bridge or safe JSON serialization. Do not interpolate raw email into scripts. No account secrets belong in this view.

```js
window.BlinkReader.load([{
  sender: 'Placement Cell',
  address: 'updates@campus.example',
  account: 'student@campus.example',
  to: 'Student <student@campus.example>',
  subject: 'Project review',
  body: 'The review starts at 11 AM.',
  at: Date.now(),
  unread: true,
  starred: false,
  attachments: ['agenda.pdf']
}]);
```

Pass `html` when plain text is unavailable. The `at` value is a Unix timestamp in milliseconds. Use `window.BlinkReader.openEml(uint8Array)` for one complete raw email or `window.BlinkReader.clear()` to remove all messages. Reloading a list resets view state. No changes are sent back to the host. The original Windows host and release configuration are needed to wire up live notifications and the host’s updater.

## Build and check

The built reader and icon files are included. For edits, use Node.js 22 or later.

- `node build.cjs` bundles the local source, DM Sans fonts and icon into the standalone reader.
- `node tests/core.cjs` runs offline checks with a simulated view and clipboard. The HTML walker receives a fixed DOM fixture.
- `tests/check.html` is an additional browser suite for a same-origin local development server. Run it with `python3 tests/browser.py` and Chrome.
- `node make-icons.cjs` rebuilds the PNG and ICO files if the Node package `sharp` is installed. Run the build again after changing icons.

DM Sans is included under the SIL Open Font License in **type/OFL.txt**.
