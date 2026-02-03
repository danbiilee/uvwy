import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { AfterimagePass } from 'three/examples/jsm/postprocessing/AfterimagePass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';

// Simple glitch shader
const GlitchShader = {
 uniforms: {
  tDiffuse: { value: null },
  time: { value: 0 },
  amount: { value: 0 },
  seed: { value: 0 },
 },
 vertexShader: `
  varying vec2 vUv;
  void main() {
   vUv = uv;
   gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
 `,
 fragmentShader: `
  uniform sampler2D tDiffuse;
  uniform float time;
  uniform float amount;
  uniform float seed;
  varying vec2 vUv;

  float random(vec2 co) {
   return fract(sin(dot(co.xy, vec2(12.9898, 78.233))) * 43758.5453);
  }

  void main() {
   vec2 uv = vUv;

   if (amount > 0.0) {
    // RGB shift
    float shift = amount * 0.02;
    vec4 r = texture2D(tDiffuse, uv + vec2(shift, 0.0));
    vec4 g = texture2D(tDiffuse, uv);
    vec4 b = texture2D(tDiffuse, uv - vec2(shift, 0.0));
    gl_FragColor = vec4(r.r, g.g, b.b, 1.0);

    // Scanline distortion
    float scanline = sin(uv.y * 800.0 + time * 10.0) * 0.5 + 0.5;
    if (random(vec2(time, uv.y)) < amount * 0.3) {
     uv.x += (random(vec2(time * seed, uv.y)) - 0.5) * amount * 0.1;
     gl_FragColor = texture2D(tDiffuse, uv);
    }
   } else {
    gl_FragColor = texture2D(tDiffuse, uv);
   }
  }
 `,
};

interface EffectsParams {
 bloomStrength: number;
 bloomThreshold: number;
 bloomRadius: number;
 afterimageDamp: number;
 glitchAmount: number;
}

class EffectsManager {
 private composer: EffectComposer | null = null;
 private bloomPass: UnrealBloomPass | null = null;
 private afterimagePass: AfterimagePass | null = null;
 private glitchPass: ShaderPass | null = null;

 private time = 0;
 private glitchTimeout: number | null = null;

 private params: EffectsParams = {
  bloomStrength: 0.8,
  bloomThreshold: 0.3,
  bloomRadius: 0.5,
  afterimageDamp: 0.85,
  glitchAmount: 0,
 };

 init(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.Camera
 ): void {
  this.composer = new EffectComposer(renderer);

  // Render pass
  const renderPass = new RenderPass(scene, camera);
  this.composer.addPass(renderPass);

  // Bloom pass
  const resolution = new THREE.Vector2(window.innerWidth, window.innerHeight);
  this.bloomPass = new UnrealBloomPass(
   resolution,
   this.params.bloomStrength,
   this.params.bloomRadius,
   this.params.bloomThreshold
  );
  this.composer.addPass(this.bloomPass);

  // Afterimage pass
  this.afterimagePass = new AfterimagePass(this.params.afterimageDamp);
  this.composer.addPass(this.afterimagePass);

  // Glitch pass (custom)
  this.glitchPass = new ShaderPass(GlitchShader);
  this.glitchPass.uniforms.amount.value = 0;
  this.composer.addPass(this.glitchPass);

  // Output pass
  const outputPass = new OutputPass();
  this.composer.addPass(outputPass);

  window.addEventListener('resize', this.handleResize.bind(this));
 }

 private handleResize(): void {
  if (!this.composer) return;
  this.composer.setSize(window.innerWidth, window.innerHeight);
 }

 update(deltaTime: number): void {
  this.time += deltaTime;

  if (this.glitchPass) {
   this.glitchPass.uniforms.time.value = this.time;

   // Decay glitch amount
   if (this.params.glitchAmount > 0.01) {
    this.params.glitchAmount *= 0.95;
    this.glitchPass.uniforms.amount.value = this.params.glitchAmount;
   } else {
    this.glitchPass.uniforms.amount.value = 0;
   }
  }
 }

 render(): void {
  if (!this.composer) return;
  this.composer.render();
 }

 // Audio-reactive methods
 setBloomStrength(value: number): void {
  if (this.bloomPass) {
   this.bloomPass.strength = value;
  }
 }

 setBloomThreshold(value: number): void {
  if (this.bloomPass) {
   this.bloomPass.threshold = value;
  }
 }

 setAfterimageDamp(value: number): void {
  if (this.afterimagePass) {
   this.afterimagePass.uniforms.damp.value = value;
  }
 }

 triggerGlitch(duration: number = 200, intensity: number = 1.0): void {
  if (!this.glitchPass) return;

  if (this.glitchTimeout) {
   clearTimeout(this.glitchTimeout);
  }

  this.params.glitchAmount = intensity;
  this.glitchPass.uniforms.amount.value = intensity;
  this.glitchPass.uniforms.seed.value = Math.random();

  this.glitchTimeout = window.setTimeout(() => {
   this.params.glitchAmount = 0;
  }, duration);
 }

 pulseBloom(intensity: number = 0.5): void {
  if (this.bloomPass) {
   const originalStrength = this.params.bloomStrength;
   this.bloomPass.strength = originalStrength + intensity;

   setTimeout(() => {
    if (this.bloomPass) {
     this.bloomPass.strength = originalStrength;
    }
   }, 100);
  }
 }

 flash(intensity: number = 2.0): void {
  if (!this.bloomPass) return;

  const originalStrength = this.params.bloomStrength;
  const originalThreshold = this.params.bloomThreshold;

  this.bloomPass.strength = intensity;
  this.bloomPass.threshold = 0;

  setTimeout(() => {
   if (this.bloomPass) {
    this.bloomPass.strength = originalStrength;
    this.bloomPass.threshold = originalThreshold;
   }
  }, 50);
 }

 // Cross-modal mapping: Afterimage for reverb/delay visualization
 // Higher damp = longer trails (for lead/pad with reverb)
 setAfterimageDampSmooth(targetDamp: number, duration: number = 200): void {
  if (!this.afterimagePass) return;

  const startDamp = this.afterimagePass.uniforms.damp.value;
  const startTime = performance.now();

  const animate = () => {
   const elapsed = performance.now() - startTime;
   const progress = Math.min(elapsed / duration, 1);

   // Ease out
   const eased = 1 - Math.pow(1 - progress, 3);
   const currentDamp = startDamp + (targetDamp - startDamp) * eased;

   if (this.afterimagePass) {
    this.afterimagePass.uniforms.damp.value = currentDamp;
   }

   if (progress < 1) {
    requestAnimationFrame(animate);
   }
  };

  animate();
 }

 // Boost afterimage temporarily (for reverb/delay sounds)
 boostAfterimage(intensity: number = 0.1, duration: number = 500): void {
  if (!this.afterimagePass) return;

  const originalDamp = this.params.afterimageDamp;
  const boostedDamp = Math.min(originalDamp + intensity, 0.98);

  this.afterimagePass.uniforms.damp.value = boostedDamp;

  setTimeout(() => {
   this.setAfterimageDampSmooth(originalDamp, 200);
  }, duration);
 }

 // Synchronized bloom pulse with decay
 pulseBloomWithDecay(intensity: number = 1.0, decayTime: number = 100): void {
  if (!this.bloomPass) return;

  const originalStrength = this.params.bloomStrength;
  const peakStrength = originalStrength + intensity;

  this.bloomPass.strength = peakStrength;

  const startTime = performance.now();
  const decay = () => {
   const elapsed = performance.now() - startTime;
   const progress = Math.min(elapsed / decayTime, 1);

   if (this.bloomPass) {
    // Exponential decay
    const decay = Math.pow(1 - progress, 2);
    this.bloomPass.strength = originalStrength + intensity * decay;
   }

   if (progress < 1) {
    requestAnimationFrame(decay);
   }
  };

  requestAnimationFrame(decay);
 }

 getComposer(): EffectComposer | null {
  return this.composer;
 }

 dispose(): void {
  window.removeEventListener('resize', this.handleResize.bind(this));

  if (this.glitchTimeout) {
   clearTimeout(this.glitchTimeout);
  }
  if (this.composer) {
   this.composer.dispose();
  }
 }
}

export const effectsManager = new EffectsManager();