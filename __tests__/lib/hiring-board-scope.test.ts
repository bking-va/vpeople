import { candidatesVisibleOnBoard } from "@/lib/hiring-board-scope";

describe("candidatesVisibleOnBoard", () => {
  const rows = [
    { id: 1, jobOpeningId: 10 },
    { id: 2, jobOpeningId: 20 },
    { id: 3, jobOpeningId: null },
  ];

  test("full hiring managers see every applicant", () => {
    expect(candidatesVisibleOnBoard(rows, "all").map((row) => row.id)).toEqual([
      1, 2, 3,
    ]);
  });

  test("a hiring lead only sees applicants on their openings", () => {
    expect(
      candidatesVisibleOnBoard(rows, new Set([10])).map((row) => row.id)
    ).toEqual([1]);
  });
});
