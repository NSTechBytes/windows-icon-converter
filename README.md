# Windows Icon Converter

A browser-based Windows Icon (`.ico`) generator for software developers, designers, and creators. Convert images into multi-resolution `.ico` files 100% client-side no image data ever leaves your browser.

![Windows Icon Converter Preview](.github/preview.png)

## Features

- **100% Client-Side Processing**: Image decoding, resizing, and binary `.ico` assembly run locally in the browser using HTML5 Canvas and typed arrays.
- **Supported Input Formats**: `PNG`, `JPG`, `JPEG`, `WEBP`, `BMP`, and `SVG` (with drag-and-drop, file picker, and a built-in sample image).
- **Multi-Resolution ICO Output**: Generate icons containing any combination of `16×16`, `24×24`, `32×32`, `48×48`, `64×64`, `128×128`, and `256×256` layers, with quick presets (*Standard Set*, *Select All*, *Clear*).
- **Scaling & Background Controls**:
  - **Scaling Modes**: *Contain* (preserve aspect ratio), *Cover* (fill canvas, center cropped), and *Crop* (center 1:1 square crop).
  - **Backgrounds**: *Transparent*, *White*, or *Custom Color*.
  - **Image Quality**: Toggleable smoothing for bicubic downsampling.
- **Frame Encoding Options**:
  - **Standard (PNG frames)**: Windows Vista / 7 / 8 / 10 / 11 compatible.
  - **Legacy Compatible (32-bit DIB / BMP frames)**: For older Windows targets and legacy tools.
- **Live Preview & Technical Inspection**: Inspect source metadata (dimensions, color depth, transparency, file size), preview every generated resolution, and verify embedded `.ico` layers before downloading.
- **Flexible Downloads**: Download the multi-resolution `.ico` file directly or export everything as a `.zip` package.

## Project Structure

```text
├── css/
│   └── style.css          # Application styles
├── js/
│   ├── app.js             # Application entry point & state wiring
│   ├── ico.js             # ICO binary container & frame encoder
│   ├── image.js           # Image loading, scaling, & canvas processing
│   └── ui.js              # DOM rendering, previews, & modals
├── index.html             # Main UI & layout
├── package.json           # Scripts and dependencies
├── tsconfig.json          # TypeScript configuration
└── vite.config.ts         # Vite configuration
```

## Run Locally

**Prerequisites:** [Node.js](https://nodejs.org/) 

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Start the development server:**
   ```bash
   npm run dev
   ```
   The app will be available at `http://localhost:3000`.

## Available Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Vite development server on port `3000` |
| `npm run build` | Build the production bundle to `dist/` |
| `npm run preview` | Preview the production build locally |
| `npm run lint` | Run `tsc --noEmit` type checking |
| `npm run clean` | Remove `dist/` and `server.js` |

## Developer Support

If **Windows Icon Converter** helps your workflow, you can support ongoing development via Patreon (configured in [.github/FUNDING.yml](.github/FUNDING.yml)):

- **Patreon:** [patreon.com/cw/nstechbytes](https://www.patreon.com/cw/nstechbytes)

## License

See project metadata and source headers (`Apache-2.0`).
