export function canCompleteAssignedTask(opts: {
  isPeopleOps: boolean;
  actorId: number;
  assignedToId: number | null;
}): boolean {
  return opts.isPeopleOps || opts.assignedToId === opts.actorId;
}
