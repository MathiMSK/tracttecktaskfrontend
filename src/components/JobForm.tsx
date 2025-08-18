
import React, { useState, useEffect } from "react";
import { Job } from "../lib/types";
import { createJob, insertAndShift, updateJob } from "../ApiService/apiService";
import moment from "moment";

interface JobFormProps {
  onSuccess: () => void;
  existingJobs: Job[];
  jobToEdit?: Job | null;
  onCancel?: () => void;
}

const JobForm: React.FC<JobFormProps> = ({ 
  onSuccess, 
  existingJobs, 
  jobToEdit,
  onCancel 
}) => {
  const [name, setName] = useState("");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [workload, setWorkload] = useState<number | string>("");
  const [capacity, setCapacity] = useState<number | string>("");
  const [errors, setErrors] = useState<Record<string, string>>({});

  const formatDateForBackend = (date: moment.MomentInput) => {
      return moment(date).format('YYYY-MM-DD'); 
    };
  useEffect(() => {
    if (jobToEdit) {
      setName(jobToEdit.name);
      setStart(formatDateForBackend(jobToEdit.start_date));
      console.log(formatDateForBackend(jobToEdit.start_date));
      setEnd(formatDateForBackend(jobToEdit.end_date) || "");
      setWorkload(jobToEdit.total_workload);
      setCapacity(jobToEdit.daily_capacity);
    } else {
      // Reset form for new job
      setName("");
      setStart("");
      setEnd("");
      setWorkload("");
      setCapacity("");
    }
  }, [jobToEdit]);

  const validate = () => {
    const newErrors: Record<string, string> = {};

    if (!name) newErrors.name = "Job name is required";
    if (!start) newErrors.start = "Start date is required";
    if (!workload) newErrors.workload = "Workload is required";
    if (!capacity) newErrors.capacity = "Daily capacity is required";

    if (start && end && new Date(start) > new Date(end)) {
      newErrors.end = "End date must be after start date";
    }

    if (capacity && Number(capacity) <= 0) {
      newErrors.capacity = "Daily capacity must be positive";
    }

    if (workload && Number(workload) <= 0) {
      newErrors.workload = "Workload must be positive";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

const submit = async (e: React.FormEvent) => {
  e.preventDefault();
  if (!validate()) return;

  const jobData: Omit<Job, "id"> = {
    name,
    start_date: start,
    end_date: end,
    total_workload: Number(workload),
    daily_capacity: Number(capacity),
  };

  try {
    if (jobToEdit) {
      // Update existing job
      await updateJob(jobToEdit.id, jobData);
    } else {
      // Check if there's an existing job with same name ending on the new job's start date
      const matchingJob = existingJobs.find(
        (j) => j.name === name && formatDateForBackend(j.end_date) === start
      );

      if (matchingJob) {
        // Option 1: Extend the existing job
        const extendedJob = {
          ...matchingJob,
          end_date: end,
          total_workload: matchingJob.total_workload + Number(workload),
          // Note: This assumes same daily capacity - adjust if needed
        };
        await updateJob(matchingJob.id, extendedJob);
      } else {
        // Original logic for new job insertion
        const isInsertingBetween = existingJobs.some(
          (j) => new Date(j.start_date) < new Date(start)
        );

        if (isInsertingBetween) {
          await insertAndShift(jobData, start);
        } else {
          await createJob(jobData);
        }
      }
    }

    onSuccess();
  } catch (error) {
    console.error("Error submitting job:", error);
    setErrors({ submit: "Failed to save job. Please try again." });
  }
};

  const calculateEndDate = (
    startDate: string,
    workload: number,
    capacity: number
  ) => {
    const durationDays = Math.ceil(workload / capacity);
    const endDate = new Date(startDate);
    endDate.setDate(endDate.getDate() + durationDays - 1);
    return endDate.toISOString().split("T")[0];
  };

  return (
    <form
      onSubmit={submit}
      className="bg-white p-6 rounded-lg shadow-md space-y-4 max-w-md mx-auto"
    >
      <h2 className="text-xl font-bold text-gray-800 mb-4">
        {jobToEdit ? "Edit Job" : "Create New Job"}
      </h2>

      <div className="space-y-4">
        <div>
          <label
            htmlFor="name"
            className="block text-sm font-medium text-gray-700 mb-1"
          >
            Job Name
          </label>
          <input
            id="name"
            className={`border ${
              errors.name ? "border-red-500" : "border-gray-300"
            } rounded-md w-full px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500`}
            placeholder="Enter job name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
          {errors.name && (
            <p className="mt-1 text-sm text-red-600">{errors.name}</p>
          )}
        </div>

        <div>
          <label
            htmlFor="start"
            className="block text-sm font-medium text-gray-700 mb-1"
          >
            Start Date
          </label>
          <input
            id="start"
            type="date"
            className={`border ${
              errors.start ? "border-red-500" : "border-gray-300"
            } rounded-md w-full px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500`}
            value={start}
            onChange={(e) => setStart(e.target.value)}
            required
          />
          {errors.start && (
            <p className="mt-1 text-sm text-red-600">{errors.start}</p>
          )}
        </div>
        <div>
          <label
            htmlFor="end"
            className="block text-sm font-medium text-gray-700 mb-1"
          >
            End Date
          </label>
          <input
            id="end"
            type="date"
            className={`border ${
              errors.end ? "border-red-500" : "border-gray-300"
            } rounded-md w-full px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500`}
            value={end}
            onChange={(e) => setEnd(e.target.value)}
            required
          />
          {errors.end && (
            <p className="mt-1 text-sm text-red-600">{errors.end}</p>
          )}
        </div>

        <div>
          <label
            htmlFor="workload"
            className="block text-sm font-medium text-gray-700 mb-1"
          >
            Total Workload (hours)
          </label>
          <input
            id="workload"
            type="number"
            className={`border ${
              errors.workload ? "border-red-500" : "border-gray-300"
            } rounded-md w-full px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500`}
            placeholder="Enter total hours"
            value={workload}
            onChange={(e) => setWorkload(e.target.value)}
            required
          />
          {errors.workload && (
            <p className="mt-1 text-sm text-red-600">{errors.workload}</p>
          )}
        </div>

        <div>
          <label
            htmlFor="capacity"
            className="block text-sm font-medium text-gray-700 mb-1"
          >
            Daily Capacity (hours/day)
          </label>
          <input
            id="capacity"
            type="number"
            className={`border ${
              errors.capacity ? "border-red-500" : "border-gray-300"
            } rounded-md w-full px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500`}
            placeholder="Enter daily hours"
            value={capacity}
            onChange={(e) => setCapacity(e.target.value)}
            required
          />
          {errors.capacity && (
            <p className="mt-1 text-sm text-red-600">{errors.capacity}</p>
          )}
        </div>
      </div>

     <div className="flex justify-between">
        {jobToEdit && (
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 bg-gray-500 text-white rounded-md hover:bg-gray-600"
          >
            Cancel
          </button>
        )}
        <button
          type="submit"
          className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
        >
          {jobToEdit ? "Update Job" : "Add Job"}
        </button>
      </div>

      {errors.submit && (
        <p className="mt-2 text-sm text-red-600">{errors.submit}</p>
      )}
    </form>
  );
};

export default JobForm;
