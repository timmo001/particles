/**
 * The gallery's script: one full-screen canvas on three's WebGPURenderer,
 * with a button for each effect showing its shape, and a choice of
 * backgrounds to check they show on light and dark alike.
 */
import { OrthographicCamera, Scene, WebGPURenderer } from "three/webgpu";
import {
  effects,
  particlesFor,
  screenBox,
  type Effect,
  type EffectName,
  type Particles,
} from "../src/index.ts";

const backgrounds = ["dark", "light", "cream", "dusk"] as const;

const effectBar = document.querySelector("#effects");
const backgroundBar = document.querySelector("#backgrounds");

// The page's one paragraph, for when there's no GPU
const message = document.querySelector("p");

/** "shootingStars" as "Shooting stars". */
const label = (name: string) => {
  const words = name.replace(/([A-Z])/g, " $1").toLowerCase();

  return words.charAt(0).toUpperCase() + words.slice(1);
};

/** The effect's shape in its first colour, as a small picture. */
const iconFor = (effect: Effect) => {
  const canvas = document.createElement("canvas");
  const offscreen = new OffscreenCanvas(64, 64);
  const paint = offscreen.getContext("2d");

  canvas.width = 64;
  canvas.height = 64;

  if (paint !== null) {
    effect.draw(paint, 64);
    paint.globalCompositeOperation = "source-in";
    paint.fillStyle = effect.colours[0] ?? "#fff";
    paint.fillRect(0, 0, 64, 64);
  }

  canvas.getContext("2d")?.drawImage(offscreen, 0, 0);

  const image = document.createElement("img");

  image.src = canvas.toDataURL();
  image.alt = "";

  return image;
};

const press = (bar: Element | null, pressed: Element) => {
  for (const button of bar?.querySelectorAll("button") ?? []) {
    button.setAttribute("aria-pressed", String(button === pressed));
  }
};

const canvas = document.createElement("canvas");

document.body.prepend(canvas);

const renderer = new WebGPURenderer({ canvas, alpha: true, antialias: true });

try {
  await renderer.init();
} catch (error) {
  if (message !== null) {
    message.hidden = false;
    message.textContent = `This browser has no GPU to draw with: ${String(error)}`;
  }

  throw error;
}

const scene = new Scene();
const camera = new OrthographicCamera();

camera.position.z = 5;

let chosen: EffectName = "snow";
let particles: Particles | undefined;
let last = performance.now();

const layOut = () => {
  const box = screenBox(innerWidth, innerHeight);

  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(innerWidth, innerHeight, false);
  camera.left = -box.width / 2;
  camera.right = box.width / 2;
  camera.top = box.height / 2;
  camera.bottom = -box.height / 2;
  camera.updateProjectionMatrix();

  if (particles !== undefined) {
    scene.remove(particles.sprite);
    particles.dispose();
  }

  particles = particlesFor(effects[chosen], { box });

  if (particles !== undefined) scene.add(particles.sprite);
};

const names = Object.keys(effects).filter(
  (name): name is EffectName => name in effects,
);

for (const name of names) {
  const button = document.createElement("button");

  button.type = "button";
  button.append(iconFor(effects[name]), label(name));
  button.setAttribute("aria-pressed", String(name === chosen));
  button.addEventListener("click", () => {
    chosen = name;
    press(effectBar, button);
    layOut();
  });
  effectBar?.append(button);
}

for (const background of backgrounds) {
  const button = document.createElement("button");

  button.type = "button";
  button.textContent = label(background);
  button.setAttribute("aria-pressed", String(background === "dark"));
  button.addEventListener("click", () => {
    document.body.dataset.background = background;
    press(backgroundBar, button);
  });
  backgroundBar?.append(button);
}

let resizeTimer: ReturnType<typeof setTimeout> | undefined;

addEventListener("resize", () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(layOut, 200);
});

layOut();

void renderer.setAnimationLoop((now: number) => {
  const step = Math.min((now - last) / 1000, 0.1);

  last = now;

  if (particles === undefined) return;

  particles.tick(step);
  void renderer.compute(particles.step);
  renderer.render(scene, camera);
});
