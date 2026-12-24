/** Shared by scroll (writer) and the render loop (reader). Plain object: no React renders per frame. */
export const journey = {
  /** scroll position inside the film in px, and its smoothed value (-1 = not started) */
  target: 0, y: -1,
  /** px where the highway act starts, where the solution starts, where the command centre starts, and where the film ends */
  land: 1, fleet: 2, room: 3, end: 4,
  /** 1 Earth, 2 the visibility gap, 3 the connected journey */
  act: 1 as 1 | 2 | 3,
  /** act 1: orbit (0) to India's city lights (1) */
  space: 0,
  /** act 2: story phase, 0..5, staying at 5 afterwards (see components/3d/story.ts) */
  phase: 0,
  /** act 3: story phase, 0..6 */
  sol: 0,
  /** section 04, still act 3: story phase, 0..2 */
  cmd: 0,
  /** 0 = lights on, 1 = blackout. Runs in real time once triggered, so it is sudden at any scroll speed. */
  dark: 0,
  /** light spreading back out from the marked truck, 0..1 */
  reveal: 0,
  /** strength of the GPS signal around the truck, 0..1 */
  signal: 0,
  /** metres from the truck up to which roads and vehicles have been connected */
  reach: 0,
  /** metres the road has moved */
  travelled: 0, speed: 1,
  /** -1..1 */
  pointerX: 0, pointerY: 0,
}

/** DOM elements positioned by the render loop. */
export const placeEls: (HTMLDivElement | null)[] = []
export const mark: { el: HTMLDivElement | null } = { el: null }
