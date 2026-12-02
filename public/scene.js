// Pixel-art office floor. Everything is drawn with rectangles on a small canvas that CSS scales up.

export const WIDTH = 400;
export const HEIGHT = 250;
const CORRIDOR = 126;

export const SEATS = {
  owner: { x: 64, y: 62 },
  manager: { x: 190, y: 62 },
  pm: { x: 320, y: 62 },
  senior: { x: 110, y: 186 },
  junior: { x: 210, y: 186 },
  qa: { x: 310, y: 186 },
  reviewer: { x: 256, y: 62 }, // the hot desk: the contractor is only there while reviewing
  guest: { x: 372, y: 96 }, // a Claude Code session that was moved into the office sits here
};
const VISITORS = ['reviewer', 'guest'];

/** Easter Sunday for a year (the usual Gregorian computus). */
function easterSunday(year) {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(year, month - 1, day);
}

/** A seasonal extra is on when the config says true, off when it says false, and follows the date on "auto". */
const seasonOn = (setting, automatic) => (setting === true || setting === 'on' ? true : setting === false || setting === 'off' ? false : automatic);
const isDecember = (date) => date.getMonth() === 11;
/** Easter week: from the Sunday before Easter to Easter Monday. */
const isEasterWeek = (date) => {
  const easter = easterSunday(date.getFullYear());
  const day = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  return day >= new Date(easter.getFullYear(), easter.getMonth(), easter.getDate() - 7) && day <= new Date(easter.getFullYear(), easter.getMonth(), easter.getDate() + 1);
};
// The contractor is in while reviewing; the guest is in while a moved session is adopted.
const inOffice = (agent, id) => (id === 'guest' ? Boolean(agent?.adopted) : (agent?.status || 'idle') !== 'idle');

/**
 * Sunrise and sunset as local decimal hours, for a date and a latitude. The zone's own meridian stands in
 * for your longitude, which is close enough for a window. Polar day and night are handled.
 */
export function sunTimes(date, latitude) {
  const radians = Math.PI / 180;
  const day = Math.floor((date - new Date(date.getFullYear(), 0, 0)) / 86400000);
  const declination = 23.44 * radians * Math.sin(((2 * Math.PI) / 365) * (284 + day));
  const phi = latitude * radians;
  const cosine = (Math.sin(-0.833 * radians) - Math.sin(phi) * Math.sin(declination)) / (Math.cos(phi) * Math.cos(declination));
  if (cosine >= 1) return { sunrise: 12, sunset: 12 }; // the sun does not rise
  if (cosine <= -1) return { sunrise: -1, sunset: 25 }; // the sun does not set
  const half = Math.acos(cosine) / radians / 15;
  const angle = ((2 * Math.PI) / 365) * (day - 81);
  const equation = 9.87 * Math.sin(2 * angle) - 7.53 * Math.cos(angle) - 1.5 * Math.sin(angle); // minutes
  const january = new Date(date.getFullYear(), 0, 1).getTimezoneOffset();
  const july = new Date(date.getFullYear(), 6, 1).getTimezoneOffset();
  const saving = (Math.max(january, july) - date.getTimezoneOffset()) / 60; // hours of summer time in force
  const noon = 12 + saving - equation / 60;
  return { sunrise: noon - half, sunset: noon + half };
}

/** A small face for the chat, drawn from the same colours as the person on the office floor. */
export function drawAvatar(canvas, id) {
  const look = LOOKS[id];
  if (!look) return;
  canvas.width = 14;
  canvas.height = 14;
  const pen = canvas.getContext('2d');
  const fill = (x, y, width, height, colour) => {
    pen.fillStyle = colour;
    pen.fillRect(x, y, width, height);
  };
  fill(1, 10, 12, 4, look.shirt);
  if (look.accent) fill(6, 10, 2, 4, look.accent);
  fill(3, 2, 8, 8, look.skin);
  fill(3, 1, 8, 3, look.hair);
  fill(2, 2, 1, 4, look.hair);
  fill(11, 2, 1, 4, look.hair);
  fill(5, 6, 1, 1, '#1d1d24');
  fill(8, 6, 1, 1, '#1d1d24');
}

const LOOKS = {
  owner: { shirt: '#2b2d3a', hair: '#3a2a1e', skin: '#e8b98f', accent: '#e0b040' },
  manager: { shirt: '#7b4bb3', hair: '#1e1a22', skin: '#c98d62' },
  senior: { shirt: '#2f6fd0', hair: '#8a8f99', skin: '#e8b98f' },
  junior: { shirt: '#2fa36b', hair: '#c8642a', skin: '#f1c9a5' },
  qa: { shirt: '#d07a2f', hair: '#2a1c14', skin: '#8d5a3b' },
  pm: { shirt: '#c93f6b', hair: '#e6c15a', skin: '#e8b98f' },
  reviewer: { shirt: '#5b6470', hair: '#5a3d2b', skin: '#d9a57c' },
  guest: { shirt: '#2ba7b5', hair: '#7a3b1d', skin: '#d9a57c' },
};

// The kitchen sits under the owner's office wall, bottom-left of the floor.
const COFFEE_SPOT = { x: 30, y: 146 };
const KITCHEN_DOOR = { x: 86, y: 146 };

// Places the dog likes. Each has a clear straight line up to the dog's lane.
const DOG_LANE = 140;
const DOG_BED = { x: 363, y: 226 };
// The stand-up table, and where each person stands around it.
const MEETING = { x: 373, y: 166 };
const MEETING_SPOTS = {
  manager: { x: 373, y: 148 },
  senior: { x: 354, y: 160 },
  qa: { x: 354, y: 178 },
  pm: { x: 392, y: 160 },
  junior: { x: 392, y: 178 },
};
const DOG_SPOTS = [
  { x: 150, y: 140 }, { x: 250, y: 138 }, { x: 336, y: 150 }, { x: 160, y: 234 },
  { x: 260, y: 234 }, { x: 94, y: 98 }, { x: 58, y: 154 }, { x: 238, y: 100 },
];

const PLANTS = [[140, 36], [382, 36], [16, 228], [382, 208]];
// The name tags sit under each desk and take the clicks, so nothing the ball does should leave it under one.
const TAG_ZONES = Object.values(SEATS).map((seat) => ({ left: seat.x - 38, right: seat.x + 38, top: seat.y + 26, bottom: seat.y + 52 }));
const underTag = (point) => TAG_ZONES.some((zone) => point.x >= zone.left && point.x <= zone.right && point.y >= zone.top && point.y <= zone.bottom);
/** The nearest point to this one that is not under a name tag (the point itself when it is clear). */
function clearOfTags(point) {
  if (!underTag(point)) return point;
  for (let reach = 4; reach <= 90; reach += 4) {
    for (const [dx, dy] of [[0, 1], [0, -1], [1, 0], [-1, 0], [1, 1], [-1, 1], [1, -1], [-1, -1]]) {
      const candidate = { x: point.x + dx * reach, y: point.y + dy * reach };
      if (candidate.x >= 10 && candidate.x <= WIDTH - 10 && candidate.y >= 32 && candidate.y <= HEIGHT - 8 && !underTag(candidate)) return candidate;
    }
  }
  return point;
}
const standSpot = (id) => ({ x: SEATS[id].x + 28, y: SEATS[id].y + 8 });
const between = (low, high) => low + Math.random() * (high - low);
const pick = (list) => list[Math.floor(Math.random() * list.length)];

export function createScene(canvas) {
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const context = canvas.getContext('2d');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let agents = {};
  let seasons = { christmas: 'auto', rabbit: 'auto' }; // from the config: true, false or "auto" (follow the date)
  let christmasOn = false; // worked out at the start of every frame
  // Click the tree and whoever is idle heads to the middle of the floor for a snowball fight.
  const FIGHT_CENTRE = { x: 200, y: 150 };
  const FIGHT_TIME = 10000;
  const SNOWBALL_FLIGHT = 650;
  let snowFight = null; // { fighters: [ids], nextThrow }
  const snowballs = []; // { from, to, start }
  const splats = []; // { x, y, start }
  let rabbitOn = false;
  let latitude = 51.5; // where the office is, for the windows; config.json can change it
  let board = null;
  let confetti = [];
  const walkers = new Map(); // id -> { x, y, points, pauseUntil, mug }
  const hotMugUntil = {}; // id -> time the desk mug stops steaming
  let brewingUntil = 0;
  let fridgeOpenUntil = 0;
  let nextCoffeeAt = performance.now() + 15000;
  const makePet = (kind, x, y, state) => ({
    kind, x, y, state, points: [], then: 'sit', stay: 0, until: performance.now() + 5000, facing: -1, lovedUntil: 0,
  });
  const dog = makePet('dog', DOG_BED.x, DOG_BED.y, 'sleep');
  const claude = makePet('claude', 238, 100, 'sit'); // the office's pet Claude spark
  const rabbit = makePet('rabbit', 200, 140, 'sit'); // the Easter rabbit, only about in Easter week
  const livePets = () => (rabbitOn ? [dog, claude, rabbit] : [dog, claude]);
  // The dog's ball. Click it to throw it; the dog runs after it.
  const BALL_FLIGHT = 900;
  // Where a throw can land: open floor, clear of the desks and of the name tags, which would take the click.
  const BALL_SPOTS = [
    { x: 150, y: 148 }, { x: 250, y: 148 }, { x: 336, y: 150 }, { x: 170, y: 170 }, { x: 262, y: 168 },
    { x: 60, y: 156 }, { x: 100, y: 102 }, { x: 300, y: 120 }, { x: 330, y: 132 }, { x: 386, y: 238 },
  ];
  const ball = { x: 386, y: 238, fromX: 386, fromY: 238, thrownAt: -BALL_FLIGHT, carried: false }; // carried: in the dog's mouth
  const DROP_SPOT = { x: 96, y: 130 }; // where the dog brings the ball when you throw it: just outside your office
  let nextClaudeThrow = performance.now() + between(25000, 50000); // the pet Claude throws it now and then too
  // The water cooler: click it and it spills; the Claude spark comes to mop it up.
  const COOLER = { x: 366, y: 43 };
  const PUDDLE = { x: 368, y: 66 };
  const MOP_SPOT = { x: 354, y: 70 };
  const MOP_TIME = 5200;
  let spill = null; // { at, mopStart }
  // Click a plant and the contractor drops in for a while, even with no review to do.
  const GUEST_TIME = 30000;
  let guestUntil = 0;
  // Visitors beam in and out: { id, mode: 'in' | 'out', start }
  const BEAM_TIME = 1800;
  const beams = [];

  const box = (x, y, width, height, colour) => {
    context.fillStyle = colour;
    context.fillRect(Math.round(x), Math.round(y), width, height);
  };

  /** Two or three pixels of steam drifting up from (x, y). */
  function steam(x, y, frame) {
    const phase = frame % 4;
    box(x + (phase % 2), y - 2 - phase, 1, 2, '#ffffff');
    box(x + 2 - (phase % 2), y - 5 - ((phase + 2) % 4), 1, 2, '#f1f4f8');
  }

  function drawRoom(time, frame) {
    // floor
    // A mid-dark warm grey, so the cream dog, the orange Claude and the light puddle all stand out on it.
    box(0, 0, WIDTH, HEIGHT, '#6b6763');
    for (let y = 26; y < HEIGHT; y += 16) {
      for (let x = (y / 16) % 2 ? 0 : 16; x < WIDTH; x += 32) box(x, y, 16, 16, '#625e5b');
    }
    // back wall
    box(0, 0, WIDTH, 26, '#53648a');
    box(0, 22, WIDTH, 4, '#3b4767');
    // windows
    // windows show the real time of day for the time of year: night, dawn or dusk, or daylight
    const clock = new Date();
    const hour = clock.getHours() + clock.getMinutes() / 60;
    const { sunrise, sunset } = sunTimes(clock, latitude);
    const night = hour < sunrise - 0.4 || hour >= sunset + 0.4;
    const golden = !night && (hour < sunrise + 1 || hour >= sunset - 1);
    for (const x of [150, 226]) {
      box(x, 5, 30, 14, '#2c3855');
      box(x + 1, 6, 28, 12, night ? '#141a36' : golden ? '#f2a65a' : '#9fd0ea');
      if (night) {
        for (const [starX, starY] of [[4, 8], [10, 15], [20, 9], [25, 14], [17, 12]]) box(x + starX, starY, 1, 1, '#fdfbe6');
        if (x === 226) box(x + 21, 7, 4, 4, '#f4f1d0'); // moon
      } else if (golden) {
        box(x + 1, 13, 28, 5, '#f7c98b');
        box(x + 6, 11, 5, 5, '#fff1b8'); // low sun
      } else {
        box(x + 3, 8, 6, 2, '#d9eef8'); // cloud
        box(x + 19, 12, 7, 2, '#d9eef8');
      }
      box(x + 14, 6, 2, 12, '#2c3855');
      if (christmasOn) {
        for (let flake = 0; flake < 7; flake += 1) box(x + 2 + ((flake * 5 + Math.floor(time / 700)) % 26), 6 + ((flake * 7 + Math.floor(time / 180)) % 11), 1, 1, '#ffffff');
      }
    }
    if (christmasOn) drawWallDecorations(frame);
    // board behind the project manager: one stack of notes per column, taller for more tickets
    box(284, 3, 72, 18, '#f3f1ea');
    box(284, 3, 72, 2, '#8a8f99');
    const columns = board?.columns?.slice(0, 6) || [];
    const most = Math.max(1, ...columns.map((column) => column.count));
    const palette = ['#4c9aff', '#f5c518', '#b07cf0', '#ff8f6b', '#36b37e', '#8a8f99'];
    const slot = 66 / Math.max(columns.length, 1);
    columns.forEach((column, index) => {
      const stack = column.count ? Math.max(1, Math.round((column.count / most) * 3)) : 0;
      for (let note = 0; note < stack; note += 1) {
        box(287 + index * slot, 16 - note * 4, Math.max(4, Math.floor(slot) - 3), 3, palette[index]);
      }
    });
    // owner's office: rug, side wall, front wall with a doorway
    box(14, 34, 104, 78, '#9c4b4b');
    box(18, 38, 96, 70, '#b05c57');
    box(126, 22, 4, 96, '#3b4767');
    box(0, 114, 84, 4, '#3b4767');
    box(104, 114, 26, 4, '#3b4767');
    box(10, 6, 22, 13, '#e8dcc0'); // framed picture
    box(12, 8, 18, 9, '#6fa37a');

    // kitchen: tiled floor, counter with coffee machine, sink and mugs, fridge
    for (let y = 118; y < 170; y += 8) {
      for (let x = 0; x < 80; x += 8) box(x, y, 8, 8, (x + y) % 16 ? '#7fa9ad' : '#6c989d');
    }
    box(4, 118, 56, 12, '#f1ece2'); // counter top
    box(4, 130, 56, 5, '#8c6a48');
    box(4, 135, 56, 1, '#6d5035');
    box(8, 119, 12, 10, '#aeb6bf'); // sink
    box(10, 121, 8, 6, '#7f8a95');
    box(13, 118, 2, 3, '#5d6670');
    box(24, 116, 13, 13, '#2a2d36'); // coffee machine
    box(26, 118, 9, 4, '#454a57');
    box(28, 124, 5, 4, '#15171d');
    box(34, 119, 1, 1, time < brewingUntil ? '#ff5a4d' : '#58d68d');
    if (time < brewingUntil) steam(29, 117, frame);
    for (const x of [42, 47, 52]) box(x, 122, 4, 4, '#ffffff'); // clean mugs
    box(61, 109, 16, 26, '#4a525e'); // fridge, outlined so it stands out
    box(62, 110, 14, 24, '#eef1f4');
    box(62, 118, 14, 1, '#b9c0c8');
    box(73, 112, 1, 4, '#8d939e');
    if (time < fridgeOpenUntil) {
      box(62, 119, 14, 15, '#fff3c4'); // lit inside
      box(62, 126, 14, 1, '#d9c98a'); // shelf
      box(64, 121, 3, 5, '#ffffff'); // milk
      box(64, 121, 3, 1, '#3b6fb0');
      box(69, 128, 4, 3, '#7fbf6a');
      box(77, 118, 3, 17, '#dfe4ea'); // door swung open
      box(77, 118, 3, 1, '#4a525e');
    } else {
      box(73, 121, 1, 8, '#8d939e');
    }

    // plants
    for (const [x, y] of PLANTS) {
      box(x - 4, y, 8, 7, '#8a5a34');
      box(x - 6, y - 9, 12, 9, '#3f8f4f');
      box(x - 3, y - 13, 6, 5, '#55ab63');
      if (christmasOn) decoratePlant(x, y, frame);
    }
    // water cooler
    box(360, 40, 12, 16, '#e6e9ee');
    box(362, 30, 8, 11, '#8fc7ea');
    box(364, 47, 3, 2, '#3b6fb0');
    // dog bed and bowl
    box(351, 219, 24, 11, '#5f73ad');
    box(353, 221, 20, 7, '#8fa3d6');
    box(336, 226, 7, 3, '#c0392b');
    box(337, 226, 5, 1, '#7a5a3a');
  }

  /** The spilt water: drips from the tap, spreads, and shrinks as it is mopped. */
  function drawSpill(time) {
    if (!spill) return;
    const age = time - spill.at;
    if (age < 1400) {
      for (let drop = 0; drop < 3; drop += 1) {
        const fall = ((age + drop * 170) % 500) / 500;
        box(COOLER.x - 2 + drop, COOLER.y + 6 + fall * 17, 1, 2, '#8fc7ea');
      }
    }
    const spread = Math.min(1, age / 2500);
    const mopped = spill.mopStart ? Math.min(1, (time - spill.mopStart) / MOP_TIME) : 0;
    const size = spread * (1 - mopped);
    if (size <= 0.03) return;
    const halfWidth = Math.max(1, Math.round(13 * size));
    const halfHeight = Math.max(1, Math.round(4 * size));
    for (let row = -halfHeight; row <= halfHeight; row += 1) {
      const span = Math.round(halfWidth * Math.sqrt(1 - (row * row) / (halfHeight * halfHeight + 0.01)));
      box(PUDDLE.x - span, PUDDLE.y + row, span * 2, 1, row === 0 ? '#a9d7f0' : '#8fc7ea');
    }
    if (halfWidth > 4) box(PUDDLE.x - halfWidth + 3, PUDDLE.y - 1, 3, 1, '#e6f5fd');
  }

  /** Transporter effect: sparkles and a bright column while a visitor materialises or fades away. */
  function drawBeam(beam, seat, time, paintPerson) {
    const progress = Math.min(1, (time - beam.start) / BEAM_TIME);
    const top = seat.y - 12;
    const height = 30;
    const visible = beam.mode === 'in' ? progress : 1 - progress;
    context.save();
    context.beginPath();
    // Rows are revealed in a shimmering order, bottom to top, rather than one clean edge.
    for (let row = 0; row < height; row += 1) {
      const order = ((row * 11) % 30) / 30; // rows flicker in and out in a scattered order
      const shimmer = (row * 7 + Math.floor(time / 60)) % 5 === 0 && visible < 0.95;
      const lit = order < visible && !shimmer;
      if (lit) context.rect(seat.x - 9, top + row, 18, 1);
    }
    context.clip();
    paintPerson();
    context.restore();
    const envelope = Math.sin(Math.PI * progress);
    context.globalAlpha = 0.12 + 0.28 * envelope;
    box(seat.x - 8, top - 4, 16, height + 6, '#9fe8ff');
    context.globalAlpha = 0.35 * envelope;
    box(seat.x - 3, top - 8, 6, height + 12, '#ffffff');
    context.globalAlpha = 1;
    const colours = ['#e8fbff', '#ffe9a8', '#ffffff', '#7fd8ff'];
    for (let spark = 0; spark < 22; spark += 1) {
      const sparkX = seat.x - 8 + ((spark * 7 + Math.floor(time / 80) * 3) % 17);
      const sparkY = top - 4 + ((spark * 11 + Math.floor(time / 55) * 5) % (height + 6));
      if (spark % 3 === 0 && envelope < 0.15) continue;
      box(sparkX, sparkY, 1, spark % 4 === 0 ? 2 : 1, colours[spark % colours.length]);
    }
  }

  /** Fairy lights along the foot of the back wall, and a wreath. */
  function drawWallDecorations(frame) {
    const colours = ['#ff5a4d', '#ffd84a', '#4c9aff', '#5fe08a', '#ff8fd0'];
    for (let x = 0; x < WIDTH; x += 1) box(x, 21 + Math.round(3 * Math.sin(((x % 50) / 50) * Math.PI)), 1, 1, '#1f5a33'); // the wire
    for (let x = 4; x < WIDTH; x += 10) {
      const hang = 22 + Math.round(3 * Math.sin(((x % 50) / 50) * Math.PI));
      box(x, hang, 2, 3, colours[(x / 10 + (frame % 2)) % colours.length | 0]);
    }
    box(90, 6, 12, 12, '#1f6b3a'); // wreath
    box(93, 9, 6, 6, '#53648a');
    box(91, 7, 10, 1, '#2f8f4f');
    box(91, 16, 10, 1, '#2f8f4f');
    box(93, 16, 6, 3, '#d6342f'); // bow
    box(92, 8, 1, 1, '#ff5a4d');
    box(99, 10, 1, 1, '#ffd84a');
  }

  /** Baubles, a star and a blinking light on a plant. */
  function decoratePlant(x, y, frame) {
    box(x - 4, y - 6, 2, 2, '#d6342f');
    box(x + 2, y - 4, 2, 2, '#f5c518');
    box(x - 1, y - 10, 2, 2, '#4c9aff');
    box(x - 1, y - 17, 2, 4, '#ffd84a'); // star
    box(x - 2, y - 15, 4, 1, '#ffd84a');
    box(x + 4, y - 8, 1, 1, frame % 2 ? '#fff3a0' : '#ff8fd0');
  }

  /** A Christmas tree in the bottom left corner, with presents. */
  function drawTree(frame) {
    const x = 46;
    const y = 224;
    box(x - 2, y - 4, 4, 4, '#6b4423');
    box(x - 9, y - 10, 18, 6, '#2e7d3f');
    box(x - 7, y - 16, 14, 6, '#368a48');
    box(x - 5, y - 21, 10, 5, '#3f9a52');
    box(x - 3, y - 25, 6, 4, '#48a85b');
    box(x - 1, y - 30, 2, 6, '#ffd84a'); // star
    box(x - 3, y - 28, 6, 2, '#ffd84a');
    const lights = [[-6, -8], [4, -9], [-3, -14], [5, -15], [-1, -19], [3, -22], [-7, -6]];
    const colours = ['#ff5a4d', '#ffd84a', '#4c9aff', '#ff8fd0'];
    lights.forEach(([lightX, lightY], index) => box(x + lightX, y + lightY, 2, 2, colours[(index + frame) % colours.length]));
    box(x + 2, y - 12, 2, 2, '#d6342f'); // baubles
    box(x - 5, y - 17, 2, 2, '#f5c518');
    box(x - 14, y - 5, 7, 5, '#c0392b'); // presents
    box(x - 11, y - 5, 1, 5, '#ffd84a');
    box(x + 8, y - 4, 6, 4, '#2f6fd0');
    box(x + 10, y - 4, 1, 4, '#f3f1ea');
  }

  /** The Easter rabbit: a small cream rabbit with long ears that hops about. */
  function drawRabbit(time) {
    const { x, facing } = rabbit;
    const moving = rabbit.state === 'walk';
    const y = rabbit.y - (moving ? Math.round(Math.abs(Math.sin(time / 110)) * 3) : 0);
    const fur = '#f3efe8';
    const shade = '#ddd6c8';
    const pink = '#f2a6b5';
    const part = (offset, top, width, height, colour) => box(facing > 0 ? x + offset : x - offset - width + 1, y + top, width, height, colour);
    part(-4, -6, 8, 5, fur); // body
    part(-5, -5, 3, 4, shade); // haunch
    part(-6, -6, 2, 2, '#ffffff'); // tail
    part(3, -8, 5, 5, fur); // head
    part(4, -14, 2, 6, fur); // ears
    part(6, -13, 2, 5, shade);
    part(4, -13, 1, 4, pink);
    part(6, -6, 1, 1, '#1d1d24'); // eye
    part(8, -5, 1, 1, pink); // nose
    part(-3, -1, 2, 1, shade); // feet
    part(2, -1, 3, 1, shade);
    drawHeart(rabbit, time);
  }

  /** Painted eggs, hidden about the floor during Easter week. */
  function drawEggs() {
    const eggs = [[152, 152, '#f2a6b5', '#ffffff'], [262, 176, '#ffd84a', '#d6342f'], [70, 176, '#8fd0f0', '#2f6fd0'], [334, 128, '#9fe0a8', '#1f6b3a'], [188, 232, '#c7a6f0', '#ffd84a']];
    for (const [x, y, colour, stripe] of eggs) {
      box(x - 1, y - 4, 3, 1, colour);
      box(x - 2, y - 3, 5, 3, colour);
      box(x - 1, y, 3, 1, colour);
      box(x - 2, y - 2, 5, 1, stripe);
    }
  }

  function drawDesk(id, seat, working, time, frame) {
    const half = id === 'owner' ? 22 : 18;
    box(seat.x - half, seat.y + 5, half * 2, 11, '#a5743f');
    box(seat.x - half, seat.y + 16, half * 2, 6, '#70492a');
    box(seat.x - half, seat.y + 22, 3, 5, '#5a3a20');
    box(seat.x + half - 3, seat.y + 22, 3, 5, '#5a3a20');
    // laptop seen from behind
    // The lid turns red while this task's latest test run is failing, and shows a green light once it passes.
    const mood = agents[id]?.mood;
    box(seat.x - 6, seat.y + 2, 12, 8, mood === 'failing' ? (frame % 2 ? '#e0574c' : '#c9473d') : id === 'owner' ? '#4b5060' : '#c5cad3');
    box(seat.x - 6, seat.y + 10, 12, 1, id === 'owner' ? '#2f333e' : '#8d939e');
    const light = mood === 'passing' ? '#3fcf7a' : mood === 'failing' ? '#ffd9d4' : working && frame % 2 ? '#fff6b0' : '#8d939e';
    box(seat.x - 1, seat.y + 5, 2, 2, light);
    // mug, steaming for a while after a coffee run
    box(seat.x + half - 9, seat.y + 8, 4, 4, '#f3f1ea');
    if (time < (hotMugUntil[id] || 0)) steam(seat.x + half - 8, seat.y + 8, frame);
  }

  function drawPerson(x, y, look, { walking = false, standing = false, typing = false, frame = 0, alert = false, mug = false } = {}) {
    const bob = !walking && !standing && !typing && frame % 8 === 0 ? 1 : 0;
    const top = y - 10 + bob;
    if (walking || standing) {
      // Legs show whenever someone is away from their desk; they only alternate while moving.
      box(x - 3, y + 6, 2, walking && frame % 2 ? 5 : 4, '#2a2d3a');
      box(x + 1, y + 6, 2, walking && frame % 2 ? 4 : 5, '#2a2d3a');
    }
    box(x - 5, top + 9, 10, 7, look.shirt); // body
    if (look.accent) box(x - 1, top + 9, 2, 5, look.accent);
    box(x - 4, top + 1, 8, 8, look.skin); // head
    box(x - 4, top, 8, 3, look.hair);
    box(x - 5, top + 1, 1, 4, look.hair);
    box(x + 4, top + 1, 1, 4, look.hair);
    box(x - 2, top + 5, 1, 1, '#1d1d24');
    box(x + 1, top + 5, 1, 1, '#1d1d24');
    // arms and hands
    const left = typing && frame % 2 ? 1 : 0;
    const right = typing && frame % 2 ? 0 : 1;
    box(x - 7, top + 10, 2, 5, look.shirt);
    box(x + 5, top + 10, 2, 5, look.shirt);
    box(x - 8, top + 14 + (typing ? left : 0), 2, 2, look.skin);
    box(x + 6, top + 14 + (typing ? right : 0), 2, 2, look.skin);
    if (mug) {
      box(x + 6, top + 11, 4, 4, '#ffffff');
      steam(x + 7, top + 11, frame);
    }
    if (alert) {
      box(x - 1, top - 9, 3, 5, '#ffb020');
      box(x - 1, top - 3, 3, 2, '#ffb020');
    }
  }

  /** Where the ball is right now: on the floor, or part-way through a throw with a hop. */
  function ballPosition(time) {
    if (ball.carried) return { x: dog.x + dog.facing * 11, y: dog.y - 3, height: 0 }; // held in the dog's mouth
    const progress = Math.min((time - ball.thrownAt) / BALL_FLIGHT, 1);
    if (reducedMotion || progress >= 1) return { x: ball.x, y: ball.y, height: 0 };
    // One big arc, then a small bounce at the end.
    const height = progress < 0.75 ? Math.sin((progress / 0.75) * Math.PI) * 16 : Math.sin(((progress - 0.75) / 0.25) * Math.PI) * 4;
    return {
      x: ball.fromX + (ball.x - ball.fromX) * progress,
      y: ball.fromY + (ball.y - ball.fromY) * progress,
      height,
    };
  }

  function drawBall(time) {
    const { x, y, height } = ballPosition(time);
    box(x - 2, y, 4, 1, '#b9a67f'); // shadow on the floor
    const top = y - 5 - height;
    box(x - 2, top + 1, 4, 4, '#e0463c');
    box(x - 1, top, 2, 6, '#e0463c');
    box(x - 3, top + 2, 6, 2, '#e0463c');
    box(x - 1, top + 1, 1, 1, '#ffb3ad');
  }

  /**
   * Throws the ball. The dog runs to it, picks it up in its mouth and trots it back: to just outside your
   * office when you throw it, or to the pet Claude's feet when the Claude throws it.
   */
  function throwBall(time, thrower = null) {
    if (ball.carried) return;
    const here = thrower ? { x: thrower.x + 6, y: thrower.y } : ballPosition(time);
    const landing = clearOfTags(pick(BALL_SPOTS.filter((candidate) => Math.hypot(candidate.x - here.x, candidate.y - here.y) > 60)));
    const bringBack = clearOfTags(thrower ? { x: Math.max(12, thrower.x - 16), y: thrower.y + 4 } : DROP_SPOT);
    const fetchSpot = { x: landing.x - 11, y: landing.y }; // the dog stops with its nose on the ball
    Object.assign(ball, { fromX: here.x, fromY: here.y, x: landing.x, y: landing.y, thrownAt: time });
    if (reducedMotion) {
      // No running about: the dog is simply next to the ball again.
      Object.assign(dog, { x: fetchSpot.x, y: fetchSpot.y, facing: 1, state: 'sit', lovedUntil: time + 1500 });
      return;
    }
    dog.fetching = true;
    sendPet(dog, fetchSpot, 'sit', 9000);
    dog.onArrive = () => {
      dog.facing = 1;
      ball.carried = true; // picked up
      dog.fetching = true;
      sendPet(dog, bringBack, 'sit', 9000);
      dog.onArrive = (later) => {
        ball.carried = false; // dropped on the floor in front of its nose
        Object.assign(ball, clearOfTags({ x: dog.x + dog.facing * 13, y: dog.y }), { thrownAt: -BALL_FLIGHT });
        Object.assign(ball, { fromX: ball.x, fromY: ball.y });
        dog.lovedUntil = later + 1500;
      };
    };
  }

  /** The office dog: a Romanian Mioritic Shepherd, big and shaggy, cream with grey shading, a fringe over its eyes and a bushy tail. */
  function drawDog(time, frame) {
    const { x, y, facing } = dog;
    const fur = '#ece4d2';
    const shade = '#cbbfa6';
    const grey = '#9a917f';
    const ink = '#1d1d24';
    // Draws a piece relative to where the dog is looking: offset counts forward, top counts up from the ground.
    const part = (offset, top, width, height, colour) => box(facing > 0 ? x + offset : x - offset - width + 1, y + top, width, height, colour);
    if (dog.state === 'sleep') {
      part(-7, -6, 14, 6, fur); // curled up, a big shaggy heap
      part(-7, -1, 14, 1, shade);
      part(-4, -6, 4, 2, shade);
      part(2, -4, 4, 2, shade);
      part(-9, -6, 5, 5, fur); // head tucked in
      part(-9, -6, 5, 1, shade);
      part(-9, -5, 2, 3, grey); // ear
      part(-10, -3, 1, 1, ink); // nose
      part(5, -4, 4, 3, fur); // tail wrapped round
      part(7, -4, 2, 1, shade);
      if (christmasOn) {
        part(-9, -8, 4, 2, '#d6342f'); // Santa hat
        part(-10, -7, 2, 2, '#ffffff');
      }
      const drift = frame % 6;
      box(x - 9 - (drift % 2), y - 10 - drift, 2, 1, '#ffffff'); // z z z
      box(x - 12 + (drift % 2), y - 14 - drift, 3, 1, '#ffffff');
    } else {
      const moving = dog.state === 'walk';
      const happy = dog.state === 'sit' || time < dog.lovedUntil;
      const sit = dog.state === 'sit' ? 2 : 0;
      const stride = moving && frame % 2 ? 1 : 0;
      part(-6, -3 + sit, 2, 3 - sit - stride, shade); // legs
      part(-3, -3 + sit, 2, 2 - sit + stride, shade);
      part(1, -3 + sit, 2, 3 - sit - stride, shade);
      part(4, -3 + sit, 2, 2 - sit + stride, shade);
      part(-7, -10 + sit, 12, 7 - sit, fur); // body
      part(-5, -10 + sit, 7, 2, shade); // grey-fawn saddle
      part(-7, -4 + sit, 12, 1, shade); // shaggy skirt
      part(-6, -3 + sit, 1, 1, shade);
      part(-1, -3 + sit, 1, 1, shade);
      part(3, -3 + sit, 1, 1, shade);
      part(4, -14 + sit, 7, 7, fur); // head
      part(4, -14 + sit, 7, 2, shade); // fringe
      part(6, -12 + sit, 5, 2, shade);
      part(4, -13 + sit, 2, 6, grey); // floppy ear
      part(9, -10 + sit, 1, 1, ink); // eye, peeking under the fringe
      part(10, -9 + sit, 2, 3, fur); // muzzle
      part(11, -9 + sit, 1, 1, ink); // nose
      part(8, -7 + sit, 4, 2, shade); // beard
      part(3, -8 + sit, 1, 2, '#c0392b'); // collar
      const wag = happy && frame % 2 ? 1 : 0;
      part(-10, -13 + sit + wag, 3, 6, fur); // bushy tail
      part(-10, -13 + sit + wag, 2, 2, shade);
      if (christmasOn) {
        part(5, -17 + sit, 5, 3, '#d6342f'); // Santa hat
        part(4, -15 + sit, 7, 1, '#ffffff');
        part(9, -18 + sit, 2, 2, '#ffffff');
      }
    }
    drawHeart(dog, time);
  }

  /** The pet Claude: the orange pixel mascot, with a wide body, little arms, square eyes and four legs. */
  function drawClaude(time, frame) {
    const { x } = claude;
    const moving = claude.state === 'walk';
    const y = claude.y - (moving && frame % 2 ? 1 : 0);
    const coat = '#d97757';
    box(x - 4, y - 8, 9, 6, coat); // body
    box(x - 5, y - 6, 1, 2, coat); // arms
    box(x + 5, y - 6, 1, 2, coat);
    if (time < (claude.throwUntil || 0)) box(x + 5, y - 11, 1, 5, coat); // arm raised to throw
    box(x - 3, y - 6, 1, 2, '#000000'); // eyes
    box(x + 3, y - 6, 1, 2, '#000000');
    // Four legs; when walking, the outer pair and the inner pair take turns to lift.
    const lift = (pair) => (moving && frame % 2 === pair ? 1 : 0);
    box(x - 4, y - 2, 1, 2 - lift(0), coat);
    box(x - 2, y - 2, 1, 2 - lift(1), coat);
    box(x + 2, y - 2, 1, 2 - lift(0), coat);
    box(x + 4, y - 2, 1, 2 - lift(1), coat);
    if (claude.state === 'mop') {
      const sway = Math.round(Math.sin(time / 180) * 4);
      box(x + 7 + sway / 2, y - 12, 1, 11, '#8a5a34'); // handle
      box(x + 5 + sway, y - 2, 7, 2, '#e9e6dd'); // mop head
      box(x + 5 + sway, y, 7, 1, '#c9c5b8');
    }
    if (christmasOn) {
      box(x - 3, y - 11, 6, 3, '#d6342f'); // Santa hat
      box(x - 4, y - 9, 8, 1, '#ffffff');
      box(x + 2, y - 13, 2, 2, '#ffffff');
    }
    drawHeart(claude, time);
  }

  function drawHeart(pet, time) {
    if (time >= pet.lovedUntil) return;
    const rise = Math.floor((1500 - (pet.lovedUntil - time)) / 120);
    const heartX = pet.x - 2;
    const heartY = pet.y - 19 - rise;
    box(heartX, heartY, 2, 2, '#ff5a7a');
    box(heartX + 3, heartY, 2, 2, '#ff5a7a');
    box(heartX, heartY + 1, 5, 2, '#ff5a7a');
    box(heartX + 1, heartY + 3, 3, 1, '#ff5a7a');
    box(heartX + 2, heartY + 4, 1, 1, '#ff5a7a');
  }

  function draw(time) {
    const frame = reducedMotion ? 0 : Math.floor(time / 340);
    const today = new Date();
    christmasOn = seasonOn(seasons.christmas, isDecember(today));
    rabbitOn = seasonOn(seasons.rabbit, isEasterWeek(today));
    drawRoom(time, frame);
    drawSpill(time);
    const items = [];
    for (const [id, seat] of Object.entries(SEATS)) {
      const agent = agents[id];
      if (VISITORS.includes(id) && !agent) continue; // this office has no such visitor: no desk either
      const working = agent?.status === 'working';
      const beam = beams.find((candidate) => candidate.id === id);
      const away = VISITORS.includes(id) && !inOffice(agent, id) && !beam && !(id === 'reviewer' && guestUntil);
      if (id === 'guest' && away) continue; // nobody is sitting here, so no desk either
      if (!walkers.has(id) && !away) {
        const paintPerson = () => drawPerson(seat.x, seat.y, LOOKS[id], { typing: working, frame, alert: agent?.status === 'waiting' });
        items.push({ y: seat.y, paint: beam ? () => drawBeam(beam, seat, time, paintPerson) : paintPerson });
      }
      items.push({ y: seat.y + 1, paint: () => drawDesk(id, seat, working, time, frame) });
    }
    for (const [id, walker] of walkers) {
      items.push({
        y: walker.y - 6,
        paint: () =>
          drawPerson(walker.x, walker.y - 6, LOOKS[id], {
            walking: !walker.pauseUntil,
            standing: Boolean(walker.pauseUntil),
            frame,
            mug: walker.mug,
          }),
      });
    }
    items.push({
      y: MEETING.y - 12,
      paint: () => {
        box(MEETING.x - 11, MEETING.y - 10, 22, 16, '#a5743f'); // meeting table
        box(MEETING.x - 11, MEETING.y + 6, 22, 5, '#70492a');
        box(MEETING.x - 5, MEETING.y - 6, 7, 5, '#f3f1ea'); // papers
        box(MEETING.x + 4, MEETING.y - 2, 3, 3, '#f5c518');
      },
    });
    items.push({ y: ball.carried ? dog.y - 7 : ballPosition(time).y - 9, paint: () => drawBall(time) }); // held in the mouth, it is drawn over the dog
    items.push({ y: dog.y - 8, paint: () => drawDog(time, frame) });
    items.push({ y: claude.y - 8, paint: () => drawClaude(time, frame) });
    if (christmasOn) items.push({ y: 224, paint: () => drawTree(frame) });
    if (rabbitOn) {
      items.push({ y: 0, paint: drawEggs });
      items.push({ y: rabbit.y - 6, paint: () => drawRabbit(time) });
    }
    items.sort((first, second) => first.y - second.y).forEach((item) => item.paint());
    for (const ball of snowballs) {
      const progress = (time - ball.start) / SNOWBALL_FLIGHT;
      const x = ball.from.x + (ball.to.x - ball.from.x) * progress;
      const y = ball.from.y + (ball.to.y - ball.from.y) * progress - Math.sin(Math.PI * progress) * 16;
      box(x - 1, y - 1, 3, 3, '#cfe6f5');
      box(x, y, 2, 2, '#ffffff');
    }
    for (const splat of splats) {
      const spread = Math.min(1, (time - splat.start) / 450);
      for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, -2], [0, 2], [-2, 0], [2, 0]]) {
        box(splat.x + dx * (2 + spread * 4), splat.y + dy * (2 + spread * 3), 1, 1, '#ffffff');
      }
    }
    for (const piece of confetti) box(piece.x, piece.y, 2, 2, piece.colour);
  }

  // ---- movement -------------------------------------------------------------

  /** Moves something toward its next point. Returns the point when it arrives there. */
  function advance(mover, speed, delta) {
    const target = mover.points[0];
    const distanceX = target.x - mover.x;
    const distanceY = target.y - mover.y;
    const distance = Math.hypot(distanceX, distanceY);
    const travel = speed * delta;
    if (distance > travel) {
      mover.x += (distanceX / distance) * travel;
      mover.y += (distanceY / distance) * travel;
      if (Math.abs(distanceX) > 0.5) mover.facing = Math.sign(distanceX);
      return null;
    }
    mover.x = target.x;
    mover.y = target.y;
    return mover.points.shift();
  }

  function walk(id, points) {
    const home = standSpot(id);
    walkers.set(id, { x: home.x, y: home.y, pauseUntil: 0, mug: false, points });
  }

  function coffeeRun(id, time) {
    const home = standSpot(id);
    // About half the trips are for a coffee with milk, which means a stop at the fridge.
    const milk = Math.random() < 0.5
      ? [{ x: 86, y: 140, pause: 2800, arrive: (_walker, now) => (fridgeOpenUntil = now + 2800) }]
      : [];
    walk(id, [
      { x: home.x, y: CORRIDOR },
      { x: KITCHEN_DOOR.x, y: CORRIDOR },
      KITCHEN_DOOR,
      {
        ...COFFEE_SPOT,
        pause: 4000,
        arrive: (walker, now) => {
          brewingUntil = now + 4000;
          walker.mug = true;
        },
      },
      KITCHEN_DOOR,
      ...milk,
      { x: KITCHEN_DOOR.x, y: CORRIDOR },
      { x: home.x, y: CORRIDOR },
      { x: home.x, y: home.y, arrive: (_walker, now) => (hotMugUntil[id] = now + 25000) },
    ]);
    // The dog knows where the biscuits are kept.
    if (dog.state !== 'walk' && Math.random() < 0.6) sendPet(dog, { x: 58, y: 154 }, 'sit', 7000);
  }

  function sendPet(pet, target, then, stay) {
    if (pet === dog && pet.onArrive) {
      pet.onArrive = null; // something else called the dog away mid-fetch
      if (ball.carried) {
        ball.carried = false;
        const rest = clearOfTags({ x: pet.x + pet.facing * 13, y: pet.y });
        Object.assign(ball, { x: rest.x, y: rest.y, fromX: rest.x, fromY: rest.y, thrownAt: -BALL_FLIGHT });
      }
    }
    pet.points = [{ x: pet.x, y: DOG_LANE }, { x: target.x, y: DOG_LANE }, { x: target.x, y: target.y }];
    pet.state = 'walk';
    pet.then = then;
    pet.stay = stay;
  }

  function stepPet(pet, time, delta) {
    if (pet.state === 'walk') {
      const zooming = time < (pet.zoomUntil || 0);
      const speed = zooming ? 95 : pet.fetching ? 70 : pet.kind === 'dog' ? 26 : pet.kind === 'rabbit' ? 22 : 16;
      if (!pet.points.length || (advance(pet, speed, delta) && !pet.points.length)) {
        if (pet.fetching) {
          pet.fetching = false;
          pet.lovedUntil = time + 1500;
        }
        const arrived = pet.onArrive;
        pet.onArrive = null;
        pet.state = pet.then;
        pet.until = time + (zooming ? 200 : pet.stay);
        arrived?.(time);
      }
    } else if (time < (pet.zoomUntil || 0)) {
      // Zoomies: dash from spot to spot until the excitement wears off.
      if (time > pet.until) sendPet(pet, pick(DOG_SPOTS.filter((spot) => spot.x !== pet.x)), 'sit', 8000);
    } else if (time > pet.until) {
      // The dog naps in its bed now and then; the Claude spark just keeps exploring.
      if (pet.kind === 'dog' && Math.random() < 0.4) sendPet(pet, DOG_BED, 'sleep', between(40000, 90000));
      else sendPet(pet, pick(DOG_SPOTS.filter((spot) => spot.x !== pet.x)), 'sit', between(12000, 30000));
    }
  }

  function step(time, delta) {
    for (const [id, walker] of walkers) {
      if (walker.pauseUntil) {
        if (time < walker.pauseUntil) continue;
        walker.pauseUntil = 0;
      }
      if (!walker.points.length) {
        walkers.delete(id);
        continue;
      }
      const reached = advance(walker, 34, delta);
      if (reached?.pause) walker.pauseUntil = time + reached.pause;
      reached?.arrive?.(walker, time);
    }
    if (time > nextClaudeThrow) {
      nextClaudeThrow = time + between(60000, 150000); // every minute or two, at random
      const free = !reducedMotion && !ball.carried && !dog.fetching && dog.state !== 'walk' && claude.state !== 'mop' && claude.state !== 'walk' && !spill;
      if (free) {
        claude.throwUntil = time + 700;
        throwBall(time, claude);
      }
    }
    for (const pet of livePets()) stepPet(pet, time, delta);
    for (let index = beams.length - 1; index >= 0; index -= 1) if (time - beams[index].start >= BEAM_TIME) beams.splice(index, 1);
    if (snowFight) {
      const standing = snowFight.fighters.filter((id) => walkers.get(id)?.pauseUntil > time);
      if (standing.length >= 2 && time >= snowFight.nextThrow) {
        const thrower = pick(standing);
        const target = pick(standing.filter((id) => id !== thrower));
        const [from, to] = [walkers.get(thrower), walkers.get(target)];
        snowballs.push({ from: { x: from.x, y: from.y - 10 }, to: { x: to.x + between(-2, 2), y: to.y - 8 }, start: time });
        snowFight.nextThrow = time + between(200, 480);
      }
      if (!snowFight.fighters.some((id) => walkers.has(id))) snowFight = null;
    }
    for (let index = snowballs.length - 1; index >= 0; index -= 1) {
      if (time - snowballs[index].start >= SNOWBALL_FLIGHT) {
        splats.push({ x: snowballs[index].to.x, y: snowballs[index].to.y, start: time });
        snowballs.splice(index, 1);
      }
    }
    for (let index = splats.length - 1; index >= 0; index -= 1) if (time - splats[index].start > 450) splats.splice(index, 1);
    if (guestUntil && time >= guestUntil) {
      guestUntil = 0; // the visit is over: beam out
      beams.push({ id: 'reviewer', mode: 'out', start: time });
    }
    if (spill) {
      if (!spill.mopStart && claude.state === 'mop') spill.mopStart = time;
      if (spill.mopStart && time - spill.mopStart >= MOP_TIME) spill = null;
    }
    for (const piece of confetti) {
      piece.y += piece.fall * delta;
      piece.x += Math.sin(time / 300 + piece.sway) * 12 * delta;
    }
    confetti = confetti.filter((piece) => piece.y < HEIGHT);
    if (time > nextCoffeeAt) {
      nextCoffeeAt = time + between(45000, 100000);
      // You get coffee too; staff only go while they are idle.
      const thirsty = Object.keys(SEATS).filter((id) => !VISITORS.includes(id) && (id === 'owner' || agents[id]?.status === 'idle') && !walkers.has(id));
      if (thirsty.length) coffeeRun(pick(thirsty), time);
    }
  }

  let last = performance.now();
  function loop(time) {
    if (!reducedMotion) step(time, Math.min((time - last) / 1000, 0.1));
    last = time;
    draw(time);
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);

  // Show a hand over the things you can click: the ball and the pets.
  canvas.addEventListener('mousemove', (event) => {
    const bounds = canvas.getBoundingClientRect();
    const x = ((event.clientX - bounds.left) / bounds.width) * WIDTH;
    const y = ((event.clientY - bounds.top) / bounds.height) * HEIGHT;
    const spot = ballPosition(performance.now());
    const overBall = Math.abs(x - spot.x) <= 6 && Math.abs(y - (spot.y - 3 - spot.height)) <= 6;
    const overPet = livePets().some((candidate) => Math.abs(x - candidate.x) <= 11 && Math.abs(y - (candidate.y - 6)) <= 10);
    const overCooler = x >= 357 && x <= 375 && y >= 28 && y <= 58;
    const overPlant = PLANTS.some(([plantX, plantY]) => Math.abs(x - plantX) <= 7 && y >= plantY - 14 && y <= plantY + 7);
    canvas.style.cursor = overBall || overPet || overCooler || overPlant || overTree(x, y) ? 'pointer' : '';
  });

  // Click the ball to throw it for the dog, or click a pet to give it a pat.
  canvas.addEventListener('click', (event) => {
    const bounds = canvas.getBoundingClientRect();
    const x = ((event.clientX - bounds.left) / bounds.width) * WIDTH;
    const y = ((event.clientY - bounds.top) / bounds.height) * HEIGHT;
    const now = performance.now();
    const thrown = ballPosition(now);
    if (Math.abs(x - thrown.x) <= 6 && Math.abs(y - (thrown.y - 3 - thrown.height)) <= 6) {
      throwBall(now);
      return;
    }
    const pet = livePets().find((candidate) => Math.abs(x - candidate.x) <= 11 && Math.abs(y - (candidate.y - 6)) <= 10);
    if (!pet && overTree(x, y)) {
      startSnowFight(now);
      return;
    }
    if (!pet && x >= 357 && x <= 375 && y >= 28 && y <= 58) {
      spillWater(now);
      return;
    }
    if (!pet && PLANTS.some(([plantX, plantY]) => Math.abs(x - plantX) <= 7 && y >= plantY - 14 && y <= plantY + 7)) {
      inviteContractor(now);
      return;
    }
    if (!pet) return;
    pet.lovedUntil = now + 1500;
    if (pet.state === 'sleep' && !reducedMotion) {
      pet.state = 'sit';
      pet.until = now + 4000;
    }
  });

  /** Click a plant: the contractor beams in for 30 seconds if they have no review on. */
  function inviteContractor(now) {
    if (reducedMotion || !agents.reviewer || agents.reviewer.status !== 'idle' || guestUntil) return;
    const existing = beams.findIndex((beam) => beam.id === 'reviewer');
    if (existing >= 0) beams.splice(existing, 1);
    beams.push({ id: 'reviewer', mode: 'in', start: now });
    guestUntil = now + GUEST_TIME;
  }

  const overTree = (x, y) => christmasOn && x >= 30 && x <= 62 && y >= 194 && y <= 228;

  /** Everyone who is idle (and you) walks to the middle of the floor and throws snow at each other. */
  function startSnowFight(now) {
    if (reducedMotion || snowFight || !christmasOn) return;
    // Staff are always at their desks; the contractor and the guest only count while they are actually in.
    const here = (id) => !VISITORS.includes(id) || inOffice(agents[id], id) || (id === 'reviewer' && guestUntil > 0);
    const idle = Object.keys(SEATS).filter(
      (id) => id !== 'owner' && agents[id] && agents[id].status === 'idle' && here(id) && !walkers.has(id) && !beams.some((beam) => beam.id === id),
    );
    if (!idle.length) return;
    const fighters = [...idle, ...(walkers.has('owner') ? [] : ['owner'])];
    fighters.forEach((id, index) => {
      const angle = (index / fighters.length) * Math.PI * 2 - Math.PI / 2;
      const spot = { x: Math.round(FIGHT_CENTRE.x + Math.cos(angle) * 54), y: Math.round(FIGHT_CENTRE.y + Math.sin(angle) * 28) };
      const home = standSpot(id);
      walk(id, [
        { x: home.x, y: CORRIDOR },
        { x: spot.x, y: CORRIDOR },
        { ...spot, pause: FIGHT_TIME },
        { x: spot.x, y: CORRIDOR },
        { x: home.x, y: CORRIDOR },
        { x: home.x, y: home.y },
      ]);
    });
    snowFight = { fighters, nextThrow: now };
  }

  /** Click the cooler: water goes everywhere, and the Claude spark fetches a mop. */
  function spillWater(now) {
    if (reducedMotion || spill) return;
    spill = { at: now, mopStart: 0 };
    claude.fetching = true; // hurries over instead of strolling
    sendPet(claude, MOP_SPOT, 'mop', MOP_TIME + 300);
  }

  return {
    /** A click that landed on a name tag may still be a click on the ball behind it: throw it if so. */
    pokeBall(clientX, clientY) {
      const bounds = canvas.getBoundingClientRect();
      const x = ((clientX - bounds.left) / bounds.width) * WIDTH;
      const y = ((clientY - bounds.top) / bounds.height) * HEIGHT;
      const now = performance.now();
      const spot = ballPosition(now);
      if (ball.carried || Math.abs(x - spot.x) > 8 || Math.abs(y - (spot.y - 3 - spot.height)) > 8) return false;
      throwBall(now);
      return true;
    },
    setSeasons(value) {
      if (value && typeof value === 'object') seasons = { ...seasons, ...value };
    },
    setLatitude(value) {
      if (Number.isFinite(value)) latitude = Math.max(-66, Math.min(66, value));
    },
    update(nextAgents) {
      const present = (list, id) => inOffice(list[id], id);
      for (const id of VISITORS) {
        const wasHere = present(agents, id);
        const isHere = present(nextAgents, id);
        if (reducedMotion || wasHere === isHere) continue;
        if (id === 'reviewer' && isHere && guestUntil) {
          guestUntil = 0; // a real review starts while the guest is in: they simply stay
          continue;
        }
        // A visitor beams in when their work starts and out again when it ends (not on the first snapshot).
        if (!Object.keys(agents).length) continue;
        const existing = beams.findIndex((beam) => beam.id === id);
        if (existing >= 0) beams.splice(existing, 1);
        beams.push({ id, mode: isHere ? 'in' : 'out', start: performance.now() });
      }
      if (snowFight) {
        for (const id of snowFight.fighters) {
          const walker = walkers.get(id);
          if (walker?.pauseUntil && nextAgents[id] && nextAgents[id].status !== 'idle') walker.pauseUntil = 1; // back to work
        }
      }
      agents = nextAgents;
    },
    setBoard(nextBoard) {
      board = nextBoard;
    },
    /** The team walks to the meeting table for the stand-up, then back to their desks. */
    gather() {
      if (reducedMotion) return;
      for (const [id, spot] of Object.entries(MEETING_SPOTS)) {
        if (walkers.has(id)) continue;
        const home = standSpot(id);
        walk(id, [
          { x: home.x, y: CORRIDOR },
          { x: spot.x, y: CORRIDOR },
          { ...spot, pause: 9000 },
          { x: spot.x, y: CORRIDOR },
          { x: home.x, y: CORRIDOR },
          { x: home.x, y: home.y },
        ]);
      }
    },
    /** Confetti falls and the dog gets the zoomies. */
    celebrate() {
      if (reducedMotion) return;
      const colours = ['#ff5a7a', '#f5c518', '#4c9aff', '#36b37e', '#b07cf0', '#ff8f6b'];
      for (let count = 0; count < 110; count += 1) {
        confetti.push({ x: between(0, WIDTH), y: between(-120, 0), fall: between(28, 60), sway: between(0, 6), colour: pick(colours) });
      }
      const now = performance.now();
      dog.zoomUntil = now + 9000;
      dog.lovedUntil = now + 1500;
      if (dog.state === 'sleep') dog.state = 'sit';
      dog.until = now;
    },
    /** Someone walks over to someone else's desk, pauses, and walks back. */
    visit(from, to) {
      if (reducedMotion || !SEATS[from] || !SEATS[to] || walkers.has(from)) return;
      const home = standSpot(from);
      const there = standSpot(to);
      walk(from, [
        { x: home.x, y: CORRIDOR },
        { x: there.x, y: CORRIDOR },
        { x: there.x, y: there.y, pause: 1400 },
        { x: there.x, y: CORRIDOR },
        { x: home.x, y: CORRIDOR },
        { x: home.x, y: home.y },
      ]);
    },
  };
}
