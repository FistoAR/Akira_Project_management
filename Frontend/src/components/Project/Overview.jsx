import { useState, useEffect } from "react";
import { useLocation } from "react-router-dom";
import { Loader2, Trash2 } from "lucide-react";
import CreateTask from "./AddTask";
import Timeline from "./Timeline";
import EmployeeModal from "./AddEmployeeModal";
import EmplyeeReportsTable from "./EmplyeeReportsTable";
import AdminReportsTable from "./AdminReportsTable";
import ROIRequestModal from "./ROIManagement";
import { useNotification } from "../NotificationContext";

export default function Overview() {
  const location = useLocation();
  const { notify } = useNotification();

  const [role, setRole] = useState(null);
  const [currentUserId, setCurrentUserId] = useState(null);
  const [showYours, setShowYours] = useState(true);
  const [activeTab, setactiveTab] = useState("Both");

  const [tableShow, setTableShow] = useState("timeline");
  const {
    projectId,
    projectName,
    projectType,
    status,
    projectTab,
    statusHistory,
  } = location.state || {};
  const [projectData, setProjectData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [buttonLoading, setbuttonLoading] = useState(false);
  const [deletingId, setDeletingId] = useState("");
  const [error, setError] = useState(null);
  const [refreshTrigger, setRefreshTrigger] = useState(0);

  const [showEmployeeModal, setShowEmployeeModal] = useState(false);
  const [showROIModal, setShowROIModal] = useState(false);
  const [shouldHighlightROI, setShouldHighlightROI] = useState(false);
  const [addROI, setAddROI] = useState(false);

  const [correctionDate, setCorrectionDate] = useState("");
  const [correctionTime, setCorrectionTime] = useState("");

  const [stats, setStats] = useState({
    totalTasks: 0,
    totalActivities: 0,
    completed: 0,
    completedActivities: 0,
    ongoing: 0,
    ongoingActivities: 0,
    delayed: 0,
    delayedActivities: 0,
    overdue: 0,
    overdueActivities: 0,
  });

  const handleShow = (view) => {
    setTableShow(view);
  };
  const [showCreateTask, setShowCreateTask] = useState(false);

  const formatDateTime = (dateString, timeString) => {
    if (!dateString) return "N/A";
    try {
      let dt;
      if (timeString) {
        const dtObj = new Date(dateString);
        const datePart = dtObj.toISOString().split("T")[0];
        dt = new Date(`${datePart}T${timeString}`);
      } else {
        dt = new Date(dateString);
      }

      const day = String(dt.getDate()).padStart(2, "0");
      const month = String(dt.getMonth() + 1).padStart(2, "0");
      const year = String(dt.getFullYear()).slice(-2);
      const time = dt.toLocaleTimeString("en-US", {
        hour: "numeric",
        minute: "2-digit",
        hour12: true,
      });

      return `${day}/${month}/${year} ${time}`;
    } catch {
      return dateString;
    }
  };

  const formatDate = (dateString) => {
    if (!dateString) return "N/A";
    try {
      return new Date(dateString).toLocaleDateString("en-GB");
    } catch {
      return dateString;
    }
  };

  const checkROIStatus = async () => {
    try {
      const response = await fetch(
        `${import.meta.env.VITE_API_BASE_URL}/ReturnInvestment/${projectId}`
      );
      const result = await response.json();

      if (result.success && result.data) {
        const finalized = result.data.ReturnOfInvestment?.finalized;
        if (finalized && finalized.totalBudget && finalized.roiPeriod) {
          const actualReturns = finalized.actualRoi || [];
          const period = parseInt(finalized.roiPeriod);

          if (actualReturns.length >= period) {
            setShouldHighlightROI(false);
            return;
          }

          if (actualReturns.length > 0) {
            const lastEntry = actualReturns[actualReturns.length - 1];
            const lastEntryDate = new Date(lastEntry.createdAt);
            const currentDate = new Date();

            const isSameMonth =
              lastEntryDate.getMonth() === currentDate.getMonth() &&
              lastEntryDate.getFullYear() === currentDate.getFullYear();

            setShouldHighlightROI(!isSameMonth);
          } else {
            const roiCreatedDate = new Date(result.data.createdAt);
            const currentDate = new Date();

            const isPreviousMonth =
              roiCreatedDate.getMonth() < currentDate.getMonth() ||
              roiCreatedDate.getFullYear() < currentDate.getFullYear();

            setShouldHighlightROI(isPreviousMonth);
          }
        }
      } else if (result.data === null) {
        setAddROI(true);
      }
    } catch (error) {
      console.error("Error checking ROI status:", error);
    }
  };

  useEffect(() => {
    if (projectId && role !== "Employee") {
      // checkROIStatus();
    }
  }, [projectId, role, refreshTrigger, showROIModal]);

  const calculateStats = (tasks, filterByUserId = null) => {
    let totalTasks = 0;
    let totalActivities = 0;
    let completed = 0;
    let completedActivities = 0;
    let ongoing = 0;
    let ongoingActivities = 0;
    let delayed = 0;
    let delayedActivities = 0;
    let overdue = 0;
    let overdueActivities = 0;

    const currentDate = ["Canceled", "Hold"].includes(projectTab)
      ? new Date(statusHistory.createdAt)
      : new Date();

    if (!["Canceled", "Hold"].includes(projectTab)) {
      currentDate.setHours(0, 0, 0, 0);
    }

    tasks.forEach((task) => {
      const hasActivities =
        task.activities &&
        Array.isArray(task.activities) &&
        task.activities.length > 0;

      if (filterByUserId) {
        if (!hasActivities) {
          if (
            task.employee &&
            String(task.employee) !== String(filterByUserId)
          ) {
            return;
          }
        } else {
          const hasUserActivities = task.activities.some(
            (activity) =>
              activity.employee &&
              String(activity.employee) === String(filterByUserId)
          );

          if (!hasUserActivities) {
            return;
          }
        }
      }

      if (!hasActivities) {
        totalTasks++;
        const taskPercentage = task.percentage || 0;
        const taskEndDate = new Date(task.endDate);
        const taskEndTime = task.endTime || "23:59";
        const [endHour, endMinute] = taskEndTime.split(":").map(Number);
        taskEndDate.setHours(endHour, endMinute, 59, 999);

        if (taskPercentage === 100) {
          if (task.latestReportDate) {
            const completionDate = new Date(task.latestReportDate);
            if (completionDate > taskEndDate) {
              delayed++;
            } else {
              completed++;
            }
          }
        } else if (taskPercentage > 0 && taskPercentage < 100) {
          if (currentDate > taskEndDate) {
            overdue++;
          } else {
            ongoing++;
          }
        } else if (taskPercentage === 0) {
          if (currentDate > taskEndDate) {
            overdue++;
          } else {
            ongoing++;
          }
        }
      }

      if (hasActivities) {
        task.activities.forEach((activity) => {
          if (
            filterByUserId &&
            activity.employee &&
            String(activity.employee) !== String(filterByUserId)
          ) {
            return;
          }

          totalActivities++;
          const activityPercentage = activity.percentage || 0;
          const activityEndDate = new Date(activity.endDate);
          const activityEndTime = activity.endTime || "23:59";
          const [endHour, endMinute] = activityEndTime.split(":").map(Number);
          activityEndDate.setHours(endHour, endMinute, 59, 999);

          if (activityPercentage === 100) {
            if (activity.completedDate || activity.latestReportDate) {
              const activityCompletionDate = new Date(
                activity.completedDate || activity.latestReportDate
              );
              if (activityCompletionDate > activityEndDate) {
                delayedActivities++;
              } else {
                completedActivities++;
              }
            }
          } else if (activityPercentage > 0 && activityPercentage < 100) {
            if (currentDate > activityEndDate) {
              overdueActivities++;
            } else {
              ongoingActivities++;
            }
          } else if (activityPercentage === 0) {
            if (currentDate > activityEndDate) {
              overdueActivities++;
            } else {
              ongoingActivities++;
            }
          }
        });
      }
    });

    return {
      totalTasks,
      totalActivities,
      completed,
      completedActivities,
      ongoing,
      ongoingActivities,
      delayed,
      delayedActivities,
      overdue,
      overdueActivities,
    };
  };

  useEffect(() => {
    const handleCloseAddTask = () => {
      if (showCreateTask) {
        setShowCreateTask(false);
      }
    };

    window.addEventListener("closeAddTask", handleCloseAddTask);

    return () => {
      window.removeEventListener("closeAddTask", handleCloseAddTask);
    };
  }, [showCreateTask]);

  useEffect(() => {
    if (showEmployeeModal) return;

    const loadData = async () => {
      const userData =
        sessionStorage.getItem("user") || localStorage.getItem("user");
      const userObj = userData ? JSON.parse(userData) : null;
      const userRole = userObj?.role || "";
      const userId = userObj?.id || "";

      setRole(userRole);
      setCurrentUserId(userId);

      if (!projectId) {
        setError("No project ID provided");
        setLoading(false);
        return;
      }

      try {
        if (!showEmployeeModal && refreshTrigger != 0) {
          setLoading(false);
        } else {
          setLoading(true);
        }
        const response = await fetch(
          `${import.meta.env.VITE_API_BASE_URL}/projects/${projectId}`
        );

        if (!response.ok) {
          throw new Error(`HTTP error! status: ${response.status}`);
        }

        const data = await response.json();

        if (data.success) {
          setProjectData(data.data);
        } else {
          throw new Error(data.message || "Failed to load project data");
        }
      } catch (error) {
        console.error("Error fetching projects:", error);
        setError(error.message);
      } finally {
        setLoading(false);
      }
    };

    window.addEventListener("RefreshLoad", loadData);

    loadData();

    return () => {
      window.removeEventListener("RefreshLoad", loadData);
    };
  }, [projectId, refreshTrigger, showEmployeeModal]);

  useEffect(() => {
    if (projectData) {
      const tasks = projectData.tasks || [];
      const calculatedStats = calculateStats(
        tasks,
        showYours ? currentUserId : null
      );
      setStats(calculatedStats);
    } else {
      setStats({
        totalTasks: 0,
        totalActivities: 0,
        completed: 0,
        completedActivities: 0,
        ongoing: 0,
        ongoingActivities: 0,
        delayed: 0,
        delayedActivities: 0,
        overdue: 0,
        overdueActivities: 0,
      });
    }
  }, [projectData, refreshTrigger, showYours, role, currentUserId]);

  const handleTaskCancel = () => {
    setShowCreateTask(false);
    setRefreshTrigger((prev) => prev + 1);
  };

  const handleTaskUpdate = () => {
    setRefreshTrigger((prev) => prev + 1);
  };

  const handleAddEmployee = () => {
    setShowEmployeeModal(false);
    setRefreshTrigger((prev) => prev + 1);
  };

  const getOverallProjectStatus = () => {
    if (!projectData) return null;

    const today = new Date();
    const endDate = new Date(projectData.endDate);
    const percentage = projectData.percentage || 0;

    if (percentage === 100) {
      const reportDate = projectData.latestReportDate
        ? new Date(projectData.latestReportDate)
        : null;

      if (reportDate && reportDate > endDate) {
        return "delayed";
      }
      return "completed";
    } else if (endDate < today) {
      return "overdue";
    } else if (percentage > 0) {
      return "inprogress";
    } else {
      return "notstarted";
    }
  };

  const AddCorrectiondate = () => {
    const projectStatus = getOverallProjectStatus();

    if (projectStatus !== "completed" && projectStatus !== "delayed") {
      return false;
    }

    if (projectData.correctionDate && projectData.correctionDate.length > 0) {
      const latest =
        projectData.correctionDate[projectData.correctionDate.length - 1];

      return new Date(latest.date).getTime() < Date.now();
    }

    return new Date(projectData.endDate).getTime() < Date.now();
  };
  const changeDate = async () => {
    if (!correctionDate) {
      notify({
        title: "Warning",
        message: "Please select correction end date",
      });
      return;
    }

    try {
      setbuttonLoading(true);
      const response = await fetch(
        `${import.meta.env.VITE_API_BASE_URL}/projects`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            employeeID: currentUserId,
            date: correctionDate,
            time: correctionTime || "23:59",
            projectId: projectId,
          }),
        }
      );

      const data = await response.json();
      if (data.success) {
        notify({
          title: "Success",
          message: "Updated correction date Succesfully !",
        });
        setRefreshTrigger((prev) => prev + 1);
        setCorrectionDate("");
        setCorrectionTime("");
      } else {
        notify({
          title: "Error",
          message: "Updating correction date failed ",
        });
      }
    } catch (error) {
      notify({
        title: "Error",
        message: `Error updating project` + error,
      });
    } finally {
      setbuttonLoading(false);
    }
  };

  const removeDate = async (id) => {
    try {
      setDeletingId(id);
      const result = await fetch(
        `${import.meta.env.VITE_API_BASE_URL}/projects/deleteDate`,
        {
          method: "DELETE",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ correctionId: id, projectId }),
        }
      );

      const data = await result.json();
      if (data.success) {
        notify({
          title: "Success",
          message: data.message,
        });
        setRefreshTrigger((prev) => prev + 1);
      } else {
        notify({
          title: "Error",
          message: data.message,
        });
      }
    } catch (error) {
      notify({
        title: "Error",
        message: error,
      });
    } finally {
      setDeletingId("");
    }
  };

  if (showCreateTask) {
    return (
      <CreateTask
        onBack={handleTaskCancel}
        currentEmployees={projectData.employees || []}
        projectId={projectId}
        startDate={projectData.startDate}
        endDate={projectData.endDate}
        projectType={projectData.projectType || projectType}
        correctionDate={projectData.correctionDate}
      />
    );
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <div className="animate-spin rounded-full h-[1.8vw] w-[1.8vw] border-b-2 border-blue-600 mx-auto"></div>
        </div>
      </div>
    );
  }

  if (error || !projectData) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="bg-red-50 border border-red-200 rounded-lg p-6 max-w-md flex flex-col items-center">
          <h3 className="text-red-800 font-semibold mb-2 text-[0.82vw]">
            Please re login
          </h3>
          <p className="text-red-600">
            {error || "Project data not available"}
          </p>
        </div>
      </div>
    );
  }

  const addEmployee = () => {
    setShowEmployeeModal(true);
  };

  const handleEmployeeUpdate = (updatedEmployees) => {
    setProjectData((prev) => ({
      ...prev,
      employees: updatedEmployees.data.employees,
    }));
  };

  return (
    <div className={` min-h-screen h-[100%] max-h-[100%]`}>
      <div
        className={`flex justify-end gap-[0.5vw] mb-[0.5vw] absolute top-[6.3vw] ${
          role === "Employee" ? "right-[1.8vw]" : "right-[6.2vw]"
        }`}
      >
        <div className="bg-white p-[0.3vw] flex items-center rounded-full shadow-sm">
          <button
            onClick={() => setactiveTab("Task")}
            className={`px-[1.5vw] py-[0.2vw] rounded-full cursor-pointer transition text-[0.75vw] ${
              activeTab === "Task"
                ? "bg-blue-500 text-white"
                : "bg-gray-200 text-gray-700 hover:bg-gray-300"
            }`}
          >
            Task
          </button>
          <button
            onClick={() => setactiveTab("Activity")}
            className={`px-[1vw] py-[0.2vw] rounded-full cursor-pointer transition text-[0.75vw] ml-[0.3vw]
              ${
                activeTab === "Activity"
                  ? "bg-blue-500 text-white"
                  : "bg-gray-200 text-gray-700 hover:bg-gray-300"
              }`}
          >
            Activity
          </button>
          <button
            onClick={() => setactiveTab("Both")}
            className={`px-[1.5vw] py-[0.2vw] rounded-full cursor-pointer transition text-[0.75vw] ml-[0.3vw]
              ${
                activeTab === "Both"
                  ? "bg-blue-500 text-white"
                  : "bg-gray-200 text-gray-700 hover:bg-gray-300"
              }`}
          >
            Both
          </button>
        </div>

        <div className="bg-white p-[0.3vw] rounded-full flex items-center shadow-sm">
          <button
            onClick={() => setShowYours(false)}
            className={`px-[1vw] py-[0.2vw] rounded-full cursor-pointer transition text-[0.75vw] ${
              !showYours
                ? "bg-blue-500 text-white"
                : "bg-gray-200 text-gray-700 hover:bg-gray-300"
            }`}
          >
            Overall
          </button>
          <button
            onClick={() => setShowYours(true)}
            className={`px-[1vw] py-[0.2vw] rounded-full cursor-pointer transition text-[0.75vw] ml-[0.3vw]
              ${
                showYours
                  ? "bg-blue-500 text-white"
                  : "bg-gray-200 text-gray-700 hover:bg-gray-300"
              }`}
          >
            Yours
          </button>
        </div>
      </div>

      {role !== "Employee" && (
        <div className="flex justify-end mb-[0.5vw] absolute top-[6.3vw] right-[1.8vw]">
          <div className="bg-white p-[0.3vw] rounded-full shadow-sm flex items-center relative">
            <button
              onClick={() => setShowROIModal(true)}
              className={`px-[1vw] py-[0.2vw] rounded-full cursor-pointer transition text-[0.75vw] ${
                shouldHighlightROI
                  ? "bg-red-500 text-white "
                  : addROI
                  ? "bg-yellow-500 text-white"
                  : "bg-blue-600 text-white"
              }`}
            >
              ROI
            </button>
            {shouldHighlightROI && (
              <span className="absolute top-[-0.2vw] right-[-0.2vw] flex h-[0.6vw] w-[0.6vw] flex items-center justify-center">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-[0.5vw] w-[0.52vw] bg-red-500"></span>
              </span>
            )}

            {addROI && (
              <span className="absolute top-[-0.2vw] right-[-0.2vw] flex h-[0.6vw] w-[0.6vw] flex items-center justify-center">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-yellow-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-[0.5vw] w-[0.52vw] bg-yellow-500"></span>
              </span>
            )}
          </div>
        </div>
      )}

      <div className="flex justify-between w-[100%] ">
        <div className="bg-white rounded-lg shadow-sm flex flex-col  p-[0.6vw] gap-[0.7vw] w-[16%]">
          <div className="flex items-center justify-between ">
            <p
              className={`text-[1vw] font-medium   ${
                status === "completed"
                  ? "text-[#22c55e]"
                  : status === "overdue"
                  ? "text-[#ef4444]"
                  : status === "delayed"
                  ? "text-[#eab308]"
                  : status === "inprogress"
                  ? "text-[#6366f1]"
                  : "text-gray-700"
              }`}
            >
              {status === "completed"
                ? "Completed"
                : status === "overdue"
                ? "Overdue"
                : status === "delayed"
                ? "Delayed"
                : status === "inprogress"
                ? "In Progress"
                : "Not Started"}
            </p>
            <img
              src="/ProjectPages/overview/assEmp.webp"
              alt="Assigned Employees"
              className="w-[1.5vw] h-[1.5vw]"
            />
          </div>
          <p className="text-[0.8vw] text-gray-700">Project status</p>
        </div>

        <div className="bg-white rounded-lg shadow-sm flex flex-col p-[0.6vw] gap-[0.7vw] w-[16%]">
          <div className="flex items-center justify-between">
            <p className="text-[1.1vw] font-bold text-[#08C1CE]">
              {activeTab === "Task" ? (
                <>{stats.totalTasks}</>
              ) : activeTab === "Activity" ? (
                <>{stats.totalActivities && <>{stats.totalActivities}</>}</>
              ) : (
                <>
                  {stats.totalTasks}
                  {stats.totalActivities > 0 && (
                    <span className="text-[0.7vw] ml-[0.2vw]">
                      ({stats.totalActivities})
                    </span>
                  )}
                </>
              )}
            </p>
            <img
              src="/ProjectPages/overview/totalTask.webp"
              alt="Total Tasks"
              className="w-[1.5vw] h-[1.5vw]"
            />
          </div>
          <p className="text-[0.8vw] text-gray-700">
            {activeTab === "Activity" ? "Total Activities" : "Total Tasks"}
          </p>
        </div>

        <div className="bg-white rounded-lg shadow-sm flex flex-col  p-[0.6vw] gap-[0.7vw] w-[16%]">
          <div className="flex items-center justify-between">
            <p className="text-[1.1vw] font-bold text-green-500">
              {activeTab === "Task" ? (
                <>{stats.completed}</>
              ) : activeTab === "Activity" ? (
                <>
                  {stats.completedActivities && (
                    <>{stats.completedActivities}</>
                  )}
                </>
              ) : (
                <>
                  {stats.completed}
                  {stats.completedActivities > 0 && (
                    <span className="text-[0.7vw] ml-[0.2vw]">
                      ({stats.completedActivities})
                    </span>
                  )}
                </>
              )}
            </p>
            <img
              src="/ProjectPages/overview/completed.webp"
              alt="Completed Tasks"
              className="w-[1.5vw] h-[1.5vw]"
            />
          </div>
          <p className="text-[0.8vw] text-gray-700">
            {" "}
            {activeTab === "Activity"
              ? "Completed Activities"
              : "Completed Tasks"}{" "}
          </p>
        </div>

        <div className="bg-white rounded-lg shadow-sm flex flex-col p-[0.6vw] gap-[0.7vw] w-[16%]">
          <div className="flex items-center justify-between">
            <p className="text-[1.1vw] font-bold text-indigo-500">
              {activeTab === "Task" ? (
                <>{stats.ongoing}</>
              ) : activeTab === "Activity" ? (
                <>{stats.ongoingActivities && <>{stats.ongoingActivities}</>}</>
              ) : (
                <>
                  {stats.ongoing}
                  {stats.ongoingActivities > 0 && (
                    <span className="text-[0.7vw] ml-[0.2vw]">
                      ({stats.ongoingActivities})
                    </span>
                  )}
                </>
              )}
            </p>
            <img
              src="/ProjectPages/overview/onGoing.webp"
              alt="Ongoing Tasks"
              className="w-[1.5vw] h-[1.5vw]"
            />
          </div>
          <p className="text-[0.8vw] text-gray-700">
            {" "}
            {activeTab === "Activity"
              ? "Ongoing Activities"
              : "Ongoing Tasks"}{" "}
          </p>
        </div>

        <div className="bg-white rounded-lg shadow-sm flex flex-col  p-[0.6vw] gap-[0.7vw] w-[16%]">
          <div className="flex items-center justify-between">
            <p className="text-[1.1vw] font-bold text-yellow-500">
              {activeTab === "Task" ? (
                <>{stats.delayed}</>
              ) : activeTab === "Activity" ? (
                <>{stats.delayedActivities && <>{stats.delayedActivities}</>}</>
              ) : (
                <>
                  {stats.delayed}
                  {stats.delayedActivities > 0 && (
                    <span className="text-[0.7vw] ml-[0.2vw]">
                      ({stats.delayedActivities})
                    </span>
                  )}
                </>
              )}
            </p>
            <img
              src="/ProjectPages/overview/delayed.webp"
              alt="Delayed Tasks"
              className="w-[1.5vw] h-[1.5vw]"
            />
          </div>
          <p className="text-[0.8vw] text-gray-700">
            {" "}
            {activeTab === "Activity"
              ? "Delayed completed Activities"
              : "Delayed completed Tasks"}{" "}
          </p>
        </div>

        <div className="bg-white rounded-lg shadow-sm flex flex-col  p-[0.6vw] gap-[0.7vw] w-[16%]">
          <div className="flex items-center justify-between">
            <p className="text-[1.1vw] font-bold text-red-500">
              {activeTab === "Task" ? (
                <>{stats.overdue}</>
              ) : activeTab === "Activity" ? (
                <>{stats.overdueActivities && <>{stats.overdueActivities}</>}</>
              ) : (
                <>
                  {stats.overdue}
                  {stats.overdueActivities > 0 && (
                    <span className="text-[0.7vw] ml-[0.2vw]">
                      ({stats.overdueActivities})
                    </span>
                  )}
                </>
              )}
            </p>
            <img
              src="/ProjectPages/overview/overdue.webp"
              alt="Overdue Tasks"
              className="w-[1.5vw] h-[1.5vw]"
            />
          </div>
          <p className="text-[0.8vw] text-gray-700">
            {activeTab === "Activity" ? "Overdue Activities" : "Overdue Tasks"}{" "}
          </p>
        </div>
      </div>

      <div className="flex mt-[0.5vw] mb-[0.5vw] w-[100%] justify-between h-[17%]">
        <div className="bg-white p-[0.8vw] pt-0 rounded-lg shadow-sm w-[55.2%]">
          <div className="flex gap-[0.8vw] items-center justify-between ">
            <div className="flex items-center gap-[0.9vw]">
              <h2 className="text-[0.9vw] text-gray-900">
                {projectData.projectName}
              </h2>
              <span
                className={`text-white text-[0.7vw] px-[0.7vw] py-[0.12vw] rounded-full ${
                  projectData.priority === "High"
                    ? "bg-[#ef4444]"
                    : projectData.priority === "Medium"
                    ? "bg-[#facc15]"
                    : "bg-[#86efac]"
                }`}
              >
                {projectData.priority}
              </span>
            </div>
            <div className="flex items-center pt-[0.5vw]">
              <div className="relative w-[2vw] h-[2vw]">
                <img
                  src={
                    import.meta.env.VITE_API_BASE_URL +
                    projectData.createdBy.profile
                  }
                  alt={projectData.createdBy.name}
                  className="w-full h-full rounded-full   object-cover  shadow-sm"
                  onError={(e) => {
                    e.target.style.display = "none";
                    e.target.nextSibling.style.display = "flex";
                  }}
                />
                <div className="hidden absolute inset-0 bg-blue-500 text-white  rounded-full  flex items-center justify-center font-medium text-[0.9vw]">
                  {projectData.createdBy.name?.[0]?.toUpperCase() || "?"}
                </div>
              </div>
              <div className="ml-[0.5vw]">
                <p className="text-[0.85vw] text-gray-900">
                  {projectData.createdBy.name}
                </p>
                <p className="text-gray-400 text-[0.75vw]">Initiated By</p>
              </div>
            </div>
          </div>
          <p className="text-[0.76vw] text-gray-600 mt-[0.4vw] line-clamp-3">
            {projectData.projectDescription}
          </p>
        </div>

        <div className=" flex flex-col w-[44%] h-[100%] max-[100%] justify-between ">
          <div className="flex h-[47%] justify-between">
            <div className="flex items-center justify-center bg-white p-[0.5vw] rounded-lg shadow-sm w-[49%] gap-[0.7vw]">
              <img
                src="/ProjectPages/overview/crown.svg"
                alt="crown_icon"
                className="w-[2vw] h-[2vw]"
              />
              <div className="relative w-[1.8vw] h-[1.8vw]">
                <img
                  src={
                    import.meta.env.VITE_API_BASE_URL +
                    projectData.creator.profile
                  }
                  alt={projectData.creator.name}
                  className="w-full h-full rounded-full   object-cover  shadow-sm"
                  onError={(e) => {
                    e.target.style.display = "none";
                    e.target.nextSibling.style.display = "flex";
                  }}
                />
                <div className="hidden absolute inset-0 bg-blue-500 text-white  rounded-full  flex items-center justify-center font-medium text-[0.9vw]">
                  {projectData.creator.name?.[0]?.toUpperCase() || "?"}
                </div>
              </div>
              <div>
                <p className="font-medium text-[0.85vw] text-black">
                  {projectData.creator.name}
                </p>
                <p className=" text-[0.75vw] text-gray-500">Admin</p>
              </div>
            </div>

            <div className="bg-white p-4 rounded-lg shadow-sm w-[49%] gap-[0.3vw] flex flex-col justify-center">
              <p className="font-medium text-[0.85vw] text-center">
                Total assignees assigned - {projectData.employees.length}
              </p>
              <div className="flex justify-center items-center gap-[0.5vw]">
                <div
                  className="bg-blue-600 px-[0.5vw] py-[0.2vw] flex items-center justify-center rounded-full cursor-pointer gap-[0.3vw]"
                  onClick={() => addEmployee()}
                >
                  {role != "Employee" ? (
                    <>
                      <img
                        src="/ProjectPages/overview/addEmp.svg"
                        className="w-[0.9vw] h-[0.9vw]"
                      />
                      <button className="text-white text-[0.65vw] rounded-full cursor-pointer">
                        Add / view
                      </button>
                    </>
                  ) : (
                    <button className="text-white text-[0.65vw] rounded-full cursor-pointer">
                      view
                    </button>
                  )}
                </div>

                {projectData.employees.length > 0 && (
                  <div className="flex -space-x-[0.35vw] items-center">
                    {projectData.employees?.slice(0, 3).map((emp, index) => (
                      <div key={index} className="relative w-[1.3vw] h-[1.3vw]">
                        <img
                          src={import.meta.env.VITE_API_BASE_URL + emp.profile}
                          alt={emp.name}
                          className="w-full h-full rounded-full   object-cover  shadow-sm"
                          onError={(e) => {
                            e.target.style.display = "none";
                            e.target.nextSibling.style.display = "flex";
                          }}
                        />
                        <div className="hidden absolute inset-0 bg-blue-500 text-white  rounded-full  flex items-center justify-center font-medium text-[0.68vw]">
                          {emp.name?.[0]?.toUpperCase() || "?"}
                        </div>
                      </div>
                    ))}
                    {projectData.employees.length > 0 &&
                      projectData.employees?.length > 3 && (
                        <div className="w-[1.5vw] h-[1.5vw] rounded-full border-2 border-white bg-gray-400 flex items-center justify-center text-[0.7vw] text-white font-medium">
                          +{projectData.employees.length - 3}
                        </div>
                      )}
                  </div>
                )}
              </div>
            </div>
          </div>

          <div
            className="flex h-[47%] gap-[0.7vw] overflow-x-auto  w-[100%] pb-[0.1vw]"
            style={{
              scrollbarWidth: "thin",
              scrollbarColor: "#CBD5E0 #F7FAFC",
            }}
          >
            {AddCorrectiondate() && (
              <div className="bg-white p-[0.2vw] rounded-lg shadow-sm min-w-[49%] flex flex-col gap-[0.05vw] items-center justify-around">
                <p className="text-[0.82vw] text-center">
                  Add correction end date
                </p>
                <div className="flex gap-[0.3vw] items-center">
                  <div className="flex items-center gap-[0.4vw]">
                    <div className="flex items-center gap-[0.4vw]">
                      <div className="relative">
                        <input
                          type="date"
                          value={correctionDate}
                          min={new Date().toISOString().split("T")[0]}
                          onChange={(e) => setCorrectionDate(e.target.value)}
                          className={`border border-blue-500 rounded-full px-[0.7vw] ${
                            correctionDate ? "pr-[0vw]" : ""
                          }  py-[0.2vw] text-gray-700 text-[0.7vw] cursor-pointer`}
                        />
                        {correctionDate && (
                          <button
                            type="button"
                            onClick={() => setCorrectionDate("")}
                            className="absolute right-[1.3vw] top-1/2 -translate-y-1/2 text-gray-600 hover:text-gray-700 cursor-pointer"
                          >
                            ✕
                          </button>
                        )}
                      </div>

                      <div className="relative">
                        <input
                          type="time"
                          value={correctionTime}
                          onChange={(e) => setCorrectionTime(e.target.value)}
                          className={`border border-blue-500 rounded-full px-[0.4vw] py-[0.2vw] text-gray-700 text-[0.7vw] cursor-pointer`}
                        />
                        {correctionTime && (
                          <button
                            type="button"
                            onClick={() => setCorrectionTime("")}
                            className="absolute right-[1.4vw] top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700 cursor-pointer"
                          >
                            ✕
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  <button
                    className="bg-blue-500 flex gap-[0.3vw] hover:bg-blue-700 text-white rounded-full px-[0.5vw] py-[0.2vw]  text-[0.75vw] cursor-pointer"
                    onClick={changeDate}
                  >
                    {buttonLoading && (
                      <Loader2 className="w-[1.2vw] h-[1.2vw] animate-spin" />
                    )}
                    {buttonLoading ? "Adding..." : "Add"}
                  </button>
                </div>
              </div>
            )}

            <div className="bg-white p-[0.2vw] rounded-lg shadow-sm  min-w-[49%] flex flex-col gap-[0.05vw] items-center justify-around">
              <p className="text-[0.82vw] text-center">Starting Date</p>
              <p className="text-gray-700 text-[0.75vw] w-fit font-medium bg-[#D7E2FF] rounded-full px-[1vw] py-[0.2vw] text-center">
                {formatDate(projectData.startDate)}
              </p>
            </div>
            <div className="bg-white p-[0.2vw] rounded-lg shadow-sm  min-w-[49%] flex flex-col gap-[0.05vw] items-center justify-around">
              <p className="text-[0.82vw] text-center">Deadline Date</p>
              <p className="text-gray-700 text-[0.75vw] w-fit font-medium bg-[#D7E2FF] rounded-full px-[1vw] py-[0.2vw] text-center">
                {formatDate(projectData.endDate)}
              </p>
            </div>
            {projectData.correctionDate &&
              projectData.correctionDate.length > 0 &&
              projectData.correctionDate.map((dates, index) => {
                return (
                  <div className="bg-white relative p-[0.2vw] rounded-lg shadow-sm  min-w-[49%] flex flex-col gap-[0.05vw] items-center justify-around">
                    <p className="text-[0.82vw] text-center">
                      Correction date {index + 1}
                    </p>
                    <div className="flex items-center gap-[0.2vw]">
                      <p className="text-gray-700 text-[0.7vw] w-fit font-medium bg-[#D7E2FF] rounded-full px-[0.2vw] py-[0.2vw] text-center">
                        From : {formatDateTime(dates.createdAt)}
                      </p>

                      <p className="text-gray-700 text-[0.7vw] w-fit font-medium bg-[#D7E2FF] rounded-full px-[0.2vw] py-[0.2vw] text-center">
                        To : {formatDateTime(dates.date, dates.time)}
                      </p>
                    </div>

                    {dates.isDelete && (
                      <button
                        onClick={() => {
                          removeDate(dates._id);
                        }}
                        className=" absolute -top-[0.14vw] right-[0.3vw] text-red-600 hover:text-red-700 hover:bg-red-100 rounded-full p-[0.4vw]"
                      >
                        {deletingId == dates._id ? (
                          <Loader2 className="w-[1.2vw] h-[1.2vw] animate-spin" />
                        ) : (
                          <Trash2 className="w-[1vw] h-[1vw] cursor-pointer" />
                        )}
                      </button>
                    )}
                  </div>
                );
              })}
          </div>
        </div>
      </div>

      <div className="flex justify-between items-center ">
        <div className="space-x-2 bg-white p-[0.5vw] rounded-full">
          <button
            onClick={() => handleShow("timeline")}
            className={`px-[0.5vw] py-[0.2vw] rounded-full cursor-pointer transition  text-[0.8vw]
                      ${
                        tableShow === "timeline"
                          ? "bg-blue-500 text-white hover:bg-blue-400 hover:text-black"
                          : "bg-gray-300 text-gray-700 hover:bg-gray-500 hover:text-white"
                      }`}
          >
            Timeline
          </button>

          <button
            onClick={() => handleShow("list")}
            className={`px-[1.5vw] py-[0.2vw] rounded-full cursor-pointer transition  text-[0.8vw]
                         ${
                           tableShow === "list"
                             ? "bg-blue-500 text-white hover:bg-blue-400 hover:text-black"
                             : "bg-gray-300 text-gray-700 hover:bg-gray-500 hover:text-white"
                         }`}
          >
            List
          </button>

          {role != "Employee" && (
            <button
              onClick={() => handleShow("reports")}
              className={`px-[0.8vw] py-[0.2vw] rounded-full cursor-pointer transition  text-[0.8vw]
                         ${
                           tableShow === "reports"
                             ? "bg-blue-500 text-white hover:bg-blue-400 hover:text-black"
                             : "bg-gray-300 text-gray-700 hover:bg-gray-500 hover:text-white"
                         }`}
            >
              Reports
            </button>
          )}
        </div>

        {(["Admin", "Super Admin"].includes(role) && !["Hold", "Canceled"].includes(projectTab)) && (
          <button
            className="bg-blue-600 hover:bg-blue-500 cursor-pointer text-white px-[0.6vw] py-[0.35vw] text-[0.75vw] rounded-full"
            onClick={() => setShowCreateTask(true)}
          >
            + Add Task
          </button>
        )}
      </div>

      <div className="mt-[0.5vw] mb-[0.5vw] ">
        {tableShow === "timeline" ? (
          <div>
            <Timeline
              EmployeeData={projectData.employees || []}
              projectData={projectData.tasks || []}
              projectTab={projectTab}
              statusHistory={statusHistory}
            />
          </div>
        ) : role !== "Employee" && tableShow !== "list" ? (
          <AdminReportsTable
            tasks={projectData.tasks || []}
            projectName={projectData.projectName}
            companyName={projectData.companyName}
            currentEmployees={projectData.employees || []}
            onBack={handleTaskCancel}
            onTaskUpdate={handleTaskUpdate}
            projectTab={projectTab}
            statusHistory={statusHistory}
          />
        ) : (
          <EmplyeeReportsTable
            tasks={projectData.tasks || []}
            projectName={projectData.projectName}
            companyName={projectData.companyName}
            onBack={handleTaskCancel}
            onTaskUpdate={handleTaskUpdate}
            startDate={projectData.startDate}
            endDate={projectData.endDate}
            projectType={projectData.projectType || projectType}
            projectTab={projectTab}
            statusHistory={statusHistory}
          />
        )}
      </div>

      {showEmployeeModal && (
        <EmployeeModal
          isOpen={showEmployeeModal}
          projectName={projectName}
          onClose={handleAddEmployee}
          projectId={projectId}
          allEmployees={projectData.allEmployees || []}
          currentEmployees={projectData.employees || []}
          onUpdate={handleEmployeeUpdate}
          projectTab={projectTab}
        />
      )}

      {showROIModal && (
        <ROIRequestModal
          isOpen={showROIModal}
          onClose={() => setShowROIModal(false)}
          projectId={projectId}
          employeeId={currentUserId}
        />
      )}
    </div>
  );
}
