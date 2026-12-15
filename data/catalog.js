(function (root) {
  "use strict";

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
    propWisp: "assets/prop_wisp.png",
    lumiEvolved: "assets/lumi_evolved.png",
    lumiCarry: "assets/lumi_carry.png",
    chestEmpty: "assets/prop_chest_empty.png",
    chestFull: "assets/prop_chest_full.png"
  };

  const PROPS = [
    { type: "propTree", x: 175, y: 315, w: 235, h: 235, radius: 26 },
    { type: "propTree", x: 215, y: 635, w: 225, h: 225, radius: 26 },
    { type: "propTree", x: 1425, y: 305, w: 235, h: 235, radius: 26 },
    { type: "propTree", x: 1380, y: 625, w: 225, h: 225, radius: 26 },
    { type: "propTree", x: 405, y: 205, w: 205, h: 205, radius: 24 },
    { type: "propTree", x: 1195, y: 205, w: 205, h: 205, radius: 24 },
    { type: "propPillar", x: 525, y: 225, w: 130, h: 130, radius: 20 },
    { type: "propPillar", x: 1075, y: 225, w: 130, h: 130, radius: 20 },
    { type: "propPillar", x: 1475, y: 475, w: 125, h: 125, radius: 20 },
    { type: "propLantern", x: 675, y: 232, w: 88, h: 108, radius: 14, glow: true },
    { type: "propLantern", x: 925, y: 232, w: 88, h: 108, radius: 14, glow: true },
    { type: "propLantern", x: 370, y: 520, w: 88, h: 108, radius: 14, glow: true },
    { type: "propLantern", x: 1230, y: 520, w: 88, h: 108, radius: 14, glow: true }
  ];

  const MENTOR = { x: 800, y: 252, w: 152, h: 152, radius: 22 };
  const CHEST = { x: 985, y: 310, w: 112, h: 112, radius: 24 };

  const PLOT_COLS = [575, 725, 875, 1025];
  const PLOT_ROWS = [405, 510, 615];
  const INITIAL_STAGES = [
    "ripe", "sprout", "empty", "ripe",
    "sprout", "ripe", "sprout", "empty",
    "empty", "sprout", "ripe", "empty"
  ];

  const LESSONS = [
    {
      title: "Colha 3 Cenouras Arcanas maduras",
      target: 3,
      getProgress: function (state) { return Math.min(3, state.player.carrots); },
      mentorLine: "Bem-vindo à <strong>Horta Infinita</strong>, Léo! Aproxime-se de uma cenoura madura e aperte <strong>E</strong> (ou clique nela) para colher."
    },
    {
      title: "Conjure Pulso de Florescimento [Q] perto dos canteiros",
      target: 1,
      getProgress: function (state) { return Math.min(1, state.player.spellsCast); },
      mentorLine: "Excelente! Cada colheita devolve Mana. Agora aperte <strong>Q</strong> perto dos canteiros para conjurar <em>Pulso de Florescimento</em>!"
    },
    {
      title: "Colha 1 Cenoura Dourada Encantada",
      target: 1,
      getProgress: function (state) { return Math.min(1, state.player.goldenCount); },
      mentorLine: "Magnífico! Sua magia encantou cenouras maduras em <strong>Cenouras Douradas</strong> (+3). Colha uma agora!"
    },
    {
      title: "Desperte a Lumi Evoluída [L] (6 Cenouras)",
      target: 1,
      getProgress: function (state) { return state.wisp.level >= 1 ? 1 : 0; },
      mentorLine: "Agora o segredo da Horta Infinita! Aperte <strong>L</strong> (ou clique no Cesto Arcano) para despertar a <strong>Lumi Evoluída</strong> — ela colhe por você até quando estiver offline!"
    }
  ];

  root.HortaCatalog = {
    WORLD_W: 1600,
    WORLD_H: 900,
    STAGE_DURATION: 4.5,
    SPELL_COST: 30,
    SPELL_RADIUS: 250,
    ASSET_PATHS: ASSET_PATHS,
    PROPS: PROPS,
    MENTOR: MENTOR,
    CHEST: CHEST,
    PLOT_COLS: PLOT_COLS,
    PLOT_ROWS: PLOT_ROWS,
    INITIAL_STAGES: INITIAL_STAGES,
    LESSONS: LESSONS
  };
})(typeof globalThis !== "undefined" ? globalThis : window);
