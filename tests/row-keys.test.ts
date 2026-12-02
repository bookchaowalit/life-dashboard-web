import { expect, it } from 'vitest';
import { rowsWithKeys } from '@/lib/row-keys';

it('renders duplicate records without renumbering distinct records when sorted', () => {
  const first = { kind: 'service', name: 'alpha' };
  const second = { kind: 'service', name: 'beta' };
  const duplicate = { ...first };
  const identify = (row: typeof first) => [row.kind, row.name];
  const rows = rowsWithKeys([first, second, duplicate], identify);
  const sorted = rowsWithKeys([second, first, duplicate], identify);

  expect(new Set(rows.map(({ key }) => key)).size).toBe(3);
  expect(sorted.map(({ key }) => key)).toEqual([rows[1].key, rows[0].key, rows[2].key]);
  expect(rows.map(({ row }) => row)).toEqual([first, second, duplicate]);
});
