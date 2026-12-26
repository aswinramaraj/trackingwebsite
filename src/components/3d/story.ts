/** A story timeline. Weights are scroll lengths in screens; phase n starts where weight n does. */
function timeline(weights: readonly number[]) {
  const length = weights.reduce((a, b) => a + b, 0), phases = weights.length
  return {
    length, phases,
    /** Scroll position (in screens) at which a phase, or a fraction of one, begins. */
    timeOf(phase: number) {
      let t = 0
      for (let i = 0; i < phases; i++) { if (phase <= i + 1) return t + weights[i]! * Math.max(0, phase - i); t += weights[i]! }
      return t
    },
    /** Inverse: phase at a 0..1 share of the section. */
    phaseAt(share: number) {
      let t = Math.min(1, Math.max(0, share)) * length
      for (let i = 0; i < phases; i++) { if (t <= weights[i]!) return i + t / weights[i]!; t -= weights[i]! }
      return phases
    },
  }
}
export type Timeline = ReturnType<typeof timeline>

/**
 * Section 02, The Visibility Gap.
 * 0 descent · 1 one truck, running · 2 the lights go out · 3 En Vaahan is introduced in the dark · 4 the truck is marked · 5 end
 */
export const gap = timeline([0.7, 1, 0.6, 0.8, 1])
export const BLACKOUT = 2

/**
 * Section 03, The Connected Journey.
 * 0 the signal connects · 1 Meet En Vaahan · 2 every vehicle joins, seen from above · 3 the links meet at the dashboard
 * 4 four benefits · 5 closing line · 6 end
 */
export const solution = timeline([0.9, 1.1, 1.7, 1.1, 2.2, 1.3])

/** Section 04, Inside En Vaahan. 0 the room forms around the dashboard · 1 the camera enters the screen · 2 end, the working demo takes over */
export const command = timeline([1.5, 1])

/**
 * Section 05, Who we serve.
 * 0 the street at night · 1 the parked car reports a knock · 2 it leaves home · 3 along the road to the depot · 4 every vehicle and its status · 5 a van arrives · 6 end
 */
export const serve = timeline([0.6, 0.9, 1, 0.8, 0.9, 1.1])

export const copy = {
  journey: 'Every journey begins with a destination.',
  lost: 'But what happens when you lose visibility?',
  intro: 'One platform. Complete visibility.',
  marked: 'Every journey deserves visibility.',
}
export const solutionCopy = {
  connect: 'Now imagine knowing where every journey stands.',
  meet: 'Your vehicles. Your journeys. One connected platform.',
  network: 'Every vehicle, on one map.',
  networkText: 'Bring vehicle tracking and journey visibility together with En\u00a0Vaahan. A tracker in each vehicle reports where it is over the mobile network.',
  platform: 'And one place to see it all.',
  platformText: 'This is the En\u00a0Vaahan dashboard: where each vehicle is, who is driving, how far it has gone today and what needs attention.',
  dashboardAlt: 'The En Vaahan web dashboard with sample data: totals for vehicles, distance and alerts, a live map with vehicle markers, and a list of vehicles with their speed.',
  benefits: ['Know where your vehicles are.', 'Follow your journeys with greater visibility.', 'Bring your fleet into one connected view.', 'Make more informed operational decisions.'],
  close: 'One platform. Greater visibility. Smarter journeys.',
  sign: 'En\u00a0Vaahan. Every journey, connected.',
  sample: 'Our dashboard in 3D, sample data. Map © OpenStreetMap contributors',
}
export const platformCopy = {
  welcome: 'Welcome to your En\u00a0Vaahan command centre.',
  welcomeText: 'See your vehicles and journeys through one connected tracking platform.',
  roomAlt: 'A dark command centre at night. The En Vaahan dashboard fills the main screen, with the vehicle list and alerts on two side screens and a lit map table in front.',
  sample: 'Our app screens, sample data. Map © OpenStreetMap contributors',
  title: ['Your vehicles. Your journeys.', 'One intelligent view.'],
  text: 'Try it yourself. Pick a vehicle, see what its tracker last reported, and replay a trip it has finished.',
  end: 'One platform. Every vehicle. Greater visibility.',
  next: 'Built for every kind of journey.',
}
export const serveCopy = {
  title: 'For one vehicle, or a whole fleet.',
  text: 'One app for both. What changes is what you need to know.',
  parked: 'Parked outside. Still on your phone.',
  parkedText: 'If someone knocks or moves your vehicle, the tracker notices the vibration and you get an alert.',
  leaves: 'Know when it leaves home.',
  ownerFacts: ['Live location, speed and ignition', 'Every trip, kept for 180 days', 'An alert when it goes over your speed limit', 'View access for family, or a link that expires'],
  road: 'And when one vehicle becomes many?',
  status: 'Every vehicle, and what it is doing.',
  statusText: 'Who is moving, who has stopped and which tracker has gone quiet. No need to call each driver.',
  arrives: 'Know when they reach the site.',
  fleetFacts: ['Entry and exit alerts for areas you draw', 'Distance, driving and idle time, every day', 'Drivers, with licence expiry dates', 'Service history, costs and next due date'],
  homeAlt: 'A house at night with a white car in the driveway.',
  depotAlt: 'A depot at night seen from above, with vehicles in the bays and on the road outside.',
  sample: 'Demonstration data. Illustrated scene',
}
