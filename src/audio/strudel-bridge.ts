import { dispatcher, EVENTS } from '../events/dispatcher';
import { store } from '../state/store';

// Drum sounds → percussion events
const SOUND_TO_EVENT: Record<string, string> = {
  bd: EVENTS.KICK,
  kick: EVENTS.KICK,
  '808bd': EVENTS.KICK,
  gabba: EVENTS.KICK,
  gabbaloud: EVENTS.KICK,
  gabbalouder: EVENTS.KICK,
  sd: EVENTS.SNARE,
  snare: EVENTS.SNARE,
  '808sd': EVENTS.SNARE,
  hh: EVENTS.HAT,
  hat: EVENTS.HAT,
  oh: EVENTS.HAT,
  ch: EVENTS.HAT,
  '808oh': EVENTS.HAT,
  cp: EVENTS.CLAP,
  clap: EVENTS.CLAP,
  stab: EVENTS.CLAP,
};

// Synth sounds → layered events (Cross-modal mapping)
const SYNTH_TO_EVENT: Record<string, string> = {
  // Bass layer (low frequency)
  square: EVENTS.BASS,
  supersquare: EVENTS.BASS,
  // Pad layer (mid-range)
  sawtooth: EVENTS.PAD,
  supersaw: EVENTS.PAD,
  saw: EVENTS.PAD,
  // Lead layer (high frequency)
  sine: EVENTS.LEAD,
  triangle: EVENTS.LEAD,
  // Sample layer
  alphabet: EVENTS.SAMPLE,
  speech: EVENTS.SAMPLE,
  voice: EVENTS.SAMPLE,
};

export interface TriggerData {
  sound?: string;
  note?: string | number;
  time: number;
  duration: number;
  frequency?: number;
  n?: number;
}

class StrudelBridge {
  private lastTriggerTime: Record<string, number> = {};
  private debounceMs = 10;

  handleTrigger(data: TriggerData): void {
    const { sound, note, time, frequency, n } = data;

    if (!sound) return;

    const soundLower = sound.toLowerCase();

    const eventName = this.mapSoundToEvent(soundLower) || this.mapSynthToEvent(soundLower);
    if (!eventName) return;

    const now = performance.now();
    const lastTime = this.lastTriggerTime[eventName] ?? 0;

    if (now - lastTime < this.debounceMs) return;

    this.lastTriggerTime[eventName] = now;

    const sampleIndex = this.extractSampleIndex(sound, n);

    dispatcher.emit(eventName, {
      time,
      sound,
      note,
      frequency: frequency || this.noteToFrequency(note),
      sampleIndex
    });

    this.processEventBindings(soundLower);
  }

  private extractSampleIndex(sound: string, n?: number): number | undefined {
    if (n !== undefined) return n;
    
    const match = sound.match(/:(\d+)$/);
    if (match) return parseInt(match[1], 10);
    
    return undefined;
  }

  private mapSoundToEvent(sound: string): string | null {
    for (const [key, event] of Object.entries(SOUND_TO_EVENT)) {
      if (sound.includes(key)) {
        return event;
      }
    }
    return null;
  }

  private mapSynthToEvent(sound: string): string | null {
    for (const [key, event] of Object.entries(SYNTH_TO_EVENT)) {
      if (sound.includes(key)) {
        return event;
      }
    }
    return null;
  }

  // Convert note name to approximate frequency for Cross-modal mapping
  private noteToFrequency(note: string | number | undefined): number | undefined {
    if (note === undefined) return undefined;

    if (typeof note === 'number') return note;

    // Parse note like "c2", "e4", etc.
    const match = note.match(/^([a-g]#?)(\d+)$/i);
    if (!match) return undefined;

    const noteNames: Record<string, number> = {
      'c': 0, 'c#': 1, 'd': 2, 'd#': 3, 'e': 4, 'f': 5,
      'f#': 6, 'g': 7, 'g#': 8, 'a': 9, 'a#': 10, 'b': 11
    };

    const noteName = match[1].toLowerCase();
    const octave = parseInt(match[2], 10);
    const semitone = noteNames[noteName];

    if (semitone === undefined) return undefined;

    // A4 = 440Hz, calculate frequency
    const midiNote = (octave + 1) * 12 + semitone;
    return 440 * Math.pow(2, (midiNote - 69) / 12);
  }

  private processEventBindings(trigger: string): void {
    const state = store.getState();

    const triggerLower = trigger.toLowerCase();

    for (const binding of state.events) {
      const bindingTrigger = binding.trigger.toLowerCase();

      if (
        bindingTrigger === triggerLower ||
        (SOUND_TO_EVENT[bindingTrigger] &&
          this.mapSoundToEvent(triggerLower) === SOUND_TO_EVENT[bindingTrigger])
      ) {
        dispatcher.emit(binding.action, binding.params);
      }
    }
  }

  clear(): void {
    this.lastTriggerTime = {};
  }
}

export const strudelBridge = new StrudelBridge();
