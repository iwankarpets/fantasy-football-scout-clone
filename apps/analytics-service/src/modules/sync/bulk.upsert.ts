import { EntityManager } from 'typeorm';
import { TableSpec } from './sync.types';

const DEFAULT_STAMP_COLUMN = 'synced_at';

const columnNameOf = (columnDefinition: string): string => columnDefinition.split(' ')[0];

function buildBulkUpsertSql(spec: TableSpec): string {
  const stampColumn = spec.stampColumn ?? DEFAULT_STAMP_COLUMN;
  const columnNames = spec.columns.map(columnNameOf);
  const updatableColumnNames = columnNames.filter((name) => !spec.pk.includes(name));

  const insertColumns = [...columnNames, stampColumn];
  const selectExpressions = [...columnNames.map((name) => `t.${name}`), 'now()'];
  const updateAssignments = [
    ...updatableColumnNames.map((name) => `${name} = EXCLUDED.${name}`),
    `${stampColumn} = now()`,
  ];

  return `
    INSERT INTO ${spec.table} (${insertColumns.join(', ')})
    SELECT ${selectExpressions.join(', ')}
    FROM jsonb_to_recordset($1::jsonb) AS t(${spec.columns.join(', ')})
    ON CONFLICT (${spec.pk.join(', ')}) DO UPDATE SET
      ${updateAssignments.join(',\n      ')}
  `;
}

export async function bulkUpsert(
  manager: EntityManager,
  spec: TableSpec,
  rows: readonly object[],
): Promise<number> {
  if (rows.length === 0) {
    return 0;
  }

  await manager.query(buildBulkUpsertSql(spec), [JSON.stringify(rows)]);
  return rows.length;
}
