const TILE = 32;
const COLS = 24;
const ROWS = 18;
const FLOOR_COUNT = 4;

const canvas = document.querySelector("#game");
const ctx = canvas.getContext("2d");
const portrait = document.querySelector("#portrait");
const portraitCtx = portrait.getContext("2d");
const classSelect = document.querySelector("#classSelect");
const gameOver = document.querySelector("#gameOver");
const classGrid = document.querySelector("#classGrid");
const restartButton = document.querySelector("#restartButton");
const soundButton = document.querySelector("#soundButton");
const installButton = document.querySelector("#installButton");
let deferredInstallPrompt = null;

const ui = {
  floor: document.querySelector("#floorLabel"),
  className: document.querySelector("#className"),
  heroName: document.querySelector("#heroName"),
  heroTagline: document.querySelector("#heroTagline"),
  level: document.querySelector("#level"),
  xp: document.querySelector("#xp"),
  hp: document.querySelector("#hp"),
  attack: document.querySelector("#attack"),
  defense: document.querySelector("#defense"),
  pride: document.querySelector("#pride"),
  gear: document.querySelector("#gearList"),
  log: document.querySelector("#log"),
  endEyebrow: document.querySelector("#endEyebrow"),
  endTitle: document.querySelector("#endTitle"),
  endCopy: document.querySelector("#endCopy"),
};

const classes = [
  {
    id: "knight",
    name: "Sir Splash",
    className: "Tank Knight",
    tagline: "A brave beefcake in heart-print speedos.",
    skin: "#d58b61",
    hair: "#3b243f",
    suit: "#ff5d9e",
    accent: "#ffe66d",
    hp: 22,
    attack: 5,
    defense: 3,
    pride: 2,
  },
  {
    id: "mage",
    name: "Fizz Arcana",
    className: "Glitter Mage",
    tagline: "Casts sparkle bolts and refuses boring swimwear.",
    skin: "#c17452",
    hair: "#62d977",
    suit: "#4db8ff",
    accent: "#a78bfa",
    hp: 16,
    attack: 7,
    defense: 1,
    pride: 4,
  },
  {
    id: "rogue",
    name: "Velvet Dash",
    className: "Disco Rogue",
    tagline: "Quick feet, cute shades, maximum confidence.",
    skin: "#f0ad7a",
    hair: "#ffb347",
    suit: "#62d977",
    accent: "#ff5a5f",
    hp: 18,
    attack: 6,
    defense: 2,
    pride: 3,
  },
  {
    id: "bard",
    name: "Chord Cupid",
    className: "Beach Bard",
    tagline: "Heals hearts with tiny anthems and big charm.",
    skin: "#8e5d45",
    hair: "#a78bfa",
    suit: "#ffe66d",
    accent: "#4db8ff",
    hp: 19,
    attack: 4,
    defense: 2,
    pride: 6,
  },
];

const lootTable = [
  { name: "Feather Boa of Bravery", kind: "pride", amount: 2 },
  { name: "Glitter Guard Anklets", kind: "defense", amount: 1 },
  { name: "Satin Capelet", kind: "defense", amount: 2 },
  { name: "Rainbow Buckler", kind: "defense", amount: 2 },
  { name: "Sequined Sword", kind: "attack", amount: 2 },
  { name: "Lip Gloss Wand", kind: "attack", amount: 3 },
  { name: "Lucky Pool Sandals", kind: "pride", amount: 3 },
  { name: "Emergency Smoothie", kind: "heal", amount: 8 },
];

const state = {
  selectedClass: null,
  hero: null,
  floor: 1,
  map: [],
  enemies: [],
  items: [],
  stairs: { x: 0, y: 0 },
  log: [],
  playing: false,
  won: false,
};

const audio = (() => {
  const AudioContext = window.AudioContext || window.webkitAudioContext;
  const melody = [72, 74, 76, 79, 81, 84, 81, 79, 76, 74, 72, 67, 69, 71, 72, null];
  const progression = [
    { bass: 36, chord: [60, 64, 67] },
    { bass: 43, chord: [59, 62, 67] },
    { bass: 45, chord: [57, 60, 64] },
    { bass: 41, chord: [57, 60, 65] },
  ];
  let ctx = null;
  let master = null;
  let musicGain = null;
  let sfxGain = null;
  let musicTimer = null;
  let nextMusicTime = 0;
  let musicStep = 0;
  let enabled = true;

  function setup() {
    if (!AudioContext || ctx) return ctx;
    ctx = new AudioContext();
    master = ctx.createGain();
    musicGain = ctx.createGain();
    sfxGain = ctx.createGain();
    master.gain.value = 0.78;
    musicGain.gain.value = 0.2;
    sfxGain.gain.value = 0.48;
    musicGain.connect(master);
    sfxGain.connect(master);
    master.connect(ctx.destination);
    return ctx;
  }

  function refreshButton() {
    if (!soundButton) return;
    soundButton.textContent = enabled ? "Sound On" : "Sound Off";
    soundButton.setAttribute("aria-pressed", String(enabled));
    soundButton.classList.toggle("is-muted", !enabled);
  }

  function midiToHz(note) {
    return 440 * 2 ** ((note - 69) / 12);
  }

  function resume() {
    setup();
    if (ctx?.state === "suspended") ctx.resume();
  }

  function note(noteNumber, start, duration, options = {}) {
    if (!enabled || !ctx || noteNumber == null) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    const volume = options.volume ?? 0.18;
    const attack = options.attack ?? 0.012;
    const release = options.release ?? 0.08;
    const end = start + duration;

    osc.type = options.type ?? "square";
    osc.frequency.setValueAtTime(midiToHz(noteNumber), start);
    if (options.slideTo) {
      osc.frequency.exponentialRampToValueAtTime(midiToHz(options.slideTo), Math.max(start + 0.01, end));
    }

    filter.type = "lowpass";
    filter.frequency.setValueAtTime(options.cutoff ?? 2400, start);
    filter.Q.value = options.q ?? 0.5;

    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, end + release);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(options.bus ?? sfxGain);
    osc.start(start);
    osc.stop(end + release + 0.02);
  }

  function chord(notes, start, duration, options = {}) {
    notes.forEach((noteNumber, index) => {
      note(noteNumber, start + index * 0.012, duration, options);
    });
  }

  function scheduleMusic() {
    if (!ctx || !enabled) return;
    while (nextMusicTime < ctx.currentTime + 0.45) {
      const beat = musicStep % 16;
      const harmony = progression[Math.floor(beat / 4)];

      if (beat % 4 === 0) {
        note(harmony.bass, nextMusicTime, 0.38, {
          bus: musicGain,
          cutoff: 900,
          type: "triangle",
          volume: 0.12,
        });
        chord(harmony.chord, nextMusicTime + 0.02, 0.75, {
          bus: musicGain,
          cutoff: 1700,
          type: "sine",
          volume: 0.045,
          release: 0.25,
        });
      }

      note(melody[beat], nextMusicTime, 0.18, {
        bus: musicGain,
        cutoff: 2600,
        type: "square",
        volume: beat % 4 === 0 ? 0.1 : 0.07,
      });
      if (beat % 2 === 1) {
        note(96, nextMusicTime + 0.02, 0.03, {
          bus: musicGain,
          cutoff: 3600,
          type: "triangle",
          volume: 0.025,
          release: 0.03,
        });
      }

      musicStep += 1;
      nextMusicTime += 0.24;
    }
  }

  function startMusic() {
    if (!enabled) return;
    resume();
    if (!ctx || musicTimer) return;
    nextMusicTime = ctx.currentTime + 0.04;
    scheduleMusic();
    musicTimer = window.setInterval(scheduleMusic, 100);
  }

  function stopMusic() {
    if (!musicTimer) return;
    window.clearInterval(musicTimer);
    musicTimer = null;
  }

  const sfx = {
    heroAction() {
      resume();
      if (!ctx || !enabled) return;
      const t = ctx.currentTime;
      note(67, t, 0.08, { type: "triangle", volume: 0.13, cutoff: 1800 });
      note(72, t + 0.055, 0.1, { type: "triangle", volume: 0.1, cutoff: 2200 });
    },
    wall() {
      resume();
      if (!ctx || !enabled) return;
      const t = ctx.currentTime;
      note(42, t, 0.09, { type: "square", slideTo: 36, volume: 0.16, cutoff: 700 });
      note(30, t + 0.025, 0.07, { type: "triangle", volume: 0.13, cutoff: 500 });
    },
    enemyHit() {
      resume();
      if (!ctx || !enabled) return;
      const t = ctx.currentTime;
      note(76, t, 0.08, { type: "sawtooth", slideTo: 69, volume: 0.17, cutoff: 1800 });
      note(81, t + 0.035, 0.07, { type: "square", slideTo: 74, volume: 0.1, cutoff: 2000 });
    },
    heroHit() {
      resume();
      if (!ctx || !enabled) return;
      const t = ctx.currentTime;
      note(48, t, 0.12, { type: "sawtooth", slideTo: 41, volume: 0.18, cutoff: 1000 });
      note(43, t + 0.045, 0.1, { type: "square", slideTo: 38, volume: 0.11, cutoff: 900 });
    },
    enemyAction() {
      resume();
      if (!ctx || !enabled) return;
      note(55, ctx.currentTime, 0.05, { type: "triangle", volume: 0.05, cutoff: 1200 });
    },
    item(kind) {
      resume();
      if (!ctx || !enabled) return;
      const t = ctx.currentTime;
      const notes = kind === "heal" ? [67, 71, 74, 79] : kind === "attack" ? [72, 76, 79, 84] : kind === "defense" ? [65, 69, 72, 77] : [60, 64, 67, 72];
      notes.forEach((noteNumber, index) => {
        note(noteNumber, t + index * 0.045, 0.12, { type: "square", volume: 0.11, cutoff: 2600 });
      });
    },
    stairs() {
      resume();
      if (!ctx || !enabled) return;
      const t = ctx.currentTime;
      [60, 67, 72, 79, 84].forEach((noteNumber, index) => {
        note(noteNumber, t + index * 0.06, 0.16, { type: "triangle", volume: 0.12, cutoff: 2200 });
      });
    },
    levelUp() {
      resume();
      if (!ctx || !enabled) return;
      const t = ctx.currentTime;
      [60, 64, 67, 72, 76, 79].forEach((noteNumber, index) => {
        note(noteNumber, t + index * 0.045, 0.18, { type: "square", volume: 0.1, cutoff: 2800 });
      });
    },
    win() {
      resume();
      if (!ctx || !enabled) return;
      const t = ctx.currentTime;
      chord([60, 64, 67, 72], t, 0.7, { type: "triangle", volume: 0.1, cutoff: 2600, release: 0.35 });
      chord([65, 69, 72, 77], t + 0.35, 0.8, { type: "square", volume: 0.08, cutoff: 2500, release: 0.4 });
    },
    lose() {
      resume();
      if (!ctx || !enabled) return;
      const t = ctx.currentTime;
      note(48, t, 0.28, { type: "triangle", slideTo: 43, volume: 0.14, cutoff: 900, release: 0.2 });
      note(40, t + 0.22, 0.38, { type: "sine", slideTo: 36, volume: 0.12, cutoff: 700, release: 0.25 });
    },
  };

  return {
    ...sfx,
    refreshButton,
    startMusic,
    stopMusic,
    toggle() {
      enabled = !enabled;
      refreshButton();
      if (enabled) {
        startMusic();
        sfx.item("pride");
      } else {
        stopMusic();
      }
    },
  };
})();

function rand(max) {
  return Math.floor(Math.random() * max);
}

function choice(items) {
  return items[rand(items.length)];
}

function makeHero(heroClass) {
  return {
    ...heroClass,
    x: 2,
    y: 2,
    level: 1,
    xp: 0,
    nextXp: 8,
    maxHp: heroClass.hp,
    hp: heroClass.hp,
    baseAttack: heroClass.attack,
    baseDefense: heroClass.defense,
    gear: [],
  };
}

function startRun(heroClass) {
  audio.startMusic();
  state.selectedClass = heroClass;
  state.hero = makeHero(heroClass);
  state.floor = 1;
  state.log = [];
  state.playing = true;
  state.won = false;
  classSelect.classList.add("hidden");
  gameOver.classList.add("hidden");
  addLog(`${heroClass.name} dives into the dungeon.`);
  buildFloor();
  updateUi();
  draw();
}

function buildFloor() {
  state.map = Array.from({ length: ROWS }, (_, y) =>
    Array.from({ length: COLS }, (_, x) => {
      if (x === 0 || y === 0 || x === COLS - 1 || y === ROWS - 1) return 1;
      return Math.random() < 0.11 + state.floor * 0.01 ? 1 : 0;
    })
  );

  state.hero.x = 2;
  state.hero.y = 2;
  state.map[2][2] = 0;

  const blocked = new Set(["2,2"]);
  state.enemies = [];
  state.items = [];

  state.stairs = openSpot(blocked, COLS - 4, ROWS - 4);
  carvePath({ x: state.hero.x, y: state.hero.y }, state.stairs);
  blocked.add(`${state.stairs.x},${state.stairs.y}`);

  const enemyCount = 5 + state.floor * 2;
  for (let i = 0; i < enemyCount; i += 1) {
    const spot = openSpot(blocked);
    blocked.add(`${spot.x},${spot.y}`);
    state.enemies.push({
      ...spot,
      hp: 8 + state.floor * 3,
      maxHp: 8 + state.floor * 3,
      attack: 3 + state.floor,
      defense: Math.floor(state.floor / 2),
      xp: 3 + state.floor,
      type: choice(["slime", "bat", "shade"]),
    });
  }

  const itemCount = 4 + state.floor;
  for (let i = 0; i < itemCount; i += 1) {
    const spot = openSpot(blocked);
    blocked.add(`${spot.x},${spot.y}`);
    state.items.push({ ...spot, loot: { ...choice(lootTable) } });
  }

  addLog(`Floor ${state.floor}: a new maze shimmers open.`);
}

function openSpot(blocked, nearX, nearY) {
  for (let tries = 0; tries < 500; tries += 1) {
    const x = nearX ? Math.max(1, Math.min(COLS - 2, nearX + rand(7) - 3)) : 1 + rand(COLS - 2);
    const y = nearY ? Math.max(1, Math.min(ROWS - 2, nearY + rand(7) - 3)) : 1 + rand(ROWS - 2);
    if (state.map[y][x] === 0 && !blocked.has(`${x},${y}`)) return { x, y };
  }

  for (let y = 1; y < ROWS - 1; y += 1) {
    for (let x = 1; x < COLS - 1; x += 1) {
      if (state.map[y][x] === 0 && !blocked.has(`${x},${y}`)) return { x, y };
    }
  }
  return { x: 2, y: 2 };
}

function carvePath(from, to) {
  let x = from.x;
  let y = from.y;
  while (x !== to.x) {
    state.map[y][x] = 0;
    x += Math.sign(to.x - x);
  }
  while (y !== to.y) {
    state.map[y][x] = 0;
    y += Math.sign(to.y - y);
  }
  state.map[to.y][to.x] = 0;
}

function totalStat(kind) {
  const base = kind === "attack" ? state.hero.baseAttack : state.hero.baseDefense;
  return state.hero.gear.reduce((sum, gear) => sum + (gear.kind === kind ? gear.amount : 0), base);
}

function addLog(message) {
  state.log.unshift(message);
  state.log = state.log.slice(0, 8);
}

function moveHero(dx, dy) {
  if (!state.playing || !state.hero) return;
  const nx = state.hero.x + dx;
  const ny = state.hero.y + dy;
  if (state.map[ny]?.[nx] === 1) {
    audio.wall();
    addLog("A wall blocks the way.");
    updateUi();
    return;
  }

  const enemy = state.enemies.find((target) => target.x === nx && target.y === ny);
  if (enemy) {
    attackEnemy(enemy);
  } else {
    audio.heroAction();
    state.hero.x = nx;
    state.hero.y = ny;
    collectItem();
    useStairs();
  }

  if (state.playing) enemyTurn();
  updateUi();
  draw();
}

function attackEnemy(enemy) {
  const damage = Math.max(1, totalStat("attack") + rand(4) - enemy.defense);
  enemy.hp -= damage;
  audio.enemyHit();
  addLog(`${state.hero.name} hits for ${damage}.`);
  if (enemy.hp <= 0) {
    state.enemies = state.enemies.filter((target) => target !== enemy);
    state.hero.x = enemy.x;
    state.hero.y = enemy.y;
    gainXp(enemy.xp);
    addLog(`${enemy.type} defeated.`);
    collectItem();
  }
}

function gainXp(amount) {
  state.hero.xp += amount;
  while (state.hero.xp >= state.hero.nextXp) {
    state.hero.xp -= state.hero.nextXp;
    state.hero.level += 1;
    state.hero.nextXp += 5;
    state.hero.maxHp += 5;
    state.hero.hp = state.hero.maxHp;
    state.hero.baseAttack += 1;
    state.hero.baseDefense += state.hero.level % 2;
    state.hero.pride += 1;
    audio.levelUp();
    addLog(`Level ${state.hero.level}! Fully refreshed.`);
  }
}

function collectItem() {
  const item = state.items.find((target) => target.x === state.hero.x && target.y === state.hero.y);
  if (!item) return;

  state.items = state.items.filter((target) => target !== item);
  audio.item(item.loot.kind);
  if (item.loot.kind === "heal") {
    state.hero.hp = Math.min(state.hero.maxHp, state.hero.hp + item.loot.amount);
    addLog(`${item.loot.name}: +${item.loot.amount} HP.`);
  } else {
    state.hero.gear.push(item.loot);
    if (item.loot.kind === "pride") state.hero.pride += item.loot.amount;
    addLog(`${item.loot.name} equipped.`);
  }
}

function useStairs() {
  if (state.hero.x !== state.stairs.x || state.hero.y !== state.stairs.y) return;
  audio.stairs();
  if (state.floor === FLOOR_COUNT) {
    finishRun(true);
    return;
  }
  state.floor += 1;
  buildFloor();
}

function enemyTurn() {
  let moved = false;
  for (const enemy of state.enemies) {
    const dist = Math.abs(enemy.x - state.hero.x) + Math.abs(enemy.y - state.hero.y);
    if (dist === 1) {
      const damage = Math.max(1, enemy.attack + rand(3) - totalStat("defense"));
      state.hero.hp -= damage;
      audio.heroHit();
      addLog(`${enemy.type} nips for ${damage}.`);
      if (state.hero.hp <= 0) {
        finishRun(false);
        return;
      }
      continue;
    }

    if (dist < 7 && Math.random() < 0.55) {
      const dx = Math.sign(state.hero.x - enemy.x);
      const dy = Math.sign(state.hero.y - enemy.y);
      const options = Math.abs(state.hero.x - enemy.x) > Math.abs(state.hero.y - enemy.y)
        ? [[dx, 0], [0, dy]]
        : [[0, dy], [dx, 0]];
      for (const [mx, my] of options) {
        if (canEnemyMove(enemy.x + mx, enemy.y + my)) {
          enemy.x += mx;
          enemy.y += my;
          moved = true;
          break;
        }
      }
    }
  }
  if (moved) audio.enemyAction();
}

function canEnemyMove(x, y) {
  return (
    state.map[y]?.[x] === 0 &&
    !(state.hero.x === x && state.hero.y === y) &&
    !state.enemies.some((enemy) => enemy.x === x && enemy.y === y)
  );
}

function finishRun(won) {
  state.playing = false;
  state.won = won;
  audio.stopMusic();
  gameOver.classList.remove("hidden");
  if (won) {
    audio.win();
    ui.endEyebrow.textContent = "Dungeon Cleared";
    ui.endTitle.textContent = "You found the Rainbow Relic!";
    ui.endCopy.textContent = `${state.hero.name} exits at level ${state.hero.level} with ${state.hero.pride} Pride.`;
  } else {
    audio.lose();
    ui.endEyebrow.textContent = "Run Ended";
    ui.endTitle.textContent = "The dungeon wins this round.";
    ui.endCopy.textContent = `${state.hero.name} made it to floor ${state.floor}. The next run is already sparkling.`;
  }
}

function updateUi() {
  if (!state.hero) return;
  ui.floor.textContent = `Floor ${state.floor}`;
  ui.className.textContent = state.hero.className;
  ui.heroName.textContent = state.hero.name;
  ui.heroTagline.textContent = state.hero.tagline;
  ui.level.textContent = state.hero.level;
  ui.xp.textContent = `${state.hero.xp} / ${state.hero.nextXp}`;
  ui.hp.textContent = `${Math.max(0, state.hero.hp)} / ${state.hero.maxHp}`;
  ui.attack.textContent = totalStat("attack");
  ui.defense.textContent = totalStat("defense");
  ui.pride.textContent = state.hero.pride;
  ui.gear.innerHTML = state.hero.gear.length
    ? state.hero.gear.slice(-7).map((gear) => `<li><strong>${gear.name}</strong> +${gear.amount} ${gear.kind}</li>`).join("")
    : "<li>None yet</li>";
  ui.log.innerHTML = state.log.map((entry) => `<li>${entry}</li>`).join("");
  drawSprite(portraitCtx, state.hero, 0, 0, 3);
}

function draw() {
  ctx.fillStyle = "#08070d";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  for (let y = 0; y < ROWS; y += 1) {
    for (let x = 0; x < COLS; x += 1) {
      drawTile(x, y, state.map[y]?.[x] ?? 1);
    }
  }

  drawStairs(state.stairs.x, state.stairs.y);
  for (const item of state.items) drawLoot(item.x, item.y, item.loot.kind);
  for (const enemy of state.enemies) drawEnemy(enemy);
  if (state.hero) drawSprite(ctx, state.hero, state.hero.x * TILE, state.hero.y * TILE, 1);
}

function drawTile(x, y, wall) {
  const px = x * TILE;
  const py = y * TILE;
  if (wall) {
    ctx.fillStyle = "#2a2440";
    ctx.fillRect(px, py, TILE, TILE);
    ctx.fillStyle = "#3b3154";
    ctx.fillRect(px + 2, py + 2, TILE - 4, 6);
    ctx.fillRect(px + 2, py + 18, TILE - 4, 4);
  } else {
    ctx.fillStyle = "#15111d";
    ctx.fillRect(px, py, TILE, TILE);
    ctx.fillStyle = x % 2 === y % 2 ? "#1c1728" : "#181421";
    ctx.fillRect(px + 1, py + 1, TILE - 2, TILE - 2);
  }
}

function drawStairs(x, y) {
  const px = x * TILE;
  const py = y * TILE;
  ctx.fillStyle = "#ffe66d";
  ctx.fillRect(px + 7, py + 7, 18, 18);
  ctx.fillStyle = "#ff5d9e";
  ctx.fillRect(px + 10, py + 10, 12, 3);
  ctx.fillStyle = "#4db8ff";
  ctx.fillRect(px + 10, py + 16, 12, 3);
}

function drawLoot(x, y, kind) {
  const px = x * TILE;
  const py = y * TILE;
  ctx.fillStyle = kind === "attack" ? "#ff5a5f" : kind === "defense" ? "#4db8ff" : kind === "heal" ? "#62d977" : "#a78bfa";
  ctx.fillRect(px + 10, py + 8, 12, 16);
  ctx.fillStyle = "#f8f4e8";
  ctx.fillRect(px + 13, py + 11, 6, 3);
  ctx.fillRect(px + 13, py + 18, 6, 3);
}

function drawEnemy(enemy) {
  const px = enemy.x * TILE;
  const py = enemy.y * TILE;
  ctx.fillStyle = enemy.type === "slime" ? "#62d977" : enemy.type === "bat" ? "#a78bfa" : "#4a3b5f";
  ctx.fillRect(px + 7, py + 12, 18, 14);
  ctx.fillStyle = "#15111d";
  ctx.fillRect(px + 11, py + 16, 3, 3);
  ctx.fillRect(px + 18, py + 16, 3, 3);
  ctx.fillStyle = "#ff5d9e";
  ctx.fillRect(px + 8, py + 26, Math.max(2, Math.floor((enemy.hp / enemy.maxHp) * 16)), 2);
}

function drawSprite(targetCtx, hero, x, y, scale = 1) {
  const s = scale;
  targetCtx.clearRect(x, y, 32 * s, 32 * s);
  targetCtx.fillStyle = "rgba(0, 0, 0, 0.25)";
  targetCtx.fillRect(x + 8 * s, y + 28 * s, 16 * s, 2 * s);

  targetCtx.fillStyle = hero.skin;
  targetCtx.fillRect(x + 11 * s, y + 6 * s, 10 * s, 8 * s);
  targetCtx.fillRect(x + 9 * s, y + 14 * s, 14 * s, 10 * s);
  targetCtx.fillRect(x + 7 * s, y + 15 * s, 3 * s, 8 * s);
  targetCtx.fillRect(x + 22 * s, y + 15 * s, 3 * s, 8 * s);
  targetCtx.fillRect(x + 10 * s, y + 24 * s, 4 * s, 5 * s);
  targetCtx.fillRect(x + 18 * s, y + 24 * s, 4 * s, 5 * s);

  targetCtx.fillStyle = hero.hair;
  targetCtx.fillRect(x + 10 * s, y + 4 * s, 12 * s, 4 * s);
  targetCtx.fillRect(x + 9 * s, y + 7 * s, 4 * s, 5 * s);

  targetCtx.fillStyle = "#15111d";
  targetCtx.fillRect(x + 13 * s, y + 9 * s, 2 * s, 2 * s);
  targetCtx.fillRect(x + 18 * s, y + 9 * s, 2 * s, 2 * s);
  targetCtx.fillStyle = "#ff5d9e";
  targetCtx.fillRect(x + 15 * s, y + 12 * s, 4 * s, 1 * s);

  targetCtx.fillStyle = hero.suit;
  targetCtx.fillRect(x + 10 * s, y + 20 * s, 12 * s, 5 * s);
  targetCtx.fillStyle = hero.accent;
  targetCtx.fillRect(x + 12 * s, y + 21 * s, 2 * s, 2 * s);
  targetCtx.fillRect(x + 17 * s, y + 21 * s, 2 * s, 2 * s);

  if (hero.id === "knight") {
    targetCtx.fillStyle = "#c8d3dc";
    targetCtx.fillRect(x + 4 * s, y + 16 * s, 5 * s, 8 * s);
  }
  if (hero.id === "mage") {
    targetCtx.fillStyle = "#ffe66d";
    targetCtx.fillRect(x + 24 * s, y + 10 * s, 2 * s, 15 * s);
    targetCtx.fillRect(x + 22 * s, y + 8 * s, 6 * s, 3 * s);
  }
  if (hero.id === "rogue") {
    targetCtx.fillStyle = "#15111d";
    targetCtx.fillRect(x + 12 * s, y + 8 * s, 9 * s, 2 * s);
  }
  if (hero.id === "bard") {
    targetCtx.fillStyle = "#ffb347";
    targetCtx.fillRect(x + 23 * s, y + 15 * s, 5 * s, 8 * s);
    targetCtx.fillStyle = "#15111d";
    targetCtx.fillRect(x + 25 * s, y + 16 * s, 1 * s, 6 * s);
  }
}

function buildClassCards() {
  classGrid.innerHTML = "";
  for (const heroClass of classes) {
    const button = document.createElement("button");
    button.className = "class-card";
    button.type = "button";
    button.innerHTML = `<canvas width="32" height="32"></canvas><strong>${heroClass.className}</strong><span>${heroClass.tagline}</span>`;
    button.addEventListener("click", () => startRun(heroClass));
    classGrid.append(button);
    drawSprite(button.querySelector("canvas").getContext("2d"), heroClass, 0, 0, 1);
  }
}

window.addEventListener("keydown", (event) => {
  const keys = {
    ArrowUp: [0, -1],
    KeyW: [0, -1],
    ArrowDown: [0, 1],
    KeyS: [0, 1],
    ArrowLeft: [-1, 0],
    KeyA: [-1, 0],
    ArrowRight: [1, 0],
    KeyD: [1, 0],
  };

  if (keys[event.code]) {
    event.preventDefault();
    moveHero(...keys[event.code]);
  }

  if (event.code === "Space" && state.playing) {
    event.preventDefault();
    audio.heroAction();
    addLog(`${state.hero.name} catches their breath.`);
    enemyTurn();
    updateUi();
    draw();
  }
});

document.querySelectorAll("[data-move]").forEach((button) => {
  button.addEventListener("click", () => {
    const [dx, dy] = button.dataset.move.split(",").map(Number);
    moveHero(dx, dy);
  });
});

document.querySelector("[data-wait]").addEventListener("click", () => {
  if (!state.playing) return;
  audio.heroAction();
  addLog(`${state.hero.name} catches their breath.`);
  enemyTurn();
  updateUi();
  draw();
});

restartButton.addEventListener("click", () => {
  gameOver.classList.add("hidden");
  classSelect.classList.remove("hidden");
});

soundButton.addEventListener("click", () => {
  audio.toggle();
});

if (installButton) {
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    deferredInstallPrompt = event;
    installButton.classList.remove("hidden");
  });

  installButton.addEventListener("click", async () => {
    if (!deferredInstallPrompt) return;
    deferredInstallPrompt.prompt();
    await deferredInstallPrompt.userChoice;
    deferredInstallPrompt = null;
    installButton.classList.add("hidden");
  });

  window.addEventListener("appinstalled", () => {
    deferredInstallPrompt = null;
    installButton.classList.add("hidden");
  });
}

audio.refreshButton();
buildClassCards();
draw();
