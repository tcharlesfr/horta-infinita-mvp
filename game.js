(function () {
  "use strict";

  const C = window.HortaCatalog;
  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");

  const plots = [];
  for (let r = 0; r < C.PLOT_ROWS.length; r++) {
    for (let c = 0; c < C.PLOT_COLS.length; c++) {
      const idx = r * C.PLOT_COLS.length + c;
      plots.push({
        id: idx,
        x: C.PLOT_COLS[c],
        y: C.PLOT_ROWS[r],
        w: 148,
        h: 148,
        stage: C.INITIAL_STAGES[idx],
        timer: (idx % 3) * 1.1,
        popAnim: 0
      });
    }
  }

  const ambientMotes = [];
  for (let i = 0; i < 28; i++) {
    ambientMotes.push({
      x: 120 + Math.random() * (C.WORLD_W - 240),
      y: 160 + Math.random() * (C.WORLD_H - 310),
      r: 1.5 + Math.random() * 2.2,
      phase: Math.random() * Math.PI * 2
    });
  }

  const state = {
    images: {},
    assetsReady: false,
    props: C.PROPS,
    mentor: Object.assign({}, C.MENTOR),
    chest: Object.assign({ popAnim: 0 }, C.CHEST),
    tent: Object.assign({}, C.TENT),
    merchant: Object.assign({}, C.MERCHANT),
    plots: plots,
    player: {
      x: 800,
      y: 345,
      vx: 0,
      vy: 0,
      speed: 255,
      facing: 1,
      radius: 18,
      w: 132,
      h: 132,
      walkPhase: 0,
      stepTimer: 0,
      castTimer: 0,
      mana: 100,
      maxMana: 100,
      manaRegen: 4,
      vigor: 100,
      maxVigor: 100,
      carrots: 0,
      coins: 0,
      goldenCount: 0,
      spellsCast: 0,
      totalSold: 0,
      eventsCompleted: 0,
      petsGiven: 0,
      unlockedSpells: ["bloom"],
      upgrades: { boots: 0, staff: 0, amulet: 0 },
      spellRadiusBonus: 0,
      bonusCarrotChance: 0,
      combo: 0,
      comboTimer: 0,
      moveTarget: null,
      spellCooldown: 0,
      maxSpellCooldown: 2.5
    },
    spells: window.HortaSpells.createSpellState(),
    world: window.HortaWorld.createWorldState(C),
    wisp: window.HortaLumi.createLumi(800, 345),
    camera: { x: 200, y: 90, viewW: 1200, viewH: 675, scale: 1 },
    lessonIndex: 0,
    lessonMastered: false,
    nearestHarvestPlot: null,
    spellRings: [],
    particles: [],
    floatingTexts: [],
    ambientMotes: ambientMotes
  };

  let pendingOffline = null;
  let autoSaveTimer = 0;
  const keys = Object.create(null);

  function clamp(val, min, max) {
    return val < min ? min : val > max ? max : val;
  }

  function spawnParticles(x, y, count, color, speedMin, speedMax, life, sizeBase) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = speedMin + Math.random() * (speedMax - speedMin);
      state.particles.push({
        x: x,
        y: y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 28,
        life: life * (0.7 + Math.random() * 0.5),
        maxLife: life,
        size: sizeBase * (0.7 + Math.random() * 0.7),
        color: color,
        gravity: 40
      });
    }
  }

  function spawnFloatingText(x, y, text, color, scale) {
    state.floatingTexts.push({
      x: x,
      y: y,
      vy: -42,
      text: text,
      color: color || "#ffe57f",
      scale: scale || 1,
      life: 1.15,
      maxLife: 1.15
    });
  }

  function buildSaveSnapshot() {
    return {
      carrots: state.player.carrots,
      coins: state.player.coins,
      goldenCount: state.player.goldenCount,
      spellsCast: state.player.spellsCast,
      mana: state.player.mana,
      maxMana: state.player.maxMana,
      unlockedSpells: state.player.unlockedSpells,
      upgrades: state.player.upgrades,
      totalSold: state.player.totalSold,
      eventsCompleted: state.player.eventsCompleted,
      petsGiven: state.player.petsGiven,
      lessonIndex: state.lessonIndex,
      lessonMastered: state.lessonMastered,
      lumiLevel: state.wisp.level,
      lumiTotalHarvested: state.wisp.totalDelivered,
      plots: state.plots
    };
  }

  function saveGame() {
    if (window.MagicStorage) {
      window.MagicStorage.saveState(buildSaveSnapshot());
    }
  }

  function checkLessonProgress() {
    if (state.lessonMastered) return;
    let advanced = false;
    while (!state.lessonMastered && C.LESSONS[state.lessonIndex].getProgress(state) >= C.LESSONS[state.lessonIndex].target) {
      if (state.lessonIndex < C.LESSONS.length - 1) {
        state.lessonIndex += 1;
        advanced = true;
      } else {
        state.lessonMastered = true;
        if (window.MagicAudio) window.MagicAudio.playLessonComplete();
        spawnParticles(state.player.x, state.player.y - 36, 32, "#ffe566", 70, 210, 1.15, 5.5);
        spawnFloatingText(state.player.x, state.player.y - 98, "Aula Concluída! Horta Infinita!", "#ffe666", 1.25);
        hud.setLevelBadge("Nv. 2");
        advanced = false;
        break;
      }
    }
    if (advanced) {
      if (window.MagicAudio) window.MagicAudio.playLessonComplete();
      spawnFloatingText(state.mentor.x, state.mentor.y - 95, "Nova Lição!", "#9ff7b9", 1.15);
    }
  }

  function findNearestHarvestPlot(maxDist) {
    let best = null;
    let bestD2 = maxDist * maxDist;
    for (let i = 0; i < state.plots.length; i++) {
      const p = state.plots[i];
      if (p.stage !== "ripe" && p.stage !== "golden") continue;
      const dx = p.x - state.player.x;
      const dy = p.y - state.player.y;
      const d2 = dx * dx + dy * dy;
      if (d2 <= bestD2) {
        bestD2 = d2;
        best = p;
      }
    }
    return best;
  }

  function harvestPlot(plot, opts) {
    if (!plot || (plot.stage !== "ripe" && plot.stage !== "golden")) return false;
    const player = state.player;
    const isGolden = plot.stage === "golden";
    const eventBonus = window.HortaWorld ? window.HortaWorld.getHarvestBonus(state) : 0;
    const amuletExtra = (player.bonusCarrotChance > 0 && Math.random() < player.bonusCarrotChance) ? 1 : 0;
    const gain = (isGolden ? 3 : 1) + eventBonus + amuletExtra;
    const manaGain = Math.round((isGolden ? 20 : 12) * ((opts && opts.manaFactor) || 1));

    plot.stage = "empty";
    plot.timer = 0;
    plot.popAnim = 1;

    player.facing = plot.x >= player.x ? 1 : -1;
    player.castTimer = 0.36;
    player.carrots += gain;
    if (isGolden) player.goldenCount += 1;
    player.mana = Math.min(player.maxMana, player.mana + manaGain);
    player.combo += 1;
    player.comboTimer = 5.0;

    if (window.MagicAudio && !(opts && opts.silentAudio)) window.MagicAudio.playHarvest(isGolden);
    spawnParticles(plot.x, plot.y - 26, isGolden ? 20 : 12, isGolden ? "#ffe45e" : "#ff9b3d", 35, 115, 0.75, isGolden ? 5.5 : 4.2);
    spawnParticles(plot.x, plot.y - 28, 6, "#7af59b", 20, 70, 0.55, 3.5);
    if (!(opts && opts.silentFloatingText)) {
      spawnFloatingText(plot.x, plot.y - 54, isGolden ? "+" + gain + " Cenoura Dourada!" : "+" + gain + " Cenoura Arcana", isGolden ? "#ffe666" : "#fff1b8", isGolden ? 1.15 : 1.0);
    }

    checkLessonProgress();
    saveGame();
    hud.updateHud(state);
    return true;
  }

  function tryHarvest() {
    if (window.MagicAudio) window.MagicAudio.unlock();
    const target = findNearestHarvestPlot(118);
    if (target) return harvestPlot(target);

    if (window.HortaWorld && window.HortaWorld.tryPetNearestBunny(state, 96, {
      spawnParticles: spawnParticles,
      spawnFloatingText: spawnFloatingText,
      onWorldChange: function () { saveGame(); hud.updateHud(state); }
    })) {
      return true;
    }

    spawnFloatingText(state.player.x, state.player.y - 76, "Aproxime-se de uma cenoura madura!", "#ffd29d", 0.9);
    return false;
  }

  function castSpellById(spellId) {
    if (window.MagicAudio) window.MagicAudio.unlock();
    const ok = window.HortaSpells.castSpell(state, spellId || "bloom", {
      spawnParticles: spawnParticles,
      spawnFloatingText: spawnFloatingText,
      harvestPlot: harvestPlot,
      onSpellCast: function () {
        checkLessonProgress();
        saveGame();
        hud.updateHud(state);
      }
    });
    if (!ok) hud.updateHud(state);
    return ok;
  }

  function sellCarrotsFromShop(amount) {
    if (!window.HortaShop) return;
    if (window.MagicAudio) window.MagicAudio.unlock();
    const res = window.HortaShop.sellCarrots(state, amount);
    if (res.sold > 0) {
      if (window.MagicAudio && window.MagicAudio.playCoin) window.MagicAudio.playCoin();
      spawnParticles(state.merchant.x, state.merchant.y - 34, 16, "#ffe45e", 35, 115, 0.75, 4.4);
      spawnFloatingText(state.merchant.x, state.merchant.y - 74, "+" + res.earned + " 🪙", "#ffe666", 1.12);
      saveGame();
      hud.updateShopModal(state);
      hud.updateHud(state);
    }
  }

  function buyShopItem(itemId) {
    if (!window.HortaShop) return;
    if (window.MagicAudio) window.MagicAudio.unlock();
    const res = window.HortaShop.buyItem(state, itemId, {
      triggerEvent: function () {
        hud.closeShopModal();
        window.HortaWorld.triggerEvent(state, null, {
          spawnParticles: spawnParticles,
          spawnFloatingText: spawnFloatingText
        });
      }
    });
    if (!res.ok) {
      if (window.MagicAudio) window.MagicAudio.playError();
      return;
    }
    if (window.MagicAudio) window.MagicAudio.playLumiAwaken();
    spawnParticles(state.player.x, state.player.y - 26, 20, "#ffe45e", 40, 150, 0.85, 4.6);
    spawnFloatingText(state.player.x, state.player.y - 84, res.item.icon + " " + res.item.title + "!", "#9ff7b9", 1.05);
    saveGame();
    if (hud.isShopModalOpen()) hud.updateShopModal(state);
    hud.updateHud(state);
  }

  function upgradeLumi() {
    if (!window.MagicStorage || state.wisp.level >= 5) return;
    if (window.MagicAudio) window.MagicAudio.unlock();
    const nextCfg = window.MagicStorage.getLumiConfig(state.wisp.level + 1);
    if (state.player.carrots < nextCfg.cost) {
      if (window.MagicAudio) window.MagicAudio.playError();
      return;
    }

    const wasDormant = state.wisp.level === 0;
    state.player.carrots -= nextCfg.cost;
    state.wisp.level = nextCfg.level;
    if (wasDormant) state.wisp.state = "patrol";
    state.chest.popAnim = 1;

    if (window.MagicAudio) window.MagicAudio.playLumiAwaken();
    spawnParticles(state.wisp.x, state.wisp.y, 24, "#ffe45e", 45, 160, 0.9, 4.8);
    spawnParticles(state.wisp.x, state.wisp.y, 16, "#78f7c4", 35, 130, 0.85, 4.2);
    spawnFloatingText(state.wisp.x, state.wisp.y - 40, wasDormant ? "Lumi Despertada!" : "Lumi " + nextCfg.name + "!", "#9ff7b9", 1.15);

    checkLessonProgress();
    saveGame();
    hud.updateLumiModal(state);
    hud.updateHud(state);
  }

  function collectOfflineRewards() {
    if (!pendingOffline) {
      hud.closeOfflineModal();
      return;
    }
    if (window.MagicAudio) window.MagicAudio.unlock();

    const reward = pendingOffline;
    pendingOffline = null;
    state.player.carrots += reward.totalCarrots;
    state.player.goldenCount += reward.goldenHarvests;
    state.wisp.totalDelivered += reward.totalCarrots;
    state.chest.popAnim = 1;

    hud.closeOfflineModal();
    if (window.MagicAudio) window.MagicAudio.playLessonComplete();
    spawnParticles(state.chest.x, state.chest.y - 38, 28, "#ffe45e", 45, 175, 0.95, 5);
    spawnParticles(state.chest.x, state.chest.y - 38, 14, "#7af59b", 30, 120, 0.85, 4);
    spawnFloatingText(state.chest.x, state.chest.y - 84, "+" + reward.totalCarrots + " Cenouras (Offline)!", "#ffe666", 1.2);

    checkLessonProgress();
    saveGame();
    hud.updateHud(state);
  }

  function simulateOfflineTest() {
    if (!window.MagicStorage || state.wisp.level < 1) return;
    const sim = window.MagicStorage.calculateOfflineProgress(buildSaveSnapshot(), Date.now(), 1800);
    hud.closeLumiModal();
    if (sim) {
      pendingOffline = sim;
      hud.openOfflineModal(sim);
    }
  }

  function toggleMuteUi() {
    if (!window.MagicAudio) return;
    hud.toggleMuteIcon(window.MagicAudio.toggleMute());
  }

  const hud = window.HortaHud.createHud({
    onHarvest: tryHarvest,
    onSpell: castSpellById,
    onOpenShop: function () { hud.openShopModal(state); },
    onCloseShop: function () { hud.closeShopModal(); },
    onSellCarrots: sellCarrotsFromShop,
    onBuyShopItem: buyShopItem,
    onOpenLumi: function () { hud.openLumiModal(state); },
    onCloseLumi: function () { hud.closeLumiModal(); },
    onUpgradeLumi: upgradeLumi,
    onSimOffline: simulateOfflineTest,
    onCollectOffline: collectOfflineRewards,
    onResetSave: function () {
      if (window.confirm("Reiniciar todo o progresso salvo da Horta Infinita?")) {
        if (window.MagicStorage) window.MagicStorage.clearState();
        window.location.reload();
      }
    },
    onToggleMute: toggleMuteUi
  });

  function fastForwardPlots(elapsedSec) {
    if (!elapsedSec || elapsedSec <= 0) return;
    for (let i = 0; i < state.plots.length; i++) {
      const p = state.plots[i];
      if (p.stage === "ripe" || p.stage === "golden") continue;
      const rem = elapsedSec + p.timer;
      if (p.stage === "empty") {
        if (rem >= C.STAGE_DURATION * 2) { p.stage = "ripe"; p.timer = 0; }
        else if (rem >= C.STAGE_DURATION) { p.stage = "sprout"; p.timer = rem - C.STAGE_DURATION; }
        else { p.timer = rem; }
      } else if (p.stage === "sprout") {
        if (rem >= C.STAGE_DURATION) { p.stage = "ripe"; p.timer = 0; }
        else { p.timer = rem; }
      }
    }
  }

  function loadAndHydrateGame() {
    if (!window.MagicStorage) return;
    const saved = window.MagicStorage.loadState();
    if (!saved) return;

    state.player.carrots = Math.max(0, Math.floor(Number(saved.carrots) || 0));
    state.player.coins = Math.max(0, Math.floor(Number(saved.coins) || 0));
    state.player.goldenCount = Math.max(0, Math.floor(Number(saved.goldenCount) || 0));
    state.player.spellsCast = Math.max(0, Math.floor(Number(saved.spellsCast) || 0));
    state.player.totalSold = Math.max(0, Math.floor(Number(saved.totalSold) || 0));
    state.player.eventsCompleted = Math.max(0, Math.floor(Number(saved.eventsCompleted) || 0));
    state.player.petsGiven = Math.max(0, Math.floor(Number(saved.petsGiven) || 0));
    state.player.unlockedSpells = Array.isArray(saved.unlockedSpells) ? saved.unlockedSpells.slice() : ["bloom"];
    state.player.upgrades = Object.assign({ boots: 0, staff: 0, amulet: 0 }, saved.upgrades || {});
    if (window.HortaShop) window.HortaShop.applyDerivedStats(state);
    state.player.mana = clamp(Number(saved.mana) || state.player.maxMana, 0, state.player.maxMana);
    state.lessonIndex = clamp(Math.floor(Number(saved.lessonIndex) || 0), 0, C.LESSONS.length - 1);
    state.lessonMastered = Boolean(saved.lessonMastered);
    state.wisp.level = clamp(Math.floor(Number(saved.lumiLevel) || 0), 0, 5);
    state.wisp.totalDelivered = Math.max(0, Math.floor(Number(saved.lumiTotalHarvested) || 0));
    state.wisp.state = state.wisp.level >= 1 ? "patrol" : "orbit";

    if (Array.isArray(saved.plots)) {
      for (let i = 0; i < state.plots.length && i < saved.plots.length; i++) {
        const sp = saved.plots[i];
        if (sp && (sp.stage === "empty" || sp.stage === "sprout" || sp.stage === "ripe" || sp.stage === "golden")) {
          state.plots[i].stage = sp.stage;
          state.plots[i].timer = Math.max(0, Number(sp.timer) || 0);
        }
      }
    }

    fastForwardPlots(Math.max(0, (Date.now() - saved.savedAt) / 1000));
    if (state.lessonMastered) hud.setLevelBadge("Nv. 2");

    const offline = window.MagicStorage.calculateOfflineProgress(saved, Date.now());
    if (offline && offline.totalCarrots > 0) {
      pendingOffline = offline;
      hud.openOfflineModal(offline);
    }
  }

  function resizeCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth;
    const h = window.innerHeight;
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    const scale = Math.max(w / C.WORLD_W, h / C.WORLD_H, Math.min(w / 1220, h / 686));
    state.camera.scale = scale;
    state.camera.viewW = w / scale;
    state.camera.viewH = h / scale;
  }

  function resolveCollisions() {
    const player = state.player;
    player.x = clamp(player.x, 95, C.WORLD_W - 95);
    player.y = clamp(player.y, 225, 708);
    const obstacles = state.props.concat([state.mentor, state.chest, state.tent, state.merchant]);
    for (let i = 0; i < obstacles.length; i++) {
      const ob = obstacles[i];
      const dx = player.x - ob.x;
      const dy = player.y - ob.y;
      const minD = player.radius + ob.radius;
      const d2 = dx * dx + dy * dy;
      if (d2 > 0.001 && d2 < minD * minD) {
        const d = Math.sqrt(d2);
        const push = minD - d;
        player.x += (dx / d) * push;
        player.y += (dy / d) * push;
      }
    }
  }

  function update(dt) {
    const player = state.player;
    if (player.mana < player.maxMana) {
      player.mana = Math.min(player.maxMana, player.mana + (player.manaRegen || 4) * dt);
    }
    if (window.HortaSpells) {
      window.HortaSpells.updateSpells(state, dt, { spawnParticles: spawnParticles });
    } else if (player.spellCooldown > 0) {
      player.spellCooldown = Math.max(0, player.spellCooldown - dt);
    }
    if (player.castTimer > 0) player.castTimer = Math.max(0, player.castTimer - dt);
    if (player.comboTimer > 0) {
      player.comboTimer -= dt;
      if (player.comboTimer <= 0) player.combo = 0;
    }

    let ix = 0, iy = 0;
    if (keys.KeyA || keys.ArrowLeft) ix -= 1;
    if (keys.KeyD || keys.ArrowRight) ix += 1;
    if (keys.KeyW || keys.ArrowUp) iy -= 1;
    if (keys.KeyS || keys.ArrowDown) iy += 1;

    if (ix !== 0 || iy !== 0) {
      player.moveTarget = null;
      const len = Math.hypot(ix, iy);
      ix /= len;
      iy /= len;
    } else if (player.moveTarget) {
      const dx = player.moveTarget.x - player.x;
      const dy = player.moveTarget.y - player.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 14) {
        const targetPlotId = player.moveTarget.harvestPlotId;
        const targetBunnyId = player.moveTarget.petBunnyId;
        const targetShardId = player.moveTarget.shardId;
        player.moveTarget = null;
        if (targetPlotId !== null && targetPlotId !== undefined) harvestPlot(state.plots[targetPlotId]);
        else if (targetBunnyId !== null && targetBunnyId !== undefined && window.HortaWorld) {
          const bunny = state.world.bunnies[targetBunnyId];
          if (bunny) window.HortaWorld.petBunny(state, bunny, { spawnParticles: spawnParticles, spawnFloatingText: spawnFloatingText, onWorldChange: saveGame });
        } else if (targetShardId !== null && targetShardId !== undefined && window.HortaWorld) {
          window.HortaWorld.collectStarShard(state, targetShardId, { spawnParticles: spawnParticles, spawnFloatingText: spawnFloatingText, onWorldChange: saveGame });
        }
      } else {
        ix = dx / dist;
        iy = dy / dist;
      }
    }

    player.vx = ix * player.speed;
    player.vy = iy * player.speed;
    if (Math.abs(player.vx) > 4) player.facing = player.vx > 0 ? 1 : -1;
    player.x += player.vx * dt;
    player.y += player.vy * dt;
    resolveCollisions();

    if (Math.hypot(player.vx, player.vy) > 12) {
      player.walkPhase += dt * 11;
      player.stepTimer -= dt;
      if (player.stepTimer <= 0) {
        player.stepTimer = 0.28;
        if (window.MagicAudio) window.MagicAudio.playStep();
        state.particles.push({
          x: player.x - player.facing * 8,
          y: player.y - 4,
          vx: -player.facing * 18 + (Math.random() - 0.5) * 14,
          vy: -12 - Math.random() * 12,
          life: 0.35,
          maxLife: 0.35,
          size: 3.5,
          color: "rgba(235, 224, 184, 0.7)",
          gravity: 10
        });
      }
    } else {
      player.walkPhase = 0;
      player.stepTimer = 0.05;
    }

    if (state.chest.popAnim > 0) state.chest.popAnim = Math.max(0, state.chest.popAnim - dt * 3.2);

    window.HortaLumi.updateLumi(state, dt, {
      spawnParticles: spawnParticles,
      spawnFloatingText: spawnFloatingText,
      onDeliver: function () {
        checkLessonProgress();
        saveGame();
      }
    });

    window.HortaWorld.updateWorld(state, dt, {
      spawnParticles: spawnParticles,
      spawnFloatingText: spawnFloatingText,
      onWorldChange: saveGame
    });

    autoSaveTimer += dt;
    if (autoSaveTimer >= 5) {
      autoSaveTimer = 0;
      saveGame();
    }
    if (hud.isLumiModalOpen()) hud.updateLumiModal(state);
    if (hud.isShopModalOpen()) hud.updateShopModal(state);

    const growthMult = window.HortaWorld ? window.HortaWorld.getGrowthMultiplier(state) : 1;
    const starfallActive = state.spells && state.spells.starfallTimer > 0;
    for (let i = 0; i < state.plots.length; i++) {
      const p = state.plots[i];
      if (p.popAnim > 0) p.popAnim = Math.max(0, p.popAnim - dt * 3.5);
      if (p.stage === "empty") {
        p.timer += dt * growthMult;
        if (p.timer >= C.STAGE_DURATION) { p.timer = 0; p.stage = "sprout"; p.popAnim = 0.7; }
      } else if (p.stage === "sprout") {
        p.timer += dt * growthMult;
        if (p.timer >= C.STAGE_DURATION) {
          p.timer = 0;
          const becomeGold = starfallActive && Math.random() < C.SPELLS.starfall.goldenChance;
          p.stage = becomeGold ? "golden" : "ripe";
          p.popAnim = 0.85;
          spawnParticles(p.x, p.y - 18, becomeGold ? 12 : 6, becomeGold ? "#ffe45e" : "#86f7a9", 18, 52, 0.5, 3.2);
        }
      }
    }

    state.nearestHarvestPlot = findNearestHarvestPlot(118);

    for (let i = state.spellRings.length - 1; i >= 0; i--) {
      state.spellRings[i].age += dt;
      if (state.spellRings[i].age >= state.spellRings[i].duration) state.spellRings.splice(i, 1);
    }
    for (let i = state.particles.length - 1; i >= 0; i--) {
      const pt = state.particles[i];
      pt.life -= dt;
      if (pt.life <= 0) { state.particles.splice(i, 1); continue; }
      pt.vy += pt.gravity * dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
    }
    for (let i = state.floatingTexts.length - 1; i >= 0; i--) {
      const ft = state.floatingTexts[i];
      ft.life -= dt;
      if (ft.life <= 0) { state.floatingTexts.splice(i, 1); continue; }
      ft.y += ft.vy * dt;
    }

    const cam = state.camera;
    const smooth = Math.min(1, dt * 6.5);
    cam.x += (clamp(player.x - cam.viewW / 2, 0, Math.max(0, C.WORLD_W - cam.viewW)) - cam.x) * smooth;
    cam.y += (clamp(player.y - cam.viewH / 2, 0, Math.max(0, C.WORLD_H - cam.viewH)) - cam.y) * smooth;

    hud.updateHud(state);
  }

  window.addEventListener("keydown", function (e) {
    if (window.MagicAudio) window.MagicAudio.unlock();
    keys[e.code] = true;
    if (e.code === "KeyE" || e.code === "Space") { e.preventDefault(); tryHarvest(); }
    else if (e.code === "KeyQ" || e.code === "Digit1") { e.preventDefault(); castSpellById("bloom"); }
    else if (e.code === "KeyR" || e.code === "Digit2") { e.preventDefault(); castSpellById("gust"); }
    else if (e.code === "KeyF" || e.code === "Digit3") { e.preventDefault(); castSpellById("starfall"); }
    else if (e.code === "KeyT") {
      e.preventDefault();
      if (hud.isShopModalOpen()) hud.closeShopModal(); else { hud.closeLumiModal(); hud.openShopModal(state); }
    } else if (e.code === "KeyL") {
      e.preventDefault();
      if (hud.isLumiModalOpen()) hud.closeLumiModal(); else { hud.closeShopModal(); hud.openLumiModal(state); }
    } else if (e.code === "Escape") { hud.closeLumiModal(); hud.closeShopModal(); hud.closeHelp(); }
    else if (e.code === "KeyM") { toggleMuteUi(); }
    else if (e.code === "KeyH") { hud.toggleHelp(); }
  });

  window.addEventListener("keyup", function (e) { keys[e.code] = false; });

  canvas.addEventListener("pointerdown", function (e) {
    if (window.MagicAudio) window.MagicAudio.unlock();
    const rect = canvas.getBoundingClientRect();
    const pt = {
      x: state.camera.x + (e.clientX - rect.left) / state.camera.scale,
      y: state.camera.y + (e.clientY - rect.top) / state.camera.scale
    };

    if (Math.abs(pt.x - state.chest.x) <= 56 && Math.abs(pt.y - (state.chest.y - 36)) <= 54) {
      hud.openLumiModal(state);
      return;
    }

    if (
      (Math.abs(pt.x - state.tent.x) <= 95 && Math.abs(pt.y - (state.tent.y - 72)) <= 86) ||
      (Math.abs(pt.x - state.merchant.x) <= 45 && Math.abs(pt.y - (state.merchant.y - 45)) <= 55)
    ) {
      hud.openShopModal(state);
      return;
    }

    if (state.world && state.world.event && Array.isArray(state.world.event.starShards)) {
      for (let i = 0; i < state.world.event.starShards.length; i++) {
        const sh = state.world.event.starShards[i];
        if (Math.hypot(pt.x - sh.x, pt.y - (sh.y - 18)) <= 40) {
          if (Math.hypot(sh.x - state.player.x, sh.y - state.player.y) <= 95) {
            window.HortaWorld.collectStarShard(state, sh.id, { spawnParticles: spawnParticles, spawnFloatingText: spawnFloatingText, onWorldChange: saveGame });
          } else {
            state.player.moveTarget = { x: sh.x, y: sh.y, shardId: sh.id };
          }
          return;
        }
      }
    }

    if (state.world && Array.isArray(state.world.bunnies)) {
      for (let i = 0; i < state.world.bunnies.length; i++) {
        const bn = state.world.bunnies[i];
        if (Math.hypot(pt.x - bn.x, pt.y - (bn.y - 20)) <= 42) {
          if (Math.hypot(bn.x - state.player.x, bn.y - state.player.y) <= 95) {
            window.HortaWorld.petBunny(state, bn, { spawnParticles: spawnParticles, spawnFloatingText: spawnFloatingText, onWorldChange: saveGame });
          } else {
            state.player.moveTarget = { x: bn.x, y: bn.y + 18, petBunnyId: bn.id };
          }
          return;
        }
      }
    }

    for (let i = 0; i < state.plots.length; i++) {
      const p = state.plots[i];
      if (Math.abs(pt.x - p.x) <= 60 && Math.abs(pt.y - (p.y - 6)) <= 50 && (p.stage === "ripe" || p.stage === "golden")) {
        if (Math.hypot(p.x - state.player.x, p.y - state.player.y) <= 118) harvestPlot(p);
        else state.player.moveTarget = { x: p.x, y: p.y + 18, harvestPlotId: p.id };
        return;
      }
    }
    state.player.moveTarget = { x: pt.x, y: pt.y, harvestPlotId: null };
  });

  document.addEventListener("visibilitychange", function () { if (document.hidden) saveGame(); });
  window.addEventListener("beforeunload", saveGame);
  window.addEventListener("resize", resizeCanvas);

  function loadAllAssets(callback) {
    const keysList = Object.keys(C.ASSET_PATHS);
    let loaded = 0;
    for (let i = 0; i < keysList.length; i++) {
      const key = keysList[i];
      const img = new Image();
      img.onload = img.onerror = function () {
        loaded++;
        if (loaded === keysList.length) {
          state.assetsReady = true;
          callback();
        }
      };
      img.src = C.ASSET_PATHS[key];
      state.images[key] = img;
    }
  }

  let lastTime = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    update(dt);
    if (state.assetsReady) window.HortaRender.renderWorld(ctx, canvas, state, now / 1000);
    requestAnimationFrame(frame);
  }

  resizeCanvas();
  loadAllAssets(function () {
    loadAndHydrateGame();
    hud.updateHud(state);
    requestAnimationFrame(frame);
  });
})();
