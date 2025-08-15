import React, { useState } from "react";
import { listJobs as getJobs } from "../ApiService/apiService";
import JobForm from "../components/JobForm";
import JobList from "../components/JobList";
import GanttView from "../components/GanttView";
import { Job } from "../lib/types";

const App: React.FC = () => {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingJob, setEditingJob] = useState<Job | null>(null);

  React.useEffect(() => {
    refresh();
  }, []);

  const refresh = async () => {
    const fetchedJobs = await getJobs();
    setJobs(fetchedJobs);
  };

  return (
    <div className="max-w-6xl mx-auto p-4 space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <h1 className="text-2xl font-bold text-gray-800">Project Scheduler</h1>
        <button
          onClick={() => {
            setEditingJob(null);
            setIsModalOpen(true);
          }}
          className="px-4 py-2 rounded-lg bg-blue-600 text-white font-medium hover:bg-blue-700 transition"
        >
          + Add Job
        </button>
      </div>

      {/* Job List */}
      <JobList 
        jobs={jobs} 
        onEditJob={(job) => {
          setEditingJob(job);
          setIsModalOpen(true);
        }}
        onJobsUpdated={refresh}
      />

      {/* Gantt Chart */}
      <div className="bg-white rounded-lg shadow-md border border-gray-200 p-4">
        <GanttView
          onSuccess={refresh}
          existingJobs={jobs}
        />
      </div>

      {/* Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex justify-center items-center z-50 p-4 !mt-0">
          <div className="bg-white rounded-xl shadow-lg w-full max-w-lg relative animate-fadeIn">
            <button
              onClick={() => {
                setIsModalOpen(false);
                setEditingJob(null);
              }}
              className="absolute top-3 right-3 text-gray-500 hover:text-gray-700"
            >
              ✕
            </button>

            <div className="px-6 py-4 border-b border-gray-200">
              <h2 className="text-lg font-semibold text-gray-800">
                {editingJob ? "Edit Job" : "Add New Job"}
              </h2>
            </div>

            <div className="p-6">
              <JobForm
                onSuccess={() => {
                  refresh();
                  setIsModalOpen(false);
                  setEditingJob(null);
                }}
                existingJobs={jobs}
                jobToEdit={editingJob}
                onCancel={() => {
                  setIsModalOpen(false);
                  setEditingJob(null);
                }}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default App;