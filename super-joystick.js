// Drag the Super joystick to aim. Releasing it triggers the super.
const superJoystick = document.getElementById("superTapBtn");
const superJoystickKnob = superJoystick.querySelector(".super-joystick-knob");
const superJoystickState = { active: false, pointerId: null };

function updateSuperJoystick(event) {
  const rect = superJoystick.getBoundingClientRect();
  const centerX = rect.left + rect.width / 2;
  const centerY = rect.top + rect.height / 2;
  const dx = event.clientX - centerX;
  const dy = event.clientY - centerY;
  const maxDistance = Math.max(12, rect.width * 0.31);
  const distance = Math.hypot(dx, dy);
  const scale = distance > maxDistance ? maxDistance / distance : 1;
  const offsetX = dx * scale;
  const offsetY = dy * scale;

  superJoystickKnob.style.left = `calc(50% + ${offsetX}px)`;
  superJoystickKnob.style.top = `calc(50% + ${offsetY}px)`;

  // Keep the player's aim in the direction of the super joystick.
  if (distance > 6) {
    const length = Math.hypot(dx, dy);
    player.facingX = dx / length;
    player.facingY = dy / length;
  }
}

superJoystick.addEventListener("pointerdown", (event) => {
  event.preventDefault();
  event.stopPropagation();
  superJoystickState.active = true;
  superJoystickState.pointerId = event.pointerId;
  superJoystick.setPointerCapture(event.pointerId);
  superJoystick.classList.add("is-aiming");
  updateSuperJoystick(event);
});

superJoystick.addEventListener("pointermove", (event) => {
  if (!superJoystickState.active || event.pointerId !== superJoystickState.pointerId) return;
  event.preventDefault();
  event.stopPropagation();
  updateSuperJoystick(event);
});

function releaseSuperJoystick(event) {
  if (!superJoystickState.active || event.pointerId !== superJoystickState.pointerId) return;
  event.preventDefault();
  event.stopPropagation();
  superJoystickState.active = false;
  superJoystickState.pointerId = null;
  superJoystick.classList.remove("is-aiming");
  superJoystickKnob.style.left = "50%";
  superJoystickKnob.style.top = "50%";
}

superJoystick.addEventListener("pointerup", releaseSuperJoystick);
superJoystick.addEventListener("pointercancel", releaseSuperJoystick);

// Load the mode-specific maps and match rules after the core game state exists.
const gameModesScript = document.createElement("script");
gameModesScript.src = "game-modes.js";
gameModesScript.async = false;
document.currentScript.after(gameModesScript);
