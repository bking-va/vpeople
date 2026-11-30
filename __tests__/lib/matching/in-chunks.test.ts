import { IN_ARRAY_CHUNK_SIZE, selectInChunks } from "@/lib/matching/in-chunks";

describe("selectInChunks", () => {
  test("splits lookups of more than 70k IDs into chunks of 5,000 or fewer", async () => {
    const ids = Array.from({ length: 70_001 }, (_, i) => i + 1);
    const seen: number[] = [];
    const query = jest.fn(async (chunk: number[]) => {
      expect(chunk.length).toBeGreaterThan(0);
      expect(chunk.length).toBeLessThanOrEqual(IN_ARRAY_CHUNK_SIZE);
      expect(chunk.length).toBeLessThanOrEqual(5_000);
      seen.push(...chunk);
      return chunk.map((id) => ({ id }));
    });

    const rows = await selectInChunks(ids, query);

    expect(IN_ARRAY_CHUNK_SIZE).toBe(5_000);
    expect(query.mock.calls.length).toBeGreaterThan(1);
    expect(query).toHaveBeenCalledTimes(Math.ceil(ids.length / IN_ARRAY_CHUNK_SIZE));
    expect(Math.max(...query.mock.calls.map(([chunk]) => chunk.length))).toBeLessThanOrEqual(5_000);
    expect(rows).toHaveLength(70_001);
    expect(seen).toEqual(ids);
    expect(rows[0]).toEqual({ id: 1 });
    expect(rows[70_000]).toEqual({ id: 70_001 });
  });

  test("runs a single lookup when the ID list fits in one chunk", async () => {
    const ids = [10, 20, 30];
    const query = jest.fn(async (chunk: number[]) => chunk.map((id) => ({ id })));
    const rows = await selectInChunks(ids, query);
    expect(query).toHaveBeenCalledTimes(1);
    expect(query).toHaveBeenCalledWith(ids);
    expect(rows).toEqual([{ id: 10 }, { id: 20 }, { id: 30 }]);
  });

  test("returns no rows and skips the query for an empty ID list", async () => {
    const query = jest.fn(async () => [{ id: 1 }]);
    await expect(selectInChunks([], query)).resolves.toEqual([]);
    expect(query).not.toHaveBeenCalled();
  });

  test("awaits thenable query builders the way drizzle select chains work", async () => {
    const ids = Array.from({ length: 5_001 }, (_, i) => i + 1);
    const query = jest.fn((chunk: number[]): PromiseLike<{ id: number }[]> => ({
      then(resolve, reject) {
        return Promise.resolve(chunk.map((id) => ({ id }))).then(resolve, reject);
      },
    }));
    const rows = await selectInChunks(ids, query);
    expect(query).toHaveBeenCalledTimes(2);
    expect(query.mock.calls[0][0]).toHaveLength(5_000);
    expect(query.mock.calls[1][0]).toHaveLength(1);
    expect(rows).toHaveLength(5_001);
  });
});
