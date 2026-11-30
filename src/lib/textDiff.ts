import { createTwoFilesPatch } from 'diff';

export interface TextDiffOptions {
  ignoreTrimWhitespace: boolean;
  ignoreWhitespace: boolean;
  ignoreCase: boolean;
  ignoreBlankLines: boolean;
  ignoreLineEndings: boolean;
}

export function normalizeText(text: string, options: TextDiffOptions): string {
  let result = options.ignoreLineEndings ? text.replace(/\r\n?/g, '\n') : text;
  if (options.ignoreBlankLines) result = result.split('\n').filter((line) => line.trim().length > 0).join('\n');
  if (options.ignoreWhitespace) result = result.replace(/\s+/g, '');
  else if (options.ignoreTrimWhitespace) result = result.split('\n').map((line) => line.trim()).join('\n');
  if (options.ignoreCase) result = result.toLowerCase();
  return result;
}

export function createUnifiedPatch(original: string, modified: string, options: TextDiffOptions, filename = 'diff'): string {
  return createTwoFilesPatch(`${filename}-original`, `${filename}-modified`, normalizeText(original, options), normalizeText(modified, options), 'Original', 'Modified');
}

export function textStats(original: string, modified: string): { added: number; removed: number; changed: number } {
  const a = original.split('\n');
  const b = modified.split('\n');
  const max = Math.max(a.length, b.length);
  let added = 0; let removed = 0; let changed = 0;
  for (let i = 0; i < max; i++) {
    if (a[i] === undefined) added++;
    else if (b[i] === undefined) removed++;
    else if (a[i] !== b[i]) changed++;
  }
  return { added, removed, changed };
}
