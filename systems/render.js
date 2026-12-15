(function (root) {
  "use strict";

  function clamp(val, min, max) {
    return val < min ? min : val > max ? max : val;
  }

  function drawShadow(ctx, x, y, rx, ry, alpha) {
    ctx.save();
    ctx.fillStyle = "rgba(28, 18, 10, " + (alpha || 0.28) + ")";
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawSwayingImage(ctx, img, x, y, w, h, anchorY, shear) {
    ctx.save();
    ctx.translate(x, anchorY);
    ctx.transform(1, 0, shear, 1, 0, 0);
    ctx.drawImage(img, -w / 2, y - anchorY, w, h);
    ctx.restore();
  }

  function renderWorld(ctx, canvas, state, timeSec) {
    const images = state.images;
    const camera = state.camera;
    const player = state.player;
    const wisp = state.wisp;
    const plots = state.plots;
    const chest = state.chest;
    const mentor = state.mentor;
    const tent = state.tent;
    const merchant = state.merchant;
    const props = state.props;
    const worldState = state.world;
    const wind = worldState ? worldState.wind : { phase: timeSec, strength: 0.3, leaves: [] };
    const worldW = root.HortaCatalog.WORLD_W;
    const worldH = root.HortaCatalog.WORLD_H;

    const dpr = canvas.width / window.innerWidth;
    ctx.setTransform(
      dpr * camera.scale,
      0,
      0,
      dpr * camera.scale,
      -camera.x * dpr * camera.scale,
      -camera.y * dpr * camera.scale
    );

    if (images.bg && images.bg.complete) {
      ctx.drawImage(images.bg, 0, 0, worldW, worldH);
    }

    // Subtle animated water shimmer along bottom pond
    ctx.save();
    for (let i = 0; i < 8; i++) {
      const wx = 180 + i * 185 + Math.sin(timeSec * 1.1 + i) * 18;
      const wy = 785 + (i % 3) * 32;
      const alpha = 0.22 + 0.18 * Math.sin(timeSec * 2.4 + i * 1.7);
      ctx.fillStyle = "rgba(255, 255, 255, " + alpha.toFixed(2) + ")";
      ctx.beginPath();
      ctx.arc(wx, wy, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Soil plots
    for (let i = 0; i < plots.length; i++) {
      const p = plots[i];
      const spriteKey =
        p.stage === "empty" ? "cropEmpty" :
        p.stage === "sprout" ? "cropSprout" :
        p.stage === "ripe" ? "cropRipe" : "cropGolden";
      const img = images[spriteKey];

      if (state.nearestHarvestPlot && state.nearestHarvestPlot.id === p.id) {
        const pulse = 0.55 + 0.35 * Math.sin(timeSec * 6);
        ctx.save();
        ctx.strokeStyle = p.stage === "golden"
          ? "rgba(255, 232, 92, " + pulse.toFixed(2) + ")"
          : "rgba(116, 250, 158, " + pulse.toFixed(2) + ")";
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.ellipse(p.x, p.y - 6, 66, 46, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      if (img && img.complete) {
        const pop = Math.sin(p.popAnim * Math.PI) * 0.14;
        const dw = p.w * (1 + pop);
        const dh = p.h * (1 - pop * 0.65);
        const sway = (p.stage === "empty") ? 0 : Math.sin(wind.phase * 1.9 + p.id * 0.85) * 0.032 * wind.strength;
        if (sway !== 0) {
          drawSwayingImage(ctx, img, p.x, p.y + 42 - dh, dw, dh, p.y + 18, sway);
        } else {
          ctx.drawImage(img, p.x - dw / 2, p.y + 42 - dh, dw, dh);
        }
      }
    }

    // Expanding Arcane Spell Rings
    for (let i = 0; i < state.spellRings.length; i++) {
      const sr = state.spellRings[i];
      const t = sr.age / sr.duration;
      const r = sr.maxRadius * (0.18 + 0.82 * (1 - Math.pow(1 - t, 3)));
      const alpha = (1 - t) * 0.88;
      const isGust = sr.kind === "gust";
      const isStar = sr.kind === "starfall";

      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      const grad = ctx.createRadialGradient(sr.x, sr.y, r * 0.35, sr.x, sr.y, r);
      grad.addColorStop(0, isGust ? "rgba(110, 244, 255, 0)" : "rgba(100, 255, 168, 0)");
      grad.addColorStop(
        0.75,
        isGust
          ? "rgba(105, 240, 255, " + (alpha * 0.28).toFixed(2) + ")"
          : isStar
            ? "rgba(255, 224, 102, " + (alpha * 0.3).toFixed(2) + ")"
            : "rgba(100, 255, 168, " + (alpha * 0.25).toFixed(2) + ")"
      );
      grad.addColorStop(
        1,
        isGust
          ? "rgba(155, 255, 220, " + (alpha * 0.55).toFixed(2) + ")"
          : "rgba(255, 224, 102, " + (alpha * 0.55).toFixed(2) + ")"
      );
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(sr.x, sr.y, r, r * 0.72, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = isGust
        ? "rgba(130, 245, 255, " + alpha.toFixed(2) + ")"
        : isStar
          ? "rgba(255, 232, 120, " + alpha.toFixed(2) + ")"
          : "rgba(165, 255, 198, " + alpha.toFixed(2) + ")";
      ctx.lineWidth = 4;
      ctx.setLineDash(isGust ? [24, 10] : [18, 12]);
      ctx.lineDashOffset = -timeSec * (isGust ? 140 : 80);
      ctx.beginPath();
      ctx.ellipse(sr.x, sr.y, r, r * 0.72, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Active Starfall aura over the garden
    if (state.spells && state.spells.starfallTimer > 0) {
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      const sfAlpha = 0.14 + 0.06 * Math.sin(timeSec * 5);
      const sfGrad = ctx.createRadialGradient(800, 505, 40, 800, 505, 340);
      sfGrad.addColorStop(0, "rgba(255, 232, 120, " + sfAlpha.toFixed(2) + ")");
      sfGrad.addColorStop(0.65, "rgba(110, 228, 255, " + (sfAlpha * 0.6).toFixed(2) + ")");
      sfGrad.addColorStop(1, "rgba(110, 228, 255, 0)");
      ctx.fillStyle = sfGrad;
      ctx.beginPath();
      ctx.ellipse(800, 505, 340, 210, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Move target indicator
    if (player.moveTarget) {
      const pulse = 0.4 + 0.35 * Math.sin(timeSec * 8);
      ctx.save();
      ctx.strokeStyle = "rgba(255, 232, 130, " + pulse.toFixed(2) + ")";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(player.moveTarget.x, player.moveTarget.y, 18, 11, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Y-Sorted Entities
    const drawList = [];

    for (let i = 0; i < props.length; i++) {
      const pr = props[i];
      drawList.push({
        sortY: pr.y,
        draw: function () {
          drawShadow(ctx, pr.x, pr.y - 4, pr.type === "propTree" ? 56 : 30, pr.type === "propTree" ? 22 : 12, 0.26);
          const img = images[pr.type];
          if (img && img.complete) {
            if (pr.type === "propTree") {
              const treeShear = Math.sin(wind.phase * 1.4 + pr.x * 0.01) * 0.036 * wind.strength;
              drawSwayingImage(ctx, img, pr.x, pr.y - pr.h + 10, pr.w, pr.h, pr.y, treeShear);
            } else {
              ctx.drawImage(img, pr.x - pr.w / 2, pr.y - pr.h + 10, pr.w, pr.h);
            }
          }
          if (pr.glow) {
            ctx.save();
            ctx.globalCompositeOperation = "lighter";
            const gAlpha = 0.22 + 0.06 * Math.sin(timeSec * 3.5 + pr.x);
            const g = ctx.createRadialGradient(pr.x, pr.y - 68, 4, pr.x, pr.y - 68, 62);
            g.addColorStop(0, "rgba(255, 224, 130, " + gAlpha.toFixed(2) + ")");
            g.addColorStop(1, "rgba(255, 190, 80, 0)");
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(pr.x, pr.y - 68, 62, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
        }
      });
    }

    if (tent) {
      drawList.push({
        sortY: tent.y,
        draw: function () {
          drawShadow(ctx, tent.x, tent.y - 4, 86, 28, 0.28);
          const img = images.propShopTent;
          if (img && img.complete) {
            const tentShear = Math.sin(wind.phase * 1.2) * 0.012 * wind.strength;
            drawSwayingImage(ctx, img, tent.x, tent.y - tent.h + 18, tent.w, tent.h, tent.y, tentShear);
          }
          ctx.save();
          ctx.globalCompositeOperation = "lighter";
          const lAlpha = 0.24 + 0.07 * Math.sin(timeSec * 3.5);
          const lg = ctx.createRadialGradient(tent.x + 82, tent.y - 98, 4, tent.x + 82, tent.y - 98, 56);
          lg.addColorStop(0, "rgba(255, 224, 130, " + lAlpha.toFixed(2) + ")");
          lg.addColorStop(1, "rgba(255, 190, 80, 0)");
          ctx.fillStyle = lg;
          ctx.beginPath();
          ctx.arc(tent.x + 82, tent.y - 98, 56, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();

          if (Math.hypot(player.x - tent.x, player.y - tent.y) <= 165) {
            const py = tent.y - 178 + Math.sin(timeSec * 4.5) * 3;
            ctx.save();
            ctx.fillStyle = "rgba(15, 30, 52, 0.92)";
            ctx.strokeStyle = "#ffe07d";
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.roundRect(tent.x - 42, py - 14, 84, 24, 9);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = "#fff5d4";
            ctx.font = "bold 11px 'Trebuchet MS', sans-serif";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText("[T] Tenda", tent.x, py - 2);
            ctx.restore();
          }
        }
      });
    }

    if (merchant) {
      drawList.push({
        sortY: merchant.y,
        draw: function () {
          const bob = Math.sin(timeSec * 2.5 + 1.1) * 1.6;
          drawShadow(ctx, merchant.x, merchant.y - 2, 24, 10, 0.28);
          const img = images.npcMerchant;
          if (img && img.complete) {
            ctx.drawImage(img, merchant.x - merchant.w / 2, merchant.y - merchant.h + 8 + bob, merchant.w, merchant.h);
          }
        }
      });
    }

    if (worldState && Array.isArray(worldState.bunnies)) {
      for (let i = 0; i < worldState.bunnies.length; i++) {
        (function (bunny) {
          drawList.push({
            sortY: bunny.y,
            draw: function () {
              const hopY = bunny.state === "hop" ? -Math.abs(Math.sin(bunny.hopPhase)) * 11 : -Math.abs(Math.sin(bunny.hopPhase)) * 6;
              drawShadow(ctx, bunny.x, bunny.y - 2, 18, 8, 0.26);
              const img = images.animalBunny;
              if (img && img.complete) {
                ctx.save();
                ctx.translate(bunny.x, bunny.y + 6 + hopY);
                ctx.scale(bunny.facing, 1);
                ctx.drawImage(img, -34, -64, 68, 68);
                ctx.restore();
              }
              if (bunny.petCooldown <= 0 && Math.hypot(player.x - bunny.x, player.y - bunny.y) <= 115) {
                const hy = bunny.y - 68 + Math.sin(timeSec * 5) * 3;
                ctx.save();
                ctx.fillStyle = "rgba(15, 30, 52, 0.88)";
                ctx.strokeStyle = "#ffb8c6";
                ctx.lineWidth = 1.5;
                ctx.beginPath();
                ctx.roundRect(bunny.x - 16, hy - 11, 32, 20, 8);
                ctx.fill();
                ctx.stroke();
                ctx.fillStyle = "#ffd1dc";
                ctx.font = "bold 12px 'Trebuchet MS', sans-serif";
                ctx.textAlign = "center";
                ctx.textBaseline = "middle";
                ctx.fillText("♥", bunny.x, hy - 1);
                ctx.restore();
              }
            }
          });
        })(worldState.bunnies[i]);
      }
    }

    if (worldState && worldState.event && Array.isArray(worldState.event.starShards)) {
      for (let i = 0; i < worldState.event.starShards.length; i++) {
        (function (shard) {
          drawList.push({
            sortY: shard.y,
            draw: function () {
              const bob = Math.sin(shard.bobPhase) * 5;
              ctx.save();
              ctx.globalCompositeOperation = "lighter";
              const g = ctx.createRadialGradient(shard.x, shard.y - 18 + bob, 2, shard.x, shard.y - 18 + bob, 36);
              g.addColorStop(0, "rgba(255, 236, 130, 0.6)");
              g.addColorStop(1, "rgba(110, 235, 255, 0)");
              ctx.fillStyle = g;
              ctx.beginPath();
              ctx.arc(shard.x, shard.y - 18 + bob, 36, 0, Math.PI * 2);
              ctx.fill();
              ctx.restore();

              drawShadow(ctx, shard.x, shard.y, 18, 7, 0.25);
              const img = images.propStarShard;
              if (img && img.complete) {
                ctx.drawImage(img, shard.x - 27, shard.y - 46 + bob, 54, 54);
              }
            }
          });
        })(worldState.event.starShards[i]);
      }
    }

    drawList.push({
      sortY: mentor.y,
      draw: function () {
        const bob = Math.sin(timeSec * 2.2) * 1.8;
        drawShadow(ctx, mentor.x, mentor.y - 2, 26, 11, 0.3);
        const img = images.mentorIdle;
        if (img && img.complete) {
          ctx.drawImage(img, mentor.x - mentor.w / 2, mentor.y - mentor.h + 8 + bob, mentor.w, mentor.h);
        }
      }
    });

    drawList.push({
      sortY: chest.y,
      draw: function () {
        drawShadow(ctx, chest.x, chest.y - 2, 34, 14, 0.28);
        const img = (wisp.totalDelivered > 0 || player.carrots >= 5) ? images.chestFull : images.chestEmpty;
        if (img && img.complete) {
          const pop = Math.sin(chest.popAnim * Math.PI) * 0.14;
          const dw = chest.w * (1 + pop);
          const dh = chest.h * (1 - pop * 0.65);
          ctx.drawImage(img, chest.x - dw / 2, chest.y + 10 - dh, dw, dh);
        }
        if (root.MagicStorage && wisp.level < 5) {
          const nextCfg = root.MagicStorage.getLumiConfig(wisp.level + 1);
          if (player.carrots >= nextCfg.cost) {
            const py = chest.y - 82 + Math.sin(timeSec * 4.5) * 3;
            ctx.save();
            ctx.fillStyle = "rgba(15, 30, 52, 0.92)";
            ctx.strokeStyle = "#8dffb8";
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.roundRect(chest.x - 42, py - 14, 84, 24, 9);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = "#b8ffd4";
            ctx.font = "bold 11px 'Trebuchet MS', sans-serif";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText(wisp.level === 0 ? "✦ [L] Lumi" : "⬆ [L] Nv." + nextCfg.level, chest.x, py - 2);
            ctx.restore();
          }
        }
      }
    });

    drawList.push({
      sortY: player.y,
      draw: function () {
        const moving = Math.hypot(player.vx, player.vy) > 12;
        let frame = images.heroIdle;
        let hopY = 0;
        let breathScale = 1;

        if (player.castTimer > 0) {
          frame = images.heroCast;
          hopY = -Math.sin((player.castTimer / 0.5) * Math.PI) * 5;
        } else if (moving) {
          const stepIdx = Math.floor(player.walkPhase) % 2;
          frame = stepIdx === 0 ? images.heroWalk1 : images.heroWalk2;
          hopY = -Math.abs(Math.sin(player.walkPhase * Math.PI * 0.5)) * 4;
        } else {
          breathScale = 1 + Math.sin(timeSec * 3.2) * 0.015;
        }

        drawShadow(ctx, player.x, player.y - 2, 24, 10, 0.32);

        if (frame && frame.complete) {
          ctx.save();
          ctx.translate(player.x, player.y + 8 + hopY);
          ctx.scale(player.facing, breathScale);
          ctx.drawImage(frame, -player.w / 2, -player.h, player.w, player.h);
          ctx.restore();
        }
      }
    });

    drawList.sort(function (a, b) { return a.sortY - b.sortY; });
    for (let i = 0; i < drawList.length; i++) {
      drawList[i].draw();
    }

    // Lumi (Wisp or Evolved Garden Helper)
    if (wisp.state === "harvesting" && wisp.targetPlotId !== null) {
      const tp = plots[wisp.targetPlotId];
      if (tp) {
        ctx.save();
        ctx.strokeStyle = "rgba(148, 255, 198, " + (0.45 + 0.35 * Math.sin(timeSec * 9)).toFixed(2) + ")";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(tp.x, tp.y - 6, 54, 36, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }

    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const wispRadius = wisp.level >= 1 ? 42 : 34;
    const wispGlow = ctx.createRadialGradient(wisp.x, wisp.y, 2, wisp.x, wisp.y, wispRadius);
    wispGlow.addColorStop(0, wisp.level >= 1 ? "rgba(180, 255, 214, 0.48)" : "rgba(255, 244, 158, 0.45)");
    wispGlow.addColorStop(1, "rgba(130, 245, 210, 0)");
    ctx.fillStyle = wispGlow;
    ctx.beginPath();
    ctx.arc(wisp.x, wisp.y, wispRadius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    const lumiImg = wisp.level >= 1
      ? (wisp.carrying ? images.lumiCarry : images.lumiEvolved)
      : images.propWisp;
    const lumiSize = wisp.level >= 1 ? 68 : 56;
    if (lumiImg && lumiImg.complete) {
      ctx.save();
      ctx.translate(wisp.x, wisp.y);
      if (wisp.level >= 1) ctx.scale(wisp.facing, 1);
      ctx.drawImage(lumiImg, -lumiSize / 2, -lumiSize / 2, lumiSize, lumiSize);
      ctx.restore();
    }

    // Floating [E] prompt
    if (state.nearestHarvestPlot) {
      const np = state.nearestHarvestPlot;
      const py = np.y - 78 + Math.sin(timeSec * 5) * 3;
      ctx.save();
      ctx.fillStyle = "rgba(15, 30, 52, 0.92)";
      ctx.strokeStyle = "#ffe07d";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(np.x - 36, py - 15, 72, 26, 9);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#fff5d4";
      ctx.font = "bold 12px 'Trebuchet MS', sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("[E] Colher", np.x, py - 2);
      ctx.restore();
    }

    // Ambient motes + burst particles
    ctx.save();
    for (let i = 0; i < state.ambientMotes.length; i++) {
      const m = state.ambientMotes[i];
      const mx = m.x + Math.sin(timeSec * 0.4 + m.phase) * 14;
      const my = m.y + Math.cos(timeSec * 0.35 + m.phase) * 10;
      const alpha = 0.25 + 0.25 * Math.sin(timeSec * 1.8 + m.phase);
      ctx.fillStyle = "rgba(255, 246, 186, " + alpha.toFixed(2) + ")";
      ctx.beginPath();
      ctx.arc(mx, my, m.r, 0, Math.PI * 2);
      ctx.fill();
    }
    for (let i = 0; i < state.particles.length; i++) {
      const pt = state.particles[i];
      const alpha = clamp(pt.life / pt.maxLife, 0, 1);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size * (0.4 + 0.6 * alpha), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Butterflies & Global Wind Leaves
    if (worldState && Array.isArray(worldState.butterflies)) {
      ctx.save();
      for (let i = 0; i < worldState.butterflies.length; i++) {
        const bf = worldState.butterflies[i];
        const wing = 3 + Math.abs(Math.sin(timeSec * 14 + bf.phase)) * 4.5;
        ctx.fillStyle = bf.color;
        ctx.globalAlpha = 0.85;
        ctx.beginPath();
        ctx.ellipse(bf.x - 3, bf.y, wing, 3.2, -0.35, 0, Math.PI * 2);
        ctx.ellipse(bf.x + 3, bf.y, wing, 3.2, 0.35, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    if (wind && Array.isArray(wind.leaves)) {
      const isGoldenWind = worldState && worldState.event && worldState.event.active === "golden_breeze";
      ctx.save();
      for (let i = 0; i < wind.leaves.length; i++) {
        const lf = wind.leaves[i];
        ctx.save();
        ctx.translate(lf.x, lf.y);
        ctx.rotate(lf.rot);
        ctx.globalAlpha = isGoldenWind ? 0.78 : 0.55;
        ctx.fillStyle = isGoldenWind ? "#ffe26a" : (i % 3 === 0 ? "#ffd88a" : "#92eba3");
        ctx.beginPath();
        ctx.ellipse(0, 0, lf.size, lf.size * 0.48, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    }

    // Event atmospheric tint
    if (worldState && worldState.event && worldState.event.active) {
      const evId = worldState.event.active;
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      if (evId === "golden_breeze") {
        ctx.fillStyle = "rgba(255, 212, 96, 0.08)";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      } else if (evId === "meteor_shower") {
        ctx.fillStyle = "rgba(22, 34, 82, 0.14)";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      } else if (evId === "firefly_festival") {
        ctx.fillStyle = "rgba(130, 255, 175, 0.06)";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }
      ctx.restore();
    }

    // Floating texts
    ctx.save();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (let i = 0; i < state.floatingTexts.length; i++) {
      const ft = state.floatingTexts[i];
      const alpha = clamp(ft.life / ft.maxLife, 0, 1);
      ctx.globalAlpha = alpha;
      ctx.font = "800 " + Math.round(16 * ft.scale) + "px 'Trebuchet MS', sans-serif";
      ctx.lineWidth = 4;
      ctx.strokeStyle = "rgba(20, 12, 6, 0.9)";
      ctx.strokeText(ft.text, ft.x, ft.y);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
    }
    ctx.restore();
  }

  root.HortaRender = {
    renderWorld: renderWorld
  };
})(typeof globalThis !== "undefined" ? globalThis : window);
