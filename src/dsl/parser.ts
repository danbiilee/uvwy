import { tokenize } from './lexer';
import type { AppState, ParsedCommand, VizParams } from './types';
import { DEFAULT_STATE } from './types';

export function parse(input: string, currentState?: Partial<AppState>): AppState {
  const commands = tokenize(input);

  const initialState: AppState = {
    ...DEFAULT_STATE,
    ...currentState,
    events: [],
    viz: { ...DEFAULT_STATE.viz },
    camera: { ...DEFAULT_STATE.camera },
  };

  return commands.reduce((state, cmd) => {
    try {
      return applyCommand(state, cmd);
    } catch (e) {
      console.warn(`Parse error at line ${cmd.line}: ${e}`);
      return state;
    }
  }, initialState);
}

function applyCommand(state: AppState, cmd: ParsedCommand): AppState {
  switch (cmd.type) {
    case 'viz':
      return handleViz(state, cmd);
    case 'on':
      return handleEvent(state, cmd);
    case 'cam':
      return handleCamera(state, cmd);
    case 'comment':
    case 'unknown':
      return state;
    default:
      return state;
  }
}

function handleViz(state: AppState, cmd: ParsedCommand): AppState {
  const vizKeys: (keyof VizParams)[] = ['spin', 'bloom', 'hue', 'shake', 'zoom'];
  let viz = { ...state.viz };

  for (const [key, value] of Object.entries(cmd.params)) {
    const num = parseFloat(value);
    if (!isNaN(num) && vizKeys.includes(key as keyof VizParams)) {
      viz = { ...viz, [key]: num };
    }
  }

  return { ...state, viz };
}

function handleEvent(state: AppState, cmd: ParsedCommand): AppState {
  if (cmd.args.length < 2) return state;

  const trigger = cmd.args[0];
  const action = cmd.args[1];
  const params: Record<string, number> = {};

  for (const [key, value] of Object.entries(cmd.params)) {
    params[key] = parseFloat(value) || 0;
  }

  return {
    ...state,
    events: [...state.events, { trigger, action, params }],
  };
}

function handleCamera(state: AppState, cmd: ParsedCommand): AppState {
  const mode = cmd.args[0];
  let camera = { ...state.camera };

  if (mode === 'orbit' || mode === 'static') {
    camera = { ...camera, mode };
  }

  if (cmd.params.speed) {
    const speed = parseFloat(cmd.params.speed);
    if (!isNaN(speed)) {
      camera = { ...camera, speed };
    }
  }
  if (cmd.params.on) {
    camera = { ...camera, shakeOn: cmd.params.on };
  }
  if (cmd.params.amount) {
    const shakeAmount = parseFloat(cmd.params.amount);
    if (!isNaN(shakeAmount)) {
      camera = { ...camera, shakeAmount };
    }
  }

  return { ...state, camera };
}

export { tokenize };
