// src/lib/storage.ts
import { Job, Segment } from './types';

const KEY = 'gantt_jobs';

function loadJobs(): Job[] {
  const raw = localStorage.getItem(KEY);
  return raw ? JSON.parse(raw) : [];
}

function saveJobs(jobs: Job[]) {
  localStorage.setItem(KEY, JSON.stringify(jobs));
}

export function getJobs(): Job[] {
  return loadJobs();
}

export function addJob(job: Omit<Job, 'id' | 'end_date'>) {
  const jobs = loadJobs();
  const id = jobs.length ? Math.max(...jobs.map(j => j.id)) + 1 : 1;
  const duration = Math.ceil(job.total_workload / job.daily_capacity);
  const start = new Date(job.start_date);
  const end = new Date(start);
  end.setDate(start.getDate() + duration - 1);
  const end_date = end.toISOString().slice(0, 10);
  jobs.push({ ...job, id, end_date });
  saveJobs(jobs);
}

export function updateJobDates(
  jobId: number,
  newStartDate: string,
  newWorkload?: number
) {
  const jobs = loadJobs();
  const jobIndex = jobs.findIndex(j => j.id === jobId);
  
  if (jobIndex === -1) return;
  
  const job = jobs[jobIndex];
  job.start_date = newStartDate;
  
  if (newWorkload !== undefined) {
    job.total_workload = newWorkload;
  }
  
  // Recalculate end date
  const duration = Math.ceil(job.total_workload / job.daily_capacity);
  const start = new Date(job.start_date);
  const end = new Date(start);
  end.setDate(start.getDate() + duration - 1);
  job.end_date = end.toISOString().slice(0, 10);
  
  saveJobs(jobs);
}

export function getSegments(): Segment[] {
  const jobs = loadJobs();
  const segs: Segment[] = [];
  jobs.forEach(j => {
    const duration = Math.ceil(j.total_workload / j.daily_capacity);
    for (let i = 0; i < duration; i++) {
      const d = new Date(j.start_date);
      d.setDate(d.getDate() + i);
      segs.push({
        jobId: j.id,
        date: d.toISOString().slice(0, 10),
        workload: Math.min(j.daily_capacity, j.total_workload - i * j.daily_capacity)
      });
    }
  });
  return segs;
}