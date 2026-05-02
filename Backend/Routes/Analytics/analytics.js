const express = require("express");
const router = express.Router();
const mongoose = require("mongoose");
const {
  Project_Details,
  Tasks,
  TaskReports,
  Employee_details,
  Initiate,
  Outcome,
  UnscheduledTask,
  DayReport,
  Budgetary,
} = require("../../Models/DB_Collections");

const getEffectiveDeadline = (project, outcome) => {
  let projectDeadline = null;

  if (project.correctionDate && project.correctionDate.length > 0) {
    const latestCorrection =
      project.correctionDate[project.correctionDate.length - 1];
    projectDeadline = new Date(latestCorrection.date);

    if (latestCorrection.time) {
      const datePart = projectDeadline.toISOString().split("T")[0];
      const [hours, minutes] = latestCorrection.time.split(":");
      projectDeadline = new Date(`${datePart}T${latestCorrection.time}`);
    } else {
      projectDeadline.setHours(23, 59, 59, 999);
    }
  } else if (outcome && outcome.onBoarded?.expectedCompletionDate) {
    projectDeadline = new Date(outcome.onBoarded.expectedCompletionDate);
    projectDeadline.setHours(23, 59, 59, 999);
  }

  return projectDeadline;
};

router.get("/overview", async (req, res) => {
  try {
    const [projectsFromDb, allOutcomes, allInitiates, allTasks, allReports] =
      await Promise.all([
        Project_Details.find().sort({ createdAt: -1 }).lean(),
        Outcome.find().sort({ createdAt: -1 }).lean(),
        Initiate.find().sort({ createdAt: -1 }).lean(),
        Tasks.find().sort({ createdAt: -1 }).lean(),
        TaskReports.find().sort({ createdAt: -1 }).lean(),
      ]);

    const currentDate = new Date();

    const outcomeMap = new Map(allOutcomes.map((o) => [o.clientId, o]));
    const initiateMap = new Map(allInitiates.map((i) => [i.clientId, i]));
    const tasksByProject = allTasks.reduce((acc, task) => {
      const projectId = task.projectId.toString();
      if (!acc[projectId]) acc[projectId] = [];
      acc[projectId].push(task);
      return acc;
    }, {});

    const overallStats = {
      completed: 0,
      ongoing: 0,
      overdue: 0,
      notStarted: 0,
      delayed: 0,
      hold: 0,
      canceled: 0,
    };

    const projectsWithStatus = projectsFromDb.map((project) => {
      const projectPercentage = project.percentage || 0;
      const outcome = outcomeMap.get(project.clientId);
      const initiate = initiateMap.get(project.clientId);
      const projectTasks = tasksByProject[project._id.toString()] || [];

      let projectStatus = "Not Started";

      if (project.status === "Hold") {
        overallStats.hold++;
        return {
          projectId: project._id,
          projectName: initiate?.projectName || "Unknown Project",
          status: "Hold",
          projectStatus: "Hold",
          percentage: projectPercentage,
        };
      }

      if (project.status === "Canceled") {
        overallStats.canceled++;
        return {
          projectId: project._id,
          projectName: initiate?.projectName || "Unknown Project",
          status: "Canceled",
          projectStatus: "Canceled",
          percentage: projectPercentage,
        };
      }

      const projectDeadline = getEffectiveDeadline(project, outcome);

      if (projectPercentage === 100) {
        const projectTaskIds = projectTasks.map((t) => t._id.toString());
        const reportsForProject = allReports.filter((r) =>
          projectTaskIds.includes(r.taskId)
        );

        const lastReport =
          reportsForProject.length > 0
            ? reportsForProject.reduce((latest, current) =>
                new Date(current.createdAt) > new Date(latest.createdAt)
                  ? current
                  : latest
              )
            : null;

        const actualCompletionDate = lastReport
          ? new Date(lastReport.createdAt)
          : null;

        if (
          projectDeadline &&
          actualCompletionDate &&
          actualCompletionDate > projectDeadline
        ) {
          projectStatus = "Delayed";
        } else {
          projectStatus = "Completed";
        }
      } else {
        if (projectDeadline && currentDate > projectDeadline) {
          projectStatus = "Overdue";
        } else if (projectPercentage > 0) {
          projectStatus = "In Progress";
        } else if (projectPercentage === 0 && currentDate < projectDeadline) {
          projectStatus = "Not Started";
        } else {
          projectStatus = "In Progress";
        }
      }

      switch (projectStatus) {
        case "Completed":
          overallStats.completed++;
          break;
        case "In Progress":
          overallStats.ongoing++;
          break;
        case "Overdue":
          overallStats.overdue++;
          break;
        case "Not Started":
          overallStats.notStarted++;
          break;
        case "Delayed":
          overallStats.delayed++;
          break;
      }

      return {
        projectId: project._id,
        projectName: initiate?.projectName || "Unknown Project",
        status: projectStatus,
        projectStatus: project.status,
        percentage: projectPercentage,
      };
    });

    res.json({
      success: true,
      data: {
        projects: projectsWithStatus,
        overallStats: {
          completed: overallStats.completed,
          ongoing: overallStats.ongoing,
          overdue: overallStats.overdue,
          delayed: overallStats.delayed,
          notStarted: overallStats.notStarted,
          hold: overallStats.hold,
          canceled: overallStats.canceled,
        },
      },
    });
  } catch (error) {
    console.error("Error fetching analytics:", error);
    res.status(500).json({
      success: false,
      message: "Error fetching analytics data",
      error: error.message,
    });
  }
});

router.get("/project/:projectId", async (req, res) => {
  try {
    const { projectId } = req.params;

    const projectResults = await Project_Details.aggregate([
      {
        $match: { _id: new mongoose.Types.ObjectId(projectId) },
      },
      {
        $lookup: {
          from: "client_initiates",
          localField: "clientId",
          foreignField: "clientId",
          as: "clientDetails",
        },
      },
      {
        $unwind: {
          path: "$clientDetails",
          preserveNullAndEmptyArrays: true,
        },
      },
      {
        $lookup: {
          from: "client_outcomes",
          localField: "clientId",
          foreignField: "clientId",
          as: "outcomeDetails",
        },
      },
      {
        $unwind: {
          path: "$outcomeDetails",
          preserveNullAndEmptyArrays: true,
        },
      },
      {
        $lookup: {
          from: "employee_details",
          let: {
            empIds: {
              $map: {
                input: "$employees",
                as: "empIdStr",
                in: { $toObjectId: "$$empIdStr" },
              },
            },
          },
          pipeline: [{ $match: { $expr: { $in: ["$_id", "$$empIds"] } } }],
          as: "assignedEmployees",
        },
      },
      { $sort: { createdAt: -1 } },
    ]);

    if (!projectResults || projectResults.length === 0) {
      return res
        .status(404)
        .json({ success: false, message: "Project not found" });
    }

    const project = projectResults[0];
    const currentDate = ["Hold", "Canceled"].includes(project.status)
      ? new Date(project.statusHistory[project.statusHistory.length - 1].createdAt)
      : new Date();

    let projectStartDate = null;
    let projectEndDate = null;
    if (project.outcomeDetails?.onBoarded) {
      projectStartDate = project.outcomeDetails.onBoarded.startDate
        ? new Date(project.outcomeDetails.onBoarded.startDate)
        : null;
      projectEndDate = getEffectiveDeadline(project, project.outcomeDetails);
      if (projectEndDate) {
        projectEndDate.setHours(23, 59, 59, 999);
      }
    }

    const projectTasks = await Tasks.find({ projectId }).lean();
    const taskIds = projectTasks.map((task) => task._id.toString());
    
    const [taskReports, dayReports, budgetary] = await Promise.all([
      TaskReports.find({ taskId: { $in: taskIds } }).lean(),
      DayReport.find({ taskId: { $in: taskIds } }).lean(),
      Budgetary.findOne({ clientId: project.clientId }).lean(),
    ]);

    let projectStatus = "Not Started";
    const projectPercentage = project.percentage || 0;

    if (projectPercentage === 100) {
      const allTaskReports = taskReports.filter((r) => !r.activityId);
      const activityReports = taskReports.filter((r) => r.activityId);

      const lastReport =
        [...allTaskReports, ...activityReports].length > 0
          ? [...allTaskReports, ...activityReports].reduce((latest, current) =>
              new Date(current.createdAt) > new Date(latest.createdAt)
                ? current
                : latest
            )
          : null;

      const actualCompletionDate = lastReport
        ? new Date(lastReport.createdAt)
        : null;

      if (
        projectEndDate &&
        actualCompletionDate &&
        actualCompletionDate > projectEndDate
      ) {
        projectStatus = "Delayed";
      } else {
        projectStatus = "Completed";
      }
    } else {
      if (currentDate > projectEndDate) {
        projectStatus = "Overdue";
      } else if (projectPercentage > 0 && currentDate < projectEndDate) {
        projectStatus = "In Progress";
      } else if (
        projectPercentage === 0 &&
        projectEndDate &&
        currentDate < projectEndDate
      ) {
        projectStatus = "Not Started";
      } else {
        projectStatus = "In Progress";
      }
    }

    let stats = {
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
      notStarted: 0,
      notStartedActivities: 0,
      totalLabourCost: 0,
      totalOtherCost: 0,
    };

    projectTasks.forEach((task) => {
      // Sum task-level budget
      if (task.budget && Array.isArray(task.budget)) {
        task.budget.forEach((item) => {
          if (item.costCategory === "Labour") {
            stats.totalLabourCost += Number(item.cost) || 0;
          } else {
            stats.totalOtherCost += Number(item.cost) || 0;
          }
        });
      }

      // Sum activity-level budget
      if (task.activities && Array.isArray(task.activities)) {
        task.activities.forEach((activity) => {
          if (activity.budget && Array.isArray(activity.budget)) {
            activity.budget.forEach((item) => {
              if (item.costCategory === "Labour") {
                stats.totalLabourCost += Number(item.cost) || 0;
              } else {
                stats.totalOtherCost += Number(item.cost) || 0;
              }
            });
          }
        });
      }
    });

    const getActualStartDate = (taskId, activityId = null) => {
      // Prioritize actualStartDate from TaskReports
      const relevantTaskReports = taskReports.filter((r) => {
        const match = activityId ? r.activityId === activityId : r.taskId === taskId && !r.activityId;
        return match && r.actualStartDate;
      });

      if (relevantTaskReports.length > 0) {
        const sorted = relevantTaskReports.sort(
          (a, b) => new Date(a.actualStartDate) - new Date(b.actualStartDate)
        );
        return sorted[0].actualStartDate;
      }

      // Fallback to dayReports (createdAt)
      const relevantDayReports = dayReports.filter((r) => {
        if (activityId) {
          return r.activityId === activityId;
        }
        return r.taskId === taskId && !r.activityId;
      });

      if (relevantDayReports.length === 0) return null;

      const sortedReports = relevantDayReports.sort(
        (a, b) => new Date(a.createdAt) - new Date(b.createdAt)
      );
      return sortedReports[0].createdAt;
    };

    const getCompletionDate = (taskId, activityId = null) => {
      const relevantReports = taskReports.filter((r) => {
        const match = activityId ? r.activityId === activityId : r.taskId === taskId;
        const isComplete = Number(r.percentage) === 100;
        return match && isComplete && r.actualEndDate;
      });

      if (relevantReports.length === 0) {
        // Fallback to original logic if actualEndDate is missing (old reports)
        const oldReports = taskReports.filter(r => {
          const match = activityId ? r.activityId === activityId && r.percentage === 100 : r.taskId === taskId && r.percentage === 100;
          return match;
        });
        if (oldReports.length === 0) return null;
        return oldReports.sort((a,b) => new Date(b.createdAt) - new Date(a.createdAt))[0].createdAt;
      }

      const sortedReports = relevantReports.sort(
        (a, b) => new Date(b.actualEndDate) - new Date(a.actualEndDate)
      );
      return sortedReports[0].actualEndDate;
    };

    const getLastReportDate = (taskId, activityId = null) => {
      const relevantReports = taskReports.filter((r) => {
        if (activityId) {
          return r.activityId === activityId;
        }
        return r.taskId === taskId ;
      });

      if (relevantReports.length === 0) return null;

      const sortedReports = relevantReports.sort(
        (a, b) => new Date(b.createdAt) - new Date(a.createdAt)
      );
      return sortedReports[0].createdAt;
    };

    const calculateStatus = (item, actualStartDate, completionDate, isActivity = false) => {
      const percentage = item.percentage || 0;

      const scheduledStartDate = new Date(item.startDate);
      if (item.startTime) {
        const [h = 0, m = 0, s = 0] = item.startTime.split(":").map(Number);
        scheduledStartDate.setHours(h, m, s, 0);
      } else {
        scheduledStartDate.setHours(0, 0, 0, 0);
      }

      const scheduledEndDate = new Date(item.endDate);
      if (item.endTime) {
        const [h = 23, m = 59, s = 59] = item.endTime.split(":").map(Number);
        scheduledEndDate.setHours(h, m, s, 0);
      } else {
        scheduledEndDate.setHours(23, 59, 59, 999);
      }

      const scheduledDuration = scheduledEndDate - scheduledStartDate;

      let status = "Not Started";

      if (percentage === 100) {
        status = "Completed";

        if (completionDate) {
          const actualEndDate = new Date(completionDate);
          const effectiveStartDate = actualStartDate
            ? new Date(actualStartDate)
            : scheduledStartDate;

          const actualDuration = actualEndDate - effectiveStartDate;

          if (actualEndDate > scheduledEndDate || actualDuration > scheduledDuration) {
            status = "Delayed";
          }
        }
      } else if (percentage > 0) {
        status = "In Progress";

        if (currentDate > scheduledEndDate) {
          status = "Overdue";
        } else if (actualStartDate) {
          const effectiveStartDate = new Date(actualStartDate);
          const currentDuration = currentDate - effectiveStartDate;

          if (currentDuration > scheduledDuration) {
            status = "Overdue";
          }
        }
      } else {
        status = currentDate > scheduledEndDate ? "Overdue" : "Not Started";
      }

      return status;
    };

    const tasksWithDetails = projectTasks.map((task) => {
      const hasActivities =
        task.activities &&
        Array.isArray(task.activities) &&
        task.activities.length > 0;

      let taskStatus = "Not Started";
      let taskActualStartDate = null;
      let taskCompletionDate = null;
      let lastReportDate = null;
      let taskActualLabourCost = 0;
      let taskActualOtherCost = 0;

      const calculateActualCosts = (taskId, activityId = null) => {
        let labourCost = 0;
        let otherCost = 0;

        const relevantReports = taskReports.filter(r => 
          activityId ? r.activityId === activityId : r.taskId === taskId && !r.activityId
        );

        relevantReports.forEach(report => {
          // 1. Manpower Cost
          if (report.actualStartDate && report.actualStartTime && report.actualEndDate && report.actualEndTime) {
            const start = new Date(`${report.actualStartDate}T${report.actualStartTime}`);
            const end = new Date(`${report.actualEndDate}T${report.actualEndTime}`);
            const hours = Math.max(0, (end - start) / (1000 * 60 * 60));
            
            const employee = project.assignedEmployees.find(e => e._id.toString() === report.employeeID);
            if (employee && employee.ctc) {
              // Assuming CTC is monthly, hourly rate = CTC / (22 days * 8 hours)
              const hourlyRate = (employee.ctc / (22 * 8));
              labourCost += hours * hourlyRate;
            }
          }

          // 2. Report Budget Items
          if (report.budget && Array.isArray(report.budget)) {
            report.budget.forEach(item => {
              if (item.costCategory === "Labour") {
                labourCost += Number(item.cost) || 0;
              } else {
                otherCost += Number(item.cost) || 0;
              }
            });
          }
        });

        return { labourCost, otherCost };
      };

      if (!hasActivities) {
        stats.totalTasks++;

        const taskIdStr = task._id.toString();
        taskActualStartDate = getActualStartDate(taskIdStr);
        taskCompletionDate = getCompletionDate(taskIdStr);
        lastReportDate = getLastReportDate(taskIdStr);

        const { labourCost, otherCost } = calculateActualCosts(taskIdStr);
        taskActualLabourCost = labourCost;
        taskActualOtherCost = otherCost;

        taskStatus = calculateStatus(task, taskActualStartDate, taskCompletionDate, false);

        switch (taskStatus) {
          case "Completed":
            stats.completed++;
            break;
          case "Delayed":
            stats.delayed++;
            break;
          case "Overdue":
            stats.overdue++;
            break;
          case "In Progress":
            stats.ongoing++;
            break;
          case "Not Started":
            stats.notStarted++;
            break;
        }
      }

      if (hasActivities) {
        task.activities = task.activities.map((activity) => {
          stats.totalActivities++;

          const activityIdStr = activity._id.toString();
          const taskIdStr = task._id.toString();

          const { labourCost, otherCost } = calculateActualCosts(taskIdStr, activityIdStr);
          const activityActualLabourCost = labourCost;
          const activityActualOtherCost = otherCost;
          taskActualLabourCost += labourCost;
          taskActualOtherCost += otherCost;

          // Get reports for this activity
          const activityReports = taskReports.filter(r => r.activityId === activityIdStr).map(r => {
            const emp = project.assignedEmployees.find(e => e._id.toString() === r.employeeID);
            let reportLabourCost = 0;
            if (r.actualStartDate && r.actualStartTime && r.actualEndDate && r.actualEndTime && emp?.ctc) {
               const start = new Date(`${r.actualStartDate}T${r.actualStartTime}`);
               const end = new Date(`${r.actualEndDate}T${r.actualEndTime}`);
               const hours = Math.max(0, (end - start) / (1000 * 60 * 60));
               reportLabourCost = hours * (emp.ctc / (22 * 8));
            }
            // Add budget labour cost if any
            if (r.budget && Array.isArray(r.budget)) {
                r.budget.forEach(b => { if(b.costCategory === "Labour") reportLabourCost += Number(b.cost) || 0; });
            }

            return {
              ...r,
              employeeName: emp?.employeeName || "Unknown",
              manpowerCost: reportLabourCost,
              otherCost: (r.budget || []).filter(b => b.costCategory !== "Labour").reduce((s, b) => s + (Number(b.cost) || 0), 0)
            };
          });

          const activityActualStartDate = getActualStartDate(taskIdStr, activityIdStr);
          const activityCompletionDate = getCompletionDate(taskIdStr, activityIdStr);
          const activityLastReportDate = getLastReportDate(taskIdStr, activityIdStr);

          const activityStatus = calculateStatus(
            activity,
            activityActualStartDate,
            activityCompletionDate,
            true
          );

          switch (activityStatus) {
            case "Completed":
              stats.completedActivities++;
              break;
            case "Delayed":
              stats.delayedActivities++;
              break;
            case "Overdue":
              stats.overdueActivities++;
              break;
            case "In Progress":
              stats.ongoingActivities++;
              break;
            case "Not Started":
              stats.notStartedActivities++;
              break;
          }

          return {
            ...activity,
            status: activityStatus,
            actualStartDate: activityActualStartDate,
            completionDate: activityCompletionDate,
            lastReportDate: activityLastReportDate,
            actualLabourCost: activityActualLabourCost,
            actualOtherCost: activityActualOtherCost,
            reports: activityReports,
          };
        });
      }

      if (hasActivities) {
        const activityStatuses = task.activities.map((a) => a.status);
        if (activityStatuses.includes("Overdue")) {
          taskStatus = "Overdue";
        } else if (activityStatuses.includes("Delayed")) {
          taskStatus = "Delayed";
        } else if (activityStatuses.includes("In Progress")) {
          taskStatus = "In Progress";
        } else if (activityStatuses.every((s) => s === "Completed")) {
          taskStatus = "Completed";
        } else {
          taskStatus = "Not Started";
        }

        // Aggregate dates from activities
        const startDates = task.activities.map(a => a.actualStartDate).filter(d => d);
        if (startDates.length > 0) {
          taskActualStartDate = new Date(Math.min(...startDates.map(d => new Date(d))));
        }
        const compDates = task.activities.map(a => a.completionDate).filter(d => d);
        if (compDates.length > 0) {
          taskCompletionDate = new Date(Math.max(...compDates.map(d => new Date(d))));
        }
        const reportDates = task.activities.map(a => a.lastReportDate).filter(d => d);
        if (reportDates.length > 0) {
          lastReportDate = new Date(Math.max(...reportDates.map(d => new Date(d))));
        }
      }

      // Reports for task itself (if no activities)
      const taskReportsList = hasActivities ? [] : taskReports.filter(r => r.taskId === task._id.toString() && !r.activityId).map(r => {
        const emp = project.assignedEmployees.find(e => e._id.toString() === r.employeeID);
        let reportLabourCost = 0;
        if (r.actualStartDate && r.actualStartTime && r.actualEndDate && r.actualEndTime && emp?.ctc) {
           const start = new Date(`${r.actualStartDate}T${r.actualStartTime}`);
           const end = new Date(`${r.actualEndDate}T${r.actualEndTime}`);
           const hours = Math.max(0, (end - start) / (1000 * 60 * 60));
           reportLabourCost = hours * (emp.ctc / (22 * 8));
        }
        if (r.budget && Array.isArray(r.budget)) {
            r.budget.forEach(b => { if(b.costCategory === "Labour") reportLabourCost += Number(b.cost) || 0; });
        }
        return {
          ...r,
          employeeName: emp?.employeeName || "Unknown",
          manpowerCost: reportLabourCost,
          otherCost: (r.budget || []).filter(b => b.costCategory !== "Labour").reduce((s, b) => s + (Number(b.cost) || 0), 0)
        };
      });

      return {
        ...task,
        status: taskStatus,
        actualStartDate: taskActualStartDate,
        completionDate: taskCompletionDate,
        lastReportDate: lastReportDate,
        actualLabourCost: taskActualLabourCost,
        actualOtherCost: taskActualOtherCost,
        reports: taskReportsList,
      };
    });

    // Final global actual stats
    let totalActualLabourCost = 0;
    let totalActualOtherCost = 0;
    tasksWithDetails.forEach(t => {
      totalActualLabourCost += t.actualLabourCost || 0;
      totalActualOtherCost += t.actualOtherCost || 0;
    });

    stats.totalActualLabourCost = totalActualLabourCost;
    stats.totalActualOtherCost = totalActualOtherCost;

    res.json({
      success: true,
      data: {
        project: {
          projectId: project._id,
          projectName: project.clientDetails?.projectName,
          companyName: project.clientDetails?.companyName,
          projectDescription: project.clientDetails?.projectDescription,
          colorCode: project.colorCode,
          priority: project.priority,
          percentage: project.percentage,
          employees: project.assignedEmployees,
          startDate: projectStartDate,
          endDate: projectEndDate,
          status: projectStatus,
          projectStatus: project.status,
          projectType:project.projectType,
        },
        tasks: tasksWithDetails.slice().reverse(),
        stats: stats,
        budgetary: budgetary?.costEntry?.finalized?.items || [],
      },
    });
  } catch (error) {
    console.error("Error fetching project analytics:", error);
    res.status(500).json({
      success: false,
      message: "Error fetching project analytics",
      error: error.message,
    });
  }
});


router.get("/timeline", async (req, res) => {
  try {
    const projects = await Project_Details.find({
      status: { $nin: ["Hold", "Canceled"] },
    }).lean();

    if (projects.length === 0) {
      return res.json({
        success: true,
        data: { timeline: [], startDate: null },
      });
    }

    const [allOutcomes, allReports] = await Promise.all([
      Outcome.find().lean(),
      TaskReports.find().lean(),
    ]);

    const outcomeMap = new Map(allOutcomes.map((o) => [o.clientId, o]));

    const earliestProject = projects.reduce((earliest, project) => {
      const projectDate = new Date(project.createdAt);
      return projectDate < earliest ? projectDate : earliest;
    }, new Date());

    const currentDate = new Date();
    const monthsDiff =
      (currentDate.getFullYear() - earliestProject.getFullYear()) * 12 +
      (currentDate.getMonth() - earliestProject.getMonth()) +
      1;

    const timelineData = [];

    const latestProjectReportsMap = new Map();
    const reportsByProject = new Map();

    allReports.forEach((report) => {
      if (!reportsByProject.has(report.projectId)) {
        reportsByProject.set(report.projectId, []);
      }
      reportsByProject.get(report.projectId).push(report);
    });

    reportsByProject.forEach((reports, projectId) => {
      const latestReport = reports.reduce((latest, current) =>
        new Date(current.createdAt) > new Date(latest.createdAt)
          ? current
          : latest
      );
      latestProjectReportsMap.set(projectId, latestReport);
    });

    for (let i = 0; i < monthsDiff; i++) {
      const monthStart = new Date(
        earliestProject.getFullYear(),
        earliestProject.getMonth() + i,
        1,
        0,
        0,
        0,
        0
      );

      const monthEnd = new Date(
        earliestProject.getFullYear(),
        earliestProject.getMonth() + i + 1,
        0,
        23,
        59,
        59,
        999
      );

      let completed = 0;
      let delayed = 0;

      projects.forEach((project) => {
        const projectPercentage = project.percentage || 0;

        if (projectPercentage !== 100) {
          return;
        }

        const outcome = outcomeMap.get(project.clientId);
        const projectDeadline = getEffectiveDeadline(project, outcome);

        if (!projectDeadline) {
          return;
        }

        const latestReport = latestProjectReportsMap.get(
          project._id.toString()
        );
        const completionDate = latestReport
          ? new Date(latestReport.createdAt)
          : null;

        if (
          completionDate &&
          completionDate >= monthStart &&
          completionDate <= monthEnd
        ) {
          if (completionDate > projectDeadline) {
            delayed++;
          } else {
            completed++;
          }
        }
      });

      timelineData.push({
        month: monthStart.toLocaleDateString("en-US", {
          month: "short",
          year: "2-digit",
        }),
        completed,
        delayed,
      });
    }

    res.json({
      success: true,
      data: {
        timeline: timelineData,
        startDate: earliestProject,
      },
    });
  } catch (error) {
    console.error("Error fetching timeline data:", error);
    res.status(500).json({
      success: false,
      message: "Error fetching timeline data",
      error: error.message,
    });
  }
});

router.get("/team-members", async (req, res) => {
  try {
    const [
      projectsFromDb,
      allOutcomes,
      allInitiates,
      allTasks,
      allReports,
      allEmployees,
    ] = await Promise.all([
      Project_Details.find().sort({ createdAt: -1 }).lean(),
      Outcome.find().lean(),
      Initiate.find().lean(),
      Tasks.find().lean(),
      TaskReports.find().lean(),
      Employee_details.find().lean(),
    ]);

    const outcomeMap = new Map(allOutcomes.map((o) => [o.clientId, o]));
    const initiateMap = new Map(allInitiates.map((i) => [i.clientId, i]));
    const employeeMap = new Map(
      allEmployees.map((emp) => [emp._id.toString(), emp])
    );

    const tasksByProject = allTasks.reduce((acc, task) => {
      const projectId = task.projectId.toString();
      if (!acc[projectId]) acc[projectId] = [];
      acc[projectId].push(task);
      return acc;
    }, {});

    const projectsWithDetails = projectsFromDb.map((project) => {
      let currentDate = new Date();

      if (project.status === "Hold" || project.status === "Canceled") {
        currentDate = new Date(
          project.statusHistory[project.statusHistory.length - 1].createdAt
        );
      } else {
        currentDate.setHours(0, 0, 0, 0);
      }

      const projectPercentage = project.percentage || 0;
      const outcome = outcomeMap.get(project.clientId);
      const initiate = initiateMap.get(project.clientId);
      const projectTasks = tasksByProject[project._id.toString()] || [];

      const creator = project.employeeID
        ? employeeMap.get(project.employeeID.toString())
        : null;

      const startDate = outcome?.onBoarded?.startDate || null;
      const endDate = getEffectiveDeadline(project, outcome);

      let totalCount = 0;
      let completedCount = 0;
      let delayedCount = 0;
      let overdueCount = 0;

      const projectEmployees = [];
      const employeeSet = new Set();

      let projectLastReportDate = null;

      projectTasks.forEach((task) => {
        const hasActivities =
          task.activities &&
          Array.isArray(task.activities) &&
          task.activities.length > 0;

        if (hasActivities) {
          task.activities.forEach((activity) => {
            totalCount++;

            if (activity.employee) {
              const emp = employeeMap.get(activity.employee.toString());
              if (emp && !employeeSet.has(emp._id.toString())) {
                employeeSet.add(emp._id.toString());
                projectEmployees.push({
                  id: emp._id,
                  name: emp.employeeName,
                  role: emp.role,
                  profile: emp.profile,
                });
              }
            }

            const activityEndDate = new Date(activity.endDate);
            activityEndDate.setHours(23, 59, 59, 999);

            const latestReport = allReports
              .filter((r) => r.activityId === activity._id.toString())
              .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))[0];

            if (latestReport) {
              const reportDate = new Date(latestReport.createdAt);
              activity.lastReportDate = reportDate;

              if (
                !projectLastReportDate ||
                reportDate > projectLastReportDate
              ) {
                projectLastReportDate = reportDate;
              }
            } else {
              activity.lastReportDate = null;
            }

            if (activity.percentage === 100) {
              completedCount++;

              if (
                latestReport &&
                new Date(latestReport.createdAt) > activityEndDate
              ) {
                delayedCount++;
              }
            } else if (currentDate > activityEndDate) {
              overdueCount++;
            }
          });
        } else {
          totalCount++;

          if (task.employee) {
            const emp = employeeMap.get(task.employee.toString());
            if (emp && !employeeSet.has(emp._id.toString())) {
              employeeSet.add(emp._id.toString());
              projectEmployees.push({
                id: emp._id,
                name: emp.employeeName,
                role: emp.role,
                profile: emp.profile,
              });
            }
          }

          const taskEndDate = new Date(task.endDate);
          taskEndDate.setHours(23, 59, 59, 999);

          const latestReport = allReports
            .filter((r) => r.taskId === task._id.toString() && !r.activityId)
            .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))[0];

          if (latestReport) {
            const reportDate = new Date(latestReport.createdAt);
            task.lastReportDate = reportDate;

            if (!projectLastReportDate || reportDate > projectLastReportDate) {
              projectLastReportDate = reportDate;
            }
          } else {
            task.lastReportDate = null;
          }

          if (task.percentage === 100) {
            completedCount++;

            if (
              latestReport &&
              new Date(latestReport.createdAt) > taskEndDate
            ) {
              delayedCount++;
            }
          } else if (currentDate > taskEndDate) {
            overdueCount++;
          }
        }
      });

      let projectStatus = "Not Started";

      const projectDeadline = getEffectiveDeadline(project, outcome);

      if (projectPercentage === 100) {
        const projectTaskIds = projectTasks.map((t) => t._id.toString());
        const reportsForProject = allReports.filter((r) =>
          projectTaskIds.includes(r.taskId)
        );

        const lastReport =
          reportsForProject.length > 0
            ? reportsForProject.reduce((latest, current) =>
                new Date(current.createdAt) > new Date(latest.createdAt)
                  ? current
                  : latest
              )
            : null;

        const actualCompletionDate = lastReport
          ? new Date(lastReport.createdAt)
          : null;

        if (
          projectDeadline &&
          actualCompletionDate &&
          actualCompletionDate > projectDeadline
        ) {
          projectStatus = "Delayed";
        } else {
          projectStatus = "Completed";
        }
      } else {
        if (projectDeadline && currentDate > projectDeadline) {
          projectStatus = "Overdue";
        } else if (projectPercentage > 0 && currentDate < projectDeadline) {
          projectStatus = "In Progress";
        } else if (
          projectPercentage === 0 &&
          projectDeadline &&
          currentDate < projectDeadline
        ) {
          projectStatus = "Not Started";
        } else {
          projectStatus = "In Progress";
        }
      }

      return {
        id: project._id,
        projectName: initiate?.projectName || "Unknown Project",
        creatorId: creator?._id || null,
        creatorName: creator?.employeeName || "Unassigned",
        creatorProfile: creator?.profile || "",
        creatorRole: creator?.role || "Unknown",
        startDate: startDate,
        endDate: endDate,
        progress: `${completedCount}/${totalCount}`,
        totalTasks: totalCount,
        completedTasks: completedCount,
        delayedTasks: delayedCount,
        overdueTasks: overdueCount,
        ongoingTasks: totalCount - completedCount - overdueCount,
        status: projectStatus,
        percentage: projectPercentage,
        teamMembers: projectEmployees,
        lastReportDate: projectLastReportDate,
        mainStatus: project.status,
        statusHistory: project.statusHistory || [],
      };
    });

    const activeProjects = projectsWithDetails.filter((p) => p.totalTasks >= 0);

    const projectsByCreator = new Map();

    activeProjects.forEach((project) => {
      const creatorId = project.creatorId?.toString() || "unassigned";

      if (!projectsByCreator.has(creatorId)) {
        projectsByCreator.set(creatorId, {
          id: creatorId,
          name: project.creatorName || "Unassigned",
          profile: project.creatorProfile || "",
          role: project.creatorRole || "Unknown",
          projects: [],
        });
      }

      projectsByCreator.get(creatorId).projects.push({
        id: project.id,
        projectName: project.projectName,
        startDate: project.startDate,
        endDate: project.endDate,
        progress: project.progress,
        totalTasks: project.totalTasks,
        completedTasks: project.completedTasks,
        delayedTasks: project.delayedTasks,
        overdueTasks: project.overdueTasks,
        ongoingTasks: project.ongoingTasks,
        status: project.status,
        percentage: project.percentage,
        teamMembers: project.teamMembers,
        lastReportDate: project.lastReportDate,
        mainStatus: project.mainStatus,
        statusHistory: project.statusHistory || [],
      });
    });

    const adminProjects = Array.from(projectsByCreator.values()).sort(
      (a, b) => {
        if (a.id === "unassigned") return 1;
        if (b.id === "unassigned") return -1;
        return a.name.localeCompare(b.name);
      }
    );

    res.json({
      success: true,
      data: {
        adminProjects: adminProjects,
        projects: activeProjects,
        summary: {
          totalProjects: activeProjects.length,
          totalCreators: adminProjects.length,
          completedProjects: activeProjects.filter(
            (p) => p.status === "Completed"
          ).length,
          ongoingProjects: activeProjects.filter(
            (p) => p.status === "In Progress"
          ).length,
          overdueProjects: activeProjects.filter((p) => p.status === "Overdue")
            .length,
          delayedProjects: activeProjects.filter((p) => p.status === "Delayed")
            .length,
          notStartedProjects: activeProjects.filter(
            (p) => p.status === "Not Started"
          ).length,
        },
      },
    });
  } catch (error) {
    console.error("Error fetching team members project data:", error);
    res.status(500).json({
      success: false,
      message: "Error fetching team members project data",
      error: error.message,
    });
  }
});

router.get("/employee-tasks", async (req, res) => {
  try {
    const { employeeId, period, projectId, startDate, endDate } = req.query;

    const now = new Date();
    const currentDate = new Date(
      now.toLocaleString("en-US", {
        timeZone: "Asia/Kolkata",
      })
    );

    let queryStartDate = null;
    let queryEndDate = null;

    if (startDate && endDate) {
      queryStartDate = new Date(startDate);
      queryEndDate = new Date(endDate);
    } else if (period && period !== "All") {
      queryStartDate = new Date();
      switch (period) {
        case "Weekly":
          queryStartDate.setDate(currentDate.getDate() - 7);
          break;
        case "Monthly":
          queryStartDate.setMonth(currentDate.getMonth() - 1);
          break;
        case "Yearly":
          queryStartDate.setFullYear(currentDate.getFullYear() - 1);
          break;
      }
      queryEndDate = currentDate;
    }

    const taskQuery = {};
    if (projectId && projectId !== "all") {
      taskQuery.projectId = projectId;
    }

    if (queryStartDate && queryEndDate) {
      taskQuery.$or = [
        {
          createdAt: {
            $gte: queryStartDate,
            $lte: queryEndDate,
          },
        },
        {
          startDate: {
            $gte: queryStartDate,
            $lte: queryEndDate,
          },
        },
        {
          endDate: {
            $gte: queryStartDate,
            $lte: queryEndDate,
          },
        },
      ];
    }

    const [
      allTasks,
      allProjects,
      allInitiates,
      allEmployees,
      allReports,
      allOutcomes,
      allDayReports,
    ] = await Promise.all([
      Tasks.find(taskQuery).sort({ createdAt: -1 }).lean(),
      Project_Details.find().sort({ createdAt: -1 }).lean(),
      Initiate.find().sort({ createdAt: -1 }).lean(),
      Employee_details.find().sort({ createdAt: -1 }).lean(),
      TaskReports.find().sort({ createdAt: -1 }).lean(),
      Outcome.find().sort({ createdAt: -1 }).lean(),
      DayReport.find().sort({ createdAt: 1 }).lean(),
    ]);

    const projectMap = new Map(allProjects.map((p) => [p._id.toString(), p]));
    const initiateMap = new Map(allInitiates.map((i) => [i.clientId, i]));
    const employeeMap = new Map(allEmployees.map((e) => [e._id.toString(), e]));
    const outcomeMap = new Map(allOutcomes.map((o) => [o.clientId, o]));

    const employeeOnlyIds = new Set(
      allEmployees.map((emp) => emp._id.toString())
    );

    const projectsData = [];
    const projectTasksMap = new Map();

    allTasks.forEach((task) => {
      const projectIdStr = task.projectId.toString();
      if (!projectTasksMap.has(projectIdStr)) {
        projectTasksMap.set(projectIdStr, []);
      }
      projectTasksMap.get(projectIdStr).push(task);
    });

    for (const [projId, tasks] of projectTasksMap) {
      const project = projectMap.get(projId);
      if (!project) continue;

      const initiate = initiateMap.get(project.clientId);
      const outcome = outcomeMap.get(project.clientId);

      let effectiveCurrentDate = currentDate;
      let frozenStatusTimestamp = null;

      if (["Hold", "Canceled"].includes(project.status)) {
        if (project.statusHistory && project.statusHistory.length > 0) {
          const statusEntry = project.statusHistory
            .slice()
            .reverse()
            .find((entry) => entry.status === project.status);

          if (statusEntry && statusEntry.createdAt) {
            effectiveCurrentDate = new Date(statusEntry.createdAt);
            frozenStatusTimestamp = effectiveCurrentDate;
          }
        }
      }

      const projectTasks = [];
      let totalRows = 0;

      for (const task of tasks) {
        const hasActivities = task.activities && task.activities.length > 0;

        if (hasActivities) {
          const activities = [];

          for (const activity of task.activities) {
            if (
              !activity.employee ||
              !employeeOnlyIds.has(activity.employee.toString())
            ) {
              continue;
            }

            if (employeeId && activity.employee?.toString() !== employeeId) {
              continue;
            }

            if (queryStartDate && queryEndDate) {
              const activityDate = new Date(
                activity.createdAt || activity.startDate
              );
              if (
                activityDate < queryStartDate ||
                activityDate > queryEndDate
              ) {
                continue;
              }
            }

            const activityEmployee = employeeMap.get(
              activity.employee?.toString()
            );

            const creator = employeeMap.get(task.employeeID?.toString());

            const activityDayReports = allDayReports.filter(
              (dr) => dr.activityId === activity._id.toString()
            );

            const actualStartDate =
              activityDayReports.length > 0
                ? activityDayReports[0].createdAt
                : null;

            const { status, latestReportDate } = getTaskStatus(
              activity,
              allReports,
              effectiveCurrentDate,
              actualStartDate,
              true
            );

            activities.push({
              activityId: activity._id,
              activityName: activity.activityName,
              assignedTo: {
                name: activityEmployee?.employeeName || "Unassigned",
                profile: activityEmployee?.profile || "",
                role: activityEmployee?.role || "Employee",
              },
              assignedBy: {
                name: creator?.employeeName || "Unknown",
                profile: creator?.profile || "",
                role: creator?.role || "Unknown",
              },
              createdAt: activity.createdAt || task.createdAt,
              startDate: activity.startDate,
              startTime: activity.startTime,
              endTime: activity.endTime,
              endDate: activity.endDate,
              actualStartDate: actualStartDate,
              actualEndDate: latestReportDate,
              status,
              latestReportDate: latestReportDate,
              percentage: activity.percentage || 0,
            });
            totalRows++;
          }

          if (activities.length > 0) {
            projectTasks.push({
              taskId: task._id,
              taskName: task.taskName,
              startDate: task.startDate,
              startTime: task.startTime,
              endDate: task.endDate,
              endTime: task.endTime,
              activities,
            });
          }
        } else {
          if (
            !task.employee ||
            !employeeOnlyIds.has(task.employee.toString())
          ) {
            continue;
          }

          if (employeeId && task.employee?.toString() !== employeeId) {
            continue;
          }

          const taskEmployee = employeeMap.get(task.employee?.toString());
          const taskCreator = employeeMap.get(task.employeeID?.toString());

          const taskDayReports = allDayReports.filter(
            (dr) => dr.taskId === task._id.toString() && !dr.activityId
          );

          const actualStartDate =
            taskDayReports.length > 0 ? taskDayReports[0].createdAt : null;

          const { status, latestReportDate } = getTaskStatus(
            task,
            allReports,
            effectiveCurrentDate,
            actualStartDate,
            false
          );

          projectTasks.push({
            taskId: task._id,
            taskName: task.taskName,
            assignedTo: {
              name: taskEmployee?.employeeName || "Unassigned",
              profile: taskEmployee?.profile || "",
              role: taskEmployee?.role || "Employee",
            },
            assignedBy: {
              name: taskCreator?.employeeName || "Unknown",
              profile: taskCreator?.profile || "",
              role: taskCreator?.role || "Unknown",
            },
            createdAt: task.createdAt,
            startDate: task.startDate,
            startTime: task.startTime,
            endDate: task.endDate,
            endTime: task.endTime,
            actualStartDate: actualStartDate,
            actualEndDate: latestReportDate,
            status,
            latestReportDate: latestReportDate,
            percentage: task.percentage || 0,
            activities: [],
          });
          totalRows++;
        }
      }

      if (projectTasks.length > 0) {
        const projectPercentage = project.percentage || 0;
        let projectStatus = "Not Started";

        let statusDate=null;

        if (project.status === "Hold") {
          projectStatus = "Hold";
          statusDate=project.statusHistory?.[project.statusHistory.length-1].createdAt;
        } else if (project.status === "Canceled") {
          projectStatus = "Canceled";
          statusDate=project.statusHistory?.[project.statusHistory.length-1].createdAt;
        } else {
          const projectDeadline = getEffectiveDeadline(project, outcome);

          if (projectPercentage === 100) {
            const projectTaskIds = tasks.map((t) => t._id.toString());
            const reportsForProject = allReports.filter((r) =>
              projectTaskIds.includes(r.taskId)
            );

            const lastReport =
              reportsForProject.length > 0
                ? reportsForProject.reduce((latest, current) =>
                    new Date(current.createdAt) > new Date(latest.createdAt)
                      ? current
                      : latest
                  )
                : null;

            const actualCompletionDate = lastReport
              ? new Date(lastReport.createdAt)
              : null;

            if (
              projectDeadline &&
              actualCompletionDate &&
              actualCompletionDate > projectDeadline
            ) {
              projectStatus = "Delayed";
            } else {
              projectStatus = "Completed";
            }
          } else {
            if (projectDeadline && effectiveCurrentDate > projectDeadline) {
              projectStatus = "Overdue";
            } else if (projectPercentage > 0) {
              projectStatus = "In Progress";
            } else if (
              projectPercentage === 0 &&
              effectiveCurrentDate < projectDeadline
            ) {
              projectStatus = "Not Started";
            } else {
              projectStatus = "In Progress";
            }
          }
        }

        projectsData.push({
          projectId: project._id,
          projectName: initiate?.projectName || "Unknown Project",
          tasks: projectTasks,
          totalRows,
          status: projectStatus,
          stausDate:statusDate,
          statusHistory: project.statusHistory || [],
          frozenAt: frozenStatusTimestamp,
          percentage: projectPercentage,
          projectStartDate: outcome?.onBoarded?.startDate || null,
          projectEndDate: outcome?.onBoarded?.expectedCompletionDate || null,
          projectCorrectionDays: project.correctionDate || [],
        });
      }
    }

    projectsData.sort((a, b) => a.projectName.localeCompare(b.projectName));

    res.json({
      success: true,
      data: {
        projects: projectsData.slice().reverse(),
        summary: {
          totalProjects: projectsData.length,
          totalTasks: projectsData.reduce((sum, p) => sum + p.tasks.length, 0),
          totalRows: projectsData.reduce((sum, p) => sum + p.totalRows, 0),
        },
      },
    });
  } catch (error) {
    console.error("Error fetching employee tasks:", error);
    res.status(500).json({
      success: false,
      message: "Error fetching employee tasks",
      error: error.message,
    });
  }
});

function getTaskStatus(
  item,
  allReports,
  currentDate,
  actualStartDate,
  isActivity = false
) {
  const percentage = Number(item.percentage) || 0;

  const scheduledStartDate = new Date(item.startDate);
  if (item.startTime) {
    const [h = 0, m = 0, s = 0] = item.startTime.split(":").map(Number);
    scheduledStartDate.setHours(h, m, s, 0);
  } else {
    scheduledStartDate.setHours(0, 0, 0, 0);
  }

  const scheduledEndDate = new Date(item.endDate);
  if (item.endTime) {
    const [h = 23, m = 59, s = 59] = item.endTime.split(":").map(Number);
    scheduledEndDate.setHours(h, m, s, 0);
  } else {
    scheduledEndDate.setHours(23, 59, 59, 999);
  }

  if (isNaN(scheduledEndDate.getTime())) {
    return { status: "Invalid Date", latestReportDate: null };
  }

  let status = "Not Started";
  let latestReportDate = null;

  const relatedReports = allReports.filter((r) =>
    isActivity
      ? r.activityId === String(item._id)
      : r.taskId === String(item._id)
  );

  const scheduledDuration = scheduledEndDate - scheduledStartDate;

  if (percentage === 100) {
    status = "Completed";

    if (relatedReports.length > 0) {
      const latestReport = relatedReports.reduce((latest, current) =>
        new Date(current.createdAt) > new Date(latest.createdAt)
          ? current
          : latest
      );

      latestReportDate = latestReport.createdAt;
      const actualEndDate = new Date(latestReportDate);

      const effectiveStartDate = actualStartDate
        ? new Date(actualStartDate)
        : scheduledStartDate;

      const actualDuration = actualEndDate - effectiveStartDate;

      if (actualDuration > scheduledDuration) {
        status = "Delayed";
      }
    }
  } else if (percentage > 0) {
    status = "In Progress";
    
    if (currentDate > scheduledEndDate) {
      status = "Overdue";
    } else if (actualStartDate) {
      const effectiveStartDate = new Date(actualStartDate);
      const currentDuration = currentDate - effectiveStartDate;
      
      if (currentDuration > scheduledDuration) {
        status = "Overdue";
      }
    }
  } else {
    status = currentDate > scheduledEndDate ? "Overdue" : "Not Started";
  }

  return { status, latestReportDate };
}


router.get("/project-access/:projectId", async (req, res) => {
  try {
    const { projectId } = req.params;

    let employeeIds = [];

    if (projectId === "all") {
      const allProjects = await Project_Details.find({});

      const allEmployeeIds = new Set();
      allProjects.forEach((project) => {
        project.employees.forEach((id) => {
          allEmployeeIds.add(id.replace(/,$/, ""));
        });
      });

      employeeIds = Array.from(allEmployeeIds);
    } else {
      const project = await Project_Details.findById(projectId);

      if (!project) {
        return res.status(404).json({
          success: false,
          message: "Project not found",
        });
      }

      employeeIds = project.employees.map((id) => id.replace(/,$/, ""));
    }

    const employees = await Employee_details.find({
      _id: { $in: employeeIds },
    }).select("employeeName profile role _id");

    const formattedEmployees = employees.map((emp) => ({
      id: emp._id,
      name: emp.employeeName,
      profile: emp.profile,
      role: emp.role,
    }));

    res.json({
      success: true,
      data: {
        employees: formattedEmployees,
      },
    });
  } catch (error) {
    console.error("Error fetching project access:", error);
    res.status(500).json({
      success: false,
      message: "Error fetching project access data",
    });
  }
});

router.get("/employee-task-stats", async (req, res) => {
  try {
    const { employeeId, startDate, endDate } = req.query;

    if (!employeeId) {
      return res.status(400).json({
        success: false,
        message: "Employee ID is required",
      });
    }

    let dateFilter = {};
    if (startDate && endDate) {
      const start = new Date(startDate);
      start.setHours(0, 0, 0, 0);

      const end = new Date(endDate);
      end.setHours(23, 59, 59, 999);

      dateFilter = {
        $or: [
          { createdAt: { $gte: start, $lte: end } },
          { startDate: { $gte: start, $lte: end } },
          { endDate: { $gte: start, $lte: end } },
        ],
      };
    }

    const scheduledTasksQuery = {
      $or: [{ employee: employeeId }, { "activities.employee": employeeId }],
      ...dateFilter,
    };

    const scheduledTasks = await Tasks.find(scheduledTasksQuery).lean();

    let scheduledCount = 0;
    scheduledTasks.forEach((task) => {
      const hasActivities = task.activities && task.activities.length > 0;
      if (hasActivities) {
        scheduledCount += task.activities.filter(
          (act) => act.employee?.toString() === employeeId
        ).length;
      } else if (task.employee?.toString() === employeeId) {
        scheduledCount++;
      }
    });

    console.log(scheduledCount);

    const unscheduledQuery = {
      employeeID: employeeId,
      ...dateFilter,
    };

    const unscheduledCount = await UnscheduledTask.countDocuments(
      unscheduledQuery
    );

    const totalCount = scheduledCount + unscheduledCount;

    res.json({
      success: true,
      data: {
        scheduled: scheduledCount,
        unscheduled: unscheduledCount,
        total: totalCount,
      },
    });
  } catch (error) {
    console.error("Error fetching employee task stats:", error);
    res.status(500).json({
      success: false,
      message: "Error fetching task statistics",
      error: error.message,
    });
  }
});

module.exports = router;
