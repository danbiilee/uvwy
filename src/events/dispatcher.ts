type EventCallback = (data?: unknown) => void;

class EventDispatcher {
  private listeners: Map<string, Set<EventCallback>> = new Map();

  on(event: string, callback: EventCallback): () => void {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, new Set());
    }
    this.listeners.get(event)!.add(callback);

    return () => {
      this.listeners.get(event)?.delete(callback);
    };
  }

  emit(event: string, data?: unknown): void {
    const callbacks = this.listeners.get(event);
    if (callbacks) {
      for (const callback of callbacks) {
        try {
          callback(data);
        } catch (e) {
          console.error(`Error in event handler for "${event}":`, e);
        }
      }
    }
  }

  off(event: string, callback?: EventCallback): void {
    if (callback) {
      this.listeners.get(event)?.delete(callback);
    } else {
      this.listeners.delete(event);
    }
  }

  clear(): void {
    this.listeners.clear();
  }
}

export const dispatcher = new EventDispatcher();

export const EVENTS = {
  STEP: 'step',
  KICK: 'kick',
  SNARE: 'snare',
  HAT: 'hat',
  CLAP: 'clap',
  SYNTH: 'synth',
  // New layered events for Cross-modal mapping
  BASS: 'bass',       // Low frequency synth (square, sawtooth low)
  PAD: 'pad',         // Mid-range pads (sawtooth)
  LEAD: 'lead',       // High frequency melody (sine, triangle)
  SAMPLE: 'sample',   // Vocal/alphabet samples
  BURST: 'burst',
  GLITCH: 'glitch',
  SHAKE: 'shake',
  FLASH: 'flash',
  STATE_CHANGE: 'state_change',
  CODE_EVAL: 'code_eval',
  STRUDEL_HIGHLIGHT: 'strudel_highlight',
} as const;

export interface StrudelHighlightData {
  from: number;
  to: number;
  durationSec: number;
}
