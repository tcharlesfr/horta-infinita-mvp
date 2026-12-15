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
    dom.btnSpell.addEventListener("click", actions.onSpell);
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

    function updateHud(state) {
      const player = state.player;
      const wisp = state.wisp;
      const lessons = root.HortaCatalog.LESSONS;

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

      dom.btnHarvest.classList.toggle("ready-glow", Boolean(state.nearestHarvestPlot));

      const spellReady = player.spellCooldown <= 0 && player.mana >= root.HortaCatalog.SPELL_COST;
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

    return {
      updateHud: updateHud,
      updateLumiModal: updateLumiModal,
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
