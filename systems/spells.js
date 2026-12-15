(function (root) {
  "use strict";

  function getCatalog() {
    return root.HortaCatalog;
  }

  function createSpellState() {
    return {
      cooldowns: {
        bloom: 0,
        gust: 0,
        starfall: 0
      },
      starfallTimer: 0,
      starfallDropTimer: 0
    };
  }

  function ensureSpellState(state) {
    if (!state.spells) {
      state.spells = createSpellState();
    }
    return state.spells;
  }

  function isUnlocked(state, spellId) {
    const spells = getCatalog().SPELLS;
    const cfg = spells && spells[spellId];
    if (!cfg) return false;
    if (cfg.defaultUnlocked) return true;
    return Array.isArray(state.player.unlockedSpells) &&
      state.player.unlockedSpells.indexOf(spellId) !== -1;
  }

  function getCooldown(state, spellId) {
    const sp = ensureSpellState(state);
    return Math.max(0, Number(sp.cooldowns[spellId]) || 0);
  }

  function canCast(state, spellId) {
    const cfg = getCatalog().SPELLS[spellId];
    if (!cfg || !isUnlocked(state, spellId)) return false;
    if (getCooldown(state, spellId) > 0) return false;
    return state.player.mana >= cfg.cost;
  }

  function notifyMessage(hooks, x, y, text, color, scale) {
    if (hooks && hooks.spawnFloatingText) {
      hooks.spawnFloatingText(x, y, text, color, scale);
    }
  }

  function emitParticles(hooks, x, y, count, color, minS, maxS, life, size) {
    if (hooks && hooks.spawnParticles) {
      hooks.spawnParticles(x, y, count, color, minS, maxS, life, size);
    }
  }

  function castBloom(state, cfg, radius, hooks) {
    const player = state.player;
    state.spellRings.push({
      kind: "bloom",
      x: player.x,
      y: player.y - 8,
      maxRadius: radius,
      age: 0,
      duration: 0.85
    });
    if (root.MagicAudio) root.MagicAudio.playBloomSpell();
    emitParticles(hooks, player.x, player.y - 28, 22, "#6ef7a7", 50, 185, 0.85, 4.8);
    emitParticles(hooks, player.x, player.y - 28, 14, "#ffe66d", 40, 150, 0.85, 4.2);

    let upgradedCount = 0;
    const r2 = radius * radius;
    for (let i = 0; i < state.plots.length; i++) {
      const p = state.plots[i];
      const dx = p.x - player.x;
      const dy = p.y - player.y;
      if (dx * dx + dy * dy <= r2) {
        if (p.stage === "empty" || p.stage === "sprout") {
          p.stage = "ripe";
          p.timer = 0;
          p.popAnim = 1;
          upgradedCount++;
          emitParticles(hooks, p.x, p.y - 20, 10, "#6ef7a7", 25, 85, 0.65, 4);
        } else if (p.stage === "ripe") {
          p.stage = "golden";
          p.timer = 0;
          p.popAnim = 1;
          upgradedCount++;
          emitParticles(hooks, p.x, p.y - 24, 14, "#ffe45e", 30, 100, 0.75, 4.8);
        }
      }
    }

    notifyMessage(
      hooks,
      player.x,
      player.y - 86,
      upgradedCount > 0 ? "Pulso de Florescimento! (" + upgradedCount + ")" : "Pulso de Florescimento!",
      "#8affb8",
      upgradedCount > 0 ? 1.1 : 1.0
    );
    return upgradedCount;
  }

  function castGust(state, cfg, radius, hooks) {
    const player = state.player;
    state.spellRings.push({
      kind: "gust",
      x: player.x,
      y: player.y - 8,
      maxRadius: radius,
      age: 0,
      duration: 0.75
    });
    if (root.MagicAudio && root.MagicAudio.playGustSpell) {
      root.MagicAudio.playGustSpell();
    } else if (root.MagicAudio) {
      root.MagicAudio.playBloomSpell();
    }

    emitParticles(hooks, player.x, player.y - 24, 24, "#74f2ff", 65, 220, 0.75, 4.5);
    emitParticles(hooks, player.x, player.y - 24, 14, "#9effb5", 45, 165, 0.75, 3.8);

    let harvested = 0;
    const r2 = radius * radius;
    for (let i = 0; i < state.plots.length; i++) {
      const p = state.plots[i];
      if (p.stage !== "ripe" && p.stage !== "golden") continue;
      const dx = p.x - player.x;
      const dy = p.y - player.y;
      if (dx * dx + dy * dy <= r2) {
        if (hooks && hooks.harvestPlot) {
          if (hooks.harvestPlot(p, { silentFloatingText: true, manaFactor: 0.45 })) {
            harvested++;
          }
        }
      }
    }

    notifyMessage(
      hooks,
      player.x,
      player.y - 86,
      harvested > 0 ? "Brisa Colhedora! (" + harvested + ")" : "Brisa Colhedora!",
      "#8cf5ff",
      harvested > 0 ? 1.12 : 1.0
    );
    return harvested;
  }

  function castStarfall(state, cfg, hooks) {
    const player = state.player;
    const sp = ensureSpellState(state);
    sp.starfallTimer = cfg.duration;
    sp.starfallDropTimer = 0.05;

    state.spellRings.push({
      kind: "starfall",
      x: player.x,
      y: player.y - 8,
      maxRadius: 210,
      age: 0,
      duration: 0.85
    });
    if (root.MagicAudio && root.MagicAudio.playStarfallSpell) {
      root.MagicAudio.playStarfallSpell();
    } else if (root.MagicAudio) {
      root.MagicAudio.playBloomSpell();
    }

    emitParticles(hooks, player.x, player.y - 34, 26, "#ffe46b", 55, 210, 0.95, 5.2);
    emitParticles(hooks, player.x, player.y - 34, 16, "#78e8ff", 45, 180, 0.9, 4.4);
    notifyMessage(hooks, player.x, player.y - 90, "Chuva Estelar!", "#ffe875", 1.18);
    return 1;
  }

  function castSpell(state, spellId, hooks) {
    const cat = getCatalog();
    const cfg = cat.SPELLS[spellId];
    const player = state.player;
    const sp = ensureSpellState(state);

    if (!cfg) return false;
    if (!isUnlocked(state, spellId)) {
      if (root.MagicAudio) root.MagicAudio.playError();
      notifyMessage(hooks, player.x, player.y - 78, "Desbloqueie na Tenda [T]!", "#ffd28a", 0.92);
      return false;
    }

    const cd = getCooldown(state, spellId);
    if (cd > 0) {
      notifyMessage(hooks, player.x, player.y - 78, "Magia recarregando...", "#9ee7ff", 0.9);
      return false;
    }

    if (player.mana < cfg.cost) {
      if (root.MagicAudio) root.MagicAudio.playError();
      notifyMessage(hooks, player.x, player.y - 78, "Mana insuficiente! Colha cenouras.", "#ff8f99", 0.95);
      return false;
    }

    player.mana -= cfg.cost;
    sp.cooldowns[spellId] = cfg.cooldown;
    if (spellId === "bloom") {
      player.spellCooldown = cfg.cooldown;
      player.maxSpellCooldown = cfg.cooldown;
    }
    player.castTimer = 0.5;
    player.spellsCast = (player.spellsCast || 0) + 1;

    const radiusBonus = player.spellRadiusBonus || 0;
    if (spellId === "bloom") {
      castBloom(state, cfg, cfg.radius + radiusBonus, hooks);
    } else if (spellId === "gust") {
      castGust(state, cfg, cfg.radius + radiusBonus, hooks);
    } else if (spellId === "starfall") {
      castStarfall(state, cfg, hooks);
    }

    if (hooks && hooks.onSpellCast) {
      hooks.onSpellCast(spellId);
    }
    return true;
  }

  function updateSpells(state, dt, hooks) {
    const sp = ensureSpellState(state);
    const keys = Object.keys(sp.cooldowns);
    for (let i = 0; i < keys.length; i++) {
      const k = keys[i];
      if (sp.cooldowns[k] > 0) {
        sp.cooldowns[k] = Math.max(0, sp.cooldowns[k] - dt);
      }
    }
    state.player.spellCooldown = sp.cooldowns.bloom || 0;

    if (sp.starfallTimer > 0) {
      sp.starfallTimer = Math.max(0, sp.starfallTimer - dt);
      sp.starfallDropTimer -= dt;
      if (sp.starfallDropTimer <= 0) {
        sp.starfallDropTimer = 0.14;
        const sx = 540 + Math.random() * 520;
        const sy = 385 + Math.random() * 245;
        state.particles.push({
          x: sx,
          y: sy - 120,
          vx: -28 + (Math.random() - 0.5) * 20,
          vy: 240 + Math.random() * 90,
          life: 0.45,
          maxLife: 0.45,
          size: 4.5,
          color: Math.random() < 0.55 ? "#ffe570" : "#7eeaff",
          gravity: 30
        });
        if (hooks && hooks.spawnParticles && Math.random() < 0.45) {
          hooks.spawnParticles(sx, sy, 3, "#ffe880", 18, 55, 0.45, 3.2);
        }
      }
    }
  }

  const api = {
    createSpellState: createSpellState,
    isUnlocked: isUnlocked,
    getCooldown: getCooldown,
    canCast: canCast,
    castSpell: castSpell,
    updateSpells: updateSpells
  };

  root.HortaSpells = api;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : window);
