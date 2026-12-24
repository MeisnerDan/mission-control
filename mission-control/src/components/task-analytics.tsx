"use client";

import { useMemo, useState, type ComponentProps } from "react";
import { DashboardView, type DashboardClient } from "@flash_board/react";
import "@flash_board/react/styles.css";

import { taskSummary, type TaskRecord, type WindowDays } from "./task-summary";
type Board = ComponentProps<typeof DashboardView>["dashboard"];
export function TaskAnalytics({
  tasks,
  dark = false,
}: {
  tasks: readonly TaskRecord[];
  dark?: boolean;
}) {
  const [days, setDays] = useState<WindowDays>(30);
  const { dashboard, client, missing, empty } = useMemo(() => {
    const now = Date.now();
    const { velocity, remaining, workload, weeks, missing } = taskSummary(
      tasks,
      days,
      now,
    );
    const stamp = new Date(now).toISOString();
    const dashboard: Board = {
      id: "tasks",
      title: "Task analytics",
      createdAt: stamp,
      updatedAt: stamp,
      description:
        "Weeks start Monday (UTC). Open work is estimated from current timestamps. Assignments include tasks active during the selected period.",
      charts: [
        {
          id: "velocity",
          title:
            weeks === 1
              ? "Completed by week"
              : "Completed per " + weeks + " weeks",
          type: "bar",
          x: "week",
          series: [
            { field: "important", label: "Important" },
            { field: "other", label: "Other" },
          ],
          query: {
            datasetId: "velocity",
            dimensions: ["week", "important", "other"],
          },
        },
        {
          id: "remaining",
          title: "Open tasks",
          type: "line",
          x: "date",
          y: "open",
          query: { datasetId: "remaining", dimensions: ["date", "open"] },
        },
        {
          id: "workload",
          title: "Tasks by assignee",
          type: "bar",
          x: "owner",
          y: "tasks",
          layout: { span: 12 },
          query: { datasetId: "workload", dimensions: ["owner", "tasks"] },
        },
      ],
    };
    const results = new Map<string, Record<string, unknown>[]>([
      ["velocity", velocity],
      ["remaining", remaining],
      ["workload", workload],
    ]);
    const client: DashboardClient = {
      async queryChart(id, key) {
        const rows = results.get(key);
        if (id !== dashboard.id || !rows?.length)
          throw new Error("Unknown task series");
        return {
          columns: Object.keys(rows[0]),
          rows,
          rowCount: rows.length,
          truncated: false,
        };
      },
    };
    return { dashboard, client, missing, empty: workload.length === 0 };
  }, [tasks, days]);
  return (
    <section aria-label="Task analytics">
      <label>
        Time period{" "}
        <select
          className="rounded border bg-transparent px-2 py-1 mb-4"
          value={days}
          onChange={(e) =>
            setDays(
              e.target.value === "all"
                ? "all"
                : e.target.value === "7"
                  ? 7
                  : 30,
            )
          }
        >
          <option value={7}>Last 7 days</option>
          <option value={30}>Last 30 days</option>
          <option value="all">All time</option>
        </select>
      </label>
      {missing > 0 && (
        <p role="status">Excluded {missing} tasks with inconsistent dates.</p>
      )}
      {empty ? (
        <p role="status">No tasks in this period.</p>
      ) : (
        <DashboardView
          client={client}
          dashboard={dashboard}
          theme={{ mode: dark ? "dark" : "light", font: "system" }}
        />
      )}
    </section>
  );
}
