(function (root) {
  "use strict";

  const STORAGE_KEY = "horta-infinita-mvp-save-v1";

  const LUMI_LEVELS = [
    {
      level: 0,
      name: "Lumi Companheira",
      cost: 0,
      nextCost: 6,
      speed: 0,
      harvestSec: 0,
      offlineCycleSec: 0,
      goldenChance: 0,
      offlineCapHours: 0
    },
    {
      level: 1,
      name: "Lumi Aprendiz",
      cost: 6,
      nextCost: 20,
      speed: 165,
      harvestSec: 1.0,
      offlineCycleSec: 7.5,
      goldenChance: 0.0,
      offlineCapHours: 2
    },
    {
      level: 2,
      name: "Lumi Botânica",
      cost: 20,
      nextCost: 45,
      speed: 215,
      harvestSec: 0.8,
      offlineCycleSec: 5.5,
      goldenChance: 0.05,
      offlineCapHours: 4
    },
    {
      level: 3,
      name: "Lumi Encantadora",
      cost: 45,
      nextCost: 90,
      speed: 265,
      harvestSec: 0.65,
      offlineCycleSec: 4.2,
      goldenChance: 0.12,
      offlineCapHours: 6
    },
    {
      level: 4,
      name: "Lumi Radiante",
      cost: 90,
      nextCost: 160,
      speed: 320,
      harvestSec: 0.52,
      offlineCycleSec: 3.3,
      goldenChance: 0.2,
      offlineCapHours: 8
    },
    {
      level: 5,
      name: "Lumi Arquifada",
      cost: 160,
      nextCost: null,
      speed: 380,
      harvestSec: 0.42,
      offlineCycleSec: 2.6,
      goldenChance: 0.3,
      offlineCapHours: 12
    }
  ];

  function getLumiConfig(level) {
    const idx = Math.max(0, Math.min(LUMI_LEVELS.length - 1, Math.floor(Number(level) || 0)));
    return LUMI_LEVELS[idx];
  }

  function sanitizeUnlockedSpells(list) {
    const out = ["bloom"];
    if (!Array.isArray(list)) return out;
    for (let i = 0; i < list.length; i++) {
      const id = typeof list[i] === "string" ? list[i] : "";
      if (id && out.indexOf(id) === -1) out.push(id);
    }
    return out;
  }

  function sanitizeUpgrades(raw) {
    const u = raw && typeof raw === "object" ? raw : {};
    return {
      boots: Math.max(0, Math.min(3, Math.floor(Number(u.boots) || 0))),
      staff: Math.max(0, Math.min(3, Math.floor(Number(u.staff) || 0))),
      amulet: Math.max(0, Math.min(3, Math.floor(Number(u.amulet) || 0)))
    };
  }

  function saveState(state) {
    if (typeof localStorage === "undefined") return false;
    try {
      const maxMana = Math.max(100, Math.floor(Number(state.maxMana) || 100));
      const payload = {
        version: 2,
        savedAt: Date.now(),
        carrots: Math.max(0, Math.floor(Number(state.carrots) || 0)),
        goldenCount: Math.max(0, Math.floor(Number(state.goldenCount) || 0)),
        spellsCast: Math.max(0, Math.floor(Number(state.spellsCast) || 0)),
        maxMana: maxMana,
        mana: Math.max(0, Math.min(maxMana, Number(state.mana) || 0)),
        lessonIndex: Math.max(0, Math.floor(Number(state.lessonIndex) || 0)),
        lessonMastered: Boolean(state.lessonMastered),
        lumiLevel: Math.max(0, Math.min(LUMI_LEVELS.length - 1, Math.floor(Number(state.lumiLevel) || 0))),
        lumiTotalHarvested: Math.max(0, Math.floor(Number(state.lumiTotalHarvested) || 0)),
        coins: Math.max(0, Math.floor(Number(state.coins) || 0)),
        unlockedSpells: sanitizeUnlockedSpells(state.unlockedSpells),
        upgrades: sanitizeUpgrades(state.upgrades),
        totalSold: Math.max(0, Math.floor(Number(state.totalSold) || 0)),
        eventsCompleted: Math.max(0, Math.floor(Number(state.eventsCompleted) || 0)),
        petsGiven: Math.max(0, Math.floor(Number(state.petsGiven) || 0)),
        plots: Array.isArray(state.plots)
          ? state.plots.map(function (p) {
              return {
                stage: p.stage,
                timer: Math.max(0, Number(p.timer) || 0)
              };
            })
          : []
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
      return true;
    } catch (_err) {
      return false;
    }
  }

  function loadState() {
    if (typeof localStorage === "undefined") return null;
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || (parsed.version !== 1 && parsed.version !== 2) || typeof parsed.savedAt !== "number") {
        return null;
      }
      const upgrades = sanitizeUpgrades(parsed.upgrades);
      const maxMana = Math.max(100 + upgrades.staff * 25, Math.floor(Number(parsed.maxMana) || 100));
      parsed.maxMana = maxMana;
      parsed.mana = Math.max(0, Math.min(maxMana, Number(parsed.mana) || 100));
      parsed.coins = Math.max(0, Math.floor(Number(parsed.coins) || 0));
      parsed.unlockedSpells = sanitizeUnlockedSpells(parsed.unlockedSpells);
      parsed.upgrades = upgrades;
      parsed.totalSold = Math.max(0, Math.floor(Number(parsed.totalSold) || 0));
      parsed.eventsCompleted = Math.max(0, Math.floor(Number(parsed.eventsCompleted) || 0));
      parsed.petsGiven = Math.max(0, Math.floor(Number(parsed.petsGiven) || 0));
      return parsed;
    } catch (_err) {
      return null;
    }
  }

  function clearState() {
    if (typeof localStorage === "undefined") return false;
    try {
      localStorage.removeItem(STORAGE_KEY);
      return true;
    } catch (_err) {
      return false;
    }
  }

  function calculateOfflineProgress(save, nowMs, forcedElapsedSec) {
    if (!save || !save.lumiLevel || save.lumiLevel < 1) return null;
    const lvl = getLumiConfig(save.lumiLevel);
    const hasForced = typeof forcedElapsedSec === "number" && Number.isFinite(forcedElapsedSec);
    const elapsedSec = hasForced
      ? Math.max(0, forcedElapsedSec)
      : Math.max(0, ((Number(nowMs) || Date.now()) - save.savedAt) / 1000);

    if (!hasForced && elapsedSec < 30) {
      return null;
    }

    const capSec = lvl.offlineCapHours * 3600;
    const capped = elapsedSec > capSec;
    const effectiveSec = Math.min(elapsedSec, capSec);

    const harvests = Math.floor(effectiveSec / lvl.offlineCycleSec);
    if (harvests <= 0) {
      return null;
    }

    const goldenHarvests = Math.floor(harvests * lvl.goldenChance);
    const normalHarvests = harvests - goldenHarvests;
    const totalCarrots = normalHarvests + goldenHarvests * 3;

    return {
      elapsedSec: elapsedSec,
      effectiveSec: effectiveSec,
      capped: capped,
      capHours: lvl.offlineCapHours,
      harvests: harvests,
      normalHarvests: normalHarvests,
      goldenHarvests: goldenHarvests,
      totalCarrots: totalCarrots
    };
  }

  function formatDuration(seconds) {
    const total = Math.max(0, Math.floor(Number(seconds) || 0));
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    if (h > 0) {
      return m > 0 ? h + "h " + m + "m" : h + "h";
    }
    if (m > 0) {
      return s > 0 && m < 5 ? m + "m " + s + "s" : m + "m";
    }
    return s + "s";
  }

  const api = {
    STORAGE_KEY: STORAGE_KEY,
    LUMI_LEVELS: LUMI_LEVELS,
    getLumiConfig: getLumiConfig,
    saveState: saveState,
    loadState: loadState,
    clearState: clearState,
    calculateOfflineProgress: calculateOfflineProgress,
    formatDuration: formatDuration
  };

  if (typeof window !== "undefined") {
    window.MagicStorage = api;
  }
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this);
