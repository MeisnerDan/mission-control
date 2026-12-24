import { test } from "vitest";
import assert from "node:assert/strict";
import {
  taskSummary,
  type TaskRecord,
} from "../src/components/task-summary";
const now = Date.parse("2026-12-24T10:00Z");
const task: TaskRecord = {
  importance: "important",
  kanban: "in-progress",
  createdAt: "2026-10-01",
  assignedTo: "dev",
  completedAt: null,
};
const done = { ...task, kanban: "done", completedAt: "2026-12-21T00:15:00Z" };
test("Carry open tasks into a UTC window and count completions by Monday and priority", () => {
  const s = taskSummary(
    [
      task,
      done,
      {
        ...done,
        importance: "not-important",
        completedAt: "2026-12-21T00:10+01:00",
        assignedTo: null,
      },
      { ...done, completedAt: "2026-11-20" },
      { ...task, deletedAt: "2026-12-23" },
      { ...task, createdAt: "2026-12-25" },
    ],
    7,
    now,
  );
  assert.deepEqual(s.velocity, [
    { week: "2026-12-14", important: 0, other: 1 },
    { week: "2026-12-21", important: 1, other: 0 },
  ]);
  assert.deepEqual(
    s.remaining.map((x) => x.open),
    [3, 3, 2, 1, 1, 1, 1],
  );
  assert.deepEqual(s.workload, [
    { owner: "dev", tasks: 2 },
    { owner: "Unassigned", tasks: 1 },
  ]);
});
test("Skip inconsistent completion timestamps, avoid inventing history for reopened tasks", () => {
  const s = taskSummary(
    [
      { ...done, completedAt: null },
      { ...done, completedAt: "2026-08-01" },
      { ...done, kanban: "in-progress" },
      { ...task, createdAt: "invalid" },
    ],
    30,
    now,
  );
  assert.equal(s.missing, 3);
  assert.equal(s.remaining.length, 30);
  assert.equal(s.remaining[29].open, 1);
  assert.equal(
    s.velocity.reduce((n, r) => n + r.important, 0),
    0,
  );
  assert.deepEqual(taskSummary([], 7, now).workload, []);
});
test("Long histories preserve totals with at most 90 marks per time series", () => {
  const s = taskSummary(
    [{ ...done, createdAt: "2001-01-01" }, task],
    "all",
    now,
  );
  assert.ok(s.velocity.length <= 90 && s.remaining.length <= 90);
  assert.equal(
    s.velocity.reduce((n, r) => n + r.important, 0),
    1,
  );
  assert.deepEqual(s.remaining[s.remaining.length - 1], {
    date: "2026-12-24",
    open: 1,
  });
});
