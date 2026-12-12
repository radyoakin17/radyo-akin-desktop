# Radyo Akın

Electron desktop studio for the Radyo Akın YouTube channel, personal audio files, Gemini-assisted music ideas, and custom live radio streams.

## Download for Windows

Open the repository's **Actions** tab, choose the latest successful **Windows build**, then download the `RadyoAkin-Windows-x64` artifact. Extract the ZIP and run `win-unpacked/RadyoAkin.exe`; keep the extracted folder together.

## Run in development

```sh
npm install
npm run electron:dev
```

## Build the portable Windows app

```sh
npm run dist:win
```

The unpacked Windows app is written to `release/win-unpacked/RadyoAkin.exe`.

The Gemini key and stream URL are stored in the local app profile. Gemini requests are sent directly to Google's API; a key is required to use the assistant.
