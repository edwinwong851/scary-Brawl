// Tactical enemy behavior: maintain a useful firing distance, circle the player,
// dodge incoming shots, steer around cover, and lead shots based on player motion.
const enemyAiMemory = {
  lastPlayerX: null,
  lastPlayerY: null,
  playerVx: 0,
  playerVy: 0,
  strafeSign: 1,
  strafeTimer: 0
};

function enemyHasClearShot(fromX, fromY, toX, toY) {
  const dx = toX - fromX;
  const dy = toY - fromY;
  const distance = Math.hypot(dx, dy);
  const steps = Math.ceil(distance / 16);

  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    if (wallHit(fromX + dx * t, fromY + dy * t, 4)) return false;
  }
  return true;
}

function enemyDodgeVector() {
  let dodgeX = 0;
  let dodgeY = 0;

  for (const shot of projectiles) {
    if (shot.owner !== "player") continue;

    const speedSquared = shot.vx * shot.vx + shot.vy * shot.vy;
    if (speedSquared < 1) continue;

    const offsetX = enemy.x - shot.x;
    const offsetY = enemy.y - shot.y;
    const timeToClosest = (offsetX * shot.vx + offsetY * shot.vy) / speedSquared;
    if (timeToClosest < 0 || timeToClosest > 0.55) continue;

    const closestX = shot.x + shot.vx * timeToClosest;
    const closestY = shot.y + shot.vy * timeToClosest;
    const awayX = enemy.x - closestX;
    const awayY = enemy.y - closestY;
    const clearance = Math.hypot(awayX, awayY);
    const safeDistance = enemy.radius + shot.radius + 28;

    if (clearance >= safeDistance) continue;

    // If the shot is aimed directly at the enemy, step sideways from its path.
    let directionX = awayX;
    let directionY = awayY;
    if (clearance < 0.001) {
      directionX = -shot.vy;
      directionY = shot.vx;
    }

    const directionLength = Math.hypot(directionX, directionY) || 1;
    const urgency = (safeDistance - clearance) / safeDistance;
    dodgeX += (directionX / directionLength) * urgency * 2.4;
    dodgeY += (directionY / directionLength) * urgency * 2.4;
  }

  return { x: dodgeX, y: dodgeY };
}

function chooseEnemyDirection(desiredX, desiredY) {
  const desiredLength = Math.hypot(desiredX, desiredY) || 1;
  const baseAngle = Math.atan2(desiredY, desiredX);
  const angleOffsets = [0, 0.45, -0.45, 0.9, -0.9, 1.4, -1.4, 2.2, -2.2, Math.PI];
  let bestDirection = { x: desiredX / desiredLength, y: desiredY / desiredLength };
  let bestScore = -Infinity;

  for (const offset of angleOffsets) {
    const angle = baseAngle + offset;
    const dirX = Math.cos(angle);
    const dirY = Math.sin(angle);
    let score = dirX * (desiredX / desiredLength) + dirY * (desiredY / desiredLength);
    let blocked = false;

    // Check a few points ahead so the enemy chooses a route around walls.
    for (let step = 1; step <= 4; step++) {
      const lookAhead = step * 12;
      if (isBlocked(enemy.x + dirX * lookAhead, enemy.y + dirY * lookAhead, enemy.radius)) {
        blocked = true;
        break;
      }
    }

    if (blocked) score -= 4;
    else score += 0.35;

    if (score > bestScore) {
      bestScore = score;
      bestDirection = { x: dirX, y: dirY };
    }
  }

  return bestDirection;
}

window.updateEnemyAI = function updateEnemyAI(dt) {
  if (!enemy || !player) return;

  if (enemyAiMemory.lastPlayerX !== null && dt > 0) {
    const measuredVx = (player.x - enemyAiMemory.lastPlayerX) / dt;
    const measuredVy = (player.y - enemyAiMemory.lastPlayerY) / dt;
    // Smooth noisy joystick/mouse movement estimates and cap sudden spikes.
    const maxSpeed = Math.max(player.speed * 1.5, 300);
    const measuredSpeed = Math.hypot(measuredVx, measuredVy);
    const scale = measuredSpeed > maxSpeed ? maxSpeed / measuredSpeed : 1;
    enemyAiMemory.playerVx = enemyAiMemory.playerVx * 0.55 + measuredVx * scale * 0.45;
    enemyAiMemory.playerVy = enemyAiMemory.playerVy * 0.55 + measuredVy * scale * 0.45;
  }
  enemyAiMemory.lastPlayerX = player.x;
  enemyAiMemory.lastPlayerY = player.y;

  const dx = player.x - enemy.x;
  const dy = player.y - enemy.y;
  const distance = Math.hypot(dx, dy) || 1;
  const toPlayerX = dx / distance;
  const toPlayerY = dy / distance;
  enemy.facingX = toPlayerX;
  enemy.facingY = toPlayerY;

  enemyAiMemory.strafeTimer -= dt;
  if (enemyAiMemory.strafeTimer <= 0) {
    enemyAiMemory.strafeSign = Math.random() < 0.5 ? -1 : 1;
    enemyAiMemory.strafeTimer = 1.2 + Math.random() * 1.4;
  }

  const preferredRange = 245;
  let desiredX;
  let desiredY;

  if (distance > preferredRange + 35) {
    desiredX = toPlayerX;
    desiredY = toPlayerY;
  } else if (distance < preferredRange - 45) {
    desiredX = -toPlayerX * 1.25;
    desiredY = -toPlayerY * 1.25;
  } else {
    // Orbit rather than standing still when the enemy has a good firing angle.
    desiredX = -toPlayerY * enemyAiMemory.strafeSign + toPlayerX * 0.18;
    desiredY = toPlayerX * enemyAiMemory.strafeSign + toPlayerY * 0.18;
  }

  const dodge = enemyDodgeVector();
  desiredX += dodge.x;
  desiredY += dodge.y;

  if (Math.hypot(desiredX, desiredY) > 0.08) {
    const direction = chooseEnemyDirection(desiredX, desiredY);
    moveEntity(enemy, direction.x, direction.y, dt, enemy.speed);
  }

  enemy.fireCooldown -= dt;
  if (distance < 470 && enemy.fireCooldown <= 0) {
    const projectileSpeed = 420;
    const targetX = player.x - enemy.x;
    const targetY = player.y - enemy.y;
    const flightTime = Math.min(Math.hypot(targetX, targetY) / projectileSpeed, 0.65);
    const aimX = player.x + enemyAiMemory.playerVx * flightTime;
    const aimY = player.y + enemyAiMemory.playerVy * flightTime;
    const aim = normalize(aimX - enemy.x, aimY - enemy.y);
    const muzzleX = enemy.x + aim.x * 30;
    const muzzleY = enemy.y + aim.y * 30;

    if (enemyHasClearShot(muzzleX, muzzleY, aimX, aimY)) {
      createProjectile("enemy", muzzleX, muzzleY, aim.x, aim.y, projectileSpeed, enemy.damage, "#fb7185");
      enemy.fireCooldown = 0.95 + Math.random() * 0.35;
    } else {
      // Retry soon after moving around a blocked line of sight.
      enemy.fireCooldown = 0.2;
    }
  }
};
