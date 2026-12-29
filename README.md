# Blink Desktop

[**Download Blink-Setup.exe for Windows x64**](https://github.com/ProjecttLab/Blink/releases/latest/download/Blink-Setup.exe) · [Release notes and checksums](https://github.com/ProjecttLab/Blink/releases) · [Windows build and test history](https://github.com/ProjecttLab/Blink/actions/workflows/desktop.yml)

Blink Desktop checks Gmail in the background and shows a glowing mail icon above the taskbar when new unread messages arrive. Search by sender or content, switch accounts, expand a conversation, copy a verification code, or open saved .eml files. The reader includes a focus view, four text sizes and light and dark themes.

## Notifications in 2.1

Already using Blink Desktop 2.0? Choose **Updates → Check for updates → Download → Install and close Blink**. Your account settings carry over. Let the first successful sync establish the starting point before testing new mail.

Choose **Notifications → Start / stop 5 sample alerts** when there are no pending messages. Click the glowing icon above the taskbar to try the queue. Use the same button again to stop the preview. Real mail takes precedence over the demonstration.

| Priority estimate | Glow | Windows alert sounds | Common examples |
| --- | --- | --- | --- |
| Low | Teal | 1 | Newsletters and promotional mail |
| Medium | Amber | 2 | Interviews, meeting invitations and personal mail |
| High | Red | 3 | Sign-in codes, security alerts and immediate deadlines |

Each new unread message has its own sequence. If several arrive together, the sequences play in order. The ring still pulses if you mute sound in **Notifications** or from the tray. Windows sound settings control how the system alert sounds on your PC. Dismissing an alert stops its remaining rings.

Click a number to jump directly to a message. **Next** keeps the previous message available. **Skip** removes the current alert without changing Gmail. **Open email** takes you to the full message in Blink and dismisses the alert. Use the minus button or Escape to return to the icon. The icon alone shows the pending count without exposing the email text.

Blink uses local rules and selected sentences to estimate priority and summarize each message. An estimate can be wrong. Check the original email for exact details. After reconnecting, Blink checks for new mail that is still unread and in the inbox. It remembers the last successful sync and pending message IDs for each account using a Windows-protected file. Restarting restores pending alerts without repeating their sounds. The main reader lists the latest 25 messages per account and the queue can also bring up older pending messages. Larger backlogs are processed in batches.

## First installation

1. Download the Windows x64 installer above. The installer is not Authenticode-signed. Check the download against the SHA256SUMS.txt on the same release. Follow your Windows security settings.
2. Run setup. The default installation is per user in `%LOCALAPPDATA%\Programs\ProjecttLab\BlinkDesktop`. Desktop and startup shortcuts are optional. If necessary, install [Microsoft Edge WebView2 Runtime](https://developer.microsoft.com/microsoft-edge/webview2/).
3. Open **Blink Desktop** from Start. Choose **Accounts → Connect Gmail** and enter your address and a dedicated 16-character Google app password in the Windows dialog. Keep credentials out of chats and GitHub. Never enter your normal Google password.
4. The first sync loads the latest messages without notifying about old mail. The next checks run every minute while Blink is open. **Refresh inbox** starts a manual check. Close the window to leave Blink in the tray. To quit, right-click the tray icon and choose **Exit Blink**.

Blink Desktop 2.x installs separately from earlier unrelated Blink apps. It does not import their accounts or messages. Close the old notifier if you see duplicate alerts.

## Accounts and mail

[Google app passwords](https://support.google.com/mail/answer/185833) require two-step verification and may be unavailable for managed accounts or Advanced Protection. Blink Desktop currently uses Gmail IMAP with a dedicated app password. It does not support OAuth sign-in. Do not weaken account protections to use this app. A Google app password is a credential with broader capabilities than reading this inbox. Disconnect in Blink to remove the saved sign-in, and revoke the password in Google Account settings when it is no longer needed.

Account settings are protected using Windows DPAPI for the current Windows user. Blink connects directly to Gmail over TLS, opens the inbox read-only, and keeps recent and pending messages in memory. The app fetches text parts up to 1 MiB. It does not send mail, fetch attachment contents or load remote images. Use **Accounts → Open Gmail in browser** for attachments or full HTML. Changes to read status and stars apply only to the current session. Clipboard and Windows notification history are managed by Windows.

## Updates

Choose **Updates → Check for updates**. The Windows app only accepts stable desktop release tags like `v2.0.0` with a `Blink-Setup.exe` asset from this repository. **Download** checks the file size and GitHub’s SHA-256 digest. **Install and close Blink** asks for confirmation, rechecks the file and starts the installer. Keep the default installation folder for upgrades. Downloading alone leaves the running version in place.

The **Apps → Installed apps** entry in Windows removes Blink Desktop. Uninstalling also clears the app’s local account store. It does not delete Gmail messages.

## Development

The [Windows source](desktop) uses .NET 10, WinForms, WebView2, MailKit and Inno Setup. Build on Windows x64 with Node.js, the .NET 10 SDK and Inno Setup 6. From the repository root, run

```powershell
node desktop/build.cjs
dotnet publish desktop/Blink.csproj -c Release -r win-x64 --self-contained true -o desktop/publish
Copy-Item reader/type/OFL.txt desktop/publish/DM-Sans-LICENSE.txt
& "${env:ProgramFiles(x86)}\Inno Setup 6\ISCC.exe" desktop/Setup.iss
```

Increase the version in `desktop/Blink.csproj` for each release. The Windows workflow builds and installs the app on a fresh runner, checks priority, sound counts, offline recovery, protected storage and update verification, opens a sample message through the notification card, repeats the installation and verifies uninstallation before publishing. Existing releases are never replaced. These tests use synthetic data, with no live Google credentials.

## Standalone reader

[Download the offline reader](https://github.com/ProjecttLab/Blink/releases/download/reader-v1.0.0/Blink-Reader-1.0.0.zip) or see the [reader guide](reader/README.md). This earlier .eml reader has its own `reader-v` releases and no Gmail connection. Use the Windows installer at the top for live email notifications.
