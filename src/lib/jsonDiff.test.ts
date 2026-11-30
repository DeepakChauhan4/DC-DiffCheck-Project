import { describe, expect, it } from 'vitest';
import { diffJson, normalizeJson, sortKeysRecursive, validateJson } from './jsonDiff';

describe('jsonDiff', () => {
  it('sorts keys recursively', () => {
    expect(JSON.stringify(sortKeysRecursive({ z: { b: 1, a: 2 }, a: 0 }))).toBe('{"a":0,"z":{"a":2,"b":1}}');
  });
  it('ignores selected keys', () => {
    expect(diffJson({ id: 1, name: 'A' }, { id: 2, name: 'A' }, { ignoreKeys: ['id'] })).toEqual([]);
  });
  it('ignores array order', () => {
    expect(diffJson({ tags: ['b', 'a'] }, { tags: ['a', 'b'] }, { ignoreArrayOrder: true })).toEqual([]);
  });
  it('reports nested paths', () => {
    expect(diffJson({ user: { address: [{ city: 'Old' }] } }, { user: { address: [{ city: 'New' }] } })[0]).toMatchObject({ path: '$.user.address[0].city', type: 'changed', oldValue: 'Old', newValue: 'New' });
  });
  it('reports invalid JSON with details', () => {
    const result = validateJson('{"a":}');
    expect(result.valid).toBe(false);
    expect(result.error).toBeTruthy();
  });
  it('normalizes sorted keys', () => {
    expect(normalizeJson({ b: 1, a: 2 }, { sortKeys: true })).toEqual({ a: 2, b: 1 });
  });
});
