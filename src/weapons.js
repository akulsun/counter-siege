import * as THREE from 'three';
import { triggerHitmarker as triggerUIHitmarker } from './ui.js';
import {
  createWeaponMaterials,
  buildThirdPersonRifle,
  buildAK47 as buildAK47Model,
  buildAWP as buildAWPModel,
  buildShotgun as buildShotgunModel,
  buildPistol as buildPistolModel,
  buildDeagle as buildDeagleModel,
  buildRevolver as buildRevolverModel,
  buildKnife as buildKnifeModel
} from './weaponModels.js';

export { buildThirdPersonRifle };

export class WeaponSystem {
  constructor(camera, scene, player, soundSystem, gameMap, ui = null) {
    this.camera = camera;
    this.scene = scene;
    this.player = player;
    this.sound = soundSystem;
    this.map = gameMap;
    this.ui = ui;

    // Viewmodel root group attached to camera
    this.viewmodelHolder = new THREE.Group();
    this.viewmodelHolder.rotation.order = 'YXZ';
    this.camera.add(this.viewmodelHolder);

    // Target rest transform
    this.restPos = new THREE.Vector3(0.24, -0.22, -0.45);
    this.restRot = new THREE.Euler(0, 0, 0, 'YXZ');

    // Dynamic transforms
    this.currentPos = new THREE.Vector3().copy(this.restPos);
    this.currentRot = new THREE.Euler().copy(this.restRot);
    this.recoilOffset = new THREE.Vector3();
    this.recoilRot = new THREE.Euler();

    // Initialize viewmodel transform to rest position and keep hidden until round starts
    this.viewmodelHolder.position.copy(this.restPos);
    this.viewmodelHolder.rotation.copy(this.restRot);
    this.viewmodelHolder.visible = false;

    // Bobbing & procedural sway (look, strafe, jump/land, reload)
    this.bobTime = 0;
    this.bobAmp = 0;
    this.swayX = 0;
    this.swayY = 0;
    this.moveSwayPos = new THREE.Vector3();
    this.moveSwayRot = new THREE.Vector3();
    this.airSwayPos = new THREE.Vector3();
    this.airSwayRot = new THREE.Vector3();
    this.reloadPos = new THREE.Vector3();
    this.reloadRot = new THREE.Vector3();
    this._zeroVec = new THREE.Vector3();

    // Dynamic Spread & Crosshair Bloom State
    this.firingSpread = 0;
    this.crosshairBloom = 0;
    this.currentCrosshairGap = 8;
    this._lastCrosshairGap = -1;
    this._crosshairEls = null;

    // Procedural PBR materials with high-res canvas textures
    this.materials = createWeaponMaterials();

    // Shared reusable Raycaster & math temporaries (avoids GC allocations per shot)
    this.raycaster = new THREE.Raycaster();
    this._muzzleWorldPos = new THREE.Vector3();
    this._tracerStart = new THREE.Vector3();
    this._tracerEnd = new THREE.Vector3();
    this._targetHitPoint = new THREE.Vector3();
    this._targetHitNormal = new THREE.Vector3();
    this._hitNormal = new THREE.Vector3();
    this._normalMatrix = new THREE.Matrix3();
    this._tmpVecA = new THREE.Vector3();
    this._tmpVecB = new THREE.Vector3();

    // Reusable Bullet Tracer Pool
    this.tracerPoolSize = 28;
    this.tracerIndex = 0;
    this.tracerPool = [];
    for (let i = 0; i < this.tracerPoolSize; i++) {
      const geo = new THREE.BufferGeometry();
      const positions = new Float32Array(6);
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      const mat = new THREE.LineBasicMaterial({
        color: 0xffe68a,
        transparent: true,
        opacity: 0.0,
        depthWrite: false
      });
      const line = new THREE.Line(geo, mat);
      line.visible = false;
      line.frustumCulled = false;
      this.scene.add(line);
      this.tracerPool.push({
        line,
        mat,
        positions,
        start: new THREE.Vector3(),
        end: new THREE.Vector3(),
        timer: 0,
        duration: 0.075,
        maxOpacity: 0.88
      });
    }

    // Reusable Impact Particle Burst Pool (zero allocations during shooting)
    this.particlePoolSize = 140;
    this.particleIndex = 0;
    this.particleGeo = new THREE.TetrahedronGeometry(0.026, 0);
    this.particleMaterials = {
      surfaceSpark: new THREE.MeshBasicMaterial({ color: 0xffdf78 }),
      surfaceDust: new THREE.MeshBasicMaterial({ color: 0xd4be94 }),
      playerBlood: new THREE.MeshBasicMaterial({ color: 0xff3b30 }),
      playerArmor: new THREE.MeshBasicMaterial({ color: 0x66d4ff }),
      playerHeadshot: new THREE.MeshBasicMaterial({ color: 0xffe066 })
    };
    this.particlePool = [];
    for (let i = 0; i < this.particlePoolSize; i++) {
      const mesh = new THREE.Mesh(this.particleGeo, this.particleMaterials.surfaceSpark);
      mesh.visible = false;
      this.scene.add(mesh);
      this.particlePool.push({
        mesh,
        velocity: new THREE.Vector3(),
        spin: new THREE.Vector3(),
        gravity: 10.0,
        drag: 3.5,
        baseScale: 1.0,
        timer: 0,
        duration: 0.22
      });
    }

    // Shared Muzzle Flash & Dynamic Muzzle Flash Lighting
    this.muzzleFlash = this.createMuzzleFlash();
    this.viewmodelHolder.add(this.muzzleFlash);
    this.muzzleLight = new THREE.PointLight(0xffb44c, 0, 9, 1.5);
    this.viewmodelHolder.add(this.muzzleLight);
    this.flashTimer = 0;
    this.flashDuration = 0.055;
    this.lightTimer = 0;
    this.lightDuration = 0.08;
    this.lightBaseIntensity = 0;

    // Weapon Definitions Catalog
    this.allWeapons = {
      ak47: {
        id: 'ak47',
        name: 'AK-47',
        slot: 0,
        damage: 34,
        headshotMult: 4.0,
        legMult: 0.68,
        fireRate: 0.10, // seconds
        auto: true,
        magSize: 30,
        mag: 30,
        reserve: 90,
        maxReserve: 90,
        reloadTime: 2.2,
        spread: 0.012,
        moveSpreadMult: 3.2,
        spreadBloom: 0.008,
        maxSpreadBloom: 0.048,
        spreadRecovery: 7.5,
        recoilPitch: 0.038,
        recoilKickZ: 0.05,
        camRecoilPitch: 0.024,
        camRecoilYaw: 0.012,
        recoilRecovery: 7.0,
        crosshairBaseGap: 7,
        crosshairMoveBloom: 14,
        crosshairFireBloom: 5.5,
        crosshairMaxBloom: 24,
        muzzleOffset: new THREE.Vector3(0, 0.012, -0.56),
        muzzleScale: 1.0,
        createMesh: () => this.buildAK47()
      },
      awp: {
        id: 'awp',
        name: 'AWP',
        slot: 0,
        damage: 220, // Guaranteed 1-shot kill to upper body
        legDamage: 95,
        headshotMult: 2.5,
        fireRate: 1.4,
        auto: false,
        magSize: 5,
        mag: 5,
        reserve: 30,
        maxReserve: 30,
        reloadTime: 3.2,
        spread: 0.001,
        moveSpreadMult: 12.0,
        spreadBloom: 0.030,
        maxSpreadBloom: 0.050,
        spreadRecovery: 3.5,
        recoilPitch: 0.09,
        recoilKickZ: 0.12,
        camRecoilPitch: 0.075,
        camRecoilYaw: 0.018,
        recoilRecovery: 4.5,
        crosshairBaseGap: 11,
        crosshairMoveBloom: 22,
        crosshairFireBloom: 16,
        crosshairMaxBloom: 34,
        hasScope: true,
        muzzleOffset: new THREE.Vector3(0, 0.026, -0.76),
        muzzleScale: 1.4,
        createMesh: () => this.buildAWP()
      },
      shotgun: {
        id: 'shotgun',
        name: 'SHOTGUN',
        slot: 0,
        damage: 18, // per pellet
        pellets: 8,
        headshotMult: 2.5,
        legMult: 0.68,
        fireRate: 0.85,
        auto: false,
        magSize: 7,
        mag: 7,
        reserve: 28,
        maxReserve: 28,
        reloadTime: 2.6,
        spread: 0.055,
        moveSpreadMult: 1.5,
        spreadBloom: 0.018,
        maxSpreadBloom: 0.036,
        spreadRecovery: 5.0,
        recoilPitch: 0.07,
        recoilKickZ: 0.09,
        camRecoilPitch: 0.058,
        camRecoilYaw: 0.022,
        recoilRecovery: 5.5,
        crosshairBaseGap: 14,
        crosshairMoveBloom: 10,
        crosshairFireBloom: 12,
        crosshairMaxBloom: 26,
        muzzleOffset: new THREE.Vector3(0, 0.032, -0.58),
        muzzleScale: 1.3,
        createMesh: () => this.buildShotgun()
      },
      pistol: {
        id: 'pistol',
        name: 'PISTOL',
        slot: 1,
        damage: 26,
        headshotMult: 3.5,
        legMult: 0.68,
        fireRate: 0.16,
        auto: false,
        magSize: 15,
        mag: 15,
        reserve: 60,
        maxReserve: 60,
        reloadTime: 1.6,
        spread: 0.009,
        moveSpreadMult: 2.0,
        spreadBloom: 0.005,
        maxSpreadBloom: 0.025,
        spreadRecovery: 9.0,
        recoilPitch: 0.024,
        recoilKickZ: 0.035,
        camRecoilPitch: 0.015,
        camRecoilYaw: 0.006,
        recoilRecovery: 10.0,
        crosshairBaseGap: 5.5,
        crosshairMoveBloom: 9,
        crosshairFireBloom: 4.0,
        crosshairMaxBloom: 18,
        muzzleOffset: new THREE.Vector3(0.02, 0.046, -0.22),
        muzzleScale: 0.75,
        createMesh: () => this.buildPistol()
      },
      deagle: {
        id: 'deagle',
        name: 'DESERT EAGLE',
        slot: 1,
        damage: 54,
        headshotMult: 3.8,
        legMult: 0.68,
        fireRate: 0.32,
        auto: false,
        magSize: 7,
        mag: 7,
        reserve: 35,
        maxReserve: 35,
        reloadTime: 1.9,
        spread: 0.014,
        moveSpreadMult: 3.5,
        spreadBloom: 0.016,
        maxSpreadBloom: 0.045,
        spreadRecovery: 5.2,
        recoilPitch: 0.055,
        recoilKickZ: 0.07,
        camRecoilPitch: 0.048,
        camRecoilYaw: 0.016,
        recoilRecovery: 6.0,
        crosshairBaseGap: 7.5,
        crosshairMoveBloom: 15,
        crosshairFireBloom: 11,
        crosshairMaxBloom: 28,
        muzzleOffset: new THREE.Vector3(0.015, 0.050, -0.26),
        muzzleScale: 1.25,
        createMesh: () => this.buildDeagle()
      },
      revolver: {
        id: 'revolver',
        name: 'REVOLVER',
        slot: 1,
        damage: 64,
        headshotMult: 3.6,
        legMult: 0.68,
        fireRate: 0.40,
        auto: false,
        magSize: 6,
        mag: 6,
        reserve: 24,
        maxReserve: 24,
        reloadTime: 2.4,
        spread: 0.011,
        moveSpreadMult: 2.8,
        spreadBloom: 0.014,
        maxSpreadBloom: 0.040,
        spreadRecovery: 5.0,
        recoilPitch: 0.065,
        recoilKickZ: 0.08,
        camRecoilPitch: 0.055,
        camRecoilYaw: 0.015,
        recoilRecovery: 5.5,
        crosshairBaseGap: 6.5,
        crosshairMoveBloom: 13,
        crosshairFireBloom: 11.5,
        crosshairMaxBloom: 28,
        muzzleOffset: new THREE.Vector3(0.015, 0.042, -0.28),
        muzzleScale: 1.1,
        createMesh: () => this.buildRevolver()
      },
      knife: {
        id: 'knife',
        name: 'TACTICAL KNIFE',
        slot: 2,
        isMelee: true,
        damage: 55,
        headshotMult: 2.0,
        fireRate: 0.42,
        auto: false,
        magSize: 1,
        mag: 1,
        reserve: 1,
        maxReserve: 1,
        reloadTime: 0.1,
        spread: 0.0,
        moveSpreadMult: 1.0,
        spreadBloom: 0.0,
        maxSpreadBloom: 0.0,
        spreadRecovery: 10.0,
        recoilPitch: 0.0,
        recoilKickZ: 0.0,
        camRecoilPitch: 0.0,
        camRecoilYaw: 0.0,
        recoilRecovery: 10.0,
        crosshairBaseGap: 4.5,
        crosshairMoveBloom: 3,
        crosshairFireBloom: 4,
        crosshairMaxBloom: 8,
        muzzleOffset: null,
        muzzleScale: 0.5,
        createMesh: () => this.buildKnife()
      }
    };

    // Loadout: 0 = Primary, 1 = Secondary, 2 = Melee (Knife)
    this.selectedPrimaryId = 'ak47';
    this.selectedSecondaryId = 'pistol';
    this.equipped = [
      this.allWeapons['ak47'],
      this.allWeapons['pistol'],
      this.allWeapons['knife']
    ];
    this.weapons = this.equipped; // Backwards compatible alias

    this.currentSlot = 0;
    this.currentWeapon = this.equipped[this.currentSlot];
    this.viewmodelMeshes = {};

    // Firing & Reload state
    this.fireTimer = 0;
    this.isReloading = false;
    this.reloadProgress = 0;
    this.isMouseDown = false;
    this.isScoped = false;
    this.equipAnimProgress = 1.0;

    // Target callback (Enemy/Bot)
    this.targets = [];

    this.initViewmodels();
    this.selectWeapon(0);
    this.setupInputs();
  }

  // =========================================================================
  // PROCEDURAL VIEWMODEL MESH BUILDERS (HIGH FIDELITY, ZERO OVERLAP GLITCHES)
  // =========================================================================
  initViewmodels() {
    Object.values(this.allWeapons).forEach((w) => {
      const mesh = w.createMesh();
      mesh.visible = false;
      this.viewmodelHolder.add(mesh);
      this.viewmodelMeshes[w.id] = mesh;
    });
  }

  buildAK47() { return buildAK47Model(this.materials); }
  buildAWP() { return buildAWPModel(this.materials); }
  buildShotgun() { return buildShotgunModel(this.materials); }
  buildPistol() { return buildPistolModel(this.materials); }
  buildDeagle() { return buildDeagleModel(this.materials); }
  buildRevolver() { return buildRevolverModel(this.materials); }
  buildKnife() { return buildKnifeModel(this.materials); }


  createMuzzleFlash() {
    const flashGroup = new THREE.Group();
    flashGroup.visible = false;

    // Multi-pointed glowing star geometry
    const geo = new THREE.OctahedronGeometry(0.065, 0);
    const mat = new THREE.MeshBasicMaterial({ color: 0xfff088, transparent: true, opacity: 0.95 });
    const mesh = new THREE.Mesh(geo, mat);
    flashGroup.add(mesh);

    // Cross flare blades
    const flareGeo = new THREE.BoxGeometry(0.14, 0.015, 0.015);
    const flareMat = new THREE.MeshBasicMaterial({ color: 0xffcc44, transparent: true, opacity: 0.85 });
    const f1 = new THREE.Mesh(flareGeo, flareMat);
    const f2 = f1.clone();
    f2.rotation.z = Math.PI / 2;
    flashGroup.add(f1, f2);

    return flashGroup;
  }

  // =========================================================================
  // INPUTS & SELECTION
  // =========================================================================
  setupInputs() {
    window.addEventListener('mousedown', (e) => {
      if (!this.player.isPointerLocked || this.player.isDead) return;
      if (e.button === 0) {
        this.isMouseDown = true;
        this.tryShoot();
      } else if (e.button === 2) {
        // Toggle Scope / ADS
        e.preventDefault();
        this.toggleScope();
      }
    });

    window.addEventListener('mouseup', (e) => {
      if (e.button === 0) this.isMouseDown = false;
    });

    window.addEventListener('contextmenu', (e) => e.preventDefault());

    window.addEventListener('keydown', (e) => {
      if (this.player.isDead) return;
      if (e.code === 'KeyR') this.reload();

      // Number keys 1-3 (Primary, Secondary, Knife)
      const keyNum = parseInt(e.key, 10);
      if (!isNaN(keyNum) && keyNum >= 1 && keyNum <= 3) {
        this.selectWeapon(keyNum - 1);
      }
    });

    // Mouse wheel weapon cycle (0, 1, 2)
    window.addEventListener('wheel', (e) => {
      if (!this.player.isPointerLocked || this.player.isDead) return;
      const delta = Math.sign(e.deltaY);
      let next = this.currentSlot + delta;
      if (next < 0) next = this.equipped.length - 1;
      if (next >= this.equipped.length) next = 0;
      this.selectWeapon(next);
    });

    // Mouse look sway tracking
    window.addEventListener('mousemove', (e) => {
      if (!this.player.isPointerLocked) return;
      const sens = (this.player.sensitivityMultiplier || 1.0) * (this.isScoped ? 0.35 : 1.0);
      const swayFactor = 0.00035 * Math.min(1.4, Math.max(0.6, sens));
      this.swayX -= e.movementX * swayFactor;
      this.swayY -= e.movementY * swayFactor;
      this.swayX = Math.max(-0.06, Math.min(0.06, this.swayX));
      this.swayY = Math.max(-0.04, Math.min(0.04, this.swayY));
    });
  }

  setLoadout(primaryId = 'ak47', secondaryId = 'pistol') {
    if (!this.allWeapons[primaryId] || !this.allWeapons[secondaryId]) return;
    this.selectedPrimaryId = primaryId;
    this.selectedSecondaryId = secondaryId;
    this.equipped = [
      this.allWeapons[primaryId],
      this.allWeapons[secondaryId],
      this.allWeapons['knife']
    ];
    this.weapons = this.equipped;
    this.selectWeapon(this.currentSlot < 3 ? this.currentSlot : 0);
  }

  selectWeapon(slotIndex) {
    if (slotIndex < 0 || slotIndex >= this.equipped.length) return;
    const targetWeapon = this.equipped[slotIndex];
    const targetMesh = this.viewmodelMeshes[targetWeapon.id];

    if (slotIndex === this.currentSlot && targetMesh && targetMesh.visible) return;
    if (this.isScoped) this.toggleScope(false);

    this.currentSlot = slotIndex;
    this.currentWeapon = targetWeapon;
    this.isReloading = false;
    this.reloadProgress = 0;
    this.equipAnimProgress = 0.0;
    this.firingSpread = 0;
    this.crosshairBloom = 0;

    const reloadTrack = document.getElementById('reload-track');
    if (reloadTrack) reloadTrack.classList.remove('reloading');
    const reloadProgressEl = document.getElementById('reload-progress');
    if (reloadProgressEl) reloadProgressEl.style.width = '0%';

    // Toggle 3D Meshes & reset mechanical sub-parts
    Object.keys(this.viewmodelMeshes).forEach((id) => {
      const m = this.viewmodelMeshes[id];
      m.visible = (id === targetWeapon.id);
      this.resetWeaponMechanism(m);
    });

    this.sound.playMechanicalClick();
    this.updateHUD();
  }

  toggleScope(forceState = null) {
    if (!this.currentWeapon.hasScope) return;
    this.isScoped = (forceState !== null) ? forceState : !this.isScoped;

    const scopeOverlay = document.getElementById('scope-overlay');
    if (scopeOverlay) {
      scopeOverlay.style.display = this.isScoped ? 'block' : 'none';
    }

    // Toggle gun model visibility when scoped (authentic CS AWP experience)
    if (this.viewmodelMeshes[this.currentWeapon.id]) {
      this.viewmodelMeshes[this.currentWeapon.id].visible = !this.isScoped;
    }
    this.camera.fov = this.isScoped ? 24 : 78;
    this.camera.updateProjectionMatrix();

    if (this.player && this.player.setScoped) {
      this.player.setScoped(this.isScoped, this.camera.fov);
    }
  }

  // =========================================================================
  // BALLISTICS & FIRING LOGIC
  // =========================================================================
  tryShoot() {
    if (this.fireTimer > 0 || this.isReloading || this.player.isDead) return;

    if (this.currentWeapon.isMelee) {
      this.slashKnife();
      return;
    }

    if (this.currentWeapon.mag <= 0) {
      this.sound.playDryFire();
      this.reload();
      return;
    }

    this.shoot();
  }

  slashKnife() {
    const w = this.currentWeapon;
    this.fireTimer = w.fireRate; // 0.42s between slashes

    // Synthesized knife whoosh
    this.sound.playKnifeSlash();

    // Fast dynamic melee slash recoil animation
    this.recoilOffset.z -= 0.14; // thrust forward
    this.recoilOffset.x -= 0.08; // slash inward across screen
    this.recoilOffset.y += 0.03;
    this.recoilRot.z += 0.45;    // sharp blade rotation
    this.recoilRot.x -= 0.25;
    this.recoilRot.y += 0.2;
    this.crosshairBloom = Math.min(w.crosshairMaxBloom || 8, this.crosshairBloom + (w.crosshairFireBloom || 4));

    // Network Fire Callback
    if (this.onFire) {
      this.onFire('knife');
    }

    // Raycast / proximity melee attack (2.6m reach)
    const { origin, direction } = this.player.getShootOriginAndDirection();
    this.raycaster.set(origin, direction);
    this.raycaster.near = 0.1;
    this.raycaster.far = 2.6;
    const raycaster = this.raycaster;

    let hitTarget = null;
    let closestTargetDist = Infinity;
    let isHeadshot = false;
    let targetHitPoint = null;
    let targetHitNormal = null;

    for (const target of this.targets) {
      if (target.isDead) continue;
      const targetMeshes = target.getHitMeshes ? target.getHitMeshes() : [target.mesh];
      const intersects = raycaster.intersectObjects(targetMeshes, true);

      if (intersects.length > 0 && intersects[0].distance < closestTargetDist) {
        closestTargetDist = intersects[0].distance;
        hitTarget = target;
        const hitPoint = intersects[0].point;
        targetHitPoint = this._targetHitPoint.copy(hitPoint);
        if (intersects[0].face) {
          this._normalMatrix.getNormalMatrix(intersects[0].object.matrixWorld);
          targetHitNormal = this._targetHitNormal.copy(intersects[0].face.normal).applyMatrix3(this._normalMatrix).normalize();
        } else {
          targetHitNormal = this._targetHitNormal.copy(direction).negate();
        }
        const relativeY = hitPoint.y - target.position.y;
        const isHeadMesh = Boolean(intersects[0].object && intersects[0].object.userData && intersects[0].object.userData.isHead);
        isHeadshot = isHeadMesh || (relativeY >= 1.15);
      }
    }

    // Check map geometry collider
    const mapIntersects = raycaster.intersectObjects(this.map.colliderMeshes, false);
    const closestMapDist = (mapIntersects.length > 0) ? mapIntersects[0].distance : Infinity;

    if (hitTarget && closestTargetDist < closestMapDist) {
      let finalDamage = Math.round(isHeadshot ? (w.damage * w.headshotMult) : w.damage);
      const wasDead = Boolean(hitTarget.isDead);
      const hadArmor = Boolean(hitTarget.armor && hitTarget.armor > 0);
      hitTarget.takeDamage(finalDamage, this.player.position, isHeadshot);
      const isKill = !wasDead && Boolean(hitTarget.isDead);

      if (this.onTargetHit) {
        this.onTargetHit(hitTarget, finalDamage, isHeadshot, isKill);
      }

      this.sound.playKnifeHit(isHeadshot, isKill);
      this.triggerHitmarker(isHeadshot, isKill);
      const hitPt = targetHitPoint || this._targetHitPoint.copy(origin).addScaledVector(direction, closestTargetDist);
      this.spawnImpactBurst(hitPt, targetHitNormal, {
        isPlayer: true,
        isHeadshot,
        hasArmor: hadArmor,
        count: 6
      });
    } else if (mapIntersects.length > 0 && closestMapDist <= 2.2) {
      this.sound.playMechanicalClick();
      const mapHit = mapIntersects[0];
      if (mapHit.face) {
        this._normalMatrix.getNormalMatrix(mapHit.object.matrixWorld);
        this._hitNormal.copy(mapHit.face.normal).applyMatrix3(this._normalMatrix).normalize();
      } else {
        this._hitNormal.copy(direction).negate();
      }
      this.spawnImpactBurst(mapHit.point, this._hitNormal, { isPlayer: false, count: 5 });
    }

    this.updateHUD();
  }

  shoot() {
    const w = this.currentWeapon;
    w.mag--;
    this.fireTimer = w.fireRate;

    // Synthesized Sound
    this.sound.playGunshot(w.id);

    // Muzzle Flash & Dynamic PointLight
    this.triggerWeaponMechanism(w);
    const mOffset = w.muzzleOffset || new THREE.Vector3(0, 0.03, -0.6);
    const mScale = w.muzzleScale || 1.0;
    this.flashTimer = this.flashDuration;
    this.muzzleFlash.visible = !this.isScoped;
    this.muzzleFlash.position.copy(mOffset);
    this.muzzleFlash.rotation.z = Math.random() * Math.PI * 2;
    this.muzzleFlash.scale.setScalar(mScale * (0.9 + Math.random() * 0.25));

    if (this.muzzleLight) {
      this.muzzleLight.position.copy(mOffset);
      this.lightBaseIntensity = 8.5 * mScale;
      this.muzzleLight.intensity = this.lightBaseIntensity;
      this.lightTimer = this.lightDuration;
    }

    // Network Fire Callback
    if (this.onFire) {
      this.onFire(w.id);
    }

    // Fire Raycasts before applying recoil kick so first shot hits exact aim
    const pelletCount = w.pellets || 1;
    let anyHit = false;
    let anyHeadshot = false;
    let anyKill = false;
    for (let p = 0; p < pelletCount; p++) {
      const hitResult = this.fireBulletRay(w, false);
      if (hitResult && hitResult.hit) {
        anyHit = true;
        if (hitResult.isHeadshot) anyHeadshot = true;
        if (hitResult.isKill) anyKill = true;
      }
    }

    if (anyHit) {
      this.sound.playHitmarker(anyHeadshot, anyKill);
      this.triggerHitmarker(anyHeadshot, anyKill);
    }

    // Viewmodel Recoil Kickback
    this.recoilOffset.z += w.recoilKickZ;
    this.recoilRot.x += w.recoilPitch;
    this.recoilRot.y += (Math.random() - 0.5) * (w.recoilPitch * 0.4);

    // Per-weapon Camera Recoil Kickback (Pitch / Yaw)
    if (this.player && this.player.applyRecoil) {
      const scopeScale = this.isScoped ? 0.85 : 1.0;
      const crouchScale = this.player.isCrouching ? 0.78 : 1.0;
      const pitchKick = (w.camRecoilPitch || 0) * (0.9 + Math.random() * 0.2) * scopeScale * crouchScale;
      const yawSign = Math.random() < 0.5 ? -1 : 1;
      const yawKick = yawSign * (w.camRecoilYaw || 0) * (0.4 + Math.random() * 0.6) * scopeScale * crouchScale;
      this.player.applyRecoil(pitchKick, yawKick, w.recoilRecovery || 7.5);
    }

    // Firing Spread & Crosshair Bloom Accumulation
    const crouchBloomScale = this.player.isCrouching ? 0.75 : 1.0;
    this.firingSpread = Math.min(
      w.maxSpreadBloom || 0.04,
      this.firingSpread + (w.spreadBloom || 0.008) * crouchBloomScale
    );
    this.crosshairBloom = Math.min(
      w.crosshairMaxBloom || 24,
      this.crosshairBloom + (w.crosshairFireBloom || 5) * crouchBloomScale
    );

    this.updateHUD();
  }

  fireBulletRay(w, emitHitFeedback = true) {
    // Dynamic bullet spread based on movement, stance, airborne state, and firing bloom
    const horizSpeed = Math.hypot(this.player.velocity.x, this.player.velocity.z);
    const isMoving = horizSpeed > 0.5;
    const isAirborne = !this.player.isGrounded;
    let spread = w.spread + this.firingSpread;
    if (isMoving) {
      const moveRatio = Math.min(1.5, horizSpeed / (this.player.maxSpeed || 7.2));
      spread *= THREE.MathUtils.lerp(1.0, w.moveSpreadMult, moveRatio);
    }
    if (isAirborne) {
      spread *= 1.8;
    }
    if (this.player.isCrouching && !isMoving && !isAirborne) {
      spread *= 0.65;
    }
    if (this.isScoped && !isMoving && !isAirborne) {
      spread = 0.0005 + this.firingSpread * 0.25; // Crisp accuracy when stationary scoped
    }

    // Camera origin & direction
    const { origin, direction } = this.player.getShootOriginAndDirection();

    // Add spread deviation
    direction.x += (Math.random() - 0.5) * spread;
    direction.y += (Math.random() - 0.5) * spread;
    direction.z += (Math.random() - 0.5) * spread;
    direction.normalize();

    this.raycaster.set(origin, direction);
    this.raycaster.near = 0.1;
    this.raycaster.far = 300;
    const raycaster = this.raycaster;

    // 1. Raycast against targets (Bot/Enemy)
    let hitTarget = null;
    let closestTargetDist = Infinity;
    let isHeadshot = false;
    let isLowerBody = false;
    let targetHitPoint = null;
    let targetHitNormal = null;

    for (const target of this.targets) {
      if (target.isDead) continue;
      const targetMeshes = target.getHitMeshes ? target.getHitMeshes() : [target.mesh];
      const intersects = raycaster.intersectObjects(targetMeshes, true);

      if (intersects.length > 0 && intersects[0].distance < closestTargetDist) {
        closestTargetDist = intersects[0].distance;
        hitTarget = target;

        const hitPoint = intersects[0].point;
        targetHitPoint = this._targetHitPoint.copy(hitPoint);
        if (intersects[0].face) {
          this._normalMatrix.getNormalMatrix(intersects[0].object.matrixWorld);
          targetHitNormal = this._targetHitNormal.copy(intersects[0].face.normal).applyMatrix3(this._normalMatrix).normalize();
        } else {
          targetHitNormal = this._targetHitNormal.copy(direction).negate();
        }

        const relativeY = hitPoint.y - target.position.y;
        const isHeadMesh = Boolean(intersects[0].object && intersects[0].object.userData && intersects[0].object.userData.isHead);

        // Headshot detection: hit spherical head or above neck level (1.15m)
        isHeadshot = isHeadMesh || (relativeY >= 1.15);

        // Lower body detection: hit lower portion of the bean model (below 0.62m)
        isLowerBody = !isHeadshot && (relativeY < 0.62);
      }
    }

    // 2. Raycast against map geometry colliders
    const mapIntersects = raycaster.intersectObjects(this.map.colliderMeshes, false);
    const closestMapDist = (mapIntersects.length > 0) ? mapIntersects[0].distance : Infinity;

    const tracerOptions = this.getWeaponTracerOptions(w);
    const isPelletWeapon = Boolean(w.pellets && w.pellets > 1);

    // Target is hit if closer than any obstructing wall
    if (hitTarget && closestTargetDist < closestMapDist) {
      let finalDamage = w.damage;

      if (isHeadshot) {
        finalDamage *= w.headshotMult;
      } else if (isLowerBody) {
        // Lower portion of the bean model takes reduced damage
        if (w.legDamage !== undefined) {
          finalDamage = w.legDamage;
        } else {
          finalDamage *= (w.legMult || 0.68);
        }
      }

      finalDamage = Math.round(finalDamage);

      const wasDead = Boolean(hitTarget.isDead);
      const hadArmor = Boolean(hitTarget.armor && hitTarget.armor > 0);
      hitTarget.takeDamage(finalDamage, this.player.position, isHeadshot);
      const isKill = !wasDead && Boolean(hitTarget.isDead);

      if (this.onTargetHit) {
        this.onTargetHit(hitTarget, finalDamage, isHeadshot, isKill);
      }

      // Tactile UI & Audio Feedback
      if (emitHitFeedback) {
        this.sound.playHitmarker(isHeadshot, isKill);
        this.triggerHitmarker(isHeadshot, isKill);
      }

      const hitPt = targetHitPoint || this._targetHitPoint.copy(origin).addScaledVector(direction, closestTargetDist);
      this.getMuzzleWorldPosition(this._tracerStart, w, origin, direction, closestTargetDist);
      this.spawnTracer(this._tracerStart, hitPt, tracerOptions);
      this.spawnImpactBurst(hitPt, targetHitNormal, {
        isPlayer: true,
        isHeadshot,
        hasArmor: hadArmor,
        count: isPelletWeapon ? 4 : (isHeadshot ? 10 : 7)
      });
      return { hit: true, isHeadshot, isKill };
    } else if (mapIntersects.length > 0) {
      // Wall / ground hit impact
      const mapHit = mapIntersects[0];
      if (mapHit.face) {
        this._normalMatrix.getNormalMatrix(mapHit.object.matrixWorld);
        this._hitNormal.copy(mapHit.face.normal).applyMatrix3(this._normalMatrix).normalize();
      } else {
        this._hitNormal.copy(direction).negate();
      }
      this.getMuzzleWorldPosition(this._tracerStart, w, origin, direction, closestMapDist);
      this.spawnTracer(this._tracerStart, mapHit.point, tracerOptions);
      this.spawnImpactBurst(mapHit.point, this._hitNormal, {
        isPlayer: false,
        count: isPelletWeapon ? 4 : 7
      });
    } else {
      // Unobstructed shot into open sky
      this._tracerEnd.copy(origin).addScaledVector(direction, 120);
      this.getMuzzleWorldPosition(this._tracerStart, w, origin, direction, 120);
      this.spawnTracer(this._tracerStart, this._tracerEnd, tracerOptions);
    }

    return { hit: false, isHeadshot: false, isKill: false };
  }

  triggerHitmarker(isHeadshot = false, isKill = false) {
    if (this.ui && typeof this.ui.showHitmarker === 'function') {
      this.ui.showHitmarker(isHeadshot, isKill);
      return;
    }
    triggerUIHitmarker(isHeadshot, isKill);
  }

  getWeaponTracerOptions(w) {
    if (w.id === 'awp') {
      return { color: 0xfff5c0, duration: 0.11, opacity: 0.95 };
    }
    if (w.id === 'deagle' || w.id === 'revolver') {
      return { color: 0xffdf7a, duration: 0.085, opacity: 0.9 };
    }
    if (w.id === 'shotgun') {
      return { color: 0xffd269, duration: 0.06, opacity: 0.72 };
    }
    return { color: 0xffe68a, duration: 0.072, opacity: 0.85 };
  }

  getMuzzleWorldPosition(outVec, w, origin, direction, hitDistance = 100) {
    // Avoid backwards tracers when firing point-blank at walls or targets
    if (this.isScoped || hitDistance < 1.35) {
      const forwardDist = Math.min(0.35, hitDistance * 0.25);
      outVec.copy(origin).addScaledVector(direction, forwardDist);
      outVec.y -= 0.06;
      return outVec;
    }

    this.viewmodelHolder.updateWorldMatrix(true, false);
    const mOffset = w.muzzleOffset || this._tmpVecA.set(0, 0.03, -0.6);
    outVec.copy(mOffset);
    this.viewmodelHolder.localToWorld(outVec);
    return outVec;
  }

  spawnTracer(start, end, options = {}) {
    if (!this.tracerPool || this.tracerPool.length === 0) return;
    const item = this.tracerPool[this.tracerIndex];
    this.tracerIndex = (this.tracerIndex + 1) % this.tracerPoolSize;

    const duration = options.duration || 0.072;
    const maxOpacity = (options.opacity !== undefined) ? options.opacity : 0.85;
    item.start.copy(start);
    item.end.copy(end);
    item.duration = duration;
    item.timer = duration;
    item.maxOpacity = maxOpacity;

    item.mat.color.setHex(options.color !== undefined ? options.color : 0xffe68a);
    item.mat.opacity = maxOpacity;

    const pos = item.positions;
    pos[0] = start.x; pos[1] = start.y; pos[2] = start.z;
    pos[3] = end.x;   pos[4] = end.y;   pos[5] = end.z;
    item.line.geometry.attributes.position.needsUpdate = true;
    item.line.visible = true;
  }

  spawnImpactBurst(point, normal = null, options = {}) {
    if (!this.particlePool || this.particlePool.length === 0) return;

    const isPlayer = Boolean(options.isPlayer);
    const isHeadshot = Boolean(options.isHeadshot);
    const hasArmor = Boolean(options.hasArmor);
    const count = options.count || (isPlayer ? (isHeadshot ? 10 : 7) : 7);

    const outDir = this._tmpVecA;
    if (normal && normal.lengthSq() > 0.0001) {
      outDir.copy(normal).normalize();
    } else {
      outDir.set(0, 1, 0);
    }

    const basePos = this._tmpVecB.copy(point).addScaledVector(outDir, 0.02);

    for (let i = 0; i < count; i++) {
      const p = this.particlePool[this.particleIndex];
      this.particleIndex = (this.particleIndex + 1) % this.particlePoolSize;

      if (isPlayer) {
        if (hasArmor) {
          p.mesh.material = (i % 3 === 0)
            ? (isHeadshot ? this.particleMaterials.playerHeadshot : this.particleMaterials.surfaceSpark)
            : this.particleMaterials.playerArmor;
        } else if (isHeadshot) {
          p.mesh.material = (i % 2 === 0)
            ? this.particleMaterials.playerHeadshot
            : this.particleMaterials.playerBlood;
        } else {
          p.mesh.material = (i % 4 === 0)
            ? this.particleMaterials.surfaceSpark
            : this.particleMaterials.playerBlood;
        }
      } else {
        p.mesh.material = (i % 2 === 0 || i === 0)
          ? this.particleMaterials.surfaceSpark
          : this.particleMaterials.surfaceDust;
      }

      p.mesh.position.set(
        basePos.x + (Math.random() - 0.5) * 0.04,
        basePos.y + (Math.random() - 0.5) * 0.04,
        basePos.z + (Math.random() - 0.5) * 0.04
      );

      const outwardSpeed = isPlayer ? (1.6 + Math.random() * 2.6) : (2.0 + Math.random() * 3.2);
      const scatter = isPlayer ? 2.4 : 2.8;
      p.velocity.set(
        outDir.x * outwardSpeed + (Math.random() - 0.5) * scatter,
        outDir.y * outwardSpeed + 0.6 + Math.random() * 1.8,
        outDir.z * outwardSpeed + (Math.random() - 0.5) * scatter
      );

      p.spin.set(
        (Math.random() - 0.5) * 18,
        (Math.random() - 0.5) * 18,
        (Math.random() - 0.5) * 18
      );

      p.gravity = isPlayer ? 9.2 : 11.0;
      p.drag = isPlayer ? 3.8 : 3.2;
      p.baseScale = isPlayer ? (0.85 + Math.random() * 0.65) : (0.75 + Math.random() * 0.65);
      p.duration = isPlayer ? (0.18 + Math.random() * 0.10) : (0.15 + Math.random() * 0.11);
      p.timer = p.duration;

      p.mesh.scale.setScalar(p.baseScale);
      p.mesh.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, 0);
      p.mesh.visible = true;
    }
  }

  spawnImpactSparks(point, normal = null) {
    this.spawnImpactBurst(point, normal, { isPlayer: false, count: 6 });
  }

  reload() {
    const w = this.currentWeapon;
    if (w.isMelee || this.isReloading || w.mag >= w.magSize || w.reserve <= 0) return;

    this.isReloading = true;
    this.reloadProgress = 0;
    if (this.isScoped) this.toggleScope(false);

    this.sound.playReload();

    const reloadTrack = document.getElementById('reload-track');
    if (reloadTrack) reloadTrack.classList.add('reloading');
  }

  finishReload() {
    const w = this.currentWeapon;
    const needed = w.magSize - w.mag;
    const add = Math.min(needed, w.reserve);
    w.mag += add;
    w.reserve -= add;

    this.isReloading = false;
    this.reloadProgress = 0;

    const reloadTrack = document.getElementById('reload-track');
    if (reloadTrack) reloadTrack.classList.remove('reloading');
    const reloadProgressEl = document.getElementById('reload-progress');
    if (reloadProgressEl) reloadProgressEl.style.width = '0%';

    this.updateHUD();
  }

  resetAllAmmo() {
    // Reset magazine and reserve for every single non-melee weapon in the arsenal
    Object.values(this.allWeapons).forEach((w) => {
      if (!w.isMelee) {
        w.mag = w.magSize;
        w.reserve = (w.maxReserve !== undefined) ? w.maxReserve : (w.reserve || 90);
      }
    });

    // Reset reloading state and progress UI
    this.isReloading = false;
    this.reloadProgress = 0;
    this.reloadPos.set(0, 0, 0);
    this.reloadRot.set(0, 0, 0);
    this.moveSwayPos.set(0, 0, 0);
    this.moveSwayRot.set(0, 0, 0);
    this.airSwayPos.set(0, 0, 0);
    this.airSwayRot.set(0, 0, 0);
    this.recoilOffset.set(0, 0, 0);
    this.recoilRot.set(0, 0, 0);
    this.swayX = 0;
    this.swayY = 0;
    this.bobAmp = 0;
    this.isMouseDown = false;
    this.fireTimer = 0;
    this.firingSpread = 0;
    this.crosshairBloom = 0;
    if (this.player && this.player.resetRecoil) {
      this.player.resetRecoil();
    }

    const reloadTrack = document.getElementById('reload-track');
    if (reloadTrack) reloadTrack.classList.remove('reloading');
    const reloadProgress = document.getElementById('reload-progress');
    if (reloadProgress) reloadProgress.style.width = '0%';

    // Reset sniper scope if active
    Object.values(this.viewmodelMeshes).forEach((m) => this.resetWeaponMechanism(m));
    if (this.isScoped) {
      this.toggleScope(false);
    } else if (this.player && this.player.setScoped) {
      this.player.setScoped(false, 78);
    }

    // Refresh HUD displays
    this.updateHUD();
  }

  // =========================================================================
  // UPDATE LOOP & VIEWMODEL ANIMATIONS
  // =========================================================================
  update(dt) {
    dt = Math.min(dt, 0.05);

    // Auto-fire handling
    if (this.currentWeapon.auto && this.isMouseDown) {
      this.tryShoot();
    }

    // Cooldown timers
    if (this.fireTimer > 0) this.fireTimer -= dt;

    // Update Bullet Tracers, Impact Particle Bursts, and Muzzle Flash / Lighting
    this.updateEffects(dt);

    // Reload Progress
    if (this.isReloading) {
      this.reloadProgress += dt / this.currentWeapon.reloadTime;
      const progressEl = document.getElementById('reload-progress');
      if (progressEl) {
        progressEl.style.width = `${Math.min(100, this.reloadProgress * 100)}%`;
      }
      if (this.reloadProgress >= 1.0) {
        this.finishReload();
      }
    }

    // Equip Animation
    if (this.equipAnimProgress < 1.0) {
      this.equipAnimProgress = Math.min(1.0, this.equipAnimProgress + dt * 4.5);
    }

    // Viewmodel Bobbing & Procedural Sway (Strafe, Jump/Land, Look, Reload)
    const playerSpeed = Math.hypot(this.player.velocity.x, this.player.velocity.z);
    if (this.player.isGrounded && playerSpeed > 0.1) {
      this.bobTime += dt * (this.player.isCrouching ? 8 : 14);
    } else {
      this.bobTime += dt * 1.5; // Idle breathing
    }

    const scopeDamp = this.isScoped ? 0.25 : 1.0;
    const targetBobAmp = (this.player.isGrounded && playerSpeed > 0.5)
      ? (this.player.isCrouching ? 0.55 : 1.0) * scopeDamp
      : (this.player.isGrounded ? 0.16 : 0.08) * scopeDamp;
    this.bobAmp = THREE.MathUtils.lerp(this.bobAmp, targetBobAmp, 1.0 - Math.exp(-10.0 * dt));

    const bobX = Math.sin(this.bobTime) * 0.012 * this.bobAmp;
    const bobY = Math.abs(Math.cos(this.bobTime)) * 0.014 * this.bobAmp;

    // Frame-rate independent spring recoil & mouse sway decay
    const recoilPosSmooth = 1.0 - Math.exp(-12.0 * dt);
    const recoilRotSmooth = 1.0 - Math.exp(-14.0 * dt);
    const lookSwaySmooth = 1.0 - Math.exp(-8.0 * dt);

    this.recoilOffset.lerp(this._zeroVec, recoilPosSmooth);
    this.recoilRot.x = THREE.MathUtils.lerp(this.recoilRot.x, 0, recoilRotSmooth);
    this.recoilRot.y = THREE.MathUtils.lerp(this.recoilRot.y, 0, recoilRotSmooth);
    this.recoilRot.z = THREE.MathUtils.lerp(this.recoilRot.z, 0, recoilRotSmooth);
    this.swayX = THREE.MathUtils.lerp(this.swayX, 0, lookSwaySmooth);
    this.swayY = THREE.MathUtils.lerp(this.swayY, 0, lookSwaySmooth);

    // Update procedural strafe/jump sway and smooth reload lowering/tilting animation
    this.updateMovementSway(dt);
    this.updateReloadAnimation(dt);
    this.updateWeaponMechanism(dt);

    // Assemble Viewmodel Position & Rotation
    const equipRemain = 1.0 - this.equipAnimProgress;
    const equipOffset = equipRemain * equipRemain * 0.24;
    const equipTiltX = -equipRemain * equipRemain * 0.35;

    this.currentPos.x = this.restPos.x + bobX + this.swayX + this.moveSwayPos.x + this.airSwayPos.x + this.reloadPos.x + this.recoilOffset.x;
    this.currentPos.y = this.restPos.y + bobY + this.swayY + this.moveSwayPos.y + this.airSwayPos.y + this.reloadPos.y + this.recoilOffset.y - equipOffset;
    this.currentPos.z = this.restPos.z + this.moveSwayPos.z + this.airSwayPos.z + this.reloadPos.z + this.recoilOffset.z;

    this.viewmodelHolder.position.copy(this.currentPos);
    this.viewmodelHolder.rotation.x = this.restRot.x + this.recoilRot.x + this.swayY + this.moveSwayRot.x + this.airSwayRot.x + this.reloadRot.x + equipTiltX;
    this.viewmodelHolder.rotation.y = this.restRot.y + this.recoilRot.y + this.swayX + this.moveSwayRot.y + this.airSwayRot.y + this.reloadRot.y;
    this.viewmodelHolder.rotation.z = this.restRot.z + this.recoilRot.z + this.moveSwayRot.z + this.airSwayRot.z + this.reloadRot.z;

    // Smooth firing bloom recovery when idle
    const recoveryRate = this.currentWeapon.spreadRecovery || 7.0;
    const bloomDecay = Math.exp(-recoveryRate * dt);
    this.firingSpread *= bloomDecay;
    this.crosshairBloom *= bloomDecay;
    if (this.firingSpread < 0.00005) this.firingSpread = 0;
    if (this.crosshairBloom < 0.02) this.crosshairBloom = 0;

    // Crosshair spread dynamics
    this.updateCrosshairSpread(playerSpeed, dt);
  }

  updateEffects(dt) {
    dt = Math.min(dt, 0.05);

    // 1. Update Bullet Tracer Pool (fade opacity and advance tail slightly)
    if (this.tracerPool) {
      for (let i = 0; i < this.tracerPoolSize; i++) {
        const item = this.tracerPool[i];
        if (item.timer > 0) {
          item.timer -= dt;
          if (item.timer <= 0) {
            item.line.visible = false;
            item.mat.opacity = 0;
          } else {
            const lifeRatio = item.timer / item.duration;
            item.mat.opacity = item.maxOpacity * lifeRatio;
            const tailAdvance = (1.0 - lifeRatio) * 0.45;
            item.positions[0] = THREE.MathUtils.lerp(item.start.x, item.end.x, tailAdvance);
            item.positions[1] = THREE.MathUtils.lerp(item.start.y, item.end.y, tailAdvance);
            item.positions[2] = THREE.MathUtils.lerp(item.start.z, item.end.z, tailAdvance);
            item.line.geometry.attributes.position.needsUpdate = true;
          }
        }
      }
    }

    // 2. Update Impact Particle Burst Pool
    if (this.particlePool) {
      for (let i = 0; i < this.particlePoolSize; i++) {
        const p = this.particlePool[i];
        if (p.timer > 0) {
          p.timer -= dt;
          if (p.timer <= 0) {
            p.mesh.visible = false;
          } else {
            const lifeRatio = p.timer / p.duration;
            const damp = Math.exp(-p.drag * dt);
            p.velocity.multiplyScalar(damp);
            p.velocity.y -= p.gravity * dt;
            p.mesh.position.addScaledVector(p.velocity, dt);
            p.mesh.rotation.x += p.spin.x * dt;
            p.mesh.rotation.y += p.spin.y * dt;
            p.mesh.rotation.z += p.spin.z * dt;
            p.mesh.scale.setScalar(p.baseScale * lifeRatio);
          }
        }
      }
    }

    // 3. Muzzle Flash Mesh & Dynamic PointLight Decay
    if (this.flashTimer > 0) {
      this.flashTimer -= dt;
      if (this.flashTimer <= 0) {
        this.muzzleFlash.visible = false;
      }
    }

    if (this.lightTimer > 0) {
      this.lightTimer -= dt;
      if (this.lightTimer <= 0) {
        if (this.muzzleLight) this.muzzleLight.intensity = 0;
      } else if (this.muzzleLight) {
        const t = this.lightTimer / this.lightDuration;
        this.muzzleLight.intensity = this.lightBaseIntensity * t * t;
      }
    }
  }

  clearEffects() {
    if (this.tracerPool) {
      for (let i = 0; i < this.tracerPoolSize; i++) {
        const item = this.tracerPool[i];
        item.timer = 0;
        item.line.visible = false;
        item.mat.opacity = 0;
      }
    }

    if (this.particlePool) {
      for (let i = 0; i < this.particlePoolSize; i++) {
        const p = this.particlePool[i];
        p.timer = 0;
        p.mesh.visible = false;
      }
    }

    this.flashTimer = 0;
    this.lightTimer = 0;
    if (this.muzzleFlash) this.muzzleFlash.visible = false;
    if (this.muzzleLight) this.muzzleLight.intensity = 0;
  }

  updateMovementSway(dt) {
    const motion = (this.player && this.player.getViewmodelMotionState)
      ? this.player.getViewmodelMotionState()
      : {
          strafeRatio: 0,
          forwardRatio: 0,
          verticalVelocity: this.player ? this.player.velocity.y : 0,
          isGrounded: this.player ? this.player.isGrounded : true,
          isCrouching: this.player ? this.player.isCrouching : false,
          jumpImpulse: 0,
          landImpulse: 0,
          jumpForce: 6.4
        };

    const scopeDamp = this.isScoped ? 0.25 : 1.0;
    const stanceDamp = motion.isCrouching ? 0.72 : 1.0;
    const reloadDamp = this.isReloading ? 0.45 : 1.0;

    // 1. Strafing & forward/back movement sway
    const strafe = motion.strafeRatio * scopeDamp * stanceDamp * reloadDamp;
    const forward = motion.forwardRatio * scopeDamp * stanceDamp * reloadDamp;

    const targetMovePosX = -strafe * 0.028;
    const targetMovePosY = -Math.abs(strafe) * 0.005;
    const targetMovePosZ = forward * 0.014;

    const targetMoveRotX = -forward * 0.016;
    const targetMoveRotY = -strafe * 0.032;
    const targetMoveRotZ = -strafe * 0.068;

    const moveSmooth = 1.0 - Math.exp(-11.0 * dt);
    this.moveSwayPos.x = THREE.MathUtils.lerp(this.moveSwayPos.x, targetMovePosX, moveSmooth);
    this.moveSwayPos.y = THREE.MathUtils.lerp(this.moveSwayPos.y, targetMovePosY, moveSmooth);
    this.moveSwayPos.z = THREE.MathUtils.lerp(this.moveSwayPos.z, targetMovePosZ, moveSmooth);

    this.moveSwayRot.x = THREE.MathUtils.lerp(this.moveSwayRot.x, targetMoveRotX, moveSmooth);
    this.moveSwayRot.y = THREE.MathUtils.lerp(this.moveSwayRot.y, targetMoveRotY, moveSmooth);
    this.moveSwayRot.z = THREE.MathUtils.lerp(this.moveSwayRot.z, targetMoveRotZ, moveSmooth);

    // 2. Jumping, airborne & landing sway
    const jumpForce = motion.jumpForce || 6.4;
    const verticalNorm = THREE.MathUtils.clamp(motion.verticalVelocity / jumpForce, -1.25, 1.25);

    let targetAirPosY = 0;
    let targetAirPosZ = 0;
    let targetAirRotX = 0;
    let targetAirRotY = 0;
    let targetAirRotZ = 0;

    if (!motion.isGrounded) {
      targetAirPosY = (-verticalNorm * 0.028 - motion.jumpImpulse * 0.018) * scopeDamp;
      targetAirPosZ = (Math.abs(verticalNorm) * 0.010) * scopeDamp;
      targetAirRotX = (-verticalNorm * 0.042 - motion.jumpImpulse * 0.025) * scopeDamp;
      targetAirRotY = (-strafe * 0.015) * scopeDamp;
      targetAirRotZ = (-strafe * 0.030 + verticalNorm * 0.016) * scopeDamp;
    } else if (motion.landImpulse > 0) {
      targetAirPosY = -motion.landImpulse * 0.048 * scopeDamp;
      targetAirPosZ = motion.landImpulse * 0.016 * scopeDamp;
      targetAirRotX = -motion.landImpulse * 0.068 * scopeDamp;
      targetAirRotZ = motion.landImpulse * 0.035 * scopeDamp;
    }

    const airRate = (!motion.isGrounded || motion.landImpulse > 0.05) ? 14.0 : 9.0;
    const airSmooth = 1.0 - Math.exp(-airRate * dt);

    this.airSwayPos.y = THREE.MathUtils.lerp(this.airSwayPos.y, targetAirPosY, airSmooth);
    this.airSwayPos.z = THREE.MathUtils.lerp(this.airSwayPos.z, targetAirPosZ, airSmooth);
    this.airSwayRot.x = THREE.MathUtils.lerp(this.airSwayRot.x, targetAirRotX, airSmooth);
    this.airSwayRot.y = THREE.MathUtils.lerp(this.airSwayRot.y, targetAirRotY, airSmooth);
    this.airSwayRot.z = THREE.MathUtils.lerp(this.airSwayRot.z, targetAirRotZ, airSmooth);
  }

  updateReloadAnimation(dt) {
    let targetX = 0;
    let targetY = 0;
    let targetZ = 0;
    let targetRotX = 0;
    let targetRotY = 0;
    let targetRotZ = 0;

    if (this.isReloading) {
      const p = THREE.MathUtils.clamp(this.reloadProgress, 0, 1);

      const smoothstep = (e0, e1, x) => {
        const t = THREE.MathUtils.clamp((x - e0) / (e1 - e0), 0, 1);
        return t * t * (3 - 2 * t);
      };
      const bellPulse = (center, width, x) => {
        const d = Math.abs(x - center) / width;
        return d >= 1 ? 0 : 0.5 * (1 + Math.cos(Math.PI * d));
      };

      // Smoothly lower & tilt into reload stance, hold for mag swap, then return to ready
      const env = smoothstep(0.0, 0.24, p) * (1.0 - smoothstep(0.74, 1.0, p));
      const magOut = bellPulse(0.36, 0.12, p);
      const magIn = bellPulse(0.60, 0.12, p);
      const boltPull = bellPulse(0.82, 0.11, p);

      const isSidearm = this.currentWeapon && this.currentWeapon.slot === 1;
      if (isSidearm) {
        targetX = -0.040 * env - 0.008 * magIn;
        targetY = -0.115 * env - 0.020 * magOut + 0.026 * magIn - 0.010 * boltPull;
        targetZ = 0.032 * env - 0.014 * magIn + 0.018 * boltPull;
        targetRotX = -0.36 * env - 0.04 * magOut + 0.09 * magIn + 0.05 * boltPull;
        targetRotY = 0.22 * env + 0.03 * magIn;
        targetRotZ = 0.52 * env + 0.06 * magOut - 0.07 * magIn - 0.04 * boltPull;
      } else {
        targetX = -0.055 * env - 0.012 * magIn;
        targetY = -0.155 * env - 0.026 * magOut + 0.032 * magIn - 0.012 * boltPull;
        targetZ = 0.045 * env - 0.018 * magIn + 0.022 * boltPull;
        targetRotX = -0.44 * env - 0.05 * magOut + 0.11 * magIn + 0.06 * boltPull;
        targetRotY = 0.26 * env + 0.04 * magIn;
        targetRotZ = 0.46 * env + 0.07 * magOut - 0.08 * magIn - 0.05 * boltPull;
      }
    }

    const rate = this.isReloading ? 18.0 : 14.0;
    const smooth = 1.0 - Math.exp(-rate * dt);

    this.reloadPos.x = THREE.MathUtils.lerp(this.reloadPos.x, targetX, smooth);
    this.reloadPos.y = THREE.MathUtils.lerp(this.reloadPos.y, targetY, smooth);
    this.reloadPos.z = THREE.MathUtils.lerp(this.reloadPos.z, targetZ, smooth);

    this.reloadRot.x = THREE.MathUtils.lerp(this.reloadRot.x, targetRotX, smooth);
    this.reloadRot.y = THREE.MathUtils.lerp(this.reloadRot.y, targetRotY, smooth);
    this.reloadRot.z = THREE.MathUtils.lerp(this.reloadRot.z, targetRotZ, smooth);

    if (!this.isReloading) {
      if (this.reloadPos.lengthSq() < 1e-8) this.reloadPos.set(0, 0, 0);
      if (this.reloadRot.lengthSq() < 1e-8) this.reloadRot.set(0, 0, 0);
    }
  }

  triggerWeaponMechanism(w) {
    if (!w) return;
    const mesh = this.viewmodelMeshes[w.id];
    const anim = mesh && mesh.userData && mesh.userData.anim;
    if (!anim) return;
    anim.kick = 1.0;
    if (anim.type === 'revolver') {
      anim.targetCylinderAngle += Math.PI / 3;
    }
  }

  resetWeaponMechanism(mesh) {
    const anim = mesh && mesh.userData && mesh.userData.anim;
    if (!anim) return;
    anim.kick = 0;
    if (anim.slideGroup && anim.slideBasePos) {
      anim.slideGroup.position.copy(anim.slideBasePos);
    }
    if (anim.boltGroup && anim.boltBasePos) {
      anim.boltGroup.position.copy(anim.boltBasePos);
      anim.boltGroup.rotation.set(0, 0, 0);
    }
    if (anim.pumpGroup && anim.pumpBasePos) {
      anim.pumpGroup.position.copy(anim.pumpBasePos);
    }
    if (anim.magGroup && anim.magBasePos) {
      anim.magGroup.position.copy(anim.magBasePos);
      anim.magGroup.rotation.set(0, 0, 0);
    }
    if (anim.hammer) {
      anim.hammer.rotation.set(0, 0, 0);
    }
  }

  updateWeaponMechanism(dt) {
    const w = this.currentWeapon;
    if (!w) return;
    const mesh = this.viewmodelMeshes[w.id];
    const anim = mesh && mesh.userData && mesh.userData.anim;
    if (!anim) return;

    anim.kick = Math.max(0, anim.kick - dt * 15.0);

    let magDrop = 0;
    let reloadBolt = 0;
    if (this.isReloading) {
      const p = THREE.MathUtils.clamp(this.reloadProgress, 0, 1);
      if (p > 0.22 && p < 0.72) {
        magDrop = Math.sin(((p - 0.22) / 0.50) * Math.PI);
      }
      const d = Math.abs(p - 0.82) / 0.11;
      if (d < 1) {
        reloadBolt = 0.5 * (1 + Math.cos(Math.PI * d));
      }
    }

    if (anim.type === 'pistol' || anim.type === 'deagle') {
      const travel = anim.type === 'deagle' ? 0.048 : 0.040;
      if (anim.slideGroup && anim.slideBasePos) {
        anim.slideGroup.position.z = anim.slideBasePos.z + anim.kick * travel + reloadBolt * 0.032;
      }
      if (anim.hammer) {
        anim.hammer.rotation.x = -anim.kick * 0.45;
      }
      if (anim.magGroup && anim.magBasePos) {
        anim.magGroup.position.y = anim.magBasePos.y - magDrop * 0.12;
        anim.magGroup.position.z = anim.magBasePos.z + magDrop * 0.03;
      }
    } else if (anim.type === 'ak47') {
      if (anim.boltGroup && anim.boltBasePos) {
        anim.boltGroup.position.z = anim.boltBasePos.z + anim.kick * 0.052 + reloadBolt * 0.065;
      }
      if (anim.magGroup && anim.magBasePos) {
        anim.magGroup.position.y = anim.magBasePos.y - magDrop * 0.15;
        anim.magGroup.position.z = anim.magBasePos.z - magDrop * 0.03;
        anim.magGroup.rotation.x = -magDrop * 0.34;
      }
    } else if (anim.type === 'awp') {
      let boltLift = 0;
      let boltBack = 0;
      if (!this.isReloading && this.fireTimer > 0 && w.fireRate > 0) {
        const elapsed = 1.0 - THREE.MathUtils.clamp(this.fireTimer / w.fireRate, 0, 1);
        if (elapsed > 0.18 && elapsed < 0.85) {
          const cycle = (elapsed - 0.18) / 0.67;
          boltLift = Math.sin(cycle * Math.PI);
          boltBack = Math.max(0, Math.sin(cycle * Math.PI) * 1.15 - 0.15);
        }
      }
      if (anim.boltGroup && anim.boltBasePos) {
        anim.boltGroup.rotation.z = (boltLift + reloadBolt * 0.8) * 0.68;
        anim.boltGroup.position.z = anim.boltBasePos.z + (boltBack + reloadBolt) * 0.068;
      }
      if (anim.magGroup && anim.magBasePos) {
        anim.magGroup.position.y = anim.magBasePos.y - magDrop * 0.13;
      }
    } else if (anim.type === 'shotgun') {
      let pumpCycle = 0;
      if (!this.isReloading && this.fireTimer > 0 && w.fireRate > 0) {
        const elapsed = 1.0 - THREE.MathUtils.clamp(this.fireTimer / w.fireRate, 0, 1);
        if (elapsed > 0.20 && elapsed < 0.82) {
          pumpCycle = Math.sin(((elapsed - 0.20) / 0.62) * Math.PI);
        }
      }
      if (anim.pumpGroup && anim.pumpBasePos) {
        anim.pumpGroup.position.z = anim.pumpBasePos.z + (pumpCycle + reloadBolt * 0.7) * 0.072;
      }
      if (anim.boltGroup && anim.boltBasePos) {
        anim.boltGroup.position.z = anim.boltBasePos.z + (pumpCycle + reloadBolt * 0.7) * 0.056;
      }
    } else if (anim.type === 'revolver') {
      if (anim.cylinderGroup) {
        anim.cylinderAngle = THREE.MathUtils.lerp(
          anim.cylinderAngle,
          anim.targetCylinderAngle,
          1.0 - Math.exp(-22.0 * dt)
        );
        anim.cylinderGroup.rotation.z = anim.cylinderAngle;
      }
      if (anim.hammer) {
        anim.hammer.rotation.x = -anim.kick * 0.42;
      }
    }
  }

  updateCrosshairSpread(speed, dt = 0.016) {
    if (!this._crosshairEls) {
      const chTop = document.getElementById('ch-top');
      const chBottom = document.getElementById('ch-bottom');
      const chLeft = document.getElementById('ch-left');
      const chRight = document.getElementById('ch-right');
      if (!chTop || !chBottom || !chLeft || !chRight) return;
      this._crosshairEls = { chTop, chBottom, chLeft, chRight };
    }

    const w = this.currentWeapon;
    const maxSpeed = (this.player && this.player.maxSpeed) || 7.2;
    const isMoving = speed > 0.5;
    const isAirborne = Boolean(this.player && !this.player.isGrounded);
    const isCrouching = Boolean(this.player && this.player.isCrouching);

    let targetGap = (w.crosshairBaseGap !== undefined) ? w.crosshairBaseGap : 8;
    if (isCrouching && !isMoving && !isAirborne) {
      targetGap *= 0.75;
    }

    if (isMoving) {
      const moveRatio = Math.min(1.4, speed / maxSpeed);
      targetGap += (w.crosshairMoveBloom !== undefined ? w.crosshairMoveBloom : 12) * moveRatio;
    }

    if (isAirborne) {
      targetGap += w.isMelee ? 2 : 10;
    }

    targetGap += this.crosshairBloom;

    // Fast snappy expansion when blooming, smooth recovery when returning to idle
    const lerpRate = (targetGap > this.currentCrosshairGap) ? 24 : (w.spreadRecovery || 8.0);
    const factor = 1.0 - Math.exp(-lerpRate * dt);
    this.currentCrosshairGap = THREE.MathUtils.lerp(this.currentCrosshairGap, targetGap, factor);

    if (Math.abs(targetGap - this.currentCrosshairGap) < 0.02) {
      this.currentCrosshairGap = targetGap;
    }

    if (Math.abs(this.currentCrosshairGap - this._lastCrosshairGap) < 0.01) return;
    this._lastCrosshairGap = this.currentCrosshairGap;

    const gap = this.currentCrosshairGap.toFixed(2);
    const { chTop, chBottom, chLeft, chRight } = this._crosshairEls;
    chTop.style.transform = `translateY(-${gap}px)`;
    chBottom.style.transform = `translateY(${gap}px)`;
    chLeft.style.transform = `translateX(-${gap}px)`;
    chRight.style.transform = `translateX(${gap}px)`;
  }

  updateHUD() {
    const ammoCurrent = document.getElementById('hud-ammo');
    const ammoReserve = document.getElementById('hud-reserve');
    const weaponName = document.getElementById('hud-weapon');

    if (this.currentWeapon.isMelee) {
      if (ammoCurrent) ammoCurrent.textContent = '—';
      if (ammoReserve) ammoReserve.textContent = '—';
    } else {
      if (ammoCurrent) ammoCurrent.textContent = this.currentWeapon.mag;
      if (ammoReserve) ammoReserve.textContent = this.currentWeapon.reserve;
    }
    if (weaponName) weaponName.textContent = this.currentWeapon.name;

    // Update active slot silhouette in weapon rack
    const rackSlots = document.querySelectorAll('.rack-slot');
    rackSlots.forEach((slot) => {
      const slotId = parseInt(slot.getAttribute('data-slot'), 10);
      slot.classList.toggle('active', slotId === this.currentSlot);
    });
  }
}
