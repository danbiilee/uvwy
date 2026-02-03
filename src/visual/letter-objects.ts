import * as THREE from 'three';
import { TextGeometry } from 'three/examples/jsm/geometries/TextGeometry.js';
import { FontLoader, Font } from 'three/examples/jsm/loaders/FontLoader.js';
import { cameraController } from './camera';
import { flowFieldSystem } from './flow-field';

interface Attractor {
  position: THREE.Vector3;
  strength: number;
  radius: number;
}

interface ActiveLetter {
  mesh: THREE.Mesh;
  velocity: THREE.Vector3;
  rotationSpeed: THREE.Vector3;
  isDragging: boolean;
  attractor: Attractor | null;
}

class LetterObjects {
  private scene: THREE.Scene | null = null;
  private camera: THREE.Camera | null = null;
  private domElement: HTMLElement | null = null;
  private font: Font | null = null;
  private activeLetters: ActiveLetter[] = [];
  private fontLoaded = false;

  private raycaster = new THREE.Raycaster();
  private mouse = new THREE.Vector2();
  private dragPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  private dragOffset = new THREE.Vector3();
  private selectedLetter: ActiveLetter | null = null;

  private onMouseDown = this.handleMouseDown.bind(this);
  private onMouseMove = this.handleMouseMove.bind(this);
  private onMouseUp = this.handleMouseUp.bind(this);

  async init(scene: THREE.Scene, camera?: THREE.Camera, domElement?: HTMLElement): Promise<void> {
    this.scene = scene;
    this.camera = camera ?? null;
    this.domElement = domElement ?? null;
    await this.loadFont();
    this.setupMouseEvents();
  }

  private setupMouseEvents(): void {
    if (!this.domElement) return;
    this.domElement.addEventListener('mousedown', this.onMouseDown);
    this.domElement.addEventListener('mousemove', this.onMouseMove);
    this.domElement.addEventListener('mouseup', this.onMouseUp);
  }

  private async loadFont(): Promise<void> {
    const loader = new FontLoader();
    
    try {
      this.font = await new Promise((resolve, reject) => {
        loader.load(
          'https://threejs.org/examples/fonts/helvetiker_bold.typeface.json',
          (font) => resolve(font),
          undefined,
          (error) => reject(error)
        );
      });
      this.fontLoaded = true;
    } catch (error) {
      console.warn('[LetterObjects] Font load failed, using fallback boxes');
      this.fontLoaded = false;
    }
  }

  spawn(letterIndex: number): void {
    if (!this.scene) return;

    const letter = String.fromCharCode(65 + (letterIndex % 26));
    const mesh = this.createLetterMesh(letter);
    
    const spawnRadius = 30;
    mesh.position.set(
      (Math.random() - 0.5) * spawnRadius,
      (Math.random() - 0.5) * spawnRadius,
      (Math.random() - 0.5) * spawnRadius * 0.5
    );

    mesh.rotation.set(
      Math.random() * Math.PI * 2,
      Math.random() * Math.PI * 2,
      Math.random() * Math.PI * 2
    );

    this.scene.add(mesh);

    const attractor = flowFieldSystem.addAttractor(mesh.position, 12, 6);
    flowFieldSystem.emitParticlesAt(mesh.position, 40);

    this.activeLetters.push({
      mesh,
      velocity: new THREE.Vector3(
        (Math.random() - 0.5) * 0.015,
        (Math.random() - 0.5) * 0.015,
        (Math.random() - 0.5) * 0.008
      ),
      rotationSpeed: new THREE.Vector3(
        (Math.random() - 0.5) * 0.01,
        (Math.random() - 0.5) * 0.01,
        (Math.random() - 0.5) * 0.01
      ),
      isDragging: false,
      attractor,
    });
  }

  private handleMouseDown(event: MouseEvent): void {
    if (!this.camera || !this.domElement) return;

    const rect = this.domElement.getBoundingClientRect();
    this.mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    this.mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(this.mouse, this.camera);

    const meshes = this.activeLetters.map(l => l.mesh);
    const intersects = this.raycaster.intersectObjects(meshes);

    if (intersects.length > 0) {
      const hitMesh = intersects[0].object as THREE.Mesh;
      const letter = this.activeLetters.find(l => l.mesh === hitMesh);
      
      if (letter) {
        this.selectedLetter = letter;
        letter.isDragging = true;
        
        const controls = cameraController.getControls();
        if (controls) controls.enabled = false;
        
        this.dragPlane.setFromNormalAndCoplanarPoint(
          this.camera.getWorldDirection(new THREE.Vector3()).negate(),
          hitMesh.position
        );
        
        const intersection = new THREE.Vector3();
        this.raycaster.ray.intersectPlane(this.dragPlane, intersection);
        this.dragOffset.copy(hitMesh.position).sub(intersection);
      }
    }
  }

  private handleMouseMove(event: MouseEvent): void {
    if (!this.selectedLetter || !this.camera || !this.domElement) return;

    const rect = this.domElement.getBoundingClientRect();
    this.mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    this.mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(this.mouse, this.camera);

    const intersection = new THREE.Vector3();
    if (this.raycaster.ray.intersectPlane(this.dragPlane, intersection)) {
      this.selectedLetter.mesh.position.copy(intersection.add(this.dragOffset));
      this.selectedLetter.velocity.set(0, 0, 0);
    }
  }

  private handleMouseUp(): void {
    if (this.selectedLetter) {
      this.selectedLetter.isDragging = false;
      this.selectedLetter = null;
      
      const controls = cameraController.getControls();
      if (controls) controls.enabled = true;
    }
  }

  private createLetterMesh(letter: string): THREE.Mesh {
    let geometry: THREE.BufferGeometry;

    if (this.fontLoaded && this.font) {
      geometry = new TextGeometry(letter, {
        font: this.font,
        size: 1.8,
        depth: 0.4,
        curveSegments: 4,
        bevelEnabled: true,
        bevelThickness: 0.06,
        bevelSize: 0.04,
        bevelSegments: 2,
      });
      geometry.center();
    } else {
      geometry = new THREE.BoxGeometry(1.5, 1.8, 0.4);
    }

    const hue = Math.random();
    const material = new THREE.MeshStandardMaterial({
      color: new THREE.Color().setHSL(hue, 0.8, 0.6),
      emissive: new THREE.Color().setHSL(hue, 0.9, 0.3),
      emissiveIntensity: 0.5,
      metalness: 0.3,
      roughness: 0.4,
      transparent: true,
      opacity: 1,
    });

    return new THREE.Mesh(geometry, material);
  }

  update(_deltaTime: number): void {
    for (const item of this.activeLetters) {
      if (!item.isDragging) {
        item.mesh.position.add(item.velocity);
        item.mesh.rotation.x += item.rotationSpeed.x;
        item.mesh.rotation.y += item.rotationSpeed.y;
        item.mesh.rotation.z += item.rotationSpeed.z;
      }

      if (item.attractor) {
        flowFieldSystem.updateAttractorPosition(item.attractor, item.mesh.position);
      }
    }

    this.syncColorsWithParticles();
  }

  private syncColorsWithParticles(): void {
    const hue = flowFieldSystem.getColorHue();
    
    for (const item of this.activeLetters) {
      const material = item.mesh.material as THREE.MeshStandardMaterial;
      material.color.setHSL(hue, 0.8, 0.6);
      material.emissive.setHSL(hue, 0.9, 0.3);
    }
  }

  clear(): void {
    for (const item of this.activeLetters) {
      if (item.attractor) {
        flowFieldSystem.removeAttractor(item.attractor);
      }
      if (this.scene) {
        this.scene.remove(item.mesh);
      }
      item.mesh.geometry.dispose();
      (item.mesh.material as THREE.Material).dispose();
    }
    this.activeLetters = [];
  }

  dispose(): void {
    if (this.domElement) {
      this.domElement.removeEventListener('mousedown', this.onMouseDown);
      this.domElement.removeEventListener('mousemove', this.onMouseMove);
      this.domElement.removeEventListener('mouseup', this.onMouseUp);
    }
    this.clear();
  }
}

export const letterObjects = new LetterObjects();
