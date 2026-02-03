export interface SplitCode {
  palCode: string;
  strudelCode: string;
}

const DELIMITER = '---';

const PAL_KEYWORDS = /^(viz|on|cam|bpm|pat|syn|load)\s/m;

export function splitCode(input: string): SplitCode {
  const delimiterIndex = input.indexOf(DELIMITER);

  if (delimiterIndex === -1) {
    const hasPalCode = PAL_KEYWORDS.test(input);
    return {
      palCode: hasPalCode ? input.trim() : '',
      strudelCode: hasPalCode ? '' : input.trim(),
    };
  }

  const palPart = input.substring(0, delimiterIndex);
  const strudelPart = input.substring(delimiterIndex + DELIMITER.length);

  return {
    palCode: palPart.trim(),
    strudelCode: strudelPart.trim(),
  };
}

export function joinCode(palCode: string, strudelCode: string): string {
  if (!strudelCode) {
    return palCode;
  }

  if (!palCode) {
    return `${DELIMITER}\n\n${strudelCode}`;
  }

  return `${palCode}\n\n${DELIMITER}\n\n${strudelCode}`;
}
