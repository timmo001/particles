/**
 * An effect's particles: one sprite drawn many times over, with each one's
 * position kept in a GPU buffer that a TSL compute pass moves every frame.
 * They drift through a box, falling or rising on a slant, swaying and
 * spinning, and wrap round at its edges so they never run out; or they burst
 * out from points that pop one after another, as fireworks do. Their clock is
 * their own, moved by `tick`, so a video export can step it frame by frame
 * however long each frame takes to draw.
 */
import {
  exp,
  float,
  floor,
  Fn,
  hash,
  If,
  instancedArray,
  instanceIndex,
  mix,
  sin,
  smoothstep,
  texture,
  uniform,
  vec3,
} from "three/tsl";
import {
  CanvasTexture,
  Color,
  type ComputeNode,
  Sprite,
  SpriteNodeMaterial,
  SRGBColorSpace,
} from "three/webgpu";
import type { Effect } from "./define.ts";

/** The space the particles move through, centred on the origin. */
export interface ParticleBox {
  readonly width: number;
  readonly height: number;
  /** How far in front of and behind the middle they spread. */
  readonly depth: number;
}

export interface ParticleOptions {
  /** The space they move through, in the scene's units. */
  readonly box: ParticleBox;
  /**
   * The scene's units in a CSS pixel, as effects are sized in pixels. 1, the
   * default, suits a box the size of the screen in pixels.
   */
  readonly scale?: number;
  /** How faint the furthest back are, from 0 to 1. 0.7 by default. */
  readonly farOpacity?: number;
}

export interface Particles {
  readonly sprite: Sprite;
  /** Moves every particle by one frame, as far as the last `tick` says. */
  readonly step: ComputeNode;
  /** Moves the particles' clock on by `seconds`, before the next `step`. */
  readonly tick: (seconds: number) => void;
  readonly dispose: () => void;
}

/** Each particle's picture, in pixels. */
const spriteSize = 64;

/** About how many particles one burst flings out. */
const burstSize = 50;

/** How long a burst lasts, in seconds, before it pops again somewhere else. */
const burstLife = 2.4;

/** How quickly a burst's particles slow down once flung out. */
const burstDrag = 2.2;

/** A box the size of the screen in CSS pixels, so particles keep their size on every screen. */
export const screenBox = (width: number, height: number): ParticleBox => ({
  width,
  height,
  depth: 0.9,
});

/** The particles for `effect`, or `undefined` when it has none. */
export const particlesFor = (
  effect: Effect,
  { box, scale = 1, farOpacity = 0.7 }: ParticleOptions,
): Particles | undefined => {
  const { count } = effect;

  if (count <= 0) return undefined;

  const bursting = effect.motion === "burst";
  const angle = effect.angle ?? 0;
  const speed = effect.speed * scale;
  const drift = effect.drift * scale;
  const bursts = Math.max(1, Math.round(count / burstSize));
  const positions = new Float32Array(count * 3);
  const velocities = new Float32Array(count * 3);
  const tints = new Float32Array(count * 3);
  const seeds = new Float32Array(count);
  // Which burst each particle belongs to, and how far into its life it starts
  const burstOf = new Float32Array(count);
  const burstStart = new Float32Array(count);
  const tint = new Color();

  for (let index = 0; index < count; index++) {
    const seed = Math.random();
    const burst = index % bursts;
    // A few drift in front of the middle and more behind it, so they have depth
    const side = Math.random() < 0.35 ? 1 : -1;

    positions.set(
      [
        (Math.random() - 0.5) * box.width,
        (Math.random() - 0.5) * box.height,
        side * (0.3 + Math.random() * box.depth),
      ],
      index * 3,
    );

    if (bursting) {
      // Flung out round a ring, a little ragged, so each burst is a shell
      const heading = Math.random() * Math.PI * 2;
      const push = speed * (0.75 + Math.random() * 0.25);

      velocities.set(
        [Math.cos(heading) * push, Math.sin(heading) * push, 0],
        index * 3,
      );
    } else {
      const along = speed * (0.6 + seed * 0.8);

      velocities.set(
        [Math.sin(angle) * along, -Math.cos(angle) * along, 0],
        index * 3,
      );
    }

    burstOf[index] = burst;
    // Spread through a burst's life, with a little jitter so they don't tick
    // like a clock
    burstStart[index] =
      ((burst + ((burst * 0.618) % 1) * 0.5) / bursts) * burstLife;
    // A burst is all one colour, as a firework shell is
    tint.set(
      effect.colours[(bursting ? burst : index) % effect.colours.length] ??
        "#ffffff",
    );
    tints.set([tint.r, tint.g, tint.b], index * 3);
    seeds[index] = seed;
  }

  const position = instancedArray(positions, "vec3");
  const velocity = instancedArray(velocities, "vec3");
  const colour = instancedArray(tints, "vec3");
  const seed = instancedArray(seeds, "float");
  const burstIndex = instancedArray(burstOf, "float");
  const burstOffset = instancedArray(burstStart, "float");
  // How far through its burst each particle is, from 0 to 1
  const life = instancedArray(new Float32Array(count), "float");
  const halfWidth = box.width / 2;
  const halfHeight = box.height / 2;
  const time = uniform(0);
  const deltaTime = uniform(0);

  const flow = Fn(() => {
    const at = position.element(instanceIndex);
    const own = seed.element(instanceIndex);
    const sway = sin(time.mul(0.9).add(own.mul(6.2832))).mul(drift);

    at.addAssign(
      velocity
        .element(instanceIndex)
        .add(vec3(sway, 0, 0))
        .mul(deltaTime),
    );

    If(at.y.lessThan(-halfHeight), () => {
      at.y.addAssign(box.height);
    });

    If(at.y.greaterThan(halfHeight), () => {
      at.y.subAssign(box.height);
    });

    If(at.x.lessThan(-halfWidth), () => {
      at.x.addAssign(box.width);
    });

    If(at.x.greaterThan(halfWidth), () => {
      at.x.subAssign(box.width);
    });
  });

  const burst = Fn(() => {
    const at = position.element(instanceIndex);
    const flung = velocity.element(instanceIndex);
    const since = time.add(burstOffset.element(instanceIndex));
    const round = floor(since.div(burstLife));
    const age = since.sub(round.mul(burstLife));
    // Each round of each burst pops somewhere new, mostly in the upper half
    const key = burstIndex.element(instanceIndex).add(round.mul(61));

    const centreX = hash(key)
      .sub(0.5)
      .mul(box.width * 0.8);

    const centreY = hash(key.add(7))
      .sub(0.5)
      .mul(box.height * 0.5)
      .add(box.height * 0.12);

    const spread = float(1)
      .sub(exp(age.mul(-burstDrag)))
      .div(burstDrag);

    const fall = age.mul(age).mul(drift * 0.5);

    at.x.assign(centreX.add(flung.x.mul(spread)));
    at.y.assign(centreY.add(flung.y.mul(spread)).sub(fall));
    life.element(instanceIndex).assign(age.div(burstLife));
  });

  const step = (bursting ? burst : flow)().compute(count);

  const canvas = new OffscreenCanvas(spriteSize, spriteSize);
  const paint = canvas.getContext("2d");

  if (paint !== null) effect.draw(paint, spriteSize);

  const spriteMap = new CanvasTexture(canvas);

  spriteMap.colorSpace = SRGBColorSpace;
  // Premultiplied, so the clear edges don't blend in black as the sprite
  // shrinks and turn small white particles grey
  spriteMap.premultiplyAlpha = true;

  const look = texture(spriteMap);
  const ownSeed = seed.toAttribute();

  const material = new SpriteNodeMaterial({
    transparent: true,
    depthWrite: false,
  });

  const at = position.toAttribute();

  // Further back is fainter, as if through the air
  const nearness = mix(
    float(farOpacity),
    float(1),
    smoothstep(-(0.3 + box.depth), box.depth, at.z),
  );

  const glint = sin(time.mul(2.4).add(ownSeed.mul(40)))
    .mul(0.5)
    .add(0.5);

  const age = life.toAttribute();

  // A burst flashes up, then fades and shrinks as it falls away
  const fade = bursting
    ? smoothstep(0, 0.03, age).mul(float(1).sub(age).pow(1.6))
    : float(1);

  const shrink = bursting ? float(1).sub(age.mul(0.5)) : float(1);

  material.positionNode = at;
  // Spread evenly, so no handful of particles dwarfs the rest
  material.scaleNode = mix(
    float(effect.size[0] * scale),
    float(effect.size[1] * scale),
    ownSeed,
  ).mul(shrink);
  material.rotationNode = time.mul(effect.spin).mul(ownSeed.sub(0.5).mul(2));
  // The texture is premultiplied, so divide by its alpha to get the true
  // colour back
  material.colorNode = look.rgb
    .div(look.a.max(0.001))
    .mul(colour.toAttribute());
  material.opacityNode = look.a
    .mul(nearness)
    .mul(fade)
    .mul(effect.twinkle ? glint : 1);

  const sprite = new Sprite(material);

  sprite.count = count;
  sprite.frustumCulled = false;

  return {
    sprite,
    step,
    tick: (seconds) => {
      time.value += seconds;
      deltaTime.value = seconds;
    },
    dispose: () => {
      material.dispose();
      spriteMap.dispose();
    },
  };
};
