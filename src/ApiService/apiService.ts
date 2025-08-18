import { Job, Segment as JobSegment } from '../lib/types';

const API_BASE = 'http://localhost:3000/jobs'; // Adjust based on your API base URL

export const listJobs = async (): Promise<Job[]> => {
  const response = await fetch(`${API_BASE}/list`);
  if (!response.ok) throw new Error('Failed to fetch jobs');
  return await response.json();
};

export const listJobSegments = async (): Promise<JobSegment[]> => {
  const response = await fetch(`${API_BASE}/segments`);
  if (!response.ok) throw new Error('Failed to fetch job segments');
  return await response.json();
};

export const createJob = async (job: Omit<Job, 'id'>): Promise<Job> => {
  const response = await fetch(`${API_BASE}/createjob`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(job)
  });
  if (!response.ok) throw new Error('Failed to create job');
  return await response.json();
};

export const updateJob = async (id: number, updates: Partial<Job>): Promise<Job> => {
  const response = await fetch(`${API_BASE}/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(updates)
  });
  if (!response.ok) throw new Error('Failed to update job');
  return await response.json();
};

export const insertAndShift = async (
  job: Omit<Job, 'id'>, 
  insertDate: string
): Promise<Job> => {
  try {
    const response = await fetch(`${API_BASE}/insert`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ 
        ...job,
        insertDate // Make sure this matches your backend expectation
      })
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(
        errorData.message || 
        `Server responded with status ${response.status}`
      );
    }

    return await response.json();
  } catch (error) {
    console.error('API call failed:', error);
    throw new Error(
      error instanceof Error ? 
      error.message : 
      'Failed to insert and shift jobs'
    );
  }
};

export const calculateEndDate = (startDate: string, totalWorkload: number, dailyCapacity: number): string => {
  const durationDays = Math.ceil(totalWorkload / dailyCapacity);
  const endDate = new Date(startDate);
  endDate.setDate(endDate.getDate() + durationDays - 1);
  return endDate.toISOString().split('T')[0];
};

export const deleteJob = async (id: string): Promise<void> => {
  const response = await fetch(`${API_BASE}/delete/${id}`, {
    method: 'DELETE',
  });
  
  if (!response.ok) {
    throw new Error('Failed to delete job');
  }
};