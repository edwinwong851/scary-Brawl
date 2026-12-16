const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");
const healthValue = document.getElementById("healthValue");
const enemyValue = document.getElementById("enemyValue");
const superValue = document.getElementById("superValue");
const finalStats = document.getElementById("finalStats");
const selectScreen = document.getElementById("selectScreen");
const gameOverScreen = document.getElementById("gameOverScreen");
const startBtn = document.getElementById("startBtn");
const restartBtn = document.getElementById("restartBtn");
const moveStick = document.getElementById("moveStick");
const moveKnob = document.getElementById("moveStickKnob");
const attackStick = document.getElementById("attackStick");
const attackKnob = document.getElementById("attackStickKnob");
const superTapBtn = document.getElementById("superTapBtn");
const keys = Object.create(null);
const pointer = { x: 0, y: 0, down: false };
const moveStickState = { x: 0, y: 0, pointerId: null };
const attackStickState = { x: 0, y: 0, pointerId: null };
let gameState = "menu";
let lastTime = 0;
const mapBounds = { x: 60, y: 60, width: 1160, height: 600 };
const obstacles = [
  { x: 395, y: 150, w: 70, h: 45 }, { x: 700, y: 250, w: 40, h: 40 },
  { x: 420, y: 460, w: 120, h: 30 }, { x: 700, y: 360, w: 210, h: 40 },
  { x: 800, y: 500, w: 50, h: 30 }, { x: 560, y: 255, w: 30, h: 130 },
  { x: 570, y: 520, w: 120, h: 40 }
];
const names = ["Blaze", "Nova", "Titan", "Shadow", "Ghost", "Vortex", "Frost", "Ember", "Venom", "Raptor", "Storm", "Phantom", "Inferno", "Glitch", "Cobra", "Warden", "Skull", "Pixel", "Neon", "Comet", "Rocket", "Drift", "Boulder", "Mantis", "Onyx", "Crystal", "Echo", "Lunar", "Solar", "Cinder", "Toxic", "Jinx", "Rogue", "Scorch", "Quasar", "Meteor", "Griffin", "Spike", "Reaper", "Magma", "Fang", "Wisp", "Cipher", "Raven", "Atlas", "Karma", "Volt", "Talon", "Doom", "Apex"];
const palette = ["#f97316", "#67e8f9", "#a78bfa", "#fb7185", "#7dd3fc", "#34d399", "#c084fc", "#f87171", "#facc15", "#22d3ee", "#818cf8", "#fb923c", "#2dd4bf", "#e879f9", "#84cc16"];
const characterData = {};
names.forEach((name, i) => {
  const tier = 1 + Math.floor(i / 10);
  const coinCost = i < 3 ? 0 : (i < 10 ? 250 + i * 150 : i < 30 ? 1000 + i * 250 : 3000 + i * 400) * 3;
  const gemCost = i < 10 ? 0 : (i < 25 ? 20 + (i % 5) * 5 : 60 + (i % 8) * 15) * 2;
  characterData[name.toLowerCase().replace(/[^a-z]/g, "")] = {
    name, color: palette[i % palette.length], speed: 155 + (i * 7) % 170,
    health: 80 + (i * 11) % 100, shotDamage: 12 + (i * 3) % 24,
    superDamage: 55 + (i * 5) % 55, coinCost, gemCost, tier
  };
});
let storedSave = {};
try { storedSave = JSON.parse(localStorage.getItem("scaryBrawlSave") || "{}") || {}; } catch (error) { console.warn("Could not load save data", error); }
let coins = Number.isFinite(storedSave.coins) ? storedSave.coins : 2500;
let gems = Number.isFinite(storedSave.gems) ? storedSave.gems : 120;
const owned = new Set(Array.isArray(storedSave.owned) ? storedSave.owned : ["blaze", "nova", "titan"]);
const ownedEmotes = new Set(Array.isArray(storedSave.ownedEmotes) ? storedSave.ownedEmotes.filter(id => typeof id === "string") : ["happy", "angry", "wave", "laugh"]);
["blaze", "nova", "titan"].forEach(id => owned.add(id));
let selectedCharacter = characterData[storedSave.selectedCharacter] && owned.has(storedSave.selectedCharacter) ? storedSave.selectedCharacter : "blaze";
function save() {
  try { localStorage.setItem("scaryBrawlSave", JSON.stringify({ coins, gems, owned: [...owned], ownedEmotes: [...ownedEmotes], selectedCharacter })); } catch (error) { console.warn("Could not save game data", error); }
}
function updateWallet() {
  document.getElementById("coinValue").textContent = coins;
  document.getElementById("gemValue").textContent = gems;
  document.getElementById("shopCoins").textContent = coins;
  document.getElementById("shopGems").textContent = gems;
  save();
}
function openTreasureChest() {
  const chestStatus = document.getElementById("chestStatus");
  if (coins < 1000 || gems < 20) {
    chestStatus.textContent = "Need 1,000 coins and 20 gems to open.";
    return;
  }
  if (typeof window.getUnownedEmotes !== "function" || typeof window.refreshEmotePanel !== "function") {
    throw new Error("Emote rewards are unavailable; the chest was not opened.");
  }

  const unownedEmotes = window.getUnownedEmotes();
  coins -= 1000;
  gems -= 20;
  const coinReward = 350 + Math.floor(Math.random() * 301);
  const gemReward = 8 + Math.floor(Math.random() * 8);
  coins += coinReward;
  gems += gemReward;

  let emoteReward = "";
  if (unownedEmotes.length) {
    const emote = unownedEmotes[Math.floor(Math.random() * unownedEmotes.length)];
    ownedEmotes.add(emote.id);
    emoteReward = ` New emote: ${emote.label} ${emote.icon}.`;
    window.refreshEmotePanel();
  } else {
    const bonusGems = 5;
    gems += bonusGems;
    emoteReward = ` All emotes collected; bonus +${bonusGems} gems.`;
  }

  updateWallet();
  chestStatus.textContent = `Chest opened: +${coinReward} coins, +${gemReward} gems.${emoteReward}`;
}
document.getElementById("openChestBtn").addEventListener("click", openTreasureChest);
function buildCharacterPage(filter = "all") {
  const grid = document.getElementById("characterGrid");
  grid.replaceChildren();
  Object.entries(characterData).forEach(([id, data]) => {
    const isOwned = owned.has(id);
    if ((filter === "owned" && !isOwned) || (filter === "locked" && isOwned)) return;
    const card = document.createElement("button");
    card.type = "button";
    card.className = `character-card${selectedCharacter === id ? " selected" : ""}${isOwned ? "" : " locked"}`;
    card.dataset.character = id;
    const cost = data.gemCost ? `◆ ${data.gemCost}` : `● ${data.coinCost}`;
    card.innerHTML = `<div class="avatar" style="background:linear-gradient(135deg,${data.color},#ffffff22)"></div><h2>${data.name}</h2><p>Tier ${data.tier} · ${data.health} HP</p><span class="cost ${isOwned ? "owned" : ""}">${isOwned ? "OWNED" : cost}</span>`;
    card.addEventListener("click", () => {
      if (!owned.has(id)) {
        if (data.gemCost > 0) {
          if (gems < data.gemCost) return;
          gems -= data.gemCost;
        } else {
          if (coins < data.coinCost) return;
          coins -= data.coinCost;
        }
        owned.add(id);
        updateWallet();
        buildCharacterPage(document.querySelector(".filter.active")?.dataset.filter || "all");
      }
      selectedCharacter = id;
      save();
      document.querySelectorAll(".character-card").forEach(cardEl => cardEl.classList.toggle("selected", cardEl.dataset.character === id));
      document.getElementById("selectedInfo").innerHTML = `<strong>${data.name}</strong><span>Selected · ${data.health} HP</span>`;
    });
    grid.appendChild(card);
  });
}
document.querySelectorAll(".filter").forEach(button => button.addEventListener("click", () => {
  document.querySelectorAll(".filter").forEach(item => item.classList.remove("active"));
  button.classList.add("active");
  buildCharacterPage(button.dataset.filter);
}));
const player = { x: 180, y: 360, radius: 23, speed: 180, health: 100, maxHealth: 100, shotDelay: 0.22, attackCooldown: 0, superCooldown: 1, superDelay: 1.1, facingX: 1, facingY: 0, superCharge: 0, superDamage: 60, shotDamage: 18, color: "#f97316" };
let enemy = null;
const projectiles = [];
const particles = [];
function clamp(value, min, max) { return Math.min(max, Math.max(min, value)); }
function normalize(x, y) { const length = Math.hypot(x, y) || 1; return { x: x / length, y: y / length }; }
function rand(min, max) { return Math.random() * (max - min) + min; }
function resizeCanvas() {
  const rect = canvas.parentElement.getBoundingClientRect();
  canvas.width = Math.max(1, Math.round(rect.width));
  canvas.height = Math.max(1, Math.round(rect.height));
  player.x = clamp(player.x || 180, mapBounds.x + player.radius, mapBounds.x + mapBounds.width - player.radius);
  player.y = clamp(player.y || 360, mapBounds.y + player.radius, mapBounds.y + mapBounds.height - player.radius);
}
window.addEventListener("resize", resizeCanvas);
resizeCanvas();
function circleRect(cx, cy, radius, rect) {
  const x = clamp(cx, rect.x, rect.x + rect.w);
  const y = clamp(cy, rect.y, rect.y + rect.h);
  return (cx - x) ** 2 + (cy - y) ** 2 <= radius ** 2;
}
function wallHit(x, y, radius) {
  if (x - radius < mapBounds.x || x + radius > mapBounds.x + mapBounds.width || y - radius < mapBounds.y || y + radius > mapBounds.y + mapBounds.height) return true;
  return obstacles.some(rect => circleRect(x, y, radius, rect));
}
function isBlocked(x, y, radius) { return wallHit(x, y, radius); }
function moveEntity(entity, dx, dy, dt, speed) {
  const nextX = clamp(entity.x + dx * speed * dt, mapBounds.x + entity.radius, mapBounds.x + mapBounds.width - entity.radius);
  if (!wallHit(nextX, entity.y, entity.radius)) entity.x = nextX;
  const nextY = clamp(entity.y + dy * speed * dt, mapBounds.y + entity.radius, mapBounds.y + mapBounds.height - entity.radius);
  if (!wallHit(entity.x, nextY, entity.radius)) entity.y = nextY;
}
function particlesBurst(x, y, color, count = 10) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = rand(20, 90);
    particles.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, life: 0.8, color, size: rand(3, 8) });
  }
}
function applyCharacter() {
  const stats = characterData[selectedCharacter] || characterData.blaze;
  player.speed = stats.speed;
  player.maxHealth = stats.health;
  player.health = stats.health;
  player.shotDamage = stats.shotDamage;
  player.superDamage = stats.superDamage;
  player.color = stats.color;
}
function spawnEnemy() {
  enemy = { x: mapBounds.x + mapBounds.width - 120, y: mapBounds.y + mapBounds.height / 2, radius: 20, health: 125, maxHealth: 125, speed: 145, color: "#fb7185", damage: 15, fireCooldown: 0.5, facingX: -1, facingY: 0 };
}
function createProjectile(owner, x, y, dx, dy, speed, damage, color, radius = 7) {
  projectiles.push({ owner, x, y, vx: dx * speed, vy: dy * speed, radius, damage, color, life: 1.8 });
}
function resetGame() {
  projectiles.length = 0;
  particles.length = 0;
  player.x = mapBounds.x + 120;
  player.y = mapBounds.y + mapBounds.height / 2;
  player.health = player.maxHealth;
  player.superCharge = 0;
  player.attackCooldown = 0;
  player.superCooldown = 1;
  spawnEnemy();
  gameState = "playing";
  selectScreen.classList.add("hidden");
  selectScreen.classList.remove("visible");
  selectScreen.style.display = "none";
  gameOverScreen.classList.add("hidden");
  updateHud();
}
function updateHud() {
  healthValue.textContent = Math.max(0, Math.ceil(player.health));
  enemyValue.textContent = enemy ? Math.max(0, Math.ceil(enemy.health)) : 0;
  superValue.textContent = `${Math.min(100, Math.round(player.superCharge))}%`;
}
function useSuper() {
  if (gameState !== "playing" || player.superCooldown > 0 || player.superCharge < 100) return;
  const direction = normalize(player.facingX || 1, player.facingY || 0);
  player.superCharge = 0;
  player.superCooldown = player.superDelay;
  createProjectile("player", player.x + direction.x * 32, player.y + direction.y * 32, direction.x, direction.y, 820, player.superDamage, "#c084fc", 11);
  particlesBurst(player.x, player.y, "#c084fc", 18);
}
function updatePlayer(dt) {
  const keyboardX = (keys.ArrowRight || keys.d ? 1 : 0) - (keys.ArrowLeft || keys.a ? 1 : 0);
  const keyboardY = (keys.ArrowDown || keys.s ? 1 : 0) - (keys.ArrowUp || keys.w ? 1 : 0);
  const moveX = keyboardX + moveStickState.x;
  const moveY = keyboardY + moveStickState.y;
  if (moveX || moveY) {
    const direction = normalize(moveX, moveY);
    moveEntity(player, direction.x, direction.y, dt, player.speed);
  }
  const aimX = attackStickState.x;
  const aimY = attackStickState.y;
  if ((Math.abs(aimX) > 0.08 || Math.abs(aimY) > 0.08) && player.attackCooldown <= 0) {
    const direction = normalize(aimX, aimY);
    player.facingX = direction.x;
    player.facingY = direction.y;
    player.attackCooldown = player.shotDelay;
    createProjectile("player", player.x + direction.x * 30, player.y + direction.y * 30, direction.x, direction.y, 620, player.shotDamage, "#facc15");
  }
  if ((keys[" "] || pointer.down) && player.attackCooldown <= 0) {
    const direction = normalize(pointer.x - player.x, pointer.y - player.y);
    player.facingX = direction.x;
    player.facingY = direction.y;
    player.attackCooldown = player.shotDelay;
    createProjectile("player", player.x + direction.x * 30, player.y + direction.y * 30, direction.x, direction.y, 620, player.shotDamage, "#facc15");
  }
  player.attackCooldown = Math.max(0, player.attackCooldown - dt);
  player.superCooldown = Math.max(0, player.superCooldown - dt);
  player.superCharge = Math.min(100, player.superCharge + dt * 12);
}
function updateEnemy(dt) {
  if (!enemy) return;
  const dx = player.x - enemy.x;
  const dy = player.y - enemy.y;
  const distance = Math.hypot(dx, dy) || 1;
  const direction = { x: dx / distance, y: dy / distance };
  enemy.facingX = direction.x;
  enemy.facingY = direction.y;
  if (typeof window.updateEnemyAI === "function") window.updateEnemyAI(dt);
  else {
    if (distance > 120) moveEntity(enemy, direction.x, direction.y, dt, enemy.speed);
    enemy.fireCooldown -= dt;
    if (distance < 470 && enemy.fireCooldown <= 0) {
      enemy.fireCooldown = 1.1;
      createProjectile("enemy", enemy.x + direction.x * 30, enemy.y + direction.y * 30, direction.x, direction.y, 420, enemy.damage, "#fb7185");
    }
  }
}
function updateProjectiles(dt) {
  for (let i = projectiles.length - 1; i >= 0; i--) {
    const shot = projectiles[i];
    shot.x += shot.vx * dt;
    shot.y += shot.vy * dt;
    shot.life -= dt;
    if (wallHit(shot.x, shot.y, shot.radius)) {
      particlesBurst(shot.x, shot.y, shot.color, 8);
      projectiles.splice(i, 1);
      continue;
    }
    if (shot.owner === "player" && enemy && Math.hypot(shot.x - enemy.x, shot.y - enemy.y) <= shot.radius + enemy.radius) {
      enemy.health -= shot.damage;
      projectiles.splice(i, 1);
      particlesBurst(shot.x, shot.y, "#facc15", 10);
      if (enemy.health <= 0) endGame(true);
      continue;
    }
    if (shot.owner === "enemy" && Math.hypot(shot.x - player.x, shot.y - player.y) <= shot.radius + player.radius) {
      player.health -= shot.damage;
      projectiles.splice(i, 1);
      particlesBurst(shot.x, shot.y, "#f87171", 10);
      if (player.health <= 0) endGame(false);
      continue;
    }
    if (shot.life <= 0) projectiles.splice(i, 1);
  }
}
function endGame(won) {
  if (gameState !== "playing") return;
  gameState = "gameover";
  if (won) { coins += 150; gems += 10; updateWallet(); }
  finalStats.textContent = won ? "You won! +150 coins and +10 gems." : "Enemy wins this round.";
  gameOverScreen.classList.remove("hidden");
  gameOverScreen.classList.add("visible");
}
function update(dt) {
  if (gameState !== "playing") return;
  updatePlayer(dt);
  updateEnemy(dt);
  updateProjectiles(dt);
  for (let i = particles.length - 1; i >= 0; i--) {
    const particle = particles[i];
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    particle.life -= dt;
    if (particle.life <= 0) particles.splice(i, 1);
  }
  updateHud();
}
function drawArena() {
  const gradient = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
  gradient.addColorStop(0, "#0b1120");
  gradient.addColorStop(0.5, "#1f2937");
  gradient.addColorStop(1, "#0b1120");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = "rgba(255,255,255,0.08)";
  ctx.lineWidth = 1;
  for (let x = 0; x < canvas.width; x += 40) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, canvas.height); ctx.stroke(); }
  for (let y = 0; y < canvas.height; y += 40) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(canvas.width, y); ctx.stroke(); }
  ctx.fillStyle = "rgba(15,23,42,0.5)";
  ctx.fillRect(mapBounds.x, mapBounds.y, mapBounds.width, mapBounds.height);
  ctx.strokeStyle = "rgba(148,163,184,0.7)";
  ctx.lineWidth = 4;
  ctx.strokeRect(mapBounds.x, mapBounds.y, mapBounds.width, mapBounds.height);
  obstacles.forEach(rect => {
    ctx.fillStyle = "rgba(96,165,250,0.28)";
    ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
    ctx.strokeStyle = "rgba(103,232,249,0.75)";
    ctx.strokeRect(rect.x, rect.y, rect.w, rect.h);
  });
}
function drawFighter(entity, enemyStyle = false) {
  if (!entity) return;
  ctx.save();
  ctx.translate(entity.x, entity.y);
  ctx.rotate(Math.atan2(entity.facingY, entity.facingX));
  const radius = entity.radius;
  ctx.beginPath();
  ctx.moveTo(radius * 1.05, 0);
  ctx.lineTo(-radius * 0.78, -radius * 0.9);
  ctx.lineTo(-radius * 0.78, radius * 0.9);
  ctx.closePath();
  ctx.fillStyle = entity.color || (enemyStyle ? "#fb7185" : "#f97316");
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.9)";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = "#fff7ed";
  ctx.beginPath();
  ctx.arc(radius * 0.3, -radius * 0.2, 3, 0, Math.PI * 2);
  ctx.arc(radius * 0.3, radius * 0.2, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
function render() {
  drawArena();
  projectiles.forEach(shot => { ctx.fillStyle = shot.color; ctx.beginPath(); ctx.arc(shot.x, shot.y, shot.radius, 0, Math.PI * 2); ctx.fill(); });
  particles.forEach(particle => { ctx.globalAlpha = Math.max(0, particle.life); ctx.fillStyle = particle.color; ctx.fillRect(particle.x, particle.y, particle.size, particle.size); });
  ctx.globalAlpha = 1;
  if (enemy) {
    drawFighter(enemy, true);
    ctx.fillStyle = "rgba(255,255,255,0.3)";
    ctx.fillRect(enemy.x - 20, enemy.y - enemy.radius - 12, 40, 6);
    ctx.fillStyle = "#22c55e";
    ctx.fillRect(enemy.x - 20, enemy.y - enemy.radius - 12, 40 * Math.max(0, enemy.health / enemy.maxHealth), 6);
  }
  drawFighter(player);
  if (player.superCharge >= 100) {
    ctx.beginPath(); ctx.arc(player.x, player.y, player.radius + 6, 0, Math.PI * 2);
    ctx.strokeStyle = "#67e8f9"; ctx.lineWidth = 3; ctx.stroke();
  }
}
function loop(timestamp) {
  const dt = Math.min((timestamp - lastTime) / 1000 || 0.016, 0.033);
  lastTime = timestamp;
  update(dt);
  render();
  requestAnimationFrame(loop);
}
function setupJoystick(target, knob, state, maxDistance) {
  function updateJoystick(event) {
    const rect = target.getBoundingClientRect();
    const dx = event.clientX - (rect.left + rect.width / 2);
    const dy = event.clientY - (rect.top + rect.height / 2);
    const length = Math.hypot(dx, dy) || 1;
    const scale = Math.min(1, maxDistance / length);
    const x = dx * scale;
    const y = dy * scale;
    state.x = Math.abs(x) > 6 ? x / maxDistance : 0;
    state.y = Math.abs(y) > 6 ? y / maxDistance : 0;
    knob.style.left = `calc(50% + ${x}px)`;
    knob.style.top = `calc(50% + ${y}px)`;
  }
  target.addEventListener("pointerdown", event => {
    event.preventDefault();
    state.pointerId = event.pointerId;
    target.setPointerCapture(event.pointerId);
    updateJoystick(event);
  });
  target.addEventListener("pointermove", event => { if (event.pointerId === state.pointerId) updateJoystick(event); });
  function release(event) {
    if (event.pointerId !== state.pointerId) return;
    state.pointerId = null; state.x = 0; state.y = 0;
    knob.style.left = "50%"; knob.style.top = "50%";
  }
  target.addEventListener("pointerup", release);
  target.addEventListener("pointercancel", release);
}
document.addEventListener("keydown", event => {
  if (event.code === "Space") event.preventDefault();
  keys[event.key] = true;
  if (event.key === "Shift") useSuper();
});
document.addEventListener("keyup", event => { keys[event.key] = false; });
canvas.addEventListener("pointermove", event => {
  const rect = canvas.getBoundingClientRect();
  pointer.x = event.clientX - rect.left; pointer.y = event.clientY - rect.top;
});
canvas.addEventListener("pointerdown", event => {
  const rect = canvas.getBoundingClientRect();
  pointer.x = event.clientX - rect.left; pointer.y = event.clientY - rect.top; pointer.down = true;
});
canvas.addEventListener("pointerup", () => { pointer.down = false; });
canvas.addEventListener("pointercancel", () => { pointer.down = false; });
startBtn.addEventListener("click", () => { applyCharacter(); resetGame(); });
restartBtn.addEventListener("click", () => { applyCharacter(); resetGame(); });
superTapBtn.addEventListener("click", useSuper);
setupJoystick(moveStick, moveKnob, moveStickState, 52);
setupJoystick(attackStick, attackKnob, attackStickState, 58);
buildCharacterPage();
updateWallet();
applyCharacter();
render();
requestAnimationFrame(loop);
