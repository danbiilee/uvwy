import * as THREE from 'three';
import { flowFieldSystem } from './flow-field';

// Facade that wraps the Flow Field system
class ParticleSystem {
  init(scene: THREE.Scene): void {
    flowFieldSystem.init(scene);
  }

  update(deltaTime: number): void {
    flowFieldSystem.update(deltaTime);
  }

  // Audio-reactive methods
  setSpeed(value: number): void {
    flowFieldSystem.setSpeed(value);
  }

  setNoiseScale(value: number): void {
    flowFieldSystem.setNoiseScale(value);
  }

  setNoiseSpeed(value: number): void {
    flowFieldSystem.setNoiseSpeed(value);
  }

  setColor(hue: number): void {
    flowFieldSystem.setColor(hue);
  }

  // Pulse effect for audio events
  pulse(intensity: number = 1.0): void {
    flowFieldSystem.pulse(intensity);
  }

  // Cross-modal mapping methods
  setFlowAngleFromFrequency(frequency: number): void {
    flowFieldSystem.setFlowAngleFromFrequency(frequency);
  }

  setFlowAngle(angle: number): void {
    flowFieldSystem.setFlowAngle(angle);
  }

  setColorFromFrequency(frequency: number): void {
    flowFieldSystem.setColorFromFrequency(frequency);
  }

  boostIntensity(amount: number): void {
    flowFieldSystem.boostIntensity(amount);
  }

  // Activate/deactivate based on audio state
  activate(hue?: number): void {
    flowFieldSystem.activate(hue);
  }

  deactivate(): void {
    flowFieldSystem.deactivate();
  }

  // Legacy method - now uses pulse
  burst(
    _position?: THREE.Vector3,
    _count?: number,
    _color?: THREE.Color
  ): void {
    flowFieldSystem.pulse(1.5);
  }

  dispose(): void {
    flowFieldSystem.dispose();
  }
}

export const particleSystem = new ParticleSystem();
