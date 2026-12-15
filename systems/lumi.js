(function (root) {
  "use strict";

  function createLumi(x, y) {
    return {
      x: x - 42,
      y: y - 46,
      bobPhase: 0,
      sparkleTimer: 0,
      level: 0,
      totalDelivered: 0,
      state: "orbit",
      targetPlotId: null,
      harvestTimer: 0,
      carrying: null,
      facing: 1,
      patrolAngle: 0
    };
  }

  function getFsmLabel(wisp) {
    if (wisp.level < 1) return "Aguardando despertar mágico...";
    if (wisp.state === "seekPlot") return "Voando até um canteiro maduro...";
    if (wisp.state === "harvesting") return "Colhendo cenoura com magia...";
    if (wisp.state === "returnChest" || wisp.state === "deliver") return "Levando colheita ao Cesto Arcano!";
    return "Patrulhando a horta e nutrindo brotos";
  }

  function findBestPlot(plots, wisp) {
    let best = null;
    let bestScore = Infinity;
    for (let i = 0; i < plots.length; i++) {
      const p = plots[i];
      if (p.stage !== "ripe" && p.stage !== "golden") continue;
      const d = Math.hypot(p.x - wisp.x, p.y - 36 - wisp.y);
      const score = d + (p.stage === "golden" ? -120 : 0);
      if (score < bestScore) {
        bestScore = score;
        best = p;
      }
    }
    return best;
  }

  function findNearestGrowingPlot(plots, wisp) {
    let best = null;
    let bestD2 = Infinity;
    for (let i = 0; i < plots.length; i++) {
      const p = plots[i];
      if (p.stage !== "empty" && p.stage !== "sprout") continue;
      const dx = p.x - wisp.x;
      const dy = p.y - wisp.y;
      const d2 = dx * dx + dy * dy;
      if (d2 < bestD2) {
        bestD2 = d2;
        best = p;
      }
    }
    return best;
  }

  function moveToward(wisp, tx, ty, speed, dt) {
    const dx = tx - wisp.x;
    const dy = ty - wisp.y;
    const dist = Math.hypot(dx, dy);
    if (Math.abs(dx) > 3) {
      wisp.facing = dx >= 0 ? 1 : -1;
    }
    if (dist <= 10) {
      wisp.x = tx;
      wisp.y = ty;
      return true;
    }
    const step = Math.min(dist, speed * dt);
    wisp.x += (dx / dist) * step;
    wisp.y += (dy / dist) * step;
    return dist - step <= 10;
  }

  function updateLumi(state, dt, callbacks) {
    const wisp = state.wisp;
    const player = state.player;
    const plots = state.plots;
    const chest = state.chest;

    wisp.bobPhase += dt * 3.1;
    wisp.sparkleTimer -= dt;
    if (wisp.sparkleTimer <= 0) {
      wisp.sparkleTimer = wisp.level >= 1 ? 0.2 : 0.28;
      state.particles.push({
        x: wisp.x + (Math.random() - 0.5) * 14,
        y: wisp.y + (Math.random() - 0.5) * 12,
        vx: (Math.random() - 0.5) * 10,
        vy: -15 - Math.random() * 12,
        life: 0.55,
        maxLife: 0.55,
        size: wisp.level >= 1 ? 2.8 : 2.5,
        color: wisp.level >= 1 ? "#a6ffcb" : "#fff09e",
        gravity: -8
      });
    }

    if (wisp.level < 1 || !root.MagicStorage) {
      wisp.state = "orbit";
      wisp.facing = player.facing;
      const goalWX = player.x - player.facing * 46;
      const goalWY = player.y - 54 + Math.sin(wisp.bobPhase) * 7;
      wisp.x += (goalWX - wisp.x) * Math.min(1, dt * 4.2);
      wisp.y += (goalWY - wisp.y) * Math.min(1, dt * 4.2);
      return;
    }

    const cfg = root.MagicStorage.getLumiConfig(wisp.level);

    if (wisp.state === "patrol" || wisp.state === "orbit") {
      const target = findBestPlot(plots, wisp);
      if (target) {
        wisp.targetPlotId = target.id;
        wisp.state = "seekPlot";
        return;
      }
      wisp.patrolAngle += dt * 0.85;
      const hoverX = 800 + Math.cos(wisp.patrolAngle) * 150;
      const hoverY = 470 + Math.sin(wisp.patrolAngle * 1.3) * 75 + Math.sin(wisp.bobPhase) * 5;
      moveToward(wisp, hoverX, hoverY, cfg.speed * 0.55, dt);

      const growing = findNearestGrowingPlot(plots, wisp);
      if (growing) growing.timer += dt * 0.35;
      return;
    }

    if (wisp.state === "seekPlot") {
      const plot = plots[wisp.targetPlotId];
      if (!plot || (plot.stage !== "ripe" && plot.stage !== "golden")) {
        wisp.targetPlotId = null;
        wisp.state = "patrol";
        return;
      }
      if (moveToward(wisp, plot.x, plot.y - 38, cfg.speed, dt)) {
        wisp.harvestTimer = cfg.harvestSec;
        wisp.state = "harvesting";
      }
      return;
    }

    if (wisp.state === "harvesting") {
      const plot = plots[wisp.targetPlotId];
      if (!plot || (plot.stage !== "ripe" && plot.stage !== "golden")) {
        wisp.targetPlotId = null;
        wisp.state = "patrol";
        return;
      }
      wisp.x = plot.x;
      wisp.y = plot.y - 42 + Math.sin(wisp.bobPhase * 1.8) * 4;
      wisp.harvestTimer -= dt;
      if (wisp.harvestTimer <= 0) {
        const wasGolden = plot.stage === "golden";
        const isGolden = wasGolden || Math.random() < cfg.goldenChance;
        const amount = isGolden ? 3 : 1;

        plot.stage = "empty";
        plot.timer = 0;
        plot.popAnim = 0.9;

        wisp.carrying = { amount: amount, isGolden: isGolden };
        wisp.targetPlotId = null;
        wisp.state = "returnChest";

        if (root.MagicAudio) root.MagicAudio.playLumiHarvest(isGolden);
        callbacks.spawnParticles(plot.x, plot.y - 22, isGolden ? 14 : 8, isGolden ? "#ffe45e" : "#8cffb3", 25, 85, 0.6, 4);
      }
      return;
    }

    if (wisp.state === "returnChest") {
      if (moveToward(wisp, chest.x, chest.y - 46, cfg.speed, dt)) {
        wisp.state = "deliver";
      }
      return;
    }

    if (wisp.state === "deliver") {
      const reward = wisp.carrying || { amount: 1, isGolden: false };
      wisp.carrying = null;
      player.carrots += reward.amount;
      if (reward.isGolden) player.goldenCount += 1;
      wisp.totalDelivered += reward.amount;
      chest.popAnim = 1;

      callbacks.spawnParticles(chest.x, chest.y - 36, reward.isGolden ? 16 : 10, reward.isGolden ? "#ffe45e" : "#ffb057", 25, 90, 0.65, 4.2);
      callbacks.spawnFloatingText(
        chest.x,
        chest.y - 74,
        reward.isGolden ? "+" + reward.amount + " Dourada! (Lumi)" : "+" + reward.amount + " (Lumi)",
        reward.isGolden ? "#ffe666" : "#a6ffcb",
        0.95
      );

      wisp.state = "patrol";
      if (callbacks.onDeliver) callbacks.onDeliver();
    }
  }

  root.HortaLumi = {
    createLumi: createLumi,
    getFsmLabel: getFsmLabel,
    updateLumi: updateLumi
  };
})(typeof globalThis !== "undefined" ? globalThis : window);
