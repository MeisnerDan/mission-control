// Pass only records the current user may read. This renderer runs in the browser.
export type TaskRecord = {
  assignedTo: string | null;
  createdAt: string;
  completedAt: string | null;
  deletedAt?: string | null;
  kanban: string;
  importance: string;
};
export type WindowDays = 7 | 30 | "all";
const day = 86400000;
const midnight = (t: number) => Math.floor(t / day) * day;
const date = (t: number) => new Date(t).toISOString().slice(0, 10);
const monday = (t: number) =>
  midnight(t) - ((new Date(t).getUTCDay() + 6) % 7) * day;

export function taskSummary(
  tasks: readonly TaskRecord[],
  days: WindowDays,
  now: number,
) {
  const today = midnight(now);
  let missing = 0;
  const records = tasks.flatMap((t) => {
    const start = Date.parse(t.createdAt);
    if (t.deletedAt || start > now) return [];
    if (!Number.isFinite(start)) {
      missing++;
      return [];
    }
    const end =
      t.kanban === "done" ? Date.parse(t.completedAt ?? "") : Infinity;
    return [
      {
        start,
        end,
        important: t.importance === "important",
        owner: t.assignedTo?.trim() || "Unassigned",
      },
    ];
  });
  const first =
    days === "all"
      ? midnight(records.reduce((min, r) => Math.min(min, r.start), today))
      : today - (days - 1) * day;
  const owners = new Map<string, number>();
  const counts = new Map<number, { important: number; other: number }>();
  // Reconstruct the visible backlog from current task timestamps. Reopened
  // tasks have no transition history, so this is a snapshot estimate.
  const changes = new Map<number, number>();
  function change(time: number, n: number) {
    const bucket = Math.max(first, midnight(time));
    changes.set(bucket, (changes.get(bucket) ?? 0) + n);
  }
  for (const r of records) {
    if (!(r.end >= r.start) || (r.end !== Infinity && r.end > now)) {
      missing++;
      continue;
    }
    if (r.end < first) continue;
    owners.set(r.owner, (owners.get(r.owner) ?? 0) + 1);
    change(r.start, 1);
    if (r.end !== Infinity) {
      change(r.end, -1);
      const week = monday(r.end);
      const row = counts.get(week) ?? { important: 0, other: 0 };
      row[r.important ? "important" : "other"]++;
      counts.set(week, row);
    }
  }
  const velocity = [];
  const remaining = [];
  let open = 0;
  // Bound the number of chart marks, including sparse multi-year histories.
  const stride = Math.ceil((today - first + day) / (90 * day));
  const weeks = Math.ceil(
    (monday(today) - monday(first) + 7 * day) / (90 * 7 * day),
  );
  for (let t = monday(first); t <= today; t += weeks * 7 * day) {
    const row = { week: date(t), important: 0, other: 0 };
    for (let i = 0; i < weeks; i++) {
      const value = counts.get(t + i * 7 * day);
      row.important += value?.important ?? 0;
      row.other += value?.other ?? 0;
    }
    velocity.push(row);
  }
  const samples = new Map<number, number>();
  for (const [at, n] of changes) {
    const until = Math.min(
      today,
      first +
        (Math.floor((at - first) / (stride * day)) + 1) * stride * day -
        day,
    );
    samples.set(until, (samples.get(until) ?? 0) + n);
  }
  for (let t = first; t <= today; t += stride * day) {
    const at = Math.min(today, t + (stride - 1) * day);
    open += samples.get(at) ?? 0;
    remaining.push({ date: date(at), open });
  }
  const workload = [...owners]
    .map(([owner, tasks]) => ({ owner, tasks }))
    .sort((a, b) => b.tasks - a.tasks || a.owner.localeCompare(b.owner));
  return { velocity, remaining, workload, weeks, missing };
}
