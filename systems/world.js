(function (root) {
  "use strict";

  function getCatalog() {
    return root.HortaCatalog;
  }

  function createWindLeaf(worldW, worldH, randomizeX) {
    return {
      x: randomizeX ? Math.random() * worldW : -20 - Math.random() * 80,
      y: 120 + Math.random() * (worldH - 220),
      vx: 75 + Math.random() * 65,
      vy: 8 + Math.random() * 22,
      size: 3.5 + Math.random() * 3.5,
      rot: Math.random() * Math.PI * 2,
      rotSpeed: (Math.random() - 0.5) * 5,
      phase: Math.random() * Math.PI * 2
    };
  }

  function createWorldState(catalog) {
    const cat = catalog || getCatalog();
    const leaves = [];
    for (let i = 0; i < 18; i++) {
      leaves.push(createWindLeaf(cat.WORLD_W, cat.WORLD_H, true));
    }

    const bunnies = (cat.INITIAL_BUNNIES || []).map(function (b, idx) {
      return {
        id: idx,
        x: b.x,
        y: b.y,
        homeX: b.x,
        homeY: b.y,
        vx: 0,
        vy: 0,
        state: "idle",
        timer: 1.5 + idx * 1.1,
        facing: idx % 2 === 0 ? 1 : -1,
        hopPhase: 0,
        petCooldown: 0
      };
    });

    const butterflyAnchors = [
      { x: 565, y: 400, color: "#9cf5ff" },
      { x: 1030, y: 455, color: "#ffe27a" },
      { x: 645, y: 615, color: "#b6ffb5" },
      { x: 350, y: 560, color: "#ffd591" }
    ];
    const butterflies = butterflyAnchors.map(function (a, idx) {
      return {
        x: a.x,
        y: a.y,
        anchorX: a.x,
        anchorY: a.y,
        phase: idx * 1.6,
        speed: 1.35 + idx * 0.2,
        color: a.color
      };
    });

    return {
      wind: {
        phase: 0,
        gustTimer: 5,
        gustStrength: 0,
        strength: 0.35,
        leaves: leaves
      },
      bunnies: bunnies,
      butterflies: butterflies,
      event: {
        active: null,
        timer: 0,
        duration: 0,
        nextIn: 45,
        lastId: null,
        starShards: [],
        pendingSpawns: 0,
        spawnTimer: 0
      }
    };
  }

  function spawnStarShard(state) {
    const world = state.world;
    if (!world) return null;
    for (let attempt = 0; attempt < 16; attempt++) {
      const x = 220 + Math.random() * 1160;
      const y = 300 + Math.random() * 350;
      const inGardenCenter = x >= 490 && x <= 1110 && y >= 355 && y <= 655;
      if (inGardenCenter && attempt < 10) continue;
      const shard = {
        id: Date.now() + Math.floor(Math.random() * 100000),
        x: x,
        y: y,
        bobPhase: Math.random() * Math.PI * 2,
        life: 24
      };
      world.event.starShards.push(shard);
      return shard;
    }
    const fallback = {
      id: Date.now() + Math.floor(Math.random() * 100000),
      x: 1180,
      y: 480,
      bobPhase: 0,
      life: 24
    };
    world.event.starShards.push(fallback);
    return fallback;
  }

  function triggerEvent(state, forcedId, hooks) {
    const cat = getCatalog();
    const events = cat.ISLAND_EVENTS;
    const keys = Object.keys(events);
    const evState = state.world.event;

    let chosenId = forcedId;
    if (!chosenId || !events[chosenId]) {
      const pool = keys.filter(function (k) { return k !== evState.lastId; });
      chosenId = pool[Math.floor(Math.random() * pool.length)] || keys[0];
    }

    const cfg = events[chosenId];
    evState.active = chosenId;
    evState.timer = cfg.duration;
    evState.duration = cfg.duration;
    evState.lastId = chosenId;
    evState.pendingSpawns = chosenId === "meteor_shower" ? 5 : 0;
    evState.spawnTimer = chosenId === "meteor_shower" ? 0.4 : 0;

    if (chosenId === "meteor_shower") {
      spawnStarShard(state);
      evState.pendingSpawns = Math.max(0, evState.pendingSpawns - 1);
    }

    if (root.MagicAudio && root.MagicAudio.playEventStart) {
      root.MagicAudio.playEventStart();
    }
    if (hooks && hooks.spawnFloatingText) {
      hooks.spawnFloatingText(state.player.x, state.player.y - 96, cfg.icon + " " + cfg.name + "!", "#ffe87a", 1.18);
    }
    return cfg;
  }

  function getGrowthMultiplier(state) {
    const cat = getCatalog();
    let mult = 1;
    if (state.spells && state.spells.starfallTimer > 0) {
      mult *= cat.SPELLS.starfall.growthMult;
    }
    if (state.world && state.world.event && state.world.event.active === "golden_breeze") {
      mult *= cat.ISLAND_EVENTS.golden_breeze.growthMult;
    }
    return mult;
  }

  function getHarvestBonus(state) {
    const cat = getCatalog();
    if (state.world && state.world.event && state.world.event.active === "firefly_festival") {
      return cat.ISLAND_EVENTS.firefly_festival.bonusHarvest || 1;
    }
    return 0;
  }

  function collectStarShard(state, shardId, hooks) {
    const shards = state.world && state.world.event ? state.world.event.starShards : [];
    for (let i = 0; i < shards.length; i++) {
      if (shards[i].id === shardId) {
        const shard = shards[i];
        shards.splice(i, 1);
        state.player.coins = (state.player.coins || 0) + 10;
        state.player.mana = Math.min(state.player.maxMana, state.player.mana + 20);
        if (root.MagicAudio && root.MagicAudio.playCoin) {
          root.MagicAudio.playCoin();
        }
        if (hooks && hooks.spawnParticles) {
          hooks.spawnParticles(shard.x, shard.y - 14, 18, "#ffe46b", 40, 145, 0.8, 4.6);
          hooks.spawnParticles(shard.x, shard.y - 14, 10, "#7ae9ff", 30, 110, 0.7, 3.8);
        }
        if (hooks && hooks.spawnFloatingText) {
          hooks.spawnFloatingText(shard.x, shard.y - 46, "+10 🪙 +20 MP", "#ffe87a", 1.05);
        }
        if (hooks && hooks.onWorldChange) hooks.onWorldChange();
        return true;
      }
    }
    return false;
  }

  function petBunny(state, bunny, hooks) {
    if (!bunny || bunny.petCooldown > 0) return false;
    bunny.petCooldown = 14;
    bunny.hopPhase = Math.PI;
    state.player.coins = (state.player.coins || 0) + 2;
    state.player.mana = Math.min(state.player.maxMana, state.player.mana + 8);
    state.player.petsGiven = (state.player.petsGiven || 0) + 1;

    if (root.MagicAudio && root.MagicAudio.playPetBunny) {
      root.MagicAudio.playPetBunny();
    }
    if (hooks && hooks.spawnParticles) {
      hooks.spawnParticles(bunny.x, bunny.y - 24, 12, "#ffcf7d", 25, 85, 0.75, 4.0);
    }
    if (hooks && hooks.spawnFloatingText) {
      hooks.spawnFloatingText(bunny.x, bunny.y - 54, "♥ +2 🪙 +8 MP", "#ffe3a3", 0.98);
    }
    if (hooks && hooks.onWorldChange) hooks.onWorldChange();
    return true;
  }

  function tryPetNearestBunny(state, maxDist, hooks) {
    const bunnies = state.world ? state.world.bunnies : [];
    let best = null;
    let bestD2 = maxDist * maxDist;
    for (let i = 0; i < bunnies.length; i++) {
      const b = bunnies[i];
      if (b.petCooldown > 0) continue;
      const dx = b.x - state.player.x;
      const dy = b.y - state.player.y;
      const d2 = dx * dx + dy * dy;
      if (d2 <= bestD2) {
        bestD2 = d2;
        best = b;
      }
    }
    return best ? petBunny(state, best, hooks) : false;
  }

  function updateWorld(state, dt, hooks) {
    const cat = getCatalog();
    const world = state.world;
    if (!world) return;

    // Global Wind + Gusts
    const wind = world.wind;
    wind.phase += dt * 1.45;
    wind.gustTimer -= dt;
    if (wind.gustTimer <= 0) {
      wind.gustTimer = 9 + Math.random() * 8;
      wind.gustStrength = 0.65 + Math.random() * 0.35;
    }
    if (wind.gustStrength > 0) {
      wind.gustStrength = Math.max(0, wind.gustStrength - dt * 0.24);
    }
    const eventBoost = world.event.active === "golden_breeze" ? 0.45 : 0;
    wind.strength = Math.min(1.3, 0.28 + 0.16 * Math.sin(wind.phase) + wind.gustStrength * 0.6 + eventBoost);

    for (let i = 0; i < wind.leaves.length; i++) {
      const lf = wind.leaves[i];
      lf.x += lf.vx * (0.75 + wind.strength) * dt;
      lf.y += (lf.vy + Math.sin(wind.phase * 1.8 + lf.phase) * 18) * dt;
      lf.rot += lf.rotSpeed * dt;
      if (lf.x > cat.WORLD_W + 30 || lf.y > cat.WORLD_H - 90) {
        wind.leaves[i] = createWindLeaf(cat.WORLD_W, cat.WORLD_H, false);
      }
    }

    // Island Bunnies
    for (let i = 0; i < world.bunnies.length; i++) {
      const b = world.bunnies[i];
      if (b.petCooldown > 0) b.petCooldown = Math.max(0, b.petCooldown - dt);
      b.timer -= dt;
      if (b.state === "idle") {
        if (b.timer <= 0) {
          const ang = Math.random() * Math.PI * 2;
          const tx = Math.max(140, Math.min(cat.WORLD_W - 140, b.homeX + Math.cos(ang) * 95));
          const ty = Math.max(260, Math.min(675, b.homeY + Math.sin(ang) * 65));
          const dist = Math.hypot(tx - b.x, ty - b.y) || 1;
          const speed = 78;
          b.vx = ((tx - b.x) / dist) * speed;
          b.vy = ((ty - b.y) / dist) * speed;
          b.facing = b.vx >= 0 ? 1 : -1;
          b.state = "hop";
          b.timer = Math.min(1.4, dist / speed);
          b.hopPhase = 0;
        }
      } else {
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.hopPhase += dt * 9.5;
        if (b.timer <= 0) {
          b.state = "idle";
          b.vx = 0;
          b.vy = 0;
          b.hopPhase = 0;
          b.timer = 2.0 + Math.random() * 2.5;
        }
      }
    }

    // Butterflies
    for (let i = 0; i < world.butterflies.length; i++) {
      const bf = world.butterflies[i];
      bf.phase += dt * bf.speed;
      bf.x = bf.anchorX + Math.cos(bf.phase) * 44 + Math.sin(bf.phase * 1.7) * 14;
      bf.y = bf.anchorY + Math.sin(bf.phase * 1.3) * 26;
    }

    // Island Events
    const ev = world.event;
    if (ev.active) {
      ev.timer = Math.max(0, ev.timer - dt);
      if (ev.active === "meteor_shower" && ev.pendingSpawns > 0) {
        ev.spawnTimer -= dt;
        if (ev.spawnTimer <= 0) {
          ev.spawnTimer = 2.8;
          ev.pendingSpawns -= 1;
          const s = spawnStarShard(state);
          if (s && hooks && hooks.spawnParticles) {
            hooks.spawnParticles(s.x, s.y - 14, 10, "#ffe46b", 25, 90, 0.65, 3.8);
          }
        }
      }
      if (ev.timer <= 0) {
        ev.active = null;
        ev.duration = 0;
        ev.nextIn = 52 + Math.random() * 18;
        state.player.eventsCompleted = (state.player.eventsCompleted || 0) + 1;
        if (hooks && hooks.onWorldChange) hooks.onWorldChange();
      }
    } else {
      ev.nextIn -= dt;
      if (ev.nextIn <= 0) {
        triggerEvent(state, null, hooks);
      }
    }

    // Star Shards lifetime & proximity pickup
    for (let i = ev.starShards.length - 1; i >= 0; i--) {
      const sh = ev.starShards[i];
      sh.bobPhase += dt * 3.4;
      sh.life -= dt;
      if (sh.life <= 0) {
        ev.starShards.splice(i, 1);
        continue;
      }
      if (Math.hypot(sh.x - state.player.x, sh.y - state.player.y) <= 52) {
        collectStarShard(state, sh.id, hooks);
      }
    }
  }

  const api = {
    createWorldState: createWorldState,
    triggerEvent: triggerEvent,
    getGrowthMultiplier: getGrowthMultiplier,
    getHarvestBonus: getHarvestBonus,
    collectStarShard: collectStarShard,
    petBunny: petBunny,
    tryPetNearestBunny: tryPetNearestBunny,
    updateWorld: updateWorld
  };

  root.HortaWorld = api;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : window);
