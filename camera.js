// The current game renderer is written for a viewport-sized arena and does not
// expose the separate drawProjectiles/drawPlayer helpers used by the old camera
// renderer. Keep the arena at its native size and let game.js own rendering.
mapBounds.width = 1160;
mapBounds.height = 600;

// Keep these globals available for emotes.js and pointer handlers. With no camera
// transform, screen coordinates and world coordinates are the same.
let cameraX = 0;
let cameraY = 0;

function updateCamera() {
  cameraX = 0;
  cameraY = 0;
}

window.addEventListener("resize", () => {
  if (typeof resizeCanvas === "function") resizeCanvas();
  updateCamera();
});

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
