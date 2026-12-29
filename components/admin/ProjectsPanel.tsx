"use client";

import { useState } from "react";
import { addMilestone, addProject, deleteProject, setMilestone, type Project } from "@/lib/actions/work";
import { niceDay } from "@/lib/teamWork";
import { useRun } from "@/components/admin/useRun";
import { Button, Card, EmptyState, inputClass, labelClass } from "@/components/admin/ui";

function Milestones({ project }: { project: Project }) {
  const [title, setTitle] = useState("");
  const [due, setDue] = useState("");
  const { message, isPending, run } = useRun();
  const finished = project.milestones.filter((m) => m.done).length;

  return (
    <Card className="flex flex-col gap-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="font-admin-display text-base font-semibold text-gray-900">{project.title}</h2>
          {project.goal && <p className="text-sm text-gray-600">{project.goal}</p>}
          <p className="text-xs text-gray-500">{finished} of {project.milestones.length} milestones done</p>
        </div>
        <Button size="sm" variant="secondary" disabled={isPending} onClick={() => confirm(`Delete the project "${project.title}" and its milestones?`) && run(async () => (await deleteProject(project.id)).error)}>Delete</Button>
      </div>
      {project.milestones.map((m) => (
        <label key={m.id} className="flex items-center gap-2 text-sm text-gray-800">
          <input type="checkbox" checked={m.done} disabled={isPending} onChange={(e) => { const on = e.target.checked; run(async () => (await setMilestone(m.id, on)).error); }} />
          <span className={m.done ? "text-gray-400 line-through" : ""}>{m.title}</span>
          {m.due_on && <span className="text-xs text-gray-500">{niceDay(m.due_on)}</span>}
        </label>
      ))}
      <form className="flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); run(async () => { const r = await addMilestone(project.id, title, due); if (!r.error) { setTitle(""); setDue(""); } return r.error; }); }}>
        <input aria-label={`New milestone for ${project.title}`} placeholder="Next milestone" value={title} onChange={(e) => setTitle(e.target.value)} className={`${inputClass} max-w-xs`} />
        <input aria-label="Milestone date" type="date" value={due} onChange={(e) => setDue(e.target.value)} className={`${inputClass} max-w-44`} />
        <Button size="sm" type="submit" disabled={isPending}>Add</Button>
      </form>
      {message && <p role="status" className="text-sm text-red-700">{message}</p>}
    </Card>
  );
}

export default function ProjectsPanel({ projects }: { projects: Project[] }) {
  const [title, setTitle] = useState("");
  const [goal, setGoal] = useState("");
  const { message, isPending, run } = useRun();
  return (
    <div className="flex flex-col gap-4">
      <Card className="max-w-2xl">
        <form className="flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); run(async () => { const r = await addProject(title, goal); if (!r.error) { setTitle(""); setGoal(""); } return r.error; }); }}>
          <div><label className={labelClass} htmlFor="project-title">Project</label><input id="project-title" value={title} onChange={(e) => setTitle(e.target.value)} className={inputClass} /></div>
          <div><label className={labelClass} htmlFor="project-goal">Goal</label><input id="project-goal" value={goal} onChange={(e) => setGoal(e.target.value)} className={inputClass} /></div>
          <div><Button type="submit" disabled={isPending}>Start project</Button></div>
          {message && <p role="status" className="text-sm text-red-700">{message}</p>}
        </form>
      </Card>
      {projects.length === 0 && <EmptyState>No projects yet.</EmptyState>}
      {projects.map((p) => <Milestones key={p.id} project={p} />)}
    </div>
  );
}
