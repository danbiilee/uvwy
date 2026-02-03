# UVWY

U; Vibe With You - Livecode music, watch it move. Audio-reactive 3D visuals powered by Strudel.

## Features

- **Strudel Audio** - Pattern-based livecoding with dirt-samples
- **Auto-Reactive Visuals** - Audio events automatically trigger 3D effects
- **Cross-Modal Mapping** - Frequency to color, percussion to bloom/glitch
- **Flow Field Particles** - 8000 particles driven by Perlin noise
- **60FPS Performance** - Optimized Three.js + postprocessing pipeline

## Quick Start

```bash
npm install
npm run dev
# Open http://localhost:3000
```

1. Click play button (top-right) to enable audio
2. Edit code in the overlay editor
3. `Cmd/Ctrl+Enter` to evaluate
4. `Space` to play/pause
5. `Cmd/Ctrl+E` to toggle editor

## How It Works

Write Strudel code, visuals react automatically:

```javascript
$: s("[bd <hh 808oh>]*4").gain(0.8);
$: note("c2 g2").sound("sawtooth").lpf(400);
$: s("[alphabet:20 alphabet:21 alphabet:22 alphabet:24]/4").delay(0.3);
```

## Architecture

```
Strudel Code
    |
    v
Strudel Engine ---------> WebAudio (sound)
    |
    v
strudel-bridge (event detection)
    |
    v
Event Bus (dispatcher)
    |
    +---> KICK ----> Bloom Pulse
    +---> SNARE ---> Glitch + Shake
    +---> HAT -----> Noise Speed
    +---> BASS ----> Color/Flow Direction
```

## Audio-Visual Mapping

| Audio Event    | Visual Effect                   |
| -------------- | ------------------------------- |
| Kick (bd)      | Bloom pulse, particle burst     |
| Snare (sd)     | Glitch, camera shake            |
| Hi-hat (hh)    | Noise texture speed             |
| Bass frequency | Flow field direction, color hue |
| Pad/Lead       | Afterimage, color shift         |

## Tech Stack

- **Vite** + **TypeScript**
- **Strudel** - Audio pattern sequencing
- **Three.js** - 3D rendering
- **postprocessing** - Bloom, glitch, afterimage effects
- **CodeMirror 6** - Live code editor

## Keyboard Shortcuts

| Key              | Action        |
| ---------------- | ------------- |
| `Cmd/Ctrl+Enter` | Evaluate code |
| `Space`          | Play/Pause    |
| `Cmd/Ctrl+E`     | Toggle editor |
| `Escape`         | Hide editor   |

## License

MIT
