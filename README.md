# SRIKA - Gemini 3 Hackathon Edition

**"The Future of Gesture Gaming Co-Pilot"**

This repository contains the **Hackathon Build** of SRIKA, a gesture-controlled gaming interface enhanced with Google Gemini 1.5 Flash.

## 🚀 Features

*   **Gesture Engine**: Real-time hand tracking and gesture recognition using MediaPipe.
*   **Gemini Co-Pilot**: Context-aware AI assistant that analyzes your gameplay and provides strategic advice.
*   **Virtual Controller**: Maps gestures to Xbox 360 controller inputs via ViGEmBus.
*   **Transparent Overlay**: Seamlessly integrates with any game (tested with Tekken 8, Asphalt 9).
*   **Voice & Vision**: Multimodal interaction using Gemini's vision capabilities.

## 🛠️ Tech Stack

*   **Electron**: Cross-platform desktop framework.
*   **React + Vite**: High-performance UI.
*   **Python**: Backend for gesture processing and AI logic.
*   **Google Gemini API**: Protocol buffer-based multimodal AI.
*   **ViGEmBus**: Virtual Gamepad Emulation.

## 📦 Installation

### Prerequisites
1.  **Node.js** (v18+)
2.  **Python 3.10+** (Add to PATH)
3.  **ViGEmBus Driver** (Required for controller emulation)

### Setup
1.  Clone the repository:
    ```bash
    git clone https://github.com/FrigonF/Srika-Gemini-3-hackthon.git
    cd Srika-Gemini-3-hackthon
    ```

2.  Install dependencies:
    ```bash
    npm install
    ```

3.  Configure Environment:
    - Create a `.env` file in the root directory.
    - Add your Gemini API key:
      ```
      VITE_GEMINI_API_KEY=your_api_key_here
      ```

### Running in Dev Mode
```bash
npm run dev
# In a separate terminal
npm run electron
```
Or simply:
```bash
npm start
```

## 🎮 Building the Installer

To create a standalone Windows installer (.exe):

```bash
npm run package
```
This will generate the installer in the `dist` or `installers` directory.

## 📄 License
MIT License. Created for the Google Gemini 3 Hackathon.
