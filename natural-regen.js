(() => {
  const REGEN_DELAY = 3;
  const REGEN_RATE = 0.05;

  const originalUpdatePlayer = window.updatePlayer;

  window.updatePlayer = function naturalRegenUpdate(dt) {
    if (typeof originalUpdatePlayer === "function") originalUpdatePlayer(dt);

    if (!player || gameState !== "playing") return;

    if (typeof player.__regenDelay !== "number") player.__regenDelay = 0;

    const healthBefore = player.health;
    if (typeof window.__naturalRegenHealthBefore === "number") {
      if (healthBefore < window.__naturalRegenHealthBefore) player.__regenDelay = REGEN_DELAY;
    }
    window.__naturalRegenHealthBefore = healthBefore;

    if (player.health < player.maxHealth && player.__regenDelay <= 0) {
      player.health = Math.min(player.maxHealth, player.health + player.maxHealth * REGEN_RATE * dt);
    } else {
      player.__regenDelay = Math.max(0, player.__regenDelay - dt);
    }
  };

  const originalResetGame = window.resetGame;
  window.resetGame = function resetGameWithNaturalRegen() {
    if (typeof originalResetGame === "function") originalResetGame();
    if (player) {
      player.__regenDelay = 0;
      window.__naturalRegenHealthBefore = player.health;
    }
  };
})();
