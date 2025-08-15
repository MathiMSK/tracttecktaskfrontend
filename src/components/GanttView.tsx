import React, { useState, useRef, useEffect } from "react";
import { Job } from "../lib/types";
import { updateJob } from "../ApiService/apiService";
import moment from "moment";

interface GanttViewProps {
  onSuccess: () => void;
  existingJobs: Job[];
}

const InteractiveGantt: React.FC<GanttViewProps> = ({ onSuccess, existingJobs }) => {
  const [jobs, setJobs] = useState<Job[]>(existingJobs);
  const [timelineDates, setTimelineDates] = useState<string[]>([]);
  const [draggingId, setDraggingId] = useState<number | null>(null);
  const [resizingId, setResizingId] = useState<number | null>(null);
  const [resizeSide, setResizeSide] = useState<"left" | "right" | null>(null);
  const [startX, setStartX] = useState(0);
  const [startDate, setStartDate] = useState("");
  const [startWidth, setStartWidth] = useState(0);
  const ganttRef = useRef<HTMLDivElement>(null);

  // Initialize timeline with jobs data
  useEffect(() => {
    const initializeTimeline = () => {
      if (existingJobs.length === 0) {
        // Default timeline if no jobs
        const start = new Date();
        const dates: string[] = [];
        for (let i = 0; i < 30; i++) {
          const d = new Date(start);
          d.setDate(start.getDate() + i);
          dates.push(d.toISOString().split("T")[0]);
        }
        setTimelineDates(dates);
        return;
      }

      // Calculate date range from jobs
      const jobDates = existingJobs.flatMap(job => [
        new Date(job.start_date).getTime(),
        new Date(job.end_date).getTime()
      ]);

      const minDate = new Date(Math.min(...jobDates));
      const maxDate = new Date(Math.max(...jobDates));

      // Add buffer days
      minDate.setDate(minDate.getDate() - 3);
      maxDate.setDate(maxDate.getDate() + 3);

      const dates: string[] = [];
      let currentDate = new Date(minDate);
      
      while (currentDate <= maxDate) {
        dates.push(currentDate.toISOString().split("T")[0]);
        currentDate.setDate(currentDate.getDate() + 1);
      }

      setTimelineDates(dates);
      setJobs(existingJobs);
    };

    initializeTimeline();
  }, [existingJobs]);

  const expandTimeline = (direction: 1 | -1) => {
    setTimelineDates((prev) => {
      const newDates = [...prev];
      if (direction === -1) {
        const firstDate = new Date(prev[0]);
        firstDate.setDate(firstDate.getDate() - 1);
        newDates.unshift(firstDate.toISOString().split("T")[0]);
      } else {
        const lastDate = new Date(prev[prev.length - 1]);
        lastDate.setDate(lastDate.getDate() + 1);
        newDates.push(lastDate.toISOString().split("T")[0]);
      }
      return newDates;
    });
  };

  const formatDateForBackend = (date: string) => {
    return moment(date).format('YYYY-MM-DD');
  };

  const handleDragStart = (e: React.MouseEvent, id: number) => {
    setDraggingId(id);
    setStartX(e.clientX);
    const job = jobs.find((j) => j.id === id);
    if (job) setStartDate(job.start_date);
    document.body.style.cursor = "grabbing";
    document.body.style.userSelect = "none";
  };

  const handleResizeStart = (
    e: React.MouseEvent,
    id: number,
    side: "left" | "right"
  ) => {
    e.stopPropagation();
    setResizingId(id);
    setResizeSide(side);
    setStartX(e.clientX);
    const job = jobs.find((j) => j.id === id);
    if (job) {
      setStartWidth(job.total_workload / job.daily_capacity);
      setStartDate(job.start_date);
    }
    document.body.style.cursor = side === "left" ? "w-resize" : "e-resize";
    document.body.style.userSelect = "none";
  };

  const handleMouseMove = (e: MouseEvent) => {
    if (!ganttRef.current || (!draggingId && !resizingId)) return;

    const ganttRect = ganttRef.current.getBoundingClientRect();
    const dayWidth = ganttRect.width / timelineDates.length;
    const deltaX = e.clientX - startX;
    const deltaDays = deltaX / dayWidth;

    if (draggingId) {
      const newStart = new Date(startDate);
      newStart.setDate(newStart.getDate() + Math.floor(deltaDays));

      if (newStart < new Date(timelineDates[0])) {
        expandTimeline(-1);
      }
      if (newStart > new Date(timelineDates[timelineDates.length - 1])) {
        expandTimeline(1);
      }

      const formatted = newStart.toISOString().split("T")[0];
      const duration = dateDifferenceInDays(startDate, jobs.find(j => j.id === draggingId)?.end_date || startDate) + 1;
      const newEndDate = addDays(formatted, duration - 1);

      setJobs((prev) =>
        prev.map((job) =>
          job.id === draggingId ? { 
            ...job, 
            start_date: formatted,
            end_date: newEndDate
          } : job
        )
      );
    }

    if (resizingId && resizeSide) {
      const job = jobs.find((j) => j.id === resizingId);
      if (!job) return;

      if (resizeSide === "right") {
        const newWidthDays = Math.max(1, Math.round(startWidth + deltaDays));
        const newWorkload = newWidthDays * job.daily_capacity;
        const newEndDate = addDays(job.start_date, newWidthDays - 1);

        setJobs((prev) =>
          prev.map((j) =>
            j.id === resizingId ? { 
              ...j, 
              total_workload: newWorkload,
              end_date: newEndDate
            } : j
          )
        );
      } else {
        const newStart = new Date(startDate);
        newStart.setDate(newStart.getDate() + Math.floor(deltaDays));

        if (newStart < new Date(timelineDates[0])) {
          expandTimeline(-1);
        }

        const formatted = newStart.toISOString().split("T")[0];
        const newDuration = Math.max(1, startWidth - Math.floor(deltaDays));
        const newWorkload = newDuration * job.daily_capacity;

        setJobs((prev) =>
          prev.map((j) =>
            j.id === resizingId
              ? {
                  ...j,
                  start_date: formatted,
                  total_workload: newWorkload,
                  end_date: addDays(formatted, newDuration - 1)
                }
              : j
          )
        );
      }
    }
  };

  const handleMouseUp = async () => {
    if (draggingId) {
      const job = jobs.find((j) => j.id === draggingId);
      if (job) {
        try {
          await updateJob(draggingId, { 
            start_date: formatDateForBackend(job.start_date),
            end_date: formatDateForBackend(job.end_date)
          });
          onSuccess();
        } catch (error) {
          console.error("Failed to update job:", error);
        }
      }
      setDraggingId(null);
    }

    if (resizingId) {
      const job = jobs.find((j) => j.id === resizingId);
      if (job) {
        try {
          await updateJob(resizingId, {
            start_date: formatDateForBackend(job.start_date),
            end_date: formatDateForBackend(job.end_date),
            total_workload: job.total_workload,
          });
          onSuccess();
        } catch (error) {
          console.error("Failed to update job:", error);
        }
      }
      setResizingId(null);
      setResizeSide(null);
    }
    document.body.style.cursor = "";
    document.body.style.userSelect = "";
  };

  useEffect(() => {
    document.addEventListener("mousemove", handleMouseMove);
    document.addEventListener("mouseup", handleMouseUp);
    return () => {
      document.removeEventListener("mousemove", handleMouseMove);
      document.removeEventListener("mouseup", handleMouseUp);
    };
  });

  // Helper functions
  const dateDifferenceInDays = (start: string, end: string) => {
    const startDate = new Date(start);
    const endDate = new Date(end);
    const diffTime = endDate.getTime() - startDate.getTime();
    return Math.floor(diffTime / (1000 * 60 * 60 * 24));
  };

  const addDays = (dateStr: string, days: number) => {
    const date = new Date(dateStr);
    date.setDate(date.getDate() + days);
    return date.toISOString().split("T")[0];
  };

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr);
    return {
      day: date.getDate(),
      dayName: date.toLocaleDateString("en-US", { weekday: "short" }),
      month: date.toLocaleDateString("en-US", { month: "short" }),
    };
  };

  return (
    <div className="bg-white rounded-lg border border-gray-200 shadow-sm overflow-hidden">
      <div className="p-4 border-b border-gray-200">
        <h2 className="text-lg font-semibold text-gray-800">
          Interactive Gantt Chart
        </h2>
        <p className="text-sm text-gray-500">
          Drag tasks to reschedule, drag edges to adjust duration
          {draggingId && <span className="ml-2 text-blue-500">(Dragging)</span>}
          {resizingId && <span className="ml-2 text-blue-500">(Resizing)</span>}
        </p>
      </div>

      <div className="overflow-x-auto">
        <div ref={ganttRef} className="min-w-max">
          {/* Timeline Header */}
          <div className="flex border-b border-gray-200">
            <div className="w-48 flex-shrink-0 p-2 font-medium text-gray-500 text-sm">
              Task Name
            </div>
            {timelineDates.map((date) => {
              const { day, dayName, month } = formatDate(date);
              const isWeekend = [0, 6].includes(new Date(date).getDay());
              return (
                <div
                  key={date}
                  className={`w-16 flex-shrink-0 p-2 text-center border-r border-gray-200 ${
                    isWeekend ? "bg-gray-50" : ""
                  }`}
                >
                  <div className="text-xs font-medium text-gray-400">
                    {dayName}
                  </div>
                  <div
                    className={`text-sm font-semibold ${
                      day === 1 ? "text-blue-600" : "text-gray-700"
                    }`}
                  >
                    {day}
                  </div>
                  <div className="text-xs text-gray-400">{month}</div>
                </div>
              );
            })}
          </div>

          {/* Gantt Rows */}
          {jobs.map((job) => {
            const jobStart = new Date(job.start_date).toISOString().split("T")[0];
            const jobEnd = new Date(job.end_date).toISOString().split("T")[0];
            const durationDays = dateDifferenceInDays(jobStart, jobEnd) + 1;
            const isDragging = draggingId === job.id;

            return (
              <div
                key={job.id}
                className={`flex border-b border-gray-200 ${
                  isDragging ? "opacity-70" : "hover:bg-gray-50"
                }`}
              >
                <div className="w-48 flex-shrink-0 p-3 border-r border-gray-200">
                  <div className="font-medium text-gray-700">{job.name}</div>
                  <div className="text-xs text-gray-400">
                    {job.daily_capacity}h/day
                  </div>
                </div>

              <div className="flex relative">
  {timelineDates.map((date, index) => {
    const dateObj = new Date(date);
    const startObj = new Date(jobStart);
    const endObj = new Date(jobEnd);
    
    // Adjust start and end dates by +1 day
    const adjustedStartObj = new Date(startObj);
    adjustedStartObj.setDate(startObj.getDate() + 1);
    
    const adjustedEndObj = new Date(endObj);
    adjustedEndObj.setDate(endObj.getDate() + 1);
    
    const isFirstDay = date === adjustedStartObj.toISOString().split('T')[0];
    const isLastDay = date === adjustedEndObj.toISOString().split('T')[0];
    const isInRange = dateObj >= adjustedStartObj && dateObj <= adjustedEndObj;

    if (!isInRange) {
      return (
        <div
          key={index}
          className="w-16 flex-shrink-0 h-16 border-r border-gray-100"
        ></div>
      );
    }

    // Calculate duration with +1 day adjustment
    const adjustedDurationDays = dateDifferenceInDays(
      adjustedStartObj.toISOString().split('T')[0],
      adjustedEndObj.toISOString().split('T')[0]
    ) + 1;

    return (
      <div
        key={index}
        className={`w-16 flex-shrink-0 h-16 relative ${
          isFirstDay || isLastDay ? "bg-blue-100" : "bg-blue-50"
        }`}
      >
        {isFirstDay && (
          <>
            <div
              className="absolute left-0 top-0 bottom-0 w-4 cursor-w-resize bg-blue-300 hover:bg-blue-400"
              onMouseDown={(e) =>
                handleResizeStart(e, job.id, "left")
              }
            ></div>
            <span className="absolute top-1 left-1/2 transform -translate-x-1/2 text-xs font-medium text-blue-800">
              {adjustedDurationDays}d
            </span>
          </>
        )}
        <div
          className="absolute inset-0 cursor-move"
          onMouseDown={(e) => handleDragStart(e, job.id)}
        ></div>
        {isLastDay && (
          <div
            className="absolute right-0 top-0 bottom-0 w-4 cursor-e-resize bg-blue-300 hover:bg-blue-400"
            onMouseDown={(e) =>
              handleResizeStart(e, job.id, "right")
            }
          ></div>
        )}
      </div>
    );
  })}
</div>
              </div>
            );
          })}
        </div>
      </div>

      {jobs.length === 0 && (
        <div className="p-8 text-center text-gray-400">
          No tasks scheduled. Add tasks to see the timeline.
        </div>
      )}
    </div>
  );
};

export default InteractiveGantt;