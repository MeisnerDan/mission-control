"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { useTheme } from "next-themes";
import { BreadcrumbNav } from "@/components/breadcrumb-nav";
import type { TaskRecord } from "@/components/task-summary";
import { apiFetch } from "@/lib/api-client";

const Charts = dynamic(() => import("@/components/task-analytics").then(m => m.TaskAnalytics),
  { ssr: false, loading: () => <p role="status">Loading charts…</p> });

export default function AnalyticsPage() {
  const { resolvedTheme } = useTheme();
  const [tasks, setTasks] = useState<TaskRecord[]>();
  const [error, setError] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    let pending = false;
    async function refresh() {
      if (pending || document.hidden) return;
      pending = true;
      try {
        const res = await apiFetch("/api/tasks?include=archived&fields=assignedTo,createdAt,completedAt,deletedAt,kanban,importance&limit=100000", { signal: controller.signal, cache: "no-store" });
        if (!res.ok) throw new Error();
        const {data,meta} = await res.json();
        if (!Array.isArray(data) || data.length !== meta.filtered) throw new Error();
        if (!controller.signal.aborted) {
          setTasks(data);
          setError(false);
        }
      } catch {
        if (!controller.signal.aborted) setError(true);
      } finally {
        pending = false;
      }
    }
    refresh();
    const timer = setInterval(refresh, 15000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      controller.abort();
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);
  return (
    <div className="space-y-6 min-w-0">
      <BreadcrumbNav items={[{ label: "Task Analytics" }]} />
      {error ? <p role="alert">Could not load the full task history. Retrying shortly.</p>
        : tasks ? <Charts tasks={tasks} dark={resolvedTheme === "dark"} /> : <p role="status">Loading tasks…</p>}
    </div>
  );
}
