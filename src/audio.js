import * as THREE from 'three';

/**
 * Procedural Web Audio API Synthesizer
 * Zero external audio assets. Synthesizes all gunfire, reloads, casing drops, footsteps,
 * and tactile hitmarkers dynamically in real time, with 3D directional panning relative
 * to the player's camera.
 */

export class SoundSystem {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.isMuted = false;
    this.camera = null;
    this.hasListenerPose = false;
    this.listenerPos = new THREE.Vector3();
    this.listenerForward = new THREE.Vector3(0, 0, -1);
    this.listenerUp = new THREE.Vector3(0, 1, 0);
    this._tempPos = new THREE.Vector3();
    this._tempQuat = new THREE.Quaternion();
    this._tempForward = new THREE.Vector3();
    this._tempUp = new THREE.Vector3();
    this.initContext();
  }

  initContext() {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;

    this.ctx = new AudioContextClass();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.setValueAtTime(0.65, this.ctx.currentTime);
    this.masterGain.connect(this.ctx.destination);

    // Auto-resume audio context upon user interaction (browser policy)
    const resume = () => {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume();
      }
      window.removeEventListener('click', resume);
      window.removeEventListener('keydown', resume);
    };
    window.addEventListener('click', resume);
    window.addEventListener('keydown', resume);
  }

  ensureContext() {
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  /**
   * Registers the active Three.js camera used as the Web Audio listener.
   */
  setCamera(camera) {
    this.camera = camera;
    this.updateListener(camera);
  }

  /**
   * Syncs the Web Audio API AudioListener position and orientation with the player's camera.
   */
  updateListener(camera = this.camera) {
    if (!this.ctx || !camera) return;
    this.camera = camera;

    camera.updateMatrixWorld(true);
    camera.getWorldPosition(this._tempPos);
    camera.getWorldQuaternion(this._tempQuat);
    this._tempForward.set(0, 0, -1).applyQuaternion(this._tempQuat).normalize();
    this._tempUp.set(0, 1, 0).applyQuaternion(this._tempQuat).normalize();

    if (
      !Number.isFinite(this._tempPos.x) ||
      !Number.isFinite(this._tempPos.y) ||
      !Number.isFinite(this._tempPos.z)
    ) {
      return;
    }

    this.listenerPos.copy(this._tempPos);
    this.listenerForward.copy(this._tempForward);
    this.listenerUp.copy(this._tempUp);
    this.hasListenerPose = true;

    const listener = this.ctx.listener;
    const t = this.ctx.currentTime;

    if (listener.positionX) {
      listener.positionX.setValueAtTime(this._tempPos.x, t);
      listener.positionY.setValueAtTime(this._tempPos.y, t);
      listener.positionZ.setValueAtTime(this._tempPos.z, t);
      listener.forwardX.setValueAtTime(this._tempForward.x, t);
      listener.forwardY.setValueAtTime(this._tempForward.y, t);
      listener.forwardZ.setValueAtTime(this._tempForward.z, t);
      listener.upX.setValueAtTime(this._tempUp.x, t);
      listener.upY.setValueAtTime(this._tempUp.y, t);
      listener.upZ.setValueAtTime(this._tempUp.z, t);
    } else if (listener.setPosition && listener.setOrientation) {
      listener.setPosition(this._tempPos.x, this._tempPos.y, this._tempPos.z);
      listener.setOrientation(
        this._tempForward.x,
        this._tempForward.y,
        this._tempForward.z,
        this._tempUp.x,
        this._tempUp.y,
        this._tempUp.z
      );
    }
  }

  /**
   * Creates a transient HRTF PannerNode for directional playback, or falls back to
   * masterGain when no world position is provided (e.g. local player sounds).
   */
  createSpatialOutput(position = null, options = {}) {
    if (
      !this.ctx ||
      !position ||
      !Number.isFinite(position.x) ||
      !Number.isFinite(position.y) ||
      !Number.isFinite(position.z) ||
      typeof this.ctx.createPanner !== 'function'
    ) {
      return { output: this.masterGain, releaseOn: null };
    }

    if (this.camera) {
      this.updateListener(this.camera);
    }

    const panner = this.ctx.createPanner();
    panner.panningModel = 'HRTF';
    panner.distanceModel = options.distanceModel || 'inverse';
    panner.refDistance = options.refDistance ?? 3.0;
    panner.maxDistance = options.maxDistance ?? 65.0;
    panner.rolloffFactor = options.rolloffFactor ?? 1.0;

    const t = this.ctx.currentTime;
    if (panner.positionX) {
      panner.positionX.setValueAtTime(position.x, t);
      panner.positionY.setValueAtTime(position.y, t);
      panner.positionZ.setValueAtTime(position.z, t);
    } else if (typeof panner.setPosition === 'function') {
      panner.setPosition(position.x, position.y, position.z);
    }

    panner.connect(this.masterGain);

    const releaseOn = (node) => {
      if (!node) return;
      node.addEventListener(
        'ended',
        () => {
          try {
            panner.disconnect();
          } catch (_) {}
        },
        { once: true }
      );
    };

    return { output: panner, releaseOn };
  }

  /**
   * Returns a SoundSystem-compatible proxy that automatically attaches the resolved
   * 3D world position to spatializable sound calls (gunshots, footsteps, whiz, clicks).
   */
  createDirectionalProxy(getPosition) {
    const resolvePos = () => (typeof getPosition === 'function' ? getPosition() : getPosition);

    return {
      ensureContext: () => this.ensureContext(),
      playGunshot: (type, pos) => this.playGunshot(type, pos ?? resolvePos()),
      playFootstep: (pos, volumeScale) => this.playFootstep(pos ?? resolvePos(), volumeScale),
      playBulletWhiz: (pos) => this.playBulletWhiz(pos ?? resolvePos()),
      playMechanicalClick: (pos) => this.playMechanicalClick(pos ?? resolvePos()),
      playKnifeSlash: (pos) => this.playKnifeSlash(pos ?? resolvePos()),
      playDryFire: () => this.playDryFire(),
      playReload: () => this.playReload(),
      playHitmarker: (isHeadshot, isKill) => this.playHitmarker(isHeadshot, isKill),
      playShieldHit: () => this.playShieldHit(),
      playShieldBreak: () => this.playShieldBreak(),
      playKnifeHit: (isHeadshot, isKill) => this.playKnifeHit(isHeadshot, isKill)
    };
  }

  /**
   * Generates white noise audio buffer
   */
  createNoiseBuffer(duration = 0.5) {
    if (!this.ctx) return null;
    const bufferSize = this.ctx.sampleRate * duration;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const output = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      output[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  /**
   * Synthesized Gunfire (optionally spatialized at a 3D world position)
   */
  playGunshot(type, position = null) {
    if (!this.ctx) return;
    this.ensureContext();
    const t = this.ctx.currentTime;

    if (type === 'knife') {
      this.playKnifeSlash(position);
      return;
    }

    const posSnapshot = position
      ? { x: position.x, y: position.y, z: position.z }
      : null;

    const { output, releaseOn } = this.createSpatialOutput(posSnapshot, {
      refDistance: 4.0,
      rolloffFactor: 0.65,
      maxDistance: 80.0
    });

    switch (type) {
      case 'ak47':
        this.synthRifleShot(t, output, releaseOn);
        break;
      case 'awp':
        this.synthSniperShot(t, output, releaseOn);
        break;
      case 'shotgun':
        this.synthShotgunBlast(t, output, releaseOn, posSnapshot);
        break;
      case 'pistol':
        this.synthPistolShot(t, output, releaseOn);
        break;
      case 'deagle':
        this.synthDeagleShot(t, output, releaseOn);
        break;
      case 'revolver':
        this.synthRevolverShot(t, output, releaseOn);
        break;
      default:
        this.synthPistolShot(t, output, releaseOn);
    }
  }

  // AK-47: Punchy mid crack + low sub thud + metallic rattle
  synthRifleShot(t, output = this.masterGain, releaseOn = null) {
    const osc = this.ctx.createOscillator();
    const oscGain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(140, t);
    osc.frequency.exponentialRampToValueAtTime(32, t + 0.14);

    oscGain.gain.setValueAtTime(0.8, t);
    oscGain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);

    osc.connect(oscGain);
    oscGain.connect(output);
    osc.start(t);
    osc.stop(t + 0.16);

    // Noise snap
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.createNoiseBuffer(0.25);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1400, t);
    filter.frequency.exponentialRampToValueAtTime(400, t + 0.22);
    filter.Q.setValueAtTime(1.8, t);

    const noiseGain = this.ctx.createGain();
    noiseGain.gain.setValueAtTime(1.0, t);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);

    noise.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(output);
    if (releaseOn) releaseOn(noise);
    noise.start(t);
    noise.stop(t + 0.22);
  }

  // AWP: Heavy seismic boom + thunderous crack + sub bass drop
  synthSniperShot(t, output = this.masterGain, releaseOn = null) {
    // Massive Sub-bass boom
    const subOsc = this.ctx.createOscillator();
    const subGain = this.ctx.createGain();
    subOsc.type = 'triangle';
    subOsc.frequency.setValueAtTime(180, t);
    subOsc.frequency.exponentialRampToValueAtTime(20, t + 0.45);

    subGain.gain.setValueAtTime(1.0, t);
    subGain.gain.exponentialRampToValueAtTime(0.001, t + 0.5);

    subOsc.connect(subGain);
    subGain.connect(output);
    subOsc.start(t);
    subOsc.stop(t + 0.5);

    // Echoing High Cannon crack
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.createNoiseBuffer(0.65);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(2200, t);
    filter.frequency.exponentialRampToValueAtTime(150, t + 0.6);

    const noiseGain = this.ctx.createGain();
    noiseGain.gain.setValueAtTime(1.2, t);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, t + 0.65);

    noise.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(output);
    if (releaseOn) releaseOn(noise);
    noise.start(t);
    noise.stop(t + 0.65);
  }

  // SHOTGUN: Violent multi-frequency blast + mechanical pump click
  synthShotgunBlast(t, output = this.masterGain, releaseOn = null, position = null) {
    const osc = this.ctx.createOscillator();
    const oscGain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(110, t);
    osc.frequency.exponentialRampToValueAtTime(30, t + 0.25);
    oscGain.gain.setValueAtTime(0.9, t);
    oscGain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
    osc.connect(oscGain);
    oscGain.connect(output);
    osc.start(t);
    osc.stop(t + 0.28);

    const noise = this.ctx.createBufferSource();
    noise.buffer = this.createNoiseBuffer(0.35);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(900, t);
    filter.frequency.exponentialRampToValueAtTime(200, t + 0.3);

    const noiseGain = this.ctx.createGain();
    noiseGain.gain.setValueAtTime(1.1, t);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, t + 0.32);

    noise.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(output);
    if (releaseOn) releaseOn(noise);
    noise.start(t);
    noise.stop(t + 0.32);

    // Pump rack sound 0.4s later
    setTimeout(() => {
      this.playMechanicalClick(position);
    }, 380);
  }

  // PISTOL: Crisp sharp tactical snap
  synthPistolShot(t, output = this.masterGain, releaseOn = null) {
    const osc = this.ctx.createOscillator();
    const oscGain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(160, t);
    osc.frequency.exponentialRampToValueAtTime(50, t + 0.08);
    oscGain.gain.setValueAtTime(0.5, t);
    oscGain.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
    osc.connect(oscGain);
    oscGain.connect(output);
    osc.start(t);
    osc.stop(t + 0.09);

    const noise = this.ctx.createBufferSource();
    noise.buffer = this.createNoiseBuffer(0.15);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(2200, t);
    filter.frequency.exponentialRampToValueAtTime(600, t + 0.12);

    const noiseGain = this.ctx.createGain();
    noiseGain.gain.setValueAtTime(0.7, t);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);

    noise.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(output);
    if (releaseOn) releaseOn(noise);
    noise.start(t);
    noise.stop(t + 0.12);
  }

  // DEAGLE: .50 Action Express cannon snap
  synthDeagleShot(t, output = this.masterGain, releaseOn = null) {
    const osc = this.ctx.createOscillator();
    const oscGain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(170, t);
    osc.frequency.exponentialRampToValueAtTime(35, t + 0.16);
    oscGain.gain.setValueAtTime(0.85, t);
    oscGain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    osc.connect(oscGain);
    oscGain.connect(output);
    osc.start(t);
    osc.stop(t + 0.18);

    const noise = this.ctx.createBufferSource();
    noise.buffer = this.createNoiseBuffer(0.3);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1600, t);
    filter.frequency.exponentialRampToValueAtTime(300, t + 0.22);

    const noiseGain = this.ctx.createGain();
    noiseGain.gain.setValueAtTime(0.95, t);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, t + 0.25);

    noise.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(output);
    if (releaseOn) releaseOn(noise);
    noise.start(t);
    noise.stop(t + 0.25);
  }

  // REVOLVER: Metallic cylinder crack
  synthRevolverShot(t, output = this.masterGain, releaseOn = null) {
    const osc = this.ctx.createOscillator();
    const oscGain = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(190, t);
    osc.frequency.exponentialRampToValueAtTime(45, t + 0.14);
    oscGain.gain.setValueAtTime(0.75, t);
    oscGain.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
    osc.connect(oscGain);
    oscGain.connect(output);
    osc.start(t);
    osc.stop(t + 0.15);

    const noise = this.ctx.createBufferSource();
    noise.buffer = this.createNoiseBuffer(0.24);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(1000, t);
    filter.frequency.exponentialRampToValueAtTime(400, t + 0.2);

    const noiseGain = this.ctx.createGain();
    noiseGain.gain.setValueAtTime(0.85, t);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, t + 0.2);

    noise.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(output);
    if (releaseOn) releaseOn(noise);
    noise.start(t);
    noise.stop(t + 0.2);
  }

  // Mechanical Click / Slide Rack
  playMechanicalClick(position = null) {
    if (!this.ctx) return;
    this.ensureContext();
    const t = this.ctx.currentTime;
    const { output, releaseOn } = this.createSpatialOutput(position, {
      refDistance: 2.5,
      rolloffFactor: 1.2,
      maxDistance: 30.0
    });

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(2400, t);
    osc.frequency.exponentialRampToValueAtTime(800, t + 0.04);
    gain.gain.setValueAtTime(0.35, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.05);

    osc.connect(gain);
    gain.connect(output);
    if (releaseOn) releaseOn(osc);
    osc.start(t);
    osc.stop(t + 0.05);
  }

  // Empty magazine dry-fire click
  playDryFire() {
    if (!this.ctx) return;
    this.ensureContext();
    const t = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1800, t);
    osc.frequency.exponentialRampToValueAtTime(900, t + 0.03);
    gain.gain.setValueAtTime(0.3, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.035);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.035);
  }

  // Reload sound cycle (mag eject + mag insert + slide chamber)
  playReload() {
    this.playMechanicalClick();
    setTimeout(() => this.playMechanicalClick(), 350);
    setTimeout(() => this.playMechanicalClick(), 850);
  }

  // Tactile Footstep Thud on Sand/Stone (optionally spatialized at a 3D world position)
  playFootstep(position = null, volumeScale = 1.0) {
    if (!this.ctx) return;
    this.ensureContext();

    if (position && this.camera) {
      this.updateListener(this.camera);
    }

    const maxFootstepDistance = 28.0;
    if (
      position &&
      this.hasListenerPose &&
      Number.isFinite(position.x) &&
      Number.isFinite(position.y) &&
      Number.isFinite(position.z)
    ) {
      const dx = position.x - this.listenerPos.x;
      const dy = position.y - this.listenerPos.y;
      const dz = position.z - this.listenerPos.z;
      if (dx * dx + dy * dy + dz * dz > maxFootstepDistance * maxFootstepDistance) {
        return;
      }
    }

    const t = this.ctx.currentTime;
    const { output, releaseOn } = this.createSpatialOutput(position, {
      refDistance: 2.5,
      rolloffFactor: 1.35,
      maxDistance: maxFootstepDistance
    });

    // Sub thud
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(80 + Math.random() * 20, t);
    osc.frequency.exponentialRampToValueAtTime(30, t + 0.08);
    gain.gain.setValueAtTime(0.25 * volumeScale, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.09);

    osc.connect(gain);
    gain.connect(output);
    if (releaseOn) releaseOn(osc);
    osc.start(t);
    osc.stop(t + 0.09);

    // Sand crunch
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.createNoiseBuffer(0.08);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(600 + Math.random() * 200, t);
    const noiseGain = this.ctx.createGain();
    noiseGain.gain.setValueAtTime(0.12 * volumeScale, t);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, t + 0.07);

    noise.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(output);
    noise.start(t);
    noise.stop(t + 0.08);
  }

  // Hitmarker blip (distinct crisp body tick, metallic headshot dink, and kill confirm)
  playHitmarker(isHeadshot = false, isKill = false) {
    if (!this.ctx) return;
    this.ensureContext();
    const t = this.ctx.currentTime;

    if (isHeadshot) {
      // Metallic headshot dink: bright dual-tone ping + sharp transient snap
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(2600, t);
      osc.frequency.exponentialRampToValueAtTime(3650, t + 0.065);
      gain.gain.setValueAtTime(0.42, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.13);

      const overtone = this.ctx.createOscillator();
      const overtoneGain = this.ctx.createGain();
      overtone.type = 'triangle';
      overtone.frequency.setValueAtTime(4200, t);
      overtone.frequency.exponentialRampToValueAtTime(3100, t + 0.085);
      overtoneGain.gain.setValueAtTime(0.22, t);
      overtoneGain.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
      overtone.connect(overtoneGain);
      overtoneGain.connect(this.masterGain);
      overtone.start(t);
      overtone.stop(t + 0.09);

      const snap = this.ctx.createBufferSource();
      snap.buffer = this.createNoiseBuffer(0.03);
      if (snap.buffer) {
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(4500, t);
        filter.Q.setValueAtTime(3.0, t);
        const snapGain = this.ctx.createGain();
        snapGain.gain.setValueAtTime(0.24, t);
        snapGain.gain.exponentialRampToValueAtTime(0.001, t + 0.025);
        snap.connect(filter);
        filter.connect(snapGain);
        snapGain.connect(this.masterGain);
        snap.start(t);
        snap.stop(t + 0.03);
      }
    } else {
      // Crisp body hit tick
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(1750, t);
      osc.frequency.exponentialRampToValueAtTime(1050, t + 0.045);
      gain.gain.setValueAtTime(0.34, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.065);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.065);

      const tick = this.ctx.createBufferSource();
      tick.buffer = this.createNoiseBuffer(0.02);
      if (tick.buffer) {
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(3200, t);
        filter.Q.setValueAtTime(2.0, t);
        const tickGain = this.ctx.createGain();
        tickGain.gain.setValueAtTime(0.14, t);
        tickGain.gain.exponentialRampToValueAtTime(0.001, t + 0.015);
        tick.connect(filter);
        filter.connect(tickGain);
        tickGain.connect(this.masterGain);
        tick.start(t);
        tick.stop(t + 0.02);
      }
    }

    if (isKill) {
      this.playKillConfirm(t, isHeadshot);
    }
  }

  // Distinct kill confirmation layer: low punchy thud + rising confirm chime
  playKillConfirm(t = this.ctx ? this.ctx.currentTime : 0, isHeadshot = false) {
    if (!this.ctx) return;

    // Low-end elimination thump
    const thud = this.ctx.createOscillator();
    const thudGain = this.ctx.createGain();
    thud.type = 'sine';
    thud.frequency.setValueAtTime(160, t);
    thud.frequency.exponentialRampToValueAtTime(48, t + 0.12);
    thudGain.gain.setValueAtTime(0.42, t);
    thudGain.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
    thud.connect(thudGain);
    thudGain.connect(this.masterGain);
    thud.start(t);
    thud.stop(t + 0.13);

    // Ascending kill confirm chime (brighter & higher shimmer on headshot kill)
    const chime = this.ctx.createOscillator();
    const chimeGain = this.ctx.createGain();
    chime.type = 'sine';
    if (isHeadshot) {
      chime.frequency.setValueAtTime(2960, t + 0.03);
      chime.frequency.exponentialRampToValueAtTime(3950, t + 0.09);
      chimeGain.gain.setValueAtTime(0.001, t);
      chimeGain.gain.setValueAtTime(0.28, t + 0.03);
      chimeGain.gain.exponentialRampToValueAtTime(0.001, t + 0.23);
    } else {
      chime.frequency.setValueAtTime(980, t + 0.025);
      chime.frequency.exponentialRampToValueAtTime(1480, t + 0.075);
      chimeGain.gain.setValueAtTime(0.001, t);
      chimeGain.gain.setValueAtTime(0.32, t + 0.025);
      chimeGain.gain.exponentialRampToValueAtTime(0.001, t + 0.21);
    }
    chime.connect(chimeGain);
    chimeGain.connect(this.masterGain);
    chime.start(t);
    chime.stop(t + (isHeadshot ? 0.24 : 0.22));
  }

  // Shield absorption sound (energy deflection pulse)
  playShieldHit() {
    if (!this.ctx) return;
    this.ensureContext();
    const t = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(850, t);
    osc.frequency.exponentialRampToValueAtTime(300, t + 0.08);

    gain.gain.setValueAtTime(0.28, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.09);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.09);
  }

  // Shield break sound (glass/energy shatter)
  playShieldBreak() {
    if (!this.ctx) return;
    this.ensureContext();
    const t = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(1400, t);
    osc.frequency.exponentialRampToValueAtTime(160, t + 0.18);

    gain.gain.setValueAtTime(0.4, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.2);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.2);
  }

  // Knife slash whoosh sound (sharp air displacement)
  playKnifeSlash(position = null) {
    if (!this.ctx) return;
    this.ensureContext();
    const t = this.ctx.currentTime;
    const { output, releaseOn } = this.createSpatialOutput(position, {
      refDistance: 2.0,
      rolloffFactor: 1.4,
      maxDistance: 18.0
    });

    const noise = this.ctx.createBufferSource();
    noise.buffer = this.createNoiseBuffer(0.14);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1400, t);
    filter.frequency.exponentialRampToValueAtTime(500, t + 0.12);
    filter.Q.setValueAtTime(3.0, t);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.45, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.13);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(output);
    if (releaseOn) releaseOn(noise);

    noise.start(t);
    noise.stop(t + 0.14);
  }

  // Knife impact cut & flesh hit
  playKnifeHit(isHeadshot = false, isKill = false) {
    if (!this.ctx) return;
    this.ensureContext();
    const t = this.ctx.currentTime;

    // Metallic slash sting
    const osc = this.ctx.createOscillator();
    const oscGain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(isHeadshot ? 2600 : 1800, t);
    osc.frequency.exponentialRampToValueAtTime(300, t + 0.08);

    oscGain.gain.setValueAtTime(0.5, t);
    oscGain.gain.exponentialRampToValueAtTime(0.001, t + 0.09);

    osc.connect(oscGain);
    oscGain.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.09);

    // Flesh thud
    const thud = this.ctx.createOscillator();
    const thudGain = this.ctx.createGain();
    thud.type = 'triangle';
    thud.frequency.setValueAtTime(160, t);
    thud.frequency.exponentialRampToValueAtTime(45, t + 0.1);

    thudGain.gain.setValueAtTime(0.6, t);
    thudGain.gain.exponentialRampToValueAtTime(0.001, t + 0.11);

    thud.connect(thudGain);
    thudGain.connect(this.masterGain);
    thud.start(t);
    thud.stop(t + 0.11);

    if (isKill) {
      this.playKillConfirm(t, isHeadshot);
    }
  }

  // Near-miss bullet supersonic snap / whiz
  playBulletWhiz(position = null) {
    if (!this.ctx) return;
    this.ensureContext();
    const t = this.ctx.currentTime;
    const { output, releaseOn } = this.createSpatialOutput(position, {
      refDistance: 3.0,
      rolloffFactor: 0.7,
      maxDistance: 50.0
    });

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(2600 + Math.random() * 800, t);
    osc.frequency.exponentialRampToValueAtTime(500, t + 0.055);

    gain.gain.setValueAtTime(0.2, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.06);

    osc.connect(gain);
    gain.connect(output);
    if (releaseOn) releaseOn(osc);
    osc.start(t);
    osc.stop(t + 0.06);
  }
}
