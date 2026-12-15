(function (root) {
  "use strict";

  function createHud(actions) {
    const dom = {
      vigorFill: document.getElementById("vigor-fill"),
      vigorText: document.getElementById("vigor-text"),
      manaFill: document.getElementById("mana-fill"),
      manaText: document.getElementById("mana-text"),
      levelBadge: document.getElementById("level-badge"),
      carrotCount: document.getElementById("carrot-count"),
      coinCount: document.getElementById("coin-count"),
      comboPill: document.getElementById("combo-pill"),
      comboCount: document.getElementById("combo-count"),
      eventBanner: document.getElementById("event-banner"),
      eventIcon: document.getElementById("event-icon"),
      eventName: document.getElementById("event-name"),
      eventTimer: document.getElementById("event-timer"),
      eventDesc: document.getElementById("event-desc"),
      eventBarFill: document.getElementById("event-bar-fill"),
      windLabel: document.getElementById("wind-label"),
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
      btnSpellGust: document.getElementById("btn-spell-gust"),
      gustSweep: document.getElementById("gust-cooldown-sweep"),
      gustCostLabel: document.getElementById("gust-cost-label"),
      btnSpellStarfall: document.getElementById("btn-spell-starfall"),
      starfallSweep: document.getElementById("starfall-cooldown-sweep"),
      starfallCostLabel: document.getElementById("starfall-cost-label"),
      btnShop: document.getElementById("btn-shop"),
      shopBadgeDot: document.getElementById("shop-badge-dot"),
      shopModal: document.getElementById("shop-modal"),
      btnCloseShop: document.getElementById("btn-close-shop"),
      shopCoinsPill: document.getElementById("shop-coins-pill"),
      shopCarrotStock: document.getElementById("shop-carrot-stock"),
      btnSellFive: document.getElementById("btn-sell-five"),
      btnSellAll: document.getElementById("btn-sell-all"),
      shopItemsGrid: document.getElementById("shop-items-grid"),
      btnMute: document.getElementById("btn-mute"),
      btnHelp: document.getElementById("btn-help"),
      btnCloseHelp: document.getElementById("btn-close-help"),
      helpPopover: document.getElementById("help-popover"),
      btnLumi: document.getElementById("btn-lumi"),
      lumiBadgeDot: document.getElementById("lumi-badge-dot"),
      lumiBtnTag: document.getElementById("lumi-btn-tag"),
      lumiModal: document.getElementById("lumi-modal"),
      btnCloseLumi: document.getElementById("btn-close-lumi"),
      lumiModalImg: document.getElementById("lumi-modal-img"),
      lumiRankName: document.getElementById("lumi-rank-name"),
      lumiLevelPill: document.getElementById("lumi-level-pill"),
      lumiFsmStatus: document.getElementById("lumi-fsm-status"),
      lumiTotalDelivered: document.getElementById("lumi-total-delivered"),
      lumiStatRate: document.getElementById("lumi-stat-rate"),
      lumiStatGolden: document.getElementById("lumi-stat-golden"),
      lumiStatCap: document.getElementById("lumi-stat-cap"),
      lumiStatSpeed: document.getElementById("lumi-stat-speed"),
      btnUpgradeLumi: document.getElementById("btn-upgrade-lumi"),
      btnSimOffline: document.getElementById("btn-sim-offline"),
      offlineModal: document.getElementById("offline-modal"),
      offlineTimeText: document.getElementById("offline-time-text"),
      offlineCapNote: document.getElementById("offline-cap-note"),
      offlineNormalVal: document.getElementById("offline-normal-val"),
      offlineGoldenChip: document.getElementById("offline-golden-chip"),
      offlineGoldenVal: document.getElementById("offline-golden-val"),
      offlineTotalVal: document.getElementById("offline-total-val"),
      btnCollectOffline: document.getElementById("btn-collect-offline"),
      btnResetSave: document.getElementById("btn-reset-save")
    };

    dom.btnHarvest.addEventListener("click", actions.onHarvest);
    dom.btnSpell.addEventListener("click", function () { actions.onSpell("bloom"); });
    dom.btnSpellGust.addEventListener("click", function () { actions.onSpell("gust"); });
    dom.btnSpellStarfall.addEventListener("click", function () { actions.onSpell("starfall"); });
    dom.btnShop.addEventListener("click", actions.onOpenShop);
    dom.btnCloseShop.addEventListener("click", actions.onCloseShop);
    dom.shopModal.addEventListener("click", function (e) {
      if (e.target === dom.shopModal) actions.onCloseShop();
    });
    dom.btnSellFive.addEventListener("click", function () { actions.onSellCarrots(5); });
    dom.btnSellAll.addEventListener("click", function () { actions.onSellCarrots(Infinity); });
    dom.shopItemsGrid.addEventListener("click", function (e) {
      const btn = e.target.closest("button[data-item-id]");
      if (btn && !btn.disabled) {
        actions.onBuyShopItem(btn.getAttribute("data-item-id"));
      }
    });
    dom.btnLumi.addEventListener("click", actions.onOpenLumi);
    dom.btnCloseLumi.addEventListener("click", actions.onCloseLumi);
    dom.lumiModal.addEventListener("click", function (e) {
      if (e.target === dom.lumiModal) actions.onCloseLumi();
    });
    dom.btnUpgradeLumi.addEventListener("click", actions.onUpgradeLumi);
    dom.btnSimOffline.addEventListener("click", actions.onSimOffline);
    dom.btnCollectOffline.addEventListener("click", actions.onCollectOffline);
    dom.btnResetSave.addEventListener("click", actions.onResetSave);
    dom.btnMute.addEventListener("click", actions.onToggleMute);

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

    function updateLumiModal(state) {
      if (!root.MagicStorage) return;
      const wisp = state.wisp;
      const cfg = root.MagicStorage.getLumiConfig(wisp.level);
      const nextCfg = wisp.level < 5 ? root.MagicStorage.getLumiConfig(wisp.level + 1) : null;

      dom.lumiModalImg.src = wisp.level >= 1 ? "assets/lumi_evolved.png" : "assets/prop_wisp.png";
      dom.lumiRankName.textContent = cfg.name;
      dom.lumiLevelPill.textContent = "Nv. " + wisp.level;
      dom.lumiFsmStatus.textContent = root.HortaLumi.getFsmLabel(wisp);
      dom.lumiTotalDelivered.innerHTML = "Entregas no Cesto: <strong>" + wisp.totalDelivered + "</strong> 🥕";

      if (wisp.level >= 1) {
        const perMin = (60 / cfg.offlineCycleSec).toFixed(1).replace(".0", "");
        dom.lumiStatRate.textContent = "~" + perMin + " / min";
        dom.lumiStatGolden.textContent = Math.round(cfg.goldenChance * 100) + "%";
        dom.lumiStatCap.textContent = cfg.offlineCapHours + "h";
        dom.lumiStatSpeed.textContent = cfg.speed + " px/s";
      } else {
        dom.lumiStatRate.textContent = "0 / min";
        dom.lumiStatGolden.textContent = "0%";
        dom.lumiStatCap.textContent = "0h";
        dom.lumiStatSpeed.textContent = "Companheira";
      }

      if (!nextCfg) {
        dom.btnUpgradeLumi.textContent = "Nível Máximo Alcançado ★";
        dom.btnUpgradeLumi.disabled = true;
      } else {
        const label = wisp.level === 0 ? "Despertar Lumi" : "Evoluir para Nv. " + nextCfg.level;
        dom.btnUpgradeLumi.textContent = label + " (" + nextCfg.cost + " 🥕)";
        dom.btnUpgradeLumi.disabled = state.player.carrots < nextCfg.cost;
      }

      dom.btnSimOffline.disabled = wisp.level < 1;
    }

    let shopCards = null;
    let lastShopSig = "";

    function ensureShopCards() {
      if (shopCards) return shopCards;
      const items = root.HortaCatalog.SHOP_ITEMS || [];
      const frag = document.createDocumentFragment();
      shopCards = [];

      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        const card = document.createElement("div");
        card.className = "shop-item-card";

        const top = document.createElement("div");
        top.className = "shop-item-top";

        const iconEl = document.createElement("div");
        iconEl.className = "shop-item-icon";
        iconEl.textContent = item.icon;

        const meta = document.createElement("div");
        meta.className = "shop-item-meta";

        const titleEl = document.createElement("div");
        titleEl.className = "shop-item-title";
        titleEl.textContent = item.title;

        const descEl = document.createElement("div");
        descEl.className = "shop-item-desc";
        descEl.textContent = item.desc;

        meta.appendChild(titleEl);
        meta.appendChild(descEl);
        top.appendChild(iconEl);
        top.appendChild(meta);

        const footer = document.createElement("div");
        footer.className = "shop-item-footer";

        const lvlEl = document.createElement("span");
        lvlEl.className = "shop-item-lvl";

        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "shop-buy-btn";
        btn.setAttribute("data-item-id", item.id);

        footer.appendChild(lvlEl);
        footer.appendChild(btn);
        card.appendChild(top);
        card.appendChild(footer);
        frag.appendChild(card);

        shopCards.push({ item: item, card: card, lvlEl: lvlEl, btn: btn });
      }

      dom.shopItemsGrid.textContent = "";
      dom.shopItemsGrid.appendChild(frag);
      return shopCards;
    }

    function updateShopModal(state) {
      if (!root.HortaShop) return;
      const player = state.player;
      const up = player.upgrades || {};
      const spells = Array.isArray(player.unlockedSpells) ? player.unlockedSpells.join(",") : "";
      const sig = [
        player.coins || 0,
        player.carrots || 0,
        spells,
        up.boots || 0,
        up.staff || 0,
        up.amulet || 0
      ].join("|");
      if (sig === lastShopSig && shopCards) return;
      lastShopSig = sig;

      dom.shopCoinsPill.textContent = (player.coins || 0) + " 🪙";
      dom.shopCarrotStock.textContent = "Estoque: " + player.carrots + " 🥕";
      dom.btnSellFive.disabled = player.carrots <= 0;
      dom.btnSellAll.disabled = player.carrots <= 0;
      dom.btnSellFive.textContent = player.carrots >= 5
        ? "Vender 5 🥕 (+10 🪙)"
        : "Vender " + player.carrots + " 🥕 (+" + (player.carrots * root.HortaCatalog.CARROT_SELL_VALUE) + " 🪙)";

      const cards = ensureShopCards();
      for (let i = 0; i < cards.length; i++) {
        const entry = cards[i];
        const item = entry.item;
        const maxed = root.HortaShop.isItemMaxed(item, state);
        const cost = root.HortaShop.getItemCost(item, state);
        const canAfford = cost !== null && (player.coins || 0) >= cost;

        let statusText = "Consumível";
        if (item.type === "spell") {
          statusText = maxed ? "Desbloqueado ✓" : "Grimório";
        } else if (item.type === "upgrade") {
          const lvl = (player.upgrades && player.upgrades[item.id]) || 0;
          statusText = "Nível " + lvl + "/" + item.maxLevel;
        }

        const btnLabel = maxed
          ? (item.type === "spell" ? "Aprendido" : "Máximo ★")
          : (item.type === "spell" ? "Desbloquear (" + cost + " 🪙)" : "Comprar (" + cost + " 🪙)");

        entry.card.classList.toggle("maxed", maxed);
        entry.lvlEl.textContent = statusText;
        entry.btn.textContent = btnLabel;
        entry.btn.disabled = maxed || !canAfford;
      }
    }

    function updateSpellButton(btn, sweepEl, costEl, state, spellId, lockedCostCoins) {
      const cfg = root.HortaCatalog.SPELLS[spellId];
      const unlocked = root.HortaSpells ? root.HortaSpells.isUnlocked(state, spellId) : cfg.defaultUnlocked;
      const cd = root.HortaSpells ? root.HortaSpells.getCooldown(state, spellId) : 0;

      if (!unlocked) {
        btn.classList.add("locked");
        btn.classList.remove("spell-ready", "disabled");
        sweepEl.style.opacity = "0";
        if (costEl && lockedCostCoins) costEl.textContent = "🔒 " + lockedCostCoins + " 🪙";
        return;
      }

      btn.classList.remove("locked");
      if (costEl) costEl.textContent = cfg.cost + " MP";
      const ready = cd <= 0 && state.player.mana >= cfg.cost;
      btn.classList.toggle("spell-ready", ready);
      btn.classList.toggle("disabled", !ready);

      if (cd > 0) {
        const pct = cd / cfg.cooldown;
        sweepEl.style.opacity = "1";
        sweepEl.style.clipPath = "inset(" + Math.round((1 - pct) * 100) + "% 0 0 0)";
      } else {
        sweepEl.style.opacity = "0";
      }
    }

    function updateHud(state) {
      const player = state.player;
      const wisp = state.wisp;
      const lessons = root.HortaCatalog.LESSONS;

      dom.vigorFill.style.width = Math.round((player.vigor / player.maxVigor) * 100) + "%";
      dom.vigorText.textContent = Math.round(player.vigor) + " / " + player.maxVigor;
      dom.manaFill.style.width = Math.round((player.mana / player.maxMana) * 100) + "%";
      dom.manaText.textContent = Math.round(player.mana) + " / " + player.maxMana;
      dom.carrotCount.textContent = String(player.carrots);
      dom.coinCount.textContent = String(player.coins || 0);
      if (root.HortaShop) {
        dom.levelBadge.textContent = "Nv. " + root.HortaShop.computeHeroLevel(state);
      }

      if (player.combo >= 2) {
        dom.comboPill.classList.remove("hidden");
        dom.comboCount.textContent = player.combo + "x";
      } else {
        dom.comboPill.classList.add("hidden");
      }

      if (state.lessonMastered) {
        dom.questCard.classList.add("completed");
        dom.questText.textContent = "Prática Livre: Colha e encante cenouras infinitamente!";
        dom.questProgress.textContent = player.carrots + " ★";
        dom.lessonStagePill.textContent = "Graduado!";
        dom.mentorLine.innerHTML =
          "Parabéns, Léo! Você dominou a base da <strong>Horta Infinita</strong>. Continue colhendo e combinando magia para elevar seu combo!";
      } else {
        const lesson = lessons[state.lessonIndex];
        dom.questCard.classList.remove("completed");
        dom.questText.textContent = lesson.title;
        dom.questProgress.textContent = lesson.getProgress(state) + " / " + lesson.target;
        dom.lessonStagePill.textContent = "Lição " + (state.lessonIndex + 1) + "/" + lessons.length;
        dom.mentorLine.innerHTML = lesson.mentorLine;
      }

      dom.btnLumi.classList.toggle("awakened", wisp.level >= 1);
      dom.lumiBtnTag.textContent = wisp.level >= 1 ? "Nv. " + wisp.level : "Despertar";
      let canAffordLumi = false;
      if (root.MagicStorage && wisp.level < 5) {
        canAffordLumi = player.carrots >= root.MagicStorage.getLumiConfig(wisp.level + 1).cost;
      }
      dom.lumiBadgeDot.classList.toggle("hidden", !canAffordLumi);

      const canAffordShop = root.HortaShop ? root.HortaShop.hasAffordableOffer(state) : false;
      dom.shopBadgeDot.classList.toggle("hidden", !canAffordShop);

      if (state.world && state.world.wind) {
        dom.windLabel.textContent = state.world.wind.strength >= 0.72 ? "🌬️ Rajada" : "🍃 Brisa";
      }

      if (state.world && state.world.event && state.world.event.active) {
        const evState = state.world.event;
        const evCfg = root.HortaCatalog.ISLAND_EVENTS[evState.active];
        if (evCfg) {
          dom.eventBanner.classList.remove("hidden");
          dom.eventIcon.textContent = evCfg.icon;
          dom.eventName.textContent = evCfg.name;
          dom.eventDesc.textContent = evCfg.desc;
          dom.eventTimer.textContent = Math.ceil(evState.timer) + "s";
          const pct = evState.duration > 0 ? Math.max(0, Math.min(100, (evState.timer / evState.duration) * 100)) : 0;
          dom.eventBarFill.style.width = pct.toFixed(1) + "%";
        }
      } else {
        dom.eventBanner.classList.add("hidden");
      }

      dom.btnHarvest.classList.toggle("ready-glow", Boolean(state.nearestHarvestPlot));

      updateSpellButton(dom.btnSpell, dom.spellSweep, null, state, "bloom", null);
      updateSpellButton(dom.btnSpellGust, dom.gustSweep, dom.gustCostLabel, state, "gust", 20);
      updateSpellButton(dom.btnSpellStarfall, dom.starfallSweep, dom.starfallCostLabel, state, "starfall", 45);
    }

    return {
      updateHud: updateHud,
      updateLumiModal: updateLumiModal,
      updateShopModal: updateShopModal,
      openShopModal: function (state) {
        updateShopModal(state);
        dom.shopModal.classList.remove("hidden");
      },
      closeShopModal: function () {
        dom.shopModal.classList.add("hidden");
      },
      isShopModalOpen: function () {
        return !dom.shopModal.classList.contains("hidden");
      },
      openLumiModal: function (state) {
        updateLumiModal(state);
        dom.lumiModal.classList.remove("hidden");
      },
      closeLumiModal: function () {
        dom.lumiModal.classList.add("hidden");
      },
      isLumiModalOpen: function () {
        return !dom.lumiModal.classList.contains("hidden");
      },
      openOfflineModal: function (result) {
        const durText = root.MagicStorage.formatDuration(result.elapsedSec);
        dom.offlineTimeText.innerHTML =
          "Lumi cuidou da Horta Infinita por <strong>" + durText + "</strong>" +
          (result.capped ? " (limite de " + result.capHours + "h)" : "") + "!";
        dom.offlineCapNote.classList.toggle("hidden", !result.capped);
        dom.offlineNormalVal.textContent = "+" + result.normalHarvests;
        dom.offlineGoldenVal.textContent = "+" + result.goldenHarvests;
        dom.offlineGoldenChip.classList.toggle("hidden", result.goldenHarvests <= 0);
        dom.offlineTotalVal.textContent = "+" + result.totalCarrots + " 🥕";
        dom.offlineModal.classList.remove("hidden");
      },
      closeOfflineModal: function () {
        dom.offlineModal.classList.add("hidden");
      },
      toggleHelp: function () {
        dom.helpPopover.classList.toggle("hidden");
      },
      closeHelp: function () {
        dom.helpPopover.classList.add("hidden");
      },
      toggleMuteIcon: function (isMuted) {
        dom.btnMute.textContent = isMuted ? "🔇" : "🔊";
      },
      setLevelBadge: function (text) {
        dom.levelBadge.textContent = text;
      }
    };
  }

  root.HortaHud = {
    createHud: createHud
  };
})(typeof globalThis !== "undefined" ? globalThis : window);
