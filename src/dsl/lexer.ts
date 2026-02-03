import type { ParsedCommand, CommandType } from './types';

const COMMANDS: CommandType[] = ['viz', 'on', 'cam'];

export function tokenize(input: string): ParsedCommand[] {
  const lines = input.split('\n');
  const commands: ParsedCommand[] = [];

  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    const trimmed = raw.trim();

    if (!trimmed || trimmed.startsWith('#')) {
      if (trimmed.startsWith('#')) {
        commands.push({
          type: 'comment',
          args: [trimmed.slice(1).trim()],
          params: {},
          raw,
          line: i,
        });
      }
      continue;
    }

    const tokens = trimmed.split(/\s+/);
    const cmd = tokens[0].toLowerCase();
    const rest = tokens.slice(1);

    const args: string[] = [];
    const params: Record<string, string> = {};

    for (const token of rest) {
      if (token.includes('=')) {
        const [key, value] = token.split('=');
        params[key] = value;
      } else {
        args.push(token);
      }
    }

    const type: CommandType = COMMANDS.includes(cmd as CommandType)
      ? (cmd as CommandType)
      : 'unknown';

    commands.push({
      type,
      args,
      params,
      raw,
      line: i,
    });
  }

  return commands;
}
