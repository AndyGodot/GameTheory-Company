# Finalized Unity WebGL Game Deployment

This repository contains the final build for our Unity WebGL game as well as scripts to automate the build process. The game is designed for both quick web access via GitHub Pages and deeper engagement on standalone platforms.

## How to Deploy on GitHub Pages

1. **Build Your WebGL Game in Unity:**
   - Open your project in Unity.
   - Navigate to **File → Build Settings**.
   - Select **WebGL** as your target platform.
   - Adjust the Player Settings for optimal performance.
   - Click **Build** and choose the output path (e.g., `Builds/WebGL`).

2. **Prepare the Repository:**
   - Ensure the following files are included:
     - `index.html` (loads the Unity WebGL build)
     - `style.css` (custom styling for the page)
     - The **Build** folder containing your Unity WebGL build (including files like `UnityLoader.js` and `GameBuild.json`).
     - `README.md` (this file)

3. **Deploy to GitHub Pages:**
   - Push your repository to GitHub.
   - In your repository, go to **Settings** → **Pages**.
   - Select the branch (e.g., `main`) and folder (e.g., `/ (root)` if your HTML file is in the repository root, or specify the folder where it exists).
   - Save your settings and GitHub Pages will provide a URL where your game is live.

## Target Platforms

- **Standalone Builds (Windows, macOS, Linux):**
  - Recommended for deeper engagement.
  - Distribute via Steam or Itch.io.

- **Web Deployment (WebGL):**
  - Provides easy access directly from browsers.
  - Great for demos and reaching a broader audience with minimal downloads.

## Optimization and Testing

- **Bug Testing:**  
  Conduct playtesting internally and externally. Fix any game-breaking issues and optimize scripts.
  
- **Performance Optimization:**  
  Minimize draw calls, optimize assets, and use Unity's Profiler along with Addressables for memory management.

Enjoy playing and sharing your game!