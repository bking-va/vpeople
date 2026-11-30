/** Postgres bind-parameter limit is 65,535; stay well under it. */
export const IN_ARRAY_CHUNK_SIZE = 5_000;

export async function selectInChunks<TId, TRow>(
  ids: readonly TId[],
  query: (chunk: TId[]) => PromiseLike<readonly TRow[]> | readonly TRow[]
): Promise<TRow[]> {
  if (ids.length === 0) return [];
  const rows: TRow[] = [];
  for (let offset = 0; offset < ids.length; offset += IN_ARRAY_CHUNK_SIZE) {
    const chunk = ids.slice(offset, offset + IN_ARRAY_CHUNK_SIZE);
    rows.push(...(await query(chunk)));
  }
  return rows;
}
