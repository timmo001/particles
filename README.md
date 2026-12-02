# Particles

Particle effects for [three.js](https://threejs.org): snow, confetti, leaves, petals, stars, hearts, bubbles, fireflies, balloons, embers, sparkle, shooting stars, rain and fireworks. A TSL compute pass moves them on the GPU and each is drawn as a sprite, so thousands cost very little. It runs on three's `WebGPURenderer`, which falls back to WebGL 2 by itself.

It's shared by [Cardstock](https://github.com/timmo001/cardstock) and [Overlay effects for Home Assistant](https://github.com/timmo001/ha-overlay-effects).

## Install

```sh
npm install @timmo001/particles three
```

## Use

Every effect is sized in CSS pixels. For a full-screen overlay, give it a box the size of the screen and an orthographic camera to match:

```ts
import { OrthographicCamera, Scene, WebGPURenderer } from "three/webgpu";
import { effects, particlesFor, screenBox } from "@timmo001/particles";

const renderer = new WebGPURenderer({ alpha: true });
await renderer.init();

const box = screenBox(innerWidth, innerHeight);
const camera = new OrthographicCamera(
    -box.width / 2,
    box.width / 2,
    box.height / 2,
    -box.height / 2,
);
camera.position.z = 5;

const scene = new Scene();
const snow = particlesFor(effects.snow, { box });

if (snow !== undefined) scene.add(snow.sprite);

let last = performance.now();

renderer.setAnimationLoop((now) => {
    snow?.tick(Math.min((now - last) / 1000, 0.1));
    last = now;
    if (snow !== undefined) renderer.compute(snow.step);
    renderer.render(scene, camera);
});
```

In a scene with its own units, pass the box in those units and `scale`, the scene's units in a CSS pixel. `farOpacity` sets how faint the furthest back are, from 0 to 1.

`tick` moves the particles' own clock, so a video export can step it a frame at a time.

## Effects

| Effect          | What it does                                   |
| --------------- | ---------------------------------------------- |
| `snow`          | Crisp six-armed snowflakes drift down          |
| `confetti`      | Confetti tumbles down                          |
| `hearts`        | Hearts float up                                |
| `sparkle`       | Sparkles hang in the air and glint             |
| `leaves`        | Autumn leaves tumble down                      |
| `petals`        | Blossom petals flutter down                    |
| `stars`         | Little gold stars fall and twinkle             |
| `bubbles`       | Bubbles float up                               |
| `fireflies`     | Fireflies glow as they drift upwards           |
| `balloons`      | Balloons on strings float up                   |
| `embers`        | Orange sparks rise and flicker                 |
| `shootingStars` | A few shooting stars streak across at an angle |
| `fireworks`     | Fireworks burst one after another and fade     |
| `rain`          | Rain falls in fast, thin streaks               |

Write your own with `defineEffect`: a count, colours, a size range, a speed, a sway, a spin, whether it twinkles, an optional slant or burst motion, and a function that draws one particle in white.

## Gallery

`mise run gallery` serves a page with every effect running full screen, over light and dark backgrounds. `mise run gallery:build` builds it into one HTML file in `gallery/dist`.
