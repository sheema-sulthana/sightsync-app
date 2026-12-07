# SightSync - working prototype update

IMPORTANT: this is the COMPLETE project. Do not copy this folder into a new empty Vite project and do not use the previous `SightSync_working_update` folder.

## Install

```bash
npm install
```

## Web build

```bash
npm run build
```

## Android

```bash
npx cap sync android
npx cap open android
```

Install the app on the Android phone from Android Studio.

## What changed

- Existing SightSync project structure/configuration is preserved.
- `src/routes/index.tsx` now uses the new camera/vision/memory/navigation services.
- `src/services/cameraService.ts` uses the browser/WebView camera stream.
- `src/services/visionService.ts` uses Transformers.js and YOLOS-Tiny for object detection.
- `src/services/memoryService.ts` persists remembered objects in localStorage.
- `src/services/navigationService.ts` creates relative object guidance from detected position.
- `src/types/sightsync.ts` contains the shared types.
- `@huggingface/transformers` was added to dependencies.

The first vision analysis needs to download the model. It is then cached by the browser. The current vision engine detects common objects; it does not claim exact distance measurement or autonomous navigation.
