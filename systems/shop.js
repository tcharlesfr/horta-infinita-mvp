(function (root) {
  "use strict";

  function getCatalog() {
    return root.HortaCatalog;
  }

  function getDerivedPlayerStats(upgrades) {
    const u = upgrades && typeof upgrades === "object" ? upgrades : {};
    const boots = Math.max(0, Math.min(3, Math.floor(Number(u.boots) || 0)));
    const staff = Math.max(0, Math.min(3, Math.floor(Number(u.staff) || 0)));
    const amulet = Math.max(0, Math.min(3, Math.floor(Number(u.amulet) || 0)));
    return {
      speed: 255 + boots * 35,
      maxMana: 100 + staff * 25,
      manaRegen: 4 + staff * 1.5,
      spellRadiusBonus: amulet * 35,
      bonusCarrotChance: amulet * 0.12
    };
  }

  function applyDerivedStats(state) {
    const player = state.player;
    const stats = getDerivedPlayerStats(player.upgrades);
    player.speed = stats.speed;
    player.maxMana = stats.maxMana;
    player.manaRegen = stats.manaRegen;
    player.spellRadiusBonus = stats.spellRadiusBonus;
    player.bonusCarrotChance = stats.bonusCarrotChance;
    if (player.mana > player.maxMana) {
      player.mana = player.maxMana;
    }
    return stats;
  }

  function findShopItem(itemId) {
    const items = getCatalog().SHOP_ITEMS || [];
    for (let i = 0; i < items.length; i++) {
      if (items[i].id === itemId) return items[i];
    }
    return null;
  }

  function getUpgradeLevel(state, itemId) {
    const upgrades = state.player.upgrades || {};
    return Math.max(0, Math.floor(Number(upgrades[itemId]) || 0));
  }

  function isItemMaxed(item, state) {
    if (!item) return true;
    if (item.type === "spell") {
      return Array.isArray(state.player.unlockedSpells) &&
        state.player.unlockedSpells.indexOf(item.spellId) !== -1;
    }
    if (item.type === "upgrade") {
      return getUpgradeLevel(state, item.id) >= item.maxLevel;
    }
    return false;
  }

  function getItemCost(item, state) {
    if (!item || isItemMaxed(item, state)) return null;
    if (item.type === "upgrade") {
      const lvl = getUpgradeLevel(state, item.id);
      return item.costs[lvl] !== undefined ? item.costs[lvl] : null;
    }
    return item.cost;
  }

  function sellCarrots(state, amount) {
    const cat = getCatalog();
    const available = Math.max(0, Math.floor(Number(state.player.carrots) || 0));
    const req = Math.max(0, Math.floor(Number(amount) || 0));
    const sold = Math.min(available, req);
    if (sold <= 0) return { sold: 0, earned: 0 };

    const earned = sold * cat.CARROT_SELL_VALUE;
    state.player.carrots -= sold;
    state.player.coins = (state.player.coins || 0) + earned;
    state.player.totalSold = (state.player.totalSold || 0) + sold;
    return { sold: sold, earned: earned };
  }

  function buyItem(state, itemId, hooks) {
    const item = findShopItem(itemId);
    if (!item) return { ok: false, reason: "missing", item: null };
    if (isItemMaxed(item, state)) return { ok: false, reason: "maxed", item: item };

    const cost = getItemCost(item, state);
    if (cost === null || (state.player.coins || 0) < cost) {
      return { ok: false, reason: "coins", item: item };
    }

    state.player.coins -= cost;

    if (item.type === "spell") {
      if (!Array.isArray(state.player.unlockedSpells)) {
        state.player.unlockedSpells = ["bloom"];
      }
      if (state.player.unlockedSpells.indexOf(item.spellId) === -1) {
        state.player.unlockedSpells.push(item.spellId);
      }
    } else if (item.type === "upgrade") {
      if (!state.player.upgrades) state.player.upgrades = { boots: 0, staff: 0, amulet: 0 };
      state.player.upgrades[item.id] = getUpgradeLevel(state, item.id) + 1;
      applyDerivedStats(state);
    } else if (item.id === "mana_potion") {
      state.player.mana = state.player.maxMana;
      state.player.spellCooldown = 0;
      if (state.spells && state.spells.cooldowns) {
        const keys = Object.keys(state.spells.cooldowns);
        for (let i = 0; i < keys.length; i++) {
          state.spells.cooldowns[keys[i]] = 0;
        }
      }
    } else if (item.id === "wind_chime") {
      if (hooks && hooks.triggerEvent) {
        hooks.triggerEvent();
      }
    }

    return { ok: true, reason: null, item: item, cost: cost };
  }

  function hasAffordableOffer(state) {
    const items = getCatalog().SHOP_ITEMS || [];
    const coins = state.player.coins || 0;
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      if (item.type === "consumable") continue;
      if (isItemMaxed(item, state)) continue;
      const cost = getItemCost(item, state);
      if (cost !== null && coins >= cost) return true;
    }
    return false;
  }

  function computeHeroLevel(state) {
    let level = 1;
    if (state.lessonMastered) level += 1;
    const unlockedCount = Array.isArray(state.player.unlockedSpells) ? state.player.unlockedSpells.length : 1;
    if (unlockedCount >= 2) level += 1;
    if (unlockedCount >= 3) level += 1;
    const up = state.player.upgrades || {};
    const totalUp = (up.boots || 0) + (up.staff || 0) + (up.amulet || 0);
    if (totalUp >= 2 && state.wisp && state.wisp.level >= 2) level += 1;
    return Math.min(5, level);
  }

  const api = {
    getDerivedPlayerStats: getDerivedPlayerStats,
    applyDerivedStats: applyDerivedStats,
    getItemCost: getItemCost,
    isItemMaxed: isItemMaxed,
    sellCarrots: sellCarrots,
    buyItem: buyItem,
    hasAffordableOffer: hasAffordableOffer,
    computeHeroLevel: computeHeroLevel
  };

  root.HortaShop = api;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : window);
