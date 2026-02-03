import { 
  initStrudel, 
  evaluate as strudelEvaluate, 
  hush, 
  webaudioOutput,
  samples,
  registerSynthSounds,
  type Hap 
} from '@strudel/web';
import { strudelBridge } from './strudel-bridge';
import { dispatcher, EVENTS } from '../events/dispatcher';

class StrudelEngine {
  private initialized = false;
  private playing = false;
  private strudelCodeOffset = 0;
  private masterGain = 0.5;

  async init(): Promise<void> {
    if (this.initialized) return;

    const self = this;

    await initStrudel({
      prebake: async () => {
        await registerSynthSounds();
        await samples('github:tidalcycles/dirt-samples');
      },
      defaultOutput: async (
        hap: Hap,
        deadline: number,
        duration: number,
        cps: number,
        t: number
      ) => {
        const originalGain = (hap.value.gain as number | undefined) ?? 1;
        hap.value.gain = originalGain * self.masterGain;
        await webaudioOutput(hap, deadline, duration, cps, t);

        // Skip events with negative deadline (past events triggered on initial evaluation)
        if (deadline < 0.01) return;

        if (hap.hasOnset()) {
          const sound = hap.value.s ?? hap.value.note?.toString();
          if (sound) {
            strudelBridge.handleTrigger({
              sound,
              note: hap.value.note,
              time: t,
              duration,
              n: hap.value.n as number | undefined,
            });
          }

          const locations = hap.context?.locations;
          if (locations && locations.length > 0) {
            for (const loc of locations) {
              const start = typeof loc.start === 'number' ? loc.start : loc.start.offset;
              const end = typeof loc.end === 'number' ? loc.end : loc.end.offset;
              dispatcher.emit(EVENTS.STRUDEL_HIGHLIGHT, {
                from: this.strudelCodeOffset + start,
                to: this.strudelCodeOffset + end,
                durationSec: duration,
              });
            }
          }
        }
      },
    });

    this.initialized = true;
  }

  async evaluate(code: string): Promise<void> {
    if (!this.initialized) {
      throw new Error('StrudelEngine not initialized. Call init() first.');
    }

    try {
      hush();
      await strudelEvaluate(code, true);
      this.playing = true;
    } catch (error) {
      throw error;
    }
  }

  stop(): void {
    hush();
    this.playing = false;
    strudelBridge.clear();
  }

  getPlaying(): boolean {
    return this.playing;
  }

  isReady(): boolean {
    return this.initialized;
  }

  setStrudelCodeOffset(offset: number): void {
    this.strudelCodeOffset = offset;
  }

  getStrudelCodeOffset(): number {
    return this.strudelCodeOffset;
  }

  setVolume(sliderValue: number): void {
    this.masterGain = Math.max(0, Math.min(1, sliderValue / 100));
  }

  dispose(): void {
    this.stop();
    this.initialized = false;
  }
}

export const strudelEngine = new StrudelEngine();
