import { settingsManager } from './settings.js';

/**
 * UI Controller & Counter-Strike HUD Bindings
 * Manages all HUD layers, Claude-inspired menus, kill feed ticker, vitals,
 * inventory rack highlights, and round victory/defeat screens.
 */

/**
 * Weapon Silhouettes Dictionary for CS2 Killfeed
 * Vector paths with clean proportions facing right towards victim.
 */
export const WEAPON_SILHOUETTES = {
  ak47: `<svg viewBox="0 0 180 58" fill="currentColor" class="kill-weapon-svg" aria-label="AK-47">
    <path fill-rule="evenodd" d="M4,20 L42,17.5 L44,14.5 L81,14.5 L83,12.5 L92,12.5 L93,14.5 L125,14.5 L127,17 L136,17 L138,15.5 L140,15.5 L140,18 L154,18 L157,10.5 L161,10.5 L161,18 L163,18 L164,17 L176,17 L176,22.2 L164,22.2 L163,21.2 L161,21.2 L161,23.2 L126,23.2 L126,22 L159,22 L159,21 L126,21 L126,24 L117,25.5 L94,25 L88,24 L74,24 C77,33 82,42 89,49 L77,53 C71,44 66,34 64,24 L62,24 L62,26.5 L60,29 L51,29 L50,24 L45,38 L38,37.5 L42,24 L37,24 L7,32.5 L4,31 Z M52,24.5 L52,27.8 L59.5,27.8 L59.5,24.5 L57,24.5 C56.8,26 56,27 55,27.3 C55.4,26 55.5,25 55.2,24.5 Z M170,18.4 L170,20.8 L173.8,20.8 L173.8,18.4 Z" />
  </svg>`,

  awp: `<svg viewBox="0 0 180 58" fill="currentColor" class="kill-weapon-svg" aria-label="AWP">
    <path fill-rule="evenodd" d="M4,24 L8,23 L29,23 L32,21 L39,21 L39,20 L31,19 L31,14.5 L39,15.5 L47,15.5 L47,12.5 L51,12.5 L51,15.5 L59,15.5 L69,13.5 L69,20.5 L59,18.5 L58,18.5 L58,21 L61,21 L61,22.5 L92,22.5 L92,23.2 L168,23.2 L169,22.2 L176,22.2 L176,26.2 L169,26.2 L168,25.2 L92,25.2 L92,27.5 L88,28 L116,28.5 L119,27.8 L121,28 L121,30.6 L119,30.8 L116,30 L88,30.5 L84,28.2 L61,28.8 L59,35 L49,35 L49,29 L48,34.5 L39,34.5 L37,37.5 L31,37 L28,33 L24,33 L21,35.5 L15,35.5 L14,34 L4,35 Z M24,26.5 C23,28 23.5,31.5 26,32.2 C29.5,33 33,31 33.5,28.5 C34,26.2 31,25.2 27.5,25.5 C25.8,25.6 24.6,25.8 24,26.5 Z M40,29 L40,33.2 L46.5,33.2 L46.5,29 L44.2,29 C44,30.6 43.2,31.8 42,32.2 C42.4,30.8 42.5,29.8 42.2,29 Z M43.5,18.5 L43.5,21 L46.5,21 L46.5,18.5 Z M54,18.5 L54,21 L57,21 L57,18.5 Z" />
  </svg>`,

  shotgun: `<svg viewBox="0 0 180 58" fill="currentColor" class="kill-weapon-svg" aria-label="Shotgun">
    <path fill-rule="evenodd" d="M4,22 L7,22 L38,21 L52,18 L94,18 L100,17 L166,17 L167,13.5 L172,13.5 L173,17 L176,17.5 L176,21.2 L138,21.2 L138,22.5 L168,22.5 L169,21.8 L175,21.8 L175,26 L169,26 L168,25.2 L138,25.2 L137,28.5 L133,29.5 L104,29.5 L100,28 L94,27 L69,27 L68,32.5 L57,32.5 L55,28 L52,32 L54,35 L52,38 L53,41 L46,42 L42,37 L44,31 C42,29 38,29 35,31 L6,42.5 L4,41.5 Z M59,27 L59,31.2 L66.5,31.2 L66.5,27 L64,27 C63.8,28.6 63,29.8 61.8,30.2 C62.2,28.8 62.2,27.8 62,27 Z M104,18.2 L104,19.4 L165,19.4 L165,18.2 Z" />
  </svg>`,

  pistol: `<svg viewBox="0 0 96 64" fill="currentColor" class="kill-weapon-svg" aria-label="Pistol">
    <path fill-rule="evenodd" d="M12,12 L15,12 L16,9.5 L19,9.5 L19.5,12 L77,12 L78,9.5 L81,10 L82,12 L84,12 L84,21.5 L82.5,23.5 L82.5,25.8 L60,25.8 L60,36.5 L40.5,36.5 L38,39.5 L39,42.5 L36.5,45.5 L37.5,48.5 L34,51.5 L30,54.5 L10,51 L8,48 L19,27 L12,24 L10,22 L12,19 Z M41,26 L41,34.8 L57.5,34.8 L57.5,26 L49,26 C49,29 51,31.5 53,33 L50.5,33.5 C48,31.5 46.5,29 46.5,26 Z" />
  </svg>`,

  deagle: `<svg viewBox="0 0 116 64" fill="currentColor" class="kill-weapon-svg" aria-label="Desert Eagle">
    <path fill-rule="evenodd" d="M18,12.5 L21.5,10 L23,12.5 L38,12.5 L39,11.5 L98,11.5 L100,9.5 L103.5,11.5 L104.5,12.5 L101,23 L59,23 L56.5,33.5 L41,33.5 L43,49 L40,53 L18,53 L20,49 L21.5,29 C18,26 14,24 8,23.5 L8,21 L14,19.5 L12,15 L17,14.5 Z M43,23.5 L43,31.8 L54,31.8 L54,23.5 L48.5,23.5 C48.5,26.2 47.5,28.5 46,30 L48,30.5 C49.8,28.8 50.8,26.2 50.8,23.5 Z" />
  </svg>`,

  revolver: `<svg viewBox="0 0 116 64" fill="currentColor" class="kill-weapon-svg" aria-label="Revolver">
    <path fill-rule="evenodd" d="M25,13.5 L26.5,11.5 L29,11.5 L30,13.5 L101,13.5 L103,11.2 L106.5,12.5 L107.5,14 L107.5,22.5 L105.5,23.2 L48,23.2 L47,27.5 L41,27.5 L40.5,33.5 C38,36.5 31,36.5 28,33 L27,29 L24.5,31 L26,37 L24,41.5 L26.5,45.5 L24,49.5 L25.5,53.5 C20,55.5 11,55 9,52 L11.5,35 L16,28 L23,23.5 L21.5,18.5 L17,16.5 L17.5,14.5 L23,16 Z M29.5,27.5 C29.5,31.5 31.5,34 34.5,34 C37.5,34 39.2,31.5 39.2,27.5 L35.5,27.5 C35.5,29.8 34.8,31.5 33.5,32.5 L35.2,32.8 C36.5,31.5 37.2,29.6 37.2,27.5 Z M43.8,15.5 L43.8,23.5 L45.2,23.5 L45.2,15.5 Z" />
  </svg>`,

  knife: `<svg viewBox="0 0 100 32" fill="currentColor" class="kill-weapon-svg" aria-label="Tactical Knife">
    <path fill-rule="evenodd" d="M8,13 L12,13 L12,12.5 L36,13.5 L36,9 L40,9 L40,11 L74,11 L88,16 L74,21 L40,21 L40,23 L36,23 L36,18.5 L12,19.5 L12,19 L8,19 Z M44,15.4 L44,16.6 L72,16.6 L72,15.4 Z" />
  </svg>`
};

/**
 * Returns the matching SVG silhouette string for a given weapon ID or name
 */
export function getWeaponSilhouette(weaponKey) {
  if (!weaponKey) return WEAPON_SILHOUETTES.ak47;
  const clean = String(weaponKey).toLowerCase().replace(/[^a-z0-9]/g, '');
  if (clean.includes('awp') || clean.includes('sniper')) return WEAPON_SILHOUETTES.awp;
  if (clean.includes('ak') || clean.includes('rifle')) return WEAPON_SILHOUETTES.ak47;
  if (clean.includes('shotgun') || clean.includes('pump')) return WEAPON_SILHOUETTES.shotgun;
  if (clean.includes('deagle') || clean.includes('deserteagle') || clean.includes('eagle')) return WEAPON_SILHOUETTES.deagle;
  if (clean.includes('revolver')) return WEAPON_SILHOUETTES.revolver;
  if (clean.includes('knife') || clean.includes('melee') || clean.includes('blade')) return WEAPON_SILHOUETTES.knife;
  if (clean.includes('pistol')) return WEAPON_SILHOUETTES.pistol;
  if (WEAPON_SILHOUETTES[clean]) return WEAPON_SILHOUETTES[clean];
  return `<span class="kill-weapon-text">${weaponKey}</span>`;
}

let activeUIController = null;

/**
 * Triggers the crosshair hitmarker through the active UIController instance.
 * Falls back gracefully if called before UIController is constructed.
 */
export function triggerHitmarker(isHeadshot = false, isKill = false) {
  if (activeUIController) {
    activeUIController.showHitmarker(isHeadshot, isKill);
  }
}

export class UIController {
  constructor() {
    activeUIController = this;

    // Top Banner
    this.scorePlayerEl = document.getElementById('score-player');
    this.scoreEnemyEl = document.getElementById('score-enemy');
    this.timerEl = document.getElementById('match-timer');
    this.modeTagEl = document.getElementById('mode-tag');

    // Kill Feed
    this.killfeedEl = document.getElementById('killfeed');

    // Crosshair & Hitmarker
    this.chTop = document.getElementById('ch-top');
    this.chBottom = document.getElementById('ch-bottom');
    this.chLeft = document.getElementById('ch-left');
    this.chRight = document.getElementById('ch-right');
    this.crosshairContainer = document.getElementById('crosshair-container');
    this.chDot = this.crosshairContainer
      ? this.crosshairContainer.querySelector('.ch-dot')
      : (typeof document !== 'undefined' ? document.querySelector('.ch-dot') : null);
    this.hitmarkerEl = null;
    this._hitmarkerTimeout = null;
    this._hitmarkerState = { active: false, isHeadshot: false, isKill: false };
    this.ensureHitmarkerSetup();

    // Vitals
    this.healthEl = document.getElementById('hud-health');
    this.healthBarEl = document.getElementById('health-bar');
    this.armorEl = document.getElementById('hud-armor');
    this.armorBarEl = document.getElementById('armor-bar');

    // Velocity Status (Bottom Center)
    this.velocityEl = document.getElementById('hud-velocity');
    this.velocityWrapEl = document.getElementById('hud-velocity-wrap');
    this.stanceEl = document.getElementById('hud-stance');
    this.leanL = document.getElementById('lean-l');
    this.leanC = document.getElementById('lean-c');
    this.leanR = document.getElementById('lean-r');

    // Ammo
    this.ammoCurEl = document.getElementById('hud-ammo');
    this.ammoResEl = document.getElementById('hud-reserve');
    this.weaponNameEl = document.getElementById('hud-weapon');
    this.reloadTrack = document.getElementById('reload-track');
    this.reloadProgress = document.getElementById('reload-progress');

    // Menus & Modals
    this.hudLayer = document.getElementById('hud-layer');
    this.mainMenu = document.getElementById('main-menu');
    this.pauseMenu = document.getElementById('pause-menu');
    this.gameOverModal = document.getElementById('game-over-modal');
    this.gameOverTitle = document.getElementById('game-over-title');
    this.gameOverSub = document.getElementById('game-over-subtitle');
    this.rematchBox = document.getElementById('game-over-rematch-box');
    this.rematchText = document.getElementById('game-over-rematch-text');
    this.btnPlayAgain = document.getElementById('btn-play-again');

    // Weapon Select Modal
    this.weaponSelectModal = document.getElementById('weapon-select-modal');
    this.btnLockLoadout = document.getElementById('btn-lock-loadout');
    this.wsStatusText = document.getElementById('ws-status-text');
    this.wsStatusDot = document.getElementById('ws-status-dot');
    this.wsSummaryPrimary = document.getElementById('ws-summary-primary');
    this.wsSummarySecondary = document.getElementById('ws-summary-secondary');
    this.primaryCards = document.querySelectorAll('.ws-weapon-card[data-slot="primary"]');
    this.secondaryCards = document.querySelectorAll('.ws-weapon-card[data-slot="secondary"]');
    this.selectedPrimary = 'ak47';
    this.selectedSecondary = 'pistol';
    this.onLockInCallback = null;

    // Connection Panels
    this.hostPanel = document.getElementById('host-panel');
    this.joinPanel = document.getElementById('join-panel');

    // Options Modal & Tactical Settings Controls
    this.optionsModal = document.getElementById('options-modal');
    this.btnOptions = document.getElementById('btn-options');
    this.btnPauseOptions = document.getElementById('btn-pause-options');
    this.btnOptionsClose = document.getElementById('btn-options-close');
    this.btnOptionsReset = document.getElementById('btn-options-reset');
    this.optionsTabButtons = document.querySelectorAll('.options-tab-btn[data-options-tab]');
    this.optionsTabPanels = document.querySelectorAll('.options-tab-panel[data-options-panel]');
    this.activeOptionsTab = 'aim';
    this.mainBotSpecEl = document.getElementById('main-bot-spec');
    this.mainOptionsSummaryEl = document.getElementById('main-options-summary');

    // Pause & Game Over Context Elements
    this.pauseModePillEl = document.getElementById('pause-mode-pill');
    this.pauseScoreLocalEl = document.getElementById('pause-score-local');
    this.pauseScoreRemoteEl = document.getElementById('pause-score-remote');
    this.gameOverEyebrowEl = document.getElementById('game-over-eyebrow');
    this.gameOverScoreLocalEl = document.getElementById('gameover-score-local');
    this.gameOverScoreRemoteEl = document.getElementById('gameover-score-remote');
    this.gameOverLabelLocalEl = document.getElementById('go-label-local');
    this.gameOverLabelRemoteEl = document.getElementById('go-label-remote');

    this.sliderSensitivity = document.getElementById('slider-sensitivity');
    this.numSensitivity = document.getElementById('num-sensitivity');
    this.valSensitivity = document.getElementById('val-sensitivity');

    this.sliderSmoothing = document.getElementById('slider-smoothing');
    this.numSmoothing = document.getElementById('num-smoothing');
    this.valSmoothing = document.getElementById('val-smoothing');

    this.sliderScopedSens = document.getElementById('slider-scoped-sens');
    this.numScopedSens = document.getElementById('num-scoped-sens');
    this.valScopedSens = document.getElementById('val-scoped-sens');

    this.checkInvertY = document.getElementById('check-invert-y');
    this.optionsReturnTo = 'main';

    // FPS Counter & Performance Monitor Elements
    this.fpsCounterEl = document.getElementById('fps-counter');
    this.fpsValEl = document.getElementById('fps-val');
    this.fpsMsEl = document.getElementById('fps-ms');
    this.fpsDotEl = document.getElementById('fps-dot');

    // Graphics Quality Preset Buttons
    this.presetButtons = document.querySelectorAll('.btn-preset[data-quality]');
    this.valGraphics = document.getElementById('val-graphics');
    this.checkShowFps = document.getElementById('check-show-fps');

    // Bot Difficulty Preset Controls
    this.difficultyButtons = [];
    this.valBotDifficulty = null;
    this.descBotDifficulty = null;
    this.ensureBotDifficultyUI();

    // Crosshair Customization Controls
    this.crosshairSwatchButtons = [];
    this.inputCrosshairColor = null;
    this.valCrosshairColor = null;
    this.sliderCrosshairSize = null;
    this.numCrosshairSize = null;
    this.valCrosshairSize = null;
    this.sliderCrosshairThickness = null;
    this.numCrosshairThickness = null;
    this.valCrosshairThickness = null;
    this.sliderCrosshairGap = null;
    this.numCrosshairGap = null;
    this.valCrosshairGap = null;
    this.crosshairPreviewEls = null;
    this.ensureCrosshairSettingsUI();

    // DOM Caching to eliminate layout thrashing
    this._lastTimerStr = '';
    this._lastSpeedStr = '';
    this._lastStance = '';
    this._lastLeanState = null;
    this._lastFps = -1;
    this._lastFpsState = '';

    // Scores
    this.playerScore = 0;
    this.enemyScore = 0;

    // Player Callsign & Scoreboard State
    this._playerNameStorageKey = 'counter_siege_player_name_v1';
    this.localPlayerName = this.loadSavedPlayerName();
    this.remotePlayerName = 'CRIMSON BOT';
    this.localTeam = 'blue';
    this.remoteTeam = 'red';
    this._playerNameCallbacks = [];
    this._lobbyCallbacks = {};
    this._lobbyRoomCode = null;
    this._copyCodeTimers = new WeakMap();
    this.scoreboardEl = null;
    this.scoreboardRowsEl = null;
    this.scoreboardModeEl = null;
    this.scoreboardScoreEl = null;
    this.scoreboardFooterEl = null;
    this.scoreboardVisible = false;
    this.scoreboardState = {
      mode: 'BOT DUEL',
      roomCode: null,
      isP2P: false,
      localPlayer: {
        name: this.localPlayerName || 'PLAYER',
        kills: 0,
        deaths: 0,
        ping: 0,
        role: 'YOU',
        team: 'blue'
      },
      remotePlayer: {
        name: 'CRIMSON BOT',
        kills: 0,
        deaths: 0,
        ping: 0,
        role: 'BOT',
        team: 'red'
      }
    };

    this.ensureKillFeedSetup();
    this.ensureScoreboardSetup();
    this.ensureCallsignUI();
    this.ensureMultiplayerLobbyUI();
    this.setupScoreboardListeners();
    this.setupWeaponSelectListeners();
    this.setupOptionsListeners();
  }

  showHUD(visible) {
    if (this.hudLayer) this.hudLayer.style.display = visible ? 'block' : 'none';
    if (!visible) {
      this.clearHitmarker();
      this.showScoreboard(false);
    }
    const showFps = Boolean(settingsManager.get().showFps);
    if (this.fpsCounterEl) {
      this.fpsCounterEl.style.display = (visible && showFps) ? 'flex' : 'none';
    }
    if (this.killfeedEl) {
      this.killfeedEl.style.top = (visible && showFps) ? '60px' : '20px';
    }
  }

  showMainMenu(visible) {
    if (this.mainMenu) this.mainMenu.style.display = visible ? 'flex' : 'none';
    if (visible) this.showScoreboard(false);
  }

  showPauseMenu(visible) {
    if (this.pauseMenu) this.pauseMenu.style.display = visible ? 'flex' : 'none';
    if (visible) {
      this.showScoreboard(false);
      this.syncPauseContext();
    }
  }

  syncPauseContext() {
    if (this.pauseModePillEl) {
      const mode = (this.scoreboardState && this.scoreboardState.mode) || 'BOT DUEL';
      this.pauseModePillEl.textContent = this.scoreboardState && this.scoreboardState.roomCode
        ? `${mode} • ${this.scoreboardState.roomCode}`
        : mode;
    }
    if (this.pauseScoreLocalEl) {
      this.pauseScoreLocalEl.textContent = this.playerScore;
    }
    if (this.pauseScoreRemoteEl) {
      this.pauseScoreRemoteEl.textContent = this.enemyScore;
    }
  }

  setOptionsTab(tabName = 'aim') {
    if (!this.optionsTabButtons || !this.optionsTabPanels) return;
    this.activeOptionsTab = tabName;
    this.optionsTabButtons.forEach((btn) => {
      const isMatch = btn.getAttribute('data-options-tab') === tabName;
      btn.classList.toggle('active', isMatch);
      btn.setAttribute('aria-selected', isMatch ? 'true' : 'false');
    });
    this.optionsTabPanels.forEach((panel) => {
      const isMatch = panel.getAttribute('data-options-panel') === tabName;
      panel.classList.toggle('active', isMatch);
    });
  }

  showOptionsModal(visible, returnTo = 'main') {
    if (!this.optionsModal) return;

    if (visible) {
      this.showScoreboard(false);
      this.optionsReturnTo = returnTo;
      if (returnTo === 'main') {
        this.showMainMenu(false);
      } else if (returnTo === 'pause') {
        this.showPauseMenu(false);
      }
      this.optionsModal.style.display = 'flex';
      this.setOptionsTab(this.activeOptionsTab || 'aim');
      this.syncOptionsUI(settingsManager.get());
    } else {
      const wasOpen = (this.optionsModal.style.display === 'flex');
      this.optionsModal.style.display = 'none';
      if (wasOpen) {
        if (this.optionsReturnTo === 'pause') {
          this.showPauseMenu(true);
        } else if (this.optionsReturnTo === 'main') {
          this.showMainMenu(true);
        }
      }
    }
  }

  hideOptionsModal() {
    if (this.optionsModal) {
      this.optionsModal.style.display = 'none';
    }
  }

  isHUDVisible() {
    return Boolean(this.hudLayer && this.hudLayer.style.display !== 'none');
  }

  isMainMenuOpen() {
    return Boolean(this.mainMenu && this.mainMenu.style.display !== 'none');
  }

  isOptionsOpen() {
    return Boolean(this.optionsModal && this.optionsModal.style.display === 'flex');
  }

  isPauseMenuOpen() {
    return Boolean(this.pauseMenu && this.pauseMenu.style.display === 'flex');
  }

  isWeaponSelectOpen() {
    return Boolean(this.weaponSelectModal && this.weaponSelectModal.style.display === 'flex');
  }

  isGameOverOpen() {
    return Boolean(this.gameOverModal && this.gameOverModal.style.display === 'flex');
  }

  ensureBotDifficultyUI() {
    if (typeof document === 'undefined') return;

    // 1. Options Modal setting group (inside Video & AI tab if present)
    if (this.optionsModal && !document.getElementById('bot-difficulty-setting-group')) {
      const optionsHost = document.getElementById('options-panel-video') || this.optionsModal.querySelector('.options-body');
      if (optionsHost) {
        const group = document.createElement('div');
        group.className = 'setting-group';
        group.id = 'bot-difficulty-setting-group';
        group.innerHTML = `
          <div class="setting-header">
            <div class="setting-label-wrap">
              <span class="setting-name">Bot Difficulty</span>
              <span class="setting-desc" id="desc-bot-difficulty">Reaction: 240ms • Accuracy: 75% • Speed: Standard</span>
            </div>
            <div class="setting-val-display" id="val-bot-difficulty">Medium</div>
          </div>
          <div class="setting-control-row" style="gap: 8px;">
            <button type="button" class="btn-preset" data-difficulty="easy" id="preset-bot-easy">Easy</button>
            <button type="button" class="btn-preset active" data-difficulty="medium" id="preset-bot-medium">Medium</button>
            <button type="button" class="btn-preset" data-difficulty="hard" id="preset-bot-hard">Hard</button>
          </div>
        `;
        optionsHost.appendChild(group);
      }
    }

    // 2. Main Menu compact difficulty selector fallback if missing from markup
    if (this.mainMenu && !document.getElementById('main-bot-difficulty')) {
      const btnPlayBot = document.getElementById('btn-play-bot');
      if (btnPlayBot && btnPlayBot.parentElement) {
        const bar = document.createElement('div');
        bar.className = 'bot-difficulty-bar';
        bar.id = 'main-bot-difficulty';
        bar.innerHTML = `
          <div class="bot-difficulty-meta">
            <span class="bot-difficulty-label">AI Difficulty</span>
            <span class="bot-difficulty-spec" id="main-bot-spec">240ms • 75% ACC</span>
          </div>
          <div class="bot-difficulty-pills">
            <button type="button" class="btn-preset" data-difficulty="easy">Easy</button>
            <button type="button" class="btn-preset active" data-difficulty="medium">Medium</button>
            <button type="button" class="btn-preset" data-difficulty="hard">Hard</button>
          </div>
        `;
        btnPlayBot.insertAdjacentElement('afterend', bar);
      }
    }

    this.difficultyButtons = document.querySelectorAll('.btn-preset[data-difficulty]');
    this.valBotDifficulty = document.getElementById('val-bot-difficulty');
    this.descBotDifficulty = document.getElementById('desc-bot-difficulty');
    this.mainBotSpecEl = document.getElementById('main-bot-spec');
  }

  ensureCrosshairSettingsUI() {
    if (typeof document === 'undefined') return;

    if (!document.getElementById('crosshair-settings-dynamic-styles') && document.head) {
      const style = document.createElement('style');
      style.id = 'crosshair-settings-dynamic-styles';
      style.textContent = `
        .crosshair-preview-stage {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 14px;
          padding: 12px 14px;
          border-radius: 10px;
          background: rgba(7, 8, 11, 0.65);
          border: 1px solid rgba(255, 255, 255, 0.08);
        }
        .crosshair-preview-info {
          display: flex;
          flex-direction: column;
          gap: 8px;
          flex: 1;
          min-width: 0;
        }
        .crosshair-bg-pills {
          display: flex;
          align-items: center;
          gap: 6px;
          flex-wrap: wrap;
        }
        .crosshair-bg-btn {
          padding: 4px 10px;
          border-radius: 6px;
          border: 1px solid rgba(255, 255, 255, 0.12);
          background: rgba(255, 255, 255, 0.04);
          color: var(--text-secondary);
          font-family: var(--font-display);
          font-size: 11px;
          font-weight: 700;
          letter-spacing: 0.8px;
          text-transform: uppercase;
          cursor: pointer;
          transition: all 0.15s ease;
        }
        .crosshair-bg-btn:hover {
          color: var(--text-primary);
          border-color: rgba(255, 255, 255, 0.25);
        }
        .crosshair-bg-btn.active {
          background: rgba(226, 180, 114, 0.16);
          border-color: rgba(226, 180, 114, 0.55);
          color: var(--accent-sand);
        }
        .crosshair-preview-box {
          position: relative;
          width: 112px;
          height: 86px;
          border-radius: 9px;
          background: radial-gradient(circle at center, rgba(34, 38, 46, 0.94), rgba(9, 10, 14, 0.98));
          border: 1px solid rgba(255, 255, 255, 0.16);
          box-shadow: inset 0 0 14px rgba(0, 0, 0, 0.65);
          overflow: hidden;
          flex-shrink: 0;
          transition: background 0.2s ease;
        }
        .crosshair-preview-box[data-bg="desert"] {
          background: linear-gradient(180deg, #a88f68 0%, #d2b484 55%, #b5925d 100%);
          box-shadow: inset 0 0 16px rgba(60, 40, 15, 0.35);
        }
        .crosshair-preview-box[data-bg="sky"] {
          background: linear-gradient(180deg, #628db8 0%, #99b8d4 65%, #c5b699 100%);
          box-shadow: inset 0 0 16px rgba(15, 30, 50, 0.25);
        }
        .crosshair-preview-line {
          position: absolute;
          border-radius: 0.5px;
          box-shadow: 0 0 3px rgba(0, 0, 0, 0.95);
        }
        .crosshair-subcontrols {
          display: flex;
          flex-direction: column;
          gap: 10px;
          padding-top: 6px;
        }
        .crosshair-subrow {
          display: flex;
          flex-direction: column;
          gap: 6px;
        }
        .crosshair-subrow-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
        }
        .crosshair-subrow-label {
          font-family: var(--font-display);
          font-size: 13px;
          font-weight: 700;
          letter-spacing: 0.5px;
          text-transform: uppercase;
          color: var(--text-secondary);
        }
        .crosshair-val-badge {
          font-family: var(--font-mono);
          font-size: 12px;
          font-weight: 700;
          color: var(--accent-sand);
          background: rgba(226, 180, 114, 0.08);
          border: 1px solid rgba(226, 180, 114, 0.22);
          border-radius: 5px;
          padding: 2px 7px;
          min-width: 52px;
          text-align: center;
        }
        .crosshair-color-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          flex-wrap: wrap;
        }
        .crosshair-swatches {
          display: flex;
          align-items: center;
          gap: 7px;
          flex-wrap: wrap;
        }
        .crosshair-swatch {
          width: 24px;
          height: 24px;
          border-radius: 6px;
          border: 2px solid rgba(255, 255, 255, 0.22);
          cursor: pointer;
          padding: 0;
          transition: transform 0.12s ease, border-color 0.12s ease, box-shadow 0.12s ease;
        }
        .crosshair-swatch:hover {
          transform: scale(1.1);
          border-color: rgba(255, 255, 255, 0.75);
        }
        .crosshair-swatch.active {
          border-color: #ffffff;
          transform: scale(1.12);
          box-shadow: 0 0 10px rgba(255, 255, 255, 0.45);
        }
        .crosshair-custom-color {
          display: flex;
          align-items: center;
          gap: 6px;
        }
        .crosshair-color-input {
          width: 32px;
          height: 24px;
          padding: 1px;
          border: 1px solid var(--border-medium);
          border-radius: 6px;
          background: rgba(9, 9, 11, 0.95);
          cursor: pointer;
        }
      `;
      document.head.appendChild(style);
    }

    if (this.optionsModal && !document.getElementById('crosshair-setting-group')) {
      const optionsHost = document.getElementById('options-panel-crosshair') || this.optionsModal.querySelector('.options-body');
      if (optionsHost) {
        const presetColors = [
          { hex: '#34d399', label: 'Emerald' },
          { hex: '#22d3ee', label: 'Cyan' },
          { hex: '#f8fafc', label: 'White' },
          { hex: '#facc15', label: 'Yellow' },
          { hex: '#f43f5e', label: 'Crimson' },
          { hex: '#ff5c28', label: 'Orange' },
          { hex: '#e879f9', label: 'Magenta' }
        ];
        const swatchesHtml = presetColors.map((c) => (
          `<button type="button" class="crosshair-swatch" data-crosshair-color="${c.hex}" title="${c.label}" aria-label="${c.label}" style="background: ${c.hex};"></button>`
        )).join('');

        const group = document.createElement('div');
        group.className = 'setting-group';
        group.id = 'crosshair-setting-group';
        group.innerHTML = `
          <div class="crosshair-preview-stage">
            <div class="crosshair-preview-info">
              <div class="setting-label-wrap">
                <span class="setting-name">Live Reticle Preview</span>
                <span class="setting-desc">Test contrast against arena lighting</span>
              </div>
              <div class="crosshair-bg-pills">
                <button type="button" class="crosshair-bg-btn active" data-ch-bg="dark">Dark</button>
                <button type="button" class="crosshair-bg-btn" data-ch-bg="desert">Desert</button>
                <button type="button" class="crosshair-bg-btn" data-ch-bg="sky">Sky</button>
              </div>
            </div>
            <div class="crosshair-preview-box" id="crosshair-preview-box" data-bg="dark" aria-hidden="true">
              <div class="crosshair-preview-line" id="ch-preview-top"></div>
              <div class="crosshair-preview-line" id="ch-preview-bottom"></div>
              <div class="crosshair-preview-line" id="ch-preview-left"></div>
              <div class="crosshair-preview-line" id="ch-preview-right"></div>
              <div class="crosshair-preview-line" id="ch-preview-dot"></div>
            </div>
          </div>

          <div class="crosshair-subcontrols">
            <div class="crosshair-subrow">
              <div class="crosshair-subrow-header">
                <span class="crosshair-subrow-label">Color</span>
                <span class="crosshair-val-badge" id="val-crosshair-color">#34D399</span>
              </div>
              <div class="crosshair-color-row">
                <div class="crosshair-swatches">${swatchesHtml}</div>
                <div class="crosshair-custom-color">
                  <input type="color" class="crosshair-color-input" id="input-crosshair-color" value="#34d399" title="Custom Crosshair Color" />
                </div>
              </div>
            </div>

            <div class="crosshair-subrow">
              <div class="crosshair-subrow-header">
                <span class="crosshair-subrow-label">Arm Size</span>
                <span class="crosshair-val-badge" id="val-crosshair-size">8px</span>
              </div>
              <div class="setting-control-row">
                <input type="range" class="tactical-slider" id="slider-crosshair-size" min="2" max="20" step="1" value="8" />
                <input type="number" class="tactical-num-input" id="num-crosshair-size" min="2" max="20" step="1" value="8" />
              </div>
            </div>

            <div class="crosshair-subrow">
              <div class="crosshair-subrow-header">
                <span class="crosshair-subrow-label">Line Thickness</span>
                <span class="crosshair-val-badge" id="val-crosshair-thickness">2px</span>
              </div>
              <div class="setting-control-row">
                <input type="range" class="tactical-slider" id="slider-crosshair-thickness" min="1" max="6" step="1" value="2" />
                <input type="number" class="tactical-num-input" id="num-crosshair-thickness" min="1" max="6" step="1" value="2" />
              </div>
            </div>

            <div class="crosshair-subrow">
              <div class="crosshair-subrow-header">
                <span class="crosshair-subrow-label">Center Gap</span>
                <span class="crosshair-val-badge" id="val-crosshair-gap">3px</span>
              </div>
              <div class="setting-control-row">
                <input type="range" class="tactical-slider" id="slider-crosshair-gap" min="0" max="20" step="1" value="3" />
                <input type="number" class="tactical-num-input" id="num-crosshair-gap" min="0" max="20" step="1" value="3" />
              </div>
            </div>
          </div>
        `;
        optionsHost.appendChild(group);

        const previewBox = group.querySelector('#crosshair-preview-box');
        const bgBtns = group.querySelectorAll('.crosshair-bg-btn[data-ch-bg]');
        bgBtns.forEach((btn) => {
          btn.addEventListener('click', () => {
            const bg = btn.getAttribute('data-ch-bg') || 'dark';
            if (previewBox) previewBox.setAttribute('data-bg', bg);
            bgBtns.forEach((b) => b.classList.toggle('active', b === btn));
          });
        });
      }
    }

    this.crosshairSwatchButtons = document.querySelectorAll('.crosshair-swatch[data-crosshair-color]');
    this.inputCrosshairColor = document.getElementById('input-crosshair-color');
    this.valCrosshairColor = document.getElementById('val-crosshair-color');

    this.sliderCrosshairSize = document.getElementById('slider-crosshair-size');
    this.numCrosshairSize = document.getElementById('num-crosshair-size');
    this.valCrosshairSize = document.getElementById('val-crosshair-size');

    this.sliderCrosshairThickness = document.getElementById('slider-crosshair-thickness');
    this.numCrosshairThickness = document.getElementById('num-crosshair-thickness');
    this.valCrosshairThickness = document.getElementById('val-crosshair-thickness');

    this.sliderCrosshairGap = document.getElementById('slider-crosshair-gap');
    this.numCrosshairGap = document.getElementById('num-crosshair-gap');
    this.valCrosshairGap = document.getElementById('val-crosshair-gap');

    const previewTop = document.getElementById('ch-preview-top');
    const previewBottom = document.getElementById('ch-preview-bottom');
    const previewLeft = document.getElementById('ch-preview-left');
    const previewRight = document.getElementById('ch-preview-right');
    const previewDot = document.getElementById('ch-preview-dot');
    if (previewTop || previewBottom || previewLeft || previewRight || previewDot) {
      this.crosshairPreviewEls = {
        top: previewTop,
        bottom: previewBottom,
        left: previewLeft,
        right: previewRight,
        dot: previewDot
      };
    }
  }

  applyCrosshairGeometry(els, settings) {
    if (!els || !settings) return;
    const color = settings.crosshairColor || '#34d399';
    const rawSize = Number(settings.crosshairSize);
    const rawThickness = Number(settings.crosshairThickness);
    const rawGap = Number(settings.crosshairGap);
    const size = Number.isFinite(rawSize) ? rawSize : 8;
    const thickness = Number.isFinite(rawThickness) ? rawThickness : 2;
    const gap = Number.isFinite(rawGap) ? rawGap : 3;
    const halfThickness = thickness / 2;

    const { top, bottom, left, right, dot } = els;
    if (top) {
      top.style.background = color;
      top.style.width = `${thickness}px`;
      top.style.height = `${size}px`;
      top.style.left = `calc(50% - ${halfThickness}px)`;
      top.style.top = 'auto';
      top.style.bottom = `calc(50% + ${gap}px)`;
    }
    if (bottom) {
      bottom.style.background = color;
      bottom.style.width = `${thickness}px`;
      bottom.style.height = `${size}px`;
      bottom.style.left = `calc(50% - ${halfThickness}px)`;
      bottom.style.bottom = 'auto';
      bottom.style.top = `calc(50% + ${gap}px)`;
    }
    if (left) {
      left.style.background = color;
      left.style.width = `${size}px`;
      left.style.height = `${thickness}px`;
      left.style.top = `calc(50% - ${halfThickness}px)`;
      left.style.left = 'auto';
      left.style.right = `calc(50% + ${gap}px)`;
    }
    if (right) {
      right.style.background = color;
      right.style.width = `${size}px`;
      right.style.height = `${thickness}px`;
      right.style.top = `calc(50% - ${halfThickness}px)`;
      right.style.right = 'auto';
      right.style.left = `calc(50% + ${gap}px)`;
    }
    if (dot) {
      dot.style.background = color;
      dot.style.width = `${thickness}px`;
      dot.style.height = `${thickness}px`;
      dot.style.top = `calc(50% - ${halfThickness}px)`;
      dot.style.left = `calc(50% - ${halfThickness}px)`;
    }
  }

  applyCrosshairSettings(settings) {
    if (!settings) return;
    this.applyCrosshairGeometry(
      {
        top: this.chTop,
        bottom: this.chBottom,
        left: this.chLeft,
        right: this.chRight,
        dot: this.chDot
      },
      settings
    );
    this.applyCrosshairGeometry(this.crosshairPreviewEls, settings);
  }

  bindIntSettingControl({ slider, numInput, settingKey, min, max, fallback }) {
    if (slider) {
      slider.addEventListener('input', (e) => {
        const parsed = parseInt(e.target.value, 10);
        const val = Math.max(min, Math.min(max, Number.isFinite(parsed) ? parsed : fallback));
        settingsManager.set({ [settingKey]: val });
      });
    }
    if (numInput) {
      numInput.addEventListener('change', (e) => {
        const parsed = parseInt(e.target.value, 10);
        const val = Math.max(min, Math.min(max, Number.isFinite(parsed) ? parsed : fallback));
        numInput.value = val;
        settingsManager.set({ [settingKey]: val });
      });
    }
  }

  setupOptionsListeners() {
    if (this.difficultyButtons && this.difficultyButtons.length > 0) {
      this.difficultyButtons.forEach((btn) => {
        btn.addEventListener('click', () => {
          const difficulty = btn.getAttribute('data-difficulty');
          settingsManager.set({ botDifficulty: difficulty });
        });
      });
    }

    if (!this.optionsModal) {
      settingsManager.onChange((settings) => {
        this.syncOptionsUI(settings);
      });
      return;
    }

    // Open from Main Menu
    if (this.btnOptions) {
      this.btnOptions.addEventListener('click', () => {
        this.showOptionsModal(true, 'main');
      });
    }

    // Tab switching inside Options Modal
    if (this.optionsTabButtons && this.optionsTabButtons.length > 0) {
      this.optionsTabButtons.forEach((btn) => {
        btn.addEventListener('click', () => {
          const tab = btn.getAttribute('data-options-tab') || 'aim';
          this.setOptionsTab(tab);
        });
      });
    }

    // Open from Pause Menu
    if (this.btnPauseOptions) {
      this.btnPauseOptions.addEventListener('click', () => {
        this.showOptionsModal(true, 'pause');
      });
    }

    // Save & Close button
    if (this.btnOptionsClose) {
      this.btnOptionsClose.addEventListener('click', () => {
        this.showOptionsModal(false);
      });
    }

    // Reset Defaults button
    if (this.btnOptionsReset) {
      this.btnOptionsReset.addEventListener('click', () => {
        const defaults = settingsManager.reset();
        this.syncOptionsUI(defaults);
      });
    }

    // Mouse Sensitivity Sync
    if (this.sliderSensitivity && this.numSensitivity) {
      this.sliderSensitivity.addEventListener('input', (e) => {
        const val = parseFloat(e.target.value);
        this.numSensitivity.value = val.toFixed(2);
        if (this.valSensitivity) this.valSensitivity.textContent = val.toFixed(2);
        settingsManager.set({ sensitivity: val });
      });

      this.numSensitivity.addEventListener('change', (e) => {
        const val = Math.max(0.1, Math.min(4.0, parseFloat(e.target.value) || 1.0));
        this.numSensitivity.value = val.toFixed(2);
        this.sliderSensitivity.value = val;
        if (this.valSensitivity) this.valSensitivity.textContent = val.toFixed(2);
        settingsManager.set({ sensitivity: val });
      });
    }

    // Aim Smoothing Sync
    if (this.sliderSmoothing && this.numSmoothing) {
      this.sliderSmoothing.addEventListener('input', (e) => {
        const val = parseInt(e.target.value, 10);
        this.numSmoothing.value = val;
        if (this.valSmoothing) this.valSmoothing.textContent = `${val}%`;
        settingsManager.set({ aimSmoothing: val });
      });

      this.numSmoothing.addEventListener('change', (e) => {
        const val = Math.max(0, Math.min(100, parseInt(e.target.value, 10) || 0));
        this.numSmoothing.value = val;
        this.sliderSmoothing.value = val;
        if (this.valSmoothing) this.valSmoothing.textContent = `${val}%`;
        settingsManager.set({ aimSmoothing: val });
      });
    }

    // Scoped Sensitivity Sync
    if (this.sliderScopedSens && this.numScopedSens) {
      this.sliderScopedSens.addEventListener('input', (e) => {
        const val = parseFloat(e.target.value);
        this.numScopedSens.value = val.toFixed(2);
        if (this.valScopedSens) this.valScopedSens.textContent = val.toFixed(2);
        settingsManager.set({ scopedSensitivity: val });
      });

      this.numScopedSens.addEventListener('change', (e) => {
        const val = Math.max(0.2, Math.min(2.0, parseFloat(e.target.value) || 0.8));
        this.numScopedSens.value = val.toFixed(2);
        this.sliderScopedSens.value = val;
        if (this.valScopedSens) this.valScopedSens.textContent = val.toFixed(2);
        settingsManager.set({ scopedSensitivity: val });
      });
    }

    // Invert Y-Axis Sync
    if (this.checkInvertY) {
      this.checkInvertY.addEventListener('change', (e) => {
        settingsManager.set({ invertY: e.target.checked });
      });
    }

    // Graphics Quality Presets Sync
    if (this.presetButtons) {
      this.presetButtons.forEach((btn) => {
        btn.addEventListener('click', () => {
          const quality = btn.getAttribute('data-quality');
          settingsManager.set({ graphicsQuality: quality });
        });
      });
    }

    // Top-Right FPS Counter Toggle Sync
    if (this.checkShowFps) {
      this.checkShowFps.addEventListener('change', (e) => {
        settingsManager.set({ showFps: e.target.checked });
      });
    }

    // Crosshair Color Swatches & Picker Sync
    if (this.crosshairSwatchButtons && this.crosshairSwatchButtons.length > 0) {
      this.crosshairSwatchButtons.forEach((btn) => {
        btn.addEventListener('click', () => {
          const color = btn.getAttribute('data-crosshair-color');
          if (color) settingsManager.set({ crosshairColor: color });
        });
      });
    }

    if (this.inputCrosshairColor) {
      this.inputCrosshairColor.addEventListener('input', (e) => {
        settingsManager.set({ crosshairColor: e.target.value });
      });
    }

    // Crosshair Size, Thickness, and Center Gap Sync
    this.bindIntSettingControl({
      slider: this.sliderCrosshairSize,
      numInput: this.numCrosshairSize,
      settingKey: 'crosshairSize',
      min: 2,
      max: 20,
      fallback: 8
    });
    this.bindIntSettingControl({
      slider: this.sliderCrosshairThickness,
      numInput: this.numCrosshairThickness,
      settingKey: 'crosshairThickness',
      min: 1,
      max: 6,
      fallback: 2
    });
    this.bindIntSettingControl({
      slider: this.sliderCrosshairGap,
      numInput: this.numCrosshairGap,
      settingKey: 'crosshairGap',
      min: 0,
      max: 20,
      fallback: 3
    });

    // Synchronize UI whenever settings change
    settingsManager.onChange((settings) => {
      this.syncOptionsUI(settings);
    });
  }

  syncOptionsUI(settings) {
    if (!settings) return;

    if (this.sliderSensitivity && this.numSensitivity) {
      const sens = Number(settings.sensitivity) || 1.0;
      this.sliderSensitivity.value = sens;
      this.numSensitivity.value = sens.toFixed(2);
      if (this.valSensitivity) this.valSensitivity.textContent = sens.toFixed(2);
    }

    if (this.sliderSmoothing && this.numSmoothing) {
      const smooth = Number(settings.aimSmoothing) || 0;
      this.sliderSmoothing.value = smooth;
      this.numSmoothing.value = smooth;
      if (this.valSmoothing) this.valSmoothing.textContent = `${smooth}%`;
    }

    if (this.sliderScopedSens && this.numScopedSens) {
      const scoped = Number(settings.scopedSensitivity) || 0.8;
      this.sliderScopedSens.value = scoped;
      this.numScopedSens.value = scoped.toFixed(2);
      if (this.valScopedSens) this.valScopedSens.textContent = scoped.toFixed(2);
    }

    if (this.checkInvertY) {
      this.checkInvertY.checked = Boolean(settings.invertY);
    }

    // Graphics Preset Buttons Sync
    if (this.presetButtons && this.presetButtons.length > 0) {
      const curQuality = settings.graphicsQuality || 'medium';
      this.presetButtons.forEach((btn) => {
        const q = btn.getAttribute('data-quality');
        btn.classList.toggle('active', q === curQuality);
      });
      if (this.valGraphics) {
        const labels = { low: 'Low (Max FPS)', medium: 'Medium', high: 'High' };
        this.valGraphics.textContent = labels[curQuality] || 'Medium';
      }
    }

    // FPS Counter Toggle & Visibility
    if (this.checkShowFps) {
      this.checkShowFps.checked = Boolean(settings.showFps);
    }

    if (this.fpsCounterEl) {
      const isHUDVisible = (this.hudLayer && this.hudLayer.style.display !== 'none');
      this.fpsCounterEl.style.display = (isHUDVisible && settings.showFps) ? 'flex' : 'none';
    }
    if (this.killfeedEl) {
      const isHUDVisible = (this.hudLayer && this.hudLayer.style.display !== 'none');
      this.killfeedEl.style.top = (isHUDVisible && settings.showFps) ? '60px' : '20px';
    }

    // Bot Difficulty Preset Sync
    if (this.difficultyButtons && this.difficultyButtons.length > 0) {
      const curDifficulty = settings.botDifficulty || 'medium';
      this.difficultyButtons.forEach((btn) => {
        const d = btn.getAttribute('data-difficulty');
        btn.classList.toggle('active', d === curDifficulty);
      });

      const metaByDifficulty = {
        easy: { label: 'Easy', desc: 'Reaction: 450ms • Accuracy: 45% • Speed: Slow', short: '450ms • 45% ACC' },
        medium: { label: 'Medium', desc: 'Reaction: 240ms • Accuracy: 75% • Speed: Standard', short: '240ms • 75% ACC' },
        hard: { label: 'Hard', desc: 'Reaction: 120ms • Accuracy: 90% • Speed: Fast', short: '120ms • 90% ACC' }
      };
      const meta = metaByDifficulty[curDifficulty] || metaByDifficulty.medium;
      if (this.valBotDifficulty) {
        this.valBotDifficulty.textContent = meta.label;
      }
      if (this.descBotDifficulty) {
        this.descBotDifficulty.textContent = meta.desc;
      }
      if (this.mainBotSpecEl) {
        this.mainBotSpecEl.textContent = meta.short;
      }
    }

    if (this.mainOptionsSummaryEl) {
      const sensVal = (Number(settings.sensitivity) || 1.0).toFixed(2);
      const qLabels = { low: 'Low', medium: 'Medium', high: 'High' };
      const qLabel = qLabels[settings.graphicsQuality || 'medium'] || 'Medium';
      this.mainOptionsSummaryEl.textContent = `Sens ${sensVal} • ${qLabel}`;
    }

    // Crosshair Customization & HUD Reticle Sync
    this.applyCrosshairSettings(settings);

    const chColor = (settings.crosshairColor || '#34d399').toLowerCase();
    if (this.crosshairSwatchButtons && this.crosshairSwatchButtons.length > 0) {
      this.crosshairSwatchButtons.forEach((btn) => {
        const swatchColor = (btn.getAttribute('data-crosshair-color') || '').toLowerCase();
        btn.classList.toggle('active', swatchColor === chColor);
      });
    }
    if (this.inputCrosshairColor) {
      this.inputCrosshairColor.value = chColor;
    }
    if (this.valCrosshairColor) {
      this.valCrosshairColor.textContent = chColor.toUpperCase();
    }

    const chSize = Number.isFinite(Number(settings.crosshairSize)) ? Number(settings.crosshairSize) : 8;
    if (this.sliderCrosshairSize) this.sliderCrosshairSize.value = chSize;
    if (this.numCrosshairSize) this.numCrosshairSize.value = chSize;
    if (this.valCrosshairSize) this.valCrosshairSize.textContent = `${chSize}px`;

    const chThickness = Number.isFinite(Number(settings.crosshairThickness)) ? Number(settings.crosshairThickness) : 2;
    if (this.sliderCrosshairThickness) this.sliderCrosshairThickness.value = chThickness;
    if (this.numCrosshairThickness) this.numCrosshairThickness.value = chThickness;
    if (this.valCrosshairThickness) this.valCrosshairThickness.textContent = `${chThickness}px`;

    const chGap = Number.isFinite(Number(settings.crosshairGap)) ? Number(settings.crosshairGap) : 3;
    if (this.sliderCrosshairGap) this.sliderCrosshairGap.value = chGap;
    if (this.numCrosshairGap) this.numCrosshairGap.value = chGap;
    if (this.valCrosshairGap) this.valCrosshairGap.textContent = `${chGap}px`;
  }

  updateFPS(fps, ms) {
    if (!this.fpsCounterEl) return;
    const roundedFps = Math.round(fps);
    if (roundedFps !== this._lastFps) {
      this._lastFps = roundedFps;
      if (this.fpsValEl) this.fpsValEl.textContent = roundedFps;

      const state = roundedFps >= 55 ? 'fps-good' : (roundedFps >= 30 ? 'fps-warn' : 'fps-bad');
      if (state !== this._lastFpsState) {
        this._lastFpsState = state;
        this.fpsCounterEl.classList.remove('fps-good', 'fps-warn', 'fps-bad');
        this.fpsCounterEl.classList.add(state);
      }
    }

    if (this.fpsMsEl) {
      this.fpsMsEl.textContent = `${ms.toFixed(1)} ms`;
    }
  }

  setModeTag(tag) {
    if (this.modeTagEl) {
      const spans = this.modeTagEl.querySelectorAll('span');
      const labelSpan = spans.length > 1 ? spans[spans.length - 1] : null;
      if (labelSpan) {
        labelSpan.textContent = tag;
      } else {
        this.modeTagEl.textContent = tag;
      }
    }
    const upper = String(tag || '').toUpperCase();
    const isP2P = upper.includes('P2P');
    this.scoreboardState.mode = tag || 'BOT DUEL';
    this.scoreboardState.isP2P = isP2P;
    if (!isP2P) {
      this.localTeam = 'blue';
      this.remoteTeam = 'red';
      this.scoreboardState.roomCode = null;
      this.scoreboardState.localPlayer.name = this.localPlayerName || 'PLAYER';
      this.scoreboardState.localPlayer.role = 'YOU';
      this.scoreboardState.localPlayer.ping = 0;
      this.scoreboardState.localPlayer.team = 'blue';
      this.scoreboardState.remotePlayer.name = 'CRIMSON BOT';
      this.scoreboardState.remotePlayer.role = 'BOT';
      this.scoreboardState.remotePlayer.ping = 0;
      this.scoreboardState.remotePlayer.team = 'red';
      this.remotePlayerName = 'CRIMSON BOT';
    } else {
      const isHost = upper.includes('HOST');
      this.scoreboardState.localPlayer.name = this.localPlayerName || (isHost ? 'HOST' : 'CLIENT');
      this.scoreboardState.localPlayer.role = isHost ? 'HOST' : 'CLIENT';
      this.scoreboardState.localPlayer.team = this.localTeam || 'blue';
      if (!this.remotePlayerName || this.remotePlayerName === 'CRIMSON BOT') {
        this.remotePlayerName = isHost ? 'CLIENT' : 'HOST';
      }
      this.scoreboardState.remotePlayer.name = this.remotePlayerName;
      this.scoreboardState.remotePlayer.role = isHost ? 'CLIENT' : 'HOST';
      this.scoreboardState.remotePlayer.team = this.remoteTeam || 'red';
    }
    this.applyBannerTeamStyling();
    this.syncPauseContext();
    if (this.scoreboardVisible) this.renderScoreboard();
  }

  updateScores(playerScore, enemyScore) {
    this.playerScore = playerScore;
    this.enemyScore = enemyScore;
    if (this.scorePlayerEl) this.scorePlayerEl.textContent = playerScore;
    if (this.scoreEnemyEl) this.scoreEnemyEl.textContent = enemyScore;

    if (playerScore === 0 && enemyScore === 0) {
      this.clearKillFeed();
    }

    this.scoreboardState.localPlayer.kills = playerScore;
    this.scoreboardState.localPlayer.deaths = enemyScore;
    this.scoreboardState.remotePlayer.kills = enemyScore;
    this.scoreboardState.remotePlayer.deaths = playerScore;
    this.syncPauseContext();
    if (this.scoreboardVisible) this.renderScoreboard();
  }

  updateTimer(seconds) {
    if (!this.timerEl) return;
    const m = Math.floor(seconds / 60);
    const s = Math.floor(seconds % 60);
    const timerStr = `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
    if (timerStr !== this._lastTimerStr) {
      this._lastTimerStr = timerStr;
      this.timerEl.textContent = timerStr;
    }
  }

  updateVitals(health, armor) {
    const h = Math.max(0, Math.round(health));
    const a = Math.max(0, Math.round(armor));

    if (this.healthEl) this.healthEl.textContent = h;
    if (this.healthBarEl) {
      this.healthBarEl.style.width = `${h}%`;
      this.healthBarEl.style.background = h < 30 ? 'var(--hud-red)' : 'var(--hud-green)';
    }

    if (this.armorEl) this.armorEl.textContent = a;
    if (this.armorBarEl) this.armorBarEl.style.width = `${a}%`;
  }

  updateVelocity(velocity) {
    if (!this.velocityEl) return;
    const speed = Math.hypot(velocity.x, velocity.z);
    const displaySpeed = speed < 0.05 ? 0 : speed;
    const speedStr = displaySpeed.toFixed(1);
    if (speedStr !== this._lastSpeedStr) {
      this._lastSpeedStr = speedStr;
      this.velocityEl.textContent = speedStr;
      this.velocityEl.classList.toggle('accurate', displaySpeed <= 0.5);
    }
  }

  updateTacticalStatus(isCrouching, targetLean) {
    const stance = isCrouching ? 'CROUCH' : 'STAND';
    if (this.stanceEl && stance !== this._lastStance) {
      this._lastStance = stance;
      this.stanceEl.textContent = stance;
    }

    const leanState = targetLean < -0.3 ? -1 : (targetLean > 0.3 ? 1 : 0);
    if (leanState !== this._lastLeanState) {
      this._lastLeanState = leanState;
      if (this.leanL) this.leanL.classList.toggle('active', leanState === -1);
      if (this.leanR) this.leanR.classList.toggle('active', leanState === 1);
      if (this.leanC) this.leanC.classList.toggle('active', leanState === 0);
    }
  }

  updateAmmo(current, reserve, name) {
    if (this.ammoCurEl) this.ammoCurEl.textContent = current;
    if (this.ammoResEl) this.ammoResEl.textContent = reserve;
    if (this.weaponNameEl) this.weaponNameEl.textContent = name;
  }

  updateActiveSlot(slotIndex) {
    const rackSlots = document.querySelectorAll('.rack-slot');
    rackSlots.forEach((slot) => {
      const id = parseInt(slot.getAttribute('data-slot'), 10);
      slot.classList.toggle('active', id === slotIndex);
    });
  }

  setReloading(inProgress, progressRatio = 0) {
    if (!this.reloadTrack) return;
    if (inProgress) {
      this.reloadTrack.classList.add('reloading');
      if (this.reloadProgress) {
        this.reloadProgress.style.width = `${Math.min(100, progressRatio * 100)}%`;
      }
    } else {
      this.reloadTrack.classList.remove('reloading');
      if (this.reloadProgress) {
        this.reloadProgress.style.width = '0%';
      }
    }
  }

  updateCrosshairSpread(baseSpreadPx) {
    if (!this.chTop) return;
    this.chTop.style.transform = `translateY(-${baseSpreadPx}px)`;
    this.chBottom.style.transform = `translateY(${baseSpreadPx}px)`;
    this.chLeft.style.transform = `translateX(-${baseSpreadPx}px)`;
    this.chRight.style.transform = `translateX(${baseSpreadPx}px)`;
  }

  /**
   * Ensures the crosshair hitmarker DOM ticks and state styles are initialized.
   */
  ensureHitmarkerSetup() {
    if (typeof document === 'undefined') return;

    if (!document.getElementById('hitmarker-dynamic-styles') && document.head) {
      const style = document.createElement('style');
      style.id = 'hitmarker-dynamic-styles';
      style.textContent = `
        #hitmarker.hm-enhanced {
          width: 26px;
          height: 26px;
          opacity: 0;
          transform: translate(-50%, -50%) rotate(45deg) scale(1);
          transition: opacity 0.07s ease-out;
          filter: drop-shadow(0 0 1.5px rgba(0, 0, 0, 0.95)) drop-shadow(0 0 5px rgba(255, 255, 255, 0.75));
        }
        #hitmarker.hm-enhanced::before,
        #hitmarker.hm-enhanced::after {
          display: none;
          content: none;
        }
        #hitmarker.hm-enhanced .hm-tick {
          position: absolute;
          background: #ffffff;
          border-radius: 1px;
        }
        #hitmarker.hm-enhanced .hm-t { top: 0; left: 12px; width: 2px; height: 7.5px; }
        #hitmarker.hm-enhanced .hm-b { bottom: 0; left: 12px; width: 2px; height: 7.5px; }
        #hitmarker.hm-enhanced .hm-l { top: 12px; left: 0; width: 7.5px; height: 2px; }
        #hitmarker.hm-enhanced .hm-r { top: 12px; right: 0; width: 7.5px; height: 2px; }

        #hitmarker.hm-enhanced.active {
          opacity: 1;
          animation: hmPopBody 120ms cubic-bezier(0.22, 1, 0.36, 1) forwards;
        }
        #hitmarker.hm-enhanced.headshot {
          filter: drop-shadow(0 0 1.5px rgba(0, 0, 0, 0.95)) drop-shadow(0 0 8px rgba(251, 191, 36, 0.95));
          animation: hmPopHeadshot 165ms cubic-bezier(0.22, 1, 0.36, 1) forwards;
        }
        #hitmarker.hm-enhanced.headshot .hm-tick {
          background: #fbbf24;
        }
        #hitmarker.hm-enhanced.kill {
          width: 30px;
          height: 30px;
          filter: drop-shadow(0 0 2px rgba(0, 0, 0, 0.95)) drop-shadow(0 0 9px rgba(239, 68, 68, 0.95));
          animation: hmPopKill 230ms cubic-bezier(0.22, 1, 0.36, 1) forwards;
        }
        #hitmarker.hm-enhanced.kill .hm-tick {
          background: #ef4444;
        }
        #hitmarker.hm-enhanced.kill .hm-t { left: 13.75px; width: 2.5px; height: 9px; }
        #hitmarker.hm-enhanced.kill .hm-b { left: 13.75px; width: 2.5px; height: 9px; }
        #hitmarker.hm-enhanced.kill .hm-l { top: 13.75px; width: 9px; height: 2.5px; }
        #hitmarker.hm-enhanced.kill .hm-r { top: 13.75px; width: 9px; height: 2.5px; }

        #hitmarker.hm-enhanced.headshot.kill {
          filter: drop-shadow(0 0 2px rgba(0, 0, 0, 0.95))
                  drop-shadow(0 0 7px rgba(251, 191, 36, 0.95))
                  drop-shadow(0 0 12px rgba(239, 68, 68, 0.9));
          animation: hmPopHeadshotKill 250ms cubic-bezier(0.22, 1, 0.36, 1) forwards;
        }
        #hitmarker.hm-enhanced.headshot.kill .hm-t { background: linear-gradient(to bottom, #ef4444, #fbbf24); }
        #hitmarker.hm-enhanced.headshot.kill .hm-b { background: linear-gradient(to top, #ef4444, #fbbf24); }
        #hitmarker.hm-enhanced.headshot.kill .hm-l { background: linear-gradient(to right, #ef4444, #fbbf24); }
        #hitmarker.hm-enhanced.headshot.kill .hm-r { background: linear-gradient(to left, #ef4444, #fbbf24); }

        @keyframes hmPopBody {
          0% { transform: translate(-50%, -50%) rotate(45deg) scale(1.22); }
          100% { transform: translate(-50%, -50%) rotate(45deg) scale(1.0); }
        }
        @keyframes hmPopHeadshot {
          0% { transform: translate(-50%, -50%) rotate(45deg) scale(1.34); }
          100% { transform: translate(-50%, -50%) rotate(45deg) scale(1.06); }
        }
        @keyframes hmPopKill {
          0% { transform: translate(-50%, -50%) rotate(45deg) scale(1.48); }
          45% { transform: translate(-50%, -50%) rotate(45deg) scale(1.18); }
          100% { transform: translate(-50%, -50%) rotate(45deg) scale(1.1); }
        }
        @keyframes hmPopHeadshotKill {
          0% { transform: translate(-50%, -50%) rotate(45deg) scale(1.56); }
          45% { transform: translate(-50%, -50%) rotate(45deg) scale(1.22); }
          100% { transform: translate(-50%, -50%) rotate(45deg) scale(1.14); }
        }
      `;
      document.head.appendChild(style);
    }

    let el = this.hitmarkerEl || document.getElementById('hitmarker');
    if (!el && this.crosshairContainer) {
      el = document.createElement('div');
      el.id = 'hitmarker';
      this.crosshairContainer.appendChild(el);
    }
    if (!el) return;

    if (!el.classList.contains('hm-enhanced')) {
      el.classList.add('hm-enhanced');
      el.innerHTML =
        '<span class="hm-tick hm-t"></span>' +
        '<span class="hm-tick hm-b"></span>' +
        '<span class="hm-tick hm-l"></span>' +
        '<span class="hm-tick hm-r"></span>';
    }
    this.hitmarkerEl = el;
  }

  /**
   * Displays a visual hitmarker centered on the crosshair with distinct styling for
   * body hits (white), headshots (gold), kills (crimson), and headshot kills (crimson-gold).
   */
  showHitmarker(isHeadshot = false, isKill = false) {
    this.ensureHitmarkerSetup();
    const el = this.hitmarkerEl;
    if (!el) return;

    // Preserve higher-priority kill/headshot state if triggered repeatedly within the active window
    const nextHeadshot = Boolean(isHeadshot || (this._hitmarkerState.active && this._hitmarkerState.isHeadshot && this._hitmarkerState.isKill));
    const nextKill = Boolean(isKill || (this._hitmarkerState.active && this._hitmarkerState.isKill));

    this._hitmarkerState = { active: true, isHeadshot: nextHeadshot, isKill: nextKill };

    el.classList.remove('active', 'headshot', 'kill');
    // Force reflow so consecutive shots retrigger the pop animation cleanly
    void el.offsetWidth;

    el.classList.add('active');
    if (nextHeadshot) el.classList.add('headshot');
    if (nextKill) el.classList.add('kill');

    const durationMs = nextKill ? (nextHeadshot ? 250 : 230) : (nextHeadshot ? 165 : 120);
    clearTimeout(this._hitmarkerTimeout);
    this._hitmarkerTimeout = setTimeout(() => {
      this.clearHitmarker();
    }, durationMs);
  }

  clearHitmarker() {
    clearTimeout(this._hitmarkerTimeout);
    this._hitmarkerTimeout = null;
    this._hitmarkerState = { active: false, isHeadshot: false, isKill: false };
    if (this.hitmarkerEl) {
      this.hitmarkerEl.classList.remove('active', 'headshot', 'kill');
    }
  }

  /**
   * Escapes user-provided strings before inserting into HTML templates.
   */
  escapeHtml(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  /**
   * Ensures the top-right kill feed container and fallback styles are available.
   */
  ensureKillFeedSetup() {
    if (typeof document === 'undefined') return;

    if (!this.killfeedEl) {
      const host = this.hudLayer || document.body;
      if (host) {
        const el = document.createElement('div');
        el.id = 'killfeed';
        host.appendChild(el);
        this.killfeedEl = el;
      }
    }

    if (!document.getElementById('killfeed-dynamic-styles') && document.head) {
      const style = document.createElement('style');
      style.id = 'killfeed-dynamic-styles';
      style.textContent = `
        #killfeed {
          position: absolute;
          top: 60px;
          right: 24px;
          display: flex;
          flex-direction: column;
          gap: 6px;
          align-items: flex-end;
          z-index: 25;
          pointer-events: none;
          transition: top 0.18s ease-out;
        }
        .kill-msg.local-killer {
          border-right: 3px solid #38bdf8;
        }
        .kill-msg.local-victim {
          border-right: 3px solid #f43f5e;
        }
      `;
      document.head.appendChild(style);
    }
  }

  clearKillFeed() {
    if (this.killfeedEl) {
      this.killfeedEl.innerHTML = '';
    }
  }

  /**
   * Resolves a participant label using custom player names when available.
   */
  resolveKillFeedName(rawName, isLocal) {
    const clean = String(rawName || '').trim();
    if (!clean) return isLocal ? (this.localPlayerName || 'PLAYER') : 'OPPONENT';
    const upper = clean.toUpperCase();
    if (upper === 'SYSTEM') return 'SYSTEM';
    if (isLocal && (upper === 'PLAYER' || upper === 'YOU' || upper === 'HOST' || upper === 'CLIENT')) {
      return this.localPlayerName || clean;
    }
    if (!isLocal && (upper === 'HOST' || upper === 'CLIENT')) {
      return this.remotePlayerName || clean;
    }
    return clean;
  }

  /**
   * Resolves consistent team/participant identity color class
   */
  getParticipantColorClass(name, isLocal, isSystem = false) {
    const upper = String(name || '').toUpperCase();
    if (isSystem || upper === 'SYSTEM') {
      return 'kill-name-neutral';
    }
    if (this.scoreboardState && this.scoreboardState.isP2P) {
      if (isLocal) return this.localTeam === 'red' ? 'kill-name-enemy' : 'kill-name-player';
      if (isLocal === false) return this.remoteTeam === 'blue' ? 'kill-name-player' : 'kill-name-enemy';
    }
    if (isLocal) return 'kill-name-player';
    if (isLocal === false) return 'kill-name-enemy';
    if (upper === 'PLAYER' || upper === 'YOU') return 'kill-name-player';
    if (upper.includes('BOT') || upper.includes('CRIMSON') || upper.includes('ENEMY') || upper === 'CLIENT' || upper === 'HOST') {
      return 'kill-name-enemy';
    }
    return 'kill-name-neutral';
  }

  /**
   * Adds dynamic Counter-Strike 2 style kill feed announcement with vector silhouettes & badges
   */
  addKillFeedEntry(killer, weapon, victim, isHeadshotOrOptions = false, extraOptions = {}) {
    this.ensureKillFeedSetup();
    if (!this.killfeedEl) return;

    let isHeadshot = false;
    let isJumpShot = false;
    let isNoScope = false;
    let isLocalKiller;
    let isLocalVictim;

    const matchesLocal = (name) => {
      const upper = String(name || '').toUpperCase();
      if (upper === 'PLAYER' || upper === 'YOU') return true;
      if (this.localPlayerName && upper === this.localPlayerName.toUpperCase()) return true;
      return false;
    };

    if (typeof isHeadshotOrOptions === 'boolean') {
      isHeadshot = isHeadshotOrOptions;
      isJumpShot = !!extraOptions.isJumpShot;
      isNoScope = !!extraOptions.isNoScope;
      isLocalKiller = extraOptions.isLocalKiller !== undefined
        ? !!extraOptions.isLocalKiller
        : matchesLocal(killer);
      isLocalVictim = extraOptions.isLocalVictim !== undefined
        ? !!extraOptions.isLocalVictim
        : matchesLocal(victim);
    } else if (typeof isHeadshotOrOptions === 'object' && isHeadshotOrOptions !== null) {
      isHeadshot = !!isHeadshotOrOptions.isHeadshot;
      isJumpShot = !!isHeadshotOrOptions.isJumpShot;
      isNoScope = !!isHeadshotOrOptions.isNoScope;
      isLocalKiller = isHeadshotOrOptions.isLocalKiller !== undefined
        ? !!isHeadshotOrOptions.isLocalKiller
        : matchesLocal(killer);
      isLocalVictim = isHeadshotOrOptions.isLocalVictim !== undefined
        ? !!isHeadshotOrOptions.isLocalVictim
        : matchesLocal(victim);
    } else {
      isLocalKiller = matchesLocal(killer);
      isLocalVictim = matchesLocal(victim);
    }

    const isSystem = String(killer || '').toUpperCase() === 'SYSTEM';
    const displayKiller = this.resolveKillFeedName(killer, isLocalKiller);
    const displayVictim = this.resolveKillFeedName(victim, isLocalVictim);

    const entry = document.createElement('div');
    entry.className = `kill-msg${isLocalKiller ? ' local-killer' : ''}${isLocalVictim ? ' local-victim' : ''}`;

    const weaponSvg = getWeaponSilhouette(weapon);

    // Consistent participant colors based on player vs enemy identity
    const killerColorClass = this.getParticipantColorClass(displayKiller, isLocalKiller, isSystem);
    const victimColorClass = this.getParticipantColorClass(displayVictim, isLocalVictim, isSystem);

    // CS2 Jump Shot (Airborne) badge: airborne player figure leaping with motion lines
    const jumpShotIcon = isJumpShot
      ? `<span class="kill-badge kill-jumpshot" title="Airborne Jump Shot">
          <svg width="18" height="18" viewBox="0 0 20 20" fill="currentColor">
            <circle cx="13" cy="3.5" r="2"/>
            <path d="M11 6 C9.5 6 8.5 7 8 8.5 L9.8 9.2 C10.1 8.3 10.6 7.8 11.5 7.8 C12.2 7.8 12.8 8.2 13.2 8.8 L14.5 11 L12 13 L12.5 16 L14.2 15.2 L13.8 13.8 L16.5 11.5 C17.2 10.8 17.2 9.7 16.5 9 L15 7.5 C14 6.5 12.5 6 11 6 Z"/>
            <path d="M7.5 10 L5 11.5 L5.8 13 L8 11.8 Z"/>
            <path d="M3 15 C5 16 7.5 16 10 15" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" fill="none"/>
            <path d="M4.5 18 C6.5 18.8 8.5 18.8 11 18" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" fill="none"/>
          </svg>
        </span>`
      : '';

    // CS2 No-Scope badge: scoped rifle crosshair with strike-through
    const noScopeIcon = isNoScope
      ? `<span class="kill-badge kill-noscope" title="No-Scope Kill">
          <svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8">
            <circle cx="10" cy="10" r="7" stroke="#e2e8f0"/>
            <line x1="10" y1="3" x2="10" y2="7" stroke="#e2e8f0" stroke-linecap="round"/>
            <line x1="10" y1="13" x2="10" y2="17" stroke="#e2e8f0" stroke-linecap="round"/>
            <line x1="3" y1="10" x2="7" y2="10" stroke="#e2e8f0" stroke-linecap="round"/>
            <line x1="13" y1="10" x2="17" y2="10" stroke="#e2e8f0" stroke-linecap="round"/>
            <line x1="4" y1="4" x2="16" y2="16" stroke="#ef4444" stroke-width="2.2" stroke-linecap="round"/>
          </svg>
        </span>`
      : '';

    // CS2 Headshot badge: target bullseye crosshair with central point
    const hsIcon = isHeadshot
      ? `<span class="kill-badge kill-headshot" title="Headshot">
          <svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="#ef4444" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="10" cy="10" r="7.5"/>
            <line x1="10" y1="1" x2="10" y2="4.5"/>
            <line x1="10" y1="15.5" x2="10" y2="19"/>
            <line x1="1" y1="10" x2="4.5" y2="10"/>
            <line x1="15.5" y1="10" x2="19" y2="10"/>
            <circle cx="10" cy="10" r="2.5" fill="#ef4444"/>
          </svg>
        </span>`
      : '';

    entry.innerHTML = `
      <span class="kill-killer ${killerColorClass}">${this.escapeHtml(displayKiller)}</span>
      ${jumpShotIcon}
      ${noScopeIcon}
      <span class="kill-weapon-container">${weaponSvg}</span>
      ${hsIcon}
      <span class="kill-victim ${victimColorClass}">${this.escapeHtml(displayVictim)}</span>
    `;

    this.killfeedEl.appendChild(entry);

    // Limit maximum stacked entries
    while (this.killfeedEl.children.length > 5) {
      this.killfeedEl.removeChild(this.killfeedEl.firstChild);
    }

    // Auto-remove after 4.2 seconds
    setTimeout(() => {
      entry.style.transition = 'opacity 0.35s ease-out, transform 0.35s ease-out';
      entry.style.opacity = '0';
      entry.style.transform = 'translateX(24px)';
      setTimeout(() => {
        if (entry.parentNode) entry.parentNode.removeChild(entry);
      }, 350);
    }, 4200);
  }

  showGameOver(isWin, title, subtitle, isP2P = false) {
    if (!this.gameOverModal) return;
    this.showScoreboard(false);
    this.gameOverModal.style.display = 'flex';

    const card = this.gameOverModal.querySelector('.game-over-card');
    if (card) {
      card.style.borderColor = isWin ? 'rgba(16, 185, 129, 0.4)' : 'rgba(244, 63, 94, 0.45)';
      card.style.boxShadow = isWin
        ? '0 24px 60px rgba(0, 0, 0, 0.85), 0 0 44px rgba(16, 185, 129, 0.2)'
        : '0 24px 60px rgba(0, 0, 0, 0.85), 0 0 44px rgba(244, 63, 94, 0.25)';
    }

    if (this.gameOverEyebrowEl) {
      this.gameOverEyebrowEl.textContent = isP2P ? 'P2P DUEL // ROUND COMPLETE' : 'BOT DUEL // ROUND COMPLETE';
    }

    if (this.gameOverTitle) {
      this.gameOverTitle.textContent = title;
      this.gameOverTitle.className = `game-over-title ${isWin ? 'win' : 'loss'}`;
    }

    if (this.gameOverSub) {
      this.gameOverSub.textContent = subtitle;
    }

    if (this.gameOverScoreLocalEl) {
      this.gameOverScoreLocalEl.textContent = this.playerScore;
    }
    if (this.gameOverScoreRemoteEl) {
      this.gameOverScoreRemoteEl.textContent = this.enemyScore;
    }
    if (this.gameOverLabelLocalEl) {
      this.gameOverLabelLocalEl.textContent = this.localPlayerName || 'YOU';
    }
    if (this.gameOverLabelRemoteEl) {
      this.gameOverLabelRemoteEl.textContent = this.remotePlayerName || (isP2P ? 'OPPONENT' : 'CRIMSON BOT');
    }

    if (isP2P) {
      this.setRematchBox(false);
      this.setPlayAgainButtonText('Confirm to start round (0/2)', false);
    } else {
      this.setRematchBox(false);
      this.setPlayAgainButtonText('Play Next Round', false);
    }
  }

  setRematchBox(visible, text = '') {
    if (!this.rematchBox) return;
    this.rematchBox.style.display = visible ? 'block' : 'none';
    if (this.rematchText && text) {
      this.rematchText.textContent = text;
    }
  }

  setPlayAgainButtonText(text, disabled = false) {
    if (!this.btnPlayAgain) return;
    this.btnPlayAgain.textContent = text;
    this.btnPlayAgain.disabled = disabled;
    this.btnPlayAgain.style.opacity = disabled ? '0.6' : '1';
    this.btnPlayAgain.style.cursor = disabled ? 'not-allowed' : 'pointer';
  }

  hideGameOver() {
    if (this.gameOverModal) {
      this.gameOverModal.style.display = 'none';
    }
  }

  // =========================================================================
  // PRE-ROUND WEAPON SELECTION & RACK SYNC
  // =========================================================================
  syncLoadoutSummary() {
    if (this.wsSummaryPrimary) {
      const card = document.querySelector(`.ws-weapon-card[data-weapon-id="${this.selectedPrimary}"]`);
      const nameEl = card ? card.querySelector('.ws-weapon-name') : null;
      this.wsSummaryPrimary.textContent = nameEl ? nameEl.textContent : this.selectedPrimary.toUpperCase();
    }
    if (this.wsSummarySecondary) {
      const card = document.querySelector(`.ws-weapon-card[data-weapon-id="${this.selectedSecondary}"]`);
      const nameEl = card ? card.querySelector('.ws-weapon-name') : null;
      this.wsSummarySecondary.textContent = nameEl ? nameEl.textContent : this.selectedSecondary.toUpperCase();
    }
  }

  setupWeaponSelectListeners() {
    // Primary Weapon Card Click
    if (this.primaryCards) {
      this.primaryCards.forEach((card) => {
        card.addEventListener('click', () => {
          if (this.btnLockLoadout && this.btnLockLoadout.disabled) return;
          this.primaryCards.forEach((c) => c.classList.remove('selected'));
          card.classList.add('selected');
          this.selectedPrimary = card.getAttribute('data-weapon-id') || 'ak47';
          this.syncLoadoutSummary();
        });
      });
    }

    // Secondary Weapon Card Click
    if (this.secondaryCards) {
      this.secondaryCards.forEach((card) => {
        card.addEventListener('click', () => {
          if (this.btnLockLoadout && this.btnLockLoadout.disabled) return;
          this.secondaryCards.forEach((c) => c.classList.remove('selected'));
          card.classList.add('selected');
          this.selectedSecondary = card.getAttribute('data-weapon-id') || 'pistol';
          this.syncLoadoutSummary();
        });
      });
    }

    // Lock In & Deploy Button Click
    if (this.btnLockLoadout) {
      this.btnLockLoadout.addEventListener('click', () => {
        if (this.onLockInCallback) {
          this.onLockInCallback(this.selectedPrimary, this.selectedSecondary);
        }
      });
    }

    // Enter key shortcut to deploy when weapon select is open
    if (typeof window !== 'undefined') {
      window.addEventListener('keydown', (e) => {
        if (e.key !== 'Enter' || !this.isWeaponSelectOpen()) return;
        if (this.btnLockLoadout && this.btnLockLoadout.disabled) return;
        if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
        e.preventDefault();
        if (this.btnLockLoadout) {
          this.btnLockLoadout.click();
        }
      });
    }

    this.syncLoadoutSummary();
  }

  showWeaponSelect(visible, isP2P = false) {
    if (!this.weaponSelectModal) return;
    this.weaponSelectModal.style.display = visible ? 'flex' : 'none';

    if (visible) {
      this.showScoreboard(false);
      this.setLockInButtonState(false, 'DEPLOY');
      this.syncLoadoutSummary();
      if (isP2P) {
        this.setLoadoutStatus('SELECT LOADOUT', 'normal');
      } else {
        this.setLoadoutStatus('READY', 'normal');
      }
    }
  }

  setLoadoutStatus(text, mode = 'normal') {
    if (this.wsStatusText) {
      this.wsStatusText.textContent = text;
    }
    if (this.wsStatusDot) {
      if (mode === 'ready') {
        this.wsStatusDot.style.background = 'var(--hud-green)';
        this.wsStatusDot.style.boxShadow = '0 0 8px var(--hud-green)';
      } else if (mode === 'waiting') {
        this.wsStatusDot.style.background = 'var(--accent-orange)';
        this.wsStatusDot.style.boxShadow = '0 0 8px var(--accent-orange)';
      } else {
        this.wsStatusDot.style.background = 'var(--accent-sand)';
        this.wsStatusDot.style.boxShadow = '0 0 6px var(--accent-sand)';
      }
    }
  }

  setLockInButtonState(disabled, text = 'DEPLOY') {
    if (!this.btnLockLoadout) return;
    this.btnLockLoadout.disabled = disabled;
    this.btnLockLoadout.textContent = text;
    this.btnLockLoadout.style.opacity = disabled ? '0.6' : '1';
    this.btnLockLoadout.style.cursor = disabled ? 'not-allowed' : 'pointer';
  }

  onLoadoutLockIn(callback) {
    this.onLockInCallback = callback;
  }

  updateRackLoadout(primaryId, secondaryId) {
    // Sync Primary Slot in HUD Rack
    const primaryCard = document.querySelector(`.ws-weapon-card[data-weapon-id="${primaryId}"]`);
    const rackIcon0 = document.getElementById('rack-icon-0');
    const rackName0 = document.getElementById('rack-name-0');
    if (primaryCard && rackIcon0 && rackName0) {
      const iconWrap = primaryCard.querySelector('.ws-icon-wrap');
      const nameEl = primaryCard.querySelector('.ws-weapon-name');
      if (iconWrap) rackIcon0.innerHTML = iconWrap.innerHTML;
      if (nameEl) rackName0.textContent = nameEl.textContent;
    }

    // Sync Secondary Slot in HUD Rack
    const secondaryCard = document.querySelector(`.ws-weapon-card[data-weapon-id="${secondaryId}"]`);
    const rackIcon1 = document.getElementById('rack-icon-1');
    const rackName1 = document.getElementById('rack-name-1');
    if (secondaryCard && rackIcon1 && rackName1) {
      const iconWrap = secondaryCard.querySelector('.ws-icon-wrap');
      const nameEl = secondaryCard.querySelector('.ws-weapon-name');
      if (iconWrap) rackIcon1.innerHTML = iconWrap.innerHTML;
      if (nameEl) rackName1.textContent = nameEl.textContent;
    }
  }

  // =========================================================================
  // PLAYER CALLSIGN & TAB-ACTIVATED SCOREBOARD
  // =========================================================================
  sanitizePlayerName(rawName) {
    return String(rawName || '')
      .replace(/[\r\n\t]+/g, ' ')
      .trim()
      .slice(0, 16);
  }

  loadSavedPlayerName() {
    try {
      if (typeof localStorage !== 'undefined') {
        return this.sanitizePlayerName(localStorage.getItem(this._playerNameStorageKey) || '');
      }
    } catch (_) {}
    return '';
  }

  savePlayerName(rawName) {
    const clean = this.sanitizePlayerName(rawName);
    this.localPlayerName = clean;
    try {
      if (typeof localStorage !== 'undefined') {
        if (clean) {
          localStorage.setItem(this._playerNameStorageKey, clean);
        } else {
          localStorage.removeItem(this._playerNameStorageKey);
        }
      }
    } catch (_) {}

    if (!this.scoreboardState.isP2P) {
      this.scoreboardState.localPlayer.name = clean || 'PLAYER';
    } else {
      const fallbackRole = this.scoreboardState.localPlayer.role || 'HOST';
      this.scoreboardState.localPlayer.name = clean || fallbackRole;
    }
    if (this.scoreboardVisible) this.renderScoreboard();

    this._playerNameCallbacks.forEach((cb) => {
      try {
        cb(clean);
      } catch (_) {}
    });
    return clean;
  }

  getPlayerName() {
    return this.localPlayerName || '';
  }

  onPlayerNameChange(callback) {
    if (typeof callback === 'function') {
      this._playerNameCallbacks.push(callback);
    }
  }

  setPlayerNames(localName, remoteName) {
    if (localName !== undefined && localName !== null) {
      const cleanLocal = this.sanitizePlayerName(localName);
      if (cleanLocal) {
        this.scoreboardState.localPlayer.name = cleanLocal;
      }
    }
    if (remoteName !== undefined && remoteName !== null) {
      const cleanRemote = this.sanitizePlayerName(remoteName) || 'OPPONENT';
      this.remotePlayerName = cleanRemote;
      this.scoreboardState.remotePlayer.name = cleanRemote;
    }
    if (this.scoreboardVisible) this.renderScoreboard();
  }

  ensureCallsignUI() {
    if (typeof document === 'undefined' || !this.mainMenu) return;

    let bar = document.getElementById('main-callsign-bar');
    if (!bar) {
      const menuActions = this.mainMenu.querySelector('.menu-actions');
      if (!menuActions || !menuActions.parentElement) return;

      bar = document.createElement('div');
      bar.className = 'callsign-bar';
      bar.id = 'main-callsign-bar';
      bar.innerHTML = `
        <label class="callsign-label" for="input-player-callsign">Callsign</label>
        <input
          type="text"
          id="input-player-callsign"
          class="callsign-input"
          maxlength="16"
          placeholder="PLAYER"
          autocomplete="off"
          spellcheck="false"
        />
      `;
      menuActions.insertAdjacentElement('beforebegin', bar);
    }

    const input = bar.querySelector('#input-player-callsign');
    if (input) {
      input.value = this.localPlayerName;
      if (!input.dataset.bound) {
        input.dataset.bound = '1';
        input.addEventListener('keydown', (e) => {
          e.stopPropagation();
          if (e.key === 'Enter') input.blur();
        });
        input.addEventListener('input', (e) => {
          this.savePlayerName(e.target.value);
        });
        input.addEventListener('blur', (e) => {
          const saved = this.savePlayerName(e.target.value);
          e.target.value = saved;
        });
      }
    }
  }

  ensureScoreboardSetup() {
    if (typeof document === 'undefined') return;

    if (!document.getElementById('scoreboard-dynamic-styles') && document.head) {
      const style = document.createElement('style');
      style.id = 'scoreboard-dynamic-styles';
      style.textContent = `
        #scoreboard-overlay {
          position: fixed;
          inset: 0;
          display: none;
          align-items: center;
          justify-content: center;
          pointer-events: none;
          z-index: 60;
          background: radial-gradient(circle at center, rgba(6, 7, 10, 0.35), rgba(4, 5, 8, 0.62));
        }
        .sb-card {
          width: min(640px, 92vw);
          background: rgba(10, 11, 15, 0.92);
          border: 1px solid rgba(255, 255, 255, 0.14);
          border-radius: 12px;
          backdrop-filter: blur(20px);
          -webkit-backdrop-filter: blur(20px);
          box-shadow: 0 24px 64px rgba(0, 0, 0, 0.85), 0 0 0 1px rgba(255, 255, 255, 0.04);
          overflow: hidden;
          animation: sbPopIn 0.12s cubic-bezier(0.16, 1, 0.3, 1);
        }
        @keyframes sbPopIn {
          from { opacity: 0; transform: scale(0.97) translateY(-6px); }
          to { opacity: 1; transform: scale(1) translateY(0); }
        }
        .sb-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          padding: 14px 20px;
          background: rgba(255, 255, 255, 0.03);
          border-bottom: 1px solid rgba(255, 255, 255, 0.08);
        }
        .sb-title-wrap {
          display: flex;
          align-items: center;
          gap: 10px;
        }
        .sb-title {
          font-family: var(--font-display);
          font-size: 14px;
          font-weight: 800;
          letter-spacing: 1.5px;
          text-transform: uppercase;
          color: var(--text-primary);
        }
        .sb-mode-pill {
          font-size: 10px;
          font-weight: 700;
          letter-spacing: 1.2px;
          text-transform: uppercase;
          padding: 3px 9px;
          border-radius: 9999px;
          background: rgba(226, 180, 114, 0.12);
          border: 1px solid rgba(226, 180, 114, 0.32);
          color: var(--accent-sand);
        }
        .sb-score-summary {
          display: flex;
          align-items: center;
          gap: 10px;
          font-family: var(--font-mono);
          font-size: 16px;
          font-weight: 800;
          font-variant-numeric: tabular-nums;
        }
        .sb-score-blue { color: var(--hud-blue); text-shadow: 0 0 10px var(--hud-blue-glow); }
        .sb-score-sep { color: var(--text-muted); font-size: 13px; }
        .sb-score-red { color: var(--hud-red); text-shadow: 0 0 10px var(--hud-red-glow); }
        .sb-table {
          display: flex;
          flex-direction: column;
          padding: 8px 14px 12px;
          gap: 6px;
        }
        .sb-row {
          display: grid;
          grid-template-columns: minmax(0, 1fr) 78px 78px 98px;
          align-items: center;
          gap: 8px;
          padding: 0 12px;
        }
        .sb-row-head {
          padding-top: 6px;
          padding-bottom: 6px;
          font-size: 10px;
          font-weight: 700;
          letter-spacing: 1.4px;
          text-transform: uppercase;
          color: var(--text-muted);
          border-bottom: 1px solid rgba(255, 255, 255, 0.06);
        }
        .sb-col-num {
          text-align: right;
          font-variant-numeric: tabular-nums;
        }
        .sb-player-row {
          padding-top: 11px;
          padding-bottom: 11px;
          border-radius: 8px;
          border: 1px solid rgba(255, 255, 255, 0.07);
          background: rgba(20, 22, 28, 0.72);
          position: relative;
        }
        .sb-player-row.sb-team-blue {
          border-left: 3px solid var(--hud-blue);
          background: linear-gradient(90deg, rgba(56, 189, 248, 0.12), rgba(20, 22, 28, 0.78) 45%);
        }
        .sb-player-row.sb-team-red {
          border-left: 3px solid var(--hud-red);
          background: linear-gradient(90deg, rgba(244, 63, 94, 0.12), rgba(20, 22, 28, 0.78) 45%);
        }
        .sb-player-cell {
          display: flex;
          align-items: center;
          gap: 9px;
          min-width: 0;
        }
        .sb-team-dot {
          width: 8px;
          height: 8px;
          border-radius: 50%;
          flex-shrink: 0;
        }
        .sb-team-blue .sb-team-dot {
          background: var(--hud-blue);
          box-shadow: 0 0 8px var(--hud-blue);
        }
        .sb-team-red .sb-team-dot {
          background: var(--hud-red);
          box-shadow: 0 0 8px var(--hud-red);
        }
        .sb-player-name {
          font-size: 14px;
          font-weight: 700;
          color: var(--text-primary);
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }
        .sb-role-tag {
          font-size: 9px;
          font-weight: 700;
          letter-spacing: 1px;
          text-transform: uppercase;
          padding: 2px 6px;
          border-radius: 4px;
          background: rgba(255, 255, 255, 0.07);
          color: var(--text-secondary);
          flex-shrink: 0;
        }
        .sb-role-tag.is-you {
          background: rgba(56, 189, 248, 0.18);
          color: #7dd3fc;
          border: 1px solid rgba(56, 189, 248, 0.32);
        }
        .sb-stat-val {
          font-family: 'JetBrains Mono', Consolas, monospace !important;
          font-size: 14.5px;
          font-weight: 700;
          color: var(--text-primary);
          text-align: right;
          font-variant-numeric: tabular-nums;
        }
        .sb-ping-cell {
          display: flex;
          align-items: center;
          justify-content: flex-end;
          gap: 6px;
          font-family: 'JetBrains Mono', Consolas, monospace !important;
          font-size: 12.5px;
          font-weight: 700;
          font-variant-numeric: tabular-nums;
        }
        .sb-ping-dot {
          width: 6px;
          height: 6px;
          border-radius: 50%;
          flex-shrink: 0;
        }
        .sb-ping-good { color: #10b981; }
        .sb-ping-good .sb-ping-dot { background: #10b981; box-shadow: 0 0 6px #10b981; }
        .sb-ping-warn { color: #f59e0b; }
        .sb-ping-warn .sb-ping-dot { background: #f59e0b; box-shadow: 0 0 6px #f59e0b; }
        .sb-ping-bad { color: #f43f5e; }
        .sb-ping-bad .sb-ping-dot { background: #f43f5e; box-shadow: 0 0 6px #f43f5e; }
        .sb-ping-local { color: #94a3b8; }
        .sb-ping-local .sb-ping-dot { background: #64748b; }
        .sb-ping-unknown { color: #64748b; }
        .sb-ping-unknown .sb-ping-dot { background: #475569; }
        .sb-footer {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 9px 20px;
          background: rgba(255, 255, 255, 0.02);
          border-top: 1px solid rgba(255, 255, 255, 0.06);
          font-size: 10.5px;
          color: var(--text-muted);
          letter-spacing: 0.4px;
        }
        .sb-keycap {
          display: inline-block;
          padding: 1px 6px;
          border-radius: 4px;
          background: rgba(255, 255, 255, 0.08);
          border: 1px solid rgba(255, 255, 255, 0.14);
          color: var(--text-secondary);
          font-size: 9.5px;
          font-weight: 700;
          letter-spacing: 0.8px;
        }
      `;
      document.head.appendChild(style);
    }

    let overlay = document.getElementById('scoreboard-overlay');
    if (!overlay) {
      const host = this.hudLayer || document.body;
      if (!host) return;
      overlay = document.createElement('div');
      overlay.id = 'scoreboard-overlay';
      overlay.innerHTML = `
        <div class="sb-card">
          <div class="sb-header">
            <div class="sb-title-wrap">
              <span class="sb-title">SCOREBOARD</span>
              <span class="sb-mode-pill" id="sb-mode-pill">BOT DUEL</span>
            </div>
            <div class="sb-score-summary" id="sb-score-summary">
              <span class="sb-score-blue" id="sb-score-local">0</span>
              <span class="sb-score-sep">:</span>
              <span class="sb-score-red" id="sb-score-remote">0</span>
            </div>
          </div>
          <div class="sb-table">
            <div class="sb-row sb-row-head">
              <span>PLAYER</span>
              <span class="sb-col-num">KILLS</span>
              <span class="sb-col-num">DEATHS</span>
              <span class="sb-col-num">PING</span>
            </div>
            <div id="scoreboard-rows"></div>
          </div>
          <div class="sb-footer">
            <span id="sb-footer-status">Offline Match</span>
            <span>Release <span class="sb-keycap">TAB</span> to close</span>
          </div>
        </div>
      `;
      host.appendChild(overlay);
    }

    this.scoreboardEl = overlay;
    this.scoreboardRowsEl = overlay.querySelector('#scoreboard-rows');
    this.scoreboardModeEl = overlay.querySelector('#sb-mode-pill');
    this.scoreboardScoreLocalEl = overlay.querySelector('#sb-score-local');
    this.scoreboardScoreRemoteEl = overlay.querySelector('#sb-score-remote');
    this.scoreboardFooterEl = overlay.querySelector('#sb-footer-status');
  }

  setupScoreboardListeners() {
    if (typeof window === 'undefined') return;

    window.addEventListener('keydown', (e) => {
      if (e.key !== 'Tab' && e.code !== 'Tab') return;

      const tag = e.target && e.target.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      const canShow =
        this.isHUDVisible() &&
        !this.isMainMenuOpen() &&
        !this.isPauseMenuOpen() &&
        !this.isOptionsOpen() &&
        !this.isWeaponSelectOpen() &&
        !this.isGameOverOpen();

      if (!canShow) return;

      e.preventDefault();
      if (!e.repeat) {
        this.showScoreboard(true);
      }
    });

    window.addEventListener('keyup', (e) => {
      if (e.key !== 'Tab' && e.code !== 'Tab') return;
      if (this.scoreboardVisible) {
        e.preventDefault();
        this.showScoreboard(false);
      }
    });

    window.addEventListener('blur', () => {
      if (this.scoreboardVisible) this.showScoreboard(false);
    });

    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        if (document.hidden && this.scoreboardVisible) {
          this.showScoreboard(false);
        }
      });
    }
  }

  showScoreboard(visible) {
    this.ensureScoreboardSetup();
    if (!this.scoreboardEl) return;
    this.scoreboardVisible = Boolean(visible);
    if (this.scoreboardVisible) {
      this.renderScoreboard();
      this.scoreboardEl.style.display = 'flex';
    } else {
      this.scoreboardEl.style.display = 'none';
    }
  }

  setTeams(localTeam = 'blue', remoteTeam = 'red') {
    this.localTeam = localTeam === 'red' ? 'red' : 'blue';
    this.remoteTeam = remoteTeam === 'blue' ? 'blue' : 'red';
    this.scoreboardState.localPlayer.team = this.localTeam;
    this.scoreboardState.remotePlayer.team = this.remoteTeam;
    this.applyBannerTeamStyling();
    if (this.scoreboardVisible) this.renderScoreboard();
  }

  applyBannerTeamStyling() {
    const localClass = this.localTeam === 'red' ? 'team-enemy' : 'team-player';
    const remoteClass = this.remoteTeam === 'blue' ? 'team-player' : 'team-enemy';
    if (this.scorePlayerEl) {
      this.scorePlayerEl.classList.remove('team-player', 'team-enemy');
      this.scorePlayerEl.classList.add(localClass);
    }
    if (this.scoreEnemyEl) {
      this.scoreEnemyEl.classList.remove('team-player', 'team-enemy');
      this.scoreEnemyEl.classList.add(remoteClass);
    }
  }

  updateScoreboardData(data = {}) {
    if (data.mode !== undefined) this.scoreboardState.mode = data.mode;
    if (data.roomCode !== undefined) this.scoreboardState.roomCode = data.roomCode;
    if (data.isP2P !== undefined) this.scoreboardState.isP2P = Boolean(data.isP2P);

    if (data.localPlayer) {
      this.scoreboardState.localPlayer = {
        ...this.scoreboardState.localPlayer,
        ...data.localPlayer
      };
      if (data.localPlayer.team) {
        this.localTeam = data.localPlayer.team === 'red' ? 'red' : 'blue';
        this.scoreboardState.localPlayer.team = this.localTeam;
      }
    }
    if (data.remotePlayer) {
      this.scoreboardState.remotePlayer = {
        ...this.scoreboardState.remotePlayer,
        ...data.remotePlayer
      };
      if (data.remotePlayer.name) {
        this.remotePlayerName = data.remotePlayer.name;
      }
      if (data.remotePlayer.team) {
        this.remoteTeam = data.remotePlayer.team === 'blue' ? 'blue' : 'red';
        this.scoreboardState.remotePlayer.team = this.remoteTeam;
      }
    }

    this.applyBannerTeamStyling();
    if (this.scoreboardVisible) {
      this.renderScoreboard();
    }
  }

  resetScoreboard() {
    this.remotePlayerName = 'CRIMSON BOT';
    this.localTeam = 'blue';
    this.remoteTeam = 'red';
    this.scoreboardState = {
      mode: 'BOT DUEL',
      roomCode: null,
      isP2P: false,
      localPlayer: {
        name: this.localPlayerName || 'PLAYER',
        kills: 0,
        deaths: 0,
        ping: 0,
        role: 'YOU',
        team: 'blue'
      },
      remotePlayer: {
        name: 'CRIMSON BOT',
        kills: 0,
        deaths: 0,
        ping: 0,
        role: 'BOT',
        team: 'red'
      }
    };
    this.applyBannerTeamStyling();
    if (this.scoreboardVisible) {
      this.renderScoreboard();
    }
  }

  formatPingInfo(ping, isBot = false) {
    if (isBot) {
      return { text: '0 ms', cls: 'sb-ping-local' };
    }
    if (typeof ping !== 'number' || Number.isNaN(ping) || ping < 0) {
      return { text: '-- ms', cls: 'sb-ping-unknown' };
    }
    const ms = Math.round(ping);
    if (ms < 60) return { text: `${ms} ms`, cls: 'sb-ping-good' };
    if (ms <= 120) return { text: `${ms} ms`, cls: 'sb-ping-warn' };
    return { text: `${ms} ms`, cls: 'sb-ping-bad' };
  }

  renderScoreboard() {
    if (!this.scoreboardEl || !this.scoreboardRowsEl) return;

    const state = this.scoreboardState;
    if (this.scoreboardModeEl) {
      this.scoreboardModeEl.textContent = state.roomCode
        ? `${state.mode} • ${state.roomCode}`
        : state.mode;
    }

    if (this.scoreboardScoreLocalEl) {
      this.scoreboardScoreLocalEl.textContent = state.localPlayer.kills ?? 0;
      const localTeam = state.localPlayer.team || this.localTeam || 'blue';
      this.scoreboardScoreLocalEl.className = localTeam === 'red' ? 'sb-score-red' : 'sb-score-blue';
    }
    if (this.scoreboardScoreRemoteEl) {
      this.scoreboardScoreRemoteEl.textContent = state.remotePlayer.kills ?? 0;
      const remoteTeam = state.remotePlayer.team || this.remoteTeam || 'red';
      this.scoreboardScoreRemoteEl.className = remoteTeam === 'blue' ? 'sb-score-blue' : 'sb-score-red';
    }

    if (this.scoreboardFooterEl) {
      this.scoreboardFooterEl.textContent = state.isP2P
        ? 'P2P Direct Match • Live RTT Ping'
        : 'Offline Practice vs AI';
    }

    const entries = [
      { ...state.localPlayer, isLocal: true, isBot: false },
      { ...state.remotePlayer, isLocal: false, isBot: !state.isP2P }
    ];

    entries.sort((a, b) => {
      if ((b.kills || 0) !== (a.kills || 0)) return (b.kills || 0) - (a.kills || 0);
      if ((a.deaths || 0) !== (b.deaths || 0)) return (a.deaths || 0) - (b.deaths || 0);
      return a.isLocal ? -1 : 1;
    });

    this.scoreboardRowsEl.innerHTML = entries.map((p) => {
      const resolvedTeam = p.team || (p.isLocal ? 'blue' : 'red');
      const teamClass = resolvedTeam === 'red' ? 'sb-team-red' : 'sb-team-blue';
      const pingInfo = this.formatPingInfo(p.ping, p.isBot);
      const roleLabel = p.isLocal ? 'YOU' : (p.role || (p.isBot ? 'BOT' : 'PEER'));
      const roleClass = p.isLocal ? 'sb-role-tag is-you' : 'sb-role-tag';
      const kills = Number.isFinite(p.kills) ? p.kills : 0;
      const deaths = Number.isFinite(p.deaths) ? p.deaths : 0;

      return `
        <div class="sb-row sb-player-row ${teamClass}">
          <div class="sb-player-cell">
            <span class="sb-team-dot"></span>
            <span class="sb-player-name">${this.escapeHtml(p.name || 'PLAYER')}</span>
            <span class="${roleClass}">${this.escapeHtml(roleLabel)}</span>
          </div>
          <span class="sb-stat-val">${kills}</span>
          <span class="sb-stat-val">${deaths}</span>
          <div class="sb-ping-cell ${pingInfo.cls}">
            <span class="sb-ping-dot"></span>
            <span>${pingInfo.text}</span>
          </div>
        </div>
      `;
    }).join('');
  }

  // =========================================================================
  // MULTIPLAYER LOBBY UI (SHAREABLE CODE, PLAYER LIST, TEAM SELECTION, START)
  // =========================================================================
  getShareableRoomUrl(roomCode) {
    if (!roomCode) return '';
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('room', roomCode);
      return url.toString();
    } catch (_) {
      return roomCode;
    }
  }

  async copyTextToClipboard(text) {
    if (!text) return false;
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch (_) {}
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.left = '-9999px';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return Boolean(ok);
    } catch (_) {
      return false;
    }
  }

  flashCopyFeedback(el, tempText, restoreTextOrGetter) {
    if (!el) return;
    const prevTimer = this._copyCodeTimers.get(el);
    if (prevTimer) clearTimeout(prevTimer);
    el.textContent = tempText;
    el.classList.add('copied');
    const timer = setTimeout(() => {
      el.classList.remove('copied');
      el.textContent = typeof restoreTextOrGetter === 'function'
        ? restoreTextOrGetter()
        : restoreTextOrGetter;
      this._copyCodeTimers.delete(el);
    }, 1300);
    this._copyCodeTimers.set(el, timer);
  }

  buildLobbyMarkup(prefix) {
    const isHostPrefix = prefix === 'host';
    const statusMsgId = isHostPrefix ? 'host-status-msg' : 'join-lobby-status-msg';
    const rolePill = isHostPrefix ? 'HOST' : 'CLIENT';
    return `
      <div class="mp-lobby-header">
        <div class="mp-lobby-title-wrap">
          <span class="panel-title">Multiplayer Lobby</span>
          <span class="mp-role-pill ${isHostPrefix ? 'is-host' : ''}">${rolePill}</span>
        </div>
        <button type="button" class="mp-btn-ghost" id="btn-${prefix}-leave">Leave</button>
      </div>

      <div class="mp-section">
        <div class="mp-section-head">
          <span class="mp-label">Shareable Room Code</span>
          <span class="mp-hint">Click code or copy invite link</span>
        </div>
        <div class="mp-code-row">
          <div class="room-code-display mp-code-box" id="${prefix}-room-code" title="Click to copy room code">GENERATING...</div>
          <button type="button" class="mp-btn-action" id="btn-${prefix}-copy-code">Copy Code</button>
          <button type="button" class="mp-btn-action mp-btn-link" id="btn-${prefix}-copy-link">Copy Link</button>
        </div>
      </div>

      <div class="mp-section">
        <div class="mp-section-head">
          <span class="mp-label">Team Selection</span>
          ${isHostPrefix ? '<button type="button" class="mp-btn-ghost mp-btn-swap" id="btn-host-swap-teams">Swap Teams</button>' : '<span class="mp-hint">Pick your side</span>'}
        </div>
        <div class="mp-team-grid">
          <button type="button" class="mp-team-card mp-team-blue" data-team="blue" id="${prefix}-team-blue">
            <div class="mp-team-card-top">
              <span class="mp-team-dot"></span>
              <span class="mp-team-name">BLUE TEAM</span>
            </div>
            <span class="mp-team-slot-info" data-team-info="blue">Open</span>
          </button>
          <button type="button" class="mp-team-card mp-team-red" data-team="red" id="${prefix}-team-red">
            <div class="mp-team-card-top">
              <span class="mp-team-dot"></span>
              <span class="mp-team-name">RED TEAM</span>
            </div>
            <span class="mp-team-slot-info" data-team-info="red">Open</span>
          </button>
        </div>
        <div class="mp-team-warning" id="${prefix}-team-warning" style="display: none;">
          Both players are on the same team — switch to opposing teams to start.
        </div>
      </div>

      <div class="mp-section">
        <div class="mp-section-head">
          <span class="mp-label">Players</span>
          <span class="mp-count-pill" id="${prefix}-player-count">1 / 2</span>
        </div>
        <div class="mp-player-list" id="${prefix}-player-list"></div>
      </div>

      <div class="status-text mp-status-row">
        <div class="status-dot" id="${prefix}-status-dot"></div>
        <span id="${statusMsgId}">Waiting for opponent...</span>
      </div>

      ${isHostPrefix
        ? '<button type="button" class="btn btn-primary mp-start-btn" id="btn-start-hosted-game" disabled>Start Match</button>'
        : '<div class="mp-client-wait-banner" id="join-wait-banner">Waiting for host to start the match...</div>'}
    `;
  }

  ensureMultiplayerLobbyUI() {
    if (typeof document === 'undefined') return;

    if (!document.getElementById('mp-lobby-dynamic-styles') && document.head) {
      const style = document.createElement('style');
      style.id = 'mp-lobby-dynamic-styles';
      style.textContent = `
        .mp-lobby-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          padding-bottom: 8px;
          border-bottom: 1px solid rgba(255, 255, 255, 0.08);
        }
        .mp-lobby-title-wrap {
          display: flex;
          align-items: center;
          gap: 8px;
        }
        .mp-role-pill {
          font-size: 9.5px;
          font-weight: 700;
          letter-spacing: 1px;
          padding: 2px 7px;
          border-radius: 9999px;
          background: rgba(56, 189, 248, 0.14);
          border: 1px solid rgba(56, 189, 248, 0.35);
          color: #7dd3fc;
          text-transform: uppercase;
        }
        .mp-role-pill.is-host {
          background: rgba(226, 180, 114, 0.14);
          border-color: rgba(226, 180, 114, 0.38);
          color: var(--accent-sand);
        }
        .mp-btn-ghost {
          background: rgba(255, 255, 255, 0.04);
          border: 1px solid rgba(255, 255, 255, 0.12);
          color: var(--text-secondary);
          border-radius: 6px;
          padding: 4px 10px;
          font-size: 11px;
          font-weight: 700;
          letter-spacing: 0.6px;
          text-transform: uppercase;
          cursor: pointer;
          transition: all 0.15s ease;
        }
        .mp-btn-ghost:hover {
          color: var(--text-primary);
          border-color: rgba(255, 255, 255, 0.28);
          background: rgba(255, 255, 255, 0.08);
        }
        .mp-section {
          display: flex;
          flex-direction: column;
          gap: 7px;
        }
        .mp-section-head {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
        }
        .mp-label {
          font-size: 10.5px;
          font-weight: 700;
          letter-spacing: 1.2px;
          text-transform: uppercase;
          color: var(--text-secondary);
        }
        .mp-hint {
          font-size: 10.5px;
          color: var(--text-muted);
        }
        .mp-code-row {
          display: grid;
          grid-template-columns: minmax(0, 1fr) auto auto;
          gap: 8px;
          align-items: stretch;
        }
        .mp-code-box {
          padding: 9px 12px;
          font-size: 16px;
          letter-spacing: 2px;
          display: flex;
          align-items: center;
          justify-content: center;
        }
        .mp-code-box.copied {
          border-color: var(--hud-green);
          color: var(--hud-green);
          background: rgba(16, 185, 129, 0.1);
        }
        .mp-btn-action {
          background: rgba(255, 255, 255, 0.06);
          border: 1px solid rgba(255, 255, 255, 0.14);
          color: var(--text-primary);
          border-radius: 8px;
          padding: 0 11px;
          font-size: 11px;
          font-weight: 700;
          letter-spacing: 0.6px;
          text-transform: uppercase;
          cursor: pointer;
          white-space: nowrap;
          transition: all 0.15s ease;
        }
        .mp-btn-action:hover {
          background: rgba(255, 255, 255, 0.12);
          border-color: rgba(255, 255, 255, 0.28);
        }
        .mp-btn-action.mp-btn-link {
          border-color: rgba(226, 180, 114, 0.35);
          color: var(--accent-sand);
          background: rgba(226, 180, 114, 0.08);
        }
        .mp-btn-action.mp-btn-link:hover {
          background: rgba(226, 180, 114, 0.16);
          border-color: var(--accent-sand);
        }
        .mp-btn-action.copied {
          border-color: var(--hud-green);
          color: var(--hud-green);
          background: rgba(16, 185, 129, 0.14);
        }
        .mp-team-grid {
          display: grid;
          grid-template-columns: repeat(2, 1fr);
          gap: 8px;
        }
        .mp-team-card {
          background: rgba(20, 22, 28, 0.85);
          border: 1px solid rgba(255, 255, 255, 0.1);
          border-radius: 8px;
          padding: 9px 11px;
          display: flex;
          flex-direction: column;
          align-items: flex-start;
          gap: 4px;
          cursor: pointer;
          transition: all 0.15s ease;
          text-align: left;
        }
        .mp-team-card:hover {
          background: rgba(28, 30, 38, 0.95);
          border-color: rgba(255, 255, 255, 0.22);
        }
        .mp-team-card-top {
          display: flex;
          align-items: center;
          gap: 7px;
        }
        .mp-team-dot {
          width: 8px;
          height: 8px;
          border-radius: 50%;
          flex-shrink: 0;
        }
        .mp-team-blue .mp-team-dot {
          background: var(--hud-blue);
          box-shadow: 0 0 8px var(--hud-blue);
        }
        .mp-team-red .mp-team-dot {
          background: var(--hud-red);
          box-shadow: 0 0 8px var(--hud-red);
        }
        .mp-team-name {
          font-size: 12px;
          font-weight: 700;
          letter-spacing: 0.8px;
          color: var(--text-primary);
        }
        .mp-team-slot-info {
          font-size: 10.5px;
          color: var(--text-muted);
          padding-left: 15px;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
          max-width: 100%;
        }
        .mp-team-blue.selected {
          border-color: var(--hud-blue);
          background: linear-gradient(135deg, rgba(56, 189, 248, 0.16), rgba(20, 22, 28, 0.92));
          box-shadow: 0 0 14px rgba(56, 189, 248, 0.2);
        }
        .mp-team-blue.selected .mp-team-slot-info { color: #7dd3fc; font-weight: 700; }
        .mp-team-red.selected {
          border-color: var(--hud-red);
          background: linear-gradient(135deg, rgba(244, 63, 94, 0.16), rgba(20, 22, 28, 0.92));
          box-shadow: 0 0 14px rgba(244, 63, 94, 0.2);
        }
        .mp-team-red.selected .mp-team-slot-info { color: #fda4af; font-weight: 700; }
        .mp-team-warning {
          font-size: 11px;
          color: #fbbf24;
          background: rgba(245, 158, 11, 0.1);
          border: 1px solid rgba(245, 158, 11, 0.3);
          border-radius: 6px;
          padding: 6px 10px;
        }
        .mp-count-pill {
          font-size: 10px;
          font-weight: 700;
          padding: 2px 7px;
          border-radius: 9999px;
          background: rgba(255, 255, 255, 0.06);
          border: 1px solid rgba(255, 255, 255, 0.12);
          color: var(--text-secondary);
        }
        .mp-player-list {
          display: flex;
          flex-direction: column;
          gap: 6px;
        }
        .mp-player-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
          padding: 8px 11px;
          border-radius: 8px;
          background: rgba(20, 22, 28, 0.78);
          border: 1px solid rgba(255, 255, 255, 0.08);
        }
        .mp-player-row.team-blue {
          border-left: 3px solid var(--hud-blue);
          background: linear-gradient(90deg, rgba(56, 189, 248, 0.1), rgba(20, 22, 28, 0.85) 55%);
        }
        .mp-player-row.team-red {
          border-left: 3px solid var(--hud-red);
          background: linear-gradient(90deg, rgba(244, 63, 94, 0.1), rgba(20, 22, 28, 0.85) 55%);
        }
        .mp-player-row.empty {
          border-style: dashed;
          border-color: rgba(255, 255, 255, 0.12);
          background: rgba(255, 255, 255, 0.02);
          color: var(--text-muted);
          font-size: 11.5px;
        }
        .mp-player-left {
          display: flex;
          align-items: center;
          gap: 7px;
          min-width: 0;
        }
        .mp-player-name {
          font-size: 12.5px;
          font-weight: 700;
          color: var(--text-primary);
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }
        .mp-player-right {
          display: flex;
          align-items: center;
          gap: 8px;
          flex-shrink: 0;
        }
        .mp-team-badge {
          font-size: 9px;
          font-weight: 700;
          letter-spacing: 0.8px;
          text-transform: uppercase;
          padding: 2px 6px;
          border-radius: 4px;
        }
        .mp-team-badge.blue {
          background: rgba(56, 189, 248, 0.15);
          color: #7dd3fc;
          border: 1px solid rgba(56, 189, 248, 0.35);
        }
        .mp-team-badge.red {
          background: rgba(244, 63, 94, 0.15);
          color: #fda4af;
          border: 1px solid rgba(244, 63, 94, 0.35);
        }
        .mp-ping-tag {
          font-family: 'JetBrains Mono', Consolas, monospace !important;
          font-size: 11px;
          font-weight: 700;
        }
        .mp-status-row {
          padding-top: 2px;
        }
        .status-dot.ready {
          background: var(--hud-green);
          box-shadow: 0 0 8px var(--hud-green);
        }
        .status-dot.error {
          background: var(--hud-red);
          box-shadow: 0 0 8px var(--hud-red);
        }
        .mp-start-btn {
          width: 100%;
          margin-top: 2px;
        }
        .mp-start-btn:disabled {
          opacity: 0.45;
          cursor: not-allowed;
          transform: none !important;
          box-shadow: none !important;
          background: rgba(255, 92, 40, 0.25);
          border-color: rgba(255, 255, 255, 0.12);
        }
        .mp-client-wait-banner {
          text-align: center;
          font-size: 11.5px;
          font-weight: 700;
          letter-spacing: 0.6px;
          color: var(--accent-sand);
          background: rgba(226, 180, 114, 0.08);
          border: 1px solid rgba(226, 180, 114, 0.25);
          border-radius: 8px;
          padding: 10px 14px;
        }
      `;
      document.head.appendChild(style);
    }

    if (this.hostPanel && !this.hostPanel.querySelector('#host-player-list')) {
      this.hostPanel.innerHTML = this.buildLobbyMarkup('host');
      this.bindLobbyContainerEvents(this.hostPanel, 'host');
    }

    if (this.joinPanel && !document.getElementById('join-lobby-wrap')) {
      const existingInput = this.joinPanel.querySelector('#join-room-input');
      const existingConfirm = this.joinPanel.querySelector('#btn-confirm-join');
      const existingStatusBox = this.joinPanel.querySelector('#join-status-box');
      const existingStatusMsg = this.joinPanel.querySelector('#join-status-msg');

      const connectWrap = document.createElement('div');
      connectWrap.id = 'join-connect-wrap';
      connectWrap.style.display = 'flex';
      connectWrap.style.flexDirection = 'column';
      connectWrap.style.gap = '10px';

      const headerRow = document.createElement('div');
      headerRow.className = 'mp-lobby-header';
      headerRow.innerHTML = `
        <span class="panel-title">Enter Room Code</span>
        <button type="button" class="mp-btn-ghost" id="btn-join-cancel">Cancel</button>
      `;

      const inputRow = document.createElement('div');
      inputRow.className = 'input-row';
      if (existingInput) inputRow.appendChild(existingInput);
      if (existingConfirm) inputRow.appendChild(existingConfirm);

      connectWrap.appendChild(headerRow);
      connectWrap.appendChild(inputRow);
      if (existingStatusBox) {
        if (existingStatusMsg && !existingStatusBox.contains(existingStatusMsg)) {
          existingStatusBox.appendChild(existingStatusMsg);
        }
        connectWrap.appendChild(existingStatusBox);
      }

      const lobbyWrap = document.createElement('div');
      lobbyWrap.id = 'join-lobby-wrap';
      lobbyWrap.style.display = 'none';
      lobbyWrap.style.flexDirection = 'column';
      lobbyWrap.style.gap = '12px';
      lobbyWrap.innerHTML = this.buildLobbyMarkup('join');

      this.joinPanel.innerHTML = '';
      this.joinPanel.appendChild(connectWrap);
      this.joinPanel.appendChild(lobbyWrap);

      this.bindLobbyContainerEvents(lobbyWrap, 'join');
      const cancelBtn = connectWrap.querySelector('#btn-join-cancel');
      if (cancelBtn) {
        cancelBtn.addEventListener('click', () => {
          if (this._lobbyCallbacks.onLeaveLobby) this._lobbyCallbacks.onLeaveLobby();
        });
      }
    }
  }

  bindLobbyContainerEvents(container, prefix) {
    if (!container) return;

    const codeBox = container.querySelector(`#${prefix}-room-code`);
    const copyCodeBtn = container.querySelector(`#btn-${prefix}-copy-code`);
    const copyLinkBtn = container.querySelector(`#btn-${prefix}-copy-link`);
    const leaveBtn = container.querySelector(`#btn-${prefix}-leave`);
    const swapBtn = container.querySelector('#btn-host-swap-teams');
    const startBtn = container.querySelector('#btn-start-hosted-game');
    const teamBtns = container.querySelectorAll('.mp-team-card[data-team]');

    const handleCopyCode = async () => {
      if (!this._lobbyRoomCode) return;
      await this.copyTextToClipboard(this._lobbyRoomCode);
      if (codeBox) this.flashCopyFeedback(codeBox, 'COPIED!', () => this._lobbyRoomCode || 'GENERATING...');
      if (copyCodeBtn) this.flashCopyFeedback(copyCodeBtn, 'Copied!', 'Copy Code');
    };

    if (codeBox) codeBox.addEventListener('click', handleCopyCode);
    if (copyCodeBtn) copyCodeBtn.addEventListener('click', handleCopyCode);

    if (copyLinkBtn) {
      copyLinkBtn.addEventListener('click', async () => {
        if (!this._lobbyRoomCode) return;
        const shareUrl = this.getShareableRoomUrl(this._lobbyRoomCode);
        await this.copyTextToClipboard(shareUrl);
        this.flashCopyFeedback(copyLinkBtn, 'Link Copied!', 'Copy Link');
      });
    }

    if (leaveBtn) {
      leaveBtn.addEventListener('click', () => {
        if (this._lobbyCallbacks.onLeaveLobby) this._lobbyCallbacks.onLeaveLobby();
      });
    }

    if (swapBtn) {
      swapBtn.addEventListener('click', () => {
        if (this._lobbyCallbacks.onSwapTeams) this._lobbyCallbacks.onSwapTeams();
      });
    }

    if (startBtn) {
      startBtn.addEventListener('click', () => {
        if (this._lobbyCallbacks.onStartMatch) this._lobbyCallbacks.onStartMatch();
      });
    }

    teamBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const team = btn.getAttribute('data-team');
        if (team && this._lobbyCallbacks.onSelectTeam) {
          this._lobbyCallbacks.onSelectTeam(team);
        }
      });
    });
  }

  setLobbyCallbacks(callbacks = {}) {
    this._lobbyCallbacks = { ...this._lobbyCallbacks, ...callbacks };
  }

  updateMultiplayerLobby(state = {}) {
    this.ensureMultiplayerLobbyUI();
    const isHost = Boolean(state.isHost);
    const isConnected = Boolean(state.isConnected);
    const roomCode = state.roomCode || null;
    this._lobbyRoomCode = roomCode;

    const prefix = isHost ? 'host' : 'join';
    const root = isHost ? this.hostPanel : document.getElementById('join-lobby-wrap');

    if (!isHost) {
      const connectWrap = document.getElementById('join-connect-wrap');
      if (connectWrap) connectWrap.style.display = isConnected ? 'none' : 'flex';
      if (root) root.style.display = isConnected ? 'flex' : 'none';
      if (!isConnected) return;
    }

    if (!root) return;

    const codeBox = root.querySelector(`#${prefix}-room-code`);
    if (codeBox && !codeBox.classList.contains('copied')) {
      codeBox.textContent = roomCode || 'GENERATING...';
    }

    const players = Array.isArray(state.players) ? state.players : [];
    const localPlayer = players.find((p) => p.isLocal) || null;
    const remotePlayer = players.find((p) => !p.isLocal) || null;
    const localTeam = (localPlayer && localPlayer.team) || state.localTeam || 'blue';
    const remoteTeam = (remotePlayer && remotePlayer.team) || state.remoteTeam || 'red';

    const blueCard = root.querySelector(`#${prefix}-team-blue`);
    const redCard = root.querySelector(`#${prefix}-team-red`);
    if (blueCard) blueCard.classList.toggle('selected', localTeam === 'blue');
    if (redCard) redCard.classList.toggle('selected', localTeam === 'red');

    const formatTeamOccupants = (teamKey) => {
      const occupants = players.filter((p) => p.team === teamKey);
      if (occupants.length === 0) return 'Open';
      return occupants.map((p) => (p.isLocal ? `${p.name} (You)` : p.name)).join(' • ');
    };
    const blueInfo = root.querySelector('[data-team-info="blue"]');
    const redInfo = root.querySelector('[data-team-info="red"]');
    if (blueInfo) blueInfo.textContent = formatTeamOccupants('blue');
    if (redInfo) redInfo.textContent = formatTeamOccupants('red');

    const hasTeamConflict = Boolean(isConnected && remotePlayer && localTeam === remoteTeam);
    const warningEl = root.querySelector(`#${prefix}-team-warning`);
    if (warningEl) {
      warningEl.style.display = hasTeamConflict ? 'block' : 'none';
    }

    const swapBtn = root.querySelector('#btn-host-swap-teams');
    if (swapBtn) {
      swapBtn.style.display = isConnected ? 'inline-block' : 'none';
    }

    const countEl = root.querySelector(`#${prefix}-player-count`);
    if (countEl) {
      countEl.textContent = `${players.length} / 2`;
    }

    const listEl = root.querySelector(`#${prefix}-player-list`);
    if (listEl) {
      const rowsHtml = players.map((p) => {
        const team = p.team === 'red' ? 'red' : 'blue';
        const pingInfo = p.isLocal
          ? { text: 'LOCAL', cls: 'sb-ping-local' }
          : this.formatPingInfo(p.ping, false);
        const hostTag = p.isHost ? '<span class="sb-role-tag">HOST</span>' : '';
        const youTag = p.isLocal ? '<span class="sb-role-tag is-you">YOU</span>' : '';
        return `
          <div class="mp-player-row team-${team}">
            <div class="mp-player-left">
              <span class="sb-team-dot"></span>
              <span class="mp-player-name">${this.escapeHtml(p.name || 'PLAYER')}</span>
              ${hostTag}
              ${youTag}
            </div>
            <div class="mp-player-right">
              <span class="mp-team-badge ${team}">${team.toUpperCase()}</span>
              <span class="mp-ping-tag ${pingInfo.cls}">${pingInfo.text}</span>
            </div>
          </div>
        `;
      }).join('');

      const emptyRow = players.length < 2
        ? `<div class="mp-player-row empty">
            <span>Waiting for opponent to join...</span>
            <span>Share room code</span>
          </div>`
        : '';

      listEl.innerHTML = rowsHtml + emptyRow;
    }

    const statusDot = root.querySelector(`#${prefix}-status-dot`);
    const statusMsg = root.querySelector(isHost ? '#host-status-msg' : '#join-lobby-status-msg');
    if (statusMsg && state.statusText) {
      statusMsg.textContent = state.statusText;
    }
    if (statusDot) {
      statusDot.classList.remove('ready', 'error');
      if (state.statusTone === 'ready') statusDot.classList.add('ready');
      else if (state.statusTone === 'error') statusDot.classList.add('error');
    }

    if (isHost) {
      const startBtn = document.getElementById('btn-start-hosted-game');
      if (startBtn) {
        startBtn.style.display = 'flex';
        startBtn.disabled = !isConnected || hasTeamConflict;
      }
    } else {
      const waitBanner = root.querySelector('#join-wait-banner');
      if (waitBanner) {
        waitBanner.textContent = hasTeamConflict
          ? 'Both players are on the same team — switch sides so host can start.'
          : 'Waiting for host to start the match...';
      }
    }
  }

  resetMultiplayerLobby() {
    this._lobbyRoomCode = null;
    this.localTeam = 'blue';
    this.remoteTeam = 'red';

    const hostCodeDisplay = document.getElementById('host-room-code');
    const hostStatusMsg = document.getElementById('host-status-msg');
    const hostStatusDot = document.getElementById('host-status-dot');
    const btnStartHostedGame = document.getElementById('btn-start-hosted-game');
    const hostPlayerList = document.getElementById('host-player-list');
    const hostPlayerCount = document.getElementById('host-player-count');
    const hostTeamWarning = document.getElementById('host-team-warning');

    if (hostCodeDisplay) {
      hostCodeDisplay.classList.remove('copied');
      hostCodeDisplay.textContent = 'GENERATING...';
    }
    if (hostStatusMsg) hostStatusMsg.textContent = 'Initializing PeerJS broker session...';
    if (hostStatusDot) hostStatusDot.classList.remove('ready', 'error');
    if (btnStartHostedGame) {
      btnStartHostedGame.style.display = 'flex';
      btnStartHostedGame.disabled = true;
    }
    if (hostPlayerList) hostPlayerList.innerHTML = '';
    if (hostPlayerCount) hostPlayerCount.textContent = '1 / 2';
    if (hostTeamWarning) hostTeamWarning.style.display = 'none';

    const joinConnectWrap = document.getElementById('join-connect-wrap');
    const joinLobbyWrap = document.getElementById('join-lobby-wrap');
    const joinStatusBox = document.getElementById('join-status-box');
    const joinStatusMsg = document.getElementById('join-status-msg');
    const btnConfirmJoin = document.getElementById('btn-confirm-join');

    if (joinConnectWrap) joinConnectWrap.style.display = 'flex';
    if (joinLobbyWrap) joinLobbyWrap.style.display = 'none';
    if (joinStatusBox) joinStatusBox.style.display = 'none';
    if (joinStatusMsg) joinStatusMsg.textContent = '';
    if (btnConfirmJoin) {
      btnConfirmJoin.disabled = false;
      btnConfirmJoin.textContent = 'Connect';
    }

    if (this.hostPanel) this.hostPanel.style.display = 'none';
    if (this.joinPanel) this.joinPanel.style.display = 'none';
  }
}
