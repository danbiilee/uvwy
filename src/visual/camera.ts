import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

class CameraController {
  private camera: THREE.PerspectiveCamera | null = null;
  private controls: OrbitControls | null = null;
  private shakeIntensity = 0;
  private shakeDecay = 0.95;
  private basePosition = new THREE.Vector3();
  private autoRotateSpeed = 0.5;

  init(camera: THREE.Camera, domElement?: HTMLElement): void {
    if (!(camera instanceof THREE.PerspectiveCamera)) return;
    this.camera = camera;
    this.basePosition.copy(camera.position);

    if (domElement) {
      this.controls = new OrbitControls(camera, domElement);
      this.controls.enableDamping = true;
      this.controls.dampingFactor = 0.05;
      this.controls.enableZoom = true;
      this.controls.enablePan = true;
      this.controls.minDistance = 5;
      this.controls.maxDistance = 100;
      this.controls.target.set(0, 0, 0);
      this.controls.autoRotate = true;
      this.controls.autoRotateSpeed = this.autoRotateSpeed;
    }
  }

  update(_deltaTime: number): void {
    if (!this.camera) return;

    if (this.controls) {
      this.controls.update();
    }

    if (this.shakeIntensity > 0.01) {
      this.camera.position.x += (Math.random() - 0.5) * this.shakeIntensity;
      this.camera.position.y += (Math.random() - 0.5) * this.shakeIntensity;
      this.shakeIntensity *= this.shakeDecay;
    }
  }

  shake(intensity: number = 0.5): void {
    this.shakeIntensity = intensity;
  }

  getCamera(): THREE.PerspectiveCamera | null {
    return this.camera;
  }

  getControls(): OrbitControls | null {
    return this.controls;
  }

  setAutoRotate(enabled: boolean, speed?: number): void {
    if (!this.controls) return;
    this.controls.autoRotate = enabled;
    if (speed !== undefined) {
      this.controls.autoRotateSpeed = speed;
    }
  }

  dispose(): void {
    if (this.controls) {
      this.controls.dispose();
      this.controls = null;
    }
    this.camera = null;
  }
}

export const cameraController = new CameraController();