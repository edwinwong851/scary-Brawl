// Game modes, unique arena layouts, match rules, and lightweight bot opponents.
(() => {
  const MODES = {
    solo: { label: "Solo Showdown", description: "You vs 9 bots · last fighter standing", seconds: 150 },
    teams: { label: "3 vs 3", description: "Team up with two bots · respawn at your team's pods · friendly fire on", seconds: 120 },
    fuel: { label: "Fuel Grab", description: "Collect fuel from the center tank · friendly fire on", seconds: 90 },
    soccer: { label: "Soccer", description: "Dribble the ball into the other team's goal · friendly fire on", seconds: 120 }
  };
  const RESPAWN_DELAY = 3;
  const SPAWN_SHIELD_DURATION = 1.25;
  const layouts = {
    solo: { width: 1160, height: 600, floor: "#263b31", accent: "#86efac", obstacles: [[310,155,90,44],[480,300,42,110],[650,155,90,44],[820,300,42,110],[310,405,90,44],[650,405,90,44],[1000,155,42,80],[1000,365,42,80]] },
    teams: { width: 1160, height: 600, floor: "#28364a", accent: "#93c5fd", obstacles: [[360,145,54,110],[360,345,54,110],[520,260,120,80],[700,145,54,110],[700,345,54,110],[850,260,100,80]] },
    fuel: { width: 1160, height: 600, floor: "#3d3428", accent: "#fbbf24", obstacles: [[250,145,100,44],[250,411,100,44],[410,240,54,120],[706,240,54,120],[810,145,100,44],[810,411,100,44],[520,130,45,55],[605,415,45,55]] },
    soccer: { width: 1160, height: 600, floor: "#17633d", accent: "#bbf7d0", obstacles: [[380,150,44,90],[380,360,44,90],[736,150,44,90],[736,360,44,90]] }
  };
  let selectedMode = "solo";
  let bots = [];
  let matchTime = 0;
  let modeClock = 0;
  let fuelScore = [0, 0];
  let teamScore = [0, 0];
  let fuelDrops = [];
  let fuelSpawnClock = 0;
  let soccerBall = null;
  let soccerScore = [0, 0];
  let modeOver = false;
  let lastHudText = "";

  const modePicker = document.createElement("div");
  modePicker.className = "mode-picker";
  modePicker.setAttribute("aria-label", "Choose a game mode");
  modePicker.innerHTML = `<div class="mode-picker-title">CHOOSE A MODE</div><div class="mode-picker-buttons">${Object.entries(MODES).map(([id, mode]) => `<button type="button" class="mode-choice" data-mode="${id}" aria-pressed="${id === selectedMode}">${mode.label}</button>`).join("")}</div><div class="mode-description" aria-live="polite"></div>`;
  const filterRow = document.querySelector(".filter-row");
  if (filterRow) filterRow.after(modePicker);
  const modeStyle = document.createElement("style");
  modeStyle.textContent = `
    .mode-picker{padding:10px 14px 6px;border:1px solid rgba(103,232,249,.18);border-radius:14px;background:rgba(5,12,25,.62);margin:0 0 10px}
    .mode-picker-title{font-size:10px;font-weight:800;letter-spacing:.16em;color:#9fb3d1;margin-bottom:8px}
    .mode-picker-buttons{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:7px}
    .mode-choice{min-height:36px;border:1px solid rgba(148,163,184,.25);border-radius:9px;background:rgba(30,41,59,.82);color:#e2e8f0;font-weight:700;font-size:clamp(10px,1.4vw,13px);cursor:pointer;padding:5px}
    .mode-choice:hover,.mode-choice[aria-pressed=true]{border-color:#67e8f9;background:rgba(8,145,178,.28);color:#cffafe;box-shadow:0 0 14px rgba(34,211,238,.15)}
    .mode-description{font-size:11px;color:#a8b7cc;margin-top:7px;min-height:14px}
    @media(max-width:520px){.mode-picker{padding:8px}.mode-picker-buttons{grid-template-columns:repeat(2,minmax(0,1fr))}}
  `;
  document.head.append(modeStyle);
  const modeDescription = modePicker.querySelector(".mode-description");

  function setMode(id) {
    if (!MODES[id]) return;
    selectedMode = id;
    modePicker.querySelectorAll(".mode-choice").forEach(button => button.setAttribute("aria-pressed", String(button.dataset.mode === id)));
    modeDescription.textContent = MODES[id].description;
  }
  modePicker.addEventListener("click", event => {
    const button = event.target.closest("[data-mode]");
    if (button) setMode(button.dataset.mode);
  });
  setMode(selectedMode);

  function setLayout() {
    const layout = layouts[selectedMode];
    mapBounds.x = 60;
    mapBounds.y = 60;
    mapBounds.width = layout.width;
    mapBounds.height = layout.height;
    obstacles.splice(0, obstacles.length, ...layout.obstacles.map(([x,y,w,h]) => ({x:x+60,y:y+60,w,h})));
    player.x = mapBounds.x + 120;
    player.y = mapBounds.y + mapBounds.height / 2;
    player.spawnX = player.x;
    player.spawnY = player.y;
  }
  function makeBot(team, x, y, index) {
    const color = selectedMode === "teams" || selectedMode === "soccer" ? (team === 0 ? "#60a5fa" : "#fb7185") : ["#fb7185", "#a78bfa", "#facc15", "#2dd4bf", "#f97316"][index % 5];
    return { x, y, spawnX: x, spawnY: y, radius: 19, speed: 128 + (index % 3) * 9, health: 100, maxHealth: 100, shotDamage: 11, damage: 11, attackCooldown: .3 + Math.random(), facingX: team === 0 ? 1 : -1, facingY: 0, color, team, alive: true, index, respawnTimer: null, spawnShield: 0 };
  }
  function spawnBots() {
    const cx = mapBounds.x + mapBounds.width / 2, cy = mapBounds.y + mapBounds.height / 2;
    if (selectedMode === "solo") {
      bots = Array.from({length:9}, (_,i) => {
        const angle = (Math.PI * 2 * i / 9) - Math.PI / 2;
        return makeBot(i + 1, cx + Math.cos(angle) * 430, cy + Math.sin(angle) * 200, i);
      });
    } else if (selectedMode === "teams" || selectedMode === "soccer") {
      bots = [makeBot(0,mapBounds.x+210,cy-90,0),makeBot(0,mapBounds.x+210,cy+90,1),makeBot(1,mapBounds.x+mapBounds.width-210,cy-90,2),makeBot(1,mapBounds.x+mapBounds.width-210,cy,3),makeBot(1,mapBounds.x+mapBounds.width-210,cy+90,4)];
    } else {
      bots = Array.from({length:5}, (_,i) => makeBot(i % 2, i % 2 ? mapBounds.x+mapBounds.width-170 : mapBounds.x+170, mapBounds.y+100+i*90, i));
    }
  }
  function beginMatch() {
    setLayout();
    projectiles.length = 0;
    particles.length = 0;
    player.health = player.maxHealth;
    player.superCharge = 0;
    player.attackCooldown = 0;
    player.superCooldown = 1;
    player.respawnTimer = null;
    player.spawnShield = 0;
    player.facingX = 1; player.facingY = 0;
    spawnBots();
    modeTime = MODES[selectedMode].seconds;
    matchTime = 0;
    modeClock = 0;
    fuelScore = [0,0]; teamScore = [0,0]; soccerScore = [0,0];
    fuelDrops = []; fuelSpawnClock = 1.5;
    soccerBall = {x:mapBounds.x+mapBounds.width/2,y:mapBounds.y+mapBounds.height/2,vx:0,vy:0,radius:14};
    modeOver = false;
    gameState = "playing";
    selectScreen.classList.add("hidden"); selectScreen.classList.remove("visible"); selectScreen.style.display = "none";
    gameOverScreen.classList.add("hidden"); gameOverScreen.classList.remove("visible");
    updateHud(); render();
  }
  // The start/restart buttons call this shared function; mode setup runs here.
  resetGame = beginMatch;

  function teamOf(entity) { return entity === player ? 0 : entity.team; }
  function living(entity) { return entity === player ? player.health > 0 : entity.alive && entity.health > 0; }
  function getTargets(entity) { return [player, ...bots].filter(other => other !== entity && living(other) && (selectedMode === "solo" || selectedMode === "fuel" || teamOf(other) !== teamOf(entity))); }
  function hasClearShot(fromX, fromY, toX, toY) {
    const dx = toX - fromX, dy = toY - fromY;
    const distance = Math.hypot(dx, dy);
    const steps = Math.ceil(distance / 16);
    for (let step = 1; step < steps; step++) {
      const progress = step / steps;
      if (wallHit(fromX + dx * progress, fromY + dy * progress, 4)) return false;
    }
    return true;
  }
  function botDirection(bot, desiredX, desiredY) {
    const desiredLength = Math.hypot(desiredX, desiredY) || 1;
    const baseAngle = Math.atan2(desiredY, desiredX);
    const offsets = [0, .45, -.45, .9, -.9, 1.4, -1.4, 2.2, -2.2, Math.PI];
    let best = { x: desiredX / desiredLength, y: desiredY / desiredLength };
    let bestScore = -Infinity;

    for (const offset of offsets) {
      const angle = baseAngle + offset;
      const directionX = Math.cos(angle), directionY = Math.sin(angle);
      let score = (directionX * desiredX + directionY * desiredY) / desiredLength;
      let clearDistance = 60;
      for (let step = 1; step <= 6; step++) {
        const distance = step * 10;
        if (wallHit(bot.x + directionX * distance, bot.y + directionY * distance, bot.radius)) {
          clearDistance = distance - 10;
          break;
        }
      }
      score += clearDistance / 60;
      if (clearDistance < 20) score -= 2;
      for (const other of bots) {
        if (other === bot || !living(other)) continue;
        const separation = Math.hypot(bot.x + directionX * 30 - other.x, bot.y + directionY * 30 - other.y);
        const minimumSeparation = bot.radius + other.radius + 12;
        if (separation < minimumSeparation) score -= (minimumSeparation - separation) / 20;
      }
      if (score > bestScore) {
        bestScore = score;
        best = { x: directionX, y: directionY };
      }
    }
    return best;
  }
  function botDodgeVector(bot) {
    let dodgeX = 0, dodgeY = 0;
    for (const shot of projectiles) {
      if (shot.shooter === bot) continue;
      const speedSquared = shot.vx * shot.vx + shot.vy * shot.vy;
      if (speedSquared < 1) continue;
      const offsetX = bot.x - shot.x, offsetY = bot.y - shot.y;
      const time = (offsetX * shot.vx + offsetY * shot.vy) / speedSquared;
      if (time < 0 || time > .55) continue;
      const awayX = bot.x - (shot.x + shot.vx * time);
      const awayY = bot.y - (shot.y + shot.vy * time);
      const clearance = Math.hypot(awayX, awayY);
      const safeDistance = bot.radius + shot.radius + 24;
      if (clearance >= safeDistance) continue;
      const urgency = (safeDistance - clearance) / safeDistance;
      if (clearance > .001) {
        dodgeX += awayX / clearance * urgency * 2;
        dodgeY += awayY / clearance * urgency * 2;
      } else {
        const speed = Math.sqrt(speedSquared);
        dodgeX += -shot.vy / speed * urgency * 2;
        dodgeY += shot.vx / speed * urgency * 2;
      }
    }
    return { x: dodgeX, y: dodgeY };
  }
  function moveBot(bot, targetX, targetY, dt, speed = bot.speed) {
    const desiredX = targetX - bot.x, desiredY = targetY - bot.y;
    if (Math.hypot(desiredX, desiredY) < 3) return;
    const dodge = botDodgeVector(bot);
    const direction = botDirection(bot, desiredX + dodge.x * 80, desiredY + dodge.y * 80);
    moveEntity(bot, direction.x, direction.y, dt, speed);
  }
  function updateTrackedVelocity(entity, dt) {
    if (dt > 0 && Number.isFinite(entity._aiLastX)) {
      const vx = (entity.x - entity._aiLastX) / dt;
      const vy = (entity.y - entity._aiLastY) / dt;
      const speed = Math.hypot(vx, vy);
      const scale = speed > 320 ? 320 / speed : 1;
      entity._aiVx = vx * scale;
      entity._aiVy = vy * scale;
    } else {
      entity._aiVx = 0;
      entity._aiVy = 0;
    }
    entity._aiLastX = entity.x;
    entity._aiLastY = entity.y;
  }
  function fireAt(shooter, target) {
    const speed = shooter === player ? 620 : 430;
    const flightTime = Math.min(Math.hypot(target.x - shooter.x, target.y - shooter.y) / speed, .55);
    const aimX = target.x + (target._aiVx || 0) * flightTime;
    const aimY = target.y + (target._aiVy || 0) * flightTime;
    const direction = normalize(aimX - shooter.x, aimY - shooter.y);
    const muzzleX = shooter.x + direction.x * 28;
    const muzzleY = shooter.y + direction.y * 28;
    if (!hasClearShot(muzzleX, muzzleY, aimX, aimY)) return false;
    shooter.facingX = direction.x; shooter.facingY = direction.y;
    createProjectile(shooter === player ? "player" : "bot", muzzleX, muzzleY, direction.x,direction.y, speed, shooter.shotDamage || player.shotDamage || 16, shooter === player ? "#facc15" : shooter.color, 7);
    const shot = projectiles[projectiles.length-1];
    shot.shooter = shooter;
    shot.team = teamOf(shooter);
    return true;
  }
  function attackNearbyOpponent(bot) {
    const target = getTargets(bot).sort((a, b) => {
      const aDistance = Math.hypot(a.x - bot.x, a.y - bot.y);
      const bDistance = Math.hypot(b.x - bot.x, b.y - bot.y);
      const aBlocked = hasClearShot(bot.x, bot.y, a.x, a.y) ? 0 : 1;
      const bBlocked = hasClearShot(bot.x, bot.y, b.x, b.y) ? 0 : 1;
      return aBlocked - bBlocked || aDistance - bDistance;
    })[0];
    if (!target || bot.attackCooldown > 0 || Math.hypot(target.x - bot.x, target.y - bot.y) >= 440) return;
    if (fireAt(bot, target)) bot.attackCooldown = 1.05 + Math.random() * .6;
    else bot.attackCooldown = .18;
  }
  function updateBots(dt) {
    updateTrackedVelocity(player, dt);
    for (const bot of bots) updateTrackedVelocity(bot, dt);
    for (const bot of bots) {
      if (!bot.alive) continue;
      bot.attackCooldown -= dt;
      if (selectedMode === "soccer") {
        const teammates = bots.filter(other => other.alive && other.team === bot.team);
        const chaser = teammates.reduce((closest, other) =>
          Math.hypot(other.x - soccerBall.x, other.y - soccerBall.y) <
          Math.hypot(closest.x - soccerBall.x, closest.y - soccerBall.y) ? other : closest, teammates[0]);
        const attackDirection = bot.team === 0 ? 1 : -1;
        if (bot === chaser) {
          const toBall = Math.hypot(soccerBall.x-bot.x,soccerBall.y-bot.y);
          if (toBall > 30) moveBot(bot, soccerBall.x, soccerBall.y, dt, bot.speed * 1.12);
          else {
            soccerBall.vx += attackDirection * 125 * dt;
            soccerBall.vy += (mapBounds.y + mapBounds.height / 2 - soccerBall.y) * .12 * dt;
          }
        } else {
          const lane = teammates.indexOf(bot) === 0 ? -1 : 1;
          const defending = (soccerBall.x - (mapBounds.x + mapBounds.width / 2)) * attackDirection < -80;
          const goalX = bot.team === 0 ? mapBounds.x + 115 : mapBounds.x + mapBounds.width - 115;
          const supportX = soccerBall.x - attackDirection * (defending ? 165 : 105);
          const targetX = clamp(defending ? goalX : supportX, mapBounds.x + 60, mapBounds.x + mapBounds.width - 60);
          const targetY = clamp(soccerBall.y + lane * 95, mapBounds.y + 55, mapBounds.y + mapBounds.height - 55);
          moveBot(bot, targetX, targetY, dt);
        }
        attackNearbyOpponent(bot);
        continue;
      }
      let target = null;
      if (selectedMode === "fuel") {
        const drop = fuelDrops.reduce((closest, candidate) =>
          !closest || Math.hypot(candidate.x - bot.x, candidate.y - bot.y) <
          Math.hypot(closest.x - bot.x, closest.y - bot.y) ? candidate : closest, null);
        target = drop || {x:mapBounds.x+mapBounds.width/2,y:mapBounds.y+mapBounds.height/2};
      } else {
        const targets = getTargets(bot).sort((a,b) => {
          const aDistance = Math.hypot(a.x-bot.x,a.y-bot.y);
          const bDistance = Math.hypot(b.x-bot.x,b.y-bot.y);
          const aBlocked = hasClearShot(bot.x,bot.y,a.x,a.y) ? 0 : 1;
          const bBlocked = hasClearShot(bot.x,bot.y,b.x,b.y) ? 0 : 1;
          return aBlocked - bBlocked || aDistance - bDistance;
        });
        target = targets[0];
      }
      if (!target) continue;
      const dx=target.x-bot.x,dy=target.y-bot.y,distance=Math.hypot(dx,dy)||1;
      if (selectedMode === "fuel") {
        if (distance > bot.radius + 12) moveBot(bot, target.x, target.y, dt);
        attackNearbyOpponent(bot);
        continue;
      }
      const clearShot = hasClearShot(bot.x, bot.y, target.x, target.y);
      if (!clearShot || distance > 300) {
        moveBot(bot, target.x, target.y, dt);
      } else if (distance < 205) {
        moveBot(bot, bot.x - dx / distance * 100, bot.y - dy / distance * 100, dt);
      } else {
        bot.strafeTimer = (bot.strafeTimer || 0) - dt;
        if (bot.strafeTimer <= 0) {
          bot.strafeSign = Math.random() < .5 ? -1 : 1;
          bot.strafeTimer = 1 + Math.random() * 1.3;
        }
        moveBot(bot, bot.x - dy / distance * bot.strafeSign * 90, bot.y + dx / distance * bot.strafeSign * 90, dt, bot.speed * .72);
      }
      if (distance < 440 && bot.attackCooldown <= 0) {
        if (fireAt(bot, target)) bot.attackCooldown = 1.05 + Math.random() * .6;
        else bot.attackCooldown = .18;
      }
    }
  }
  function nearestLivingTarget(shooter) {
    return getTargets(shooter).sort((a,b)=>Math.hypot(a.x-shooter.x,a.y-shooter.y)-Math.hypot(b.x-shooter.x,b.y-shooter.y))[0];
  }
  function updateModeProjectiles(dt) {
    for(let i=projectiles.length-1;i>=0;i--){
      const shot=projectiles[i]; shot.x+=shot.vx*dt; shot.y+=shot.vy*dt; shot.life-=dt;
      if(wallHit(shot.x,shot.y,shot.radius)){ projectiles.splice(i,1); continue; }
      if (!shot.shooter && shot.owner === "player") {
        shot.shooter = player;
        shot.team = teamOf(player);
      }
      const targets=[player,...bots].filter(target=>target!==shot.shooter&&living(target));
      const hit=targets.find(target=>Math.hypot(shot.x-target.x,shot.y-target.y)<shot.radius+target.radius);
      if(hit){if(hit.spawnShield<=0){hit.health-=shot.damage;if(hit!==player&&hit.health<=0)hit.alive=false;}particlesBurst(shot.x,shot.y,hit.spawnShield>0?"#67e8f9":shot.color,7);projectiles.splice(i,1);continue;}
      if(shot.life<=0)projectiles.splice(i,1);
    }
  }
  function updateRespawns(dt) {
    for (const entity of [player, ...bots]) {
      entity.spawnShield = Math.max(0, (entity.spawnShield || 0) - dt);
      const knockedOut = entity === player ? entity.health <= 0 : !entity.alive || entity.health <= 0;
      if (!knockedOut) continue;

      if (entity.respawnTimer === null || entity.respawnTimer === undefined) {
        entity.respawnTimer = RESPAWN_DELAY;
        if (entity !== player) entity.alive = false;
        particlesBurst(entity.x, entity.y, entity.color || "#60a5fa", 12);
      }

      entity.respawnTimer -= dt;
      if (entity.respawnTimer > 0) continue;

      entity.x = entity.spawnX;
      entity.y = entity.spawnY;
      entity.health = entity.maxHealth;
      entity.attackCooldown = .45;
      entity.facingX = entity.team === 1 ? -1 : 1;
      entity.facingY = 0;
      entity.alive = true;
      entity.respawnTimer = null;
      entity.spawnShield = SPAWN_SHIELD_DURATION;
      entity._aiLastX = entity.x;
      entity._aiLastY = entity.y;
      particlesBurst(entity.x, entity.y, entity.color || "#60a5fa", 18);
    }
  }
  function dropFuel() {
    fuelDrops.push({x:mapBounds.x+mapBounds.width/2+(Math.random()-.5)*100,y:mapBounds.y+mapBounds.height/2+(Math.random()-.5)*80,life:15});
  }
  function updateFuel(dt) {
    fuelSpawnClock-=dt;
    if(fuelSpawnClock<=0){dropFuel();fuelSpawnClock=3.2;}
    for(let i=fuelDrops.length-1;i>=0;i--){
      const drop=fuelDrops[i];drop.life-=dt;
      if(drop.life<=0){fuelDrops.splice(i,1);continue;}
      const collector=[player,...bots].filter(living).find(entity=>Math.hypot(entity.x-drop.x,entity.y-drop.y)<entity.radius+18);
      if(collector){fuelScore[teamOf(collector)===0?0:1]++;particlesBurst(drop.x,drop.y,"#fbbf24",12);fuelDrops.splice(i,1);}
    }
  }
  function updateSoccer(dt) {
    const ball=soccerBall;
    const moveX=(keys.ArrowRight||keys.d?1:0)-(keys.ArrowLeft||keys.a?1:0)+moveStickState.x;
    const moveY=(keys.ArrowDown||keys.s?1:0)-(keys.ArrowUp||keys.w?1:0)+moveStickState.y;
    if(living(player)&&Math.hypot(player.x-ball.x,player.y-ball.y)<player.radius+ball.radius+14 && (moveX||moveY)){
      const direction=normalize(moveX,moveY);ball.vx+=direction.x*430*dt;ball.vy+=direction.y*430*dt;
    }
    ball.x+=ball.vx*dt;ball.y+=ball.vy*dt;
    ball.vx*=Math.pow(.985,dt*60);ball.vy*=Math.pow(.985,dt*60);
    const goalTop=mapBounds.y+mapBounds.height*.36,goalBottom=mapBounds.y+mapBounds.height*.64;
    if(ball.y<mapBounds.y+ball.radius||ball.y>mapBounds.y+mapBounds.height-ball.radius)ball.vy*=-.75;
    if(ball.x<mapBounds.x+ball.radius||ball.x>mapBounds.x+mapBounds.width-ball.radius){
      if(ball.y>goalTop&&ball.y<goalBottom){soccerScore[ball.x<mapBounds.x+ball.radius?1:0]++;particlesBurst(ball.x,ball.y,"#fff",25);ball.x=mapBounds.x+mapBounds.width/2;ball.y=mapBounds.y+mapBounds.height/2;ball.vx=0;ball.vy=0;}
      else {ball.vx*=-.75;ball.x=clamp(ball.x,mapBounds.x+ball.radius,mapBounds.x+mapBounds.width-ball.radius);}
    }
  }
  function modeUpdate(dt) {
    if(gameState!=="playing"||modeOver)return;
    if (living(player)) updatePlayer(dt);
    updateBots(dt);
    if(selectedMode==="fuel")updateFuel(dt);
    if(selectedMode==="soccer")updateSoccer(dt);
    updateModeProjectiles(dt);
    if (selectedMode !== "solo") updateRespawns(dt);
    for(let i=particles.length-1;i>=0;i--){const p=particles[i];p.x+=p.vx*dt;p.y+=p.vy*dt;p.life-=dt;if(p.life<=0)particles.splice(i,1);}
    modeClock+=dt; modeTime=Math.max(0,MODES[selectedMode].seconds-modeClock);
    if(selectedMode==="solo"&&bots.filter(bot=>bot.alive).length===0)finishMode(true,"Showdown champion!");
    if(selectedMode==="teams"&&(teamScore[0]>=5||teamScore[1]>=5))finishMode(teamScore[0]>teamScore[1],"3 vs 3 match finished.");
    if(selectedMode==="soccer"&&(soccerScore[0]>=3||soccerScore[1]>=3))finishMode(soccerScore[0]>soccerScore[1],"Soccer match finished.");
    if(modeTime<=0){
      if(selectedMode==="solo")finishMode(bots.filter(bot=>bot.alive).length===0,"Time is up.");
      else if(selectedMode==="teams")finishMode(teamScore[0]>=teamScore[1],"3 vs 3 match finished.");
      else if(selectedMode==="fuel")finishMode(fuelScore[0]>=fuelScore[1],"Fuel Grab finished.");
      else finishMode(soccerScore[0]>=soccerScore[1],"Soccer match finished.");
    }
    if(selectedMode==="solo"&&player.health<=0)finishMode(false,"You were knocked out.");
    updateHud();
  }
  let modeTime = 0;
  function finishMode(won,reason){
    if(modeOver)return;modeOver=true;gameState="gameover";
    if(won){coins+=150;gems+=10;updateWallet();}
    const score=selectedMode==="fuel"?`Fuel ${fuelScore[0]}–${fuelScore[1]}`:selectedMode==="soccer"?`Goals ${soccerScore[0]}–${soccerScore[1]}`:selectedMode==="teams"?`Score ${teamScore[0]}–${teamScore[1]}`:"";
    finalStats.textContent=`${won?"You win!":"Match over."} ${score} ${reason} ${won?"+150 coins and +10 gems.":""}`;
    gameOverScreen.classList.remove("hidden");gameOverScreen.classList.add("visible");
  }
  update = modeUpdate;

  function drawField(){
    const layout=layouts[selectedMode];
    ctx.fillStyle=layout.floor;ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.save();ctx.beginPath();ctx.rect(mapBounds.x,mapBounds.y,mapBounds.width,mapBounds.height);ctx.clip();
    if(selectedMode==="soccer"){
      for(let x=mapBounds.x;x<mapBounds.x+mapBounds.width;x+=120){ctx.fillStyle=((x-mapBounds.x)/120)%2?"rgba(255,255,255,.025)":"rgba(0,0,0,.035)";ctx.fillRect(x,mapBounds.y,120,mapBounds.height);}
      ctx.strokeStyle="rgba(255,255,255,.65)";ctx.lineWidth=3;ctx.strokeRect(mapBounds.x,mapBounds.y,mapBounds.width,mapBounds.height);
      ctx.beginPath();ctx.moveTo(mapBounds.x+mapBounds.width/2,mapBounds.y);ctx.lineTo(mapBounds.x+mapBounds.width/2,mapBounds.y+mapBounds.height);ctx.stroke();
      ctx.beginPath();ctx.arc(mapBounds.x+mapBounds.width/2,mapBounds.y+mapBounds.height/2,75,0,Math.PI*2);ctx.stroke();
      const goalTop=mapBounds.y+mapBounds.height*.36,goalHeight=mapBounds.height*.28;
      ctx.fillStyle="rgba(96,165,250,.28)";ctx.fillRect(mapBounds.x-12,goalTop,28,goalHeight);ctx.fillStyle="rgba(251,113,133,.28)";ctx.fillRect(mapBounds.x+mapBounds.width-16,goalTop,28,goalHeight);
    } else if(selectedMode==="fuel"){
      ctx.strokeStyle="rgba(251,191,36,.25)";ctx.lineWidth=3;ctx.beginPath();ctx.arc(mapBounds.x+mapBounds.width/2,mapBounds.y+mapBounds.height/2,105,0,Math.PI*2);ctx.stroke();
      ctx.fillStyle="#64748b";ctx.fillRect(mapBounds.x+mapBounds.width/2-24,mapBounds.y+mapBounds.height/2-33,48,66);ctx.fillStyle="#fbbf24";ctx.fillRect(mapBounds.x+mapBounds.width/2-17,mapBounds.y+mapBounds.height/2-26,34,52);ctx.fillStyle="#422006";ctx.font="bold 10px Arial";ctx.textAlign="center";ctx.fillText("FUEL",mapBounds.x+mapBounds.width/2,mapBounds.y+mapBounds.height/2+4);
    } else if(selectedMode==="solo"){
      ctx.strokeStyle="rgba(134,239,172,.15)";ctx.lineWidth=4;ctx.beginPath();ctx.arc(mapBounds.x+mapBounds.width/2,mapBounds.y+mapBounds.height/2,105,0,Math.PI*2);ctx.stroke();
    } else {
      ctx.strokeStyle="rgba(147,197,253,.28)";ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(mapBounds.x+mapBounds.width/2,mapBounds.y);ctx.lineTo(mapBounds.x+mapBounds.width/2,mapBounds.y+mapBounds.height);ctx.stroke();
    }
    for(const obstacle of obstacles){ctx.fillStyle=selectedMode==="soccer"?"#365f43":"#334b62";ctx.fillRect(obstacle.x,obstacle.y,obstacle.w,obstacle.h);ctx.strokeStyle=layout.accent;ctx.lineWidth=2;ctx.strokeRect(obstacle.x,obstacle.y,obstacle.w,obstacle.h);}
    ctx.restore();ctx.strokeStyle=layout.accent;ctx.lineWidth=4;ctx.strokeRect(mapBounds.x,mapBounds.y,mapBounds.width,mapBounds.height);
  }
  function drawRespawnPods() {
    if (selectedMode === "solo") return;
    for (const entity of [player, ...bots]) {
      const active = entity.respawnTimer !== null && entity.respawnTimer !== undefined;
      const color = entity.team === 1 ? "#fb7185" : "#60a5fa";
      const x = entity.spawnX, y = entity.spawnY;
      ctx.save();
      ctx.globalAlpha = active ? .95 : .35;
      ctx.fillStyle = "#0f172a";
      ctx.strokeStyle = color;
      ctx.lineWidth = active ? 3 : 2;
      ctx.beginPath();
      ctx.arc(x, y, 27, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x, y, 20, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (active ? 1 - entity.respawnTimer / RESPAWN_DELAY : 1));
      ctx.strokeStyle = active ? "#facc15" : color;
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fillStyle = "#f8fafc";
      ctx.font = "bold 9px Arial";
      ctx.textAlign = "center";
      ctx.fillText(active ? `${Math.ceil(entity.respawnTimer)}s` : "POD", x, y + 3);
      ctx.restore();
    }
  }
  function drawEntity(entity,isPlayer=false){if(!living(entity))return;ctx.save();ctx.translate(entity.x,entity.y);ctx.rotate(Math.atan2(entity.facingY||0,entity.facingX||1));ctx.fillStyle=entity.color||"#f97316";ctx.beginPath();ctx.moveTo(entity.radius*1.05,0);ctx.lineTo(-entity.radius*.78,-entity.radius*.9);ctx.lineTo(-entity.radius*.78,entity.radius*.9);ctx.closePath();ctx.fill();ctx.strokeStyle=isPlayer?"#fff":"rgba(255,255,255,.7)";ctx.lineWidth=isPlayer?3:2;ctx.stroke();ctx.restore();
    if(entity.spawnShield>0){ctx.beginPath();ctx.arc(entity.x,entity.y,entity.radius+6,0,Math.PI*2);ctx.strokeStyle="#67e8f9";ctx.lineWidth=3;ctx.stroke();}
    if(!isPlayer){ctx.fillStyle="rgba(0,0,0,.65)";ctx.fillRect(entity.x-18,entity.y-entity.radius-10,36,4);ctx.fillStyle=entity.team===0?"#60a5fa":"#22c55e";ctx.fillRect(entity.x-18,entity.y-entity.radius-10,36*Math.max(0,entity.health/entity.maxHealth),4);}}
  function modeRender(){drawField();for(const shot of projectiles){ctx.fillStyle=shot.color;ctx.beginPath();ctx.arc(shot.x,shot.y,shot.radius,0,Math.PI*2);ctx.fill();}
    drawRespawnPods();
    for(const p of particles){ctx.globalAlpha=Math.max(0,Math.min(1,p.life));ctx.fillStyle=p.color;ctx.fillRect(p.x,p.y,p.size,p.size);}ctx.globalAlpha=1;
    if(selectedMode==="fuel"){for(const drop of fuelDrops){ctx.fillStyle="#fbbf24";ctx.shadowColor="#fbbf24";ctx.shadowBlur=14;ctx.beginPath();ctx.arc(drop.x,drop.y,10,0,Math.PI*2);ctx.fill();ctx.shadowBlur=0;ctx.fillStyle="#422006";ctx.font="bold 12px Arial";ctx.textAlign="center";ctx.fillText("F",drop.x,drop.y+4);}}
    if(selectedMode==="soccer"&&soccerBall){ctx.fillStyle="#fff";ctx.strokeStyle="#111827";ctx.lineWidth=2;ctx.beginPath();ctx.arc(soccerBall.x,soccerBall.y,soccerBall.radius,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.fillStyle="#111827";ctx.beginPath();ctx.arc(soccerBall.x,soccerBall.y,5,0,Math.PI*2);ctx.fill();}
    for(const bot of bots)drawEntity(bot);drawEntity(player,true);
    ctx.fillStyle="rgba(3,8,18,.76)";ctx.fillRect(mapBounds.x+12,mapBounds.y+12,canvas.width-2*mapBounds.x-24,34);ctx.fillStyle="#f8fafc";ctx.font="bold 14px Arial";ctx.textAlign="center";
    const left=selectedMode==="fuel"?`YOUR FUEL ${fuelScore[0]}`:selectedMode==="soccer"?`BLUE ${soccerScore[0]}`:selectedMode==="teams"?`BLUE ${teamScore[0]}`:`BOTS LEFT ${bots.filter(b=>b.alive).length}`;
    const right=selectedMode==="fuel"?`RIVALS ${fuelScore[1]}`:selectedMode==="soccer"?`RED ${soccerScore[1]}`:selectedMode==="teams"?`RED ${teamScore[1]}`:"SHOWDOWN";
    ctx.fillStyle="#93c5fd";ctx.fillText(left,canvas.width*.28,mapBounds.y+34);ctx.fillStyle="#fb7185";ctx.fillText(`${right}   ·   ${Math.ceil(modeTime)}s`,canvas.width*.72,mapBounds.y+34);
    if(gameState==="gameover"){ctx.fillStyle="rgba(0,0,0,.28)";ctx.fillRect(0,0,canvas.width,canvas.height);}
  }
  render = modeRender;
  const hudObserver = new MutationObserver(() => {});
  void hudObserver;
  // Solo and scoring modes don't use the legacy single-enemy HUD value.
  const originalUpdateHud = updateHud;
  updateHud = function(){
    healthValue.textContent=Math.max(0,Math.ceil(player.health));
    enemyValue.textContent=selectedMode==="solo"?bots.filter(bot=>bot.alive).length:selectedMode==="fuel"?fuelScore[0]:selectedMode==="soccer"?`${soccerScore[0]}–${soccerScore[1]}`:`${teamScore[0]}–${teamScore[1]}`;
    superValue.textContent=`${Math.min(100,Math.round(player.superCharge))}%`;
  };
  window.addEventListener("resize",()=>{if(gameState!=="playing")return;player.x=clamp(player.x,mapBounds.x+player.radius,mapBounds.x+mapBounds.width-player.radius);player.y=clamp(player.y,mapBounds.y+player.radius,mapBounds.y+mapBounds.height-player.radius);});
})();
