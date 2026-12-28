# Blink Reader

[**Download the reader ZIP for Windows**](https://raw.githubusercontent.com/ProjecttLab/Blink/main/packages/Blink-Reader-1.0.0.zip) · [Releases](https://github.com/ProjecttLab/Blink/releases) · [Reader guide](reader/README.md)

Open saved `.eml` messages on your computer. Search across accounts, focus on a conversation, expand quoted replies or copy a verification code. The reader includes light and dark themes, four text sizes and a Windows icon with 17 sizes.

## Get started

1. Extract the ZIP and open **Blink-Reader.html** in Microsoft Edge or Chrome.
2. Choose **Open emails** or drag in your `.eml` files. The sample mailbox is fictional.
3. Use **Updates → Check for updates → Download ZIP** when you want another copy. Extract the new folder and open its HTML file.

The reader runs locally and does not require sign-in. Update checks contact GitHub on request. The download is checked against the size and SHA-256 in the [reader manifest](updates/reader.json) before the browser saves it.

## Windows notifier compatibility

This repository contains the standalone reader. It has no live Gmail sync and does not replace the existing Windows Blink notifier. The notifier needs its own integration before its Updates tab can be relied on to offer this download. Reader releases use the `reader-v` tag prefix and a separate product ID.

## Build and release

The [source](reader/src), [tests](reader/tests), [icon files](reader/icons) and [build instructions](reader/README.md) are included. Run the following commands at the repository root with Node 22 or later, Python 3 and Chrome.

```sh
node reader/build.cjs
node reader/tests/core.cjs
python3 reader/package.py --check
node reader/tests/updates.cjs
python3 reader/tests/browser.py
```

For a new version, increase `reader/VERSION`, rebuild the reader and run `python3 reader/package.py` to create a fresh versioned ZIP and manifest. Keep older ZIPs in place. Update the download link above, run the checks and commit the source, built HTML, new package and manifest together. The [release workflow](.github/workflows/reader.yml) runs the checks on main before creating a reader release. It skips tags that already have a release.
