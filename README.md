# SightSync

## See less. Understand more.

SightSync is an AI-powered visual assistance companion designed to help visually impaired and low-vision users understand their surroundings through camera-based object detection, spatial context, object memory, finding assistance, navigation guidance, and voice feedback.

The project combines a React-based accessible interface with Capacitor Android integration and browser-based AI vision processing.

---

## 🚀 Live Demo

**Try SightSync:** https://sightsync-app.vercel.app/

Experience the deployed SightSync application directly in your browser.

---

## Overview

SightSync follows the concept:

```text
SEE
  ↓
UNDERSTAND
  ↓
REMEMBER
  ↓
FIND
  ↓
NAVIGATE
  ↓
SPEAK
```

The application uses the smartphone camera as a visual input and analyzes the captured scene to identify recognizable objects and their approximate position in the camera view.

The detected information can then be:

- Presented as scene information
- Used to identify potential obstacles
- Saved to spatial memory
- Used to find a previously remembered object
- Used to provide navigation guidance
- Converted into voice feedback
- Recorded in application history

---

# Problem

People with visual impairments can face difficulties when:

- Identifying objects around them
- Understanding their immediate surroundings
- Remembering where everyday objects were placed
- Finding previously seen objects
- Understanding the relative position of objects
- Receiving visual information without relying on a screen

SightSync explores how computer vision, spatial memory, and voice interaction can work together to provide an additional accessibility layer.

---

# Solution

SightSync provides a camera-first interaction model.

A typical interaction is:

```text
Camera
   ↓
Capture Scene
   ↓
AI Object Detection
   ↓
Object Position Analysis
   ↓
Scene Understanding
   ↓
Hazard / Obstacle Detection
   ↓
Spatial Memory
   ↓
Find Object
   ↓
Navigation Guidance
   ↓
Voice Feedback
```

The application is designed around short and understandable feedback rather than presenting the user with complex visual information.

---

# Core Features

## 1. Home

The Home screen acts as the central entry point of the application.

It provides access to the major SightSync capabilities:

- Understand
- Find
- Navigate
- Memory
- History
- Voice assistance
- Run Demo

The interface also displays application status such as AI readiness, camera status, and voice status.

---

# 2. Understand

The Understand screen is the primary scene-analysis area.

The user can:

1. Open the camera
2. View the current scene
3. Capture the current view
4. Analyze the scene
5. View detected objects
6. View object positions
7. View potential hazards
8. Receive guidance
9. Speak the result
10. Remember a selected object

Example:

```text
Scene understood

Objects:
• Chair
• Bottle
• Laptop

Potential obstacle:
Chair slightly right

Guidance:
Object detected slightly right.
```

The application can determine relative horizontal positioning such as:

```text
Left
Center
Right
```

and vertical positioning such as:

```text
Upper
Middle
Lower
```

This provides spatial context without claiming exact physical distance.

---

# 3. AI Object Detection

SightSync contains a dedicated vision service for object detection.

The project uses:

```text
Hugging Face Transformers
        +
YOLOS-Tiny
```

The configured model is:

```text
Xenova/yolos-tiny
```

The vision service uses the Transformers pipeline with the:

```text
object-detection
```

task.

The model detects objects from the captured image and returns information including:

- Object label
- Confidence score
- Bounding box
- Horizontal position
- Vertical position

---

# 4. Supported Object Understanding

The vision service contains readable aliases for several common object categories.

Examples include:

```text
Backpack
Phone
Chair
Sofa
Cup
Laptop
Handbag
Table
Bottle
Book
Suitcase
Bicycle
Car
Motorcycle
Bus
Truck
Person
TV
Keyboard
Mouse
Remote
Plant
```

The exact objects detected depend on the capabilities and confidence of the underlying YOLOS-Tiny model.

---

# 5. Relative Spatial Understanding

SightSync converts detected bounding-box coordinates into simple relative positions.

### Horizontal position

```text
Left       → object appears on the left side
Center     → object appears near the center
Right      → object appears on the right side
```

### Vertical position

```text
Upper      → object appears in the upper portion
Middle     → object appears around the middle
Lower      → object appears in the lower portion
```

The application can therefore produce descriptions such as:

```text
Bottle slightly left.

Chair ahead.

Bag slightly right, in the lower part of the view.
```

This relative positioning is intended to make detection results easier to understand through voice.

---

# 6. Hazard / Obstacle Detection

SightSync includes an obstacle-oriented interpretation layer.

Objects that can represent potential obstacles include categories such as:

```text
Chair
Sofa
Table
Suitcase
Backpack
Bicycle
Car
Motorcycle
Bus
Truck
```

When an object belonging to these categories is detected, the application can generate a potential-obstacle message.

Example:

```text
Potential obstacle:
Chair slightly right.
```

This is contextual assistance rather than a certified safety or autonomous navigation system.

---

# 7. Spatial Memory

SightSync includes an object-memory system.

A user can select a detected object and save it to Memory.

Memory entries contain information such as:

```text
Item
Place / Scene
Icon
Last Seen
```

Example:

```text
Keys
Table
12:42
```

Other example memory items in the application include:

```text
Keys
Bag
Bottle
```

Memory data is persisted using browser/device `localStorage`.

The project uses storage keys including:

```text
sightsync-memory
sightsync-history
```

---

# 8. Find Object

The Find feature allows the user to select a previously remembered object.

For example:

```text
Find Keys
```

SightSync can then move the user into the camera/understanding flow and prepare the system to look for the selected object.

The application provides feedback such as:

```text
Ready to look for keys.
```

and can perform another visual scan to search for the target object.

---

# 9. Navigation

The Navigate section provides a prototype navigation experience based on a selected remembered object.

The navigation interface supports actions such as:

- Start navigation
- Pause navigation
- Resume navigation
- Repeat guidance
- Select target object

Navigation guidance is based on the available object and scene information.

The project treats navigation as a prototype assistance feature rather than autonomous navigation.

---

# 10. Voice Guidance

SightSync includes voice feedback so that visual analysis can be communicated audibly.

The application can speak information such as:

```text
Person detected.

Chair slightly right.

Potential obstacle detected.

Bottle ahead.
```

Voice feedback is also connected to the History system.

The application can:

- Speak scene results
- Speak hazard information
- Repeat guidance
- Provide navigation instructions
- Enable or disable voice guidance

The application also uses browser speech synthesis where supported.

---

# 11. Speech Interaction

SightSync includes speech-recognition support in the interaction layer.

This allows the application to move toward hands-free interaction.

The application maintains speech-recognition state and handles:

- Listening
- Recognition results
- Recognition completion
- Recognition errors

The goal is to reduce the need for continuous touch interaction.

---

# 12. History

SightSync maintains a history of important interactions.

History entries can represent:

```text
Scene scans
Hazards
Searches
Navigation
Voice guidance
Memory actions
```

Example:

```text
12:42
Scene analyzed
Chair, Bottle, Laptop

12:43
Potential obstacle
Chair slightly right

12:44
Keys remembered

12:46
Keys found

12:47
Navigation started
```

History entries are stored locally and can persist between application sessions.

---

# 13. Demo Mode

SightSync contains a controlled demonstration flow for presenting the complete product concept.

The intended flow is:

```text
HOME
 ↓
UNDERSTAND
 ↓
SCAN
 ↓
SCENE RESULT
 ↓
HAZARD RESULT
 ↓
REMEMBER OBJECT
 ↓
FIND OBJECT
 ↓
NAVIGATE
 ↓
VOICE GUIDANCE
 ↓
HISTORY
```

The demo flow allows the complete SightSync concept to be demonstrated without requiring every advanced capability to be available at production level.

This is particularly useful for hackathon presentations and prototype demonstrations.

---

# Camera System

SightSync supports camera access through two approaches.

## Android

The Android application can use the Capacitor Camera Preview plugin.

The native implementation uses:

```text
@capacitor-community/camera-preview
```

The camera preview is configured for the rear camera and supports zoom.

The native camera flow includes:

```text
Start Camera
     ↓
Camera Preview
     ↓
Capture Frame
     ↓
Analyze Frame
     ↓
Display Results
```

---

## Browser Fallback

When running outside the native Android environment, SightSync can use the browser camera API:

```text
navigator.mediaDevices.getUserMedia()
```

This provides a fallback camera implementation for supported browsers.

---

# AI Vision Pipeline

The current vision pipeline can be summarized as:

```text
Camera Frame
     ↓
Image Data
     ↓
YOLOS-Tiny
     ↓
Object Detection
     ↓
Bounding Boxes
     ↓
Position Calculation
     ↓
Object Classification
     ↓
Hazard Analysis
     ↓
Scene Description
     ↓
Voice / UI Feedback
```

---

# Technology Stack

## Frontend

- React
- TypeScript
- Vite
- TanStack Start
- TanStack Router
- React DOM

## Styling

- Tailwind CSS
- Tailwind Merge
- Radix UI components
- Lucide React icons

## AI / Computer Vision

- Hugging Face Transformers
- YOLOS-Tiny
- Browser-based model execution
- ONNX/WebAssembly runtime support

## Mobile

- Capacitor
- Capacitor Android
- Android

## Camera

- Capacitor Camera Preview
- Browser MediaDevices API

## Voice

- Browser Speech Synthesis
- Speech Recognition
- Capacitor Text-to-Speech integration

## State / Persistence

- React state
- Browser `localStorage`

## Development

- Node.js
- npm
- TypeScript
- ESLint
- Prettier
- Git
- GitHub

---

# Project Structure

The project contains the following major areas:

```text
SightSync/
│
├── android/
│   └── Android / Capacitor project
│
├── public/
│   └── Public static assets
│
├── src/
│   ├── components/
│   │   └── Reusable UI components
│   │
│   ├── routes/
│   │   └── Application routes and screens
│   │
│   ├── services/
│   │   ├── Vision processing
│   │   ├── Camera handling
│   │   ├── Voice handling
│   │   └── Other application services
│   │
│   ├── components/ui/
│   │   └── Reusable interface components
│   │
│   └── styles.css
│
├── scripts/
│   └── Capacitor build / packaging scripts
│
├── capacitor.config.ts
├── components.json
├── eslint.config.js
├── package.json
├── package-lock.json
├── tsconfig.json
├── vite.config.ts
├── roadmap.md
├── SETUP_FAST.md
├── SETUP_SightSync.md
└── README.md
```

The project also contains generated/build-related directories such as:

```text
.output/
.dist/
.tanstack/
.wrangler/
```

and the Android project generated/maintained through Capacitor.

---

# Application Screens

The current application is organized around the following screens:

```text
Home
│
├── Understand
│
├── Find
│
├── Navigate
│
├── Memory
│
└── History
```

The main application route manages state for:

```text
home
understand
navigate
memory
history
find
```

---

# Data Persistence

SightSync currently uses browser/device local storage for local application data.

Memory:

```text
sightsync-memory
```

History:

```text
sightsync-history
```

This allows the application to retain important information without requiring a remote database.

The current prototype therefore does not depend on a traditional backend database for its core memory and history functionality.

---

# Installation

## Requirements

Before running SightSync, install:

- Node.js
- npm
- Git
- Android Studio
- Android SDK
- Java JDK
- Android device or emulator for Android testing

---

# Clone the Repository

```bash
git clone https://github.com/sheema-sulthana/Sightsync.git
```

Enter the project directory:

```bash
cd Sightsync
```

---

# Install Dependencies

Using npm:

```bash
npm install
```

---

# Run the Development Server

```bash
npm run dev
```

The Vite development server will start the application locally.

---

# Production Build

Build the project using:

```bash
npm run build
```

The project uses Vite/TanStack Start to generate the production build.

---

# Linting

Run ESLint with:

```bash
npm run lint
```

---

# Formatting

Run Prettier with:

```bash
npm run format
```

---

# Android Development

SightSync uses Capacitor to package the web application as an Android application.

After building the web application, synchronize the Android project:

```bash
npx cap sync android
```

Open the Android project:

```bash
npx cap open android
```

The Android project can then be built and run using Android Studio.

---

# Android Application

The application package identifier is:

```text
com.sightsync.app
```

The Android application is built using:

```text
React
+
Vite
+
Capacitor
+
Android
```

---

# Android Permissions

SightSync requires access to device capabilities used by the application.

The primary permissions are:

```text
CAMERA
RECORD_AUDIO
```

### CAMERA

Required for:

- Camera preview
- Scene capture
- Visual analysis

### RECORD_AUDIO

Required for:

- Speech recognition
- Voice interaction

Users should grant permissions only when required by the corresponding feature.

---

# AI Model Loading

The vision service is configured to use:

```text
Xenova/yolos-tiny
```

The Transformers configuration enables browser caching.

The first model load may require network access depending on whether the model is already available in the browser/device cache.

After the model has been cached, subsequent usage can avoid downloading the model again.

---

# Important Prototype Limitation

SightSync is currently a prototype.

It should not be treated as:

- A replacement for a guide dog
- A replacement for professional accessibility equipment
- A certified mobility assistant
- An emergency detection system
- Fully autonomous navigation
- A guaranteed obstacle avoidance system

Object detection can produce incorrect or incomplete results.

Detection quality may depend on:

- Lighting
- Camera quality
- Object visibility
- Object size
- Camera angle
- Scene complexity
- Device performance
- AI model confidence

Users should continue to use normal safety practices when navigating real-world environments.

---

# Privacy Considerations

Camera-based accessibility applications can process sensitive visual information.

SightSync's prototype architecture emphasizes local/browser-side processing and local application storage for its current core functionality.

The application currently uses:

```text
Camera Input
     ↓
Vision Processing
     ↓
Application Result
```

rather than requiring a dedicated application database for memory and history.

Production deployment should additionally consider:

- Data minimization
- Explicit permissions
- Secure storage
- Image retention policies
- User-controlled deletion
- Privacy-preserving AI processing
- Protection of recognized personal information

---

# Current Project Status

The current project is a functional Android prototype with the following major areas implemented:

| Feature | Status |
|---|---|
| Home | Implemented |
| Understand | Implemented |
| Camera integration | Implemented |
| Browser camera fallback | Implemented |
| AI object detection | Implemented |
| YOLOS-Tiny integration | Implemented |
| Relative object positioning | Implemented |
| Potential obstacle detection | Implemented |
| Spatial memory | Implemented |
| Find Object flow | Implemented |
| Navigation prototype | Implemented |
| Voice guidance | Implemented |
| Speech interaction | Implemented |
| History | Implemented |
| Demo flow | Implemented |
| Local persistence | Implemented |
| Android / Capacitor | Implemented |

---

# Development Architecture

The main application logic follows a modular structure:

```text
User Interface
      │
      ├───────────────┐
      │               │
      ▼               ▼
Camera Service    Voice Service
      │               │
      ▼               ▼
Image Capture     Speech Output
      │
      ▼
Vision Service
      │
      ▼
YOLOS-Tiny
      │
      ▼
Detected Objects
      │
      ├──────────────┐
      │              │
      ▼              ▼
Scene Analysis   Hazard Analysis
      │              │
      └──────┬───────┘
             ▼
       Context Result
             │
      ┌──────┼───────┐
      ▼      ▼       ▼
   Memory   Find   Navigate
      │      │       │
      └──────┴───────┘
             │
             ▼
        Voice Guidance
             │
             ▼
           History
```

---

# Roadmap

## Current — Core Prototype

The current project focuses on:

- Scene understanding
- Object detection
- Object memory
- Find Object
- Hazard awareness
- Voice guidance
- Navigation prototype

---

## Next — On-Device AI

Potential improvements include:

- More robust real-time vision
- Improved offline inference
- Better object recognition
- Faster model loading
- More efficient mobile inference

---

## Future — Spatial Intelligence

Future development can extend the system toward:

- Object tracking
- Indoor mapping
- Persistent environmental memory
- Better spatial reasoning
- Personalized environments
- More advanced navigation assistance

---

# Future Features

Potential future improvements include:

### Advanced Scene Understanding

Generate richer descriptions of the environment.

Example:

```text
There is a chair slightly to your right
and a table ahead.
```

### Improved Object Tracking

Track objects across multiple camera frames instead of analyzing isolated frames.

### OCR

Recognize:

- Signs
- Labels
- Menus
- Documents
- Product packaging
- Printed text

### Improved Navigation

Combine object position, scene context, and additional sensors for more reliable navigation assistance.

### Offline AI

Improve local model execution so essential functionality can operate with limited or no network connectivity.

### Personalized Memory

Allow users to build persistent environmental memories for frequently visited locations.

### Wearable Integration

Future versions could explore integration with:

- Smart glasses
- Bluetooth devices
- Haptic feedback
- Wearable sensors

---

# Design Philosophy

SightSync is designed around three principles:

## 1. Simplicity

Information should be understandable quickly.

## 2. Accessibility

The system should reduce dependence on visual interaction wherever possible.

## 3. Context

Detection alone is not enough.

The intended pipeline is:

```text
Object
  ↓
Position
  ↓
Context
  ↓
Action
  ↓
Voice
```

---

# Example User Journey

A typical SightSync interaction can look like:

```text
1. Open SightSync

2. Select Understand

3. Start the camera

4. Point the phone toward the surroundings

5. Capture the scene

6. AI detects visible objects

7. SightSync determines their relative positions

8. Potential obstacles are identified

9. The result is presented on screen

10. Voice guidance communicates the result

11. User remembers an important object

12. Later, the user selects Find

13. SightSync searches for the remembered object

14. Navigation assistance can be started

15. Actions are recorded in History
```

---

# Example

Suppose the camera detects:

```text
Chair
Bottle
Laptop
```

SightSync can convert the raw detections into contextual information:

```text
Scene understood.

Chair slightly right.

Bottle ahead.

Laptop slightly left.
```

If the chair is classified as a potential obstacle, additional feedback can be provided:

```text
Potential obstacle:
Chair slightly right.
```

The information can then be spoken using the voice layer.

---

# Why SightSync?

SightSync focuses on a simple idea:

> Visual information should be easier to understand and act upon.

Instead of presenting raw computer-vision detections, the project combines:

```text
Vision
+
Spatial Context
+
Memory
+
Finding
+
Navigation
+
Voice
```

to create a more complete accessibility-oriented interaction.

---

# Project Goals

The long-term goal of SightSync is to develop a practical visual assistance system capable of helping users:

```text
Understand surroundings
        ↓
Remember objects
        ↓
Find objects
        ↓
Understand hazards
        ↓
Receive guidance
        ↓
Move with greater awareness
```

---

# Hackathon Demonstration

For a short live demonstration, the recommended flow is:

```text
HOME
 ↓
UNDERSTAND
 ↓
SCAN
 ↓
OBJECT DETECTION
 ↓
HAZARD
 ↓
REMEMBER
 ↓
FIND
 ↓
NAVIGATE
 ↓
VOICE
 ↓
HISTORY
```

This demonstrates the complete SightSync product concept in a single flow.

---

# Repository

GitHub:

https://github.com/sheema-sulthana/sightsync-app

---

# Project Information

**Project:** SightSync

**Tagline:** See less. Understand more.

**Platform:** Android / Web

**Application Type:** AI-powered visual assistance companion

**Primary Technology:** React + TypeScript + Capacitor

**AI Technology:** Hugging Face Transformers + YOLOS-Tiny

**Computer Vision:** Object Detection

**Persistence:** Local Storage

**Voice:** Speech Synthesis / Speech Recognition

---

# License

This project is currently intended for educational, research, and hackathon purposes.

A formal open-source license can be added according to the project's future distribution requirements.

---

# SightSync

### See less. Understand more.

**Vision → Understanding → Memory → Finding → Navigation → Voice**
