export type JsonPrimitive = string | number | boolean | null;
export type JsonValue = JsonPrimitive | JsonValue[] | { [key: string]: JsonValue };

export type JsonChangeType = 'added' | 'removed' | 'changed';
export interface JsonChange {
  path: string;
  type: JsonChangeType;
  oldValue?: JsonValue;
  newValue?: JsonValue;
}

export interface JsonCompareOptions {
  sortKeys?: boolean;
  ignoreArrayOrder?: boolean;
  ignoreKeys?: string[];
}

export interface JsonValidation {
  valid: boolean;
  value?: JsonValue;
  error?: string;
  line?: number;
  column?: number;
}

export function validateJson(input: string): JsonValidation {
  try {
    return { valid: true, value: JSON.parse(input) as JsonValue };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Invalid JSON';
    const pos = /position\s+(\d+)/i.exec(message);
    if (pos) {
      const index = Number(pos[1]);
      const before = input.slice(0, index);
      const line = before.split('\n').length;
      const column = index - before.lastIndexOf('\n');
      return { valid: false, error: message, line, column };
    }
    const lineCol = /line\s+(\d+)\s+column\s+(\d+)/i.exec(message);
    if (lineCol) return { valid: false, error: message, line: Number(lineCol[1]), column: Number(lineCol[2]) };
    return { valid: false, error: message };
  }
}

export function sortKeysRecursive(value: JsonValue): JsonValue {
  if (Array.isArray(value)) return value.map(sortKeysRecursive);
  if (value !== null && typeof value === 'object') {
    const result: { [key: string]: JsonValue } = {};
    for (const key of Object.keys(value).sort((a, b) => a.localeCompare(b))) {
      result[key] = sortKeysRecursive(value[key]);
    }
    return result;
  }
  return value;
}

export function normalizeJson(value: JsonValue, options: JsonCompareOptions = {}): JsonValue {
  let next = sortKeysRecursive(value);
  const ignored = new Set(options.ignoreKeys ?? []);
  const removeIgnored = (item: JsonValue): JsonValue => {
    if (Array.isArray(item)) return item.map(removeIgnored);
    if (item !== null && typeof item === 'object') {
      const result: { [key: string]: JsonValue } = {};
      for (const [key, child] of Object.entries(item)) {
        if (!ignored.has(key)) result[key] = removeIgnored(child);
      }
      return result;
    }
    return item;
  };
  next = removeIgnored(next);
  if (options.ignoreArrayOrder) {
    const canonical = (item: JsonValue): JsonValue => {
      if (Array.isArray(item)) {
        const items = item.map(canonical);
        if (items.every((entry) => typeof entry !== 'object' || entry === null)) {
          return items.sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b))) as JsonValue;
        }
        return items;
      }
      if (item !== null && typeof item === 'object') {
        const result: { [key: string]: JsonValue } = {};
        for (const [key, child] of Object.entries(item)) result[key] = canonical(child);
        return result;
      }
      return item;
    };
    next = canonical(next);
  }
  return next;
}

function pathKey(path: string, key: string): string {
  return /^[A-Za-z_$][\w$]*$/.test(key) ? `${path}.${key}` : `${path}[${JSON.stringify(key)}]`;
}

function arrayItemPath(path: string, index: number): string { return `${path}[${index}]`; }

export function diffJson(oldValue: JsonValue, newValue: JsonValue, options: JsonCompareOptions = {}): JsonChange[] {
  const oldNormalized = normalizeJson(oldValue, options);
  const newNormalized = normalizeJson(newValue, options);
  const changes: JsonChange[] = [];
  const visit = (oldItem: JsonValue | undefined, newItem: JsonValue | undefined, path: string, oldSeen = false, newSeen = false): void => {
    if (oldSeen && newSeen) return;
    if (oldItem === undefined && newItem !== undefined) {
      changes.push({ path, type: 'added', newValue: newItem }); return;
    }
    if (oldItem !== undefined && newItem === undefined) {
      changes.push({ path, type: 'removed', oldValue: oldItem }); return;
    }
    if (oldItem === null || newItem === null || typeof oldItem !== 'object' || typeof newItem !== 'object') {
      if (JSON.stringify(oldItem) !== JSON.stringify(newItem)) changes.push({ path, type: 'changed', oldValue: oldItem, newValue: newItem });
      return;
    }
    if (Array.isArray(oldItem) || Array.isArray(newItem)) {
      if (Array.isArray(oldItem) && Array.isArray(newItem)) {
        const length = Math.max(oldItem.length, newItem.length);
        for (let i = 0; i < length; i++) visit(oldItem[i], newItem[i], arrayItemPath(path, i), oldItem[i] === undefined, newItem[i] === undefined);
        return;
      }
    }
    const oldObject = oldItem as { [key: string]: JsonValue };
    const newObject = newItem as { [key: string]: JsonValue };
    const keys = new Set([...Object.keys(oldObject), ...Object.keys(newObject)]);
    for (const key of keys) {
      visit(Object.prototype.hasOwnProperty.call(oldObject, key) ? oldObject[key] : undefined,
        Object.prototype.hasOwnProperty.call(newObject, key) ? newObject[key] : undefined,
        pathKey(path, key));
    }
  };
  visit(oldNormalized, newNormalized, '$');
  return changes;
}

export function parseAndDiff(oldText: string, newText: string, options: JsonCompareOptions = {}) {
  const original = validateJson(oldText);
  const modified = validateJson(newText);
  if (!original.valid || !modified.valid || original.value === undefined || modified.value === undefined) {
    return { changes: [] as JsonChange[], original, modified };
  }
  return { changes: diffJson(original.value, modified.value, options), original, modified };
}
