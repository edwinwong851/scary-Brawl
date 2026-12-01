// Bushes hide the player from the enemy until it gets close enough to spot them.
const bushes = [
  { x: 270, y: 250, w: 125, h: 82 },
  { x: 520, y: 600, w: 135, h: 86 },
  { x: 930, y: 560, w: 140, h: 90 },
  { x: 1240, y: 250, w: 135, h: 88 },
  { x: 1480, y: 560, w: 145, h: 92 },
  { x: 1870, y: 610, w: 135, h: 86 },
  { x: 2200, y: 980, w: 145, h: 92 },
  { x: 1090, y: 1320, w: 145, h: 90 },
  { x: 560, y: 1160, w: 135, h: 86 },
  { x: 1740, y: 1320, w: 145, h: 90 }
];

function pointInsideBush(x, y) {
  return bushes.some((bush) => x >= bush.x && x <= bush.x + bush.w && y >= bush.y && y <= bush.y + bush.h);
}

function isPlayerHiddenFromEnemy() {
  if (!player || !enemy || !pointInsideBush(player.x, player.y)) return false;
  // Bushes conceal at a distance, but they do not make the player invisible up close.
  return Math.hypot(player.x - enemy.x, player.y - enemy.y) > 115;
}

function drawBushes(canopy = false) {
  for (const bush of bushes) {
    ctx.save();
    if (!canopy) {
      ctx.fillStyle = "rgba(202, 138, 4, 0.34)";
      ctx.strokeStyle = "rgba(250, 204, 21, 0.75)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(bush.x + bush.w / 2, bush.y + bush.h / 2, bush.w / 2, bush.h / 2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      // Draw leafy clusters above the characters so a hidden player is visibly tucked in.
      const clusters = 7;
      for (let i = 0; i < clusters; i++) {
        const t = i / (clusters - 1);
        const x = bush.x + 12 + t * (bush.w - 24);
        const wave = Math.sin(i * 2.1) * 7;
        const y = bush.y + bush.h * (0.32 + (i % 2) * 0.28) + wave;
        ctx.beginPath();
        ctx.fillStyle = i % 2 ? "rgba(234, 179, 8, 0.82)" : "rgba(202, 138, 4, 0.86)";
        ctx.ellipse(x, y, 22, 17, wave * 0.02, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "rgba(254, 240, 138, 0.55)";
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    }
    ctx.restore();
  }
}

// Draw bush beds with the arena, and their leafy tops over characters/projectiles.
const drawArenaWithBushes = drawArena;
drawArena = function drawArenaWithBushes() {
  drawArenaWithBushes();
  ctx.save();
  ctx.translate(-cameraX, -cameraY);
  drawBushes(false);
  ctx.restore();
};

const renderWithBushCanopies = render;
render = function renderWithBushCanopies() {
  renderWithBushCanopies();
  updateCamera();
  ctx.save();
  ctx.translate(-cameraX, -cameraY);
  drawBushes(true);
  ctx.restore();
};

// Replace the normal chase with a search when the player disappears into cover.
const pursueVisiblePlayer = window.updateEnemyAI;
let enemyBushSearch = {
  wasHidden: false,
  anchorX: null,
  anchorY: null,
  goalX: null,
  goalY: null,
  searchTimer: 0,
  lookAngle: 0,
  lookTimer: 0
};

window.updateEnemyAI = function updateEnemyAIWithBushSearch(dt) {
  if (!enemy || !player) return;

  const hidden = isPlayerHiddenFromEnemy();
  if (!hidden) {
    enemyBushSearch.wasHidden = false;
    enemyBushSearch.searchTimer = 0;
    enemyBushSearch.goalX = null;
    enemyBushSearch.goalY = null;
    pursueVisiblePlayer(dt);
    return;
  }

  if (!enemyBushSearch.wasHidden) {
    // Remember where the player vanished; do not follow their hidden movement.
    enemyBushSearch.anchorX = player.x;
    enemyBushSearch.anchorY = player.y;
    enemyBushSearch.goalX = enemyBushSearch.anchorX;
    enemyBushSearch.goalY = enemyBushSearch.anchorY;
    enemyBushSearch.searchTimer = 6.5;
    enemyBushSearch.lookTimer = 0;
    enemyBushSearch.wasHidden = true;
  }

  enemy.fireCooldown -= dt;
  enemyBushSearch.searchTimer -= dt;
  const targetX = enemyBushSearch.goalX ?? enemyBushSearch.anchorX;
  const targetY = enemyBushSearch.goalY ?? enemyBushSearch.anchorY;
  const dx = targetX - enemy.x;
  const dy = targetY - enemy.y;
  const distance = Math.hypot(dx, dy);

  if (distance > 42) {
    const direction = chooseEnemyDirection(dx / (distance || 1), dy / (distance || 1));
    moveEntity(enemy, direction.x, direction.y, dt, enemy.speed * 0.82);
    enemy.facingX = direction.x;
    enemy.facingY = direction.y;
  } else {
    enemyBushSearch.lookTimer -= dt;
    enemyBushSearch.lookAngle += dt * 2.8;
    enemy.facingX = Math.cos(enemyBushSearch.lookAngle);
    enemy.facingY = Math.sin(enemyBushSearch.lookAngle);

    if (enemyBushSearch.lookTimer <= 0) {
      // Wander around the last-seen spot, checking the surrounding area as it goes.
      const angle = Math.random() * Math.PI * 2;
      const radius = 45 + Math.random() * 105;
      enemyBushSearch.goalX = clamp(enemyBushSearch.anchorX + Math.cos(angle) * radius, mapBounds.x + enemy.radius, mapBounds.x + mapBounds.width - enemy.radius);
      enemyBushSearch.goalY = clamp(enemyBushSearch.anchorY + Math.sin(angle) * radius, mapBounds.y + enemy.radius, mapBounds.y + mapBounds.height - enemy.radius);
      enemyBushSearch.lookTimer = 1.0 + Math.random() * 0.8;
    }
  }

  // Fire toward the last place the player was seen, including into the bush.
  const aimDx = enemyBushSearch.anchorX - enemy.x;
  const aimDy = enemyBushSearch.anchorY - enemy.y;
  const aimDistance = Math.hypot(aimDx, aimDy);
  if (aimDistance < 500 && enemy.fireCooldown <= 0) {
    const aim = normalize(aimDx, aimDy);
    const muzzleX = enemy.x + aim.x * 30;
    const muzzleY = enemy.y + aim.y * 30;
    if (enemyHasClearShot(muzzleX, muzzleY, enemyBushSearch.anchorX, enemyBushSearch.anchorY)) {
      createProjectile("enemy", muzzleX, muzzleY, aim.x, aim.y, 420, enemy.damage, "#fb7185");
    }
    enemy.fireCooldown = 0.9 + Math.random() * 0.35;
  }
};

// Enemy shots pass through a bush-hidden player; all other projectile behavior stays the same.
updateProjectiles = function updateProjectilesWithBushStealth(dt) {
  for (let i = projectiles.length - 1; i >= 0; i--) {
    const shot = projectiles[i];
    shot.x += shot.vx * dt;
    shot.y += shot.vy * dt;
    shot.life -= dt;
    if (wallHit(shot.x, shot.y, shot.radius)) {
      createParticles(shot.x, shot.y, shot.color, 8);
      projectiles.splice(i, 1);
      continue;
    }

    if (shot.owner === "player") {
      if (!enemy) continue;
      const hitEnemy = Math.hypot(shot.x - enemy.x, shot.y - enemy.y) <= shot.radius + enemy.radius;
      if (hitEnemy) {
        enemy.health -= shot.damage;
        projectiles.splice(i, 1);
        createParticles(shot.x, shot.y, "#facc15", 10);
        if (enemy.health <= 0) endGame(true);
        continue;
      }
    } else if (!isPlayerHiddenFromEnemy()) {
      const hitPlayer = Math.hypot(shot.x - player.x, shot.y - player.y) <= shot.radius + player.radius;
      if (hitPlayer) {
        player.health -= shot.damage;
        projectiles.splice(i, 1);
        createParticles(shot.x, shot.y, "#f87171", 10);
        if (player.health <= 0) endGame(false);
        continue;
      }
    }

    if (shot.life <= 0) projectiles.splice(i, 1);
  }
};
