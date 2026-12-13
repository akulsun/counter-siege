import * as THREE from 'three';
import { GameMap } from './map.js';
import { Player } from './player.js';
import { SoundSystem } from './audio.js';
import { WeaponSystem } from './weapons.js';
import { Bot } from './bot.js';
import { UIController } from './ui.js';
import { NetworkManager } from './network.js';
import { settingsManager } from './settings.js';

class Game {
  constructor() {
    this.canvas = document.getElementById('game-canvas');
    this.initRenderer();
    this.initScene();

    // UI Controller
    this.ui = new UIController();

    // Audio & Systems
    this.sound = new SoundSystem();
    this.sound.setCamera(this.camera);
    this.map = new GameMap(this.scene);
    this.player = new Player(this.camera, this.canvas, this.map);
    this.weapons = new WeaponSystem(this.camera, this.scene, this.player, this.sound, this.map);

    // Directional audio proxies & gunfire VFX for Bot & Remote P2P opponent
    this._remoteMuzzlePos = new THREE.Vector3();
    this._remoteAimDir = new THREE.Vector3();
    this._remoteTracerEnd = new THREE.Vector3();
    this._remoteHitNormal = new THREE.Vector3();
    this._remoteNormalMatrix = new THREE.Matrix3();
    this._remoteRaycaster = new THREE.Raycaster();
    this.remoteMuzzleLight = new THREE.PointLight(0xffb44c, 0, 8, 1.5);
    this.scene.add(this.remoteMuzzleLight);
    this.remoteFlashTimer = 0;
    this.remoteFlashDuration = 0.075;
    this.remoteFlashBaseIntensity = 8.5;

    this.botSound = this.sound.createDirectionalProxy(() => (
      this.bot ? this.bot.getMuzzlePosition() : null
    ));
    const baseRemoteSound = this.sound.createDirectionalProxy(() => this.getRemoteMuzzlePosition());
    this.remoteSound = {
      ...baseRemoteSound,
      playGunshot: (type, pos) => {
        baseRemoteSound.playGunshot(type, pos);
        if (type && type !== 'knife') {
          this.triggerRemoteFireEffects(type);
        }
      }
    };

    this.botStepTracker = { lastPos: null, distance: 0 };
    this.remoteStepTracker = { lastPos: null, distance: 0 };

    // 1v1 Bot AI (Active by default for solo practice)
    this.bot = new Bot(this.scene, this.map, this.player, this.botSound);
    this.weapons.targets = [this.bot];

    // Serverless WebRTC Network Manager (routes remote gunfire through spatialized remoteSound)
    const networkGameView = new Proxy(this, {
      get: (target, prop) => {
        if (prop === 'sound') return target.remoteSound;
        const val = target[prop];
        return typeof val === 'function' ? val.bind(target) : val;
      }
    });
    this.network = new NetworkManager(networkGameView);

    // Scores & Round State
    this.playerScore = 0;
    this.enemyScore = 0;
    this.matchTime = 105;
    this.isRunning = false;
    this.roundOver = false;
    this.myRematchConfirmed = false;
    this.peerRematchConfirmed = false;

    // Loadout State
    this.selectedPrimary = 'ak47';
    this.selectedSecondary = 'pistol';
    this.localLoadoutReady = false;
    this.peerLoadoutReady = false;

    // Real-Time FPS & Performance Monitor Tracking
    this.fpsFrames = 0;
    this.lastFpsUpdate = performance.now();
    this.currentFps = 60;
    this.currentFrameMs = 16.6;

    // Connect Callbacks & Events
    this.setupGameEvents();
    this.setupUIBindings();
    this.setupResizeListener();

    // Listen to tactical graphics / performance settings
    settingsManager.onChange((s) => this.applySettings(s));

    // Explicitly initialize UI and game state
    this.ui.showMainMenu(true);
    this.ui.showHUD(false);
    this.ui.showWeaponSelect(false);
    this.ui.showPauseMenu(false);
    this.ui.hideOptionsModal();
    this.ui.hideGameOver();
    this.weapons.viewmodelHolder.visible = false;
    this.player.canLock = false;

    // Render loop
    this.clock = new THREE.Clock();
    this.animate = this.animate.bind(this);
    requestAnimationFrame(this.animate);
  }

  initRenderer() {
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      powerPreference: 'high-performance',
      stencil: false,
      depth: true
    });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
  }

  applySettings(settings) {
    if (!this.renderer) return;

    const quality = settings.graphicsQuality || 'medium';
    let targetPixelRatio = 1.0;

    if (quality === 'low') {
      // Maximum framerate optimization: cap resolution at 1.0, disable heavy shadows
      targetPixelRatio = Math.min(window.devicePixelRatio, 1.0);
      this.renderer.shadowMap.enabled = false;
    } else if (quality === 'medium') {
      // Balanced: 1.0x native, fast PCF shadows
      targetPixelRatio = Math.min(window.devicePixelRatio, 1.0);
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFShadowMap;
    } else { // high
      // Quality: up to 1.5x pixel ratio, soft PCF shadows
      targetPixelRatio = Math.min(window.devicePixelRatio, 1.5);
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    }

    this.renderer.setPixelRatio(targetPixelRatio);

    if (this.map && this.map.applyGraphicsQuality) {
      this.map.applyGraphicsQuality(quality);
    }
  }

  initScene() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xa7c2de);
    this.scene.fog = new THREE.FogExp2(0xd1c1a5, 0.012);

    this.camera = new THREE.PerspectiveCamera(
      78,
      window.innerWidth / window.innerHeight,
      0.05,
      500
    );

    this.menuCamera = new THREE.PerspectiveCamera(
      60,
      window.innerWidth / window.innerHeight,
      0.1,
      500
    );
    this.menuCamera.position.set(14, 9.0, 14);
    this.menuCamera.lookAt(0, 2.2, 0);
  }

  setupGameEvents() {
    // Player Footsteps
    this.player.onFootstep = () => {
      this.sound.playFootstep();
      if (this.bot && !this.bot.isDead) {
        this.bot.onPlayerFootstep(this.player.position, this.player.isCrouching);
      }
    };

    // Weapon Network Broadcasts & Bot Audio Alert
    this.weapons.onFire = (weaponId) => {
      if (this.network.isConnected) {
        this.network.sendPacket({ type: 'fire', weaponId });
      }
      if (this.bot && !this.bot.isDead) {
        this.bot.onPlayerGunfire(this.player.position);
      }
    };

    this.weapons.onTargetHit = (hitTarget, damage, isHeadshot) => {
      if (this.network.isConnected && hitTarget === this.network.remotePlayer) {
        this.network.sendPacket({ type: 'hit', damage, isHeadshot });
        if (hitTarget.isDead) {
          const isJumpShot = !this.player.isGrounded;
          const isScoped = Boolean(this.weapons.isScoped || (this.player && this.player.isScoped));
          const weaponId = this.weapons.currentWeapon.id;
          const isNoScope = (weaponId === 'awp' && !isScoped);
          this.network.sendPacket({
            type: 'p2p_elimination',
            shooterIsHost: this.network.isHost,
            weapon: weaponId,
            isHeadshot,
            isJumpShot,
            isNoScope
          });
          this.handleP2POutcome(true, isHeadshot, weaponId, { isJumpShot, isNoScope });
        }
      }
    };

    // Player Takes Damage
    const damageFlash = document.getElementById('damage-flash');
    this.player.onDamage = (health, armor, attackerPosition, info = {}) => {
      // Audio feedback: shield hit/break vs health flesh damage
      if (info.shieldBroken) {
        this.sound.playShieldBreak();
      } else if (info.shieldDamage > 0 && (!info.healthDamage || info.healthDamage === 0)) {
        this.sound.playShieldHit();
      }

      // Visual feedback: blue pulse for shield damage, red pulse for health damage
      if (info.healthDamage > 0) {
        damageFlash.style.background = 'radial-gradient(circle at center, transparent 40%, rgba(255, 40, 40, 0.65) 100%)';
      } else {
        damageFlash.style.background = 'radial-gradient(circle at center, transparent 45%, rgba(77, 179, 255, 0.55) 100%)';
      }

      damageFlash.style.opacity = '0.7';
      setTimeout(() => { damageFlash.style.opacity = '0'; }, 180);
      this.ui.updateVitals(health, armor);

      if ((health <= 0 || this.player.isDead) && !this.roundOver) {
        if (this.network.isConnected) {
          this.network.sendPacket({
            type: 'p2p_elimination',
            shooterIsHost: !this.network.isHost,
            weapon: 'ak47',
            isHeadshot: false
          });
          this.handleP2POutcome(false, false, 'ak47');
        } else {
          this.roundOver = true;
          this.weapons.resetAllAmmo();
          this.enemyScore++;
          this.ui.updateScores(this.playerScore, this.enemyScore);
          this.ui.addKillFeedEntry('CRIMSON BOT', 'ak47', 'PLAYER', {
            isHeadshot: false,
            isJumpShot: false,
            isLocalKiller: false,
            isLocalVictim: true
          });

          setTimeout(() => {
            this.ui.showGameOver(false, 'Round Lost', 'You were eliminated by the opponent.', false);
            if (document.exitPointerLock) document.exitPointerLock();
          }, 800);
        }
      }
    };

    // Bot Elimination Callback
    this.setupBotDeathCallback();
  }

  setupBotDeathCallback() {
    if (!this.bot) return;
    this.bot.onDeath = (isHeadshot) => {
      if (this.roundOver) return;
      this.roundOver = true;

      const isJumpShot = !this.player.isGrounded;
      const isScoped = Boolean(this.weapons.isScoped || (this.player && this.player.isScoped));
      const weaponId = this.weapons.currentWeapon.id;
      const isNoScope = (weaponId === 'awp' && !isScoped);

      this.weapons.resetAllAmmo();
      this.playerScore++;
      this.ui.updateScores(this.playerScore, this.enemyScore);

      this.ui.addKillFeedEntry('PLAYER', weaponId, 'CRIMSON BOT', {
        isHeadshot,
        isJumpShot,
        isNoScope,
        isLocalKiller: true,
        isLocalVictim: false
      });

      setTimeout(() => {
        const sub = isHeadshot ? 'Precision Headshot Elimination (+300 PTS)' : 'Opponent eliminated.';
        this.ui.showGameOver(true, 'Round Won', sub, false);
        if (document.exitPointerLock) document.exitPointerLock();
      }, 900);
    };
  }

  setupUIBindings() {
    const btnPlayBot = document.getElementById('btn-play-bot');
    const btnResume = document.getElementById('btn-resume');
    const btnRestart = document.getElementById('btn-restart');
    const btnLeaveMenu = document.getElementById('btn-leave-menu');
    const btnPlayAgain = document.getElementById('btn-play-again');
    const btnGameOverExit = document.getElementById('btn-gameover-exit');

    // Weapon Loadout Lock-in
    this.ui.onLoadoutLockIn((primary, secondary) => {
      this.handleLoadoutLockIn(primary, secondary);
    });

    // Start Practice Match
    btnPlayBot.addEventListener('click', () => {
      this.sound.ensureContext();

      // Crucial: Disconnect and clean up any active P2P session
      if (this.network) {
        this.network.disconnect();
      }

      this.playerScore = 0;
      this.enemyScore = 0;
      this.ui.updateScores(0, 0);

      this.ui.showMainMenu(false);
      this.ui.showHUD(true);
      this.ui.setModeTag('BOT DUEL');

      // Ensure Bot is enabled and in the scene
      if (!this.bot) {
        this.bot = new Bot(this.scene, this.map, this.player, this.botSound);
        this.setupBotDeathCallback();
      } else {
        if (!this.scene.children.includes(this.bot.root)) {
          this.scene.add(this.bot.root);
        }
      }
      this.weapons.targets = [this.bot];

      this.openLoadoutSelect(false);
    });

    // Pause Menu Handlers
    document.addEventListener('pointerlockchange', () => {
      const isLocked = (document.pointerLockElement === this.canvas);
      if (!isLocked && this.isRunning && !this.roundOver) {
        if (!this.ui.isOptionsOpen()) {
          this.ui.showPauseMenu(true);
        }
        if (this.player) this.player.canLock = false;
      } else if (isLocked) {
        this.ui.showPauseMenu(false);
        this.ui.showMainMenu(false);
        this.ui.hideOptionsModal();
        if (this.player) this.player.canLock = true;
      }
    });

    // Escape Key handler to close Options Modal or toggle Pause Menu
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' || e.code === 'Escape') {
        if (this.ui.isOptionsOpen()) {
          e.preventDefault();
          this.ui.showOptionsModal(false);
          return;
        }

        if (this.isRunning && !this.roundOver) {
          if (this.ui.isPauseMenuOpen()) {
            e.preventDefault();
            btnResume.click();
          } else if (
            document.pointerLockElement !== this.canvas &&
            !this.ui.isWeaponSelectOpen() &&
            !this.ui.isGameOverOpen()
          ) {
            e.preventDefault();
            this.ui.showPauseMenu(true);
            if (this.player) this.player.canLock = false;
          }
        }
      }
    });

    btnResume.addEventListener('click', () => {
      this.ui.showPauseMenu(false);
      this.ui.hideOptionsModal();
      if (this.player) this.player.canLock = true;
      try {
        const lock = this.canvas.requestPointerLock();
        if (lock && typeof lock.catch === 'function') lock.catch(() => {});
      } catch (_) {}
    });

    btnRestart.addEventListener('click', () => {
      this.ui.showPauseMenu(false);
      this.ui.hideOptionsModal();
      const isP2P = Boolean(this.network && this.network.isConnected);
      if (isP2P) {
        this.network.sendPacket({ type: 'reset_round' });
      }
      this.openLoadoutSelect(isP2P);
    });

    btnLeaveMenu.addEventListener('click', () => {
      this.ui.showPauseMenu(false);
      this.ui.hideOptionsModal();
      this.ui.showWeaponSelect(false);
      this.ui.showHUD(false);
      this.ui.showMainMenu(true);
      this.isRunning = false;
      this.roundOver = false;
      this.player.canLock = false;
      this.weapons.viewmodelHolder.visible = false;
      this.weapons.clearEffects();
      this.clearRemoteFireEffects();
      if (document.exitPointerLock) document.exitPointerLock();

      // Disconnect P2P session if active
      if (this.network) {
        this.network.disconnect();
      }
    });

    // Game Over Handlers
    btnPlayAgain.addEventListener('click', () => {
      if (this.network && this.network.isConnected) {
        this.handleP2PRematchClick();
      } else {
        this.ui.hideGameOver();
        this.ui.hideOptionsModal();
        this.openLoadoutSelect(false);
      }
    });

    btnGameOverExit.addEventListener('click', () => {
      // Disconnect P2P session if active
      if (this.network) {
        this.network.disconnect();
      }
      this.ui.hideGameOver();
      this.ui.hideOptionsModal();
      this.ui.showWeaponSelect(false);
      this.ui.showHUD(false);
      this.ui.showMainMenu(true);
      this.isRunning = false;
      this.roundOver = false;
      this.player.canLock = false;
      this.weapons.viewmodelHolder.visible = false;
      this.weapons.clearEffects();
      this.clearRemoteFireEffects();
      if (document.exitPointerLock) document.exitPointerLock();
    });

    // Test shortcut: press 'K' or click mode-tag to preview CS2 killfeed entries
    window.addEventListener('keydown', (e) => {
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
      if (e.key === 'k' || e.key === 'K' || e.code === 'KeyK') {
        this.triggerTestKillFeed();
      }
    });

    const modeTag = document.getElementById('mode-tag');
    if (modeTag) {
      modeTag.style.cursor = 'pointer';
      modeTag.title = 'Click to preview killfeed';
      modeTag.addEventListener('click', () => {
        this.triggerTestKillFeed();
      });
    }

    window.testKillFeed = () => this.triggerTestKillFeed();
  }

  triggerTestKillFeed() {
    if (!this.ui) return;
    this.ui.addKillFeedEntry('PLAYER', 'ak47', 'CRIMSON BOT', { isHeadshot: true, isJumpShot: false, isLocalKiller: true });
    setTimeout(() => {
      this.ui.addKillFeedEntry('PLAYER', 'awp', 'CRIMSON BOT', { isHeadshot: true, isJumpShot: true, isNoScope: true, isLocalKiller: true });
    }, 200);
    setTimeout(() => {
      this.ui.addKillFeedEntry('CRIMSON BOT', 'deagle', 'PLAYER', { isHeadshot: true, isJumpShot: false, isLocalVictim: true });
    }, 400);
    setTimeout(() => {
      this.ui.addKillFeedEntry('PLAYER', 'knife', 'CRIMSON BOT', { isHeadshot: false, isJumpShot: true, isLocalKiller: true });
    }, 600);
    setTimeout(() => {
      this.ui.addKillFeedEntry('PLAYER', 'shotgun', 'CRIMSON BOT', { isHeadshot: true, isJumpShot: false, isLocalKiller: true });
    }, 800);
  }

  handleP2POutcome(isWinner, isHeadshot = false, weaponName = 'ak47', extraOptions = {}) {
    if (this.roundOver) return;
    this.roundOver = true;
    this.weapons.resetAllAmmo();

    const myRole = this.network.isHost ? 'HOST' : 'CLIENT';
    const peerRole = this.network.isHost ? 'CLIENT' : 'HOST';
    const killer = isWinner ? myRole : peerRole;
    const victim = isWinner ? peerRole : myRole;

    if (isWinner) {
      this.playerScore++;
    } else {
      this.enemyScore++;
    }

    this.ui.updateScores(this.playerScore, this.enemyScore);
    this.ui.addKillFeedEntry(killer, weaponName, victim, {
      isHeadshot,
      isJumpShot: !!extraOptions.isJumpShot,
      isNoScope: !!extraOptions.isNoScope,
      isLocalKiller: isWinner,
      isLocalVictim: !isWinner
    });

    const title = isWinner ? 'Round Won' : 'Round Lost';
    const subtitle = isWinner
      ? (isHeadshot ? 'Precision Headshot Elimination (+300 PTS)' : 'Opponent eliminated.')
      : 'You were eliminated by the opponent.';

    setTimeout(() => {
      this.ui.showGameOver(isWinner, title, subtitle, true);
      if (document.exitPointerLock) document.exitPointerLock();
    }, 700);
  }

  handleP2PRematchClick() {
    if (this.myRematchConfirmed) return;
    this.myRematchConfirmed = true;

    this.network.sendPacket({ type: 'rematch_confirm' });

    if (this.peerRematchConfirmed) {
      this.ui.setPlayAgainButtonText('Confirm to start round (2/2)', true);
      setTimeout(() => {
        this.resetRematchState();
        this.ui.hideGameOver();
        this.openLoadoutSelect(true);
      }, 500);
    } else {
      this.ui.setPlayAgainButtonText('Confirm to start round (1/2)', true);
    }
  }

  handlePeerRematchConfirm() {
    this.peerRematchConfirmed = true;

    if (this.myRematchConfirmed) {
      this.ui.setPlayAgainButtonText('Confirm to start round (2/2)', true);
      setTimeout(() => {
        this.resetRematchState();
        this.ui.hideGameOver();
        this.openLoadoutSelect(true);
      }, 500);
    } else {
      this.ui.setPlayAgainButtonText('Confirm to start round (1/2)', false);
    }
  }

  handlePeerRematchExit() {
    this.peerRematchConfirmed = false;
    this.ui.showWeaponSelect(false);
    if (this.isRunning && !this.roundOver) {
      this.roundOver = true;
      this.weapons.resetAllAmmo();
      this.ui.showGameOver(true, 'Round Won', 'Opponent left the match.', true);
      if (document.exitPointerLock) document.exitPointerLock();
    }
    this.ui.setRematchBox(true, 'Opponent left the match.');
    this.ui.setPlayAgainButtonText('Opponent Left', true);
  }

  resetRematchState() {
    this.myRematchConfirmed = false;
    this.peerRematchConfirmed = false;
  }

  openLoadoutSelect(isP2P = false) {
    this.isRunning = false;
    this.roundOver = false;
    this.localLoadoutReady = false;
    this.peerLoadoutReady = false;
    this.player.canLock = false;
    this.weapons.viewmodelHolder.visible = false;
    this.weapons.clearEffects();
    this.clearRemoteFireEffects();
    if (this.network && this.network.remotePlayer) {
      this.network.remotePlayer.resetInterpolation();
    }

    if (document.exitPointerLock) {
      document.exitPointerLock();
    }

    this.ui.showMainMenu(false);
    this.ui.showPauseMenu(false);
    this.ui.hideOptionsModal();
    this.ui.showWeaponSelect(true, isP2P);
  }

  handleLoadoutLockIn(primaryId, secondaryId) {
    this.selectedPrimary = primaryId;
    this.selectedSecondary = secondaryId;
    this.weapons.setLoadout(primaryId, secondaryId);
    this.ui.updateRackLoadout(primaryId, secondaryId);

    const isP2P = Boolean(this.network && this.network.isConnected);
    if (!isP2P) {
      this.ui.showWeaponSelect(false);
      this.startRound();
    } else {
      this.localLoadoutReady = true;
      this.network.sendPacket({
        type: 'loadout_ready',
        primary: primaryId,
        secondary: secondaryId
      });

      if (this.peerLoadoutReady) {
        this.ui.setLoadoutStatus('BOTH PLAYERS READY (2/2) — DEPLOYING...', 'ready');
        this.ui.setLockInButtonState(true, 'Both Ready (2/2)');
        setTimeout(() => {
          this.ui.showWeaponSelect(false);
          this.startRound();
        }, 400);
      } else {
        this.ui.setLoadoutStatus('WAITING FOR OPPONENT... (1/2 READY)', 'waiting');
        this.ui.setLockInButtonState(true, 'Waiting for opponent (1/2)');
      }
    }
  }

  handlePeerLoadoutReady(data) {
    this.peerLoadoutReady = true;

    if (this.localLoadoutReady) {
      this.ui.setLoadoutStatus('BOTH PLAYERS READY (2/2) — DEPLOYING...', 'ready');
      this.ui.setLockInButtonState(true, 'Both Ready (2/2)');
      setTimeout(() => {
        this.ui.showWeaponSelect(false);
        this.startRound();
      }, 400);
    } else {
      this.ui.setLoadoutStatus('OPPONENT READY (1/2) — LOCK IN YOUR LOADOUT', 'waiting');
    }
  }

  startRound() {
    this.roundOver = false;
    this.isRunning = true;
    this.matchTime = 105;
    this.resetRematchState();

    this.ui.showMainMenu(false);
    this.ui.showPauseMenu(false);
    this.ui.hideOptionsModal();
    this.ui.showWeaponSelect(false);
    this.ui.hideGameOver();
    this.ui.showHUD(true);

    // Determine spawn positions and facing yaw
    const isP2P = Boolean(this.network && this.network.isConnected);
    const isHost = Boolean(this.network && this.network.isHost);

    let mySpawn = this.map.playerSpawn;
    let myYaw = 0;
    let remoteSpawn = this.map.botSpawn;
    let remoteYaw = Math.PI;

    if (isP2P) {
      if (isHost) {
        // Host: South spawn (0, 1.0, 18), faces North (yaw = 0)
        mySpawn = this.map.playerSpawn;
        myYaw = 0;
        // Remote Client: North spawn (0, 1.0, -18), faces South (yaw = Math.PI)
        remoteSpawn = this.map.botSpawn;
        remoteYaw = Math.PI;
      } else {
        // Client: North spawn (0, 1.0, -18), faces South (yaw = Math.PI)
        mySpawn = this.map.botSpawn;
        myYaw = Math.PI;
        // Remote Host: South spawn (0, 1.0, 18), faces North (yaw = 0)
        remoteSpawn = this.map.playerSpawn;
        remoteYaw = 0;
      }
    }

    this.player.respawn(mySpawn, myYaw);
    this.sound.updateListener(this.camera);
    this.resetFootstepTrackers();

    if (this.bot) {
      this.bot.respawn();
    }

    if (this.network && this.network.remotePlayer) {
      this.network.remotePlayer.respawn(remoteSpawn, remoteYaw);
    }

    this.weapons.resetAllAmmo();
    this.weapons.clearEffects();
    this.clearRemoteFireEffects();
    this.weapons.selectWeapon(0);
    this.weapons.viewmodelHolder.visible = true;
    this.player.canLock = true;
    this.ui.updateRackLoadout(this.selectedPrimary, this.selectedSecondary);

    this.ui.updateVitals(100, 100);
    this.weapons.updateHUD();
    try {
      const lock = this.canvas.requestPointerLock();
      if (lock && typeof lock.catch === 'function') lock.catch(() => {});
    } catch (_) {}
  }

  setupResizeListener() {
    window.addEventListener('resize', () => {
      const width = window.innerWidth;
      const height = window.innerHeight;
      this.camera.aspect = width / height;
      this.camera.updateProjectionMatrix();
      if (this.menuCamera) {
        this.menuCamera.aspect = width / height;
        this.menuCamera.updateProjectionMatrix();
      }
      this.renderer.setSize(width, height);
      const settings = settingsManager.get();
      const quality = settings.graphicsQuality || 'medium';
      const maxDpr = quality === 'high' ? 1.5 : 1.0;
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, maxDpr));
    });
  }

  getRemoteMuzzlePosition() {
    const remote = this.network && this.network.remotePlayer;
    if (!remote) return null;
    const crouchAmount = typeof remote.crouchAmount === 'number'
      ? remote.crouchAmount
      : (remote.isCrouching ? 1 : 0);
    const eyeY = THREE.MathUtils.lerp(1.05, 0.72, crouchAmount);
    const yaw = remote.yaw || 0;
    const leanRightOffset = (remote.lean || 0) * 0.42;
    const forwardX = -Math.sin(yaw);
    const forwardZ = -Math.cos(yaw);
    const rightX = Math.cos(yaw);
    const rightZ = -Math.sin(yaw);
    return this._remoteMuzzlePos.set(
      remote.position.x + forwardX * 0.45 + rightX * (0.25 + leanRightOffset),
      remote.position.y + eyeY,
      remote.position.z + forwardZ * 0.45 + rightZ * (0.25 + leanRightOffset)
    );
  }

  triggerRemoteFireEffects(weaponId) {
    const remote = this.network && this.network.remotePlayer;
    const muzzlePos = this.getRemoteMuzzlePosition();
    if (!remote || !muzzlePos || remote.isDead) return;

    const weaponDef = this.weapons && this.weapons.allWeapons ? this.weapons.allWeapons[weaponId] : null;
    const mScale = (weaponDef && weaponDef.muzzleScale) ? weaponDef.muzzleScale : 1.0;

    // Brief dynamic muzzle flash lighting at remote player's barrel
    this.remoteMuzzleLight.position.copy(muzzlePos);
    this.remoteFlashBaseIntensity = 8.0 * mScale;
    this.remoteMuzzleLight.intensity = this.remoteFlashBaseIntensity;
    this.remoteFlashTimer = this.remoteFlashDuration;

    // Brief bullet tracer line + impact particle burst along remote aim
    const yaw = remote.yaw || 0;
    const pitch = remote.pitch || 0;
    const cosPitch = Math.cos(pitch);
    this._remoteAimDir.set(
      -Math.sin(yaw) * cosPitch,
      Math.sin(pitch),
      -Math.cos(yaw) * cosPitch
    ).normalize();

    this._remoteRaycaster.set(muzzlePos, this._remoteAimDir);
    this._remoteRaycaster.near = 0.1;
    this._remoteRaycaster.far = 120;

    const mapHits = this._remoteRaycaster.intersectObjects(this.map.colliderMeshes, false);
    const tracerOpts = weaponDef
      ? this.weapons.getWeaponTracerOptions(weaponDef)
      : { color: 0xffe68a, duration: 0.072, opacity: 0.85 };

    if (mapHits.length > 0) {
      const hit = mapHits[0];
      this.weapons.spawnTracer(muzzlePos, hit.point, tracerOpts);
      if (hit.face) {
        this._remoteNormalMatrix.getNormalMatrix(hit.object.matrixWorld);
        this._remoteHitNormal.copy(hit.face.normal).applyMatrix3(this._remoteNormalMatrix).normalize();
      } else {
        this._remoteHitNormal.copy(this._remoteAimDir).negate();
      }
      this.weapons.spawnImpactBurst(hit.point, this._remoteHitNormal, { isPlayer: false, count: 6 });
    } else {
      this._remoteTracerEnd.copy(muzzlePos).addScaledVector(this._remoteAimDir, 90);
      this.weapons.spawnTracer(muzzlePos, this._remoteTracerEnd, tracerOpts);
    }
  }

  clearRemoteFireEffects() {
    this.remoteFlashTimer = 0;
    if (this.remoteMuzzleLight) {
      this.remoteMuzzleLight.intensity = 0;
    }
  }

  resetFootstepTrackers() {
    this.botStepTracker.lastPos = null;
    this.botStepTracker.distance = 0;
    this.remoteStepTracker.lastPos = null;
    this.remoteStepTracker.distance = 0;
  }

  updateEntityFootsteps(entity, tracker, dt) {
    if (!entity || entity.isDead) {
      tracker.lastPos = null;
      tracker.distance = 0;
      return;
    }

    const pos = entity.position;
    if (!tracker.lastPos) {
      tracker.lastPos = pos.clone();
      return;
    }

    const dx = pos.x - tracker.lastPos.x;
    const dz = pos.z - tracker.lastPos.z;
    const dy = Math.abs(pos.y - tracker.lastPos.y);
    const horizDist = Math.hypot(dx, dz);
    tracker.lastPos.copy(pos);

    // Ignore spawns or teleports
    if (horizDist > 2.0 || dy > 1.5) {
      tracker.distance = 0;
      return;
    }

    // Ignore tiny interpolation residuals when stationary
    const speed = dt > 0 ? horizDist / dt : 0;
    if (speed < 0.3) return;

    tracker.distance += horizDist;
    const baseInterval = (this.player && this.player.stepInterval) || 1.9;
    const threshold = entity.isCrouching ? (baseInterval * 1.3) : baseInterval;
    if (tracker.distance >= threshold) {
      tracker.distance = 0;
      const volumeScale = entity.isCrouching ? 0.35 : 1.0;
      this.sound.playFootstep(pos, volumeScale);
    }
  }

  animate() {
    requestAnimationFrame(this.animate);
    const dt = this.clock.getDelta();

    // High-precision rolling FPS & latency monitor (updates 4 times a second)
    this.fpsFrames++;
    const now = performance.now();
    const elapsed = now - this.lastFpsUpdate;
    if (elapsed >= 250) {
      this.currentFps = (this.fpsFrames * 1000) / elapsed;
      this.currentFrameMs = elapsed / Math.max(1, this.fpsFrames);
      this.ui.updateFPS(this.currentFps, this.currentFrameMs);
      this.fpsFrames = 0;
      this.lastFpsUpdate = now;
    }

    if (this.isRunning) {
      this.player.update(dt);
      this.sound.updateListener(this.camera);

      if (this.bot && !this.roundOver) {
        this.bot.update(dt);
        this.updateEntityFootsteps(this.bot, this.botStepTracker, dt);
      }

      const networkDt = Math.min(dt, 0.1);
      this.network.update(networkDt);
      if (!this.roundOver) {
        this.updateEntityFootsteps(this.network.remotePlayer, this.remoteStepTracker, networkDt);
      }
      if (!this.player.isDead) {
        this.weapons.update(dt);
      } else {
        this.weapons.updateEffects(dt);
      }

      // Match timer countdown only while round is active
      if (!this.roundOver) {
        this.matchTime = Math.max(0, this.matchTime - dt);
        this.ui.updateTimer(this.matchTime);
        this.ui.updateVelocity(this.player.velocity);
        this.ui.updateTacticalStatus(this.player.isCrouching, this.player.targetLean);

        // Round timeout condition
        if (this.matchTime <= 0) {
          this.roundOver = true;
          this.weapons.resetAllAmmo();
          const isP2P = Boolean(this.network && this.network.isConnected);
          const drawTitle = isP2P ? 'MATCH DRAW' : 'ROUND DRAW';
          this.ui.showGameOver(false, drawTitle, 'Time expired without elimination.', isP2P);
          if (document.exitPointerLock) document.exitPointerLock();
        }
      }
    } else {
      this.sound.updateListener(this.camera);
      this.weapons.updateEffects(dt);
    }

    if (this.remoteFlashTimer > 0) {
      this.remoteFlashTimer -= dt;
      if (this.remoteFlashTimer <= 0) {
        this.remoteMuzzleLight.intensity = 0;
      } else {
        const t = this.remoteFlashTimer / this.remoteFlashDuration;
        this.remoteMuzzleLight.intensity = this.remoteFlashBaseIntensity * t * t;
      }
    }

    const useMenuCamera = !this.isRunning && this.ui && !this.ui.isHUDVisible() && this.menuCamera;
    if (useMenuCamera) {
      const orbitT = now * 0.00014;
      this.menuCamera.position.set(
        Math.sin(orbitT) * 15.5,
        8.6 + Math.sin(orbitT * 1.6) * 0.9,
        Math.cos(orbitT) * 15.5
      );
      this.menuCamera.lookAt(0, 2.3, 0);
    }

    this.renderer.render(this.scene, useMenuCamera ? this.menuCamera : this.camera);
  }
}

// Bootstrap
window.addEventListener('DOMContentLoaded', () => {
  window.game = new Game();
});
