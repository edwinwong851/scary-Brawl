// Expand the arena beyond the viewport and keep the player in view.
// This script loads after game.js so it can reuse the existing game state and drawing helpers.
mapBounds.width = 2400;
mapBounds.height = 1600;

// Spread cover across the larger world while keeping the original starting area clear.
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
  { x: 2105, y: 430, w:129, h: 192},
);

let cameraX = 0;
let cameraY = 0;

function resizeCanvas() {
  const rect = canvas.parentElement.getBoundingClientRect();
  canvas.width = Math.max(1, Math.round(rect.width));
  canvas.height = Math.max(1, Math.round(rect.height));
  player.x = clamp(player.x || mapBounds.x + 120, mapBounds.x + player.radius, mapBounds.x + mapBounds.width - player.radius);
  player.y = clamp(player.y || mapBounds.y + mapBounds.height / 2, mapBounds.y + player.radius, mapBounds.y + mapBounds.height - player.radius);
  updateCamera();
}

function updateCamera() {
  cameraX = clamp(player.x - canvas.width / 2, mapBounds.x, mapBounds.x + mapBounds.width - canvas.width);
  cameraY = clamp(player.y - canvas.height / 2, mapBounds.y, mapBounds.y + mapBounds.height - canvas.height);
}

window.addEventListener("resize", resizeCanvas);
resizeCanvas();

function drawArena() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  const bgGradient = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
  bgGradient.addColorStop(0, "#0b1120");
  bgGradient.addColorStop(0.5, "#1f2937");
  bgGradient.addColorStop(1, "#0b1120");
  ctx.fillStyle = bgGradient;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.save();
  ctx.translate(-cameraX, -cameraY);
  ctx.fillStyle = "rgba(15, 23, 42, 0.72)";
  ctx.fillRect(mapBounds.x, mapBounds.y, mapBounds.width, mapBounds.height);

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

  ctx.strokeStyle = "rgba(148,163,184,0.65)";
  ctx.lineWidth = 4;
  ctx.strokeRect(mapBounds.x, mapBounds.y, mapBounds.width, mapBounds.height);
  for (const obstacle of obstacles) {
    ctx.fillStyle = "rgba(96,165,250,0.18)";
    ctx.fillRect(obstacle.x, obstacle.y, obstacle.w, obstacle.h);
    ctx.strokeStyle = "rgba(103,232,249,0.5)";
    ctx.strokeRect(obstacle.x, obstacle.y, obstacle.w, obstacle.h);
  }
  ctx.restore();
}

function render() {
  updateCamera();
  drawArena();
  ctx.save();
  ctx.translate(-cameraX, -cameraY);
  drawProjectiles();
  drawParticles();
  drawEnemy();
  drawPlayer();
  drawSuperBurst();
  ctx.restore();

  if (gameState === "gameover") {
    ctx.fillStyle = "rgba(0,0,0,0.4)";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
}

function updatePointerFromEvent(event) {
  const rect = canvas.getBoundingClientRect();
  pointer.x = event.clientX - rect.left + cameraX;
  pointer.y = event.clientY - rect.top + cameraY;
}

// The original input listeners run first; these convert viewport coordinates to world coordinates.
document.addEventListener("pointermove", updatePointerFromEvent);
document.addEventListener("pointerdown", (event) => {
  updatePointerFromEvent(event);
  if (gameState === "playing") {
    const dx = pointer.x - player.x;
    const dy = pointer.y - player.y;
    if (Math.hypot(dx, dy) > 0) {
      const direction = normalize(dx, dy);
      player.facingX = direction.x;
      player.facingY = direction.y;
    }
  }
});
