export interface VizParams {
  spin: number;
  bloom: number;
  hue: number;
  shake: number;
  zoom: number;
}

export interface EventBinding {
  trigger: string;
  action: string;
  params: Record<string, number>;
}

export interface CameraConfig {
  mode: 'orbit' | 'static';
  speed: number;
  shakeOn: string | null;
  shakeAmount: number;
}

export interface AppState {
  viz: VizParams;
  events: EventBinding[];
  camera: CameraConfig;
  isPlaying: boolean;
}

export const DEFAULT_STATE: AppState = {
  viz: {
    spin: 0.1,
    bloom: 0.5,
    hue: 0,
    shake: 0,
    zoom: 1,
  },
  events: [],
  camera: {
    mode: 'orbit',
    speed: 0.2,
    shakeOn: null,
    shakeAmount: 0.1,
  },
  isPlaying: false,
};

export type CommandType = 'viz' | 'on' | 'cam' | 'comment' | 'unknown';

export interface ParsedCommand {
  type: CommandType;
  args: string[];
  params: Record<string, string>;
  raw: string;
  line: number;
}
