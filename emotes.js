const emotes = [
  { icon: "😃", label: "Happy" },
  { icon: "😠", label: "Angry" },
  { icon: "👋", label: "Wave" },
  { icon: "😂", label: "Laugh" }
];

const playerEmote = {
  text: "",
  life: 0,
  duration: 2.8,
  cooldown: 0
};

function showPlayerEmote(index) {
  if (typeof gameState !== "undefined" && gameState !== "playing") return;
  if (playerEmote.cooldown > 0 || !emotes[index]) return;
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
  button.title = `${emote.label} (${index + 1})`;
  button.setAttribute("aria-label", emote.label);
  button.textContent = emote.icon;
  button.addEventListener("pointerdown", (event) => {
    event.preventEvent?.();
    event.stopPropagation();
    showPlayerEmote(index);
  });
  emotePanel.appendChild(button);
});

document.getElementById("gameShell").appendChild(emotePanel);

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
  ctx.roundRect(-bubbleWidth / 2, -bubbleHeight / 2, bubbleWidth, bubbleHeight, 16);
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

// Make starting/restarting independent of the earlier button listeners.
// Replacing the nodes removes stale listeners while preserving the controls.
function bindMatchButton(id, fallbackMessage) {
  const oldButton = document.getElementById(id);
  if (!oldButton) return;

  const button = oldButton.cloneNode(true);
  oldButton.replaceWith(button);
  button.addEventListener("click", () => {
    try {
      if (typeof applyCharacter === "function") applyCharacter();
      if (typeof resetGame === "function") {
        resetGame();
      } else {
        throw new Error("resetGame is unavailable");
      }
    } catch (error) {
      console.error(fallbackMessage, error);
      if (typeof spawnEnemy === "function") spawnEnemy();
      if (typeof player === "object") {
        player.health = player.maxHealth;
        player.superCharge = 0;
      }
      gameState = "playing";
    }

    const screen = id === "startBtn" ? selectScreen : gameOverScreen;
    if (screen) {
      screen.classList.add("hidden");
      screen.classList.remove("visible");
    }
  });
}

bindMatchButton("startBtn", "Unable to start match; using fallback reset");
bindMatchButton("restartBtn", "Unable to restart match; using fallback reset");
