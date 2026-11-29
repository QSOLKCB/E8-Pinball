// SPDX-License-Identifier: Apache-2.0
// Bounds precede traversal. Inspect descriptors before reading any caller-owned value.
export function integer(value, low, high, label) {
  if (!Number.isSafeInteger(value) || value < low || value > high) throw RangeError(label);
  return value;
}
export function record(value, required, optional = []) {
  if (!value || ![Object.prototype, null].includes(Object.getPrototypeOf(value))) throw TypeError('Expected a record');
  const keys = Reflect.ownKeys(value);
  if (keys.length > required.length + optional.length || required.some(key => !Object.hasOwn(value, key))) {
    throw TypeError('Missing or extra field');
  }
  for (const key of keys) {
    const field = Object.getOwnPropertyDescriptor(value, key);
    if ((!required.includes(key) && !optional.includes(key)) || !field.enumerable || !Object.hasOwn(field, 'value')) {
      throw TypeError('Unsupported record field');
    }
  }
}
export function list(value, low, high, label) {
  if (!Array.isArray(value) || Object.getPrototypeOf(value) !== Array.prototype) throw TypeError(label);
  integer(value.length, low, high, label);
  if (Reflect.ownKeys(value).length !== value.length + 1) throw TypeError(label);
  for (let i = 0; i < value.length; i++) {
    const field = Object.getOwnPropertyDescriptor(value, i);
    if (!field || !field.enumerable || !Object.hasOwn(field, 'value')) throw TypeError(label);
  }
}
export function identifier(value) {
  if (typeof value !== 'string' || !/^[a-z][a-z0-9-]{0,31}$/.test(value)) throw RangeError('Content identifier');
}
export function title(value) {
  if (typeof value !== 'string' || value.length < 1 || value.length > 64 || /[\u0000-\u001f\u007f]/.test(value)) throw RangeError('Display name');
}
export function freezeTree(value) {
  if (value && typeof value === 'object') {
    Object.values(value).forEach(freezeTree);
    Object.freeze(value);
  }
  return value;
}
