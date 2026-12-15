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

  function renderWorld(ctx, canvas, state, timeSec) {
    const images = state.images;
    const camera = state.camera;
    const player = state.player;
    const wisp = state.wisp;
    const plots = state.plots;
    const chest = state.chest;
    const mentor = state.mentor;
    const props = state.props;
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
        ctx.drawImage(img, p.x - dw / 2, p.y + 42 - dh, dw, dh);
      }
    }

    // Expanding Arcane Bloom Spell Rings
    for (let i = 0; i < state.spellRings.length; i++) {
      const sr = state.spellRings[i];
      const t = sr.age / sr.duration;
      const r = sr.maxRadius * (0.18 + 0.82 * (1 - Math.pow(1 - t, 3)));
      const alpha = (1 - t) * 0.88;

      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      const grad = ctx.createRadialGradient(sr.x, sr.y, r * 0.35, sr.x, sr.y, r);
      grad.addColorStop(0, "rgba(100, 255, 168, 0)");
      grad.addColorStop(0.75, "rgba(100, 255, 168, " + (alpha * 0.25).toFixed(2) + ")");
      grad.addColorStop(1, "rgba(255, 224, 102, " + (alpha * 0.55).toFixed(2) + ")");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(sr.x, sr.y, r, r * 0.72, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = "rgba(165, 255, 198, " + alpha.toFixed(2) + ")";
      ctx.lineWidth = 4;
      ctx.setLineDash([18, 12]);
      ctx.lineDashOffset = -timeSec * 80;
      ctx.beginPath();
      ctx.ellipse(sr.x, sr.y, r, r * 0.72, 0, 0, Math.PI * 2);
      ctx.stroke();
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
            ctx.drawImage(img, pr.x - pr.w / 2, pr.y - pr.h + 10, pr.w, pr.h);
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
