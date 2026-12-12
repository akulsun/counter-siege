import Peer from 'peerjs';
import * as THREE from 'three';
import { buildThirdPersonRifle } from './weapons.js';

function normalizeAngleDiff(current, target) {
  let diff = (target - current) % (Math.PI * 2);
  if (diff > Math.PI) diff -= Math.PI * 2;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

function lerpAngle(current, target, alpha) {
  return current + normalizeAngleDiff(current, target) * THREE.MathUtils.clamp(alpha, 0, 1);
}

/**
 * Remote Opponent Mannequin for P2P Sessions
 * Replicates remote peer position, rotation, leaning, and firing visuals.
 */
export class RemotePlayer {
  constructor(scene, isHost = false, team = null) {
    this.scene = scene;
    this.isHost = isHost;
    this.team = (team === 'blue' || team === 'red') ? team : (this.isHost ? 'red' : 'blue');

    this.health = 100;
    this.armor = 100;
    this.isDead = false;

    this.position = new THREE.Vector3();
    this.targetPos = new THREE.Vector3();
    this.yaw = 0;
    this.targetYaw = 0;
    this.pitch = 0;
    this.targetPitch = 0;
    this.lean = 0;
    this.targetLean = 0;
    this.isCrouching = false;
    this.crouchAmount = 0;
    this.targetCrouch = 0;

    // Snapshot interpolation buffer for jitter-free movement between PeerJS updates
    this.snapshots = [];
    this.interpDelayMs = 68;
    this.maxExtrapMs = 120;
    this.hasClockOffset = false;
    this.clockOffset = 0;
    this.lastSenderTime = null;
    this.hasInitialPose = false;

    // Reusable scratch vectors to avoid per-frame allocations
    this._desiredPos = new THREE.Vector3();
    this._tmpVel = new THREE.Vector3();

    // Segmented Hitboxes for raycasts
    this.hitMeshes = [];
    this.headMesh = null;
    this.beanMesh = null;
    this.crouchGroup = null;
    this.leanGroup = null;
    this.gunMesh = null;
    this.root = this.buildMannequin();
    this.scene.add(this.root);

    // Muzzle flash
    this.muzzleFlash = this.createMuzzleFlash();
    (this.leanGroup || this.root).add(this.muzzleFlash);
    this.flashTimer = 0;
  }

  buildMannequin() {
    const root = new THREE.Group();

    // Player team color: Blue = Navy (`#244275`), Red = Crimson (`#b52424`)
    const suitColor = this.team === 'blue' ? 0x244275 : 0xb52424;
    const suitMat = new THREE.MeshStandardMaterial({ color: suitColor, roughness: 0.5, metalness: 0.25 });
    const darkUnderMat = new THREE.MeshStandardMaterial({ color: 0x1f1b1a, roughness: 0.7, metalness: 0.1 });

    this.crouchGroup = new THREE.Group();
    root.add(this.crouchGroup);

    // Bean Body (Capsule: radius 0.32, height 0.65)
    const beanGeo = new THREE.CapsuleGeometry(0.32, 0.65, 8, 16);
    const beanMesh = new THREE.Mesh(beanGeo, suitMat);
    beanMesh.position.y = 0.65;
    beanMesh.castShadow = true;
    beanMesh.receiveShadow = true;
    this.crouchGroup.add(beanMesh);
    this.beanMesh = beanMesh;
    this.hitMeshes.push(beanMesh);

    this.leanGroup = new THREE.Group();
    this.crouchGroup.add(this.leanGroup);

    // Spherical Head
    const headGroup = new THREE.Group();
    headGroup.position.set(0, 1.34, 0);

    const headGeo = new THREE.SphereGeometry(0.24, 16, 16);
    const headMesh = new THREE.Mesh(headGeo, suitMat);
    headMesh.userData.isHead = true;
    headMesh.castShadow = true;
    headGroup.add(headMesh);
    this.hitMeshes.push(headMesh);

    // Visor on head
    const visorGeo = new THREE.BoxGeometry(0.22, 0.08, 0.12);
    const visorMesh = new THREE.Mesh(visorGeo, darkUnderMat);
    visorMesh.position.set(0, 0.02, 0.16);
    visorMesh.userData.isHead = true;
    headGroup.add(visorMesh);
    this.hitMeshes.push(visorMesh);

    this.leanGroup.add(headGroup);
    this.headMesh = headGroup;

    // Weapon mesh
    const gun = buildThirdPersonRifle();
    gun.position.set(0.28, 0.78, 0.28);
    gun.rotation.x = -0.1;
    this.leanGroup.add(gun);
    this.gunMesh = gun;

    return root;
  }

  createMuzzleFlash() {
    const flashGroup = new THREE.Group();
    flashGroup.visible = false;
    flashGroup.position.set(0.22, 1.05, 0.8);
    const geo = new THREE.OctahedronGeometry(0.07, 0);
    const mat = new THREE.MeshBasicMaterial({ color: 0xffe066 });
    flashGroup.add(new THREE.Mesh(geo, mat));
    return flashGroup;
  }

  getHitMeshes() {
    return this.hitMeshes;
  }

  playFireEffect() {
    this.muzzleFlash.visible = true;
    this.flashTimer = 0.05;
  }

  resetInterpolation() {
    this.snapshots.length = 0;
    this.hasClockOffset = false;
    this.clockOffset = 0;
    this.lastSenderTime = null;
  }

  pushSnapshot(data) {
    if (!data || !Array.isArray(data.pos) || data.pos.length < 3) return;

    const now = performance.now();
    if (typeof data.t === 'number') {
      if (this.lastSenderTime !== null && data.t <= this.lastSenderTime) {
        return;
      }
      this.lastSenderTime = data.t;
    }

    const senderTime = typeof data.t === 'number' ? data.t : now;
    if (!this.hasClockOffset) {
      this.clockOffset = now - senderTime;
      this.hasClockOffset = true;
    } else {
      const sampleOffset = now - senderTime;
      const adjustRate = sampleOffset < this.clockOffset ? 0.25 : 0.03;
      this.clockOffset += (sampleOffset - this.clockOffset) * adjustRate;
    }

    let snapshotTime = senderTime + this.clockOffset;
    if (this.snapshots.length > 0) {
      const prevTime = this.snapshots[this.snapshots.length - 1].time;
      if (snapshotTime <= prevTime) {
        snapshotTime = prevTime + 1;
      }
    }

    const px = Number(data.pos[0]) || 0;
    const py = Number(data.pos[1]) || 0;
    const pz = Number(data.pos[2]) || 0;
    const yaw = Number(data.yaw) || 0;
    const pitch = Number(data.pitch) || 0;
    const lean = Number(data.lean) || 0;
    const crouch = Boolean(data.crouch);

    if (this.snapshots.length > 0) {
      const lastSnap = this.snapshots[this.snapshots.length - 1];
      const dx = px - lastSnap.pos.x;
      const dy = py - lastSnap.pos.y;
      const dz = pz - lastSnap.pos.z;
      if ((dx * dx + dy * dy + dz * dz) > 36.0) {
        this.snapshots.length = 0;
        this.position.set(px, py, pz);
        this.yaw = yaw;
        this.pitch = pitch;
        this.lean = lean;
        this.crouchAmount = crouch ? 1 : 0;
        this.applyVisualTransforms();
      }
    } else if (!this.hasInitialPose) {
      this.hasInitialPose = true;
      this.position.set(px, py, pz);
      this.yaw = yaw;
      this.pitch = pitch;
      this.lean = lean;
      this.crouchAmount = crouch ? 1 : 0;
      this.applyVisualTransforms();
    }

    this.targetPos.set(px, py, pz);
    this.targetYaw = yaw;
    this.targetPitch = pitch;
    this.targetLean = lean;
    this.isCrouching = crouch;
    this.targetCrouch = crouch ? 1 : 0;

    this.snapshots.push({
      time: snapshotTime,
      pos: new THREE.Vector3(px, py, pz),
      yaw,
      pitch,
      lean,
      crouch: this.targetCrouch
    });

    if (this.snapshots.length > 24) {
      this.snapshots.shift();
    }
  }

  sampleSnapshotState(renderTime) {
    const count = this.snapshots.length;
    if (count === 0) {
      this._desiredPos.copy(this.targetPos);
      return {
        yaw: this.targetYaw,
        pitch: this.targetPitch,
        lean: this.targetLean,
        crouch: this.targetCrouch
      };
    }

    if (count === 1 || renderTime <= this.snapshots[0].time) {
      const first = this.snapshots[0];
      this._desiredPos.copy(first.pos);
      return {
        yaw: first.yaw,
        pitch: first.pitch,
        lean: first.lean,
        crouch: first.crouch
      };
    }

    // Find snapshot pair bracketing renderTime
    for (let i = 0; i < count - 1; i++) {
      const s0 = this.snapshots[i];
      const s1 = this.snapshots[i + 1];
      if (renderTime <= s1.time) {
        if (i > 0) {
          this.snapshots.splice(0, i);
        }
        const span = s1.time - s0.time;
        const alpha = span > 0 ? THREE.MathUtils.clamp((renderTime - s0.time) / span, 0, 1) : 1;
        this._desiredPos.lerpVectors(s0.pos, s1.pos, alpha);
        return {
          yaw: lerpAngle(s0.yaw, s1.yaw, alpha),
          pitch: THREE.MathUtils.lerp(s0.pitch, s1.pitch, alpha),
          lean: THREE.MathUtils.lerp(s0.lean, s1.lean, alpha),
          crouch: THREE.MathUtils.lerp(s0.crouch, s1.crouch, alpha)
        };
      }
    }

    // Brief bounded extrapolation if renderTime moved slightly past newest packet
    if (count > 2) {
      this.snapshots.splice(0, count - 2);
    }
    const last = this.snapshots[this.snapshots.length - 1];
    const prev = this.snapshots.length >= 2 ? this.snapshots[this.snapshots.length - 2] : null;
    const extrapSec = THREE.MathUtils.clamp((renderTime - last.time) / 1000, 0, this.maxExtrapMs / 1000);

    this._desiredPos.copy(last.pos);
    if (prev && extrapSec > 0) {
      const segSec = (last.time - prev.time) / 1000;
      if (segSec > 0.005 && segSec < 0.25) {
        this._tmpVel.subVectors(last.pos, prev.pos).divideScalar(segSec);
        const maxExtrapSpeed = 12.0;
        if (this._tmpVel.lengthSq() > maxExtrapSpeed * maxExtrapSpeed) {
          this._tmpVel.setLength(maxExtrapSpeed);
        }
        this._desiredPos.addScaledVector(this._tmpVel, extrapSec);
      }
    }

    return {
      yaw: last.yaw,
      pitch: last.pitch,
      lean: last.lean,
      crouch: last.crouch
    };
  }

  applyVisualTransforms() {
    this.root.position.copy(this.position);
    this.root.rotation.y = this.yaw;

    if (this.crouchGroup) {
      this.crouchGroup.position.y = -0.36 * this.crouchAmount;
    }

    if (this.leanGroup) {
      this.leanGroup.position.x = this.lean * 0.42;
      this.leanGroup.rotation.z = -this.lean * 0.24;
    }

    if (this.beanMesh) {
      this.beanMesh.position.x = this.lean * 0.12;
      this.beanMesh.rotation.z = -this.lean * 0.08;
    }

    if (this.headMesh) {
      this.headMesh.rotation.x = THREE.MathUtils.clamp(this.pitch * 0.65, -0.8, 0.8);
    }

    if (this.gunMesh) {
      this.gunMesh.rotation.x = THREE.MathUtils.clamp(this.pitch, -1.2, 1.2) - 0.1;
    }
  }

  update(dt) {
    const frameDt = Math.min(Math.max(dt || 0, 0), 0.1);

    if (this.flashTimer > 0) {
      this.flashTimer -= frameDt;
      if (this.flashTimer <= 0) this.muzzleFlash.visible = false;
    }

    if (this.isDead) return;

    const renderTime = performance.now() - this.interpDelayMs;
    const desired = this.sampleSnapshotState(renderTime);

    const posAlpha = 1.0 - Math.exp(-30.0 * frameDt);
    const rotAlpha = 1.0 - Math.exp(-30.0 * frameDt);
    const postureAlpha = 1.0 - Math.exp(-18.0 * frameDt);

    this.position.lerp(this._desiredPos, posAlpha);
    this.yaw = lerpAngle(this.yaw, desired.yaw, rotAlpha);
    this.pitch = THREE.MathUtils.lerp(this.pitch, desired.pitch, rotAlpha);
    this.lean = THREE.MathUtils.lerp(this.lean, desired.lean, postureAlpha);
    this.crouchAmount = THREE.MathUtils.lerp(this.crouchAmount, desired.crouch, postureAlpha);

    this.applyVisualTransforms();
  }

  takeDamage(amount, attackerPos, isHeadshot) {
    if (this.isDead) return;

    if (this.armor > 0) {
      if (this.armor >= amount) {
        this.armor -= amount;
        amount = 0;
      } else {
        amount -= this.armor;
        this.armor = 0;
      }
    }

    if (amount > 0) {
      this.health = Math.max(0, this.health - amount);
    }

    if (this.health <= 0) {
      this.die();
    }
  }

  die() {
    this.isDead = true;
    this.root.rotation.z = Math.PI / 2.2;
    this.root.position.y = 0.35;
  }

  respawn(spawnPos, yaw = 0) {
    this.isDead = false;
    this.health = 100;
    this.armor = 100;
    this.hasInitialPose = true;
    this.position.copy(spawnPos);
    this.targetPos.copy(spawnPos);
    this.yaw = yaw;
    this.targetYaw = yaw;
    this.pitch = 0;
    this.targetPitch = 0;
    this.lean = 0;
    this.targetLean = 0;
    this.isCrouching = false;
    this.crouchAmount = 0;
    this.targetCrouch = 0;
    this.resetInterpolation();
    this.root.rotation.set(0, yaw, 0);
    this.applyVisualTransforms();
  }

  destroy() {
    if (this.root && this.root.parent) {
      this.root.parent.remove(this.root);
    } else if (this.root) {
      this.scene.remove(this.root);
    }
  }
}

/**
 * Serverless WebRTC Network Manager using PeerJS
 */
export class NetworkManager {
  constructor(game) {
    this.game = game;
    this.peer = null;
    this.conn = null;
    this.isHost = false;
    this.isHosting = false;
    this.isConnected = false;
    this.roomCode = null;
    this.localTeam = 'blue';
    this.remoteTeam = 'red';
    this.lobbyStatusText = 'Initializing PeerJS broker session...';
    this.lobbyStatusTone = 'waiting';

    this.remotePlayer = null;
    this.syncInterval = null;
    this.pingInterval = null;
    this.pingSeq = 0;
    this.pingMs = null;
    this.remotePingMs = null;
    this.remoteName = null;
    this.pendingPings = new Map();
    this._connectionOpened = false;

    // UI Bindings
    this.setupUI();
    this.checkUrlRoomParam();

    if (this.game && this.game.ui && typeof this.game.ui.onPlayerNameChange === 'function') {
      this.game.ui.onPlayerNameChange(() => {
        if (this.isHosting || this.isConnected) {
          this.syncLobbyToUI();
        }
        if (this.isConnected) {
          this.sendPlayerInfo();
          if (this.isHost) {
            this.sendLobbySync();
          }
          this.syncScoreboardToUI();
        }
      });
    }
  }

  setupUI() {
    const btnHost = document.getElementById('btn-host-room');
    const btnJoin = document.getElementById('btn-join-room');
    const hostPanel = document.getElementById('host-panel');
    const joinPanel = document.getElementById('join-panel');
    const joinInput = document.getElementById('join-room-input');
    const btnConfirmJoin = document.getElementById('btn-confirm-join');
    const btnStartHostedGame = document.getElementById('btn-start-hosted-game');

    if (this.game && this.game.ui && typeof this.game.ui.setLobbyCallbacks === 'function') {
      this.game.ui.setLobbyCallbacks({
        onSelectTeam: (team) => this.setLocalTeam(team),
        onSwapTeams: () => this.swapTeams(),
        onLeaveLobby: () => this.disconnect(),
        onStartMatch: () => this.startHostedMatch()
      });
    } else if (btnStartHostedGame) {
      btnStartHostedGame.addEventListener('click', () => this.startHostedMatch());
    }

    // Toggle Host Panel
    if (btnHost) {
      btnHost.addEventListener('click', () => {
        if (hostPanel) hostPanel.style.display = 'flex';
        if (joinPanel) joinPanel.style.display = 'none';
        if (!this.isHosting || !this.peer) {
          this.initHost();
        } else {
          this.syncLobbyToUI();
        }
      });
    }

    // Toggle Join Panel
    if (btnJoin) {
      btnJoin.addEventListener('click', () => {
        if (this.isHosting || this.isConnected) {
          this.disconnect();
        }
        if (joinPanel) joinPanel.style.display = 'flex';
        if (hostPanel) hostPanel.style.display = 'none';
        if (joinInput) joinInput.focus();
      });
    }

    const triggerJoin = () => {
      if (!joinInput) return;
      const codeInput = joinInput.value.trim();
      if (codeInput) {
        this.joinRoom(codeInput);
      }
    };

    if (joinInput) {
      joinInput.addEventListener('keydown', (e) => {
        e.stopPropagation();
        if (e.key === 'Enter') {
          e.preventDefault();
          triggerJoin();
        }
      });
    }

    // Confirm Join
    if (btnConfirmJoin) {
      btnConfirmJoin.addEventListener('click', triggerJoin);
    }
  }

  startHostedMatch() {
    if (!this.isHost || !this.isConnected || !this.conn || !this.conn.open) return;
    if (this.localTeam === this.remoteTeam) return;
    this.sendPacket({
      type: 'start_match',
      hostTeam: this.localTeam,
      clientTeam: this.remoteTeam,
      hostName: this.getLocalDisplayName()
    });
    this.startP2PMatch();
  }

  normalizeRoomCode(rawInput) {
    let text = String(rawInput || '').trim();
    if (!text) return '';

    if (text.includes('room=')) {
      try {
        const parsed = new URL(text, window.location.origin);
        const param = parsed.searchParams.get('room');
        if (param) text = param.trim();
      } catch (_) {
        const match = text.match(/[?&#]room=([^&#\s]+)/i);
        if (match && match[1]) text = decodeURIComponent(match[1]);
      }
    }

    const cleaned = text.toUpperCase().replace(/[^A-Z0-9-]/g, '');
    if (/^[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{4}$/.test(cleaned)) {
      return `CS-${cleaned}`;
    }
    return cleaned;
  }

  checkUrlRoomParam() {
    if (typeof window === 'undefined') return;
    try {
      const params = new URLSearchParams(window.location.search);
      const rawRoom = params.get('room');
      const code = this.normalizeRoomCode(rawRoom);
      if (!code) return;

      const joinPanel = document.getElementById('join-panel');
      const hostPanel = document.getElementById('host-panel');
      const joinInput = document.getElementById('join-room-input');
      const joinStatusBox = document.getElementById('join-status-box');
      const joinStatusMsg = document.getElementById('join-status-msg');

      if (joinInput) joinInput.value = code;
      if (hostPanel) hostPanel.style.display = 'none';
      if (joinPanel) joinPanel.style.display = 'flex';
      if (joinStatusBox) joinStatusBox.style.display = 'flex';
      if (joinStatusMsg) joinStatusMsg.textContent = `Invite detected for room ${code} — click Connect to join.`;
    } catch (_) {}
  }

  cleanupPeerResources() {
    this._connectionOpened = false;
    this.isConnected = false;
    this.stopPingLoop();
    if (this.syncInterval) {
      clearInterval(this.syncInterval);
      this.syncInterval = null;
    }
    if (this.remotePlayer) {
      this.remotePlayer.destroy();
      this.remotePlayer = null;
    }
    if (this.conn) {
      try {
        this.conn.close();
      } catch (err) {
        console.warn('Error closing conn:', err);
      }
      this.conn = null;
    }
    if (this.peer) {
      try {
        this.peer.destroy();
      } catch (err) {
        console.warn('Error destroying peer:', err);
      }
      this.peer = null;
    }
  }

  generateRoomCode() {
    const chars = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
    let code = 'CS-';
    for (let i = 0; i < 4; i++) {
      code += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return code;
  }

  initHost() {
    this.cleanupPeerResources();
    this.isHost = true;
    this.isHosting = true;
    this.localTeam = 'blue';
    this.remoteTeam = 'red';
    this.remoteName = null;
    this.pingMs = null;
    this.remotePingMs = null;
    this.roomCode = this.generateRoomCode();
    this.lobbyStatusText = 'Registering PeerJS room session...';
    this.lobbyStatusTone = 'waiting';
    this.syncLobbyToUI();

    this.peer = new Peer(this.roomCode);

    this.peer.on('open', () => {
      this.lobbyStatusText = 'Room ready! Share the code or link and wait for opponent...';
      this.lobbyStatusTone = 'waiting';
      this.syncLobbyToUI();
    });

    this.peer.on('connection', (connection) => {
      if (this.conn && this.conn.open) {
        connection.on('open', () => connection.close());
        return;
      }
      this.conn = connection;
      this.lobbyStatusText = 'Opponent joining lobby...';
      this.lobbyStatusTone = 'waiting';
      this.syncLobbyToUI();
      this.setupConnection();
    });

    this.peer.on('error', (err) => {
      console.warn('PeerJS Host Error:', err);
      this.lobbyStatusText = `Broker notice: ${err.type || 'Retrying connection'}`;
      this.lobbyStatusTone = 'error';
      this.syncLobbyToUI();
    });
  }

  joinRoom(targetCode) {
    const normalized = this.normalizeRoomCode(targetCode);
    const joinStatusBox = document.getElementById('join-status-box');
    const joinStatusMsg = document.getElementById('join-status-msg');
    const btnConfirmJoin = document.getElementById('btn-confirm-join');
    const joinInput = document.getElementById('join-room-input');

    if (!normalized) {
      if (joinStatusBox) joinStatusBox.style.display = 'flex';
      if (joinStatusMsg) joinStatusMsg.textContent = 'Enter a valid room code (e.g. CS-ABCD).';
      return;
    }

    if (joinInput) joinInput.value = normalized;
    this.cleanupPeerResources();
    this.isHost = false;
    this.isHosting = false;
    this.localTeam = 'red';
    this.remoteTeam = 'blue';
    this.remoteName = null;
    this.pingMs = null;
    this.remotePingMs = null;
    this.roomCode = normalized;

    if (joinStatusBox) joinStatusBox.style.display = 'flex';
    if (joinStatusMsg) joinStatusMsg.textContent = `Connecting to room ${this.roomCode}...`;
    if (btnConfirmJoin) {
      btnConfirmJoin.disabled = true;
      btnConfirmJoin.textContent = 'Connecting...';
    }

    this.peer = new Peer();

    this.peer.on('open', () => {
      this.conn = this.peer.connect(this.roomCode, { reliable: true });
      this.setupConnection();
    });

    this.peer.on('error', (err) => {
      console.warn('PeerJS Join Error:', err);
      if (btnConfirmJoin) {
        btnConfirmJoin.disabled = false;
        btnConfirmJoin.textContent = 'Connect';
      }
      if (joinStatusBox) joinStatusBox.style.display = 'flex';
      if (joinStatusMsg) {
        joinStatusMsg.textContent = err && err.type === 'peer-unavailable'
          ? `Room ${this.roomCode} not found. Check the code and try again.`
          : `Could not connect to room ${this.roomCode}.`;
      }
    });
  }

  setLocalTeam(team) {
    const nextTeam = team === 'red' ? 'red' : 'blue';
    this.localTeam = nextTeam;

    if (this.isHost) {
      if (!this.isConnected) {
        this.remoteTeam = nextTeam === 'blue' ? 'red' : 'blue';
      }
      this.syncLobbyToUI();
      if (this.isConnected) {
        this.sendLobbySync();
        this.syncScoreboardToUI();
      }
    } else {
      this.syncLobbyToUI();
      if (this.isConnected) {
        this.sendPacket({ type: 'team_select', team: nextTeam });
        this.syncScoreboardToUI();
      }
    }
  }

  swapTeams() {
    if (!this.isHost) return;
    const prevLocal = this.localTeam;
    if (this.localTeam === this.remoteTeam) {
      this.remoteTeam = prevLocal === 'blue' ? 'red' : 'blue';
    } else {
      this.localTeam = this.remoteTeam === 'blue' ? 'blue' : 'red';
      this.remoteTeam = prevLocal === 'red' ? 'red' : 'blue';
    }
    this.syncLobbyToUI();
    if (this.isConnected) {
      this.sendLobbySync();
      this.syncScoreboardToUI();
    }
  }

  sendLobbySync() {
    if (!this.isHost || !this.conn || !this.conn.open) return;
    this.sendPacket({
      type: 'lobby_sync',
      roomCode: this.roomCode,
      hostName: this.getLocalDisplayName(),
      hostTeam: this.localTeam,
      clientTeam: this.remoteTeam,
      clientName: this.remoteName
    });
  }

  syncLobbyToUI() {
    if (!this.game || !this.game.ui || typeof this.game.ui.updateMultiplayerLobby !== 'function') return;
    if (!this.isHosting && !this.isConnected) return;

    const players = [
      {
        name: this.getLocalDisplayName(),
        isLocal: true,
        isHost: this.isHost,
        team: this.localTeam,
        ping: 0
      }
    ];

    if (this.isConnected) {
      players.push({
        name: this.remoteName || this.getRemoteDefaultName(),
        isLocal: false,
        isHost: !this.isHost,
        team: this.remoteTeam,
        ping: this.remotePingMs !== null ? this.remotePingMs : this.pingMs
      });
    }

    this.game.ui.updateMultiplayerLobby({
      isHost: this.isHost,
      isConnected: this.isConnected,
      roomCode: this.roomCode,
      localTeam: this.localTeam,
      remoteTeam: this.remoteTeam,
      players,
      statusText: this.lobbyStatusText,
      statusTone: this.lobbyStatusTone
    });
  }

  sanitizeName(name) {
    return String(name || '')
      .replace(/[\r\n\t]+/g, ' ')
      .trim()
      .slice(0, 16);
  }

  getLocalDisplayName() {
    const customName = this.game && this.game.ui && typeof this.game.ui.getPlayerName === 'function'
      ? this.sanitizeName(this.game.ui.getPlayerName())
      : '';
    if (customName) return customName;
    return this.isHost ? 'HOST' : 'CLIENT';
  }

  getRemoteDefaultName() {
    return this.isHost ? 'CLIENT' : 'HOST';
  }

  sendPlayerInfo() {
    if (!this.conn || !this.conn.open) return;
    this.sendPacket({
      type: 'player_info',
      name: this.getLocalDisplayName(),
      isHost: this.isHost,
      team: this.localTeam,
      ping: this.pingMs
    });
  }

  startPingLoop() {
    this.stopPingLoop();
    this.sendPing();
    this.pingInterval = setInterval(() => {
      this.sendPing();
    }, 1000);
  }

  stopPingLoop() {
    if (this.pingInterval) {
      clearInterval(this.pingInterval);
      this.pingInterval = null;
    }
    this.pendingPings.clear();
  }

  sendPing() {
    if (!this.isConnected || !this.conn || !this.conn.open) return;
    const now = performance.now();
    const seq = ++this.pingSeq;
    this.pendingPings.set(seq, now);

    // Prune stale unanswered ping entries older than 10s
    for (const [oldSeq, sentAt] of this.pendingPings) {
      if (now - sentAt > 10000) {
        this.pendingPings.delete(oldSeq);
      }
    }

    this.sendPacket({
      type: 'ping',
      seq,
      t: now,
      ping: this.pingMs,
      name: this.getLocalDisplayName()
    });
  }

  syncScoreboardToUI() {
    if (!this.game || !this.game.ui) return;

    const localName = this.getLocalDisplayName();
    const remoteName = this.remoteName || this.getRemoteDefaultName();
    const localKills = (typeof this.game.playerScore === 'number') ? this.game.playerScore : 0;
    const localDeaths = (typeof this.game.enemyScore === 'number') ? this.game.enemyScore : 0;
    const remotePing = this.remotePingMs !== null ? this.remotePingMs : this.pingMs;

    if (typeof this.game.ui.setPlayerNames === 'function') {
      this.game.ui.setPlayerNames(localName, remoteName);
    }

    if (typeof this.game.ui.setTeams === 'function') {
      this.game.ui.setTeams(this.localTeam, this.remoteTeam);
    }

    if (typeof this.game.ui.updateScoreboardData === 'function') {
      this.game.ui.updateScoreboardData({
        mode: this.isHost ? 'P2P HOST' : 'P2P CLIENT',
        roomCode: this.roomCode,
        isP2P: true,
        localPlayer: {
          name: localName,
          kills: localKills,
          deaths: localDeaths,
          ping: this.pingMs,
          role: this.isHost ? 'HOST' : 'CLIENT',
          team: this.localTeam
        },
        remotePlayer: {
          name: remoteName,
          kills: localDeaths,
          deaths: localKills,
          ping: remotePing,
          role: this.isHost ? 'CLIENT' : 'HOST',
          team: this.remoteTeam
        }
      });
    }
  }

  handleConnectionOpen() {
    if (this._connectionOpened) return;
    this._connectionOpened = true;
    this.isConnected = true;

    const btnConfirmJoin = document.getElementById('btn-confirm-join');
    if (btnConfirmJoin) {
      btnConfirmJoin.disabled = false;
      btnConfirmJoin.textContent = 'Connect';
    }

    if (this.isHost) {
      this.remoteTeam = this.localTeam === 'blue' ? 'red' : 'blue';
      this.lobbyStatusText = 'Opponent connected! Ready to start match.';
    } else {
      this.lobbyStatusText = 'Connected! Waiting for host to start the match...';
    }
    this.lobbyStatusTone = 'ready';

    this.startPingLoop();
    this.sendPlayerInfo();
    if (this.isHost) {
      this.sendLobbySync();
    }
    this.syncLobbyToUI();
    this.syncScoreboardToUI();
  }

  isInActiveMatchFlow() {
    if (!this.game) return false;
    if (this.game.isRunning) return true;
    if (this.game.ui) {
      if (typeof this.game.ui.isWeaponSelectOpen === 'function' && this.game.ui.isWeaponSelectOpen()) return true;
      if (typeof this.game.ui.isGameOverOpen === 'function' && this.game.ui.isGameOverOpen()) return true;
    }
    return false;
  }

  handlePeerDisconnectedInLobby(reasonText) {
    this._connectionOpened = false;
    this.isConnected = false;
    this.stopPingLoop();
    if (this.syncInterval) {
      clearInterval(this.syncInterval);
      this.syncInterval = null;
    }
    if (this.remotePlayer) {
      this.remotePlayer.destroy();
      this.remotePlayer = null;
    }
    if (this.conn) {
      try {
        this.conn.close();
      } catch (_) {}
      this.conn = null;
    }

    const disconnectedName = this.remoteName || 'Opponent';
    this.pingMs = null;
    this.remotePingMs = null;
    this.remoteName = null;

    if (this.isHost && this.isHosting) {
      this.remoteTeam = this.localTeam === 'blue' ? 'red' : 'blue';
      this.lobbyStatusText = reasonText || `${disconnectedName} left the lobby. Waiting for opponent...`;
      this.lobbyStatusTone = 'waiting';
      this.syncLobbyToUI();
      this.syncScoreboardToUI();
    } else {
      this.cleanupPeerResources();
      this.syncLobbyToUI();
      const joinStatusBox = document.getElementById('join-status-box');
      const joinStatusMsg = document.getElementById('join-status-msg');
      const btnConfirmJoin = document.getElementById('btn-confirm-join');
      if (joinStatusBox) joinStatusBox.style.display = 'flex';
      if (joinStatusMsg) joinStatusMsg.textContent = reasonText || 'Host closed the lobby.';
      if (btnConfirmJoin) {
        btnConfirmJoin.disabled = false;
        btnConfirmJoin.textContent = 'Connect';
      }
    }
  }

  setupConnection() {
    this._connectionOpened = false;

    if (this.conn.open) {
      this.handleConnectionOpen();
    }

    this.conn.on('open', () => {
      this.handleConnectionOpen();
    });

    this.conn.on('data', (data) => {
      this.handlePacket(data);
    });

    this.conn.on('close', () => {
      if (!this.isInActiveMatchFlow()) {
        this.handlePeerDisconnectedInLobby();
        return;
      }

      this._connectionOpened = false;
      this.isConnected = false;
      this.stopPingLoop();
      if (this.syncInterval) {
        clearInterval(this.syncInterval);
        this.syncInterval = null;
      }
      if (this.remotePlayer) {
        this.remotePlayer.destroy();
        this.remotePlayer = null;
      }
      const disconnectedName = this.remoteName || 'Opponent';
      this.pingMs = null;
      this.remotePingMs = null;
      this.remoteName = null;
      this.game.ui.addKillFeedEntry('SYSTEM', 'P2P', `${disconnectedName} disconnected`, {
        isLocalKiller: false,
        isLocalVictim: false
      });
      this.syncScoreboardToUI();
      this.game.handlePeerRematchExit();
    });
  }

  startP2PMatch() {
    // Reset match scores for fresh P2P duel
    this.game.playerScore = 0;
    this.game.enemyScore = 0;
    this.game.ui.updateScores(0, 0);

    // Remove Bot AI from current match and spawn RemotePlayer
    if (this.game.bot) {
      this.game.scene.remove(this.game.bot.root);
      this.game.bot = null;
    }

    if (this.remotePlayer) {
      this.remotePlayer.destroy();
      this.remotePlayer = null;
    }
    this.remotePlayer = new RemotePlayer(this.game.scene, this.isHost, this.remoteTeam);
    this.game.weapons.targets = [this.remotePlayer];

    // Set UI mode tag, teams & sync player names/ping to scoreboard
    this.game.ui.setModeTag(this.isHost ? 'P2P HOST' : 'P2P CLIENT');
    if (typeof this.game.ui.setTeams === 'function') {
      this.game.ui.setTeams(this.localTeam, this.remoteTeam);
    }
    this.sendPlayerInfo();
    if (this.isConnected && !this.pingInterval) {
      this.startPingLoop();
    }
    this.syncScoreboardToUI();

    // Launch UI & Open Pre-Round Weapon Selection
    this.game.ui.showMainMenu(false);
    this.game.ui.showHUD(true);
    this.game.openLoadoutSelect(true);

    // Start 30Hz network sync loop
    this.startSyncLoop();
  }

  startSyncLoop() {
    if (this.syncInterval) clearInterval(this.syncInterval);

    this.syncInterval = setInterval(() => {
      if (!this.isConnected || !this.conn || !this.game.isRunning || this.game.roundOver || this.game.player.isDead) return;

      this.sendPacket({
        type: 'state',
        t: performance.now(),
        pos: [this.game.player.position.x, this.game.player.position.y, this.game.player.position.z],
        yaw: this.game.player.yaw,
        pitch: this.game.player.pitch,
        lean: this.game.player.currentLean,
        crouch: this.game.player.isCrouching,
        slot: this.game.weapons.currentSlot,
        health: this.game.player.health,
        armor: this.game.player.armor
      });
    }, 33); // ~30 FPS network tick
  }

  sendPacket(packet) {
    if (this.conn && this.conn.open) {
      this.conn.send(packet);
    }
  }

  handlePacket(data) {
    if (!data || !data.type) return;

    switch (data.type) {
      case 'start_match':
        if (!this.isHost) {
          if (data.hostTeam === 'blue' || data.hostTeam === 'red') {
            this.remoteTeam = data.hostTeam;
          }
          if (data.clientTeam === 'blue' || data.clientTeam === 'red') {
            this.localTeam = data.clientTeam;
          }
          const incomingHostName = this.sanitizeName(data.hostName);
          if (incomingHostName) {
            this.remoteName = incomingHostName;
          }
        }
        this.startP2PMatch();
        break;

      case 'lobby_sync': {
        if (!this.isHost) {
          if (data.roomCode) {
            this.roomCode = data.roomCode;
          }
          const incomingHostName = this.sanitizeName(data.hostName);
          if (incomingHostName) {
            this.remoteName = incomingHostName;
          }
          if (data.hostTeam === 'blue' || data.hostTeam === 'red') {
            this.remoteTeam = data.hostTeam;
          }
          if (data.clientTeam === 'blue' || data.clientTeam === 'red') {
            this.localTeam = data.clientTeam;
          }
          this.syncLobbyToUI();
          this.syncScoreboardToUI();
        }
        break;
      }

      case 'team_select': {
        if (this.isHost && (data.team === 'blue' || data.team === 'red')) {
          this.remoteTeam = data.team;
          this.sendLobbySync();
          this.syncLobbyToUI();
          this.syncScoreboardToUI();
        }
        break;
      }

      case 'player_info': {
        const incomingName = this.sanitizeName(data.name);
        if (incomingName) {
          this.remoteName = incomingName;
        }
        if (typeof data.ping === 'number' && Number.isFinite(data.ping)) {
          this.remotePingMs = Math.max(0, Math.round(data.ping));
        }
        if (this.isHost && (data.team === 'blue' || data.team === 'red')) {
          this.sendLobbySync();
        }
        this.syncLobbyToUI();
        this.syncScoreboardToUI();
        break;
      }

      case 'ping': {
        const incomingName = this.sanitizeName(data.name);
        if (incomingName) {
          this.remoteName = incomingName;
        }
        if (typeof data.ping === 'number' && Number.isFinite(data.ping)) {
          this.remotePingMs = Math.max(0, Math.round(data.ping));
        }
        this.sendPacket({
          type: 'pong',
          seq: data.seq,
          t: data.t,
          ping: this.pingMs,
          name: this.getLocalDisplayName()
        });
        this.syncLobbyToUI();
        this.syncScoreboardToUI();
        break;
      }

      case 'pong': {
        const sentAt = this.pendingPings.has(data.seq) ? this.pendingPings.get(data.seq) : data.t;
        if (data.seq !== undefined) {
          this.pendingPings.delete(data.seq);
        }
        if (typeof sentAt === 'number' && Number.isFinite(sentAt)) {
          const rtt = Math.max(0, Math.round(performance.now() - sentAt));
          if (rtt < 60000) {
            this.pingMs = this.pingMs === null ? rtt : Math.round(this.pingMs * 0.6 + rtt * 0.4);
          }
        }
        const incomingName = this.sanitizeName(data.name);
        if (incomingName) {
          this.remoteName = incomingName;
        }
        if (typeof data.ping === 'number' && Number.isFinite(data.ping)) {
          this.remotePingMs = Math.max(0, Math.round(data.ping));
        }
        this.syncLobbyToUI();
        this.syncScoreboardToUI();
        break;
      }

      case 'loadout_ready':
        this.game.handlePeerLoadoutReady(data);
        break;

      case 'state':
        if (this.remotePlayer && this.game.isRunning && !this.game.roundOver) {
          this.remotePlayer.pushSnapshot(data);
        }
        break;

      case 'fire':
        if (this.remotePlayer) {
          this.remotePlayer.playFireEffect();
          this.game.sound.playGunshot(data.weaponId);
        }
        break;

      case 'hit':
        // Host or peer took damage
        this.game.player.takeDamage(data.damage, this.remotePlayer ? this.remotePlayer.position : null);
        break;

      case 'p2p_elimination': {
        const iWon = (data.shooterIsHost === this.isHost);
        this.game.handleP2POutcome(iWon, data.isHeadshot, data.weapon, {
          isJumpShot: !!data.isJumpShot,
          isNoScope: !!data.isNoScope
        });
        this.syncScoreboardToUI();
        this.sendPlayerInfo();
        break;
      }

      case 'rematch_confirm':
        this.game.handlePeerRematchConfirm();
        break;

      case 'rematch_exit':
        if (!this.isInActiveMatchFlow()) {
          this.handlePeerDisconnectedInLobby();
          break;
        }
        this._connectionOpened = false;
        this.isConnected = false;
        this.stopPingLoop();
        if (this.syncInterval) {
          clearInterval(this.syncInterval);
          this.syncInterval = null;
        }
        if (this.remotePlayer) {
          this.remotePlayer.destroy();
          this.remotePlayer = null;
        }
        this.pingMs = null;
        this.remotePingMs = null;
        this.remoteName = null;
        this.syncScoreboardToUI();
        this.game.handlePeerRematchExit();
        break;

      case 'reset_round':
        this.game.ui.hideGameOver();
        this.game.openLoadoutSelect(true);
        break;
    }
  }

  disconnect() {
    // Notify peer if connected
    this.sendPacket({ type: 'rematch_exit' });

    // Hide loadout selection modal if open
    if (this.game && this.game.ui) {
      this.game.ui.showWeaponSelect(false);
    }

    this.cleanupPeerResources();

    this.isConnected = false;
    this.isHost = false;
    this.isHosting = false;
    this.roomCode = null;
    this.localTeam = 'blue';
    this.remoteTeam = 'red';
    this.pingMs = null;
    this.remotePingMs = null;
    this.remoteName = null;
    this.lobbyStatusText = 'Initializing PeerJS broker session...';
    this.lobbyStatusTone = 'waiting';

    if (this.game && this.game.ui && typeof this.game.ui.resetScoreboard === 'function') {
      this.game.ui.resetScoreboard();
    }

    if (this.game && this.game.ui && typeof this.game.ui.resetMultiplayerLobby === 'function') {
      this.game.ui.resetMultiplayerLobby();
    }
  }

  update(dt) {
    if (this.remotePlayer) {
      this.remotePlayer.update(dt);
    }
  }
}
