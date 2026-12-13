"use strict";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const menu = document.getElementById("menu");
const pausePanel = document.getElementById("pausePanel");
const resultPanel = document.getElementById("resultPanel");

const W = 1280;
const H = 720;
const keys = new Set();
let state = "menu";
let lastTime = 0;
let matchTime = 180;
let shake = 0;
let particles = [];
let floatingText = [];
let projectiles = [];
let selectedPlayer = "nova";
let selectedOpponent = "vex";
let selectedStageId = "orbit";
let menuStep = "home";
let matchElapsed = 0;
let roundIntro = 0;
let fightCalloutTimer = 0;
let hitStop = 0;
let soundEnabled = true;
let audioContext = null;
let controllerInput = null;
let previousGamepadButtons = [];
let previousGamepadDirections = {};
let gamepadConnected = false;
let controllerEnabled = true;

const stages = {
  orbit: {
    name: "ORBITAL RING",
    sky: ["#090d1d", "#17203a", "#111827"],
    accent: "#38bdf8",
    secondary: "#f472b6",
    hazardColor: "#67e8f9",
    hazardName: "ION SURGE",
    hazardX: 575,
    hazardW: 130,
    platform: { x: 170, y: 575, w: 940, h: 22 },
    ledges: [{ x: 300, y: 430, w: 230, h: 16 }, { x: 750, y: 430, w: 230, h: 16 }],
  },
  foundry: {
    name: "EMBER FOUNDRY",
    sky: ["#180f1a", "#542616", "#20131a"],
    accent: "#fb923c",
    secondary: "#facc15",
    hazardColor: "#fb923c",
    hazardName: "VENT ERUPTION",
    hazardX: 530,
    hazardW: 220,
    platform: { x: 170, y: 575, w: 940, h: 22 },
    ledges: [{ x: 230, y: 455, w: 220, h: 16 }, { x: 530, y: 400, w: 220, h: 16 }, { x: 830, y: 455, w: 220, h: 16 }],
  },
  harbor: {
    name: "NEON HARBOR",
    sky: ["#0b1026", "#12384a", "#101827"],
    accent: "#c084fc",
    secondary: "#22d3ee",
    hazardColor: "#c084fc",
    hazardName: "NEON SURGE",
    hazardX: 600,
    hazardW: 120,
    platform: { x: 170, y: 575, w: 940, h: 22 },
    ledges: [{ x: 245, y: 430, w: 220, h: 16 }, { x: 815, y: 430, w: 220, h: 16 }],
  },
};

let currentStage = stages[selectedStageId];

const characterData = {
  nova: {
    name: "NOVA",
    role: "COMET RUNNER",
    main: "#38bdf8",
    light: "#bae6fd",
    dark: "#2563eb",
    speed: 1.12,
    weight: 0.94,
    specialName: "COMET DRIVE",
    specialType: "dash",
  },
  vex: {
    name: "VEX",
    role: "GRAVITY BRAWLER",
    main: "#f472b6",
    light: "#fbcfe8",
    dark: "#7c3aed",
    speed: 0.88,
    weight: 1.2,
    specialName: "GRAVITY WELL",
    specialType: "pulse",
  },
  kite: {
    name: "KITE",
    role: "LONG-RANGE ACE",
    main: "#facc15",
    light: "#fef9c3",
    dark: "#ea580c",
    speed: 1.02,
    weight: 0.9,
    specialName: "SOLAR NEEDLE",
    specialType: "bolt",
  },
};

const player = makeFighter(selectedPlayer, 430, 480, 1);
const cpu = makeFighter("vex", 850, 480, -1);
let fighters = [player, cpu];

function makeFighter(type, x, y, facing) {
  const data = characterData[type];
  return {
    type,
    x,
    y,
    vx: 0,
    vy: 0,
    w: 62,
    h: 92,
    facing,
    percent: 0,
    guardEnergy: 100,
    combo: 0,
    comboTimer: 0,
    stocks: 3,
    grounded: false,
    jumps: 2,
    guard: false,
    attack: 0,
    attackType: "",
    attackCooldown: 0,
    attackHit: false,
    specialCooldown: 0,
    specialMode: "",
    specialTimer: 0,
    specialHit: false,
    dodgeCooldown: 0,
    dodgeTimer: 0,
    hazardCooldown: 0,
    invincible: 120,
    hitstun: 0,
    speed: data.speed,
    weight: data.weight,
  };
}

function resetFighter(fighter, spawnSide) {
  const data = characterData[fighter.type];
  fighter.x = spawnSide < 0 ? 850 : 430;
  fighter.y = 480;
  fighter.vx = 0;
  fighter.vy = 0;
  fighter.percent = 0;
  fighter.guardEnergy = 100;
  fighter.guarded = false;
  fighter.guard = false;
  fighter.hitstun = 0;
  fighter.attack = 0;
  fighter.attackCooldown = 0;
  fighter.attackHit = false;
  fighter.specialCooldown = 0;
  fighter.specialMode = "";
  fighter.specialTimer = 0;
  fighter.specialHit = false;
  fighter.dodgeCooldown = 0;
  fighter.dodgeTimer = 0;
  fighter.hazardCooldown = 0;
  fighter.combo = 0;
  fighter.comboTimer = 0;
  fighter.invincible = 120;
  fighter.speed = data.speed;
  fighter.weight = data.weight;
  fighter.jumps = 2;
  fighter.grounded = false;
}

function resetMatch() {
  matchTime = 180;
  matchElapsed = 0;
  roundIntro = 0;
  fightCalloutTimer = 0;
  hitStop = 0;
  particles = [];
  floatingText = [];
  projectiles = [];
  shake = 0;
  player.type = selectedPlayer;
  cpu.type = selectedOpponent;
  resetFighter(player, 1);
  resetFighter(cpu, -1);
  player.stocks = 3;
  cpu.stocks = 3;
  currentStage = stages[selectedStageId];
}

function startMatch() {
  if (state === "menu" && menuStep !== "stages") {
    showStep(menuStep === "home" ? "fighters" : "stages");
    return;
  }
  resetMatch();
  roundIntro = 150;
  menu.classList.add("is-hidden");
  pausePanel.hidden = true;
  resultPanel.hidden = true;
  state = "playing";
  lastTime = performance.now();
  ensureAudio();
}

function showMenu() {
  state = "menu";
  pausePanel.hidden = true;
  resultPanel.hidden = true;
  menu.classList.remove("is-hidden");
  showStep("home");
  resetMatch();
}

function showStep(step) {
  menuStep = step;
  document.getElementById("homeStep").hidden = step !== "home";
  document.getElementById("fighterStep").hidden = step !== "fighters";
  document.getElementById("stageStep").hidden = step !== "stages";
}

document.getElementById("playButton").addEventListener("click", () => showStep("fighters"));
document.getElementById("fighterNextButton").addEventListener("click", () => showStep("stages"));
document.getElementById("startButton").addEventListener("click", startMatch);
document.getElementById("soundToggle").addEventListener("click", (event) => {
  soundEnabled = !soundEnabled;
  updateSoundToggle(event.currentTarget);
  if (soundEnabled) {
    ensureAudio();
    playSfx("confirm");
  }
});
document.getElementById("resumeButton").addEventListener("click", () => {
  state = "playing";
  pausePanel.hidden = true;
  lastTime = performance.now();
});
document.getElementById("quitButton").addEventListener("click", showMenu);
document.getElementById("rematchButton").addEventListener("click", startMatch);
document.getElementById("resultMenuButton").addEventListener("click", showMenu);

document.querySelectorAll(".fighter-card[data-side]").forEach((card) => {
  card.addEventListener("click", () => {
    const side = card.dataset.side;
    const selectedType = card.dataset.fighter;
    if (side === "player") selectedPlayer = selectedType;
    else selectedOpponent = selectedType;
    document.querySelectorAll(`.fighter-card[data-side="${side}"]`).forEach((option) => {
      option.classList.toggle("is-selected", option === card);
    });
  });
});

document.querySelectorAll(".stage-card").forEach((card) => {
  card.addEventListener("click", () => selectStage(card.dataset.stage));
});

document.querySelectorAll("[data-step]").forEach((button) => {
  button.addEventListener("click", () => showStep(button.dataset.step));
});

function selectStage(stageId) {
  if (!stages[stageId]) return;
  selectedStageId = stageId;
  document.querySelectorAll(".stage-card").forEach((card) => {
    card.classList.toggle("is-selected", card.dataset.stage === stageId);
  });
}

const controllerToggle = document.getElementById("controllerEnabled");
const controllerStatus = document.getElementById("controllerStatus");
const soundToggle = document.getElementById("soundToggle");
controllerEnabled = controllerToggle.checked;
controllerToggle.addEventListener("change", () => {
  controllerEnabled = controllerToggle.checked;
  updateControllerStatus();
});

function updateControllerStatus() {
  let message;
  if (!controllerEnabled) {
    message = "Controller input is off";
  } else if (gamepadConnected) {
    message = "Controller connected";
  } else {
    message = "Connect and press any button";
  }
  if (controllerStatus.textContent !== message) controllerStatus.textContent = message;
}

function updateSoundToggle(button = soundToggle) {
  button.textContent = soundEnabled ? "SOUND ON" : "SOUND OFF";
  button.setAttribute("aria-pressed", String(soundEnabled));
}

function ensureAudio() {
  if (!soundEnabled) return;
  const AudioContextType = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextType) {
    soundEnabled = false;
    updateSoundToggle();
    return;
  }
  if (!audioContext) audioContext = new AudioContextType();
  if (audioContext.state === "suspended") {
    audioContext.resume().catch((error) => {
      console.error("Unable to resume game audio:", error);
      soundEnabled = false;
      updateSoundToggle();
    });
  }
}

function playSfx(kind) {
  if (!soundEnabled) return;
  ensureAudio();
  if (!audioContext || audioContext.state !== "running") return;

  const sounds = {
    confirm: [560, 0.07, "sine"],
    jump: [360, 0.08, "triangle"],
    hit: [140, 0.12, "sawtooth"],
    special: [220, 0.2, "square"],
    ko: [90, 0.4, "triangle"],
    guard: [260, 0.07, "sine"],
  };
  const [frequency, duration, waveform] = sounds[kind];
  const oscillator = audioContext.createOscillator();
  const volume = audioContext.createGain();
  const now = audioContext.currentTime;
  oscillator.type = waveform;
  oscillator.frequency.setValueAtTime(frequency, now);
  oscillator.frequency.exponentialRampToValueAtTime(Math.max(45, frequency * 0.55), now + duration);
  volume.gain.setValueAtTime(0.0001, now);
  volume.gain.exponentialRampToValueAtTime(0.075, now + 0.008);
  volume.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  oscillator.connect(volume);
  volume.connect(audioContext.destination);
  oscillator.start(now);
  oscillator.stop(now + duration);
}

window.addEventListener("gamepadconnected", () => {
  gamepadConnected = true;
  updateControllerStatus();
});

window.addEventListener("gamepaddisconnected", () => {
  gamepadConnected = false;
  previousGamepadButtons = [];
  updateControllerStatus();
});

window.addEventListener("keydown", (event) => {
  if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", " ", "KeyA", "KeyD", "KeyW", "KeyJ", "KeyK", "KeyL"].includes(event.code)) {
    event.preventDefault();
  }
  keys.add(event.code);

  if (event.code === "Enter" && state === "menu") {
    if (menuStep === "home") showStep("fighters");
    else if (menuStep === "fighters") showStep("stages");
    else startMatch();
  }
  if (event.code === "Escape") {
    if (state === "playing") {
      state = "paused";
      pausePanel.hidden = false;
    } else if (state === "paused") {
      state = "playing";
      pausePanel.hidden = true;
      lastTime = performance.now();
    } else if (state === "menu" && menuStep !== "home") {
      showStep(menuStep === "stages" ? "fighters" : "home");
    }
  }
});

window.addEventListener("keyup", (event) => {
  keys.delete(event.code);
});

function pollController() {
  controllerInput = null;
  if (!controllerEnabled || !navigator.getGamepads) {
    gamepadConnected = false;
    updateControllerStatus();
    return;
  }

  const gamepads = navigator.getGamepads();
  const pad = Array.from(gamepads).find((gamepad) => gamepad && gamepad.connected);
  gamepadConnected = Boolean(pad);
  updateControllerStatus();
  if (!pad) {
    previousGamepadButtons = [];
    previousGamepadDirections = {};
    return;
  }

  const isDown = (index) => Boolean(pad.buttons[index]?.pressed);
  const wasDown = (index) => Boolean(previousGamepadButtons[index]);
  const axisX = pad.axes[0] || 0;
  const axisY = pad.axes[1] || 0;
  const left = axisX < -0.35 || isDown(14);
  const right = axisX > 0.35 || isDown(15);
  const up = axisY < -0.45 || isDown(12);
  const down = axisY > 0.45 || isDown(13);

  controllerInput = {
    left,
    right,
    jump: isDown(0),
    jumpPressed: isDown(0) && !wasDown(0),
    jab: isDown(2),
    jabPressed: isDown(2) && !wasDown(2),
    smash: isDown(3),
    smashPressed: isDown(3) && !wasDown(3),
    guard: isDown(4),
    specialPressed: isDown(5) && !wasDown(5),
    dodgePressed: isDown(1) && !wasDown(1),
    up,
    down,
    confirmPressed: isDown(0) && !wasDown(0),
    backPressed: isDown(1) && !wasDown(1),
    pausePressed: isDown(9) && !wasDown(9),
    leftPressed: left && !previousGamepadDirections.left,
    rightPressed: right && !previousGamepadDirections.right,
    upPressed: up && !previousGamepadDirections.up,
    downPressed: down && !previousGamepadDirections.down,
  };
  previousGamepadButtons = pad.buttons.map((button) => button.pressed);
  previousGamepadDirections = { left, right, up, down };

  if (controllerInput.pausePressed) {
    if (state === "playing") {
      state = "paused";
      pausePanel.hidden = false;
    } else if (state === "paused") {
      state = "playing";
      pausePanel.hidden = true;
      lastTime = performance.now();
    }
  }

  if (state === "menu") {
    if (controllerInput.backPressed) {
      if (menuStep === "stages") showStep("fighters");
      else if (menuStep === "fighters") showStep("home");
    }
    if (controllerInput.confirmPressed) {
      if (menuStep === "home") showStep("fighters");
      else if (menuStep === "fighters") showStep("stages");
      else startMatch();
      controllerInput.jump = false;
      controllerInput.jumpPressed = false;
    }
    if (menuStep === "fighters") {
      if (controllerInput.upPressed) controllerSelectionGroup = "player";
      if (controllerInput.downPressed) controllerSelectionGroup = "opponent";
      if (controllerInput.leftPressed || controllerInput.rightPressed) {
        const side = controllerSelectionGroup;
        const types = ["nova", "vex", "kite"];
        const current = side === "player" ? selectedPlayer : selectedOpponent;
        const index = types.indexOf(current);
        const direction = controllerInput.leftPressed ? -1 : 1;
        const type = types[(index + direction + types.length) % types.length];
        const card = document.querySelector(`.fighter-card[data-side="${side}"][data-fighter="${type}"]`);
        card?.click();
      }
    } else if (menuStep === "stages" && (controllerInput.leftPressed || controllerInput.rightPressed)) {
      const stageIds = Object.keys(stages);
      const currentIndex = stageIds.indexOf(selectedStageId);
      const direction = controllerInput.leftPressed ? -1 : 1;
      selectStage(stageIds[(currentIndex + direction + stageIds.length) % stageIds.length]);
    }
  }
}

let controllerSelectionGroup = "player";

function rectsOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function jump(fighter) {
  if (fighter.jumps > 0 && fighter.hitstun <= 0) {
    fighter.vy = fighter.jumps === 2 ? -15 : -13;
    fighter.jumps -= 1;
    fighter.grounded = false;
    burst(fighter.x + fighter.w / 2, fighter.y + fighter.h, characterData[fighter.type].main, 5);
    playSfx("jump");
  }
}

function startAttack(fighter, type) {
  if (fighter.attackCooldown > 0 || fighter.hitstun > 0) return;
  fighter.attack = type === "smash" ? 24 : 16;
  fighter.attackType = type;
  fighter.attackCooldown = type === "smash" ? 42 : 28;
  fighter.attackHit = false;
  fighter.vx *= 0.3;
  if (type === "smash") fighter.vx += fighter.facing * 3.5;
}

function startSpecial(fighter) {
  if (fighter.specialCooldown > 0 || fighter.hitstun > 0) return;
  const data = characterData[fighter.type];
  fighter.specialCooldown = 420;
  fighter.specialMode = data.specialType;
  fighter.specialTimer = data.specialType === "dash" ? 12 : data.specialType === "pulse" ? 26 : 20;
  fighter.specialHit = false;
  playSfx("special");

  if (data.specialType === "dash") {
    fighter.vx = fighter.facing * 15;
    fighter.vy = 0;
    fighter.invincible = Math.max(fighter.invincible, 8);
  } else if (data.specialType === "bolt") {
    projectiles.push({
      owner: fighter,
      x: fighter.x + (fighter.facing > 0 ? fighter.w : -14),
      y: fighter.y + 38,
      vx: fighter.facing * 12,
      radius: 15,
      life: 90,
      color: data.main,
    });
  } else {
    burst(fighter.x + fighter.w / 2, fighter.y + fighter.h / 2, data.main, 22);
  }
}

function startDodge(fighter, direction) {
  if (fighter.dodgeCooldown > 0 || fighter.hitstun > 0) return;
  let dx = direction.x;
  let dy = direction.y;
  if (dx === 0 && dy === 0) dx = fighter.facing;
  const length = Math.hypot(dx, dy) || 1;
  fighter.vx = (dx / length) * 12;
  fighter.vy = (dy / length) * 11;
  if (dy === 0 && !fighter.grounded) fighter.vy = -2;
  fighter.invincible = Math.max(fighter.invincible, 12);
  fighter.dodgeTimer = 10;
  fighter.dodgeCooldown = 78;
  burst(fighter.x + fighter.w / 2, fighter.y + fighter.h / 2, characterData[fighter.type].main, 8);
}

function updatePlayer(fighter) {
  const pad = controllerInput;
  fighter.guard = (keys.has("KeyL") || Boolean(pad?.guard)) && fighter.grounded && fighter.hitstun <= 0;
  const moveLeft = keys.has("KeyA") || keys.has("ArrowLeft") || Boolean(pad?.left);
  const moveRight = keys.has("KeyD") || keys.has("ArrowRight") || Boolean(pad?.right);
  const targetSpeed = moveLeft ? -7 * fighter.speed : moveRight ? 7 * fighter.speed : 0;

  if (fighter.hitstun <= 0 && fighter.dodgeTimer <= 0 && fighter.specialMode !== "dash") {
    fighter.vx += (targetSpeed - fighter.vx) * (fighter.grounded ? 0.24 : 0.09);
    if (moveLeft) fighter.facing = -1;
    if (moveRight) fighter.facing = 1;
  }

  const keyboardJump = (keys.has("KeyW") || keys.has("ArrowUp") || keys.has("Space")) && !fighter.jumpHeld;
  if (keyboardJump || pad?.jumpPressed) jump(fighter);
  fighter.jumpHeld = keys.has("KeyW") || keys.has("ArrowUp") || keys.has("Space") || Boolean(pad?.jump);

  if ((keys.has("KeyJ") && !fighter.attackHeld) || pad?.jabPressed) startAttack(fighter, "jab");
  fighter.attackHeld = keys.has("KeyJ") || Boolean(pad?.jab);
  if ((keys.has("KeyK") && !fighter.smashHeld) || pad?.smashPressed) startAttack(fighter, "smash");
  fighter.smashHeld = keys.has("KeyK") || Boolean(pad?.smash);

  if ((keys.has("KeyE") && !fighter.specialHeld) || pad?.specialPressed) startSpecial(fighter);
  fighter.specialHeld = keys.has("KeyE") || Boolean(pad?.special);

  const dodgeKey = keys.has("ShiftLeft") || keys.has("ShiftRight");
  if ((dodgeKey && !fighter.dodgeHeld) || pad?.dodgePressed) {
    startDodge(fighter, {
      x: (moveRight ? 1 : 0) - (moveLeft ? 1 : 0),
      y: (pad?.down || keys.has("ArrowDown") ? 1 : 0) - (pad?.up || keys.has("ArrowUp") ? 1 : 0),
    });
  }
  fighter.dodgeHeld = dodgeKey;
}

function updateCPU(fighter) {
  if (fighter.hitstun > 0) {
    fighter.guard = false;
    return;
  }

  const dx = player.x - fighter.x;
  fighter.facing = dx >= 0 ? 1 : -1;
  const distance = Math.abs(dx);
  const nearLedge = fighter.x < 205 || fighter.x > 1010;
  fighter.guard = distance < 100 && player.attack > 4 && Math.random() < 0.08 && fighter.guardEnergy > 10;

  if (nearLedge && fighter.grounded) {
    fighter.vx += (fighter.x < 205 ? 3 : -3) - fighter.vx * 0.3;
  } else if (distance > 105) {
    fighter.vx += (fighter.facing * 5 * fighter.speed - fighter.vx) * 0.12;
  } else {
    fighter.vx *= 0.86;
  }

  if (fighter.grounded && (player.y < fighter.y - 70 || Math.random() < 0.006)) jump(fighter);
  if (distance < 125 && Math.random() < 0.025) startAttack(fighter, fighter.percent > 55 && Math.random() < 0.45 ? "smash" : "jab");
  if (fighter.specialCooldown <= 0 && distance < (fighter.type === "kite" ? 390 : 230) && Math.random() < 0.006) startSpecial(fighter);
  if (Math.random() < 0.0015) {
    const away = player.x < fighter.x ? 1 : -1;
    startDodge(fighter, { x: away, y: player.y < fighter.y ? 1 : 0 });
  }
}

function updateFighter(fighter, dt) {
  if (fighter.attackCooldown > 0) fighter.attackCooldown -= dt;
  if (fighter.attack > 0) fighter.attack -= dt;
  if (fighter.specialCooldown > 0) fighter.specialCooldown -= dt;
  if (fighter.specialTimer > 0) fighter.specialTimer -= dt;
  if (fighter.dodgeCooldown > 0) fighter.dodgeCooldown -= dt;
  if (fighter.dodgeTimer > 0) fighter.dodgeTimer -= dt;
  if (fighter.hazardCooldown > 0) fighter.hazardCooldown -= dt;
  if (fighter.hitstun > 0) fighter.hitstun -= dt;
  if (fighter.invincible > 0) fighter.invincible -= dt;
  if (fighter.comboTimer > 0) fighter.comboTimer -= dt;
  else fighter.combo = 0;

  if (fighter.guard && fighter.grounded) {
    fighter.guardEnergy = Math.max(0, fighter.guardEnergy - 0.46 * dt);
    if (fighter.guardEnergy === 0) {
      fighter.guard = false;
      fighter.hitstun = 48;
      fighter.guardEnergy = 24;
      addFloatingText(fighter.x + fighter.w / 2, fighter.y - 12, "GUARD BREAK", "#fef08a");
      playSfx("hit");
    }
  } else {
    fighter.guardEnergy = Math.min(100, fighter.guardEnergy + 0.3 * dt);
  }

  if (fighter.specialMode === "dash" && fighter.specialTimer > 0) {
    fighter.vx = fighter.facing * 15;
    fighter.vy = 0;
    if (Math.random() < 0.75) {
      particles.push({
        x: fighter.x + fighter.w / 2,
        y: fighter.y + fighter.h / 2,
        vx: -fighter.facing * (2 + Math.random() * 3),
        vy: (Math.random() - 0.5) * 3,
        size: 5 + Math.random() * 5,
        life: 15,
        color: characterData[fighter.type].main,
      });
    }
  } else if (fighter.specialTimer <= 0) {
    fighter.specialMode = "";
  }

  fighter.vy += 0.78 * dt;
  fighter.vy = Math.min(fighter.vy, 20);
  fighter.x += fighter.vx * dt;
  fighter.y += fighter.vy * dt;

  fighter.grounded = false;
  const body = { x: fighter.x, y: fighter.y + fighter.h - 8, w: fighter.w, h: 10 };

  const allPlatforms = [currentStage.platform, ...currentStage.ledges];
  for (const surface of allPlatforms) {
    if (
      fighter.vy >= 0 &&
      body.x + body.w > surface.x &&
      body.x < surface.x + surface.w &&
      fighter.y + fighter.h >= surface.y &&
      fighter.y + fighter.h <= surface.y + 32
    ) {
      fighter.y = surface.y - fighter.h;
      fighter.vy = 0;
      fighter.grounded = true;
      fighter.jumps = 2;
      break;
    }
  }

  fighter.x = Math.max(-70, Math.min(W + 10, fighter.x));

  if (fighter.y > H + 180 || fighter.x < -140 || fighter.x > W + 140) {
    ko(fighter);
  }
}

function hitboxFor(fighter) {
  const isSmash = fighter.attackType === "smash";
  const range = isSmash ? 112 : 82;
  return {
    x: fighter.facing > 0 ? fighter.x + fighter.w - 8 : fighter.x - range + 8,
    y: fighter.y + (isSmash ? 18 : 27),
    w: range,
    h: isSmash ? 72 : 48,
  };
}

function applyHit(attacker, victim, damage, force, lift, color) {
  if (victim.invincible > 0 || victim.hitstun > 0) return false;
  const direction = attacker
    ? Math.sign(victim.x - attacker.x) || attacker.facing
    : Math.sign(victim.x + victim.w / 2 - currentStage.hazardX) || 1;

  if (victim.guard && victim.grounded) {
    victim.guardEnergy = Math.max(0, victim.guardEnergy - damage * 2.8);
    victim.vx = direction * 2;
    victim.hitstun = 5;
    addFloatingText(victim.x + victim.w / 2, victim.y - 12, "BLOCK", "#fef08a");
    playSfx("guard");
    return true;
  }

  victim.percent += damage;
  const knockback = Math.min(20, (force + victim.percent * 0.055) / victim.weight);
  victim.vx = direction * knockback;
  victim.vy = -lift - victim.percent * 0.02;
  victim.hitstun = 15 + Math.round(victim.percent * 0.16);
  victim.jumps = 2;
  victim.guard = false;
  shake = Math.max(shake, force > 8 ? 15 : 8);
  hitStop = Math.max(hitStop, force > 8 ? 5 : 3);
  burst(victim.x + victim.w / 2, victim.y + victim.h / 2, color, force > 8 ? 20 : 12);
  addFloatingText(victim.x + victim.w / 2, victim.y - 12, `${Math.round(damage)}%`, color);
  playSfx("hit");

  if (attacker) {
    if (attacker.comboTimer <= 0) attacker.combo = 0;
    attacker.combo += 1;
    attacker.comboTimer = 150;
    if (attacker.combo > 1) addFloatingText(attacker.x + attacker.w / 2, attacker.y - 18, `${attacker.combo} HIT`, "#fef08a");
  }
  return true;
}

function resolveAttacks() {
  for (const attacker of fighters) {
    if (attacker.attack <= 0 || attacker.attackHit) continue;
    const activeFrame = attacker.attackType === "smash" ? 11 : 7;
    if (attacker.attack > activeFrame) continue;

    const opponent = attacker === player ? cpu : player;
    const hitbox = hitboxFor(attacker);
    const opponentBox = { x: opponent.x, y: opponent.y, w: opponent.w, h: opponent.h };
    if (!rectsOverlap(hitbox, opponentBox)) continue;

    const smash = attacker.attackType === "smash";
    const didHit = applyHit(attacker, opponent, smash ? 17 : 7, smash ? 9 : 5, smash ? 10 : 7, characterData[attacker.type].main);
    if (didHit) attacker.attackHit = true;
  }
}

function resolveSpecials() {
  for (const attacker of fighters) {
    const opponent = attacker === player ? cpu : player;
    if (attacker.specialMode === "dash" && attacker.specialTimer > 0 && !attacker.specialHit) {
      const body = { x: attacker.x, y: attacker.y, w: attacker.w, h: attacker.h };
      const target = { x: opponent.x, y: opponent.y, w: opponent.w, h: opponent.h };
      if (rectsOverlap(body, target) && applyHit(attacker, opponent, 11, 10, 7, characterData[attacker.type].main)) {
        attacker.specialHit = true;
      }
    } else if (attacker.specialMode === "pulse" && attacker.specialTimer > 24 && !attacker.specialHit) {
      const close = Math.abs(opponent.x - attacker.x) < 190 && Math.abs(opponent.y - attacker.y) < 150;
      if (close) applyHit(attacker, opponent, 13, 11, 12, characterData[attacker.type].main);
      attacker.specialHit = true;
    }
  }

  for (const projectile of projectiles) {
    const target = projectile.owner === player ? cpu : player;
    const closestX = Math.max(target.x, Math.min(projectile.x, target.x + target.w));
    const closestY = Math.max(target.y, Math.min(projectile.y, target.y + target.h));
    if (Math.hypot(projectile.x - closestX, projectile.y - closestY) <= projectile.radius) {
      applyHit(projectile.owner, target, 9, 7, 6, projectile.color);
      projectile.life = 0;
    }
  }
}

function updateProjectiles(dt) {
  for (const projectile of projectiles) {
    projectile.x += projectile.vx * dt;
    projectile.life -= dt;
    if (Math.random() < 0.5) {
      particles.push({
        x: projectile.x,
        y: projectile.y,
        vx: -projectile.vx * 0.12,
        vy: (Math.random() - 0.5) * 2,
        size: 3 + Math.random() * 3,
        life: 12,
        color: projectile.color,
      });
    }
  }
  projectiles = projectiles.filter((projectile) => projectile.life > 0 && projectile.x > -80 && projectile.x < W + 80);
}

function updateStageHazards() {
  const phase = matchElapsed % 14;
  const active = phase >= 12 && phase < 13.5;
  if (!active) return;

  for (const fighter of fighters) {
    const withinColumn = fighter.x + fighter.w > currentStage.hazardX && fighter.x < currentStage.hazardX + currentStage.hazardW;
    const aboveFloor = fighter.y + fighter.h > currentStage.platform.y - 190;
    if (withinColumn && aboveFloor && fighter.hazardCooldown <= 0) {
      applyHit(null, fighter, 8, 6, 8, currentStage.hazardColor);
      fighter.hazardCooldown = 50;
    }
  }
}

function ko(fighter) {
  fighter.stocks -= 1;
  burst(fighter.x, H / 2, characterData[fighter.type].main, 32);
  shake = 24;
  addFloatingText(W / 2, H / 2 - 70, "K.O!", "#fef08a");
  playSfx("ko");

  if (fighter.stocks <= 0) {
    endMatch(fighter === player ? cpu : player);
  } else {
    resetFighter(fighter, fighter === player ? 1 : -1);
  }
}

function endMatch(winner) {
  state = "result";
  document.getElementById("resultLabel").textContent = winner === player ? "VICTORY" : "MATCH COMPLETE";
  document.getElementById("resultTitle").textContent = `${characterData[winner.type].name} WINS!`;
  resultPanel.hidden = false;
}

function burst(x, y, color, count) {
  for (let i = 0; i < count; i++) {
    particles.push({
      x,
      y,
      vx: (Math.random() - 0.5) * 13,
      vy: (Math.random() - 0.5) * 13,
      size: 3 + Math.random() * 7,
      life: 30 + Math.random() * 20,
      color,
    });
  }
}

function addFloatingText(x, y, text, color) {
  floatingText.push({ x, y, text, color, life: 42 });
}

function update(dt) {
  if (state !== "playing") return;
  if (hitStop > 0) {
    hitStop = Math.max(0, hitStop - dt);
    return;
  }

  if (roundIntro > 0) {
    roundIntro = Math.max(0, roundIntro - dt);
    if (roundIntro === 0) fightCalloutTimer = 42;
  } else {
    fightCalloutTimer = Math.max(0, fightCalloutTimer - dt);
    matchTime = Math.max(0, matchTime - dt / 60);
    matchElapsed += dt / 60;
    if (matchTime <= 0) {
      endMatch(player.stocks === cpu.stocks ? (player.percent <= cpu.percent ? player : cpu) : (player.stocks > cpu.stocks ? player : cpu));
    }
  }

  if (state !== "playing") return;

  if (roundIntro <= 0) {
    updatePlayer(player);
    updateCPU(cpu);
  }
  updateFighter(player, dt);
  if (state !== "playing") return;
  updateFighter(cpu, dt);
  if (state !== "playing") return;
  updateProjectiles(dt);
  resolveAttacks();
  resolveSpecials();
  updateStageHazards();

  for (const p of particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 0.18 * dt;
    p.life -= dt;
  }
  particles = particles.filter((p) => p.life > 0);

  for (const text of floatingText) {
    text.y -= 0.7 * dt;
    text.life -= dt;
  }
  floatingText = floatingText.filter((text) => text.life > 0);

  shake *= 0.82;
}

function roundedRect(x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
}

function drawBackground() {
  const gradient = ctx.createLinearGradient(0, 0, 0, H);
  gradient.addColorStop(0, currentStage.sky[0]);
  gradient.addColorStop(0.65, currentStage.sky[1]);
  gradient.addColorStop(1, currentStage.sky[2]);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, W, H);

  ctx.save();
  ctx.globalAlpha = 0.4;
  ctx.fillStyle = "#94a3b8";
  for (let i = 0; i < 55; i++) {
    const x = (i * 193 + 37) % W;
    const y = (i * 79 + 23) % 390;
    const radius = i % 9 === 0 ? 2 : 1;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  if (selectedStageId === "orbit") {
    ctx.save();
    ctx.translate(W * 0.5, H * 0.38);
    ctx.rotate(-0.12);
    ctx.strokeStyle = "rgba(56, 189, 248, 0.12)";
    ctx.lineWidth = 28;
    ctx.beginPath();
    ctx.ellipse(0, 0, 390, 175, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 3;
    ctx.strokeStyle = "rgba(244, 114, 182, 0.12)";
    ctx.beginPath();
    ctx.ellipse(0, 0, 470, 220, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = "#242f52";
    ctx.beginPath();
    ctx.moveTo(0, 620);
    ctx.lineTo(150, 520);
    ctx.lineTo(300, 620);
    ctx.lineTo(470, 500);
    ctx.lineTo(650, 620);
    ctx.lineTo(820, 505);
    ctx.lineTo(1000, 620);
    ctx.lineTo(1120, 525);
    ctx.lineTo(1280, 620);
    ctx.closePath();
    ctx.fill();
  } else if (selectedStageId === "foundry") {
    ctx.fillStyle = "rgba(251, 146, 60, 0.12)";
    for (let i = 0; i < 10; i++) {
      ctx.fillRect(i * 145, 495 + (i % 3) * 18, 82, 124);
    }
    ctx.fillStyle = "rgba(250, 204, 21, 0.18)";
    ctx.fillRect(0, 612, W, 8);
  } else {
    ctx.fillStyle = "rgba(34, 211, 238, 0.12)";
    for (let i = 0; i < 9; i++) {
      const x = i * 155;
      const height = 80 + ((i * 37) % 115);
      ctx.fillRect(x, 620 - height, 108, height);
      ctx.fillStyle = "rgba(192, 132, 252, 0.24)";
      for (let row = 0; row < 4; row++) ctx.fillRect(x + 16 + (row % 2) * 40, 638 - height + row * 22, 8, 8);
      ctx.fillStyle = "rgba(34, 211, 238, 0.12)";
    }
    ctx.fillStyle = "rgba(34, 211, 238, 0.12)";
    ctx.fillRect(0, 620, W, 100);
  }

  ctx.fillStyle = "rgba(56, 189, 248, 0.03)";
  ctx.fillRect(0, 620, W, 100);
}

function drawPlatform(surface) {
  ctx.save();
  ctx.shadowColor = surface === currentStage.platform ? `${currentStage.accent}55` : `${currentStage.secondary}44`;
  ctx.shadowBlur = 18;
  ctx.fillStyle = "#94a3b8";
  roundedRect(surface.x, surface.y, surface.w, surface.h, 8);
  ctx.shadowBlur = 0;
  ctx.fillStyle = "#475569";
  ctx.fillRect(surface.x + 8, surface.y + surface.h - 8, surface.w - 16, 8);
  ctx.fillStyle = surface === currentStage.platform ? currentStage.accent : currentStage.secondary;
  ctx.fillRect(surface.x + 12, surface.y, 60, 3);
  ctx.restore();
}

function drawStageHazard() {
  const phase = matchElapsed % 14;
  const warning = phase >= 10 && phase < 12;
  const active = phase >= 12 && phase < 13.5;
  if (!warning && !active) return;

  const glow = active ? 0.32 + Math.sin(lastTime * 0.025) * 0.1 : 0.1 + Math.sin(lastTime * 0.012) * 0.06;
  ctx.save();
  ctx.globalAlpha = glow;
  const gradient = ctx.createLinearGradient(0, currentStage.platform.y - 190, 0, currentStage.platform.y);
  gradient.addColorStop(0, "transparent");
  gradient.addColorStop(1, currentStage.hazardColor);
  ctx.fillStyle = gradient;
  ctx.fillRect(currentStage.hazardX, currentStage.platform.y - 190, currentStage.hazardW, 190);
  ctx.globalAlpha = 1;
  ctx.strokeStyle = currentStage.hazardColor;
  ctx.lineWidth = active ? 6 : 2;
  ctx.setLineDash(active ? [] : [8, 8]);
  ctx.strokeRect(currentStage.hazardX, currentStage.platform.y - 190, currentStage.hazardW, 190);
  ctx.setLineDash([]);
  ctx.textAlign = "center";
  ctx.font = "900 12px Inter, system-ui, sans-serif";
  ctx.fillStyle = active ? "#fff" : currentStage.hazardColor;
  ctx.fillText(active ? currentStage.hazardName : "HAZARD INCOMING", currentStage.hazardX + currentStage.hazardW / 2, currentStage.platform.y - 202);
  ctx.restore();
}

function drawFighter(fighter) {
  const data = characterData[fighter.type];
  ctx.save();
  ctx.translate(fighter.x + fighter.w / 2, fighter.y + fighter.h / 2);
  ctx.scale(fighter.facing, 1);

  if (fighter.guard) {
    ctx.strokeStyle = `${data.light}bb`;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(0, 0, 53 + (fighter.guardEnergy / 100) * 18, 68 + (fighter.guardEnergy / 100) * 10, 0, -1.4, 1.4);
    ctx.stroke();
  }

  if (fighter.specialMode === "pulse" && fighter.specialTimer > 0) {
    const progress = 26 - fighter.specialTimer;
    ctx.strokeStyle = `${data.main}${Math.max(20, 120 - progress * 4).toString(16).padStart(2, "0")}`;
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(0, 0, 42 + progress * 8, 0, Math.PI * 2);
    ctx.stroke();
  }

  if (fighter.invincible > 0 && state === "playing" && fighter.invincible % 16 < 8) {
    ctx.globalAlpha = 0.55;
  }

  const main = data.main;
  const light = data.light;
  const dark = data.dark;

  ctx.translate(0, fighter.hitstun > 0 ? Math.sin(fighter.hitstun * 2) * 3 : 0);

  if (fighter.type === "kite") {
    ctx.fillStyle = dark;
    ctx.beginPath();
    ctx.moveTo(-20, -8);
    ctx.lineTo(-54, 18);
    ctx.lineTo(-28, 22);
    ctx.lineTo(-45, 37);
    ctx.lineTo(-7, 24);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(20, -8);
    ctx.lineTo(54, 18);
    ctx.lineTo(28, 22);
    ctx.lineTo(45, 37);
    ctx.lineTo(7, 24);
    ctx.closePath();
    ctx.fill();
  } else if (fighter.type === "vex") {
    ctx.fillStyle = dark;
    ctx.beginPath();
    ctx.moveTo(-18, -48);
    ctx.lineTo(-31, -66);
    ctx.lineTo(-8, -56);
    ctx.lineTo(0, -48);
    ctx.lineTo(8, -56);
    ctx.lineTo(31, -66);
    ctx.lineTo(18, -48);
    ctx.closePath();
    ctx.fill();
  }

  ctx.fillStyle = "#0f172a";
  ctx.beginPath();
  ctx.ellipse(-20, 42, 17, 8, 0.2, 0, Math.PI * 2);
  ctx.ellipse(20, 42, 17, 8, -0.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = dark;
  ctx.beginPath();
  ctx.moveTo(-28, 28);
  ctx.quadraticCurveTo(-35, 5, -23, -18);
  ctx.lineTo(23, -18);
  ctx.quadraticCurveTo(35, 5, 28, 28);
  ctx.lineTo(18, 38);
  ctx.lineTo(-18, 38);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = main;
  ctx.beginPath();
  ctx.moveTo(-20, 22);
  ctx.quadraticCurveTo(-24, -8, -15, -15);
  ctx.lineTo(15, -15);
  ctx.quadraticCurveTo(24, -8, 20, 22);
  ctx.lineTo(12, 30);
  ctx.lineTo(-12, 30);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "#0f172a";
  ctx.beginPath();
  ctx.arc(0, -30, 34, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = light;
  ctx.beginPath();
  ctx.ellipse(2, -31, 27, 29, 0.05, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#0f172a";
  ctx.beginPath();
  ctx.moveTo(-24, -46);
  ctx.quadraticCurveTo(0, -63, 24, -45);
  ctx.lineTo(18, -30);
  ctx.quadraticCurveTo(0, -38, -18, -30);
  ctx.closePath();
  ctx.fill();

  if (fighter.type === "kite") {
    ctx.fillStyle = "#f97316";
    ctx.beginPath();
    ctx.moveTo(0, -62);
    ctx.lineTo(8, -48);
    ctx.lineTo(0, -42);
    ctx.lineTo(-8, -48);
    ctx.closePath();
    ctx.fill();
  }

  ctx.fillStyle = main;
  ctx.shadowColor = main;
  ctx.shadowBlur = 10;
  ctx.beginPath();
  ctx.moveTo(4, -35);
  ctx.lineTo(24, -31);
  ctx.lineTo(24, -23);
  ctx.lineTo(4, -27);
  ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 0;

  ctx.fillStyle = main;
  ctx.beginPath();
  ctx.arc(0, 8, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = light;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 8, 12, 0, Math.PI * 2);
  ctx.stroke();

  const attackProgress = fighter.attack > 0 ? 1 : 0;
  let armAngle = attackProgress ? -0.9 : -0.18;
  if (fighter.attackType === "smash" && attackProgress) armAngle = -1.45;
  if (fighter.specialMode === "dash") armAngle = -0.42;
  if (fighter.specialMode === "bolt") armAngle = -1.2;
  ctx.save();
  ctx.translate(20, -5);
  ctx.rotate(armAngle);
  ctx.fillStyle = dark;
  ctx.fillRect(0, -7, 34, 14);
  ctx.fillStyle = light;
  ctx.beginPath();
  ctx.arc(34, 0, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.restore();
}

function drawHUD() {
  const hudFighters = [
    { fighter: player, x: 45, align: "left" },
    { fighter: cpu, x: W - 45, align: "right" },
  ];

  ctx.save();
  ctx.textAlign = "left";
  ctx.font = "900 16px Inter, system-ui, sans-serif";
  ctx.fillStyle = "rgba(15, 23, 42, 0.78)";
  roundedRect(W / 2 - 116, 28, 232, 78, 12);
  ctx.fillStyle = "#e2e8f0";
  ctx.textAlign = "center";
  ctx.font = "900 10px Inter, system-ui, sans-serif";
  ctx.fillStyle = currentStage.accent;
  ctx.fillText(currentStage.name, W / 2, 48);
  ctx.font = "900 35px Inter, system-ui, sans-serif";
  ctx.fillStyle = "#e2e8f0";
  const seconds = Math.ceil(matchTime);
  ctx.fillText(`${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`, W / 2, 88);
  ctx.restore();

  for (const { fighter, x, align } of hudFighters) {
    ctx.save();
    ctx.textAlign = align;
    const data = characterData[fighter.type];
    const color = data.main;

    ctx.fillStyle = "rgba(15, 23, 42, 0.86)";
    if (align === "left") roundedRect(x, H - 138, 250, 106, 12);
    else roundedRect(x - 250, H - 138, 250, 106, 12);

    ctx.fillStyle = color;
    ctx.font = "900 13px Inter, system-ui, sans-serif";
    ctx.fillText(data.name, align === "left" ? x + 20 : x - 20, H - 111);

    ctx.fillStyle = "#fff";
    ctx.font = "1000 48px Inter, system-ui, sans-serif";
    ctx.fillText(`${Math.floor(fighter.percent)}%`, align === "left" ? x + 22 : x - 22, H - 58);

    ctx.fillStyle = "#94a3b8";
    ctx.font = "900 12px Inter, system-ui, sans-serif";
    ctx.fillText("STOCK", align === "left" ? x + 145 : x - 150, H - 109);

    for (let i = 0; i < fighter.stocks; i++) {
      ctx.fillStyle = color;
      ctx.beginPath();
      const sx = align === "left" ? x + 145 + i * 22 : x - 180 + i * 22;
      ctx.arc(sx, H - 88, 7, 0, Math.PI * 2);
      ctx.fill();
    }

    const meterX = align === "left" ? x + 145 : x - 232;
    const meterY = H - 70;
    const meterW = 86;
    const meterFill = Math.max(0, 1 - fighter.specialCooldown / 420);
    ctx.fillStyle = "#334155";
    ctx.fillRect(meterX, meterY, meterW, 5);
    ctx.fillStyle = color;
    ctx.fillRect(meterX, meterY, meterW * meterFill, 5);
    ctx.textAlign = align === "left" ? "left" : "right";
    ctx.font = "800 8px Inter, system-ui, sans-serif";
    ctx.fillStyle = "#94a3b8";
    ctx.fillText(data.specialName, align === "left" ? meterX : meterX + meterW, H - 59);

    if (fighter.combo > 1 && fighter.comboTimer > 0) {
      ctx.textAlign = align;
      ctx.fillStyle = "#fef08a";
      ctx.font = "900 12px Inter, system-ui, sans-serif";
      ctx.fillText(`${fighter.combo} HIT COMBO`, align === "left" ? x + 20 : x - 20, H - 142);
    }
    ctx.restore();
  }
}

function draw() {
  ctx.save();
  if (shake > 0.5) ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);

  drawBackground();
  drawStageHazard();
  drawPlatform(currentStage.platform);
  currentStage.ledges.forEach(drawPlatform);

  for (const fighter of fighters) drawFighter(fighter);

  for (const projectile of projectiles) {
    ctx.save();
    ctx.shadowColor = projectile.color;
    ctx.shadowBlur = 24;
    ctx.fillStyle = projectile.color;
    ctx.beginPath();
    ctx.arc(projectile.x, projectile.y, projectile.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(projectile.x, projectile.y, projectile.radius * 0.45, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  for (const p of particles) {
    ctx.globalAlpha = Math.min(1, p.life / 20);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  ctx.textAlign = "center";
  ctx.font = "900 18px Inter, system-ui, sans-serif";
  for (const text of floatingText) {
    ctx.globalAlpha = Math.min(1, text.life / 12);
    ctx.fillStyle = text.color;
    ctx.shadowColor = "rgba(0, 0, 0, 0.7)";
    ctx.shadowBlur = 8;
    ctx.fillText(text.text, text.x, text.y);
  }
  ctx.globalAlpha = 1;
  ctx.restore();

  if (state === "playing" && roundIntro > 0) {
    const count = Math.ceil(roundIntro / 50);
    ctx.save();
    ctx.textAlign = "center";
    ctx.font = "1000 100px Inter, system-ui, sans-serif";
    ctx.fillStyle = "#fff";
    ctx.shadowColor = currentStage.accent;
    ctx.shadowBlur = 40;
    ctx.fillText(String(Math.min(3, count)), W / 2, H * 0.42);
    ctx.font = "900 14px Inter, system-ui, sans-serif";
    ctx.fillStyle = currentStage.accent;
    ctx.shadowBlur = 0;
    ctx.fillText("GET READY", W / 2, H * 0.42 + 34);
    ctx.restore();
  } else if (state === "playing" && fightCalloutTimer > 0) {
    ctx.save();
    ctx.textAlign = "center";
    ctx.font = "1000 64px Inter, system-ui, sans-serif";
    ctx.fillStyle = "#fff";
    ctx.shadowColor = currentStage.accent;
    ctx.shadowBlur = 28;
    ctx.fillText("FIGHT!", W / 2, H * 0.42);
    ctx.restore();
  }

  if (state === "playing" || state === "paused" || state === "result") drawHUD();
}

function frame(time) {
  const dt = Math.min(2, (time - lastTime) / 16.667 || 1);
  lastTime = time;
  pollController();
  update(dt);
  draw();
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
