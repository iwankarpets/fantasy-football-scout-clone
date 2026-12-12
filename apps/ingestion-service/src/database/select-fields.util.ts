import { FindOptionsSelect } from 'typeorm';

export function selectFields<Entity>(
  ...fields: (keyof Entity & string)[]
): FindOptionsSelect<Entity> {
  return Object.fromEntries(fields.map((field) => [field, true])) as FindOptionsSelect<Entity>;
}
