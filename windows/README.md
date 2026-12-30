# Octo for Windows (10 / 11)

Use the `windows-setup.exe` from the official website — it bundles Node.js. The requirements below only apply to the portable ZIP build.

After installing WorkBuddy, open **Local Agents** and press **Refresh**. If it isn't found, click WorkBuddy and select the folder containing `WorkBuddy.exe`, then run the connection test.

## Requirements
- Windows 10 / 11 (x64 / arm64)
- **Node.js 22.18 or newer** (`https://nodejs.org`) — portable ZIP only
- Microsoft Edge (built in) or Google Chrome
- At least one local agent installed and signed in (e.g. `codex`, `opencode`, `claude`)

## Running

1. Extract `Octo-<version>-windows.zip` to any folder.
2. Double-click **`Octo.vbs`** (a standalone desktop window, no console) or **`Octo.cmd`**.
3. Project data lives in `%LOCALAPPDATA%\Octo\Projects`, compatible with the macOS data layout.

## Notes & limits

- The Windows build runs the same Core / Dispatcher / Sub / Chat engine, Done / Chat / Plan views, cross-network collaboration and mobile remote control as macOS.
- The PDF text-layer extractor (`ReadPDF`) is bundled only in the native macOS app. On Windows, prefer attaching Markdown / TXT / CSV sources, or let a local agent with the right tooling read files from the project folder directly.
