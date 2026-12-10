// Keep the arena at the game world's native size. The game loop and input
// handlers live in game.js; this file supplies a self-contained renderer so the
// map and fighters remain visible even if optional drawing helpers are missing.
mapBounds.width = 1160;
mapBounds.height = 600;

let cameraX = 0;
let cameraY = 0;

function updateCamera() {
  cameraX = 0;
  cameraY = 0;
}

function resizeArenaCanvas() {
  const rect = canvas.parentElement.getBoundingClientRect();
  const width = Math.max(1, Math.round(rect.width));
  const height = Math.max(1, Math.round(rect.height));
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  updateCamera();
}

window.addEventListener("resize", resizeArenaCanvas);
resizeArenaCanvas();

function drawArenaBackground() {
  const width = canvas.width;
  const height = canvas.height;
  const gradient = ctx.createLinearGradient(0, 0, width, height);
  gradient.addColorStop(0, "#0b1120");
  gradient.addColorStop(0.5, "#1f2937");
  gradient.addColorStop(1, "#0b1120");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = "#172337";
  ctx.fillRect(mapBounds.x, mapBounds.y, mapBounds.width, mapBounds.height);
  ctx.save();
  ctx.beginPath();
  ctx.rect(mapBounds.x, mapBounds.y, mapBounds.width, mapBounds.height);
  ctx.clip();
  ctx.strokeStyle = "rgba(255,255,255,0.07)";
  ctx.lineWidth = 1;
  for (let x = mapBounds.x; x <= mapBounds.x + mapBounds.width; x += 40) {
    ctx.beginPath();
    ctx.moveTo(x, mapBounds.y);
    ctx.lineTo(x, mapBounds.y + mapBounds.height);
    ctx.stroke();
  }
  for (let y = mapBounds.y; y <= mapBounds.y + mapBounds.height; y += 40) {
    ctx.beginPath();
    ctx.moveTo(mapBounds.x, y);
    ctx.lineTo(mapBounds.x + mapBounds.width, y);
    ctx.stroke();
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
}

function drawArenaFighter(entity, fallbackColor) {
  if (!entity || !Number.isFinite(entity.x) || !Number.isFinite(entity.y)) return;
  const radius = Number.isFinite(entity.radius) ? entity.radius : 20;
  const color = entity.color || fallbackColor;
  const directionX = Number.isFinite(entity.facingX) ? entity.facingX : 1;
  const directionY = Number.isFinite(entity.facingY) ? entity.facingY : 0;

  ctx.save();
  ctx.translate(entity.x, entity.y);
  ctx.shadowColor = color;
  ctx.shadowBlur = 18;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.lineWidth = 3;
  ctx.strokeStyle = "#f8fafc";
  ctx.stroke();
  const facingLength = Math.hypot(directionX, directionY) || 1;
  ctx.fillStyle = "#0b1120";
  ctx.beginPath();
  ctx.arc(directionX / facingLength * radius * 0.48, directionY / facingLength * radius * 0.48, Math.max(4, radius * 0.2), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  if (Number.isFinite(entity.health) && Number.isFinite(entity.maxHealth)) {
    const barWidth = radius * 2.2;
    const barY = entity.y - radius - 12;
    ctx.fillStyle = "rgba(0,0,0,0.65)";
    ctx.fillRect(entity.x - barWidth / 2, barY, barWidth, 6);
    ctx.fillStyle = entity === player ? "#4ade80" : "#fb7185";
    ctx.fillRect(entity.x - barWidth / 2, barY, barWidth * Math.max(0, entity.health / entity.maxHealth), 6);
  }
}

function render() {
  resizeArenaCanvas();
  drawArenaBackground();

  if (Array.isArray(projectiles)) {
    for (const projectile of projectiles) {
      if (!Number.isFinite(projectile.x) || !Number.isFinite(projectile.y)) continue;
      ctx.fillStyle = projectile.color || "#facc15";
      ctx.beginPath();
      ctx.arc(projectile.x, projectile.y, projectile.radius || 6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (Array.isArray(particles)) {
    for (const particle of particles) {
      if (!Number.isFinite(particle.x) || !Number.isFinite(particle.y)) continue;
      ctx.globalAlpha = Math.max(0, Math.min(1, particle.life || 0.5));
      ctx.fillStyle = particle.color || "#cbd5e1";
      ctx.beginPath();
      ctx.arc(particle.x, particle.y, particle.size || 4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  drawArenaFighter(enemy, "#fb7185");
  drawArenaFighter(player, "#f97316");
}

function updatePointerFromEvent(event) {
  const rect = canvas.getBoundingClientRect();
  pointer.x = event.clientX - rect.left;
  pointer.y = event.clientY - rect.top;
}

document.addEventListener("pointermove", updatePointerFromEvent);
document.addEventListener("pointerdown", (event) => {
  updatePointerFromEvent(event);
  if (gameState !== "playing") return;
  const dx = pointer.x - player.x;
  const dy = pointer.y - player.y;
  if (Math.hypot(dx, dy) > 0) {
    const direction = normalize(dx, dy);
    player.facingX = direction.x;
    player.facingY = direction.y;
  }
});
