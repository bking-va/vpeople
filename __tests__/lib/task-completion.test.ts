import { canCompleteAssignedTask } from "@/lib/task-completion";

describe("canCompleteAssignedTask", () => {
  test("People Ops may complete a task assigned to someone else", () => {
    expect(
      canCompleteAssignedTask({
        isPeopleOps: true,
        actorId: 1,
        assignedToId: 9,
      })
    ).toBe(true);
  });

  test("the assignee may complete their own task", () => {
    expect(
      canCompleteAssignedTask({
        isPeopleOps: false,
        actorId: 4,
        assignedToId: 4,
      })
    ).toBe(true);
  });

  test("the subject employee cannot complete a task assigned to HR or a manager", () => {
    expect(
      canCompleteAssignedTask({
        isPeopleOps: false,
        actorId: 2,
        assignedToId: 9,
      })
    ).toBe(false);
  });
});
