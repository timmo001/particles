/**
 * What an effect is: how many particles, their colours, sizes and motion, and
 * the shape each one is drawn as. The renderer moves them on the GPU, so an
 * effect is data plus one small 2D drawing. Lengths are in CSS pixels, and a
 * scene in other units scales them with `particlesFor`'s `scale`.
 */

export interface Effect {
  /** How many particles at once. */
  readonly count: number;
  /** Each particle takes one of these, or each burst does. */
  readonly colours: readonly string[];
  /** The smallest and largest particle, spread evenly between them. */
  readonly size: readonly [number, number];
  /** How fast they fall, a second. Below 0, they rise. */
  readonly speed: number;
  /** How fast they sway from side to side, a second. */
  readonly drift: number;
  /** How fast they turn, in radians a second. */
  readonly spin: number;
  /** Whether they glint on and off. */
  readonly twinkle: boolean;
  /**
   * The slant of their path, in radians from straight down, so above 0 they
   * head to the right as they fall. Draw the sprite on the same slant, as it
   * doesn't turn to follow. Straight down when left out.
   */
  readonly angle?: number;
  /**
   * How they move: `drift` steadily through the box, wrapping round at its
   * edges, or `burst` out from points that pop one after another and fade,
   * as fireworks do. A burst flings each particle out at `speed`, and `drift`
   * is how fast they then fall, a second squared. Drift when left out.
   */
  readonly motion?: "drift" | "burst";
  /** Draws one particle in white on a clear square canvas of `size` pixels. */
  readonly draw: (
    paint: OffscreenCanvasRenderingContext2D,
    size: number,
  ) => void;
}

/** Declares an effect, checking it against `Effect`. */
export const defineEffect = <const E extends Effect>(effect: E): E => effect;
