(function () {
  "use strict";

  const WORLD_W = 1600;
  const WORLD_H = 900;

  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");

  // HUD DOM refs
  const dom = {
    vigorFill: document.getElementById("vigor-fill"),
    vigorText: document.getElementById("vigor-text"),
    manaFill: document.getElementById("mana-fill"),
    manaText: document.getElementById("mana-text"),
    levelBadge: document.getElementById("level-badge"),
    carrotCount: document.getElementById("carrot-count"),
    comboPill: document.getElementById("combo-pill"),
    comboCount: document.getElementById("combo-count"),
    questCard: document.getElementById("quest-card"),
    questText: document.getElementById("quest-text"),
    questProgress: document.getElementById("quest-progress"),
    lessonStagePill: document.getElementById("lesson-stage-pill"),
    mentorToast: document.getElementById("mentor-toast"),
    mentorLine: document.getElementById("mentor-line"),
    btnToggleToast: document.getElementById("btn-toggle-toast"),
    btnReopenToast: document.getElementById("btn-reopen-toast"),
    btnHarvest: document.getElementById("btn-harvest"),
    btnSpell: document.getElementById("btn-spell"),
    spellSweep: document.getElementById("spell-cooldown-sweep"),
    btnMute: document.getElementById("btn-mute"),
    btnHelp: document.getElementById("btn-help"),
    btnCloseHelp: document.getElementById("btn-close-help"),
    helpPopover: document.getElementById("help-popover")
  };

  // Asset manifest
  const ASSET_PATHS = {
    bg: "assets/map-bg.png",
    heroIdle: "assets/hero_idle.png",
    heroWalk1: "assets/hero_walk1.png",
    heroWalk2: "assets/hero_walk2.png",
    heroCast: "assets/hero_cast.png",
    mentorIdle: "assets/mentor_idle.png",
    cropEmpty: "assets/crop_empty.png",
    cropSprout: "assets/crop_sprout.png",
    cropRipe: "assets/crop_ripe.png",
    cropGolden: "assets/crop_golden.png",
    propTree: "assets/prop_tree.png",
    propPillar: "assets/prop_pillar.png",
    propLantern: "assets/prop_lantern.png",
    propWisp: "assets/prop_wisp.png"
  };

  const images = {};
  let assetsReady = false;

  function loadAllAssets(callback) {
    const keys = Object.keys(ASSET_PATHS);
    let loaded = 0;
    for (let i = 0; i < keys.length; i++) {
      const key = keys[i];
      const img = new Image();
      img.onload = img.onerror = function () {
        loaded++;
        if (loaded === keys.length) {
          assetsReady = true;
          callback();
        }
      };
      img.src = ASSET_PATHS[key];
      images[key] = img;
    }
  }

  // World scenery props (framing the central open garden clearing)
  const props = [
    // Autumn Academy Trees
    { type: "propTree", x: 175, y: 315, w: 235, h: 235, radius: 26 },
    { type: "propTree", x: 215, y: 635, w: 225, h: 225, radius: 26 },
    { type: "propTree", x: 1425, y: 305, w: 235, h: 235, radius: 26 },
    { type: "propTree", x: 1380, y: 625, w: 225, h: 225, radius: 26 },
    { type: "propTree", x: 405, y: 205, w: 205, h: 205, radius: 24 },
    { type: "propTree", x: 1195, y: 205, w: 205, h: 205, radius: 24 },
    // Ancient Academy Rune Pillars
    { type: "propPillar", x: 525, y: 225, w: 130, h: 130, radius: 20 },
    { type: "propPillar", x: 1075, y: 225, w: 130, h: 130, radius: 20 },
    { type: "propPillar", x: 1475, y: 475, w: 125, h: 125, radius: 20 },
    // Brass Magic Lanterns (animated warm glow)
    { type: "propLantern", x: 675, y: 232, w: 88, h: 108, radius: 14, glow: true },
    { type: "propLantern", x: 925, y: 232, w: 88, h: 108, radius: 14, glow: true },
    { type: "propLantern", x: 370, y: 520, w: 88, h: 108, radius: 14, glow: true },
    { type: "propLantern", x: 1230, y: 520, w: 88, h: 108, radius: 14, glow: true }
  ];

  // Mestra Flora (Botany Professor) standing at the top garden archway
  const mentor = {
    x: 800,
    y: 252,
    w: 152,
    h: 152,
    radius: 22
  };

  // 12 Magical Soil Plots (4x3 grid in the sunlit central clearing)
  const plots = [];
  const PLOT_COLS = [575, 725, 875, 1025];
  const PLOT_ROWS = [405, 510, 615];
  const INITIAL_STAGES = [
    "ripe", "sprout", "empty", "ripe",
    "sprout", "ripe", "sprout", "empty",
    "empty", "sprout", "ripe", "empty"
  ];
  const STAGE_DURATION = 4.5; // seconds from empty->sprout and sprout->ripe

  for (let r = 0; r < PLOT_ROWS.length; r++) {
    for (let c = 0; c < PLOT_COLS.length; c++) {
      const idx = r * PLOT_COLS.length + c;
      plots.push({
        id: idx,
        x: PLOT_COLS[c],
        y: PLOT_ROWS[r],
        w: 148,
        h: 148,
        stage: INITIAL_STAGES[idx],
        timer: (idx % 3) * 1.1,
        popAnim: 0 // 0..1 squash-and-stretch impulse
      });
    }
  }

  // Player state (Léo)
  const player = {
    x: 800,
    y: 345,
    vx: 0,
    vy: 0,
    speed: 255,
    facing: 1, // 1 = right, -1 = left
    radius: 18,
    w: 132,
    h: 132,
    walkPhase: 0,
    stepTimer: 0,
    castTimer: 0,
    mana: 100,
    maxMana: 100,
    vigor: 100,
    maxVigor: 100,
    carrots: 0,
    goldenCount: 0,
    spellsCast: 0,
    combo: 0,
    comboTimer: 0,
    moveTarget: null, // { x, y, harvestPlotId }
    spellCooldown: 0,
    maxSpellCooldown: 2.5
  };

  // Lumi the Fairy Wisp companion
  const wisp = {
    x: player.x - 42,
    y: player.y - 46,
    bobPhase: 0,
    sparkleTimer: 0
  };

  // Camera
  const camera = {
    x: 200,
    y: 90,
    viewW: 1200,
    viewH: 675,
    scale: 1
  };

  // Magic School Lesson Progression
  const LESSONS = [
    {
      title: "Colha 3 Cenouras Arcanas maduras",
      target: 3,
      getProgress: function () { return Math.min(3, player.carrots); },
      mentorLine: "Bem-vindo à <strong>Horta Infinita</strong>, Léo! Aproxime-se de uma cenoura madura e aperte <strong>E</strong> (ou clique nela) para colher."
    },
    {
      title: "Conjure Pulso de Florescimento [Q] perto dos canteiros",
      target: 1,
      getProgress: function () { return Math.min(1, player.spellsCast); },
      mentorLine: "Excelente! Cada colheita devolve Mana. Agora aperte <strong>Q</strong> perto dos canteiros para conjurar <em>Pulso de Florescimento</em>!"
    },
    {
      title: "Colha 1 Cenoura Dourada Encantada",
      target: 1,
      getProgress: function () { return Math.min(1, player.goldenCount); },
      mentorLine: "Magnífico! Sua magia encantou cenouras maduras em <strong>Cenouras Douradas</strong> (+3). Colha uma para concluir a aula!"
    }
  ];

  let lessonIndex = 0;
  let lessonMastered = false;

  // Visual effects pools
  const spellRings = [];
  const particles = [];
  const floatingTexts = [];
  const ambientMotes = [];

  for (let i = 0; i < 28; i++) {
    ambientMotes.push({
      x: 120 + Math.random() * (WORLD_W - 240),
      y: 160 + Math.random() * (WORLD_H - 310),
      r: 1.5 + Math.random() * 2.2,
      phase: Math.random() * Math.PI * 2,
      speed: 8 + Math.random() * 14
    });
  }

  // Input state
  const keys = Object.create(null);
  let nearestHarvestPlot = null;

  function spawnParticles(x, y, count, color, speedMin, speedMax, life, sizeBase) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = speedMin + Math.random() * (speedMax - speedMin);
      particles.push({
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
    floatingTexts.push({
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

  function findNearestHarvestPlot(maxDist) {
    let best = null;
    let bestD2 = maxDist * maxDist;
    for (let i = 0; i < plots.length; i++) {
      const p = plots[i];
      if (p.stage !== "ripe" && p.stage !== "golden") continue;
      const dx = p.x - player.x;
      const dy = p.y - player.y;
      const d2 = dx * dx + dy * dy;
      if (d2 <= bestD2) {
        bestD2 = d2;
        best = p;
      }
    }
    return best;
  }

  function harvestPlot(plot) {
    if (!plot || (plot.stage !== "ripe" && plot.stage !== "golden")) return false;

    const isGolden = plot.stage === "golden";
    const gain = isGolden ? 3 : 1;

    plot.stage = "empty";
    plot.timer = 0;
    plot.popAnim = 1;

    player.facing = plot.x >= player.x ? 1 : -1;
    player.castTimer = 0.36;
    player.carrots += gain;
    if (isGolden) player.goldenCount += 1;

    player.mana = Math.min(player.maxMana, player.mana + (isGolden ? 20 : 12));
    player.combo += 1;
    player.comboTimer = 5.0;

    if (window.MagicAudio) window.MagicAudio.playHarvest(isGolden);

    spawnParticles(
      plot.x,
      plot.y - 26,
      isGolden ? 20 : 12,
      isGolden ? "#ffe45e" : "#ff9b3d",
      35,
      115,
      0.75,
      isGolden ? 5.5 : 4.2
    );
    spawnParticles(plot.x, plot.y - 28, 6, "#7af59b", 20, 70, 0.55, 3.5);
    spawnFloatingText(
      plot.x,
      plot.y - 54,
      isGolden ? "+" + gain + " Cenoura Dourada!" : "+1 Cenoura Arcana",
      isGolden ? "#ffe666" : "#fff1b8",
      isGolden ? 1.15 : 1.0
    );

    checkLessonProgress();
    updateHud();
    return true;
  }

  function tryHarvest() {
    if (window.MagicAudio) window.MagicAudio.unlock();
    const target = findNearestHarvestPlot(118);
    if (!target) {
      spawnFloatingText(player.x, player.y - 76, "Aproxime-se de uma cenoura madura!", "#ffd29d", 0.9);
      return false;
    }
    return harvestPlot(target);
  }

  function castBloomSpell() {
    if (window.MagicAudio) window.MagicAudio.unlock();

    if (player.spellCooldown > 0) {
      spawnFloatingText(player.x, player.y - 78, "Magia recarregando...", "#9ee7ff", 0.9);
      return false;
    }

    const COST = 30;
    if (player.mana < COST) {
      if (window.MagicAudio) window.MagicAudio.playError();
      spawnFloatingText(player.x, player.y - 78, "Mana insuficiente! Colha cenouras.", "#ff8f99", 0.95);
      return false;
    }

    player.mana -= COST;
    player.spellCooldown = player.maxSpellCooldown;
    player.castTimer = 0.5;
    player.spellsCast += 1;

    const RADIUS = 250;
    spellRings.push({
      x: player.x,
      y: player.y - 8,
      maxRadius: RADIUS,
      age: 0,
      duration: 0.85
    });

    if (window.MagicAudio) window.MagicAudio.playBloomSpell();

    spawnParticles(player.x, player.y - 28, 22, "#6ef7a7", 50, 185, 0.85, 4.8);
    spawnParticles(player.x, player.y - 28, 14, "#ffe66d", 40, 150, 0.85, 4.2);

    let upgradedCount = 0;
    for (let i = 0; i < plots.length; i++) {
      const p = plots[i];
      const dx = p.x - player.x;
      const dy = p.y - player.y;
      if (dx * dx + dy * dy <= RADIUS * RADIUS) {
        if (p.stage === "empty" || p.stage === "sprout") {
          p.stage = "ripe";
          p.timer = 0;
          p.popAnim = 1;
          upgradedCount++;
          spawnParticles(p.x, p.y - 20, 10, "#6ef7a7", 25, 85, 0.65, 4);
        } else if (p.stage === "ripe") {
          p.stage = "golden";
          p.timer = 0;
          p.popAnim = 1;
          upgradedCount++;
          spawnParticles(p.x, p.y - 24, 14, "#ffe45e", 30, 100, 0.75, 4.8);
        }
      }
    }

    if (upgradedCount > 0) {
      spawnFloatingText(player.x, player.y - 86, "Pulso de Florescimento! (" + upgradedCount + ")", "#8affb8", 1.1);
    } else {
      spawnFloatingText(player.x, player.y - 86, "Pulso de Florescimento!", "#8affb8", 1.0);
    }

    checkLessonProgress();
    updateHud();
    return true;
  }

  function checkLessonProgress() {
    if (lessonMastered) return;
    const current = LESSONS[lessonIndex];
    if (current.getProgress() >= current.target) {
      if (lessonIndex < LESSONS.length - 1) {
        lessonIndex += 1;
        if (window.MagicAudio) window.MagicAudio.playLessonComplete();
        spawnFloatingText(mentor.x, mentor.y - 95, "Nova Lição!", "#9ff7b9", 1.15);
      } else {
        lessonMastered = true;
        if (window.MagicAudio) window.MagicAudio.playLessonComplete();
        spawnParticles(player.x, player.y - 36, 32, "#ffe566", 70, 210, 1.15, 5.5);
        spawnFloatingText(player.x, player.y - 98, "Aula Concluída! Horta Infinita!", "#ffe666", 1.25);
        dom.levelBadge.textContent = "Nv. 2";
      }
    }
  }

  function updateHud() {
    dom.vigorFill.style.width = Math.round((player.vigor / player.maxVigor) * 100) + "%";
    dom.vigorText.textContent = Math.round(player.vigor) + " / " + player.maxVigor;

    dom.manaFill.style.width = Math.round((player.mana / player.maxMana) * 100) + "%";
    dom.manaText.textContent = Math.round(player.mana) + " / " + player.maxMana;

    dom.carrotCount.textContent = String(player.carrots);

    if (player.combo >= 2) {
      dom.comboPill.classList.remove("hidden");
      dom.comboCount.textContent = player.combo + "x";
    } else {
      dom.comboPill.classList.add("hidden");
    }

    if (lessonMastered) {
      dom.questCard.classList.add("completed");
      dom.questText.textContent = "Prática Livre: Colha e encante cenouras infinitamente!";
      dom.questProgress.textContent = player.carrots + " ★";
      dom.lessonStagePill.textContent = "Graduado!";
      dom.mentorLine.innerHTML =
        "Parabéns, Léo! Você dominou a base da <strong>Horta Infinita</strong>. Continue colhendo e combinando magia para elevar seu combo!";
    } else {
      const lesson = LESSONS[lessonIndex];
      dom.questCard.classList.remove("completed");
      dom.questText.textContent = lesson.title;
      dom.questProgress.textContent = lesson.getProgress() + " / " + lesson.target;
      dom.lessonStagePill.textContent = "Lição " + (lessonIndex + 1) + "/3";
      dom.mentorLine.innerHTML = lesson.mentorLine;
    }

    // Action button highlights
    if (nearestHarvestPlot) {
      dom.btnHarvest.classList.add("ready-glow");
    } else {
      dom.btnHarvest.classList.remove("ready-glow");
    }

    const spellReady = player.spellCooldown <= 0 && player.mana >= 30;
    dom.btnSpell.classList.toggle("spell-ready", spellReady);
    dom.btnSpell.classList.toggle("disabled", !spellReady);
    if (player.spellCooldown > 0) {
      const pct = player.spellCooldown / player.maxSpellCooldown;
      dom.spellSweep.style.opacity = "1";
      dom.spellSweep.style.clipPath = "inset(" + Math.round((1 - pct) * 100) + "% 0 0 0)";
    } else {
      dom.spellSweep.style.opacity = "0";
    }
  }

  // Canvas Resize & Coordinate Transform
  function resizeCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth;
    const h = window.innerHeight;
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);

    // Guarantee viewW <= WORLD_W and viewH <= WORLD_H for any aspect ratio
    const scale = Math.max(w / WORLD_W, h / WORLD_H, Math.min(w / 1220, h / 686));
    camera.scale = scale;
    camera.viewW = w / scale;
    camera.viewH = h / scale;
  }

  function screenToWorld(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    return {
      x: camera.x + sx / camera.scale,
      y: camera.y + sy / camera.scale
    };
  }

  function clamp(val, min, max) {
    return val < min ? min : val > max ? max : val;
  }

  function resolveCollisions() {
    // Walkable courtyard bounds (keeps Léo out of top stairs edge & bottom pond water)
    player.x = clamp(player.x, 95, WORLD_W - 95);
    player.y = clamp(player.y, 225, 708);

    // Gentle circle push-out from props & Mestra Flora
    const obstacles = props.concat([mentor]);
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
    // Passive Mana regeneration (+4 / sec)
    if (player.mana < player.maxMana) {
      player.mana = Math.min(player.maxMana, player.mana + 4 * dt);
    }

    if (player.spellCooldown > 0) {
      player.spellCooldown = Math.max(0, player.spellCooldown - dt);
    }

    if (player.castTimer > 0) {
      player.castTimer = Math.max(0, player.castTimer - dt);
    }

    if (player.comboTimer > 0) {
      player.comboTimer -= dt;
      if (player.comboTimer <= 0) {
        player.combo = 0;
      }
    }

    // Keyboard movement vector
    let ix = 0;
    let iy = 0;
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
        player.moveTarget = null;
        if (targetPlotId !== null && targetPlotId !== undefined) {
          harvestPlot(plots[targetPlotId]);
        }
      } else {
        ix = dx / dist;
        iy = dy / dist;
      }
    }

    player.vx = ix * player.speed;
    player.vy = iy * player.speed;

    if (Math.abs(player.vx) > 4) {
      player.facing = player.vx > 0 ? 1 : -1;
    }

    player.x += player.vx * dt;
    player.y += player.vy * dt;
    resolveCollisions();

    const moving = Math.hypot(player.vx, player.vy) > 12;
    if (moving) {
      player.walkPhase += dt * 11;
      player.stepTimer -= dt;
      if (player.stepTimer <= 0) {
        player.stepTimer = 0.28;
        if (window.MagicAudio) window.MagicAudio.playStep();
        particles.push({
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

    // Lumi Wisp smooth follow
    wisp.bobPhase += dt * 3.1;
    const goalWX = player.x - player.facing * 46;
    const goalWY = player.y - 54 + Math.sin(wisp.bobPhase) * 7;
    wisp.x += (goalWX - wisp.x) * Math.min(1, dt * 4.2);
    wisp.y += (goalWY - wisp.y) * Math.min(1, dt * 4.2);

    wisp.sparkleTimer -= dt;
    if (wisp.sparkleTimer <= 0) {
      wisp.sparkleTimer = 0.28;
      particles.push({
        x: wisp.x + (Math.random() - 0.5) * 14,
        y: wisp.y + (Math.random() - 0.5) * 12,
        vx: (Math.random() - 0.5) * 10,
        vy: -15 - Math.random() * 12,
        life: 0.55,
        maxLife: 0.55,
        size: 2.5,
        color: "#fff09e",
        gravity: -8
      });
    }

    // Update Soil Plots (infinite regrowth loop)
    for (let i = 0; i < plots.length; i++) {
      const p = plots[i];
      if (p.popAnim > 0) {
        p.popAnim = Math.max(0, p.popAnim - dt * 3.5);
      }
      if (p.stage === "empty") {
        p.timer += dt;
        if (p.timer >= STAGE_DURATION) {
          p.timer = 0;
          p.stage = "sprout";
          p.popAnim = 0.7;
        }
      } else if (p.stage === "sprout") {
        p.timer += dt;
        if (p.timer >= STAGE_DURATION) {
          p.timer = 0;
          p.stage = "ripe";
          p.popAnim = 0.85;
          spawnParticles(p.x, p.y - 18, 6, "#86f7a9", 18, 52, 0.5, 3.2);
        }
      }
    }

    nearestHarvestPlot = findNearestHarvestPlot(118);

    // Update Spell Rings
    for (let i = spellRings.length - 1; i >= 0; i--) {
      const sr = spellRings[i];
      sr.age += dt;
      if (sr.age >= sr.duration) spellRings.splice(i, 1);
    }

    // Update Particles
    for (let i = particles.length - 1; i >= 0; i--) {
      const pt = particles[i];
      pt.life -= dt;
      if (pt.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      pt.vy += pt.gravity * dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
    }

    // Update Floating Texts
    for (let i = floatingTexts.length - 1; i >= 0; i--) {
      const ft = floatingTexts[i];
      ft.life -= dt;
      if (ft.life <= 0) {
        floatingTexts.splice(i, 1);
        continue;
      }
      ft.y += ft.vy * dt;
    }

    // Smooth Camera Follow clamped to world bounds
    const targetCamX = clamp(player.x - camera.viewW / 2, 0, Math.max(0, WORLD_W - camera.viewW));
    const targetCamY = clamp(player.y - camera.viewH / 2, 0, Math.max(0, WORLD_H - camera.viewH));
    const smooth = Math.min(1, dt * 6.5);
    camera.x += (targetCamX - camera.x) * smooth;
    camera.y += (targetCamY - camera.y) * smooth;

    updateHud();
  }

  function drawShadow(x, y, rx, ry, alpha) {
    ctx.save();
    ctx.fillStyle = "rgba(28, 18, 10, " + (alpha || 0.28) + ")";
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function render(timeSec) {
    if (!assetsReady) return;

    const dpr = canvas.width / window.innerWidth;
    ctx.setTransform(dpr * camera.scale, 0, 0, dpr * camera.scale, -camera.x * dpr * camera.scale, -camera.y * dpr * camera.scale);

    // 1. Base courtyard ground map
    if (images.bg && images.bg.complete) {
      ctx.drawImage(images.bg, 0, 0, WORLD_W, WORLD_H);
    }

    // 2. Subtle animated water shimmer along bottom pond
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

    // 3. Soil plots (base layer, plus pop squash-and-stretch)
    for (let i = 0; i < plots.length; i++) {
      const p = plots[i];
      const spriteKey =
        p.stage === "empty" ? "cropEmpty" :
        p.stage === "sprout" ? "cropSprout" :
        p.stage === "ripe" ? "cropRipe" : "cropGolden";
      const img = images[spriteKey];

      // Target highlight ring on nearest harvestable plot
      if (nearestHarvestPlot && nearestHarvestPlot.id === p.id) {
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
        // Bottom-anchored at p.y + 42 so soil mound sits cleanly around p.y
        ctx.drawImage(img, p.x - dw / 2, p.y + 42 - dh, dw, dh);
      }
    }

    // 4. Expanding Arcane Bloom Spell Rings on the ground
    for (let i = 0; i < spellRings.length; i++) {
      const sr = spellRings[i];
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

    // 5. Move target click indicator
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

    // 6. Y-Sorted Characters & World Props
    const drawList = [];

    for (let i = 0; i < props.length; i++) {
      const pr = props[i];
      drawList.push({
        sortY: pr.y,
        draw: function () {
          drawShadow(pr.x, pr.y - 4, pr.type === "propTree" ? 56 : 30, pr.type === "propTree" ? 22 : 12, 0.26);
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

    // Mestra Flora
    drawList.push({
      sortY: mentor.y,
      draw: function () {
        const bob = Math.sin(timeSec * 2.2) * 1.8;
        drawShadow(mentor.x, mentor.y - 2, 26, 11, 0.3);
        const img = images.mentorIdle;
        if (img && img.complete) {
          ctx.drawImage(img, mentor.x - mentor.w / 2, mentor.y - mentor.h + 8 + bob, mentor.w, mentor.h);
        }
      }
    });

    // Player (Léo)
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

        drawShadow(player.x, player.y - 2, 24, 10, 0.32);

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

    // 7. Lumi the Fairy Wisp (floats above shoulder level)
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const wispGlow = ctx.createRadialGradient(wisp.x, wisp.y, 2, wisp.x, wisp.y, 34);
    wispGlow.addColorStop(0, "rgba(255, 244, 158, 0.45)");
    wispGlow.addColorStop(1, "rgba(130, 245, 210, 0)");
    ctx.fillStyle = wispGlow;
    ctx.beginPath();
    ctx.arc(wisp.x, wisp.y, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    if (images.propWisp && images.propWisp.complete) {
      ctx.drawImage(images.propWisp, wisp.x - 28, wisp.y - 28, 56, 56);
    }

    // 8. Floating [E] prompt above nearest harvestable plot
    if (nearestHarvestPlot) {
      const px = nearestHarvestPlot.x;
      const py = nearestHarvestPlot.y - 78 + Math.sin(timeSec * 5) * 3;
      ctx.save();
      ctx.fillStyle = "rgba(15, 30, 52, 0.92)";
      ctx.strokeStyle = "#ffe07d";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(px - 36, py - 15, 72, 26, 9);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#fff5d4";
      ctx.font = "bold 12px 'Trebuchet MS', sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("[E] Colher", px, py - 2);
      ctx.restore();
    }

    // 9. Ambient sunlit dust motes + burst particles
    ctx.save();
    for (let i = 0; i < ambientMotes.length; i++) {
      const m = ambientMotes[i];
      const mx = m.x + Math.sin(timeSec * 0.4 + m.phase) * 14;
      const my = m.y + Math.cos(timeSec * 0.35 + m.phase) * 10;
      const alpha = 0.25 + 0.25 * Math.sin(timeSec * 1.8 + m.phase);
      ctx.fillStyle = "rgba(255, 246, 186, " + alpha.toFixed(2) + ")";
      ctx.beginPath();
      ctx.arc(mx, my, m.r, 0, Math.PI * 2);
      ctx.fill();
    }

    for (let i = 0; i < particles.length; i++) {
      const pt = particles[i];
      const alpha = clamp(pt.life / pt.maxLife, 0, 1);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size * (0.4 + 0.6 * alpha), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // 10. Floating feedback popups
    ctx.save();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (let i = 0; i < floatingTexts.length; i++) {
      const ft = floatingTexts[i];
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

  // Event Listeners
  window.addEventListener("keydown", function (e) {
    if (window.MagicAudio) window.MagicAudio.unlock();
    keys[e.code] = true;

    if (e.code === "KeyE" || e.code === "Space") {
      e.preventDefault();
      tryHarvest();
    } else if (e.code === "KeyQ" || e.code === "Digit1") {
      e.preventDefault();
      castBloomSpell();
    } else if (e.code === "KeyM") {
      toggleMuteUi();
    } else if (e.code === "KeyH") {
      dom.helpPopover.classList.toggle("hidden");
    }
  });

  window.addEventListener("keyup", function (e) {
    keys[e.code] = false;
  });

  canvas.addEventListener("pointerdown", function (e) {
    if (window.MagicAudio) window.MagicAudio.unlock();
    const pt = screenToWorld(e.clientX, e.clientY);

    // Check if user clicked directly on a ripe or golden plot
    for (let i = 0; i < plots.length; i++) {
      const p = plots[i];
      if (Math.abs(pt.x - p.x) <= 60 && Math.abs(pt.y - (p.y - 6)) <= 50) {
        if (p.stage === "ripe" || p.stage === "golden") {
          const dist = Math.hypot(p.x - player.x, p.y - player.y);
          if (dist <= 118) {
            harvestPlot(p);
          } else {
            player.moveTarget = { x: p.x, y: p.y + 18, harvestPlotId: p.id };
          }
          return;
        }
      }
    }

    player.moveTarget = { x: pt.x, y: pt.y, harvestPlotId: null };
  });

  dom.btnHarvest.addEventListener("click", function () {
    tryHarvest();
  });

  dom.btnSpell.addEventListener("click", function () {
    castBloomSpell();
  });

  function toggleMuteUi() {
    if (!window.MagicAudio) return;
    const isMuted = window.MagicAudio.toggleMute();
    dom.btnMute.textContent = isMuted ? "🔇" : "🔊";
  }

  dom.btnMute.addEventListener("click", toggleMuteUi);

  dom.btnHelp.addEventListener("click", function () {
    dom.helpPopover.classList.toggle("hidden");
  });

  dom.btnCloseHelp.addEventListener("click", function () {
    dom.helpPopover.classList.add("hidden");
  });

  dom.btnToggleToast.addEventListener("click", function () {
    dom.mentorToast.classList.add("hidden");
    dom.btnReopenToast.classList.remove("hidden");
  });

  dom.btnReopenToast.addEventListener("click", function () {
    dom.mentorToast.classList.remove("hidden");
    dom.btnReopenToast.classList.add("hidden");
  });

  window.addEventListener("resize", resizeCanvas);

  // Main Animation Loop
  let lastTime = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    update(dt);
    render(now / 1000);
    requestAnimationFrame(frame);
  }

  resizeCanvas();
  loadAllAssets(function () {
    updateHud();
    requestAnimationFrame(frame);
  });
})();
