import * as THREE from 'three';
import { store } from '../state/store';

// Simple noise function (Perlin-like)
function noise2D(x: number, y: number): number {
  const X = Math.floor(x) & 255;
  const Y = Math.floor(y) & 255;
  const xf = x - Math.floor(x);
  const yf = y - Math.floor(y);

  const hash = (n: number) => {
    const h = Math.sin(n * 127.1 + n * 311.7) * 43758.5453;
    return h - Math.floor(h);
  };

  const a = hash(X + Y * 57);
  const b = hash(X + 1 + Y * 57);
  const c = hash(X + (Y + 1) * 57);
  const d = hash(X + 1 + (Y + 1) * 57);

  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);

  return a * (1 - u) * (1 - v) + b * u * (1 - v) + c * (1 - u) * v + d * u * v;
}

interface FlowFieldParams {
  speed: number;
  noiseScale: number;
  noiseSpeed: number;
  baseSpeed: number;
  audioEnergy: number;
  flowAngle: number;
  targetFlowAngle: number;
  colorHue: number;
  targetColorHue: number;
  intensity: number;
}

interface Attractor {
  position: THREE.Vector3;
  strength: number;
  radius: number;
}

class FlowFieldSystem {
  private scene: THREE.Scene | null = null;
  private geometry: THREE.BufferGeometry | null = null;
  private material: THREE.PointsMaterial | null = null;
  private points: THREE.Points | null = null;

  private positions: Float32Array | null = null;
  private velocities: Float32Array | null = null;
  private colors: Float32Array | null = null;
  private initialPositions: Float32Array | null = null;

  private readonly PARTICLE_COUNT = 8000;
  private readonly BOUNDS = 50;

  private time = 0;
  private isActive = false;
  private attractors: Attractor[] = [];

  private params: FlowFieldParams = {
    speed: 1.0,
    noiseScale: 0.015,
    noiseSpeed: 0.15,
    baseSpeed: 0.5,
    audioEnergy: 0,
    flowAngle: 0,
    targetFlowAngle: 0,
    colorHue: 0.6,
    targetColorHue: 0.6,
    intensity: 0,
  };

  init(scene: THREE.Scene): void {
    this.scene = scene;
    this.createParticles();
    this.setupStateListener();
  }

  private setupStateListener(): void {
    store.subscribe((state, prevState) => {
      if (state.isPlaying !== prevState.isPlaying) {
        this.isActive = state.isPlaying;

        if (!state.isPlaying) {
          // Reset to initial positions when stopped
          this.resetPositions();
        }
      }
    });
  }

  private createParticles(): void {
    if (!this.scene) return;

    this.geometry = new THREE.BufferGeometry();

    this.positions = new Float32Array(this.PARTICLE_COUNT * 3);
    this.velocities = new Float32Array(this.PARTICLE_COUNT * 3);
    this.colors = new Float32Array(this.PARTICLE_COUNT * 3);
    this.initialPositions = new Float32Array(this.PARTICLE_COUNT * 3);

    // Initialize particles in random positions
    for (let i = 0; i < this.PARTICLE_COUNT; i++) {
      const i3 = i * 3;

      const x = (Math.random() - 0.5) * this.BOUNDS * 2;
      const y = (Math.random() - 0.5) * this.BOUNDS * 2;
      const z = (Math.random() - 0.5) * this.BOUNDS * 1.5;

      this.positions[i3] = x;
      this.positions[i3 + 1] = y;
      this.positions[i3 + 2] = z;

      // Store initial positions for reset
      this.initialPositions[i3] = x;
      this.initialPositions[i3 + 1] = y;
      this.initialPositions[i3 + 2] = z;

      // Initial velocity
      this.velocities[i3] = 0;
      this.velocities[i3 + 1] = 0;
      this.velocities[i3 + 2] = 0;

      // Dim color when inactive
      this.colors[i3] = 0.2;
      this.colors[i3 + 1] = 0.2;
      this.colors[i3 + 2] = 0.2;
    }

    this.geometry.setAttribute(
      'position',
      new THREE.BufferAttribute(this.positions, 3)
    );
    this.geometry.setAttribute(
      'color',
      new THREE.BufferAttribute(this.colors, 3)
    );

    this.material = new THREE.PointsMaterial({
      size: 0.15,
      vertexColors: true,
      transparent: true,
      opacity: 0.5,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      sizeAttenuation: true,
    });

    this.points = new THREE.Points(this.geometry, this.material);
    this.scene.add(this.points);
  }

  private resetPositions(): void {
    if (!this.positions || !this.initialPositions || !this.velocities) return;

    for (let i = 0; i < this.PARTICLE_COUNT * 3; i++) {
      this.positions[i] = this.initialPositions[i];
      this.velocities[i] = 0;
    }

    // Reset to dim color
    if (this.colors) {
      for (let i = 0; i < this.PARTICLE_COUNT; i++) {
        const i3 = i * 3;
        this.colors[i3] = 0.2;
        this.colors[i3 + 1] = 0.2;
        this.colors[i3 + 2] = 0.2;
      }
      if (this.geometry) {
        this.geometry.attributes.color.needsUpdate = true;
      }
    }

    if (this.geometry) {
      this.geometry.attributes.position.needsUpdate = true;
    }
  }

  private getFlowVector(x: number, y: number, z: number): THREE.Vector3 {
    const scale = this.params.noiseScale;
    const t = this.time * this.params.noiseSpeed;

    // Use noise to determine angle, influenced by bass-driven flowAngle
    const baseAngle = noise2D(x * scale + t, y * scale) * Math.PI * 2;
    const angle = baseAngle + this.params.flowAngle; // Bass frequency shifts direction
    const angle2 = noise2D(y * scale, z * scale + t) * Math.PI * 2;

    // Intensity affects the magnitude of the flow
    const magnitude = 1.0 + this.params.intensity * 0.5;

    return new THREE.Vector3(
      Math.cos(angle) * Math.cos(angle2) * magnitude,
      Math.sin(angle) * magnitude,
      Math.sin(angle2) * 0.3
    );
  }

  update(deltaTime: number): void {
    if (!this.positions || !this.velocities || !this.geometry) return;

    if (!this.isActive) {
      return;
    }

    this.time += deltaTime;

    this.updateFlowField(deltaTime);

    this.geometry.attributes.position.needsUpdate = true;

    this.params.audioEnergy *= 0.95;

    const lerpFactor = 0.05;
    this.params.flowAngle += (this.params.targetFlowAngle - this.params.flowAngle) * lerpFactor;
    this.params.colorHue += (this.params.targetColorHue - this.params.colorHue) * lerpFactor;
    this.params.intensity *= 0.97;

    if (this.isActive && this.colors && this.geometry) {
      this.updateColorsGradual();
    }
  }

  private updateFlowField(deltaTime: number): void {
    if (!this.positions || !this.velocities) return;

    const effectiveSpeed = this.params.baseSpeed * (1 + this.params.audioEnergy * 0.5);
    const speed = effectiveSpeed * deltaTime;
    const damping = 0.96;

    for (let i = 0; i < this.PARTICLE_COUNT; i++) {
      const i3 = i * 3;

      const x = this.positions[i3];
      const y = this.positions[i3 + 1];
      const z = this.positions[i3 + 2];

      const flow = this.getFlowVector(x, y, z);

      this.velocities[i3] += flow.x * speed;
      this.velocities[i3 + 1] += flow.y * speed;
      this.velocities[i3 + 2] += flow.z * speed;

      for (const attractor of this.attractors) {
        const dx = attractor.position.x - x;
        const dy = attractor.position.y - y;
        const dz = attractor.position.z - z;
        const distSq = dx * dx + dy * dy + dz * dz;
        const dist = Math.sqrt(distSq);

        if (dist < attractor.radius && dist > 0.5) {
          const force = attractor.strength / (distSq + 1);
          this.velocities[i3] += (dx / dist) * force * deltaTime;
          this.velocities[i3 + 1] += (dy / dist) * force * deltaTime;
          this.velocities[i3 + 2] += (dz / dist) * force * deltaTime;
        }
      }

      this.velocities[i3] *= damping;
      this.velocities[i3 + 1] *= damping;
      this.velocities[i3 + 2] *= damping;

      this.positions[i3] += this.velocities[i3];
      this.positions[i3 + 1] += this.velocities[i3 + 1];
      this.positions[i3 + 2] += this.velocities[i3 + 2];

      if (this.positions[i3] > this.BOUNDS) this.positions[i3] = -this.BOUNDS;
      if (this.positions[i3] < -this.BOUNDS) this.positions[i3] = this.BOUNDS;
      if (this.positions[i3 + 1] > this.BOUNDS) this.positions[i3 + 1] = -this.BOUNDS;
      if (this.positions[i3 + 1] < -this.BOUNDS) this.positions[i3 + 1] = this.BOUNDS;
      if (this.positions[i3 + 2] > this.BOUNDS * 0.75) this.positions[i3 + 2] = -this.BOUNDS * 0.75;
      if (this.positions[i3 + 2] < -this.BOUNDS * 0.75) this.positions[i3 + 2] = this.BOUNDS * 0.75;
    }
  }

  addAttractor(position: THREE.Vector3, strength: number = 15, radius: number = 8): Attractor {
    const attractor: Attractor = { position: position.clone(), strength, radius };
    this.attractors.push(attractor);
    return attractor;
  }

  removeAttractor(attractor: Attractor): void {
    const idx = this.attractors.indexOf(attractor);
    if (idx !== -1) this.attractors.splice(idx, 1);
  }

  updateAttractorPosition(attractor: Attractor, position: THREE.Vector3): void {
    attractor.position.copy(position);
  }

  emitParticlesAt(position: THREE.Vector3, count: number = 50): void {
    if (!this.positions || !this.velocities || !this.colors) return;

    const startIdx = Math.floor(Math.random() * (this.PARTICLE_COUNT - count));
    const color = new THREE.Color().setHSL(this.params.colorHue, 0.9, 0.6);

    for (let i = startIdx; i < startIdx + count; i++) {
      const i3 = i * 3;
      this.positions[i3] = position.x + (Math.random() - 0.5) * 2;
      this.positions[i3 + 1] = position.y + (Math.random() - 0.5) * 2;
      this.positions[i3 + 2] = position.z + (Math.random() - 0.5) * 2;

      const angle = Math.random() * Math.PI * 2;
      const speed = 0.3 + Math.random() * 0.5;
      this.velocities[i3] = Math.cos(angle) * speed;
      this.velocities[i3 + 1] = Math.sin(angle) * speed;
      this.velocities[i3 + 2] = (Math.random() - 0.5) * speed * 0.5;

      this.colors[i3] = color.r;
      this.colors[i3 + 1] = color.g;
      this.colors[i3 + 2] = color.b;
    }

    if (this.geometry) {
      this.geometry.attributes.position.needsUpdate = true;
      this.geometry.attributes.color.needsUpdate = true;
    }
  }

  // Gradually update colors for smooth transitions
  private updateColorsGradual(): void {
    if (!this.colors || !this.geometry) return;

    const color = new THREE.Color();
    const saturation = 0.6 + this.params.intensity * 0.3;
    const lightness = 0.45 + this.params.intensity * 0.25;
    color.setHSL(this.params.colorHue, saturation, lightness);

    const updateCount = Math.floor(this.PARTICLE_COUNT * 0.2);
    const startIdx = Math.floor(Math.random() * (this.PARTICLE_COUNT - updateCount));

    for (let i = startIdx; i < startIdx + updateCount; i++) {
      const i3 = i * 3;
      this.colors[i3] += (color.r - this.colors[i3]) * 0.15;
      this.colors[i3 + 1] += (color.g - this.colors[i3 + 1]) * 0.15;
      this.colors[i3 + 2] += (color.b - this.colors[i3 + 2]) * 0.15;
    }

    this.geometry.attributes.color.needsUpdate = true;
  }

  getColorHue(): number {
    return this.params.colorHue;
  }

  // Audio-reactive methods
  setSpeed(value: number): void {
    this.params.baseSpeed = value;
  }

  setNoiseScale(value: number): void {
    this.params.noiseScale = value;
  }

  setNoiseSpeed(value: number): void {
    this.params.noiseSpeed = value;
  }

  // Called on audio events to boost energy
  pulse(intensity: number = 1.0): void {
    this.params.audioEnergy = Math.min(this.params.audioEnergy + intensity * 0.5, 1.5);
    this.params.intensity = Math.min(this.params.intensity + intensity * 0.4, 1.0);
  }

  // Cross-modal mapping: frequency → flow direction
  // Low frequencies (bass) shift the overall flow direction
  setFlowAngleFromFrequency(frequency: number): void {
    // Map frequency (60-200Hz for bass) to angle (0 to 2π)
    const normalizedFreq = Math.max(0, Math.min(1, (frequency - 60) / 140));
    this.params.targetFlowAngle = normalizedFreq * Math.PI * 2;
  }

  // Direct flow angle control
  setFlowAngle(angle: number): void {
    this.params.targetFlowAngle = angle;
  }

  setColorFromFrequency(frequency: number): void {
    const normalizedFreq = Math.max(0, Math.min(1, (frequency - 60) / 740));
    this.params.targetColorHue = 0.6 - normalizedFreq * 0.6;
  }

  // Boost intensity (for pad/lead layers)
  boostIntensity(amount: number): void {
    this.params.intensity = Math.min(this.params.intensity + amount, 1.0);
  }

  setColor(hue: number): void {
    if (!this.colors || !this.geometry || !this.isActive) return;

    const color = new THREE.Color();
    color.setHSL(hue, 0.7, 0.6);

    for (let i = 0; i < this.PARTICLE_COUNT; i++) {
      const i3 = i * 3;
      this.colors[i3] = color.r;
      this.colors[i3 + 1] = color.g;
      this.colors[i3 + 2] = color.b;
    }

    this.geometry.attributes.color.needsUpdate = true;
  }

  // Activate with color (called when audio starts)
  activate(hue: number = 0.35): void {
    this.isActive = true;
    this.setColor(hue);
  }

  deactivate(): void {
    this.isActive = false;
    this.resetPositions();
  }

  dispose(): void {
    if (this.geometry) {
      this.geometry.dispose();
    }
    if (this.material) {
      this.material.dispose();
    }
    if (this.points && this.scene) {
      this.scene.remove(this.points);
    }
  }
}

export const flowFieldSystem = new FlowFieldSystem();