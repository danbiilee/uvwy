declare module '@strudel/web' {
  export interface Hap {
    value: { s?: string; note?: string | number; [key: string]: unknown };
    context?: { 
      locations?: Array<{ 
        start: number | { offset: number }; 
        end: number | { offset: number } 
      }> 
    };
    hasOnset(): boolean;
    duration: number;
  }

  export type DefaultOutputFn = (
    hap: Hap,
    deadline: number,
    duration: number,
    cps: number,
    t: number
  ) => Promise<void>;

  export function initStrudel(options?: {
    prebake?: () => Promise<void>;
    miniAllStrings?: boolean;
    defaultOutput?: DefaultOutputFn;
    onToggle?: (started: boolean) => void;
    afterEval?: (data: { code: string; pattern: unknown; meta: unknown }) => void;
  }): Promise<StrudelRepl>;

  export function evaluate(code: string, autoplay?: boolean): Promise<unknown>;
  export function hush(): void;
  export function samples(url: string): Promise<void>;
  export function registerSynthSounds(): Promise<void>;
  export function webaudioOutput(
    hap: Hap,
    deadline: number,
    duration: number,
    cps: number,
    t: number
  ): Promise<void>;

  export interface StrudelRepl {
    scheduler: {
      now(): number;
      cps: number;
    };
    evaluate(code: string, autoplay?: boolean): Promise<unknown>;
    start(): void;
    stop(): void;
    pause(): void;
    toggle(): void;
    setPattern(pattern: unknown, autostart?: boolean): Promise<unknown>;
  }
}

declare module '@strudel/webaudio' {
  export function samples(url: string): Promise<void>;
  export function initAudioOnFirstClick(): void;
  export function registerSynthSounds(): Promise<void>;
  export function webaudioRepl(options?: Record<string, unknown>): unknown;
  export function webaudioOutput(
    hap: Hap,
    deadline: number,
    duration: number,
    cps: number,
    t: number
  ): Promise<void>;

  export interface HapLocationOffset {
    line: number;
    column: number;
    offset: number;
  }

  export interface HapLocation {
    start: number | HapLocationOffset;
    end: number | HapLocationOffset;
  }

  export interface HapContext {
    onTrigger?: (hap: Hap, time: number, cps: number, t: number) => void;
    dominantTrigger?: boolean;
    locations?: HapLocation[];
  }

  export interface Hap {
    value: HapValue;
    whole?: {
      begin: { valueOf(): number };
      end: { valueOf(): number };
    };
    part: {
      begin: { valueOf(): number };
      end: { valueOf(): number };
    };
    context: HapContext;
    hasOnset(): boolean;
    duration: number;
    ensureObjectValue(): void;
  }

  export interface HapValue {
    s?: string;
    note?: string | number;
    n?: number;
    gain?: number;
    [key: string]: unknown;
  }
}

declare module 'superdough' {
  export function getAudioContext(): AudioContext;
  export function setAudioContext(ctx: AudioContext | null): void;
  export function superdough(
    value: Record<string, unknown>,
    t: number,
    duration: number,
    cps: number,
    begin?: number
  ): Promise<void>;
  export function initAudio(options?: {
    maxPolyphony?: number;
    multiChannelOrbits?: boolean;
  }): Promise<void>;
  export function doughTrigger(
    hap: unknown,
    time: number,
    cps: number,
    t: number
  ): Promise<void>;
  export function registerWorklet(url: string): void;
  export function setLogger(logger: unknown): void;
  export function setSuperdoughAudioController(controller: unknown): void;
  export function resetGlobalEffects(): void;
  export function errorLogger(err: Error, context: string): void;
}

declare module '@strudel/core' {
  export interface Pattern {
    onTrigger(
      callback: (hap: unknown, time: number, cps: number, t: number) => void,
      priority?: number
    ): Pattern;
  }

  export function evalScope(...args: unknown[]): Promise<void>;
  export function setTime(fn: () => number): void;
}

declare module '@strudel/soundfonts' {
  export function registerSoundfonts(): Promise<void>;
}
