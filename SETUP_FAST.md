# SightSync — Fast setup

Extract to a short local path such as `C:\Projects\SightSync` (not OneDrive).

```bat
npm install
npm run build
npx cap sync android
npx cap open android
```

If `android/` is missing:
```bat
npm install
npm run build
npx cap add android
npx cap sync android
npx cap open android
```

The project wires camera preview, native Text-to-Speech, speech recognition, local spatial memory/history and on-device YOLOS-Tiny object detection. Recognition is limited to the model classes; exact distance is not inferred from one RGB frame.
