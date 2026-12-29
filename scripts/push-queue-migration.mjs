import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const schema = require('../appwrite/schema.json');

export const pushQueueColumnKeys = Object.freeze(Object.keys(schema.push_queue.columns));
export const pushQueueMigrationKeys = Object.freeze(['kind', 'recordId', 'messageId', 'ticket', 'failure', 'category']);
const knownColumnFields = new Set([
  'key', 'type', 'status', 'required', 'array', 'default', 'size', 'min', 'max', 'createdAt', 'updatedAt',
]);

export function planPushQueueMigration(existingColumns) {
  const existing = new Map(existingColumns.map(column => [column.key, column]));
  return pushQueueColumnKeys.flatMap(key => {
    const descriptor = schema.push_queue.columns[key];
    const parsed = descriptor?.match(/^(string|datetime|integer)(?::([0-9]+))?(\?)?$/);
    if (!parsed) throw new Error(`Push queue schema descriptor for ${key} is missing or unsupported.`);
    const current = existing.get(key);
    const [, type, size, optionalMarker] = parsed;
    const optional = optionalMarker === '?';
    if (!current) {
      if (!optional) throw new Error(`Required push_queue.${key} is missing.`);
      return [{ key, descriptor }];
    }
    const unknownFields = Object.keys(current).filter(field => !knownColumnFields.has(field));
    if (current.status !== 'available' || current.type !== type ||
      (size !== undefined && current.size !== Number(size)) || current.required !== !optional) {
      throw new Error(`Existing push_queue.${key} does not match the available ${optional ? 'optional ' : 'required '}${type}${size ? `(${size})` : ''} schema.`);
    }
    if (unknownFields.length || current.array !== false || current.default !== null ||
      (size === undefined && current.size != null) || current.min != null || current.max != null) {
      throw new Error(`Existing push_queue.${key} has incompatible array, default, bounds, or unknown metadata.`);
    }
    return [];
  });
}
