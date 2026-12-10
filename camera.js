// Expand the playable world and keep the player centered in a scrolling view.
// This script loads after game.js, so it reuses its world state and entities.
mapBounds.width = 2880;
mapBounds.height = 1880;

let cameraX = 0;
let cameraY = 0;

obstacles.push(
  { x: 900, y: 170, w: 150, h: 48 },
  { x: 1120, y: 360, w: 48, h: 180 },
  { x: 1430, y: 180, w: 220, h: 44 },
  { x: 1780, y: 360, w: 70, h: 160 },
  { x: 2080, y: 210, w: 150, h: 50 },
  { x: 980, y: 760, w: 230, h: 48 },
  { x: 1320, y: 650, w: 52, h: 220 },
  { x: 1610, y: 820, w: 180, h: 50 },
  { x: 1980, y: 700, w: 54, h: 210 },
  { x: 850, y: 1260, w: 190, h: 48 },
  { x: 1170, y: 1080, w: 70, h: 180 },
  { x: 1510, y: 1280, w: 220, h: 48 },
  { x: 1830, y: 1110, w: 50, h: 190 },
  { x: 2100, y: 1350, w: 150, h: 48 },
  { x: 2450, y: 430, w: 129, h: 192 },
  { x: 2500, y: 1050, w: 180, h: 52 },
  { x: 2250, y: 1550, w: 210, h: 48 },
  { x: 600, y: 1050, w: 54, h: 200 },
  { x: 300, y: 1450, w: 180, h: 50 },
  { x: 2680, y: 850, w: 50, h: 180 }
);

function updateCamera() {
  const maxX = Math.max(mapBounds.x, mapBounds.x + mapBounds.width - canvas.width);
  const maxY = Math.max(mapBounds.y, mapBounds.y + mapBounds.height - canvas.height);
  cameraX = clamp(player.x - canvas.width / 2, mapBounds.x, maxX);
  cameraY = clamp(player.y - canvas.height / 2, mapBounds.y, maxY);
}

function drawScrollingArena() {
  const gradient = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
  gradient.addColorStop(0, "#0b1120");
  gradient.addColorStop(0.5, "#1f2937");
  gradient.addColorStop(1, "#0b1120");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.save();
  ctx.translate(-cameraX, -cameraY);
  ctx.fillStyle = "#172337";
  ctx.fillRect(mapBounds.x, mapBounds.y, mapBounds.width, mapBounds.height);

  ctx.save();
  ctx.beginPath();
  ctx.rect(mapBounds.x, mapBounds.y, mapBounds.width, mapBounds.height);
  ctx.clip();
  ctx.strokeStyle = "rgba(255,255,255,0.07)";
  ctx.lineWidth = 1;
  for (let x = mapBounds.x; x <= mapBounds.x + mapBounds.width; x += 40) {
    ctx.beginPath(); ctx.moveTo(x, mapBounds.y); ctx.lineTo(x, mapBounds.y + mapBounds.height); ctx.stroke();
  }
  for (let y = mapBounds.y; y <= mapBounds.y + mapBounds.height; y += 40) {
    ctx.beginPath(); ctx.moveTo(mapBounds.x, y); ctx.lineTo(mapBounds.x + mapBounds.width, y); ctx.stroke();
  }
  for (const obstacle of obstacles) {
    ctx.fillStyle = "#334b62";
    ctx.fillRect(obstacle.x, obstacle.y, obstacle.w, obstacle.h);
    ctx.strokeStyle = "#67e8f9";
    ctx.lineWidth = 2;
    ctx.strokeRect(obstacle.x, obstacle.y, obstacle.w, obstacle.h);
  }
  ctx.restore();

  ctx.strokeStyle = "#94a3b8";
  ctx.lineWidth = 4;
  ctx.strokeRect(mapBounds.x, mapBounds.y, mapBounds.width, mapBounds.height);

  for (const shot of projectiles) {
    ctx.fillStyle = shot.color || "#facc15";
    ctx.beginPath();
    ctx.arc(shot.x, shot.y, shot.radius || 6, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const particle of particles) {
    ctx.globalAlpha = Math.max(0, Math.min(1, particle.life));
    ctx.fillStyle = particle.color || "#cbd5e1";
    ctx.fillRect(particle.x, particle.y, particle.size || 4, particle.size || 4);
  }
  ctx.globalAlpha = 1;

  drawScrollingFighter(enemy, true);
  drawScrollingFighter(player, false);
  if (player.superCharge >= 100) {
    ctx.beginPath();
    ctx.arc(player.x, player.y, player.radius + 7, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(103,232,249,0.85)";
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  ctx.restore();
}

function drawScrollingFighter(entity, isEnemy) {
  if (!entity) return;
  const radius = entity.radius || 20;
  ctx.save();
  ctx.translate(entity.x, entity.y);
  ctx.rotate(Math.atan2(entity.facingY || 0, entity.facingX || 1));
  ctx.shadowColor = entity.color;
  ctx.shadowBlur = 18;
  ctx.beginPath();
  ctx.moveTo(radius * 1.05, 0);
  ctx.lineTo(-radius * 0.78, -radius * 0.9);
  ctx.lineTo(-radius * 0.78, radius * 0.9);
  ctx.closePath();
  ctx.fillStyle = entity.color || (isEnemy ? "#fb7185" : "#f97316");
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = "rgba(255,255,255,0.9)";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = "#fff7ed";
  ctx.beginPath();
  ctx.arc(radius * 0.28, -radius * 0.2, 3, 0, Math.PI * 2);
  ctx.arc(radius * 0.28, radius * 0.2, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  if (isEnemy && Number.isFinite(entity.health)) {
    const barWidth = radius * 2;
    ctx.fillStyle = "rgba(0,0,0,0.65)";
    ctx.fillRect(entity.x - radius, entity.y - radius - 13, barWidth, 6);
    ctx.fillStyle = "#22c55e";
    ctx.fillRect(entity.x - radius, entity.y - radius - 13, barWidth * Math.max(0, entity.health / entity.maxHealth), 6);
  }
}

// Override the viewport renderer installed by game.js with the world-camera renderer.
render = function () {
  updateCamera();
  drawScrollingArena();
  if (gameState === "gameover") {
    ctx.fillStyle = "rgba(0,0,0,0.35)";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
};

// game.js listeners write screen coordinates first. Convert the final values to
// world coordinates at the document bubble phase for mouse/touch aiming.
document.addEventListener("pointermove", (event) => {
  const rect = canvas.getBoundingClientRect();
  pointer.x = event.clientX - rect.left + cameraX;
  pointer.y = event.clientY - rect.top + cameraY;
});
document.addEventListener("pointerdown", (event) => {
  const rect = canvas.getBoundingClientRect();
  pointer.x = event.clientX - rect.left + cameraX;
  pointer.y = event.clientY - rect.top + cameraY;
  if (gameState === "playing") {
    const direction = normalize(pointer.x - player.x, pointer.y - player.y);
    player.facingX = direction.x;
    player.facingY = direction.y;
  }
});
