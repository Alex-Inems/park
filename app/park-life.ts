/** Park-day clock and civic routines. Everyone has a reason to be where they are. */

export const SHOW_NPCS: boolean = false;
export const SHOW_ACTIONS: boolean = false;
export const SHOW_QUESTS: boolean = false;
export const SHOW_CASH: boolean = false;
export const SHOW_FIRST_PERSON: boolean = false;
export const PARK_HOUR_SECONDS = 16;
export const DAY_START = 10.75;

export type CivicKind =
  | "resident"
  | "worker"
  | "business"
  | "student"
  | "teacher"
  | "driver"
  | "taxi"
  | "bus"
  | "motor"
  | "police"
  | "security"
  | "doctor"
  | "nurse"
  | "vendor"
  | "restaurant"
  | "shop"
  | "construction"
  | "delivery"
  | "tourist"
  | "child"
  | "elder"
  | "pedestrian"
  | "emergency";

export type LandmarkId =
  | "gate"
  | "gazebo"
  | "pond"
  | "pool"
  | "cream"
  | "creamWork"
  | "pingA"
  | "pingB"
  | "cardsA"
  | "cardsB"
  | "station"
  | "desk"
  | "gatePost"
  | "poolPost"
  | "bench0"
  | "bench2"
  | "bench4"
  | "fenceW"
  | "pathE"
  | "pathW"
  | "clinic"
  | "home0"
  | "home1"
  | "home2"
  | "home3"
  | "home4"
  | "home5"
  | "home6"
  | "home7";

export type Doing = "stand" | "sit" | "work" | "play";

export type Beat = {
  from: number;
  to: number;
  at: LandmarkId;
  doing: Doing;
  lines: string[];
  exact?: boolean;
};

export type CitizenSpec = {
  kind: CivicKind;
  job: string;
  female: boolean;
  police: boolean;
  child?: boolean;
  elder?: boolean;
  speed: number;
  slot: number;
  beats: Beat[];
};

export type RideSpec = {
  kind: CivicKind;
  job: string;
  female: boolean;
  police: boolean;
  speed: number;
  stopPause: number;
  lines: string[];
  stops: LandmarkId[];
};

type Spot = { x: number; z: number };

const LANDMARKS: Record<LandmarkId, Spot> = {
  gate: { x: 0, z: 15.2 },
  gazebo: { x: 0.15, z: 0.1 },
  pond: { x: 8.4, z: -1.5 },
  pool: { x: 8.05, z: -6.85 },
  cream: { x: -4.35, z: 10.55 },
  creamWork: { x: -2.76, z: 11.17 },
  pingA: { x: -8.42, z: 8.04 },
  pingB: { x: -4.79, z: 9.16 },
  cardsA: { x: -8.88, z: 2.45 },
  cardsB: { x: -9.52, z: 3.96 },
  station: { x: 3.35, z: 13.15 },
  desk: { x: 3.55, z: 14.35 },
  gatePost: { x: 2.75, z: 14.55 },
  poolPost: { x: 8.15, z: -7.15 },
  bench0: { x: Math.cos(0) * 5.7, z: Math.sin(0) * 5.7 },
  bench2: { x: Math.cos((2 / 6) * Math.PI * 2) * 5.7, z: Math.sin((2 / 6) * Math.PI * 2) * 5.7 },
  bench4: { x: Math.cos((4 / 6) * Math.PI * 2) * 5.7, z: Math.sin((4 / 6) * Math.PI * 2) * 5.7 },
  fenceW: { x: -13.1, z: 1.1 },
  pathE: { x: 9.6, z: 6.2 },
  pathW: { x: -9.4, z: 6.0 },
  clinic: { x: 2.15, z: 13.55 },
  home0: { x: -12.4, z: 7.2 },
  home1: { x: 12.0, z: 6.8 },
  home2: { x: -11.2, z: -9.4 },
  home3: { x: 12.4, z: -4.2 },
  home4: { x: -8.5, z: 13.2 },
  home5: { x: 6.4, z: 13.8 },
  home6: { x: -13.0, z: -2.2 },
  home7: { x: 13.2, z: 2.4 },
};

function beat(from: number, to: number, at: LandmarkId, doing: Doing, lines: string[], exact = false): Beat {
  return { from, to, at, doing, lines, exact };
}

export function setDeskLandmark(x: number, z: number) {
  LANDMARKS.desk = { x, z };
}

export function parkHour(elapsed: number) {
  const hour = DAY_START + elapsed / PARK_HOUR_SECONDS;
  return ((hour % 24) + 24) % 24;
}

export function currentBeat(beats: Beat[], hour: number): Beat {
  for (const item of beats) {
    if (item.from <= item.to) {
      if (hour >= item.from && hour < item.to) return item;
    } else if (hour >= item.from || hour < item.to) {
      return item;
    }
  }
  const fallback = beats[0];
  if (!fallback) throw new Error("Citizen has no schedule");
  return fallback;
}

export function spotFor(at: LandmarkId, slot: number, exact?: boolean) {
  const spot = LANDMARKS[at] ?? LANDMARKS.gazebo;
  if (exact) return { x: spot.x, z: spot.z };
  const angle = slot * 1.7;
  const radius = 0.42 + (slot % 3) * 0.12;
  return { x: spot.x + Math.cos(angle) * radius, z: spot.z + Math.sin(angle) * radius };
}

export function routeFor(stops: LandmarkId[]) {
  return stops.map((id) => LANDMARKS[id] ?? LANDMARKS.gate);
}

export const CIVIC_PEOPLE: CitizenSpec[] = [
  {
    kind: "resident",
    job: "Resident",
    female: true,
    police: false,
    speed: 3.6,
    slot: 0,
    beats: [
      beat(6, 8, "home0", "stand", ["Heading out. The park is my morning walk."]),
      beat(8, 12, "gazebo", "sit", ["I live around here. The gazebo is my office today."]),
      beat(12, 14, "cream", "stand", ["Lunch is a scoop if I have the cash."]),
      beat(14, 18, "pond", "stand", ["I come down to the water after work thoughts."]),
      beat(18, 21, "bench2", "sit", ["Evenings here feel like a small holiday."]),
      beat(21, 6, "home0", "sit", ["Home for the night. The park keeps going without me."]),
    ],
  },
  {
    kind: "worker",
    job: "Park worker",
    female: false,
    police: false,
    speed: 3.9,
    slot: 1,
    beats: [
      beat(7, 8, "gate", "stand", ["On the clock. Checking the grounds first."]),
      beat(8, 12, "pathE", "work", ["Keeping the east path clear."]),
      beat(12, 13, "cream", "stand", ["Short break. Then back on the paths."]),
      beat(13, 17, "pathW", "work", ["West side next. Bins, benches, then the fence."]),
      beat(17, 19, "gate", "stand", ["Shift is wrapping. Gate still needs a person."]),
      beat(19, 7, "home1", "sit", ["Off shift. See you on the grounds tomorrow."]),
    ],
  },
  {
    kind: "student",
    job: "Student",
    female: true,
    police: false,
    speed: 4.1,
    slot: 2,
    beats: [
      beat(7, 8, "gate", "stand", ["Class is under the gazebo today."]),
      beat(8, 12, "gazebo", "sit", ["Notes first. Then I can look at the pond."]),
      beat(12, 14, "cream", "stand", ["Study break. Vanilla if they still have it."]),
      beat(14, 16, "gazebo", "sit", ["One more hour of reading, then I am free."]),
      beat(16, 19, "pond", "stand", ["Done with class. Just walking the water."]),
      beat(19, 7, "home5", "sit", ["Homework later. The park is quieter at night."]),
    ],
  },
  {
    kind: "teacher",
    job: "Teacher",
    female: false,
    police: false,
    speed: 3.5,
    slot: 3,
    beats: [
      beat(7, 8, "gazebo", "stand", ["Setting up. The gazebo is the classroom."]),
      beat(8, 12, "gazebo", "work", ["Stay with the page. We finish this together."]),
      beat(12, 13, "bench0", "sit", ["They get a break. I get a bench."]),
      beat(13, 16, "gazebo", "work", ["Afternoon lesson. Then you can run to the pond."]),
      beat(16, 18, "pond", "stand", ["Class dismissed. I walk the long way home."]),
      beat(18, 7, "home4", "sit", ["Marking later. The park can rest."]),
    ],
  },
  {
    kind: "tourist",
    job: "Tourist",
    female: false,
    police: false,
    speed: 3.3,
    slot: 4,
    beats: [
      beat(9, 11, "gate", "stand", ["Just arrived. Where is the sign?"]),
      beat(11, 13, "gazebo", "stand", ["This gazebo is the postcard, right?"]),
      beat(13, 15, "pond", "stand", ["I would have missed the pond if I stayed on the path."]),
      beat(15, 17, "pool", "stand", ["Did not expect a pool in the park."]),
      beat(17, 19, "cream", "stand", ["Last stop is ice cream, then I wander."]),
      beat(19, 9, "bench4", "sit", ["Might stay until the lamps come on."]),
    ],
  },
  {
    kind: "child",
    job: "Kid",
    female: true,
    police: false,
    child: true,
    speed: 4.4,
    slot: 5,
    beats: [
      beat(8, 10, "home2", "stand", ["Can we go to the flowers now?"]),
      beat(10, 12, "gazebo", "play", ["Race you to the middle!"]),
      beat(12, 14, "pond", "play", ["Do not fall in. I am only looking."]),
      beat(14, 16, "cream", "stand", ["If there is strawberry I am staying."]),
      beat(16, 18, "bench2", "stand", ["One more loop around the benches."]),
      beat(18, 8, "home2", "sit", ["Home. Tomorrow we do the pond again."]),
    ],
  },
  {
    kind: "elder",
    job: "Neighbor",
    female: false,
    police: false,
    elder: true,
    speed: 2.25,
    slot: 6,
    beats: [
      beat(7, 10, "bench0", "sit", ["Same bench most mornings. That is the point."]),
      beat(10, 12, "pond", "stand", ["Slow walk to the water. No rush."]),
      beat(12, 16, "bench4", "sit", ["I watch the park from here. It still works."]),
      beat(16, 18, "cream", "stand", ["A small scoop. Then back to the bench."]),
      beat(18, 20, "bench0", "sit", ["Lamps soon. I will head in after that."]),
      beat(20, 7, "home6", "sit", ["The young ones can keep the night."]),
    ],
  },
  {
    kind: "construction",
    job: "Builder",
    female: false,
    police: false,
    speed: 3.4,
    slot: 7,
    beats: [
      beat(7, 8, "gate", "stand", ["Tools are already at the west fence."]),
      beat(8, 12, "fenceW", "work", ["Fence post is leaning. I am on it."]),
      beat(12, 13, "pathW", "stand", ["Water, then back to the posts."]),
      beat(13, 17, "fenceW", "work", ["Still on the west line. Stay clear of the work."]),
      beat(17, 18, "gate", "stand", ["Packing up. Path should hold overnight."]),
      beat(18, 7, "home3", "sit", ["Off the site. The fence can wait until morning."]),
    ],
  },
  {
    kind: "doctor",
    job: "Doctor",
    female: true,
    police: false,
    speed: 3.7,
    slot: 8,
    beats: [
      beat(7, 8, "clinic", "stand", ["Clinic is the station porch. Come if you need us."]),
      beat(8, 12, "clinic", "work", ["Anyone hurt on the paths, send them here."]),
      beat(12, 13, "bench0", "sit", ["Quick sit. Then I walk the grounds."]),
      beat(13, 16, "pathE", "stand", ["Checking who is out in the heat."]),
      beat(16, 19, "clinic", "work", ["Back at the porch until evening."]),
      beat(19, 7, "home1", "sit", ["Call the station if it is an emergency."]),
    ],
  },
  {
    kind: "nurse",
    job: "Nurse",
    female: true,
    police: false,
    speed: 3.8,
    slot: 9,
    beats: [
      beat(8, 10, "clinic", "work", ["I am with the doctor until late morning."]),
      beat(10, 13, "pool", "stand", ["Pool deck first. No running, please."]),
      beat(13, 15, "pond", "stand", ["Water and heat. I keep an eye on both."]),
      beat(15, 18, "clinic", "work", ["Back on the porch if you feel dizzy."]),
      beat(18, 20, "gate", "stand", ["Last check at the gate, then I am done."]),
      beat(20, 8, "home5", "sit", ["Night is for security. We are on in the morning."]),
    ],
  },
  {
    kind: "vendor",
    job: "Street vendor",
    female: false,
    police: false,
    speed: 3.2,
    slot: 10,
    beats: [
      beat(8, 11, "gate", "work", ["Cold drinks by the gate. I move with the crowd."]),
      beat(11, 14, "cream", "stand", ["Best spot is next to the scoops."]),
      beat(14, 17, "pathE", "work", ["Walking the east path if you want something."]),
      beat(17, 19, "gazebo", "stand", ["Last sales under the gazebo."]),
      beat(19, 8, "home4", "sit", ["Cart is packed. See you by the gate tomorrow."]),
    ],
  },
  {
    kind: "bus",
    job: "Bus driver",
    female: false,
    police: false,
    speed: 3.1,
    slot: 11,
    beats: [
      beat(6, 8, "gate", "stand", ["First stop is the gate. Stay clear of the turn."]),
      beat(8, 10, "pathE", "stand", ["East stop. Next is the pond."]),
      beat(10, 12, "pond", "stand", ["Pond stop. Pool is after this."]),
      beat(12, 14, "pool", "stand", ["Pool stop. We loop back toward the gate."]),
      beat(14, 16, "pathW", "stand", ["West stop. Then the gate again."]),
      beat(16, 18, "gate", "stand", ["Last daytime loop. I sit after this."]),
      beat(18, 6, "home7", "sit", ["Bus is parked. The park still has the scooters."]),
    ],
  },
  {
    kind: "shop",
    job: "Shop owner",
    female: true,
    police: false,
    speed: 3.2,
    slot: 12,
    beats: [
      beat(7, 8, "creamWork", "work", ["Opening up. Vanilla, chocolate, or strawberry?", "The cone is warm and the scoop is cold."], true),
      beat(8, 20, "creamWork", "work", ["Vanilla, chocolate, or strawberry?", "The cone is warm and the scoop is cold.", "Want a second scoop?"], true),
      beat(20, 21, "cream", "stand", ["Closing the hatch. Come back in the morning for a scoop."]),
      beat(21, 7, "home0", "sit", ["Stand is shut. I live close, so I walk."]),
    ],
  },
  {
    kind: "restaurant",
    job: "Stand helper",
    female: false,
    police: false,
    speed: 3.5,
    slot: 13,
    beats: [
      beat(8, 12, "cream", "work", ["I help at the stand until lunch."]),
      beat(12, 14, "bench4", "sit", ["Break. She can handle the scoops."]),
      beat(14, 19, "cream", "work", ["Back on cones. Ask her if you want the flavors."]),
      beat(19, 8, "home4", "sit", ["Kitchen is the cart. We are done for the night."]),
    ],
  },
  {
    kind: "worker",
    job: "Table tennis",
    female: false,
    police: false,
    speed: 3.8,
    slot: 14,
    beats: [
      beat(9, 12, "pingA", "play", ["Nice serve.", "That one clipped the edge.", "Your point."], true),
      beat(12, 13, "cream", "stand", ["Rally later. Scoop first."]),
      beat(13, 18, "pingA", "play", ["Ready when you are.", "Good rally."], true),
      beat(18, 9, "home6", "sit", ["Net stays up. We play again tomorrow."]),
    ],
  },
  {
    kind: "worker",
    job: "Table tennis",
    female: true,
    police: false,
    speed: 3.8,
    slot: 15,
    beats: [
      beat(9, 12, "pingB", "play", ["I can return that.", "Ready when you are.", "Good rally."], true),
      beat(12, 13, "pond", "stand", ["Stretch at the water, then we play."]),
      beat(13, 18, "pingB", "play", ["Your serve.", "That was close."], true),
      beat(18, 9, "home3", "sit", ["Arms are done. See you at the table."]),
    ],
  },
  {
    kind: "resident",
    job: "Card player",
    female: true,
    police: false,
    speed: 3.0,
    slot: 16,
    beats: [
      beat(11, 13, "bench2", "sit", ["Warming up. Cards after lunch."]),
      beat(13, 19, "cardsA", "sit", ["Your turn.", "I think you are bluffing.", "One more hand."], true),
      beat(19, 11, "home2", "sit", ["I left the deck on the table. Do not steal my luck."]),
    ],
  },
  {
    kind: "elder",
    job: "Card player",
    female: false,
    police: false,
    elder: true,
    speed: 2.4,
    slot: 17,
    beats: [
      beat(12, 13, "cardsB", "sit", ["I sit first. He can deal when he arrives."], true),
      beat(13, 19, "cardsB", "sit", ["Pass me a card.", "That was a lucky draw.", "I am keeping this one."], true),
      beat(19, 12, "home7", "sit", ["Same seats tomorrow. I like a table that does not move."]),
    ],
  },
  {
    kind: "police",
    job: "Desk officer",
    female: true,
    police: true,
    speed: 3.4,
    slot: 18,
    beats: [
      beat(7, 8, "station", "stand", ["Opening the station. Gold seats are ours."]),
      beat(8, 20, "desk", "sit", ["This is the station. The gold seats are ours.", "Park the scooter and come inside if you need us.", "We watch the paths from here."], true),
      beat(20, 7, "station", "stand", ["Night watch from the porch. Knock if you need us."]),
    ],
  },
  {
    kind: "security",
    job: "Gate security",
    female: true,
    police: true,
    speed: 3.6,
    slot: 19,
    beats: [
      beat(0, 24, "gatePost", "stand", ["Park security. Enjoy your visit.", "If you need help, just come over.", "We are keeping The Hangout safe."], true),
    ],
  },
  {
    kind: "security",
    job: "Pool guard",
    female: false,
    police: true,
    speed: 3.5,
    slot: 20,
    beats: [
      beat(8, 20, "poolPost", "stand", ["The pool is open. No running on the deck.", "Park security. Enjoy the water.", "Stay at the ladder end if you are just looking."], true),
      beat(20, 8, "station", "stand", ["Pool is closed. I am at the station until morning."]),
    ],
  },
  {
    kind: "emergency",
    job: "Night patrol",
    female: false,
    police: true,
    speed: 4.2,
    slot: 21,
    beats: [
      beat(6, 20, "station", "stand", ["Day crew has the grounds. I take the night loop."]),
      beat(20, 23, "pathE", "stand", ["Night patrol, east path. All quiet so far."]),
      beat(23, 2, "gazebo", "stand", ["Checking the middle. Lamps are enough."]),
      beat(2, 6, "pathW", "stand", ["West path, then I hand it back at sunrise."]),
    ],
  },
];

export const CIVIC_RIDES: RideSpec[] = [
  {
    kind: "police",
    job: "Patrol",
    female: false,
    police: true,
    speed: 6.2,
    stopPause: 0.35,
    lines: ["Park security. Enjoy your visit.", "We are keeping The Hangout safe.", "Stay on the paths and have a good time."],
    stops: ["gate", "pathE", "pond", "pool", "pathW", "station", "gate"],
  },
  {
    kind: "taxi",
    job: "Taxi",
    female: true,
    police: false,
    speed: 5.6,
    stopPause: 1.8,
    lines: ["Need a ride across the park?", "Gate, gazebo, or pool. I loop them.", "I pick up whoever is waiting, then I look again."],
    stops: ["gate", "gazebo", "cream", "pond", "pool", "gate"],
  },
  {
    kind: "delivery",
    job: "Delivery",
    female: false,
    police: false,
    speed: 5.9,
    stopPause: 1.4,
    lines: ["Drop for the stand, then the station.", "If it has a name on it, it is going there.", "Keep the path clear, I am not stopping long."],
    stops: ["gate", "cream", "cardsA", "station", "pool", "gate"],
  },
];
