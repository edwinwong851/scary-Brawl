const emotes = [
  { id: "happy", icon: "😃", label: "Happy" },
  { id: "angry", icon: "😠", label: "Angry" },
  { id: "wave", icon: "👋", label: "Wave" },
  { id: "laugh", icon: "😂", label: "Laugh" },
  { id: "heart", icon: "💖", label: "Heart" },
  { id: "shocked", icon: "😱", label: "Shocked" },
  { id: "thumbsup", icon: "👍", label: "Thumbs Up" },
  { id: "skull", icon: "💀", label: "Skull" },
  { id: "celebrate", icon: "🎉", label: "Celebrate" },
  { id: "fire", icon: "🔥", label: "Fire" },
  { id: "crown", icon: "👑", label: "Crown" },
  { id: "cry", icon: "😭", label: "Cry" }
];

const playerEmote = {
  text: "",
  life: 0,
  duration: 2.8,
  cooldown: 0
};

function showPlayerEmote(index) {
  if (typeof gameState !== "undefined" && gameState !== "playing") return;
  if (playerEmote.cooldown > 0 || !emotes[index] || !ownedEmotes.has(emotes[index].id)) return;
  playerEmote.text = emotes[index].icon;
  playerEmote.life = playerEmote.duration;
  playerEmote.cooldown = 0.35;
}

const emotePanel = document.createElement("div");
emotePanel.id = "emotePanel";
emotePanel.setAttribute("aria-label", "Emotes");

emotes.forEach((emote, index) => {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "emote-button";
  button.dataset.emoteId = emote.id;
  button.addEventListener("pointerdown", (event) => {
    event.preventDefault?.();
    event.stopPropagation();
    showPlayerEmote(index);
  });
  emotePanel.appendChild(button);
});

document.getElementById("gameShell").appendChild(emotePanel);

function refreshEmotePanel() {
  emotePanel.querySelectorAll(".emote-button").forEach((button, index) => {
    const emote = emotes[index];
    const unlocked = ownedEmotes.has(emote.id);
    button.disabled = !unlocked;
    button.classList.toggle("locked", !unlocked);
    button.title = unlocked ? `${emote.label} (${index + 1})` : `${emote.label} — open a chest to unlock`;
    button.setAttribute("aria-label", unlocked ? emote.label : `${emote.label}, locked`);
    button.textContent = unlocked ? emote.icon : "🔒";
  });
}
window.getUnownedEmotes = () => emotes.filter(emote => !ownedEmotes.has(emote.id));
window.refreshEmotePanel = refreshEmotePanel;
refreshEmotePanel();

function drawPlayerEmote() {
  if (playerEmote.life <= 0 || !playerEmote.text) return;

  const progress = 1 - playerEmote.life / playerEmote.duration;
  const fadeIn = Math.min(1, progress * 8);
  const fadeOut = Math.min(1, playerEmote.life * 3);
  const alpha = Math.min(fadeIn, fadeOut);
  const rise = Math.min(18, progress * 18);

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(player.x, player.y - player.radius - 44 - rise);

  ctx.font = "32px Arial, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  const textWidth = ctx.measureText(playerEmote.text).width;
  const bubbleWidth = textWidth + 26;
  const bubbleHeight = 48;

  ctx.beginPath();
  if (typeof ctx.roundRect === "function") {
    ctx.roundRect(-bubbleWidth / 2, -bubbleHeight / 2, bubbleWidth, bubbleHeight, 16);
  } else {
    ctx.rect(-bubbleWidth / 2, -bubbleHeight / 2, bubbleWidth, bubbleHeight);
  }
  ctx.fillStyle = "rgba(15, 23, 42, 0.92)";
  ctx.fill();
  ctx.strokeStyle = "rgba(255, 255, 255, 0.8)";
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(-7, bubbleHeight / 2 - 1);
  ctx.lineTo(7, bubbleHeight / 2 - 1);
  ctx.lineTo(0, bubbleHeight / 2 + 9);
  ctx.closePath();
  ctx.fill();

  ctx.fillText(playerEmote.text, 0, 1);
  ctx.restore();
}

const originalUpdate = update;
update = function (dt) {
  if (playerEmote.life > 0) playerEmote.life -= dt;
  if (playerEmote.cooldown > 0) playerEmote.cooldown -= dt;
  originalUpdate(dt);
};

const originalRender = render;
render = function () {
  originalRender();
  ctx.save();
  if (typeof cameraX === "number" && typeof cameraY === "number") {
    ctx.translate(-cameraX, -cameraY);
  }
  drawPlayerEmote();
  ctx.restore();
};

document.addEventListener("keydown", (event) => {
  const index = Number(event.key) - 1;
  if (index >= 0 && index < emotes.length) {
    event.preventDefault();
    showPlayerEmote(index);
  }
});

// Capturing document click handling ensures Start Match/Play Again work even if
// an earlier listener or a replaced button leaves stale references behind.
document.addEventListener("click", (event) => {
  const button = event.target.closest("button");
  if (!button) return;

  const isStart = button.id === "startBtn";
  const isRestart = button.id === "restartBtn";
  if (!isStart && !isRestart) return;

  event.preventDefault();
  event.stopPropagation();

  try {
    if (typeof applyCharacter === "function") applyCharacter();
    if (typeof resetGame === "function") {
      resetGame();
    } else {
      throw new Error("resetGame is unavailable");
    }
  } catch (error) {
    console.error("Fallback match reset", error);
    if (typeof spawnEnemy === "function") spawnEnemy();
    if (typeof player === "object" && player) {
      if (typeof player.maxHealth === "number") player.health = player.maxHealth;
      player.superCharge = 0;
    }
    if (typeof projectiles !== "undefined") projectiles.length = 0;
    if (typeof particles !== "undefined") particles.length = 0;
    gameState = "playing";
  }

  const screenId = isStart ? "selectScreen" : "gameOverScreen";
  const screen = document.getElementById(screenId);
  if (screen) {
    screen.classList.add("hidden");
    screen.classList.remove("visible");
  }

  // Force a redraw if the animation loop was interrupted.
  if (typeof render === "function") {
    try { render(); } catch (renderError) { console.error(renderError); }
  }
}, true);
