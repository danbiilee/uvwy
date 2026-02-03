import { strudelEngine } from './audio/strudel-engine';
import { visualScene } from './visual/scene';
import { particleSystem } from './visual/particles';
import { effectsManager } from './visual/effects';
import { cameraController } from './visual/camera';
import { letterObjects } from './visual/letter-objects';
import { createEditor, evaluateCode } from './editor/setup';
import { editorOverlay } from './editor/overlay';
import { store } from './state/store';
import { dispatcher, EVENTS } from './events/dispatcher';

class App {
  private animationId: number | null = null;
  private lastTime = 0;
  private audioInitialized = false;
  private playBtn: HTMLButtonElement | null = null;

  async init(): Promise<void> {
    await this.initVisuals();
    this.setupPlayButton();
    this.setupVolumeControl();
    this.setupKeyboardShortcuts();
    this.animate(0);
  }

  private async initVisuals(): Promise<void> {
    const canvas = document.getElementById('canvas') as HTMLCanvasElement;
    visualScene.init(canvas);

    const scene = visualScene.getScene();
    const renderer = visualScene.getRenderer();
    const camera = visualScene.getCamera();
    
    if (scene) {
      particleSystem.init(scene);
      await letterObjects.init(scene, camera ?? undefined, canvas);
    }

    if (renderer && scene && camera) {
      effectsManager.init(renderer, scene, camera);
      cameraController.init(camera, renderer.domElement);
    }

    const editorContainer = document.getElementById('editor-container');
    const editorElement = document.getElementById('editor');
    if (editorContainer && editorElement) {
      editorOverlay.init(editorContainer);
      createEditor(editorElement, { vimMode: false });
    }

    this.setupEventBindings();
    this.setupStateListeners();
  }

  private setupPlayButton(): void {
    this.playBtn = document.getElementById('play-btn') as HTMLButtonElement;
    if (this.playBtn) {
      this.playBtn.addEventListener('click', () => this.togglePlay());
    }
  }

  private setupVolumeControl(): void {
    const volumeSlider = document.getElementById('volume-slider') as HTMLInputElement;
    if (volumeSlider) {
      volumeSlider.addEventListener('input', () => {
        strudelEngine.setVolume(Number(volumeSlider.value));
      });
      strudelEngine.setVolume(Number(volumeSlider.value));
    }
  }

  private setupKeyboardShortcuts(): void {
    document.addEventListener('keydown', (e) => {
      if (e.code === 'Space' && !this.isEditorFocused()) {
        e.preventDefault();
        this.togglePlay();
      }


    });
  }

  private isEditorFocused(): boolean {
    const active = document.activeElement;
    return active?.closest('.cm-editor') !== null;
  }

  private async togglePlay(): Promise<void> {
    if (!this.audioInitialized) {
      await this.initAudio();
      await evaluateCode();
      this.updatePlayButtonState();
      return;
    }

    if (strudelEngine.getPlaying()) {
      strudelEngine.stop();
    } else {
      await evaluateCode();
    }
    this.updatePlayButtonState();
  }

  private async initAudio(): Promise<void> {
    try {
      await strudelEngine.init();
      this.audioInitialized = true;
    } catch (error) {
      console.error('[App] initAudio error:', error);
    }
  }

  private updatePlayButtonState(): void {
    const isPlaying = strudelEngine.getPlaying();
    if (this.playBtn) {
      this.playBtn.classList.toggle('playing', isPlaying);
    }
    store.setState({ isPlaying });
  }

  private setupEventBindings(): void {
    // ═══════════════════════════════════════════════════════════════
    // DRUM LAYER - Percussion events
    // ═══════════════════════════════════════════════════════════════

    dispatcher.on(EVENTS.KICK, () => {
      effectsManager.pulseBloomWithDecay(1.8, 150);
      particleSystem.setSpeed(4.0);
      particleSystem.pulse(1.5);
      setTimeout(() => particleSystem.setSpeed(1.0), 100);
    });

    dispatcher.on(EVENTS.SNARE, () => {
      effectsManager.triggerGlitch(120, 1.0);
      cameraController.shake(0.35);
    });

    dispatcher.on(EVENTS.HAT, () => {
      particleSystem.setNoiseSpeed(1.5);
      particleSystem.pulse(0.4);
      setTimeout(() => particleSystem.setNoiseSpeed(0.3), 50);
    });

    dispatcher.on(EVENTS.CLAP, () => {
      effectsManager.flash(2.0);
      cameraController.shake(0.25);
    });

    // ═══════════════════════════════════════════════════════════════
    // SYNTH LAYERS - Cross-modal mapping
    // ═══════════════════════════════════════════════════════════════

    // BASS layer (square, sawtooth low) - Flow direction control
    dispatcher.on(EVENTS.BASS, (data: unknown) => {
      const params = data as { frequency?: number } | undefined;
      const freq = params?.frequency ?? 80;

      // Bass frequency → flow field direction
      particleSystem.setFlowAngleFromFrequency(freq);
      // Subtle color shift towards warmer tones
      particleSystem.setColorFromFrequency(freq);
      // Energy pulse
      particleSystem.pulse(0.6);
      // Bloom responds to bass
      effectsManager.pulseBloomWithDecay(0.4, 200);
    });

    // PAD layer (sawtooth mid) - Color and intensity
    dispatcher.on(EVENTS.PAD, (data: unknown) => {
      const params = data as { frequency?: number } | undefined;
      const freq = params?.frequency ?? 400;

      // Pad frequency → color hue (warmer for higher)
      particleSystem.setColorFromFrequency(freq);
      // Boost overall intensity
      particleSystem.boostIntensity(0.4);
      particleSystem.pulse(0.5);
      // Smooth bloom increase
      effectsManager.pulseBloomWithDecay(0.3, 300);
    });

    // LEAD layer (sine, triangle) - Afterimage trails
    dispatcher.on(EVENTS.LEAD, (data: unknown) => {
      const params = data as { frequency?: number } | undefined;
      const freq = params?.frequency ?? 800;

      // High frequency melody → color shift to red/magenta
      particleSystem.setColorFromFrequency(freq);
      // Boost intensity for prominence
      particleSystem.boostIntensity(0.6);
      particleSystem.pulse(0.4);
      // Afterimage for reverb/delay visualization
      effectsManager.boostAfterimage(0.08, 400);
    });

    dispatcher.on(EVENTS.SAMPLE, (data: unknown) => {
      const params = data as { sampleIndex?: number } | undefined;
      const sampleIndex = params?.sampleIndex;

      if (sampleIndex !== undefined) {
        letterObjects.spawn(sampleIndex);
      }

      effectsManager.triggerGlitch(80, 0.6);
      effectsManager.boostAfterimage(0.1, 600);
    });

    // ═══════════════════════════════════════════════════════════════
    // MANUAL EVENTS (from PAL DSL)
    // ═══════════════════════════════════════════════════════════════

    dispatcher.on('burst', (data: unknown) => {
      const params = data as { particles?: number } | undefined;
      const count = params?.particles ?? 30;
      particleSystem.burst(undefined, count);
    });

    dispatcher.on('glitch', (data: unknown) => {
      const params = data as { duration?: number; intensity?: number } | undefined;
      const duration = params?.duration ?? 200;
      const intensity = params?.intensity ?? 1.0;
      effectsManager.triggerGlitch(duration, intensity);
    });

    dispatcher.on('shake', (data: unknown) => {
      const params = data as { amount?: number } | undefined;
      const amount = params?.amount ?? 0.3;
      cameraController.shake(amount);
    });

    dispatcher.on('flash', (data: unknown) => {
      const params = data as { intensity?: number } | undefined;
      const intensity = params?.intensity ?? 2.0;
      effectsManager.flash(intensity);
    });
  }

  private setupStateListeners(): void {
    store.subscribe((state, prevState) => {
      if (state.isPlaying !== prevState.isPlaying) {
        this.updatePlayButtonState();
      }
    });
  }

  private animate(currentTime: number): void {
    this.animationId = requestAnimationFrame(this.animate.bind(this));

    const deltaTime = (currentTime - this.lastTime) / 1000;
    this.lastTime = currentTime;

    const safeDelta = Math.min(Math.max(deltaTime, 0), 0.5);

    cameraController.update(safeDelta);
    particleSystem.update(safeDelta);
    letterObjects.update(safeDelta);
    visualScene.update(safeDelta);
    effectsManager.update(safeDelta);

    effectsManager.render();
  }

  dispose(): void {
    if (this.animationId) {
      cancelAnimationFrame(this.animationId);
    }

    strudelEngine.dispose();
    particleSystem.dispose();
    letterObjects.dispose();
    effectsManager.dispose();
    cameraController.dispose();
    visualScene.dispose();

    dispatcher.clear();
  }
}

const app = new App();
app.init().catch(console.error);

if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    app.dispose();
  });
}
