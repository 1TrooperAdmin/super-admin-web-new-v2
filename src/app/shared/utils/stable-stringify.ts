export function stableStringify(value: any): string {
  return JSON.stringify(sortKeys(value));
}

function sortKeys(value: any): any {
  if (Array.isArray(value)) return value.map(sortKeys);
  if (value && typeof value === 'object' && !(value instanceof Date)) {
    return Object.keys(value)
      .sort()
      .reduce((out: any, key) => {
        if (value[key] !== undefined) out[key] = sortKeys(value[key]);
        return out;
      }, {});
  }
  return value;
}