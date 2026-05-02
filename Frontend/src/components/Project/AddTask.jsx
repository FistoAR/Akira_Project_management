import React, { useState, useEffect, useRef } from "react";
import { Check, X, Loader2, Trash2 } from "lucide-react";
import { useNotification } from "../NotificationContext";
import { useConfirm } from "../ConfirmContext";

export default function AddTask({
  onBack,
  currentEmployees = [],
  projectId,
  startDate,
  endDate,
  projectType,
  correctionDate,
}) {
  const { notify } = useNotification();
  const confirm = useConfirm();

  const [deletedTaskIds, setDeletedTaskIds] = useState([]);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const initialTasksRef = useRef(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showActivityBox, setShowActivityBox] = useState({});
  const [expandedTask, setExpandedTask] = useState(0);
  const [validationErrors, setValidationErrors] = useState({});
  const [activityValidationStatus, setActivityValidationStatus] = useState({});
  const [validatingActivity, setValidatingActivity] = useState({});
  const [hasExistingTasks, setHasExistingTasks] = useState(false);

  const [showTaskPointsInput, setShowTaskPointsInput] = useState({});

  const [isCostCategoryModalOpen, setIsCostCategoryModalOpen] = useState(false);
  const [costCategories, setCostCategories] = useState([]);
  const [costInputValue, setCostInputValue] = useState("");
  const [costSubmitting, setCostSubmitting] = useState(false);
  const [costError, setCostError] = useState("");
  const [costItemsToDelete, setCostItemsToDelete] = useState([]);
  const [costLoading, setCostLoading] = useState(false);
  const [editingCostId, setEditingCostId] = useState(null);
  const [editingCostText, setEditingCostText] = useState("");

  useEffect(() => {
    if (isCostCategoryModalOpen) {
      setCostItemsToDelete([]);
      setCostError("");
      setCostInputValue("");
      fetchCostCategories();
    }
  }, [isCostCategoryModalOpen]);
  const [taskPointInput, setTaskPointInput] = useState({});
  const [showActivityPointsInput, setShowActivityPointsInput] = useState({});
  const [activityPointInput, setActivityPointInput] = useState({});
  const [deadlineCrossed, setDeadlineCrossed] = useState(false);

  const getTodayDate = () => {
    const today = new Date();
    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, "0");
    const day = String(today.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  };

  const parseTo24 = (timeStr) => {
    if (!timeStr) return null;
    if (/^\d{1,2}:\d{2}$/.test(timeStr)) {
      const parts = timeStr.split(":");
      const hh = parts[0].padStart(2, "0");
      const mm = parts[1].padStart(2, "0");
      return `${hh}:${mm}`;
    }
    const ampm = timeStr.match(/(\d{1,2}:\d{2})\s*(AM|PM)/i);
    if (ampm) {
      let [_, t, ap] = ampm;
      let [h, m] = t.split(":");
      h = Number(h);
      if (ap.toUpperCase() === "AM") {
        if (h === 12) h = 0;
      } else {
        if (h !== 12) h = h + 12;
      }
      return `${String(h).padStart(2, "0")}:${m}`;
    }
    return null;
  };

  const calculateHours = (startDate, startTime, endDate, endTime) => {
    if (!startDate || !endDate) return 0;

    const normStart = parseTo24(startTime);
    const normEnd = parseTo24(endTime);

    const startHasTime = !!normStart;
    const endHasTime = !!normEnd;

    const startIsFull = !startHasTime || normStart === "00:00" || normStart === "00:00:00";
    const endIsFull = !endHasTime || normEnd === "23:59" || normEnd === "23:59:00";

    if (startIsFull && endIsFull) {
      const s = new Date(startDate + "T00:00");
      const e = new Date(endDate + "T00:00");
      const days = Math.floor((e - s) / (1000 * 60 * 60 * 24)) + 1;
      return days * 8;
    }

    const s = new Date(`${startDate}T${normStart || "00:00"}`);
    const e = new Date(`${endDate}T${normEnd || "23:59"}`);
    const diff = (e - s) / (1000 * 60 * 60);
    return diff > 0 ? Math.round(diff * 100) / 100 : 0;
  };

  const getEmployeeById = (id) => {
    return (
      currentEmployees.find(
        (e) => e._id === id || e.id === id || e.employeeId === id
      ) || null
    );
  };

  const calculateLabourBudgetArray = (employeeId, startDate, startTime, endDate, endTime) => {
    const emp = getEmployeeById(employeeId);
    if (!emp || emp.ctc === undefined || emp.ctc === null) return [];

    const ctcRaw = String(emp.ctc);
    const ctcNum = Number(ctcRaw.replace(/[^0-9.]/g, ""));
    if (!ctcNum || Number.isNaN(ctcNum) || ctcNum <= 0) return [];

    // Assumes CTC is ANNUAL; per-hour = annual_ctc / 12 months / 26 working days / 8 hours
    const perHour = ctcNum / (12 * 26 * 8);
    const hours = calculateHours(startDate, startTime, endDate, endTime);
    const cost = Math.round(hours * perHour * 100) / 100;
    return [{ costCategory: "Labour", cost }];
  };

  const isDeadlineCrossed = () => {
    if (!endDate) return false;
    const projectEndDate = new Date(endDate);
    projectEndDate.setHours(0, 0, 0, 0);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return today > projectEndDate;
  };

  const isTaskAfterCorrection = (taskCreatedAt, correctionDates) => {
    if (!correctionDates || correctionDates.length === 0) return false;
    if (!taskCreatedAt) return false;

    const latestCorrectionDate = correctionDates[correctionDates.length - 1];
    const correctionCreatedAt = new Date(latestCorrectionDate.createdAt);
    const taskCreated = new Date(taskCreatedAt);

    return taskCreated > correctionCreatedAt;
  };

  const getEffectiveDates = (
    taskCreatedAt,
    projectStartDate,
    projectEndDate,
    correctionDates
  ) => {
    const isAfterCorrection = isTaskAfterCorrection(
      taskCreatedAt,
      correctionDates
    );

    if (isAfterCorrection && correctionDates && correctionDates.length > 0) {
      const latestCorrection = correctionDates[correctionDates.length - 1];
      let endDateValue = latestCorrection.date;
      try {
        const cdDateObj = new Date(latestCorrection.date);
        const datePart = cdDateObj.toISOString().split("T")[0];
        endDateValue = datePart;
      } catch (e) {
        if (endDateValue && typeof endDateValue === "string") {
          endDateValue = endDateValue.split("T")[0];
        }
      }

      return {
        startDate: getTodayDate(),
        endDate: endDateValue,
        useCorrection: true,
      };
    }

    return {
      startDate: projectStartDate,
      endDate: projectEndDate,
      useCorrection: false,
    };
  };

  const getMinDate = (
    startDate,
    projectEndDate,
    correctionDates,
    taskCreatedAt = null
  ) => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const effectiveDates = getEffectiveDates(
      taskCreatedAt,
      startDate,
      projectEndDate,
      correctionDates
    );

    const sDate = new Date(effectiveDates.startDate);
    const eDate = new Date(effectiveDates.endDate);

    const formatDateLocal = (date) => {
      const offset = date.getTimezoneOffset();
      const local = new Date(date.getTime() - offset * 60000);
      return local.toISOString().split("T")[0];
    };

    if (effectiveDates.useCorrection) {
      return formatDateLocal(today);
    }

    if (!isNaN(sDate) && !isNaN(eDate) && sDate < today && today < eDate) {
      return formatDateLocal(today);
    }

    return !isNaN(sDate) ? formatDateLocal(sDate) : "";
  };

  const [tasks, setTasks] = useState([
    {
      id: 1,
      activities: [],
      employeeID: "",
      createdAt: new Date().toISOString(),
      startDate: getMinDate(startDate, endDate, correctionDate, null),
      endDate: (() => {
        const effectiveDates = getEffectiveDates(
          null,
          startDate,
          endDate,
          correctionDate
        );
        const endDateValue = effectiveDates.endDate;
        if (endDateValue && endDateValue.includes("T")) {
          return endDateValue.split("T")[0];
        }
        return endDateValue;
      })(),
      startTime: "",
      endTime: "",
      duration: "",
      taskName: "",
      description: "",
      budget: 0,
      employees: "",
      canAddNext: false,
      percentage: 0,
      isLocked: false,
      isExisting: false,
      points: [],
    },
  ]);

  const canEditEndDate = (
    taskEndDate,
    projectEndDate,
    correctionDates,
    taskCreatedAt = null
  ) => {
    if (!taskEndDate || !projectEndDate) return true;

    const normalizeLocalDate = (d) => {
      const date = new Date(d);
      const offset = date.getTimezoneOffset();
      return new Date(date.getTime() - offset * 60000);
    };

    const today = normalizeLocalDate(new Date());
    today.setHours(0, 0, 0, 0);

    const effectiveDates = getEffectiveDates(
      taskCreatedAt,
      projectEndDate,
      projectEndDate,
      correctionDates
    );
    const effectiveProjectEnd = normalizeLocalDate(effectiveDates.endDate);
    const taskEnd = normalizeLocalDate(taskEndDate);

    return effectiveProjectEnd >= today && effectiveProjectEnd >= taskEnd;
  };

  const calculateDuration = (startDate, startTime, endDate, endTime) => {
    if (!startDate || !endDate) return "";

    const start = new Date(`${startDate}T${startTime || "00:00"}`);
    const end = new Date(`${endDate}T${endTime || "23:59"}`);

    if (end <= start) return "Invalid duration";

    const diffMs = end - start;
    const hours = Math.floor(diffMs / (1000 * 60 * 60));
    const minutes = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));

    const days = Math.floor(hours / 24);
    const remainingHours = hours % 24;

    if (days > 0) {
      return `${days}d ${remainingHours}h ${minutes}m`;
    } else {
      return `${hours}h ${minutes}m`;
    }
  };

  const isFieldLocked = (taskIndex, activityIndex = null) => {
    const task = tasks[taskIndex];

    if (activityIndex !== null) {
      const activity = task.activities[activityIndex];
      return (activity?.percentage || 0) > 0;
    }
    return (task?.percentage || 0) > 0;
  };

  const handleAddTaskPoint = (taskIndex) => {
    const pointText = taskPointInput[taskIndex]?.trim();
    if (!pointText) {
      notify({ title: "Warning", message: "Please enter a point" });
      return;
    }

    const newTasks = [...tasks];
    if (!newTasks[taskIndex].points) {
      newTasks[taskIndex].points = [];
    }
    newTasks[taskIndex].points.push({ text: pointText, completed: false });
    setTasks(newTasks);

    setTaskPointInput((prev) => ({ ...prev, [taskIndex]: "" }));
  };

  const handleRemoveTaskPoint = (taskIndex, pointIndex) => {
    const newTasks = [...tasks];
    newTasks[taskIndex].points.splice(pointIndex, 1);
    setTasks(newTasks);
  };

  const handleAddActivityPoint = (taskIndex, activityIndex) => {
    const pointText =
      activityPointInput[`${taskIndex}_${activityIndex}`]?.trim();
    if (!pointText) {
      notify({ title: "Warning", message: "Please enter a point" });
      return;
    }

    const newTasks = [...tasks];
    if (!newTasks[taskIndex].activities[activityIndex].points) {
      newTasks[taskIndex].activities[activityIndex].points = [];
    }
    newTasks[taskIndex].activities[activityIndex].points.push({
      text: pointText,
      completed: false,
    });
    setTasks(newTasks);

    setActivityPointInput((prev) => ({
      ...prev,
      [`${taskIndex}_${activityIndex}`]: "",
    }));
  };

  const handleRemoveActivityPoint = (taskIndex, activityIndex, pointIndex) => {
    const newTasks = [...tasks];
    newTasks[taskIndex].activities[activityIndex].points.splice(pointIndex, 1);
    setTasks(newTasks);
  };

  const checkEmployeeAvailability = async (
    employeeId,
    startDate,
    startTime,
    endDate,
    endTime,
    isActivityReport,
    excludeId
  ) => {
    try {
      const response = await fetch(
        `${import.meta.env.VITE_API_BASE_URL}/tasks/check-availability`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            employeeId,
            startDate,
            startTime,
            endDate,
            endTime,
            projectId,
            projectType,
            isActivityReport,
            excludeId,
          }),
        }
      );

      const data = await response.json();
      return data;
    } catch (error) {
      console.error("Error checking availability:", error);
      return { available: true, conflicts: [] };
    }
  };

  // ---------------------- Cost categories handlers ----------------------
  const fetchCostCategories = async () => {
    try {
      setCostLoading(true);
      const res = await fetch(`${import.meta.env.VITE_API_BASE_URL}/costcategory`);
      const data = await res.json();
      setCostCategories(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error("Error fetching cost categories:", err);
      setCostError("Failed to fetch categories");
    } finally {
      setCostLoading(false);
    }
  };

  const handleAddCostCategory = async () => {
    const newCat = costInputValue.trim();
    if (!newCat) return notify({ title: "Warning", message: "Category cannot be empty." });
    if (costCategories.some((c) => c.category.toLowerCase() === newCat.toLowerCase())) {
      return notify({ title: "Warning", message: `"${newCat}" already exists.` });
    }

    setCostSubmitting(true);
    try {
      const res = await fetch(`${import.meta.env.VITE_API_BASE_URL}/costcategory`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ category: newCat }),
      });
      const result = await res.json();
      if (res.ok && result.success) {
        notify({ title: "Success", message: "Category added" });
        setCostInputValue("");
        fetchCostCategories();
      } else {
        notify({ title: "Error", message: result.message || "Failed to add category" });
      }
    } catch (err) {
      console.error("Error adding cost category:", err);
      notify({ title: "Error", message: "Failed to add category" });
    } finally {
      setCostSubmitting(false);
    }
  };

  const toggleCostItemForDeletion = (id) => {
    setCostItemsToDelete((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      return [...prev, id];
    });
  };

  const handleDeleteCostCategory = async (id) => {
    setCostSubmitting(true);
    try {
      const res = await fetch(`${import.meta.env.VITE_API_BASE_URL}/costcategory/${id}`, {
        method: "DELETE",
      });
      const result = await res.json();
      if (res.ok) {
        notify({ title: "Success", message: "Category deleted" });
        setCostItemsToDelete((prev) => prev.filter((x) => x !== id));
        fetchCostCategories();
      } else {
        notify({ title: "Error", message: result.message || "Failed to delete category" });
      }
    } catch (err) {
      console.error("Error deleting cost category:", err);
      notify({ title: "Error", message: "Failed to delete category" });
    } finally {
      setCostSubmitting(false);
    }
  };

  const handleUpdateCostCategory = async (id, newName) => {
    const trimmed = newName.trim();
    if (!trimmed) return notify({ title: "Warning", message: "Category cannot be empty." });
    setCostSubmitting(true);
    try {
      const res = await fetch(`${import.meta.env.VITE_API_BASE_URL}/costcategory/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ category: trimmed }),
      });
      const result = await res.json();
      if (res.ok && result.success) {
        notify({ title: "Success", message: "Category updated" });
        fetchCostCategories();
      } else {
        notify({ title: "Error", message: result.message || "Failed to update category" });
      }
    } catch (err) {
      console.error("Error updating cost category:", err);
      notify({ title: "Error", message: "Failed to update category" });
    } finally {
      setCostSubmitting(false);
    }
  };

  const handleCostKeyPress = (e) => {
    if (e.key === "Enter") handleAddCostCategory();
  };  const checkEmployeeConflictAcrossTasks = (
    employeeId,
    startDate,
    startTime,
    endDate,
    endTime,
    excludeTaskIndex,
    excludeActivityIndex = null
  ) => {
    if (!employeeId || !startDate || !endDate) {
      return { hasConflict: false, conflicts: [] };
    }

    const currentStartTime = startTime || "00:00";
    const currentEndTime = endTime || "23:59";

    const currentStart = new Date(`${startDate}T${currentStartTime}`);
    const currentEnd = new Date(`${endDate}T${currentEndTime}`);
    const conflicts = [];

    tasks.forEach((task, taskIdx) => {
      if (taskIdx !== excludeTaskIndex && task.employees === employeeId) {
        if (task.startDate && task.endDate) {
          const taskStartTime = task.startTime || "00:00";
          const taskEndTime = task.endTime || "23:59";
          const taskStart = new Date(`${task.startDate}T${taskStartTime}`);
          const taskEnd = new Date(`${task.endDate}T${taskEndTime}`);

          if (currentStart < taskEnd && currentEnd > taskStart) {
            conflicts.push(
              `Task ${taskIdx + 1}: ${task.taskName || "Untitled"}`
            );
          }
        }
      }

      task.activities.forEach((activity, actIdx) => {
        if (taskIdx === excludeTaskIndex && actIdx === excludeActivityIndex)
          return;

        if (
          activity.employee === employeeId &&
          activity.startDate &&
          activity.endDate
        ) {
          const actStartTime = activity.startTime || "00:00";
          const actEndTime = activity.endTime || "23:59";
          const actStart = new Date(`${activity.startDate}T${actStartTime}`);
          const actEnd = new Date(`${activity.endDate}T${actEndTime}`);

          if (currentStart < actEnd && currentEnd > actStart) {
            conflicts.push(`Task ${taskIdx + 1} - Activity ${actIdx + 1}`);
          }
        }
      });
    });

    return { hasConflict: conflicts.length > 0, conflicts };
  };

  const validateActivityTimeWithinTask = (taskIndex, activityIndex) => {
    const task = tasks[taskIndex];
    const activity = task.activities[activityIndex];

    if (!activity.startDate || !activity.endDate) {
      return { valid: true, message: "" };
    }

    if (!task.startDate || !task.endDate) {
      return { valid: true, message: "" };
    }

    const taskStartTime = task.startTime || "00:00";
    const taskEndTime = task.endTime || "23:59";
    const activityStartTime = activity.startTime || "00:00";
    const activityEndTime = activity.endTime || "23:59";

    const taskStart = new Date(`${task.startDate}T${taskStartTime}`);
    const taskEnd = new Date(`${task.endDate}T${taskEndTime}`);
    const activityStart = new Date(
      `${activity.startDate}T${activityStartTime}`
    );
    const activityEnd = new Date(`${activity.endDate}T${activityEndTime}`);

    if (activityStart < taskStart || activityEnd > taskEnd) {
      return {
        valid: false,
        message: "Activity date/time must be within task date/time range",
      };
    }

    return { valid: true, message: "" };
  };

  const checkTaskFieldsForAddNext = (taskIndex) => {
    const task = tasks[taskIndex];

    const hasTaskName = task.taskName && task.taskName.trim() !== "";
    const hasStartDate = task.startDate !== "";
    const hasEndDate = task.endDate !== "";
    const hasEmployee =
      (task.employees && task.employees.trim() !== "") ||
      (task.activities.length > 0 &&
        task.activities.every((act) => act.employee !== ""));

    return hasTaskName && hasStartDate && hasEndDate && hasEmployee;
  };

  const canEnableActivityButton = (taskIndex) => {
    const task = tasks[taskIndex];
    return task.taskName && task.taskName.trim() !== "";
  };

  const updateTaskCanAddNext = (taskIndex) => {
    const newTasks = [...tasks];
    newTasks[taskIndex].canAddNext = checkTaskFieldsForAddNext(taskIndex);
    setTasks(newTasks);
  };

  const handleTaskDateChange = (taskIndex, field, value) => {
    const newTasks = [...tasks];

    if (["startDate", "endDate", "startTime", "endTime"].includes(field)) {
      const tempTask = { ...newTasks[taskIndex], [field]: value };

      if (tempTask.activities.length > 0) {
        const taskStartTime = tempTask.startTime || "00:00";
        const taskEndTime = tempTask.endTime || "23:59";
        const taskStart = new Date(`${tempTask.startDate}T${taskStartTime}`);
        const taskEnd = new Date(`${tempTask.endDate}T${taskEndTime}`);

        const invalidActivities = tempTask.activities.filter(
          (activity, idx) => {
            if (!activity.startDate || !activity.endDate) return false;

            const actStartTime = activity.startTime || "00:00";
            const actEndTime = activity.endTime || "23:59";
            const actStart = new Date(`${activity.startDate}T${actStartTime}`);
            const actEnd = new Date(`${activity.endDate}T${actEndTime}`);

            return actStart < taskStart || actEnd > taskEnd;
          }
        );

        if (invalidActivities.length > 0) {
          notify({
            title: "Warning",
            message: `Cannot change task duration. ${invalidActivities.length} activity(ies) fall outside the new time range. Please adjust activities first.`,
          });
          return;
        }
      }
    }

    newTasks[taskIndex][field] = value;

    if (["startDate", "startTime", "endDate", "endTime"].includes(field)) {
      const { startDate, startTime, endDate, endTime } = newTasks[taskIndex];
      newTasks[taskIndex].duration = calculateDuration(
        startDate,
        startTime,
        endDate,
        endTime
      );

      // Auto-clear employee if percentage indicates some work already logged
      if (
        newTasks[taskIndex].activities.length === 0 &&
        newTasks[taskIndex].employees &&
        newTasks[taskIndex].percentage < 1
      ) {
        newTasks[taskIndex].employees = "";
      }

      // Recompute calculated budget for tasks without activities
      if (newTasks[taskIndex].activities.length === 0 && newTasks[taskIndex].employees) {
        newTasks[taskIndex].calculatedBudget = calculateLabourBudgetArray(
          newTasks[taskIndex].employees,
          newTasks[taskIndex].startDate,
          newTasks[taskIndex].startTime,
          newTasks[taskIndex].endDate,
          newTasks[taskIndex].endTime
        );
      } else {
        newTasks[taskIndex].calculatedBudget = [];
      }
    }

    setTasks(newTasks);
    updateTaskCanAddNext(taskIndex);
  };

  const handleTaskEmployeeChange = async (taskIndex, employeeId) => {
    const newTasks = [...tasks];
    const task = newTasks[taskIndex];

    if (!task.taskName || task.taskName.trim() === "") {
      notify({
        title: "Warning",
        message: "Please enter task name before assigning employee",
      });
      return;
    }

    if (!task.startDate || !task.endDate) {
      notify({
        title: "Warning",
        message: "Please select start and end dates before assigning employee",
      });
      return;
    }

    if (task.startDate && task.endDate) {
      const availability = await checkEmployeeAvailability(
        employeeId,
        task.startDate,
        task.startTime || "00:00",
        task.endDate,
        task.endTime || "23:59",
        false,
        task.id ?? null
      );

      if (!availability.available && availability.conflicts.length > 0) {
        notify({
          title: "Info",
          message: `Employee is already assigned to: ${availability.conflicts.map(
            (c) =>
              c.activityName
                ? `Project : ${c.projectName} | Task: ${c.taskName} | Activity : ${c.activityName}`
                : `Project : ${c.projectName} | Task: ${c.taskName} `
          )}`,
        });

        // return;
      } else if (!availability.available) {
        notify({
          title: "Info",
          message: availability.message,
        });
        // return;
      }
    }

    const localConflict = checkEmployeeConflictAcrossTasks(
      employeeId,
      task.startDate,
      task.startTime || "00:00",
      task.endDate,
      task.endTime || "23:59",
      taskIndex
    );

    if (localConflict.hasConflict) {
      notify({
        title: "Info",
        message: `Employee has time conflict with: ${localConflict.conflicts.join(
          ", "
        )}`,
      });
      // return;
    }

    task.employees = employeeId;

    // compute calculated budget immediately for this task if no activities
    if (task.activities.length === 0 && employeeId) {
      task.calculatedBudget = calculateLabourBudgetArray(
        employeeId,
        task.startDate,
        task.startTime,
        task.endDate,
        task.endTime
      );

      // if calculation returned nothing, show a hint for missing CTC
      task.ctcMissing = !(task.calculatedBudget && task.calculatedBudget.length > 0);
      if (task.ctcMissing) {
        notify({ title: "Warning", message: "Selected employee has no CTC set — budget cannot be calculated." });
      }
    } else {
      task.calculatedBudget = [];
      task.ctcMissing = false;
    }

    setTasks(newTasks);
    updateTaskCanAddNext(taskIndex);
  };

  const handleActivityChange = async (
    taskIndex,
    activityIndex,
    field,
    value
  ) => {
    const newTasks = [...tasks];
    newTasks[taskIndex].activities[activityIndex][field] = value;

    const activity = newTasks[taskIndex].activities[activityIndex];

    if (["startDate", "startTime", "endDate", "endTime", "employee"].includes(field)) {
      activity.duration = calculateDuration(
        activity.startDate,
        activity.startTime,
        activity.endDate,
        activity.endTime
      );

      // Recalculate activity labour budget immediately (for preview)
      activity.calculatedBudget = calculateLabourBudgetArray(
        activity.employee,
        activity.startDate,
        activity.startTime,
        activity.endDate,
        activity.endTime
      );
      activity.ctcMissing = !(activity.calculatedBudget && activity.calculatedBudget.length > 0);
      if (activity.ctcMissing && activity.employee) {
        // show a subtle notification if CTC is missing
        // (don't spam the user on every keystroke; only alert when employee is selected)
        notify({ title: "Warning", message: "Selected activity employee has no CTC set — budget cannot be calculated." });
      }

      const timeValidation = validateActivityTimeWithinTask(
        taskIndex,
        activityIndex
      );
      if (!timeValidation.valid) {
        setValidationErrors((prev) => ({
          ...prev,
          [`activity_${taskIndex}_${activityIndex}_time`]:
            timeValidation.message,
        }));
      } else {
        setValidationErrors((prev) => {
          const newErrors = { ...prev };
          delete newErrors[`activity_${taskIndex}_${activityIndex}_time`];
          return newErrors;
        });
      }

      setActivityValidationStatus((prev) => ({
        ...prev,
        [`${taskIndex}_${activityIndex}`]: false,
      }));
    }

    if (field === "employee") {
      const task = newTasks[taskIndex];
      const conflicts = [];

      if (activity.startDate && activity.endDate) {
        task.activities.forEach((act, idx) => {
          if (idx === activityIndex) return;

          if (act.employee === value && act.startDate && act.endDate) {
            const currentStartTime = activity.startTime || "00:00";
            const currentEndTime = activity.endTime || "23:59";
            const actStartTime = act.startTime || "00:00";
            const actEndTime = act.endTime || "23:59";

            const currentStart = new Date(
              `${activity.startDate}T${currentStartTime}`
            );
            const currentEnd = new Date(
              `${activity.endDate}T${currentEndTime}`
            );
            const actStart = new Date(`${act.startDate}T${actStartTime}`);
            const actEnd = new Date(`${act.endDate}T${actEndTime}`);

            if (currentStart < actEnd && currentEnd > actStart) {
              conflicts.push(`Activity ${idx + 1}`);
            }
          }
        });
      }

      if (conflicts.length > 0) {
        setValidationErrors((prev) => ({
          ...prev,
          [`activity_${taskIndex}_${activityIndex}_employee`]: `Conflicts with ${conflicts.join(
            ", "
          )}`,
        }));
      } else {
        setValidationErrors((prev) => {
          const newErrors = { ...prev };
          delete newErrors[`activity_${taskIndex}_${activityIndex}_employee`];
          return newErrors;
        });
      }

      setActivityValidationStatus((prev) => ({
        ...prev,
        [`${taskIndex}_${activityIndex}`]: false,
      }));
    }

    setTasks(newTasks);

    updateTaskCanAddNext(taskIndex);
  };

  const validateActivity = async (taskIndex, activityIndex) => {
    const activity = tasks[taskIndex].activities[activityIndex];

    if (!activity.activityName || activity.activityName.trim() === "") {
      notify({ title: "Warning", message: "Activity name is required" });
      return;
    }

    if (!activity.employee) {
      notify({ title: "Warning", message: "Employee must be assigned" });
      return;
    }

    if (!activity.startDate || !activity.endDate) {
      notify({
        title: "Warning",
        message: "Please complete start date and end date",
      });
      return;
    }

    const timeValidation = validateActivityTimeWithinTask(
      taskIndex,
      activityIndex
    );
    if (!timeValidation.valid) {
      notify({ title: "Warning", message: timeValidation.message });
      return;
    }

    const task = tasks[taskIndex];
    const conflicts = [];
    task.activities.forEach((act, idx) => {
      if (idx === activityIndex) return;

      if (act.employee === activity.employee && act.startDate && act.endDate) {
        const currentStartTime = activity.startTime || "00:00";
        const currentEndTime = activity.endTime || "23:59";
        const actStartTime = act.startTime || "00:00";
        const actEndTime = act.endTime || "23:59";

        const currentStart = new Date(
          `${activity.startDate}T${currentStartTime}`
        );
        const currentEnd = new Date(`${activity.endDate}T${currentEndTime}`);
        const actStart = new Date(`${act.startDate}T${actStartTime}`);
        const actEnd = new Date(`${act.endDate}T${actEndTime}`);

        if (currentStart < actEnd && currentEnd > actStart) {
          conflicts.push(`Activity ${idx + 1}`);
        }
      }
    });

    if (conflicts.length > 0) {
      notify({
        title: "Info",
        message: `Employee conflicts with ${conflicts.join(", ")}`,
      });
      // return;
    }

    setValidatingActivity((prev) => ({
      ...prev,
      [`${taskIndex}_${activityIndex}`]: true,
    }));

    try {
      const availability = await checkEmployeeAvailability(
        activity.employee,
        activity.startDate,
        activity.startTime || "00:00",
        activity.endDate,
        activity.endTime || "23:59",
        true,
        activity._id ?? null
      );

      if (!availability.available && availability.conflicts.length > 0) {
        notify({
          title: "Info",
          message: `Employee is already assigned to: ${availability.conflicts.map(
            (c) =>
              c.activityName
                ? `Project : ${c.projectName} | Task: ${c.taskName} | Activity : ${c.activityName}`
                : `Project : ${c.projectName} | Task: ${c.taskName} `
          )}`,
        });

        setValidatingActivity((prev) => ({
          ...prev,
          [`${taskIndex}_${activityIndex}`]: false,
        }));
        // return;
      } else if (!availability.available) {
        notify({
          title: "Info",
          message: availability.message,
        });
        setValidatingActivity((prev) => ({
          ...prev,
          [`${taskIndex}_${activityIndex}`]: false,
        }));
        // return;
      }

      const localConflict = checkEmployeeConflictAcrossTasks(
        activity.employee,
        activity.startDate,
        activity.startTime,
        activity.endDate,
        activity.endTime,
        taskIndex,
        activityIndex
      );

      if (localConflict.hasConflict) {
        notify({
          title: "Info",
          message: `Employee has time conflict with: ${localConflict.conflicts.join(
            ", "
          )}`,
        });
        setValidatingActivity((prev) => ({
          ...prev,
          [`${taskIndex}_${activityIndex}`]: false,
        }));
        // return;
      }

      setValidationErrors((prev) => {
        const newErrors = { ...prev };
        delete newErrors[`activity_${taskIndex}_${activityIndex}_employee`];
        delete newErrors[`activity_${taskIndex}_${activityIndex}_time`];
        return newErrors;
      });

      setTimeout(() => {
        setActivityValidationStatus((prev) => ({
          ...prev,
          [`${taskIndex}_${activityIndex}`]: true,
        }));
        setValidatingActivity((prev) => ({
          ...prev,
          [`${taskIndex}_${activityIndex}`]: false,
        }));

        // Compute and store calculated labour budget for this activity
        setTasks((prevTasks) => {
          const newTasks = [...prevTasks];
          const newTask = { ...newTasks[taskIndex] };
          newTasks[taskIndex] = newTask;
          newTask.activities = [...(newTask.activities || [])];
          const act = { ...(newTask.activities[activityIndex] || {}) };
          act.calculatedBudget = calculateLabourBudgetArray(
            act.employee,
            act.startDate,
            act.startTime,
            act.endDate,
            act.endTime
          );
          newTask.activities[activityIndex] = act;
          return newTasks;
        });
      }, 1000);
    } catch (error) {
      setValidatingActivity((prev) => ({
        ...prev,
        [`${taskIndex}_${activityIndex}`]: false,
      }));
      notify({ title: "Error", message: "Validation failed" });
    }
  };

  const toggleActivity = (taskIndex) => {
    const newTasks = [...tasks];
    const currentState = showActivityBox[taskIndex];

    if (!currentState) {
      if (!canEnableActivityButton(taskIndex)) {
        notify({
          title: "Warning",
          message:
            "Please fill task name, start date, end date, and description before adding activities",
        });
        return;
      }

      newTasks[taskIndex].employees = "";

      if (newTasks[taskIndex].activities.length === 0) {
        const task = newTasks[taskIndex];
        newTasks[taskIndex].activities.push({
          activityName: "",
          employee: "",
          startDate: task.startDate || "",
          startTime: task.startTime || "",
          endDate: task.endDate || "",
          endTime: task.endTime || "",
          duration: calculateDuration(
            task.startDate,
            task.startTime,
            task.endDate,
            task.endTime
          ),
          description: "",
          budget: 0,
          points: [],
        });
      }

      setShowActivityBox((prev) => ({ ...prev, [taskIndex]: true }));
    } else {
      newTasks[taskIndex].activities = [];
      newTasks[taskIndex].employees = "";

      setShowActivityBox((prev) => ({ ...prev, [taskIndex]: false }));

      setActivityValidationStatus((prev) => {
        const newStatus = { ...prev };
        Object.keys(newStatus).forEach((key) => {
          if (key.startsWith(`${taskIndex}_`)) {
            delete newStatus[key];
          }
        });
        return newStatus;
      });

      setValidationErrors((prev) => {
        const newErrors = { ...prev };
        Object.keys(newErrors).forEach((key) => {
          if (key.startsWith(`activity_${taskIndex}_`)) {
            delete newErrors[key];
          }
        });
        return newErrors;
      });
    }

    setTasks(newTasks);
    updateTaskCanAddNext(taskIndex);
  };

  const canAddActivity = (taskIndex) => {
    const task = tasks[taskIndex];
    if (task.activities.length === 0) return false;

    const lastActivityIndex = task.activities.length - 1;
    return (
      activityValidationStatus[`${taskIndex}_${lastActivityIndex}`] === true
    );
  };

  const addActivity = (taskIndex) => {
    if (!canAddActivity(taskIndex)) {
      notify({
        title: "Warning",
        message: "Please validate the previous activity first",
      });
      return;
    }

    const newTasks = [...tasks];
    const task = newTasks[taskIndex];
    newTasks[taskIndex].activities.push({
      activityName: "",
      employee: "",
      startDate: task.startDate || "",
      startTime: task.startTime || "",
      endDate: task.endDate || "",
      endTime: task.endTime || "",
      duration: "",
      description: "",
      budget: 0,
      points: [],
    });
    setTasks(newTasks);
  };

  const removeActivity = async (taskIndex, activityIndex) => {
    const newTasks = [...tasks];

    if (newTasks[taskIndex].activities.length === 1) {
      notify({
        title: "Warning",
        message: "At least one activity is required",
      });
      return;
    }

    const ok = await confirm({
      type: "error",
      title: `Are you sure want to delete this activity ?`,
      message: "This action cannot be undone.\nAre you sure?",
      confirmText: "Yes, Delete",
      cancelText: "Cancel",
    });

    if (!ok) {
      return;
    }

    newTasks[taskIndex].activities.splice(activityIndex, 1);
    setTasks(newTasks);

    setActivityValidationStatus((prev) => {
      const newStatus = { ...prev };

      delete newStatus[`${taskIndex}_${activityIndex}`];

      const remainingActivities = newTasks[taskIndex].activities.length;
      for (let i = activityIndex; i < remainingActivities; i++) {
        const oldKey = `${taskIndex}_${i + 1}`;
        const newKey = `${taskIndex}_${i}`;

        if (newStatus[oldKey] !== undefined) {
          newStatus[newKey] = newStatus[oldKey];
          delete newStatus[oldKey];
        }
      }

      return newStatus;
    });

    setValidatingActivity((prev) => {
      const newValidating = { ...prev };
      delete newValidating[`${taskIndex}_${activityIndex}`];

      const remainingActivities = newTasks[taskIndex].activities.length;
      for (let i = activityIndex; i < remainingActivities; i++) {
        const oldKey = `${taskIndex}_${i + 1}`;
        const newKey = `${taskIndex}_${i}`;

        if (newValidating[oldKey] !== undefined) {
          newValidating[newKey] = newValidating[oldKey];
          delete newValidating[oldKey];
        }
      }

      return newValidating;
    });

    setActivityPointInput((prev) => {
      const newInput = { ...prev };
      delete newInput[`${taskIndex}_${activityIndex}`];

      const remainingActivities = newTasks[taskIndex].activities.length;
      for (let i = activityIndex; i < remainingActivities; i++) {
        const oldKey = `${taskIndex}_${i + 1}`;
        const newKey = `${taskIndex}_${i}`;

        if (newInput[oldKey] !== undefined) {
          newInput[newKey] = newInput[oldKey];
          delete newInput[oldKey];
        }
      }

      return newInput;
    });

    setShowActivityPointsInput((prev) => {
      const newShow = { ...prev };
      delete newShow[`${taskIndex}_${activityIndex}`];

      const remainingActivities = newTasks[taskIndex].activities.length;
      for (let i = activityIndex; i < remainingActivities; i++) {
        const oldKey = `${taskIndex}_${i + 1}`;
        const newKey = `${taskIndex}_${i}`;

        if (newShow[oldKey] !== undefined) {
          newShow[newKey] = newShow[oldKey];
          delete newShow[oldKey];
        }
      }

      return newShow;
    });

    setValidationErrors((prev) => {
      const newErrors = { ...prev };

      Object.keys(newErrors).forEach((key) => {
        if (key.startsWith(`activity_${taskIndex}_${activityIndex}`)) {
          delete newErrors[key];
        }
      });

      const remainingActivities = newTasks[taskIndex].activities.length;
      for (let i = activityIndex; i < remainingActivities; i++) {
        Object.keys(newErrors).forEach((key) => {
          if (key.startsWith(`activity_${taskIndex}_${i + 1}_`)) {
            const newKey = key.replace(
              `activity_${taskIndex}_${i + 1}_`,
              `activity_${taskIndex}_${i}_`
            );
            newErrors[newKey] = newErrors[key];
            delete newErrors[key];
          }
        });
      }

      return newErrors;
    });

    updateTaskCanAddNext(taskIndex);
  };

  const removeTask = async (taskIndex) => {
    if (tasks.length < 1) {
      notify({
        title: "Warning",
        message: "There is no task to remove",
      });
      return;
    }

    const ok = await confirm({
      type: "error",
      title: `Are you sure want to delete this task ?`,
      message: "This action cannot be undone.\nAre you sure?",
      confirmText: "Yes, Delete",
      cancelText: "Cancel",
    });

    if (!ok) {
      return;
    }

    const taskToRemove = tasks[taskIndex];

    if (taskToRemove.isExisting && taskToRemove.id) {
      setDeletedTaskIds((prev) => [...prev, taskToRemove.id]);
    }

    const newTasks = tasks.filter((_, idx) => idx !== taskIndex);
    setTasks(newTasks);

    if (expandedTask === taskIndex) {
      setExpandedTask(0);
    } else if (expandedTask > taskIndex) {
      setExpandedTask(expandedTask - 1);
    }

    const newShowActivityBox = {};
    Object.keys(showActivityBox).forEach((key) => {
      const index = parseInt(key);
      if (index < taskIndex) {
        newShowActivityBox[index] = showActivityBox[key];
      } else if (index > taskIndex) {
        newShowActivityBox[index - 1] = showActivityBox[key];
      }
    });
    setShowActivityBox(newShowActivityBox);
  };

  const handleAddTask = () => {
    const lastTaskIndex = tasks.length - 1;
    if (tasks.length > 0 && !tasks[lastTaskIndex].canAddNext) {
      notify({
        title: "Warning",
        message:
          "Please complete all required fields in the current task before adding a new one",
      });
      return;
    }

    const userData =
      sessionStorage.getItem("user") || localStorage.getItem("user");
    const employeeId = userData ? JSON.parse(userData).id : "";

    const newTaskCreatedAt = new Date().toISOString();
    const effectiveDates = getEffectiveDates(
      newTaskCreatedAt,
      startDate,
      endDate,
      correctionDate
    );

    const newTask = {
      id: Date.now(),
      activities: [],
      employeeID: employeeId,
      createdAt: newTaskCreatedAt,
      startDate: getMinDate(
        startDate,
        endDate,
        correctionDate,
        newTaskCreatedAt
      ),
      endDate: effectiveDates.endDate,
      startTime: "",
      endTime: "",
      duration: "",
      taskName: "",
      description: "",
      employees: "",
      canAddNext: false,
      budget: 0,
      percentage: 0,
      isLocked: false,
      isExisting: false,
      points: [],
    };

    const newTasks = [...tasks, newTask];
    setTasks(newTasks);
    setExpandedTask(tasks.length);
  };

  const toggleExpandTask = (index) => {
    setExpandedTask((prev) => (prev === index ? null : index));
  };

  useEffect(() => {
    const userData =
      sessionStorage.getItem("user") || localStorage.getItem("user");
    if (userData) {
      try {
        const parsedUser = JSON.parse(userData);
        const employeeId = parsedUser.id;
        setTasks((prevTasks) =>
          prevTasks.map((task) => ({
            ...task,
            employeeID: employeeId,
          }))
        );
      } catch (error) {
        console.error("Error parsing user data:", error);
      }
    }

    const fetchExistingTasks = async () => {
      if (!projectId) return;

      try {
        const response = await fetch(
          `${import.meta.env.VITE_API_BASE_URL}/tasks/project/${projectId}`
        );
        const data = await response.json();

        // Check if deadline is crossed
        const hasDeadlineCrossed = isDeadlineCrossed();
        setDeadlineCrossed(hasDeadlineCrossed);

        if (response.ok && data.success && data.tasks.length > 0) {
          const formattedTasks = data.tasks.map((task, index) => {
            const hasActivityProgress = task.activities?.some(
              (act) => (act.percentage || 0) > 0
            );
            const isTaskLocked =
              (task.percentage || 0) > 0 || hasActivityProgress;

            let employeeString = "";
            if (Array.isArray(task.employee) && task.employee.length > 0) {
              employeeString = task.employee[0];
            } else if (typeof task.employee === "string") {
              employeeString = task.employee;
            }

            // compute per-activity and task-level calculated budgets for immediate UI display
            const formattedActivities = (task.activities || []).map((act) => {
              const calc = calculateLabourBudgetArray(
                act.employee,
                act.startDate,
                act.startTime,
                act.endDate,
                act.endTime
              );
              return {
                ...act,
                calculatedBudget: calc,
              };
            });

            const taskCalc = (task.activities || []).length === 0 && employeeString ? calculateLabourBudgetArray(
              employeeString,
              task.startDate,
              task.startTime,
              task.endDate,
              task.endTime
            ) : [];

            return {
              id: task._id || index + 1,
              activities: formattedActivities,
              employeeID: task.employeeID || "",
              createdAt: task.createdAt || task.createdDate || "",
              startDate: task.startDate || "",
              endDate: task.endDate || "",
              startTime: task.startTime || "",
              endTime: task.endTime || "",
              duration: calculateDuration(
                task.startDate,
                task.startTime,
                task.endDate,
                task.endTime
              ),
              taskName: task.taskName || "",
              description: task.description || "",
              // keep original budget but expose calculatedBudget for UI
              budget: task.budget,
              calculatedBudget: taskCalc,
              employees: employeeString,
              canAddNext: true,
              percentage: task.percentage || 0,
              isLocked: isTaskLocked,
              isExisting: true,
              points: task.points,
            };
          });

          setTasks(formattedTasks);
          setHasExistingTasks(formattedTasks.length > 0);
          setDeadlineCrossed(false);
          setExpandedTask(formattedTasks.length > 1 ? null : 0);

          const validationStatus = {};
          formattedTasks.forEach((task, taskIdx) => {
            if (task.activities && task.activities.length > 0) {
              task.activities.forEach((_, actIdx) => {
                validationStatus[`${taskIdx}_${actIdx}`] = true;
              });
            }
          });
          setActivityValidationStatus(validationStatus);

          const activityBoxes = {};
          formattedTasks.forEach((task, taskIdx) => {
            if (task.activities && task.activities.length > 0) {
              activityBoxes[taskIdx] = true;
            }
          });
          setShowActivityBox(activityBoxes);

          setTimeout(() => {
            initialTasksRef.current = JSON.stringify(formattedTasks);
          }, 100);
        } else {
          if (hasDeadlineCrossed) {
            setTasks([]);
          }
          setTimeout(() => {
            initialTasksRef.current = JSON.stringify(tasks);
          }, 100);
        }
      } catch (error) {
        console.error("Error fetching tasks:", error);
        setTimeout(() => {
          initialTasksRef.current = JSON.stringify(tasks);
        }, 100);
      }
    };

    fetchExistingTasks();
  }, [projectId]);

  useEffect(() => {
    if (initialTasksRef.current === null) {
      initialTasksRef.current = JSON.stringify(tasks);
      return;
    }

    const currentState = JSON.stringify(tasks);
    const hasChanges =
      currentState !== initialTasksRef.current || deletedTaskIds.length > 0;
    setHasUnsavedChanges(hasChanges);
  }, [tasks, deletedTaskIds]);

  useEffect(() => {
    const handleBeforeUnload = (e) => {
      if (hasUnsavedChanges) {
        e.preventDefault();
        e.returnValue = "";
      }
    };

    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [hasUnsavedChanges]);

  const handleSubmit = async () => {
    if (Object.keys(validationErrors).length > 0) {
      notify({
        title: "Warning",
        message: "Please fix all validation errors before submitting",
      });
      return;
    }

    for (let i = 0; i < tasks.length; i++) {
      const task = tasks[i];
      if (!task.taskName) {
        notify({
          title: "Warning",
          message: `Please enter a name for Task ${i + 1}`,
        });
        return;
      }
      if (!task.startDate || !task.endDate) {
        notify({
          title: "Warning",
          message: `Please complete date for Task ${i + 1}`,
        });
        return;
      }
      if (task.activities.length === 0 && !task.employees) {
        notify({
          title: "Warning",
          message: `Please assign an employee for Task ${i + 1}`,
        });
        return;
      }

      if (task.activities.length > 0) {
        const hasUnvalidated = task.activities.some((_, idx) => {
          return !activityValidationStatus[`${i}_${idx}`];
        });
        if (hasUnvalidated) {
          notify({
            title: "Warning",
            message: `Task ${i + 1}: All activities must be validated`,
          });
          return;
        }
      }
    }

    try {
      setIsSubmitting(true);

      if (deletedTaskIds.length > 0) {
        for (const taskId of deletedTaskIds) {
          try {
            await fetch(
              `${import.meta.env.VITE_API_BASE_URL}/tasks/${taskId}`,
              {
                method: "DELETE",
                headers: { "Content-Type": "application/json" },
              }
            );
          } catch (error) {
            console.error("Error deleting task:", error);
          }
        }
      }

      const tasksToCreate = tasks
        .filter((task) => !task.isExisting)
        .map((task) => {
          const copy = { ...task, employees: task.employees };
          if (copy.activities.length === 0) {
            copy.budget = copy.calculatedBudget && copy.calculatedBudget.length > 0 ? copy.calculatedBudget : (Array.isArray(copy.budget) ? copy.budget : []);
          }
          return copy;
        });

      const updatedTasks = tasks.filter((task) => task.isExisting);

      if (tasksToCreate.length > 0) {
        await fetch(`${import.meta.env.VITE_API_BASE_URL}/tasks/create`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ projectId, tasks: tasksToCreate }),
        });
      }

      for (const task of updatedTasks) {
        const employeeToSend = task.activities.length > 0 ? "" : task.employees;
        const budgetToSend = (() => {
          if (task.activities.length === 0) {
            if (task.calculatedBudget && task.calculatedBudget.length > 0) return task.calculatedBudget;
            if (Array.isArray(task.budget)) return task.budget;
            if (task.budget && Number(task.budget) > 0) return [{ costCategory: "Other", cost: Number(task.budget) }];
            return [];
          }
          // For tasks with activities, let server compute labour; preserve any array budgets if present
          return Array.isArray(task.budget) ? task.budget : [];
        })();

        await fetch(`${import.meta.env.VITE_API_BASE_URL}/tasks/${task.id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            taskName: task.taskName,
            description: task.description,
            budget: budgetToSend,
            startDate: task.startDate,
            startTime: task.startTime,
            endDate: task.endDate,
            endTime: task.endTime,
            employee: employeeToSend,
            activities: task.activities,
            points: task.points,
          }),
        });
      }

      notify({
        title: "Success",
        message: "Tasks saved successfully!",
      });

      setHasUnsavedChanges(false);
      initialTasksRef.current = null;
      setDeletedTaskIds([]);
      onBack();
    } catch (error) {
      console.error("Error submitting tasks:", error);
      notify({
        title: "Error",
        message: "Failed to connect to server",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="relative bg-white rounded-xl flex flex-col h-full min-h-full overflow-hidden p-[0.6vw]">
      <div className="flex justify-between pb-[0.3vw]">
        <h2 className="text-gray-700 text-[0.9vw] font-medium">
          {hasExistingTasks ? "Manage Tasks" : "Create Tasks"}
        </h2>

        <div className="flex items-center gap-[1vw]">

                  <button onClick={() => setIsCostCategoryModalOpen(true)} className="bg-blue-500 text-white font-semibold text-[0.8vw] rounded-full px-[0.9vw] cursor-pointer py-[0.25vw] hover:bg-blue-600">Manage cost categories</button>


          <span
          className="mr-[0.5vw] mt-[0.1vw]"
          onClick={async () => {
            if (hasUnsavedChanges) {
              const ok = await confirm({
                type: "warning",
                title: "Unsaved Changes",
                message:
                  "You have unsaved changes. Do you want to exit without saving?",
                confirmText: "Yes, Exit",
                cancelText: "Stay",
              });

              if (ok) {
                onBack();
              }
            } else {
              onBack();
            }
          }}
        >
          <img
            src="/ProjectPages/overview/close.webp"
            alt=""
            className="w-[1.5vw] h-[1.5vw] cursor-pointer transition-transform duration-200 hover:scale-110"
          />
        </span>

        </div>
        
      </div>

      {correctionDate && correctionDate.length > 0 && (
        <div className=" px-[0.8vw] py-[0.3vw] mx-[1vw] my-[0.7vw] mb-0 bg-orange-50 border-2 border-orange-300 rounded-lg">
          <h3 className="text-[0.85vw] font-normal text-orange-800 mb-[0.05vw]">
            Correction Periods
          </h3>
          <div className="space-y-[0.4vw] ">
            {correctionDate.map((correction, idx) => (
              <div
                key={idx}
                className="text-[0.75vw] text-orange-700 bg-orange-50 px-[0.6vw] py-[0.1vw] rounded flex gap-[1vw] items-center"
              >
                <span className="font-medium">
                  Corrections -{correctionDate.length - idx}
                </span>
                <div>
                  Start: {new Date(correction.createdAt).toLocaleDateString()}
                </div>

                <div>End: {new Date(correction.date).toLocaleDateString()}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="max-h-[90%] h-auto w-[100%] overflow-y-auto pr-[0.3vw] pt-[0.3vw]">
        {deadlineCrossed && tasks.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full gap-[1.5vw] py-[2vw]">
            <div className="text-center">
              <div className="text-[1.2vw] font-semibold text-red-600 mb-[0.5vw]">
                ⚠️ Deadline Crossed
              </div>
              <div className="text-[0.85vw] text-gray-700 mb-[1vw] max-w-[44vw]">
                You have already crossed the deadline for this project. To add
                new tasks, you need to extend the deadline in the{" "}
                <span className="font-semibold text-blue-600">
                  Activity → Outcomes sections
                </span>{" "}
                of this project.
              </div>
              <button
                onClick={onBack}
                className="bg-blue-600 hover:bg-blue-700 text-white px-[1vw] cursor-pointer py-[0.4vw] rounded-lg text-[0.8vw] font-medium transition-colors"
              >
                Go Back to Project
              </button>
            </div>
          </div>
        ) : (
          tasks.map((task, taskIndex) => (
            <div
              key={taskIndex}
              className="flex flex-col rounded-b-lg bg-white"
            >
              <div className="relative flex items-start">
                <div className="flex flex-col items-center mt-[1.25vw] px-[0.7vw]">
                  <div className="w-[1.9vw] h-[1.8vw] text-[0.85vw] flex items-center justify-center rounded-full border bg-white inset-0 z-[1] border-blue-400 text-blue-400 font-bold">
                    {String(taskIndex + 1).padStart(2, "0")}
                  </div>
                  <div className="absolute overflow-hidden border-l border-dashed text-blue-400 border-blue-500 flex-1 h-[100%]"></div>
                </div>

                <div
                  className={`flex-1 rounded-xl overflow-hidden bg-white mt-[1vw] ${
                    isTaskAfterCorrection(task.createdAt, correctionDate)
                      ? "border-2 border-orange-300"
                      : "border border-gray-400"
                  }`}
                >
                  <div
                    className={`${
                      isTaskAfterCorrection(task.createdAt, correctionDate)
                        ? "bg-orange-100"
                        : "bg-[#F2F2F2]"
                    }  h-10 flex items-center justify-between px-[0.8vw] cursor-pointer`}
                    onClick={() => toggleExpandTask(taskIndex)}
                  >
                    <div className="flex items-center gap-[0.5vw]">
                      <span className="font-medium text-gray-700 text-[0.8vw]">
                        Task {taskIndex + 1}
                      </span>
                    </div>

                    {expandedTask !== taskIndex && (
                      <div className="flex justify-between w-[80%]">
                        <div className="min-w-[20%]">
                          <p className="w-fit text-[0.75vw]">
                            {task.taskName || "Untitled Task"}
                          </p>
                        </div>

                        <div className="min-w-[20%]">
                          {task.activities.length > 0 && (
                            <p className="w-fit bg-white px-[0.4vw] py-[0.2vw] text-[0.75vw] rounded-full">
                              {`Activities: ${task.activities.length}`}
                            </p>
                          )}
                        </div>

                        <div className="min-w-[20%]">
                          {task.startDate && (
                            <p className=" w-fit bg-blue-100 px-[0.4vw] py-[0.2vw] text-[0.75vw] rounded-full">
                              {`Start date: ${task.startDate}`}
                            </p>
                          )}
                        </div>

                        <div className="min-w-[20%]">
                          {task.endDate && (
                            <p className="w-fit bg-blue-100 px-[0.4vw] py-[0.2vw] text-[0.75vw] rounded-full">
                              {`End date: ${task.endDate}`}
                            </p>
                          )}
                        </div>

                        <div className="min-w-[20%]">
                          {task.activities.length === 0 && task.employees && task.startDate && task.endDate && (
                            <p className="w-fit bg-green-100 px-[0.4vw] py-[0.2vw] text-[0.75vw] rounded-full">
                              {(() => { const c = calculateLabourBudgetArray(task.employees, task.startDate, task.startTime, task.endDate, task.endTime)[0]?.cost ?? 0; return `Labour cost: ₹${Number(c).toFixed(2)}` })()}
                            </p>
                          )}

                          {task.activities.length > 0 && (() => {
                            const sum = task.activities.reduce(
                              (s, act) => s + ((act.calculatedBudget && act.calculatedBudget[0]?.cost) || 0),
                              0
                            );
                            return sum > 0 ? (
                              <p className="w-fit bg-green-100 px-[0.4vw] py-[0.2vw] text-[0.75vw] rounded-full">
                                {`Labour cost: ₹${sum.toFixed(2)}`}
                              </p>
                            ) : null;
                          })()}
                        </div>
                      </div>
                    )}

                    <div className="flex items-center gap-2">
                      {!isFieldLocked(taskIndex) ? (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            removeTask(taskIndex);
                          }}
                          className="text-red-600 hover:text-red-700 hover:bg-red-100 rounded-full p-[0.4vw]"
                        >
                          <Trash2 className="w-[1vw] h-[1vw] cursor-pointer" />
                        </button>
                      ) : (
                        <span className="min-w-[1.9vw] min-h-[1.9vw] "></span>
                      )}
                      <span className="text-gray-700 transition-all duration-500 ease-in-out hover:bg-gray-300 rounded-full p-[0.2vw]">
                        <img
                          src="/ProjectPages/overview/down arrow.svg"
                          alt="Toggle"
                          className={`w-[1.4vw] h-[1.4vw] inline-block transform transition-transform duration-500 ease-in-out ${
                            expandedTask === taskIndex
                              ? "rotate-180"
                              : "rotate-0"
                          }`}
                        />
                      </span>
                    </div>
                  </div>

                  <div
                    className={`transition-all duration-800 ease-in-out  overflow-hidden ${
                      expandedTask === taskIndex
                        ? "max-h-[2000px] opacity-100"
                        : "max-h-0 opacity-0"
                    }`}
                  >
                    <div className="grid grid-cols-6 gap-[1vw] pt-[0.8vw] px-[1.2vw]">
                      <div className="col-span-2">
                        <label className="block text-[0.8vw] text-gray-700 mb-[0.3vw]">
                          Task name
                        </label>
                        <input
                          type="text"
                          value={task.taskName}
                          disabled={
                            !canEditEndDate(
                              task.endDate,
                              endDate,
                              correctionDate,
                              task.createdAt
                            )
                          }
                          onChange={(e) =>
                            handleTaskDateChange(
                              taskIndex,
                              "taskName",
                              e.target.value
                            )
                          }
                          placeholder="Type here"
                          className="w-full border text-black border-gray-300 rounded-full px-[0.8vw] py-[0.3vw] text-[0.75vw] focus:outline-none disabled:bg-gray-100 disabled:cursor-not-allowed"
                        />
                      </div>
                      <div>
                        <label className="block text-[0.8vw] text-gray-700 mb-[0.3vw]">
                          Start date
                        </label>
                        <input
                          type="date"
                          value={
                            task.startDate ||
                            getMinDate(
                              startDate,
                              endDate,
                              correctionDate,
                              task.createdAt
                            )
                          }
                          disabled={isFieldLocked(taskIndex)}
                          min={getMinDate(
                            startDate,
                            endDate,
                            correctionDate,
                            task.createdAt
                          )}
                          max={(() => {
                            const effectiveDates = getEffectiveDates(
                              task.createdAt,
                              startDate,
                              endDate,
                              correctionDate
                            );
                            return new Date(effectiveDates.endDate)
                              .toISOString()
                              .split("T")[0];
                          })()}
                          onChange={(e) =>
                            handleTaskDateChange(
                              taskIndex,
                              "startDate",
                              e.target.value
                            )
                          }
                          className="w-full border border-gray-300 rounded-full px-[0.8vw] py-[0.3vw] text-[0.75vw] text-gray-600 disabled:bg-gray-100 disabled:cursor-not-allowed"
                        />
                      </div>

                      <div>
                        <label className="block text-[0.8vw] text-gray-700 mb-[0.3vw]">
                          Start time
                        </label>
                        <div className="relative w-full">
                          <input
                            type="time"
                            value={task.startTime}
                            disabled={isFieldLocked(taskIndex)}
                            onChange={(e) =>
                              handleTaskDateChange(
                                taskIndex,
                                "startTime",
                                e.target.value
                              )
                            }
                            className={`w-full border border-gray-300 rounded-full px-[0.8vw] py-[0.3vw] text-[0.75vw] text-gray-600 disabled:bg-gray-100 disabled:cursor-not-allowed ${
                              task.startTime ? "pr-[2vw]" : ""
                            } `}
                          />
                          {task.startTime && !isFieldLocked(taskIndex) && (
                            <button
                              type="button"
                              onClick={() =>
                                handleTaskDateChange(taskIndex, "startTime", "")
                              }
                              className="absolute right-[0.6vw] top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700 cursor-pointer"
                            >
                              ✕
                            </button>
                          )}
                        </div>
                      </div>
                      <div>
                        <label className="block text-[0.8vw] text-gray-700 mb-[0.3vw]">
                          End date
                        </label>
                        <input
                          type="date"
                          value={
                            task.endDate ||
                            (() => {
                              const effectiveDates = getEffectiveDates(
                                task.createdAt,
                                startDate,
                                endDate,
                                correctionDate
                              );
                              return effectiveDates.endDate
                                .toISOString()
                                .split("T")[0];
                            })()
                          }
                          disabled={
                            !canEditEndDate(
                              task.endDate,
                              endDate,
                              correctionDate,
                              task.createdAt
                            )
                          }
                          min={getMinDate(
                            startDate,
                            endDate,
                            correctionDate,
                            task.createdAt
                          )}
                          max={(() => {
                            const effectiveDates = getEffectiveDates(
                              task.createdAt,
                              startDate,
                              endDate,
                              correctionDate
                            );
                            return new Date(effectiveDates.endDate)
                              .toISOString()
                              .split("T")[0];
                          })()}
                          onChange={(e) =>
                            handleTaskDateChange(
                              taskIndex,
                              "endDate",
                              e.target.value
                            )
                          }
                          className="w-full border border-gray-300 rounded-full px-[0.8vw] py-[0.3vw] text-[0.75vw] text-gray-600 disabled:bg-gray-100 disabled:cursor-not-allowed"
                        />
                      </div>
                      <div>
                        <label className="block text-[0.8vw] text-gray-700 mb-[0.3vw]">
                          End time
                        </label>
                        <div className="relative w-full">
                          <input
                            type="time"
                            value={task.endTime || ""}
                            disabled={
                              !canEditEndDate(
                                task.endDate,
                                endDate,
                                correctionDate,
                                task.createdAt
                              )
                            }
                            onChange={(e) =>
                              handleTaskDateChange(
                                taskIndex,
                                "endTime",
                                e.target.value
                              )
                            }
                            className={`w-full border border-gray-300 rounded-full px-[0.8vw] py-[0.3vw] text-[0.75vw] text-gray-600 disabled:bg-gray-100 disabled:cursor-not-allowed ${
                              task.endTime ? "pr-[2vw]" : ""
                            }`}
                          />

                          {task.endTime &&
                            canEditEndDate(task.endDate, endDate) && (
                              <button
                                type="button"
                                onClick={() =>
                                  handleTaskDateChange(taskIndex, "endTime", "")
                                }
                                className="absolute right-[0.6vw] top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700 cursor-pointer"
                              >
                                ✕
                              </button>
                            )}
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-4 gap-[1vw] pt-[0.8vw] px-[1.2vw]">
                      <div className="col-span-2">
                        <label className="block text-[0.8vw] text-gray-700 mb-[0.3vw]">
                          Description
                        </label>
                        <textarea
                          value={task.description}
                          disabled={
                            !canEditEndDate(
                              task.endDate,
                              endDate,
                              correctionDate,
                              task.createdAt
                            )
                          }
                          onChange={(e) =>
                            handleTaskDateChange(
                              taskIndex,
                              "description",
                              e.target.value
                            )
                          }
                          placeholder="Enter description here"
                          className="w-full border text-black border-gray-300 rounded-lg px-[0.8vw] py-[0.3vw] text-[0.75vw] focus:outline-none disabled:bg-gray-100 disabled:cursor-not-allowed"
                        />
                      </div>

                      <div className="relative">
                        <label className="block text-[0.8vw] text-gray-700 mb-[0.3vw]">
                          Task points
                        </label>
                        <div className="absolute b-0 border border-gray-300 rounded-lg p-[0.5vw]">
                          <div className="flex gap-[0.5vw] ">
                            <input
                              type="text"
                              value={taskPointInput[taskIndex] || ""}
                              onChange={(e) =>
                                setTaskPointInput((prev) => ({
                                  ...prev,
                                  [taskIndex]: e.target.value,
                                }))
                              }
                              placeholder="Add a point..."
                              className="flex-1 border border-gray-300 rounded-full px-[0.8vw] py-[0.3vw] text-[0.75vw] focus:outline-none"
                              onKeyPress={(e) => {
                                if (e.key === "Enter") {
                                  handleAddTaskPoint(taskIndex);
                                }
                              }}
                            />
                            <button
                              onClick={() => handleAddTaskPoint(taskIndex)}
                              className="bg-blue-600 text-white px-[0.8vw] py-[0.3vw] rounded-full text-[0.7vw] hover:bg-blue-700 cursor-pointer"
                            >
                              Add
                            </button>
                          </div>

                          {tasks[taskIndex].points &&
                            tasks[taskIndex].points.length > 0 && (
                              <div className="space-y-[0.3vw] max-h-[8vw] overflow-y-auto">
                                {tasks[taskIndex].points.map(
                                  (point, pointIndex) => (
                                    <div
                                      key={pointIndex}
                                      className={`flex ${
                                        tasks[taskIndex].points.length - 1 !==
                                        pointIndex
                                          ? "border-b border-gray-300"
                                          : ""
                                      } ${
                                        pointIndex === 0 ? "mt-[0.6vw]" : ""
                                      }  items-center py-[0.3vw] gap-[0.5vw] group `}
                                    >
                                      <span
                                        className={`flex-1 text-[0.75vw] ${
                                          point.completed
                                            ? "line-through text-gray-400"
                                            : "text-gray-700"
                                        }`}
                                      >
                                        {point.text}
                                      </span>
                                      <button
                                        onClick={() =>
                                          handleRemoveTaskPoint(
                                            taskIndex,
                                            pointIndex
                                          )
                                        }
                                        className=" group-hover:opacity-100 text-red-500 hover:text-red-700 text-[0.9vw] cursor-pointer pr-[1vw]"
                                      >
                                        ✕
                                      </button>
                                    </div>
                                  )
                                )}
                              </div>
                            )}
                        </div>
                      </div>

                      {!showActivityBox[taskIndex] && (
                        <div>
                          <label className="block text-[0.8vw] text-gray-700 mb-[0.3vw]">
                            Labour cost
                          </label>
                          <div>
                            <input
                              type="text"
                              value={(() => {
                                const c = (task.calculatedBudget && task.calculatedBudget[0]?.cost) || (Array.isArray(task.budget) ? task.budget.reduce((s,b)=>s + (b.cost||0),0) : (Number(task.budget) || 0));
                                return `₹${Number(c || 0).toFixed(2)}`;
                              })()}
                              disabled
                              placeholder="Calculated automatically"
                              className="w-full border text-black border-gray-300 rounded-full px-[0.8vw] py-[0.3vw] text-[0.75vw] bg-gray-100 cursor-not-allowed"
                            />

                            {task.employees && (!task.calculatedBudget || task.calculatedBudget.length === 0) && (
                              <div className="text-[0.7vw] text-red-600 mt-[0.2vw]">CTC not set for selected employee</div>
                            )}
                          </div>
                        </div>
                      )}
                    </div>

                    {!showActivityBox[taskIndex] && (
                      <div className="px-[1.2vw] pt-[0.8vw] ">
                        <label className="block text-[0.8vw] text-gray-700 mb-[0.3vw]">
                          Assign Employee
                        </label>
                        <select
                          value={task.employees || ""}
                          disabled={isFieldLocked(taskIndex)}
                          onChange={(e) =>
                            handleTaskEmployeeChange(taskIndex, e.target.value)
                          }
                          className="rounded-full border border-gray-300 text-gray-700  px-[0.8vw] py-[0.3vw] text-[0.75vw] cursor-pointer focus:outline-none focus:ring-2 focus:ring-blue-400 disabled:bg-gray-100 disabled:cursor-not-allowed"
                        >
                          <option value="" disabled>
                            Select Employee
                          </option>
                          {currentEmployees.map((emp) => (
                            <option key={emp.id} value={emp.id}>
                              {emp.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    <div className="p-[1.2vw] grid grid-cols-1 items-start gap-4">
                      <div className="flex flex-col gap-[0.4vw]">
                        <p className="text-gray-400 text-[0.75vw]">
                          Want to break this task into smaller steps?
                        </p>
                        <button
                          onClick={() => toggleActivity(taskIndex)}
                          disabled={
                            (!showActivityBox[taskIndex] &&
                              !canEnableActivityButton(taskIndex)) ||
                            isFieldLocked(taskIndex)
                          }
                          className={`${
                            showActivityBox[taskIndex]
                              ? "bg-red-600 hover:bg-red-700 cursor-pointer"
                              : canEnableActivityButton(taskIndex) &&
                                !isFieldLocked(taskIndex)
                              ? "bg-gray-700 hover:bg-gray-500 cursor-pointer"
                              : "bg-gray-400 cursor-not-allowed"
                          } text-white px-[0.8vw] py-[0.4vw] text-[0.7vw] rounded-full w-fit`}
                        >
                          {showActivityBox[taskIndex]
                            ? "Remove Activities"
                            : "Add Activities (Optional)"}
                        </button>
                      </div>

                      <div className="p-[1.2vw] pt-0 pl-0 flex flex-col col-span-3">
                        {showActivityBox[taskIndex] && (
                          <div>
                            <p className="text-gray-700 my-[0.6vw]">
                              Activities:
                            </p>
                            <div className="rounded-t-lg overflow-hidden border border-gray-300">
                              <table className="w-full text-[0.75vw]">
                                <thead>
                                  <tr className="bg-[#E2EBFF] text-gray-600">
                                    <th className="border border-gray-300 py-[0.3vw] px-[0.2vw]">
                                      No
                                    </th>
                                    <th className="border border-gray-300 py-[0.4vw] px-[0.3vw]">
                                      Activity
                                    </th>
                                    <th className="border border-gray-300 py-[0.4vw] px-[0.3vw]">
                                      Employee
                                    </th>
                                    <th className="border border-gray-300 py-[0.4vw] px-[0.3vw]">
                                      Start date/time
                                    </th>
                                    <th className="border border-gray-300 py-[0.4vw] px-[0.3vw]">
                                      End date/time
                                    </th>
                                    <th className="border border-gray-300 py-[0.4vw] px-[0.3vw]">
                                      Description
                                    </th>
                                    <th className="border border-gray-300 py-[0.4vw] px-[0.3vw]">
                                      Points
                                    </th>
                                    <th className="border border-gray-300 py-[0.4vw] px-[0.3vw]">
                                      Labour cost
                                    </th>
                                    <th className="border border-gray-300 py-[0.4vw] px-[0.3vw]">
                                      Actions
                                    </th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {task.activities.map((activity, i) => {
                                    const isActivityLocked = isFieldLocked(
                                      taskIndex,
                                      i
                                    );
                                    return (
                                      <tr
                                        key={i}
                                        className="bg-white items-center text-gray-600"
                                      >
                                        <td className="border border-gray-300 text-center p-[0.4vw]">
                                          {String(i + 1).padStart(2, "0")}
                                        </td>
                                        <td className="border border-gray-300 p-[0.4vw]">
                                          <input
                                            type="text"
                                            value={activity.activityName}
                                            onChange={(e) =>
                                              handleActivityChange(
                                                taskIndex,
                                                i,
                                                "activityName",
                                                e.target.value
                                              )
                                            }
                                            placeholder="Activity name"
                                            className="w-full px-[0.3vw] py-[0.3vw] border-none rounded focus:outline-none disabled:bg-gray-100 disabled:cursor-not-allowed"
                                            disabled={
                                              !canEditEndDate(
                                                activity.endDate,
                                                endDate,
                                                correctionDate,
                                                task.createdAt
                                              )
                                            }
                                          />
                                        </td>
                                        <td className="border border-gray-300 p-[0.4vw]">
                                          <select
                                            value={activity.employee}
                                            onChange={(e) =>
                                              handleActivityChange(
                                                taskIndex,
                                                i,
                                                "employee",
                                                e.target.value
                                              )
                                            }
                                            className="w-full px-[0.3vw] py-[0.3vw] border-none rounded focus:outline-none disabled:bg-gray-100 disabled:cursor-not-allowed"
                                            disabled={isActivityLocked}
                                          >
                                            <option value="" disabled>
                                              Select employee
                                            </option>
                                            {currentEmployees.map((emp) => (
                                              <option
                                                key={emp.id}
                                                value={emp.id}
                                              >
                                                {emp.name}
                                              </option>
                                            ))}
                                          </select>
                                        </td>
                                        <td className="border border-gray-300 p-[0.4vw]">
                                          <div className="flex gap-1">
                                            <input
                                              type="date"
                                              value={activity.startDate}
                                              min={
                                                task.startDate || getTodayDate()
                                              }
                                              max={task.endDate || ""}
                                              onChange={(e) =>
                                                handleActivityChange(
                                                  taskIndex,
                                                  i,
                                                  "startDate",
                                                  e.target.value
                                                )
                                              }
                                              className="w-1/2 px-[0.3vw] py-[0.3vw] border-none rounded focus:outline-none disabled:bg-gray-100 disabled:cursor-not-allowed"
                                              disabled={isActivityLocked}
                                            />
                                            <div className="relative w-1/2">
                                              <input
                                                type="time"
                                                value={activity.startTime}
                                                min={
                                                  activity.startDate ===
                                                  task.startDate
                                                    ? task.startTime
                                                    : ""
                                                }
                                                onChange={(e) =>
                                                  handleActivityChange(
                                                    taskIndex,
                                                    i,
                                                    "startTime",
                                                    e.target.value
                                                  )
                                                }
                                                className={`w-full px-[0.3vw] py-[0.3vw] border-none rounded focus:outline-none disabled:bg-gray-100 disabled:cursor-not-allowed ${
                                                  activity.startTime
                                                    ? "pr-[1.5vw]"
                                                    : ""
                                                }`}
                                                disabled={isActivityLocked}
                                              />
                                              {activity.startTime &&
                                                !isActivityLocked && (
                                                  <button
                                                    type="button"
                                                    onClick={() =>
                                                      handleActivityChange(
                                                        taskIndex,
                                                        i,
                                                        "startTime",
                                                        ""
                                                      )
                                                    }
                                                    className="absolute right-[0.3vw] top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700 text-[0.7vw]"
                                                  >
                                                    ✕
                                                  </button>
                                                )}
                                            </div>
                                          </div>
                                        </td>
                                        <td className="border border-gray-300 p-[0.4vw]">
                                          <div className="flex gap-1">
                                            <input
                                              type="date"
                                              value={activity.endDate}
                                              onChange={(e) =>
                                                handleActivityChange(
                                                  taskIndex,
                                                  i,
                                                  "endDate",
                                                  e.target.value
                                                )
                                              }
                                              min={
                                                task.startDate || getTodayDate()
                                              }
                                              max={task.endDate || ""}
                                              className="w-1/2 px-[0.3vw] py-[0.3vw] border-none rounded focus:outline-none disabled:bg-gray-100 disabled:cursor-not-allowed"
                                              disabled={
                                                !canEditEndDate(
                                                  activity.endDate,
                                                  endDate,
                                                  correctionDate,
                                                  task.createdAt
                                                )
                                              }
                                            />
                                            <div className="relative w-1/2">
                                              <input
                                                type="time"
                                                value={activity.endTime}
                                                max={
                                                  activity.endDate ===
                                                  task.endDate
                                                    ? task.endTime
                                                    : ""
                                                }
                                                onChange={(e) =>
                                                  handleActivityChange(
                                                    taskIndex,
                                                    i,
                                                    "endTime",
                                                    e.target.value
                                                  )
                                                }
                                                className={`w-full px-[0.3vw] py-[0.3vw] border-none rounded focus:outline-none disabled:bg-gray-100 disabled:cursor-not-allowed ${
                                                  activity.endTime
                                                    ? "pr-[1.5vw]"
                                                    : ""
                                                }`}
                                                disabled={
                                                  !canEditEndDate(
                                                    activity.endDate,
                                                    task.endDate
                                                  )
                                                }
                                              />
                                              {activity.endTime &&
                                                canEditEndDate(
                                                  activity.endDate,
                                                  task.endDate
                                                ) && (
                                                  <button
                                                    type="button"
                                                    onClick={() =>
                                                      handleActivityChange(
                                                        taskIndex,
                                                        i,
                                                        "endTime",
                                                        ""
                                                      )
                                                    }
                                                    className="absolute right-[0.3vw] top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700 text-[0.7vw]"
                                                  >
                                                    ✕
                                                  </button>
                                                )}
                                            </div>
                                          </div>
                                        </td>

                                        <td className="border border-gray-300 p-[0.4vw]">
                                          <input
                                            type="text"
                                            value={activity.description}
                                            onChange={(e) =>
                                              handleActivityChange(
                                                taskIndex,
                                                i,
                                                "description",
                                                e.target.value
                                              )
                                            }
                                            placeholder="Description"
                                            className="w-full px-[0.3vw] py-[0.3vw] border-none rounded focus:outline-none disabled:bg-gray-100 disabled:cursor-not-allowed"
                                            disabled={
                                              !canEditEndDate(
                                                activity.endDate,
                                                endDate,
                                                correctionDate,
                                                task.createdAt
                                              )
                                            }
                                          />
                                        </td>

                                        <td className="border border-gray-300 p-[0.4vw]">
                                          <div className="flex items-center gap-[0.3vw]">
                                            <button
                                              onClick={() =>
                                                setShowActivityPointsInput(
                                                  (prev) => ({
                                                    ...prev,
                                                    [`${taskIndex}_${i}`]:
                                                      !prev[
                                                        `${taskIndex}_${i}`
                                                      ],
                                                  })
                                                )
                                              }
                                              className="bg-blue-600 text-white px-[0.5vw] py-[0.2vw] rounded-full text-[0.65vw] hover:bg-blue-700 cursor-pointer whitespace-nowrap"
                                            >
                                              {activity.points?.length > 0
                                                ? `${activity.points.length} Points`
                                                : "Add Points"}
                                            </button>
                                          </div>

                                          {showActivityPointsInput[
                                            `${taskIndex}_${i}`
                                          ] && (
                                            <div className="absolute z-10 mt-[0.3vw] bg-white border border-gray-300 rounded-lg shadow-lg p-[0.5vw] w-[15vw]">
                                              <div className="flex gap-[0.3vw] mb-[0.5vw]">
                                                <input
                                                  type="text"
                                                  value={
                                                    activityPointInput[
                                                      `${taskIndex}_${i}`
                                                    ] || ""
                                                  }
                                                  onChange={(e) =>
                                                    setActivityPointInput(
                                                      (prev) => ({
                                                        ...prev,
                                                        [`${taskIndex}_${i}`]:
                                                          e.target.value,
                                                      })
                                                    )
                                                  }
                                                  placeholder="Add point..."
                                                  className="flex-1 border border-gray-300 rounded-full px-[0.5vw] py-[0.2vw] text-[0.7vw] focus:outline-none"
                                                  onKeyPress={(e) => {
                                                    if (e.key === "Enter") {
                                                      handleAddActivityPoint(
                                                        taskIndex,
                                                        i
                                                      );
                                                    }
                                                  }}
                                                />
                                                <button
                                                  onClick={() =>
                                                    handleAddActivityPoint(
                                                      taskIndex,
                                                      i
                                                    )
                                                  }
                                                  className="bg-blue-600 text-white flex items-center px-[0.5vw] rounded-full text-[0.95vw] hover:bg-blue-700 cursor-pointer"
                                                >
                                                  +
                                                </button>
                                              </div>

                                              {activity.points &&
                                                activity.points.length > 0 && (
                                                  <div className="space-y-[0.3vw] max-h-[10vw] overflow-y-auto">
                                                    {activity.points.map(
                                                      (point, pointIdx) => (
                                                        <div
                                                          key={pointIdx}
                                                          className="flex items-center gap-[0.3vw] group"
                                                        >
                                                          <span
                                                            className={`flex-1 text-[0.7vw] ${
                                                              point.completed
                                                                ? "line-through text-gray-400"
                                                                : "text-gray-700"
                                                            }`}
                                                          >
                                                            {point.text}
                                                          </span>
                                                          <button
                                                            onClick={() =>
                                                              handleRemoveActivityPoint(
                                                                taskIndex,
                                                                i,
                                                                pointIdx
                                                              )
                                                            }
                                                            className="opacity-0 group-hover:opacity-100 text-red-600 hover:text-red-700 text-[0.65vw] cursor-pointer"
                                                          >
                                                            ✕
                                                          </button>
                                                        </div>
                                                      )
                                                    )}
                                                  </div>
                                                )}

                                              <button
                                                onClick={() =>
                                                  setShowActivityPointsInput(
                                                    (prev) => ({
                                                      ...prev,
                                                      [`${taskIndex}_${i}`]: false,
                                                    })
                                                  )
                                                }
                                                className="mt-[0.5vw] w-full text-center text-[0.7vw] text-gray-600 hover:text-gray-800 cursor-pointer"
                                              >
                                                Close
                                              </button>
                                            </div>
                                          )}
                                        </td>

                                        <td className="border border-gray-300 p-[0.4vw]">
                                          <div>
                                            <input
                                              type="text"
                                              value={(() => {
                                                const c = (activity.calculatedBudget && activity.calculatedBudget[0]?.cost) || (Array.isArray(activity.budget) ? activity.budget.reduce((s,b)=>s + (b.cost||0),0) : (Number(activity.budget) || 0));
                                                return `₹${Number(c || 0).toFixed(2)}`;
                                              })()}
                                              disabled
                                              placeholder="Calculated automatically"
                                              className="w-full px-[0.3vw] py-[0.3vw] border-none rounded focus:outline-none disabled:bg-gray-100 disabled:cursor-not-allowed"
                                            />

                                            {activity.employee && (!activity.calculatedBudget || activity.calculatedBudget.length === 0) && (
                                              <div className="text-[0.65vw] text-red-600 mt-[0.15vw]">CTC not set for selected employee</div>
                                            )}
                                          </div>
                                        </td>

                                        <td className="border border-gray-300 p-[0.4vw]">
                                          <div className="flex items-center justify-center gap-2">
                                            {canEditEndDate(
                                              activity.endDate,
                                              task.endDate
                                            ) &&
                                            !activityValidationStatus[
                                              `${taskIndex}_${i}`
                                            ] ? (
                                              <>
                                                {validatingActivity[
                                                  `${taskIndex}_${i}`
                                                ] ? (
                                                  <Loader2 className="w-[1.1vw] h-[1.1vw] animate-spin text-blue-600" />
                                                ) : (
                                                  <button
                                                    onClick={() =>
                                                      validateActivity(
                                                        taskIndex,
                                                        i
                                                      )
                                                    }
                                                    className="text-green-600 hover:text-green-700 cursor-pointer"
                                                    title="Validate activity"
                                                  >
                                                    <Check className="w-[1.1vw] h-[1.1vw]" />
                                                  </button>
                                                )}

                                                {!isActivityLocked && (
                                                  <button
                                                    onClick={() =>
                                                      removeActivity(
                                                        taskIndex,
                                                        i
                                                      )
                                                    }
                                                    className="text-red-600 hover:text-red-700 cursor-pointer"
                                                    title="Remove activity"
                                                  >
                                                    <X className="w-[1.1vw] h-[1.1vw]" />
                                                  </button>
                                                )}
                                              </>
                                            ) : (
                                              <div className="flex items-center gap-2">
                                                {canEditEndDate(
                                                  activity.endDate,
                                                  task.endDate
                                                ) ? (
                                                  <>
                                                    <span className="text-green-600 text-[0.7vw]">
                                                      Validated
                                                    </span>
                                                    {!isActivityLocked && (
                                                      <button
                                                        onClick={() =>
                                                          removeActivity(
                                                            taskIndex,
                                                            i
                                                          )
                                                        }
                                                        className="text-red-600 hover:text-red-700 cursor-pointer"
                                                        title="Remove activity"
                                                      >
                                                        <X className="w-[1vw] h-[1vw]" />
                                                      </button>
                                                    )}
                                                  </>
                                                ) : (
                                                  <span className="text-green-600 text-[0.7vw]">
                                                    Validated
                                                  </span>
                                                )}
                                              </div>
                                            )}
                                          </div>
                                        </td>
                                      </tr>
                                    );
                                  })}
                                </tbody>
                              </table>
                            </div>
                            <button
                              onClick={() => addActivity(taskIndex)}
                              disabled={
                                !canAddActivity(taskIndex) 
                              }
                              className={`border rounded-full mt-[0.8vw] px-[0.6vw] py-[0.3vw] text-[0.7vw] ${
                                canAddActivity(taskIndex) 
                                  ? "text-gray-600 bg-gray-200 hover:bg-gray-300 cursor-pointer"
                                  : "text-gray-400 bg-gray-100 cursor-not-allowed"
                              }`}
                            >
                              + Activity {task.activities.length + 1}
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {!deadlineCrossed && (
        <div className="flex items-center pl-[0.7vw] gap-[0.6vw] mt-[0.8vw]">
          <div className="w-[1.9vw] h-[1.8vw] text-[0.85vw] bg-white inset-0 z-[1] flex items-center justify-center rounded-full border border-blue-400 text-blue-400 font-bold">
            {String(tasks.length + 1).padStart(2, "0")}
          </div>
          <button
            onClick={handleAddTask}
            disabled={
              deadlineCrossed ||
              (tasks.length > 0 && !tasks[tasks.length - 1].canAddNext) ||
              (() => {
                const today = new Date();
                today.setHours(0, 0, 0, 0);

                if (correctionDate && correctionDate.length > 0) {
                  const latestCorrection =
                    correctionDate[correctionDate.length - 1];
                  const correctionEnd = new Date(latestCorrection.date);
                  correctionEnd.setHours(23, 59, 59, 999);

                  if (today <= correctionEnd) {
                    return false;
                  }
                }

                const projectEnd = new Date(endDate);
                projectEnd.setHours(23, 59, 59, 999);
                return today > projectEnd;
              })()
            }
            className={`flex items-center text-white px-[0.5vw] py-[0.3vw] text-[0.75vw] rounded-full ${
              (tasks.length > 0 && !tasks[tasks.length - 1].canAddNext) ||
              (() => {
                const today = new Date();
                today.setHours(0, 0, 0, 0);

                if (correctionDate && correctionDate.length > 0) {
                  const latestCorrection =
                    correctionDate[correctionDate.length - 1];
                  const correctionEnd = new Date(latestCorrection.date);
                  correctionEnd.setHours(23, 59, 59, 999);
                  if (today <= correctionEnd) return false;
                }

                const projectEnd = new Date(endDate);
                projectEnd.setHours(23, 59, 59, 999);
                return today > projectEnd;
              })()
                ? "bg-gray-400 cursor-not-allowed"
                : "bg-gray-700 hover:bg-gray-500 cursor-pointer"
            }`}
          >
            + Add task {tasks.length + 1}
          </button>
        </div>
      )}

      <div className="flex justify-end gap-[0.7vw] absolute bottom-[0.6vw] right-[0.6vw]">
        <button
          className="bg-gray-300 px-[0.9vw] py-[0.3vw] text-[0.8vw] rounded-full text-gray-700 hover:bg-gray-200 cursor-pointer"
          onClick={async () => {
            if (hasUnsavedChanges) {
              const ok = await confirm({
                type: "warning",
                title: "Unsaved Changes",
                message:
                  "You have unsaved changes. Do you want to exit without saving?",
                confirmText: "Yes, Exit",
                cancelText: "Stay",
              });

              if (ok) {
                onBack();
              }
            } else {
              onBack();
            }
          }}
        >
          Cancel
        </button>
        <button
          onClick={handleSubmit}
          disabled={isSubmitting}
          className={`${
            isSubmitting
              ? "bg-blue-400 cursor-not-allowed"
              : "bg-blue-600 hover:bg-blue-500 cursor-pointer"
          } text-white px-[1.3vw] py-[0.3vw] text-[0.8vw] rounded-full flex items-center gap-2`}
        >
          {isSubmitting && (
            <Loader2 className="w-[1.2vw] h-[1.2vw] animate-spin" />
          )}
          {isSubmitting ? "Saving..." : "Save"}
        </button>
      </div>

      {/* Cost Category Modal */}
      {isCostCategoryModalOpen && (
        <div
          className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-[2vw]"
          onClick={() => setIsCostCategoryModalOpen(false)}
        >
          <div
            className="bg-white rounded-2xl shadow-2xl w-full max-w-[40vw] p-[2vw]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-between items-start mb-[1.5vw]">
              <h2 className="text-[1vw] font-semibold text-gray-900">
                Manage Cost Categories
              </h2>
              <button
                onClick={() => setIsCostCategoryModalOpen(false)}
                className="text-gray-500 hover:text-gray-800 rounded-full hover:bg-gray-200 cursor-pointer p-1"
              >
                ✕
              </button>
            </div>

            <div className="flex items-center gap-[0.8vw]">
              <input
                type="text"
                value={costInputValue}
                onChange={(e) => setCostInputValue(e.target.value)}
                onKeyPress={handleCostKeyPress}
                placeholder="e.g., Materials, Labour"
                className="flex-grow border border-gray-300 rounded-full px-[1vw] py-[0.6vw] text-[0.8vw] text-black focus:outline-none focus:ring-2 focus:ring-blue-500"
                autoFocus
                disabled={costSubmitting}
              />
              <button
                onClick={handleAddCostCategory}
                className="bg-blue-600 cursor-pointer text-white text-[0.8vw] font-medium px-[1.5vw] py-[0.6vw] rounded-full hover:bg-blue-700 transition-colors disabled:bg-blue-300 disabled:cursor-wait"
                disabled={costSubmitting}
              >
                {costSubmitting ? "Adding..." : "Add"}
              </button>
            </div>

            <div className="mt-[2vw] max-h-[45vh] overflow-y-auto space-y-[0.8vw] p-1">
              {costLoading ? (
                <p className="text-center text-gray-500 text-[0.9vw] py-[2vw]">Loading categories...</p>
              ) : costError ? (
                <p className="text-center text-red-500 text-[0.9vw] py-[2vw]">Error: {costError}</p>
              ) : costCategories.length > 0 ? (
                costCategories.map((c) => {
                  const marked = costItemsToDelete.includes(c._id);
                  return (
                    <div
                      key={c._id}
                      className={`border rounded-lg p-[0.8vw] flex items-center justify-between transition-colors ${
                        marked ? "bg-red-50 border-red-200 opacity-70" : "border-gray-200 hover:bg-gray-50"
                      }`}
                    >
                      <div className="flex items-center gap-2 w-full">
                        {editingCostId === c._id ? (
                          <input
                            type="text"
                            value={editingCostText}
                            onChange={(e) => setEditingCostText(e.target.value)}
                            className="flex-grow border border-gray-300 rounded px-[0.6vw] py-[0.4vw] text-[0.85vw]"
                          />
                        ) : (
                          <p className="text-[0.85vw] font-medium text-gray-800">{c.category}</p>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        {editingCostId === c._id ? (
                          <>
                            <button
                              onClick={() => {
                                handleUpdateCostCategory(c._id, editingCostText);
                                setEditingCostId(null);
                                setEditingCostText("");
                              }}
                              className="text-green-600 hover:text-green-700 cursor-pointer"
                              title="Save"
                            >
                              <Check />
                            </button>
                            <button
                              onClick={() => {
                                setEditingCostId(null);
                                setEditingCostText("");
                              }}
                              className="text-red-600 hover:text-red-700 cursor-pointer"
                              title="Cancel"
                            >
                              <X />
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              onClick={() => {
                                setEditingCostId(c._id);
                                setEditingCostText(c.category);
                              }}
                              className="cursor-pointer p-[0.4vw] rounded-full hover:bg-gray-100"
                              title="Edit"
                            >
                              Edit
                            </button>

                            <button
                              onClick={() => toggleCostItemForDeletion(c._id)}
                              className="cursor-pointer p-[0.4vw] rounded-full hover:bg-red-100"
                              title={`Mark ${c.category} for deletion`}
                            >
                              <Trash2 />
                            </button>

                            {costItemsToDelete.includes(c._id) && (
                              <button
                                onClick={() => handleDeleteCostCategory(c._id)}
                                className="ml-2 bg-red-600 text-white px-[0.9vw] py-[0.4vw] rounded-full text-[0.75vw]"
                              >
                                Delete
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    </div>
                  );
                })
              ) : (
                <p className="text-center text-gray-500 text-[0.9vw] py-[2vw]">No categories added yet.</p>
              )}
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
