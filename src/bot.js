import * as THREE from 'three';
import { buildThirdPersonRifle } from './weapons.js';
import { settingsManager } from './settings.js';

export const BOT_DIFFICULTY_PRESETS = {
  easy: {
    label: 'Easy',
    reactionDelay: 0.45,
    aimAccuracy: 0.45,
    headshotChance: 0.08,
    aimSpeed: 3.6,
    walkSpeed: 3.3,
    sprintSpeed: 4.0,
    strafeSpeed: 3.0
  },
  medium: {
    label: 'Medium',
    reactionDelay: 0.24,
    aimAccuracy: 0.75,
    headshotChance: 0.22,
    aimSpeed: 5.4,
    walkSpeed: 4.4,
    sprintSpeed: 5.2,
    strafeSpeed: 4.0
  },
  hard: {
    label: 'Hard',
    reactionDelay: 0.12,
    aimAccuracy: 0.90,
    headshotChance: 0.35,
    aimSpeed: 8.0,
    walkSpeed: 5.2,
    sprintSpeed: 6.2,
    strafeSpeed: 4.9
  }
};

/**
 * Tactical Offline 1v1 Bot AI
 * Complete overhaul:
 * - Dynamic Tactical Leaning (corner-peeking, jiggle-peeking, lean-strafing)
 * - Human-like Ballistics & Accuracy (realistic dispersion, true hitbox intersection, near-miss whiz sounds)
 * - Smarter Tactical FSM (PATROL, INVESTIGATE, COMBAT, RETREAT_TO_COVER)
 * - Sound Awareness (hears player footsteps and gunfire)
 * - Tactical Crouch-spraying and dynamic cover utilization
 */

export class Bot {
  constructor(scene, gameMap, player, soundSystem, difficulty = null) {
    this.scene = scene;
    this.map = gameMap;
    this.player = player;
    this.sound = soundSystem;

    // Bot Vitals
    this.health = 100;
    this.armor = 100;
    this.isDead = false;

    // FSM States: 'PATROL' | 'INVESTIGATE' | 'COMBAT' | 'RETREAT'
    this.state = 'PATROL';
    this.position = new THREE.Vector3().copy(this.map.botSpawn);
    this.velocity = new THREE.Vector3();
    this.yaw = Math.PI;
    this.pitch = 0;

    // Speeds, Aim & Difficulty Parameters (initialized to Medium, synced via settingsManager)
    this.difficulty = 'medium';
    this.walkSpeed = BOT_DIFFICULTY_PRESETS.medium.walkSpeed;
    this.sprintSpeed = BOT_DIFFICULTY_PRESETS.medium.sprintSpeed;
    this.strafeSpeed = BOT_DIFFICULTY_PRESETS.medium.strafeSpeed;
    this.aimSpeed = BOT_DIFFICULTY_PRESETS.medium.aimSpeed;
    this.aimAccuracy = BOT_DIFFICULTY_PRESETS.medium.aimAccuracy;
    this.headshotChance = BOT_DIFFICULTY_PRESETS.medium.headshotChance;

    // Tactical Leaning Parameters
    this.targetLean = 0.0;    // -1 (Left), 0 (Center), +1 (Right)
    this.currentLean = 0.0;   // Lerped lean state
    this.maxLeanOffset = 0.42; // Local horizontal shift
    this.maxLeanRoll = THREE.MathUtils.degToRad(14); // ~14 deg tactical roll
    this.leanTimer = 0.0;
    this.leanDecisionTimer = 0.0;

    // Stance
    this.isCrouching = false;
    this.crouchTimer = 0.0;

    // Perception & Reaction
    this.hasLineOfSight = false;
    this.reactionTimer = 0.0;    // Human reaction delay (~220ms) before shooting on sight
    this.reactionDelay = 0.24;
    this.lostSightTimer = 0.0;   // Memory of player after breaking LoS
    this.lastSeenPos = null;
    this.lastSeenVelocity = new THREE.Vector3();
    this.investigatePos = null;

    // Combat, Cover & Retreat Parameters
    this.fireCooldown = 0;
    this.burstCount = 0;
    this.burstMax = 3;
    this.burstCadence = 0.11; // Time between shots in burst
    this.strafeDir = 1;
    this.strafeTimer = 0;
    this.lowHealthThreshold = 45;
    this.retreatTimer = 0;
    this.retreatCooldown = 0;
    this.retreatState = null; // 'MOVING_TO_COVER' | 'IN_COVER'
    this.coverCheckTimer = 0;
    this.coverHoldTimer = 0;
    this.coverReevalCooldown = 0;
    this.coverPos = null;
    this.coverObstacleBox = null;
    this.coverRequiresCrouch = false;
    this.coverPeekDir = new THREE.Vector3();
    this.coverTimeSpent = 0;
    this.coverPeekTimer = 0;
    this.coverTuckTimer = 0;
    this.isPeekingOut = false;
    this.avoidTurnDir = 1;
    this.stuckTimer = 0;
    this.lastStuckCheckPos = this.position.clone();

    // Reusable scratch objects for zero-GC spatial & cover queries
    this._tmpVecA = new THREE.Vector3();
    this._tmpVecB = new THREE.Vector3();
    this._tmpVecC = new THREE.Vector3();
    this._tmpRay = new THREE.Ray();

    // Tactical Waypoints & Route Networks
    const uY = this.map.upperLevelY || 1.6;
    this.routes = {
      westFlank: [
        new THREE.Vector3(-6.475, uY, -11.0),
        new THREE.Vector3(-7.2, uY, -3.0),
        new THREE.Vector3(-7.2, uY, 3.0),
        new THREE.Vector3(-6.475, uY, 11.0),
        new THREE.Vector3(0, uY, 19.5)
      ],
      eastFlank: [
        new THREE.Vector3(6.475, uY, -11.0),
        new THREE.Vector3(7.2, uY, -3.0),
        new THREE.Vector3(7.2, uY, 3.0),
        new THREE.Vector3(6.475, uY, 11.0),
        new THREE.Vector3(0, uY, 19.5)
      ],
      centerPit: [
        new THREE.Vector3(0, uY, -7.5),
        new THREE.Vector3(-1.8, 0.0, -2.5),
        new THREE.Vector3(1.8, 0.0, 2.5),
        new THREE.Vector3(0, uY, 7.5),
        new THREE.Vector3(0, uY, 19.5)
      ]
    };

    this.activeRoute = this.routes.westFlank;
    this.currentWaypointIndex = 0;
    this.pauseAtWaypointTimer = 0;

    // Physical Dimensions & Bounding Box
    this.radius = 0.38;
    this.height = 1.7;
    this.boundingBox = new THREE.Box3();

    // Visual Hierarchy & Hitboxes
    this.hitMeshes = [];
    this.headMesh = null;
    this.flashTimer = 0;
    this.root = this.buildBeanModel();
    this.scene.add(this.root);

    // Shared reusable Raycaster & LoS timer (prevents thousands of Raycaster allocations)
    this.raycaster = new THREE.Raycaster();
    this.losTimer = 0;

    // Pre-allocated bullet tracer pool for bot
    this.tracerPoolSize = 6;
    this.tracerIndex = 0;
    this.tracerPool = [];
    const tracerMat = new THREE.LineBasicMaterial({
      color: 0xffe680,
      transparent: true,
      opacity: 0.85
    });
    for (let i = 0; i < this.tracerPoolSize; i++) {
      const geo = new THREE.BufferGeometry();
      const posArray = new Float32Array(6);
      geo.setAttribute('position', new THREE.BufferAttribute(posArray, 3));
      const line = new THREE.Line(geo, tracerMat);
      line.visible = false;
      this.scene.add(line);
      this.tracerPool.push({ line, timer: 0 });
    }

    // Pre-allocated impact spark pool for bot
    this.sparkPoolSize = 8;
    this.sparkIndex = 0;
    this.sparkGeo = new THREE.SphereGeometry(0.04, 4, 4);
    this.sparkMat = new THREE.MeshBasicMaterial({ color: 0xffe680 });
    this.sparkPool = [];
    for (let i = 0; i < this.sparkPoolSize; i++) {
      const spark = new THREE.Mesh(this.sparkGeo, this.sparkMat);
      spark.visible = false;
      this.scene.add(spark);
      this.sparkPool.push({ mesh: spark, timer: 0 });
    }

    this.onDeath = null;
    this.occlusionBoxes = [];
    this.coverSources = [];
    this.buildCoverObstacles();
    this.updateAABB();

    // Sync difficulty preset from settingsManager and allow explicit override
    this._onSettingsChange = (settings) => {
      if (settings && settings.botDifficulty) {
        this.setDifficulty(settings.botDifficulty);
      }
    };
    settingsManager.onChange(this._onSettingsChange);
    if (difficulty) {
      this.setDifficulty(difficulty);
    }
  }

  setDifficulty(difficulty) {
    const key = typeof difficulty === 'string' ? difficulty.toLowerCase() : 'medium';
    const resolvedKey = BOT_DIFFICULTY_PRESETS[key] ? key : 'medium';
    const preset = BOT_DIFFICULTY_PRESETS[resolvedKey];

    this.difficulty = resolvedKey;
    this.reactionDelay = preset.reactionDelay;
    this.reactionTimer = Math.min(this.reactionTimer, this.reactionDelay);
    this.aimAccuracy = preset.aimAccuracy;
    this.headshotChance = preset.headshotChance;
    this.aimSpeed = preset.aimSpeed;
    this.walkSpeed = preset.walkSpeed;
    this.sprintSpeed = preset.sprintSpeed;
    this.strafeSpeed = preset.strafeSpeed;
  }

  // =========================================================================
  // 3D MODEL ASSEMBLY WITH ARTICULATED TACTICAL LEAN & CROUCH
  // =========================================================================
  buildBeanModel() {
    const root = new THREE.Group();

    // Palette & Materials
    const crimsonMat = new THREE.MeshStandardMaterial({
      color: 0xd92b2b,
      roughness: 0.45,
      metalness: 0.15
    });

    const darkVisorMat = new THREE.MeshStandardMaterial({
      color: 0x141416,
      roughness: 0.2,
      metalness: 0.8
    });

    const gunMat = new THREE.MeshStandardMaterial({
      color: 0x1f2326,
      metalness: 0.85,
      roughness: 0.35
    });

    // 1. Crouch Group (handles height lowering)
    this.crouchGroup = new THREE.Group();
    root.add(this.crouchGroup);

    // 2. Bean Body (Capsule)
    const beanGeo = new THREE.CapsuleGeometry(0.32, 0.65, 8, 16);
    this.beanMesh = new THREE.Mesh(beanGeo, crimsonMat);
    this.beanMesh.position.y = 0.65;
    this.beanMesh.castShadow = true;
    this.beanMesh.receiveShadow = true;
    this.crouchGroup.add(this.beanMesh);
    this.hitMeshes.push(this.beanMesh);

    // 3. Lean Group (articulates head and weapon tilt/displacement)
    this.leanGroup = new THREE.Group();
    this.crouchGroup.add(this.leanGroup);

    // 4. Spherical Head
    const headGroup = new THREE.Group();
    headGroup.position.set(0, 1.34, 0);

    const headGeo = new THREE.SphereGeometry(0.24, 16, 16);
    const headMesh = new THREE.Mesh(headGeo, crimsonMat);
    headMesh.userData.isHead = true;
    headMesh.castShadow = true;
    headGroup.add(headMesh);
    this.hitMeshes.push(headMesh);

    // Tactical Visor
    const visorGeo = new THREE.BoxGeometry(0.22, 0.08, 0.12);
    const visorMesh = new THREE.Mesh(visorGeo, darkVisorMat);
    visorMesh.position.set(0, 0.02, 0.16);
    visorMesh.userData.isHead = true;
    headGroup.add(visorMesh);
    this.hitMeshes.push(visorMesh);

    this.leanGroup.add(headGroup);
    this.headMesh = headGroup;

    // 5. Tactical Rifle
    const botGun = buildThirdPersonRifle();

    // Muzzle Flash Effect Group
    this.muzzleFlash = this.createMuzzleFlash();
    this.muzzleFlash.position.set(0, 0.02, -0.5);
    botGun.add(this.muzzleFlash);

    botGun.position.set(0.28, 0.78, 0.28);
    botGun.rotation.x = -0.1;
    this.leanGroup.add(botGun);
    this.botGun = botGun;

    root.position.copy(this.position);
    return root;
  }

  createMuzzleFlash() {
    const flashGroup = new THREE.Group();
    flashGroup.visible = false;

    const geo = new THREE.OctahedronGeometry(0.07, 0);
    const mat = new THREE.MeshBasicMaterial({ color: 0xffe066 });
    flashGroup.add(new THREE.Mesh(geo, mat));

    const light = new THREE.PointLight(0xffaa33, 2.0, 3.5);
    flashGroup.add(light);
    return flashGroup;
  }

  getHitMeshes() {
    return this.hitMeshes;
  }

  // =========================================================================
  // AUDIO PERCEPTION HOOKS (HEARING)
  // =========================================================================
  onPlayerGunfire(playerPos) {
    if (this.isDead || !playerPos) return;

    // Gunfire is loud and instantly alerts the bot across the arena
    this.investigatePos = playerPos.clone();
    if (this.state !== 'COMBAT') {
      this.state = 'INVESTIGATE';
      // Snap attention towards source of gunshot
      const toGunfire = this.investigatePos.clone().sub(this.position);
      toGunfire.y = 0;
      this.yaw = Math.atan2(-toGunfire.x, -toGunfire.z);
    }
  }

  onPlayerFootstep(playerPos, isCrouching) {
    if (this.isDead || isCrouching || !playerPos) return;

    // Running footsteps audible within 17m
    const dist = this.position.distanceTo(playerPos);
    if (dist < 17.0) {
      this.investigatePos = playerPos.clone();
      if (this.state === 'PATROL') {
        this.state = 'INVESTIGATE';
      }
    }
  }

  // =========================================================================
  // MAIN AI LOGIC LOOP
  // =========================================================================
  update(dt) {
    if (this.isDead) return;
    dt = Math.min(dt, 0.05);

    // 1. Tactical Leaning Evaluation (only leans when behind an object and peering at player)
    this.evaluateTacticalLeaning(dt);
    this.updateLeaningTransform(dt);

    // 2. Line-of-sight analysis (throttled to 20Hz check to save heavy raycasting overhead)
    this.losTimer -= dt;
    if (this.losTimer <= 0) {
      this.losTimer = 0.05;
      this.checkLineOfSight();
    }

    // Decrement tactical cooldowns
    if (this.retreatCooldown > 0) this.retreatCooldown -= dt;
    if (this.coverReevalCooldown > 0) this.coverReevalCooldown -= dt;

    // 3. FSM State Transition Management
    if (this.hasLineOfSight && !this.player.isDead) {
      if (this.state !== 'COMBAT' && this.state !== 'RETREAT') {
        this.state = 'COMBAT';
        this.reactionTimer = this.reactionDelay; // Human reaction delay
      }
      this.lastSeenPos = this.player.position.clone();
      this.lastSeenVelocity.copy(this.player.velocity);
      this.lostSightTimer = 0.0;
    } else {
      if (this.state === 'COMBAT') {
        this.lostSightTimer += dt;
        if (this.lostSightTimer > 3.5) {
          // Lost sight for too long: switch to cautious investigation
          this.clearCover();
          this.state = 'INVESTIGATE';
          if (this.lastSeenPos) {
            this.investigatePos = this.lastSeenPos.clone();
          }
        }
      }
    }

    // 4. FSM Execution
    switch (this.state) {
      case 'PATROL':
        this.updatePatrol(dt);
        break;
      case 'INVESTIGATE':
        this.updateInvestigate(dt);
        break;
      case 'COMBAT':
        this.updateCombat(dt);
        break;
      case 'RETREAT':
        this.updateRetreat(dt);
        break;
    }

    // Stuck detection & recovery
    this.updateStuckDetection(dt);

    // 5. Weapon Elevation Tracking (tilt gun vertically towards player)
    if (this.botGun && this.player && !this.player.isDead) {
      const muzzlePos = this.getMuzzlePosition();
      const toPlayerY = (this.player.position.y + (this.player.currentEyeHeight || 1.62) * 0.7) - muzzlePos.y;
      const distHoriz = Math.hypot(this.player.position.x - muzzlePos.x, this.player.position.z - muzzlePos.z);
      const targetPitch = -Math.atan2(toPlayerY, Math.max(distHoriz, 1.0));
      this.botGun.rotation.x = THREE.MathUtils.lerp(this.botGun.rotation.x, targetPitch, 8.0 * dt);
    }

    // 6. Cooldowns & Muzzle Flash
    if (this.fireCooldown > 0) this.fireCooldown -= dt;
    if (this.reactionTimer > 0) this.reactionTimer -= dt;

    if (this.flashTimer > 0) {
      this.flashTimer -= dt;
      if (this.flashTimer <= 0 && this.muzzleFlash) {
        this.muzzleFlash.visible = false;
      }
    }

    // Update Tracer & Spark Pool timers
    if (this.tracerPool) {
      for (let i = 0; i < this.tracerPoolSize; i++) {
        const item = this.tracerPool[i];
        if (item.timer > 0) {
          item.timer -= dt;
          if (item.timer <= 0) {
            item.line.visible = false;
          }
        }
      }
    }

    if (this.sparkPool) {
      for (let i = 0; i < this.sparkPoolSize; i++) {
        const item = this.sparkPool[i];
        if (item.timer > 0) {
          item.timer -= dt;
          if (item.timer <= 0) {
            item.mesh.visible = false;
          }
        }
      }
    }

    // 7. Swept Collision & Map Physics
    this.resolveMovement(dt);
    this.updateAABB();

    // 8. Sync Root Transform
    this.root.position.copy(this.position);
    this.root.rotation.y = this.yaw;
  }

  // =========================================================================
  // LEANING & SIGHTLINE GEOMETRY
  // =========================================================================
  getCenterEyePosition() {
    const eyeY = this.isCrouching ? 0.95 : 1.35;
    return this.position.clone().add(new THREE.Vector3(0, eyeY, 0));
  }

  getLeanedEyePosition(leanAmount) {
    const eyeY = this.isCrouching ? 0.95 : 1.35;
    const eye = this.position.clone().add(new THREE.Vector3(0, eyeY, 0));
    const localRight = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    eye.add(localRight.multiplyScalar(leanAmount * this.maxLeanOffset));
    return eye;
  }

  getEyePosition() {
    const eyeY = this.isCrouching ? 0.95 : 1.35;
    const eye = this.position.clone().add(new THREE.Vector3(0, eyeY, 0));
    const localRight = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    eye.add(localRight.multiplyScalar(this.currentLean * this.maxLeanOffset));
    return eye;
  }

  getMuzzlePosition() {
    const eyeY = this.isCrouching ? 0.72 : 1.05;
    const muzzle = this.position.clone().add(new THREE.Vector3(0, eyeY, 0));
    const forward = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    const localRight = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    muzzle.add(forward.multiplyScalar(0.45));
    muzzle.add(localRight.multiplyScalar(0.25 + this.currentLean * this.maxLeanOffset));
    return muzzle;
  }

  checkLineOfSight() {
    if (this.player.isDead) {
      this.hasLineOfSight = false;
      return;
    }

    const botEye = this.getEyePosition();
    const playerEye = this.player.position.clone().add(new THREE.Vector3(0, this.player.currentEyeHeight || 1.62, 0));
    const playerChest = this.player.position.clone().add(new THREE.Vector3(0, (this.player.currentEyeHeight || 1.62) * 0.65, 0));

    const distHead = botEye.distanceTo(playerEye);
    if (distHead > 65.0) {
      this.hasLineOfSight = false;
      return;
    }

    const occluders = (this.map.occluderMeshes && this.map.occluderMeshes.length > 0) ? this.map.occluderMeshes : this.map.colliderMeshes;

    // 1. Check head visibility
    const dirHead = playerEye.clone().sub(botEye).normalize();
    this.raycaster.set(botEye, dirHead);
    this.raycaster.near = 0.15;
    this.raycaster.far = distHead;
    const hitsHead = this.raycaster.intersectObjects(occluders, false);
    if (hitsHead.length === 0 || hitsHead[0].distance >= distHead - 0.25) {
      this.hasLineOfSight = true;
      return;
    }

    // 2. Check chest visibility
    const distChest = botEye.distanceTo(playerChest);
    const dirChest = playerChest.clone().sub(botEye).normalize();
    this.raycaster.set(botEye, dirChest);
    this.raycaster.near = 0.15;
    this.raycaster.far = distChest;
    const hitsChest = this.raycaster.intersectObjects(occluders, false);
    this.hasLineOfSight = (hitsChest.length === 0 || hitsChest[0].distance >= distChest - 0.25);
  }

  evaluateTacticalLeaning(dt) {
    this.leanDecisionTimer -= dt;
    if (this.leanDecisionTimer > 0) return;
    this.leanDecisionTimer = 0.1; // 10 Hz check for responsive peeking

    if (this.player.isDead || this.state === 'RETREAT') {
      this.targetLean = 0.0;
      return;
    }

    const centerEye = this.getCenterEyePosition();
    const playerEye = this.player.position.clone().add(
      new THREE.Vector3(0, this.player.currentEyeHeight || 1.62, 0)
    );
    const playerChest = this.player.position.clone().add(
      new THREE.Vector3(0, (this.player.currentEyeHeight || 1.62) * 0.65, 0)
    );

    const distToPlayer = centerEye.distanceTo(playerEye);
    if (distToPlayer > 55.0) {
      this.targetLean = 0.0;
      return;
    }

    const dirCenter = playerEye.clone().sub(centerEye).normalize();

    // In PATROL, only evaluate leaning if player is in front of bot
    if (this.state === 'PATROL') {
      const forward = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
      if (forward.dot(dirCenter) < 0.2) {
        this.targetLean = 0.0;
        return;
      }
    }

    const occluders = (this.map.occluderMeshes && this.map.occluderMeshes.length > 0) ? this.map.occluderMeshes : this.map.colliderMeshes;

    // Check if bot's center body is blocked by a nearby object/cover
    this.raycaster.set(centerEye, dirCenter);
    this.raycaster.near = 0.15;
    this.raycaster.far = distToPlayer;
    const centerHits = this.raycaster.intersectObjects(occluders, false);
    const centerBlocked = (centerHits.length > 0 && centerHits[0].distance < distToPlayer - 0.25);
    const behindNearbyObject = centerBlocked && (centerHits[0].distance < 5.5);

    // If NOT behind an object: MUST NOT LEAN! Keep upright posture in open areas!
    if (!behindNearbyObject) {
      this.targetLean = 0.0;
      return;
    }

    // The bot IS behind an object. Test if leaning left or right allows him to see the player:
    const canSeePlayer = (fromEye) => {
      // Check head
      const dHead = fromEye.distanceTo(playerEye);
      const dirH = playerEye.clone().sub(fromEye).normalize();
      this.raycaster.set(fromEye, dirH);
      this.raycaster.near = 0.15;
      this.raycaster.far = dHead;
      const hH = this.raycaster.intersectObjects(occluders, false);
      if (hH.length === 0 || hH[0].distance >= dHead - 0.25) return true;

      // Check chest
      const dChest = fromEye.distanceTo(playerChest);
      const dirC = playerChest.clone().sub(fromEye).normalize();
      this.raycaster.set(fromEye, dirC);
      this.raycaster.near = 0.15;
      this.raycaster.far = dChest;
      const hC = this.raycaster.intersectObjects(occluders, false);
      if (hC.length === 0 || hC[0].distance >= dChest - 0.25) return true;

      return false;
    };

    const leftEye = this.getLeanedEyePosition(-1.0);
    const rightEye = this.getLeanedEyePosition(1.0);

    const canSeeLeft = canSeePlayer(leftEye);
    const canSeeRight = canSeePlayer(rightEye);

    if (canSeeLeft && !canSeeRight) {
      this.targetLean = -1.0; // Peek left around object to see player
    } else if (canSeeRight && !canSeeLeft) {
      this.targetLean = 1.0;  // Peek right around object to see player
    } else if (canSeeLeft && canSeeRight) {
      // Both sides clear: hold current lean if already leaning, or default right
      if (this.targetLean !== -1.0 && this.targetLean !== 1.0) {
        this.targetLean = 1.0;
      }
    } else {
      // Completely behind a wall/obstacle where neither lean can see the player
      this.targetLean = 0.0;
    }
  }

  updateLeaningTransform(dt) {
    this.currentLean = THREE.MathUtils.lerp(this.currentLean, this.targetLean, 10.0 * dt);

    if (this.leanGroup) {
      this.leanGroup.position.x = this.currentLean * this.maxLeanOffset;
      this.leanGroup.rotation.z = -this.currentLean * this.maxLeanRoll;
    }

    if (this.beanMesh) {
      this.beanMesh.rotation.z = -this.currentLean * 0.08;
      this.beanMesh.position.x = this.currentLean * 0.12;
    }

    if (this.crouchGroup) {
      const targetCrouchY = this.isCrouching ? -0.36 : 0.0;
      this.crouchGroup.position.y = THREE.MathUtils.lerp(this.crouchGroup.position.y, targetCrouchY, 10.0 * dt);
    }
  }

  // =========================================================================
  // SPATIAL STEERING & COVER GEOMETRY HELPERS
  // =========================================================================
  angleDiff(current, target) {
    let diff = (target - current) % (Math.PI * 2);
    if (diff > Math.PI) diff -= Math.PI * 2;
    if (diff < -Math.PI) diff += Math.PI * 2;
    return diff;
  }

  lerpAngle(current, target, alpha) {
    return current + this.angleDiff(current, target) * Math.min(1.0, alpha);
  }

  buildCoverObstacles() {
    this.occlusionBoxes = [];
    this.coverSources = [];
    const colliders = (this.map && this.map.colliders) ? this.map.colliders : [];

    for (let i = 0; i < colliders.length; i++) {
      const box = colliders[i];
      const size = box.getSize(this._tmpVecA);
      const center = box.getCenter(this._tmpVecB);

      // Ignore floor slabs, stair steps, and high ceiling trims
      const isFloorSlab = (box.max.y <= 1.7 && size.x * size.z > 20.0);
      const isStairStep = (size.z <= 0.45 && size.x >= 7.0 && box.max.y <= 1.65);
      const isSkyTrim = (box.min.y > 4.0);
      if (isFloorSlab || isStairStep || isSkyTrim || size.y < 0.7) continue;

      this.occlusionBoxes.push(box);

      // Tactical obstacles inside or bordering playable lanes (crates, car, bastions, T-covers, pit walls, pillars)
      if (size.x < 13.0 && size.z < 13.0 && box.min.y <= 2.2) {
        this.coverSources.push({
          box,
          center: center.clone(),
          size: size.clone()
        });
      }
    }
  }

  getGroundYAt(x, z, referenceY = this.position.y) {
    const r = this.radius * 0.75;
    const minX = x - r;
    const maxX = x + r;
    const minZ = z - r;
    const maxZ = z + r;
    let groundY = 0.0;

    const colliders = this.map.colliders;
    for (let i = 0; i < colliders.length; i++) {
      const box = colliders[i];
      if (box.max.x > minX && box.min.x < maxX && box.max.z > minZ && box.min.z < maxZ) {
        if (box.max.y <= referenceY + 0.5 && box.max.y > groundY) {
          groundY = box.max.y;
        }
      }
    }
    return groundY;
  }

  isPointBlocked(x, y, z, radius = this.radius) {
    const minX = x - radius;
    const maxX = x + radius;
    const minZ = z - radius;
    const maxZ = z + radius;
    const feetY = y + 0.42;
    const headY = y + this.height - 0.05;

    const colliders = this.map.colliders;
    for (let i = 0; i < colliders.length; i++) {
      const box = colliders[i];
      if (box.max.y <= feetY || box.min.y >= headY) continue;
      if (box.max.x > minX && box.min.x < maxX && box.max.z > minZ && box.min.z < maxZ) {
        return true;
      }
    }
    return false;
  }

  isWalkablePosition(x, z, refY = this.position.y, maxDrop = 0.65) {
    if (Math.abs(x) > 10.6 || Math.abs(z) > 23.4) return null;
    const groundY = this.getGroundYAt(x, z, refY);
    if (groundY > refY + 0.45 || groundY < refY - maxDrop) return null;
    if (this.isPointBlocked(x, groundY, z, this.radius + 0.04)) return null;
    return groundY;
  }

  computeSteeredDirection(desiredX, desiredZ, allowDrop = false) {
    const len = Math.hypot(desiredX, desiredZ);
    if (len < 0.0001) return { x: 0, z: 0 };
    const dirX = desiredX / len;
    const dirZ = desiredZ / len;
    const baseAngle = Math.atan2(dirZ, dirX);
    const maxDrop = allowDrop ? 0.85 : 0.52;
    const turn = this.avoidTurnDir;

    const offsets = [
      0,
      turn * 0.55, -turn * 0.55,
      turn * 1.1, -turn * 1.1,
      turn * 1.65, -turn * 1.65,
      turn * 2.25, -turn * 2.25
    ];

    for (let i = 0; i < offsets.length; i++) {
      const ang = baseAngle + offsets[i];
      const cx = Math.cos(ang);
      const cz = Math.sin(ang);

      const y1 = this.isWalkablePosition(this.position.x + cx * 0.72, this.position.z + cz * 0.72, this.position.y, maxDrop);
      if (y1 === null) continue;

      const y2 = this.isWalkablePosition(this.position.x + cx * 1.32, this.position.z + cz * 1.32, y1, maxDrop);
      if (y2 !== null) {
        return { x: cx, z: cz };
      }
    }

    // Fallback: check single-step near clearance so tight corners still slide
    for (let i = 0; i < offsets.length; i++) {
      const ang = baseAngle + offsets[i];
      const cx = Math.cos(ang);
      const cz = Math.sin(ang);
      if (this.isWalkablePosition(this.position.x + cx * 0.55, this.position.z + cz * 0.55, this.position.y, maxDrop) !== null) {
        return { x: cx, z: cz };
      }
    }

    return { x: dirX, z: dirZ };
  }

  isRayOccludedByBoxes(origin, target, maxDistFromTarget = Infinity) {
    const dir = this._tmpVecC.copy(target).sub(origin);
    const totalDist = dir.length();
    if (totalDist < 0.2) return false;
    dir.divideScalar(totalDist);
    this._tmpRay.set(origin, dir);

    for (let i = 0; i < this.occlusionBoxes.length; i++) {
      const hit = this._tmpRay.intersectBox(this.occlusionBoxes[i], this._tmpVecA);
      if (hit) {
        const hitDist = origin.distanceTo(hit);
        if (hitDist > 0.1 && hitDist < totalDist - 0.25 && (totalDist - hitDist) <= maxDistFromTarget) {
          return true;
        }
      }
    }
    return false;
  }

  isRayOccludedByMap(origin, target) {
    const occluders = (this.map.occluderMeshes && this.map.occluderMeshes.length > 0)
      ? this.map.occluderMeshes
      : this.map.colliderMeshes;
    const dir = this._tmpVecC.copy(target).sub(origin);
    const dist = dir.length();
    if (dist < 0.2) return false;
    dir.divideScalar(dist);
    this.raycaster.set(origin, dir);
    this.raycaster.near = 0.15;
    this.raycaster.far = dist;
    const hits = this.raycaster.intersectObjects(occluders, false);
    return hits.length > 0 && hits[0].distance < dist - 0.25;
  }

  findPeekDirection(cx, cy, cz, threatEye) {
    const toThreatX = threatEye.x - cx;
    const toThreatZ = threatEye.z - cz;
    const len = Math.hypot(toThreatX, toThreatZ);
    if (len < 0.5) return null;

    // Perpendicular lateral unit vector
    const perpX = -toThreatZ / len;
    const perpZ = toThreatX / len;

    const offsets = [0.85, 1.30];
    for (let o = 0; o < offsets.length; o++) {
      const dist = offsets[o];
      for (let side = -1; side <= 1; side += 2) {
        const px = cx + perpX * side * dist;
        const pz = cz + perpZ * side * dist;
        const py = this.isWalkablePosition(px, pz, cy, 0.5);
        if (py === null) continue;

        const peekEye = this._tmpVecB.set(px, py + 1.35, pz);
        if (!this.isRayOccludedByBoxes(threatEye, peekEye)) {
          return new THREE.Vector3(perpX * side, 0, perpZ * side);
        }
      }
    }
    return null;
  }

  findBestCover(threatPos, { preferRetreat = false, maxSearchRadius = 12.0 } = {}) {
    if (!threatPos || this.coverSources.length === 0) return null;

    const threatEye = new THREE.Vector3(
      threatPos.x,
      threatPos.y + ((this.player && this.player.currentEyeHeight) || 1.62),
      threatPos.z
    );
    const botPos = this.position;
    const botToThreatX = threatPos.x - botPos.x;
    const botToThreatZ = threatPos.z - botPos.z;
    const botToThreatDist = Math.hypot(botToThreatX, botToThreatZ);
    const dirToThreatX = botToThreatDist > 0.01 ? botToThreatX / botToThreatDist : 0;
    const dirToThreatZ = botToThreatDist > 0.01 ? botToThreatZ / botToThreatDist : 0;

    const pad = this.radius + 0.34;
    const maxDrop = preferRetreat ? 0.90 : 0.60;
    const minThreatDist = preferRetreat ? 3.2 : 4.2;
    const candidates = [];

    for (let i = 0; i < this.coverSources.length; i++) {
      const src = this.coverSources[i];
      const box = src.box;
      const clampedX = Math.max(box.min.x, Math.min(box.max.x, botPos.x));
      const clampedZ = Math.max(box.min.z, Math.min(box.max.z, botPos.z));
      if (Math.hypot(clampedX - botPos.x, clampedZ - botPos.z) > maxSearchRadius + 1.5) continue;

      const pts = [];
      // 1. Point directly opposite threat around obstacle perimeter
      const awayX = src.center.x - threatPos.x;
      const awayZ = src.center.z - threatPos.z;
      const awayLen = Math.hypot(awayX, awayZ);
      if (awayLen > 0.05) {
        const nx = awayX / awayLen;
        const nz = awayZ / awayLen;
        const halfX = src.size.x * 0.5 + pad;
        const halfZ = src.size.z * 0.5 + pad;
        const scale = Math.min(
          Math.abs(nx) > 0.01 ? halfX / Math.abs(nx) : Infinity,
          Math.abs(nz) > 0.01 ? halfZ / Math.abs(nz) : Infinity
        );
        pts.push([src.center.x + nx * scale, src.center.z + nz * scale]);
      }

      // 2. Face samples (including along-edge points for wider obstacles like bastions/retaining walls)
      const xSteps = src.size.x > 3.2 ? [-src.size.x * 0.32, 0, src.size.x * 0.32] : [0];
      const zSteps = src.size.z > 3.2 ? [-src.size.z * 0.32, 0, src.size.z * 0.32] : [0];

      for (let k = 0; k < xSteps.length; k++) {
        pts.push([src.center.x + xSteps[k], box.min.z - pad]);
        pts.push([src.center.x + xSteps[k], box.max.z + pad]);
      }
      for (let k = 0; k < zSteps.length; k++) {
        pts.push([box.min.x - pad, src.center.z + zSteps[k]]);
        pts.push([box.max.x + pad, src.center.z + zSteps[k]]);
      }

      // 3. Corner-peek anchor spots
      pts.push([box.min.x - pad, box.min.z + 0.2]);
      pts.push([box.max.x + pad, box.min.z + 0.2]);
      pts.push([box.min.x - pad, box.max.z - 0.2]);
      pts.push([box.max.x + pad, box.max.z - 0.2]);

      for (let p = 0; p < pts.length; p++) {
        const cx = pts[p][0];
        const cz = pts[p][1];
        const distFromBot = Math.hypot(cx - botPos.x, cz - botPos.z);
        if (distFromBot > maxSearchRadius) continue;

        const distFromThreat = Math.hypot(cx - threatPos.x, cz - threatPos.z);
        if (distFromThreat < minThreatDist) continue;

        const cy = this.isWalkablePosition(cx, cz, botPos.y, maxDrop);
        if (cy === null) continue;

        // Verify obstacle height at this ground level can actually cover a crouched or standing bot
        if (box.max.y - cy < 0.85) continue;

        const standEye = new THREE.Vector3(cx, cy + 1.35, cz);
        const crouchEye = new THREE.Vector3(cx, cy + 0.95, cz);

        const standBlocked = this.isRayOccludedByBoxes(threatEye, standEye, 3.6);
        const crouchBlocked = standBlocked || this.isRayOccludedByBoxes(threatEye, crouchEye, 3.6);
        if (!crouchBlocked) continue;

        let peekDir = null;
        if (!preferRetreat) {
          peekDir = this.findPeekDirection(cx, cy, cz, threatEye);
        }

        let score = 0;
        score -= distFromBot * (preferRetreat ? 1.15 : 1.05);
        score += standBlocked ? 4.5 : 1.5;

        if (preferRetreat) {
          score += Math.min(distFromThreat, 20.0) * 0.45;
          // Penalize cover that requires running toward the player
          if (distFromBot > 0.5) {
            const moveDot = ((cx - botPos.x) / distFromBot) * dirToThreatX + ((cz - botPos.z) / distFromBot) * dirToThreatZ;
            if (moveDot > 0.35) score -= 8.0 * moveDot;
          }
          // Penalize exposed midpoint on longer retreats
          if (distFromBot > 6.0) {
            const midX = (botPos.x + cx) * 0.5;
            const midZ = (botPos.z + cz) * 0.5;
            const midY = (botPos.y + cy) * 0.5;
            if (!this.isRayOccludedByBoxes(threatEye, new THREE.Vector3(midX, midY + 1.25, midZ))) {
              score -= 2.0;
            }
          }
        } else {
          if (peekDir) score += 4.0;
          // Prefer tactical engagement distance (7m - 20m)
          if (distFromThreat >= 7.0 && distFromThreat <= 20.0) score += 2.0;
        }

        candidates.push({
          pos: new THREE.Vector3(cx, cy, cz),
          box,
          requiresCrouch: !standBlocked,
          peekDir,
          standEye,
          crouchEye,
          score
        });
      }
    }

    if (candidates.length === 0) return null;
    candidates.sort((a, b) => b.score - a.score);

    // Confirm top candidates against exact 3D occluder meshes (handles rotated car geometry)
    const verifyCount = Math.min(4, candidates.length);
    for (let i = 0; i < verifyCount; i++) {
      const c = candidates[i];
      const testPoint = c.requiresCrouch ? c.crouchEye : c.standEye;
      if (this.isRayOccludedByMap(threatEye, testPoint)) {
        return {
          pos: c.pos,
          box: c.box,
          requiresCrouch: c.requiresCrouch,
          peekDir: c.peekDir
        };
      }
    }
    return null;
  }

  clearCover() {
    this.coverPos = null;
    this.coverObstacleBox = null;
    this.coverRequiresCrouch = false;
    this.coverPeekDir.set(0, 0, 0);
    this.coverTimeSpent = 0;
    this.coverPeekTimer = 0;
    this.coverTuckTimer = 0;
    this.isPeekingOut = false;
  }

  assignCoverSpot(spot) {
    if (!spot) {
      this.clearCover();
      return false;
    }
    this.coverPos = spot.pos;
    this.coverObstacleBox = spot.box;
    this.coverRequiresCrouch = spot.requiresCrouch;
    if (spot.peekDir) {
      this.coverPeekDir.copy(spot.peekDir);
    } else {
      this.coverPeekDir.set(0, 0, 0);
    }
    this.coverTimeSpent = 0;
    this.coverPeekTimer = 0;
    this.coverTuckTimer = 0;
    this.isPeekingOut = false;
    return true;
  }

  isCoverValid(coverPos, threatPos, requiresCrouch) {
    if (!coverPos || !threatPos) return false;
    const threatEye = new THREE.Vector3(
      threatPos.x,
      threatPos.y + ((this.player && this.player.currentEyeHeight) || 1.62),
      threatPos.z
    );
    const coverEye = new THREE.Vector3(
      coverPos.x,
      coverPos.y + (requiresCrouch ? 0.95 : 1.35),
      coverPos.z
    );
    return this.isRayOccludedByBoxes(threatEye, coverEye, 4.0) &&
      this.isRayOccludedByMap(threatEye, coverEye);
  }

  enterRetreat() {
    this.state = 'RETREAT';
    this.retreatTimer = 4.5;
    this.retreatState = 'MOVING_TO_COVER';
    this.coverHoldTimer = 0;
    this.isCrouching = false;
    this.targetLean = 0.0;
    this.isPeekingOut = false;

    const threat = this.lastSeenPos || (this.player && !this.player.isDead ? this.player.position : null);
    if (threat) {
      const spot = this.findBestCover(threat, { preferRetreat: true, maxSearchRadius: 28.0 });
      this.assignCoverSpot(spot);
    } else {
      this.clearCover();
    }
  }

  updateStuckDetection(dt) {
    const speedSq = this.velocity.x * this.velocity.x + this.velocity.z * this.velocity.z;
    if (speedSq < 1.0) {
      this.stuckTimer = 0;
      this.lastStuckCheckPos.copy(this.position);
      return;
    }

    this.stuckTimer += dt;
    if (this.stuckTimer >= 0.4) {
      const moved = Math.hypot(
        this.position.x - this.lastStuckCheckPos.x,
        this.position.z - this.lastStuckCheckPos.z
      );
      this.lastStuckCheckPos.copy(this.position);
      this.stuckTimer = 0;

      if (moved < 0.16) {
        this.avoidTurnDir *= -1;
        this.strafeDir *= -1;
        if (this.coverPos) {
          this.clearCover();
          this.coverCheckTimer = 0.2;
        }
        if (this.state === 'PATROL') {
          this.currentWaypointIndex = (this.currentWaypointIndex + 1) % this.activeRoute.length;
        }
      }
    }
  }

  // =========================================================================
  // FSM BEHAVIORS
  // =========================================================================
  updatePatrol(dt) {
    this.isCrouching = false;
    this.clearCover();

    // Handle tactical pause at vantage point (peeking before pushing)
    if (this.pauseAtWaypointTimer > 0) {
      this.pauseAtWaypointTimer -= dt;
      this.velocity.set(0, 0, 0);
      return;
    }

    const targetWp = this.activeRoute[this.currentWaypointIndex];
    const toWpX = targetWp.x - this.position.x;
    const toWpZ = targetWp.z - this.position.z;
    const dist = Math.hypot(toWpX, toWpZ);

    if (dist < 1.4) {
      this.currentWaypointIndex++;
      if (this.currentWaypointIndex >= this.activeRoute.length) {
        // Switch between dynamic routes for unpredictable patrol
        const routeKeys = Object.keys(this.routes);
        const randomKey = routeKeys[Math.floor(Math.random() * routeKeys.length)];
        this.activeRoute = this.routes[randomKey];
        this.currentWaypointIndex = 0;
      }

      // 40% chance to pause at key chokepoints and hold angle for 1.2s
      if (Math.random() < 0.4) {
        this.pauseAtWaypointTimer = 1.2 + Math.random() * 0.8;
      }
    } else {
      const steered = this.computeSteeredDirection(toWpX, toWpZ, true);
      const targetYaw = Math.atan2(-steered.x, -steered.z);
      this.yaw = this.lerpAngle(this.yaw, targetYaw, 5.0 * dt);
      this.velocity.x = steered.x * this.walkSpeed;
      this.velocity.z = steered.z * this.walkSpeed;
    }
  }

  updateInvestigate(dt) {
    this.isCrouching = false;
    this.clearCover();
    const target = this.investigatePos || this.lastSeenPos;
    if (!target) {
      this.state = 'PATROL';
      return;
    }

    const toTargetX = target.x - this.position.x;
    const toTargetZ = target.z - this.position.z;
    const dist = Math.hypot(toTargetX, toTargetZ);

    if (dist < 1.8) {
      this.investigatePos = null;
      this.lastSeenPos = null;
      this.state = 'PATROL';
    } else {
      const steered = this.computeSteeredDirection(toTargetX, toTargetZ, true);
      const targetYaw = Math.atan2(-steered.x, -steered.z);
      this.yaw = this.lerpAngle(this.yaw, targetYaw, 6.0 * dt);
      this.velocity.x = steered.x * this.sprintSpeed;
      this.velocity.z = steered.z * this.sprintSpeed;
    }
  }

  updateCombat(dt) {
    // 1. Aim Tracking (shortest-angle wrap prevents 360 spin across +-PI)
    const toPlayerX = this.player.position.x - this.position.x;
    const toPlayerZ = this.player.position.z - this.position.z;
    const playerDist = Math.hypot(toPlayerX, this.player.position.y - this.position.y, toPlayerZ);
    const horizDist = Math.hypot(toPlayerX, toPlayerZ);
    const dirX = horizDist > 0.001 ? toPlayerX / horizDist : 0;
    const dirZ = horizDist > 0.001 ? toPlayerZ / horizDist : -1;

    const targetYaw = Math.atan2(-dirX, -dirZ);
    this.yaw = this.lerpAngle(this.yaw, targetYaw, this.aimSpeed * dt);

    // 2. Low-Health Retreat / Seek Cover Evaluation
    if (this.health <= this.lowHealthThreshold && this.retreatCooldown <= 0) {
      this.enterRetreat();
      return;
    }

    // 3. Tactical Cover Acquisition & Validation
    this.coverCheckTimer -= dt;
    if (this.coverPos) {
      this.coverTimeSpent += dt;
      if (playerDist < 4.5 || !this.isCoverValid(this.coverPos, this.player.position, this.coverRequiresCrouch)) {
        this.clearCover();
        this.coverCheckTimer = 0.6;
      } else if (this.coverTimeSpent > 6.5 && !this.hasLineOfSight && this.lostSightTimer > 1.5) {
        this.clearCover();
        this.coverCheckTimer = 0.5;
      }
    }

    if (!this.coverPos && this.coverCheckTimer <= 0) {
      this.coverCheckTimer = 0.55 + Math.random() * 0.30;
      if (playerDist > 5.5) {
        const spot = this.findBestCover(this.player.position, { preferRetreat: false, maxSearchRadius: 9.5 });
        if (spot) {
          this.assignCoverSpot(spot);
        }
      }
    }

    // 4. Movement: Cover-Peek Tactics OR Active Gunfight Strafing
    if (this.coverPos) {
      this.executeCombatCoverMovement(dt, dirX, dirZ, playerDist);
    } else {
      this.executeCombatStrafeMovement(dt, playerDist);
    }

    // 5. Ballistics Firing
    if (this.fireCooldown <= 0 && this.reactionTimer <= 0) {
      const yawDelta = Math.abs(this.angleDiff(this.yaw, targetYaw));
      if (yawDelta < 0.45 && this.hasLineOfSight) {
        this.fireBurst();
      }
    }
  }

  executeCombatCoverMovement(dt, dirToPlayerX, dirToPlayerZ, playerDist) {
    const toCoverX = this.coverPos.x - this.position.x;
    const toCoverZ = this.coverPos.z - this.position.z;
    const distToCover = Math.hypot(toCoverX, toCoverZ);

    if (distToCover > 0.75 && !this.isPeekingOut) {
      // Move into cover while weaving slightly if exposed
      this.isCrouching = false;
      const steered = this.computeSteeredDirection(toCoverX, toCoverZ, false);
      let moveX = steered.x * this.walkSpeed;
      let moveZ = steered.z * this.walkSpeed;

      if (this.hasLineOfSight) {
        this.strafeTimer -= dt;
        if (this.strafeTimer <= 0) {
          this.strafeDir *= -1;
          this.strafeTimer = 0.35 + Math.random() * 0.35;
        }
        const perpX = -steered.z;
        const perpZ = steered.x;
        const probeX = this.position.x + perpX * this.strafeDir * 0.85;
        const probeZ = this.position.z + perpZ * this.strafeDir * 0.85;
        if (this.isWalkablePosition(probeX, probeZ, this.position.y, 0.5) !== null) {
          moveX += perpX * this.strafeDir * 1.4;
          moveZ += perpZ * this.strafeDir * 1.4;
        }
      }

      this.velocity.x = moveX;
      this.velocity.z = moveZ;
      return;
    }

    // At cover: alternate between tucking behind obstacle during cooldown and peeking out to fire
    if (this.coverTuckTimer > 0) {
      this.coverTuckTimer -= dt;
    }
    if (this.coverPeekTimer > 0) {
      this.coverPeekTimer -= dt;
    }

    const readyToShoot = this.fireCooldown <= 0.12 && this.reactionTimer <= 0;

    if (!this.isPeekingOut && readyToShoot && this.coverTuckTimer <= 0) {
      this.isPeekingOut = true;
      this.isCrouching = false;
      this.coverPeekTimer = 0.85 + Math.random() * 0.35;
      this.checkLineOfSight();
      this.losTimer = 0.05;
    } else if (this.isPeekingOut && (this.fireCooldown > 0.25 || this.coverPeekTimer <= 0)) {
      this.isPeekingOut = false;
      this.coverTuckTimer = 0.38 + Math.random() * 0.25;
    }

    if (this.isPeekingOut) {
      this.isCrouching = false;
      if (this.hasLineOfSight) {
        // Already have sight (e.g. via tactical lean or over low cover): hold peak angle or micro-strafe
        if (this.targetLean !== 0.0) {
          this.velocity.set(0, 0, 0);
        } else {
          this.strafeTimer -= dt;
          if (this.strafeTimer <= 0) {
            this.strafeDir *= -1;
            this.strafeTimer = 0.35 + Math.random() * 0.3;
          }
          const rightX = Math.cos(this.yaw);
          const rightZ = -Math.sin(this.yaw);
          const pX = this.position.x + rightX * this.strafeDir * 0.75;
          const pZ = this.position.z + rightZ * this.strafeDir * 0.75;
          if (this.isWalkablePosition(pX, pZ, this.position.y, 0.5) !== null && distToCover < 1.2) {
            this.velocity.x = rightX * this.strafeDir * (this.strafeSpeed * 0.7);
            this.velocity.z = rightZ * this.strafeDir * (this.strafeSpeed * 0.7);
          } else {
            this.velocity.set(0, 0, 0);
          }
        }
      } else if (this.coverPeekDir.lengthSq() > 0.1 && distToCover < 1.55) {
        // Step laterally out around the obstacle edge to peek
        const peekTargetX = this.coverPos.x + this.coverPeekDir.x * 1.25;
        const peekTargetZ = this.coverPos.z + this.coverPeekDir.z * 1.25;
        const dx = peekTargetX - this.position.x;
        const dz = peekTargetZ - this.position.z;
        const d = Math.hypot(dx, dz);
        if (d > 0.15 && this.isWalkablePosition(this.position.x + (dx / d) * 0.6, this.position.z + (dz / d) * 0.6, this.position.y, 0.5) !== null) {
          this.velocity.x = (dx / d) * this.strafeSpeed;
          this.velocity.z = (dz / d) * this.strafeSpeed;
        } else {
          this.velocity.set(0, 0, 0);
        }
      } else if (this.coverRequiresCrouch && this.coverPeekTimer > 0.65) {
        this.velocity.set(0, 0, 0);
      } else {
        // Cover angle blocked both ways; drop cover and strafe normally
        this.clearCover();
        this.executeCombatStrafeMovement(dt, playerDist);
      }
    } else {
      // Tuck back behind cover anchor and crouch if behind waist-high or full cover during pause
      this.isCrouching = this.coverRequiresCrouch || (this.coverTuckTimer > 0.15);
      if (distToCover > 0.22) {
        const steered = this.computeSteeredDirection(toCoverX, toCoverZ, false);
        this.velocity.x = steered.x * this.strafeSpeed;
        this.velocity.z = steered.z * this.strafeSpeed;
      } else {
        this.velocity.set(0, 0, 0);
      }
    }
  }

  executeCombatStrafeMovement(dt, playerDist) {
    this.strafeTimer -= dt;
    if (this.strafeTimer <= 0) {
      this.strafeDir *= -1;
      this.strafeTimer = 0.38 + Math.random() * 0.55;
      // Short tactical crouch-dips make headshot tracking harder without staying slow for long
      this.isCrouching = (Math.random() < 0.22);
    }

    const rightX = Math.cos(this.yaw);
    const rightZ = -Math.sin(this.yaw);
    const forwardX = -Math.sin(this.yaw);
    const forwardZ = -Math.cos(this.yaw);

    // Dynamic distance management
    let pushMult = 0;
    if (playerDist > 21.0) {
      pushMult = 0.7;
    } else if (playerDist < 5.5) {
      pushMult = -0.8;
    }

    // Probe lateral strafe path so bot doesn't grind walls or step off 1.6m ledges
    let lateralMult = this.strafeDir;
    const probeDist = 0.95;
    let probeX = this.position.x + rightX * lateralMult * probeDist;
    let probeZ = this.position.z + rightZ * lateralMult * probeDist;

    if (this.isWalkablePosition(probeX, probeZ, this.position.y, 0.50) === null) {
      lateralMult = -this.strafeDir;
      probeX = this.position.x + rightX * lateralMult * probeDist;
      probeZ = this.position.z + rightZ * lateralMult * probeDist;

      if (this.isWalkablePosition(probeX, probeZ, this.position.y, 0.50) !== null) {
        this.strafeDir = lateralMult;
        this.strafeTimer = 0.45 + Math.random() * 0.4;
      } else {
        lateralMult = 0;
      }
    }

    const curSpeed = this.isCrouching ? (this.strafeSpeed * 0.62) : this.strafeSpeed;
    let vx = (rightX * curSpeed * lateralMult) + (forwardX * this.walkSpeed * pushMult);
    let vz = (rightZ * curSpeed * lateralMult) + (forwardZ * this.walkSpeed * pushMult);

    // Ensure forward/back push also respects ledge/wall safety
    if (Math.hypot(vx, vz) > 0.2) {
      const lookX = this.position.x + (vx / Math.hypot(vx, vz)) * 0.75;
      const lookZ = this.position.z + (vz / Math.hypot(vx, vz)) * 0.75;
      if (this.isWalkablePosition(lookX, lookZ, this.position.y, 0.52) === null) {
        const steered = this.computeSteeredDirection(vx, vz, false);
        const mag = Math.hypot(vx, vz);
        vx = steered.x * mag;
        vz = steered.z * mag;
      }
    }

    this.velocity.x = vx;
    this.velocity.z = vz;
  }

  updateRetreat(dt) {
    this.retreatTimer -= dt;

    const threat = this.lastSeenPos || (this.player && !this.player.isDead ? this.player.position : null);
    if (this.retreatTimer <= 0 || !threat) {
      this.retreatCooldown = 4.5;
      this.state = threat ? 'COMBAT' : 'PATROL';
      this.retreatState = null;
      return;
    }

    if (this.retreatState === 'IN_COVER') {
      this.coverHoldTimer -= dt;
      this.isCrouching = true;
      this.velocity.set(0, 0, 0);

      // Keep eyes aimed toward threat's direction
      const toThreatX = threat.x - this.position.x;
      const toThreatZ = threat.z - this.position.z;
      const targetYaw = Math.atan2(-toThreatX, -toThreatZ);
      this.yaw = this.lerpAngle(this.yaw, targetYaw, this.aimSpeed * dt);

      // If player flanked and broke our cover, either reposition to new cover or fight back
      if (this.hasLineOfSight) {
        if (this.retreatTimer > 1.8 && this.coverReevalCooldown <= 0) {
          this.coverReevalCooldown = 1.0;
          const newSpot = this.findBestCover(threat, { preferRetreat: true, maxSearchRadius: 16.0 });
          if (newSpot && (!this.coverPos || newSpot.pos.distanceTo(this.coverPos) > 1.5)) {
            this.assignCoverSpot(newSpot);
            this.retreatState = 'MOVING_TO_COVER';
            this.isCrouching = false;
            return;
          }
        }
        this.retreatCooldown = 4.5;
        this.retreatState = null;
        this.state = 'COMBAT';
        return;
      }

      if (this.coverHoldTimer <= 0) {
        // Hold finished: transition to COMBAT while keeping coverPos so bot peeks from cover
        this.retreatCooldown = 4.5;
        this.retreatState = null;
        this.state = 'COMBAT';
      }
      return;
    }

    // 'MOVING_TO_COVER'
    this.isCrouching = false;
    this.coverCheckTimer -= dt;
    if ((!this.coverPos || !this.isCoverValid(this.coverPos, threat, this.coverRequiresCrouch)) && this.coverCheckTimer <= 0) {
      this.coverCheckTimer = 0.45;
      const spot = this.findBestCover(threat, { preferRetreat: true, maxSearchRadius: 28.0 });
      this.assignCoverSpot(spot);
    }

    let desiredX;
    let desiredZ;
    let distToCover = Infinity;

    if (this.coverPos) {
      desiredX = this.coverPos.x - this.position.x;
      desiredZ = this.coverPos.z - this.position.z;
      distToCover = Math.hypot(desiredX, desiredZ);

      if (distToCover <= 0.75 || (!this.hasLineOfSight && distToCover <= 1.35)) {
        this.retreatState = 'IN_COVER';
        this.coverHoldTimer = 1.4 + Math.random() * 0.8;
        this.velocity.set(0, 0, 0);
        return;
      }
    } else {
      // Fallback: steer away from threat instead of walking straight into walls
      desiredX = this.position.x - threat.x;
      desiredZ = this.position.z - threat.z;
    }

    const steered = this.computeSteeredDirection(desiredX, desiredZ, true);

    // Add evasive lateral weave if still under fire while running to cover
    let moveX = steered.x * this.sprintSpeed;
    let moveZ = steered.z * this.sprintSpeed;
    if (this.hasLineOfSight) {
      this.strafeTimer -= dt;
      if (this.strafeTimer <= 0) {
        this.strafeDir *= -1;
        this.strafeTimer = 0.32 + Math.random() * 0.25;
      }
      const perpX = -steered.z;
      const perpZ = steered.x;
      const weaveProbeX = this.position.x + perpX * this.strafeDir * 0.8;
      const weaveProbeZ = this.position.z + perpZ * this.strafeDir * 0.8;
      if (this.isWalkablePosition(weaveProbeX, weaveProbeZ, this.position.y, 0.55) !== null) {
        moveX += perpX * this.strafeDir * 1.6;
        moveZ += perpZ * this.strafeDir * 1.6;
      }

      // Look back at threat and fire suppressive bursts while retreating if seen
      const toThreatX = threat.x - this.position.x;
      const toThreatZ = threat.z - this.position.z;
      const threatYaw = Math.atan2(-toThreatX, -toThreatZ);
      this.yaw = this.lerpAngle(this.yaw, threatYaw, this.aimSpeed * dt);

      if (this.fireCooldown <= 0 && this.reactionTimer <= 0 && Math.abs(this.angleDiff(this.yaw, threatYaw)) < 0.45) {
        this.fireBurst();
      }
    } else {
      const moveYaw = Math.atan2(-steered.x, -steered.z);
      this.yaw = this.lerpAngle(this.yaw, moveYaw, 5.5 * dt);
    }

    this.velocity.x = moveX;
    this.velocity.z = moveZ;
  }

  // =========================================================================
  // REALISTIC BALLISTICS (TUNED TO ~75% ACCURACY)
  // =========================================================================
  fireBurst() {
    this.sound.playGunshot('ak47');

    if (this.muzzleFlash) {
      this.muzzleFlash.visible = true;
      this.flashTimer = 0.05;
    }

    const botMuzzle = this.getMuzzlePosition();

    // 1. Target positions on player
    const playerHead = this.player.position.clone().add(
      new THREE.Vector3(0, this.player.currentEyeHeight || 1.62, 0)
    );
    const playerLeanOffset = new THREE.Vector3(
      Math.cos(this.player.yaw || 0),
      0,
      -Math.sin(this.player.yaw || 0)
    ).multiplyScalar((this.player.currentLean || 0) * (this.player.maxLeanOffset || 0.44));
    playerHead.add(playerLeanOffset);

    const playerChest = this.player.position.clone().add(
      new THREE.Vector3(0, (this.player.currentEyeHeight || 1.62) * 0.65, 0)
    );

    // 2. Check visibility of player head and chest from muzzle
    const distHead = botMuzzle.distanceTo(playerHead);
    const dirHead = playerHead.clone().sub(botMuzzle).normalize();
    const rayHead = new THREE.Raycaster(botMuzzle, dirHead, 0.1, distHead);
    const hitsHead = rayHead.intersectObjects(this.map.colliderMeshes, false);
    const headVisible = (hitsHead.length === 0 || hitsHead[0].distance >= distHead - 0.25);

    const distChest = botMuzzle.distanceTo(playerChest);
    const dirChest = playerChest.clone().sub(botMuzzle).normalize();
    const rayChest = new THREE.Raycaster(botMuzzle, dirChest, 0.1, distChest);
    const hitsChest = rayChest.intersectObjects(this.map.colliderMeshes, false);
    const chestVisible = (hitsChest.length === 0 || hitsChest[0].distance >= distChest - 0.25);

    // 3. Difficulty-scaled target accuracy
    const willHit = Math.random() < this.aimAccuracy;

    let targetPos;
    if (willHit && (headVisible || chestVisible)) {
      // Accurate hit: target visible parts of player with slight natural jitter inside hitbox
      let targetHead = false;
      if (headVisible && !chestVisible) {
        targetHead = true;
      } else if (headVisible && chestVisible) {
        targetHead = (Math.random() < this.headshotChance);
      }

      if (targetHead) {
        targetPos = playerHead.clone().add(new THREE.Vector3(
          (Math.random() - 0.5) * 0.16,
          (Math.random() - 0.5) * 0.16,
          (Math.random() - 0.5) * 0.16
        ));
      } else {
        targetPos = playerChest.clone().add(new THREE.Vector3(
          (Math.random() - 0.5) * 0.20,
          (Math.random() - 0.5) * 0.20,
          (Math.random() - 0.5) * 0.20
        ));
      }
    } else {
      // 25% MISS (or obstructed by wall):
      // Intentionally offset aim vector by 0.55m - 0.85m to narrowly miss player
      const baseTarget = headVisible ? playerHead : playerChest;
      const toTarget = baseTarget.clone().sub(botMuzzle).normalize();
      const perp = new THREE.Vector3(-toTarget.z, 0, toTarget.x).normalize();
      const missSide = (Math.random() < 0.5 ? 1 : -1);
      const missDist = 0.55 + Math.random() * 0.30; // Just outside the 0.38m body radius
      targetPos = baseTarget.clone().add(perp.multiplyScalar(missSide * missDist));
      targetPos.y += (Math.random() - 0.5) * 0.35;
    }

    const aimDir = targetPos.clone().sub(botMuzzle).normalize();

    // 4. Raycast against map colliders
    const raycaster = new THREE.Raycaster(botMuzzle, aimDir, 0.1, 100);
    const mapHits = raycaster.intersectObjects(this.map.colliderMeshes, false);
    const mapDist = mapHits.length > 0 ? mapHits[0].distance : Infinity;

    // 5. Mathematical hit test against player capsule and head
    const hitResult = this.checkBulletHitPlayer(botMuzzle, aimDir, this.player);

    let tracerEnd = botMuzzle.clone().add(aimDir.clone().multiplyScalar(Math.min(mapDist, 40)));

    if (hitResult.hit && hitResult.distance < mapDist) {
      // BULLET HIT PLAYER!
      tracerEnd = hitResult.hitPoint;
      const damage = hitResult.isHeadshot
        ? 52
        : (16 + Math.floor(Math.random() * 8));

      this.player.takeDamage(damage, this.position);
    } else {
      // BULLET MISSED PLAYER!
      if (mapHits.length > 0) {
        tracerEnd = mapHits[0].point;
        this.spawnImpactSparks(mapHits[0].point);
      }

      // Check for near-miss supersonic bullet whiz
      const toPlayerHead = playerHead.clone().sub(botMuzzle);
      const proj = toPlayerHead.dot(aimDir);
      if (proj > 0) {
        const closestOnRay = botMuzzle.clone().add(aimDir.clone().multiplyScalar(proj));
        if (closestOnRay.distanceTo(playerHead) < 1.6) {
          if (this.sound && this.sound.playBulletWhiz) {
            this.sound.playBulletWhiz();
          }
        }
      }
    }

    // Spawn visible bullet tracer line
    this.spawnTracer(botMuzzle, tracerEnd);

    // Burst cadence management
    this.burstCount++;
    if (this.burstCount >= this.burstMax) {
      this.burstCount = 0;
      this.fireCooldown = 0.50 + Math.random() * 0.30; // Pause between bursts
    } else {
      this.fireCooldown = this.burstCadence;
    }
  }

  checkBulletHitPlayer(rayOrigin, rayDir, player) {
    if (player.isDead) return { hit: false };

    // 1. Player Head Sphere (incorporates player crouch & tactical lean)
    const playerLeanOffset = new THREE.Vector3(
      Math.cos(player.yaw || 0),
      0,
      -Math.sin(player.yaw || 0)
    ).multiplyScalar((player.currentLean || 0) * (player.maxLeanOffset || 0.44));

    const headCenter = player.position.clone()
      .add(new THREE.Vector3(0, player.currentEyeHeight || 1.62, 0))
      .add(playerLeanOffset);
    const headRadius = 0.25;

    const toHead = headCenter.clone().sub(rayOrigin);
    const projHead = toHead.dot(rayDir);
    if (projHead > 0) {
      const closestOnRay = rayOrigin.clone().add(rayDir.clone().multiplyScalar(projHead));
      if (closestOnRay.distanceTo(headCenter) <= headRadius) {
        return { hit: true, isHeadshot: true, hitPoint: closestOnRay, distance: projHead };
      }
    }

    // 2. Player Body Capsule (Ray vs Vertical Segment)
    const bodyBottom = player.position.clone();
    bodyBottom.y += 0.15;
    const bodyTop = player.position.clone();
    bodyTop.y += Math.max(0.4, (player.currentHeight || 1.8) - 0.2);
    const bodyRadius = player.radius || 0.38;

    const seg = bodyTop.clone().sub(bodyBottom);
    const segLen = seg.length();
    const segDir = seg.clone().normalize();

    const diff = rayOrigin.clone().sub(bodyBottom);
    const a = rayDir.dot(rayDir) - Math.pow(rayDir.dot(segDir), 2);
    const b = 2 * (rayDir.dot(diff) - rayDir.dot(segDir) * diff.dot(segDir));
    const c = diff.dot(diff) - Math.pow(diff.dot(segDir), 2) - bodyRadius * bodyRadius;

    const discr = b * b - 4 * a * c;
    if (discr >= 0) {
      const t = (-b - Math.sqrt(discr)) / (2 * a);
      if (t > 0) {
        const hitPt = rayOrigin.clone().add(rayDir.clone().multiplyScalar(t));
        const segDist = hitPt.clone().sub(bodyBottom).dot(segDir);
        if (segDist >= 0 && segDist <= segLen) {
          return { hit: true, isHeadshot: false, hitPoint: hitPt, distance: t };
        }
      }
    }

    return { hit: false };
  }

  spawnTracer(start, end) {
    if (!this.tracerPool || this.tracerPool.length === 0) return;
    const item = this.tracerPool[this.tracerIndex];
    this.tracerIndex = (this.tracerIndex + 1) % this.tracerPoolSize;
    const pos = item.line.geometry.attributes.position.array;
    pos[0] = start.x; pos[1] = start.y; pos[2] = start.z;
    pos[3] = end.x;   pos[4] = end.y;   pos[5] = end.z;
    item.line.geometry.attributes.position.needsUpdate = true;
    item.line.visible = true;
    item.timer = 0.05;
  }

  spawnImpactSparks(point) {
    if (!this.sparkPool || this.sparkPool.length === 0) return;
    const item = this.sparkPool[this.sparkIndex];
    this.sparkIndex = (this.sparkIndex + 1) % this.sparkPoolSize;
    item.mesh.position.copy(point);
    item.mesh.visible = true;
    item.timer = 0.07;
  }

  // =========================================================================
  // COLLISION & MOVEMENT RESOLUTION
  // =========================================================================
  resolveMovement(dt) {
    const r = this.radius;
    const stepHeight = 0.4;
    const currentH = this.height;

    let hitWall = false;

    // 1. Move X
    const dx = this.velocity.x * dt;
    if (Math.abs(dx) > 0.00001) {
      let targetX = this.position.x + dx;
      const minZ = this.position.z - r * 0.85;
      const maxZ = this.position.z + r * 0.85;
      const feetY = this.position.y;
      const headY = feetY + currentH;

      for (let i = 0; i < this.map.colliders.length; i++) {
        const box = this.map.colliders[i];
        if (box.max.y <= feetY + stepHeight || box.min.y >= headY - 0.05) continue;
        if (box.max.z <= minZ || box.min.z >= maxZ) continue;

        if (dx > 0) {
          if (this.position.x + r <= box.min.x + 0.1 && targetX + r > box.min.x) {
            targetX = box.min.x - r;
            hitWall = true;
          }
        } else if (dx < 0) {
          if (this.position.x - r >= box.max.x - 0.1 && targetX - r < box.max.x) {
            targetX = box.max.x + r;
            hitWall = true;
          }
        }
      }
      this.position.x = targetX;
    }

    // 2. Move Z
    const dz = this.velocity.z * dt;
    if (Math.abs(dz) > 0.00001) {
      let targetZ = this.position.z + dz;
      const minX = this.position.x - r * 0.85;
      const maxX = this.position.x + r * 0.85;
      const feetY = this.position.y;
      const headY = feetY + currentH;

      for (let i = 0; i < this.map.colliders.length; i++) {
        const box = this.map.colliders[i];
        if (box.max.y <= feetY + stepHeight || box.min.y >= headY - 0.05) continue;
        if (box.max.x <= minX || box.min.x >= maxX) continue;

        if (dz > 0) {
          if (this.position.z + r <= box.min.z + 0.1 && targetZ + r > box.min.z) {
            targetZ = box.min.z - r;
            hitWall = true;
          }
        } else if (dz < 0) {
          if (this.position.z - r >= box.max.z - 0.1 && targetZ - r < box.max.z) {
            targetZ = box.max.z + r;
            hitWall = true;
          }
        }
      }
      this.position.z = targetZ;
    }

    if (hitWall) {
      this.strafeDir *= -1;
    }

    // 3. Ground support
    let groundY = 0.0;
    const footMinX = this.position.x - r * 0.75;
    const footMaxX = this.position.x + r * 0.75;
    const footMinZ = this.position.z - r * 0.75;
    const footMaxZ = this.position.z + r * 0.75;

    for (let i = 0; i < this.map.colliders.length; i++) {
      const box = this.map.colliders[i];
      if (box.max.x > footMinX && box.min.x < footMaxX && box.max.z > footMinZ && box.min.z < footMaxZ) {
        if (box.max.y <= this.position.y + stepHeight + 0.1) {
          if (box.max.y > groundY) groundY = box.max.y;
        }
      }
    }

    this.position.y = groundY;

    // Arena bounds clamp
    this.position.x = Math.max(-25, Math.min(25, this.position.x));
    this.position.z = Math.max(-25, Math.min(25, this.position.z));
  }

  updateAABB() {
    this.boundingBox.min.set(this.position.x - this.radius, this.position.y, this.position.z - this.radius);
    this.boundingBox.max.set(this.position.x + this.radius, this.position.y + this.height, this.position.z + this.radius);
  }

  // =========================================================================
  // DAMAGE, DEATH & RESPAWN
  // =========================================================================
  takeDamage(amount, attackerPosition = null, isHeadshot = false) {
    if (this.isDead) return;

    // Armor absorbs damage first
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

    if (attackerPosition) {
      this.lastSeenPos = attackerPosition.clone();
      if (this.state !== 'RETREAT') {
        if (this.state !== 'COMBAT') {
          this.reactionTimer = this.reactionDelay;
        }
        this.state = 'COMBAT';
        // Snap aim toward attacker
        const toAttacker = attackerPosition.clone().sub(this.position);
        toAttacker.y = 0;
        this.yaw = Math.atan2(-toAttacker.x, -toAttacker.z);
        // Trigger reactive strafe juke when hit
        this.strafeTimer = Math.min(this.strafeTimer, 0.12);
      } else if (this.retreatState === 'IN_COVER') {
        // Cover was compromised from a new angle: re-seek cover immediately
        this.clearCover();
        this.coverCheckTimer = 0;
      }
    }

    // Flinch effect
    this.root.position.y += 0.08;
    setTimeout(() => { if (!this.isDead) this.root.position.y = this.position.y; }, 60);

    if (this.health <= 0) {
      this.die(isHeadshot);
    } else if (this.health <= this.lowHealthThreshold && this.state !== 'RETREAT' && this.retreatCooldown <= 0) {
      this.enterRetreat();
    }
  }

  die(isHeadshot = false) {
    this.isDead = true;
    this.velocity.set(0, 0, 0);

    // Tip over ragdoll effect
    this.root.rotation.z = Math.PI / 2;
    this.root.position.y = this.position.y + 0.3;

    if (this.onDeath) {
      this.onDeath(isHeadshot);
    }
  }

  respawn() {
    this.position.copy(this.map.botSpawn);
    this.velocity.set(0, 0, 0);
    this.health = 100;
    this.armor = 100;
    this.isDead = false;
    this.state = 'PATROL';
    this.lastSeenPos = null;
    this.investigatePos = null;
    this.hasLineOfSight = false;
    this.reactionTimer = 0.0;
    this.fireCooldown = 0;
    this.burstCount = 0;
    this.targetLean = 0.0;
    this.currentLean = 0.0;
    this.isCrouching = false;
    this.yaw = Math.PI;
    this.retreatTimer = 0;
    this.retreatCooldown = 0;
    this.retreatState = null;
    this.coverCheckTimer = 0;
    this.coverHoldTimer = 0;
    this.coverReevalCooldown = 0;
    this.stuckTimer = 0;
    this.lastStuckCheckPos.copy(this.position);
    this.clearCover();

    this.root.rotation.set(0, this.yaw, 0);
    this.root.position.copy(this.position);
    this.updateAABB();
  }
}
