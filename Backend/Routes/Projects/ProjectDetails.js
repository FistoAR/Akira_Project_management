const express = require("express");
const {
  Project_Details,
  Initiate,
  Budgetary,
  ContactPersons,
  Outcome,
  Employee_details,
  Tasks,
  TaskReports,
  TaskReportsReview,
  DayReport,
} = require("../../Models/DB_Collections");

const router = express.Router();

router.get("/", async (req, res) => {
  try {
    const search = req.query.search || "";
    const empID = req.query.empID || null;
    const role = req.query.role || null;
    const type = req.query.type || null;

    let searchQuery = {};

    if (empID && empID !== "null" && empID !== "") {
      if (role === "Super Admin") {
        const initiateRecords = await Initiate.find({ employeeID: empID, alive: { $ne: 1 } })
          .select("clientId")
          .lean();

        const clientIds = initiateRecords.map((record) => record.clientId);

        searchQuery.clientId = { $in: clientIds };
      } else {
        searchQuery.employees = empID;
      }
    }

    if (type) {
      searchQuery.projectType = type;
    }

    searchQuery.alive = { $ne: 1 };

    let projects = await Project_Details.find(searchQuery)
      .sort({ createdAt: -1 })
      .select("-__v")
      .lean();

    if (!projects || projects.length === 0) {
      return res.status(200).json({
        success: true,
        count: 0,
        data: [],
        message: "No projects found",
      });
    }

    projects = await Promise.all(
      projects.map(async (proj) => {
        let details = await Initiate.findOne({ clientId: proj.clientId })
          .select("-__v -_id")
          .lean();

        if (details) {
          if (details.employeeID) {
            details.initiateEmpId = details.employeeID;
            delete details.employeeID;
            delete details.accessGrantedTo;
          }

          proj = { ...proj, ...details };
        }

        const outcome = await Outcome.findOne({ clientId: proj.clientId })
          .select("onBoarded -_id")
          .lean();

        if (outcome) {
          proj.startDate = outcome.onBoarded.startDate;
          proj.endDate = outcome.onBoarded.expectedCompletionDate;
        }

        if (proj.employeeID) {
          const employee = await Employee_details.findById(proj.employeeID)
            .select("employeeName profile")
            .lean();

          if (employee) {
            proj.teamHead = {
              id: employee._id,
              name: employee.employeeName,
              profile: employee.profile,
            };
          }
        }

        const latestProjectReport = await TaskReports.findOne({
          projectId: proj._id,
        })
          .sort({ createdAt: -1 })
          .select("createdAt")
          .lean();

        if (latestProjectReport) {
          proj.latestReportDate = latestProjectReport.createdAt;
        }

        if (proj.correctionDate && proj.correctionDate.length > 0) {
          const tasks = await Tasks.find({ projectId: proj._id })
            .select("createdAt")
            .lean();

          proj.correctionDate = proj.correctionDate.map((cd) => {
            let cdTime;
            try {
              if (cd.time) {
                const cdDateObj = new Date(cd.date);
                const datePart = cdDateObj.toISOString().split("T")[0];
                cdTime = new Date(`${datePart}T${cd.time}`).getTime();
              } else {
                cdTime = new Date(cd.date).getTime();
              }
            } catch (e) {
              cdTime = new Date(cd.date).getTime();
            }

            const hasNewTask = tasks.some(
              (task) => new Date(task.createdAt).getTime() > cdTime
            );

            return {
              ...cd,
              isDelete: !hasNewTask,
            };
          });
        }

        const projectTasks = await Tasks.find({ projectId: proj._id }).lean();
        proj.taskCount = projectTasks.length;
        proj.completedTaskCount = projectTasks.filter(
          (t) => t.percentage === 100,
        ).length;

        const underReviewTasks = await TaskReportsReview.countDocuments({
          projectId: proj._id,
          status: "underReview",
        });
        proj.underReviewCount = underReviewTasks;

        return proj;
      }),
    );

    if (search) {
      projects = projects.filter((proj) =>
        proj.projectName?.toLowerCase().includes(search.toLowerCase())
      );
    }

    res.status(200).json({
      success: true,
      count: projects.length,
      data: projects,
    });
  } catch (err) {
    console.error("Error fetching projects:", err);
    res.status(500).json({
      success: false,
      error: "Internal Server Error",
      message: "Failed to fetch projects",
      ...(process.env.NODE_ENV === "development" && { details: err.message }),
    });
  }
});

router.get("/:projectId", async (req, res) => {
  try {
    let project = await Project_Details.findById(req.params.projectId)
      .select("-__v")
      .lean();

    if (!project) {
      return res.status(404).json({
        success: false,
        error: "Not Found",
        message: "Project not found",
      });
    }

    let details = await Initiate.findOne({ clientId: project.clientId })
      .select("-__v -_id")
      .lean();

    const costEntry = await Budgetary.findOne({ clientId: project.clientId });

    if (details) {
      if (details.employeeID) {
        details.initiateEmpId = details.employeeID;
        delete details.employeeID;
        delete details.accessGrantedTo;
        delete details.projectType;
      }

      project = { ...project, ...details };
    }

    const outcome = await Outcome.findOne({ clientId: project.clientId })
      .select("onBoarded -_id")
      .lean();

    if (outcome?.onBoarded) {
      project.startDate = outcome.onBoarded.startDate;
      project.endDate = outcome.onBoarded.expectedCompletionDate;
    }

    let contacts = [];
    if (costEntry?.contactPersonID) {
      contacts = await ContactPersons.find({
        _id: { $in: costEntry.contactPersonID },
      });
      project.contactPerson = contacts;
    }

    if (project.employeeID) {
      const creator = await Employee_details.findById(project.employeeID)
        .select("employeeName profile department")
        .lean();

      if (creator) {
        project.creator = {
          id: creator._id,
          name: creator.employeeName,
          profile: creator.profile,
          department: creator.department,
        };
      }
    }

    const teamhead = await Employee_details.find(
      { role: "Admin" },
      { employeeName: 1, _id: 1, profile: 1, department: 1 }
    );

    if (teamhead) {
      project.teamHead = teamhead.map((th) => ({
        id: th._id,
        name: th.employeeName,
        profile: th.profile,
        department: th.department,
      }));
    }

    const createdby = await Employee_details.findById(project.initiateEmpId)
      .select("employeeName profile")
      .lean();

    if (createdby) {
      project.createdBy = {
        id: createdby._id,
        name: createdby.employeeName,
        profile: createdby.profile,
      };
    }

    const emp = await Employee_details.find({
      role: { $ne: "Super Admin" },
      workingStatus: "Active",
    })
      .select("employeeName profile role ctc")
      .lean();

    if (emp?.length > 0) {
      project.allEmployees = emp.map((e) => ({
        id: e._id,
        name: e.employeeName,
        profile: e.profile,
        ctc: e.ctc,
      }));
    }

    if (project.employees && project.allEmployees) {
      const enrichedEmployees = project.employees
        .map((empId) =>
          project.allEmployees.find((e) => e.id.toString() === empId.toString())
        )
        .filter(Boolean);
      project.employees = enrichedEmployees;
    }

    const tasks = await Tasks.find({ projectId: req.params.projectId })
      .sort({ createdAt: -1 })
      .lean();

    if (tasks.length > 0) {
      const tasksWithAssignedBy = await Promise.all(
        tasks.map(async (task) => {
          let assignedBy = null;

          if (task.employeeID) {
            const employee = await Employee_details.findById(task.employeeID)
              .select("employeeName profile")
              .lean();

            if (employee) {
              assignedBy = {
                id: employee._id,
                name: employee.employeeName,
                profile: employee.profile || null,
              };
            }
          }

          let latestTaskReport = await TaskReportsReview.findOne({
            taskId: task._id,
            activityId: null,
            status: "underReview",
          })
            .sort({ createdAt: -1 })
            .select("createdAt status percentage budget")
            .lean();

          if (!latestTaskReport) {
            latestTaskReport = await TaskReports.findOne({
              taskId: task._id,
              activityId: null,
            })
              .sort({ createdAt: -1 })
              .select("createdAt status budget")
              .lean();
          }

          if (latestTaskReport?.status === "underReview") {
            task.status = "underReview";
            task.percentage = latestTaskReport.percentage ?? task.percentage;
            
            if (latestTaskReport.budget && Array.isArray(latestTaskReport.budget)) {
              const existingBudget = task.budget || [];
              const reviewBudgetItems = latestTaskReport.budget.map(item => ({
                ...item,
                costCategory: item.costCategory === "Others" && item.othersName 
                  ? item.othersName 
                  : item.costCategory,
                taskReportId: latestTaskReport._id.toString(),
                isUnderReview: true
              }));
              task.budget = [...existingBudget, ...reviewBudgetItems];
            }
          }

          let activitiesWithReports = task.activities;
          if (task.activities?.length > 0) {
            activitiesWithReports = await Promise.all(
              task.activities.map(async (activity) => {
                let latestActivityReport = await TaskReportsReview.findOne({
                  taskId: task._id,
                  activityId: activity._id,
                  status: "underReview",
                })
                  .sort({ createdAt: -1 })
                  .select("createdAt status percentage budget")
                  .lean();

                if (!latestActivityReport) {
                  latestActivityReport = await TaskReports.findOne({
                    taskId: task._id,
                    activityId: activity._id,
                  })
                    .sort({ createdAt: -1 })
                    .select("createdAt status budget")
                    .lean();
                }

                if (latestActivityReport?.status === "underReview") {
                  activity.status = "underReview";
                  activity.percentage =
                    latestActivityReport.percentage ?? activity.percentage;
                  
                  if (latestActivityReport.budget && Array.isArray(latestActivityReport.budget)) {
                    const existingBudget = activity.budget || [];
                    const reviewBudgetItems = latestActivityReport.budget.map(item => ({
                      ...item,
                      costCategory: item.costCategory === "Others" && item.othersName 
                        ? item.othersName 
                        : item.costCategory,
                      taskReportId: latestActivityReport._id.toString(),
                      isUnderReview: true
                    }));
                    activity.budget = [...existingBudget, ...reviewBudgetItems];
                  }
                }

                return {
                  ...activity,
                  latestReportDate: latestActivityReport?.createdAt || null,
                  latestBudget: latestActivityReport?.budget || null,
                };
              })
            );
          }

          return {
            ...task,
            activities: activitiesWithReports,
            assigned_by: assignedBy,
            latestReportDate: latestTaskReport?.createdAt || null,
            latestBudget: latestTaskReport?.budget || null,
          };
        })
      );

      project.tasks = tasksWithAssignedBy;
    } else {
      project.tasks = null;
    }

    if (project.correctionDate && project.correctionDate.length > 0) {
      const tasks = await Tasks.find({ projectId: req.params.projectId })
        .select("createdAt")
        .lean();

      project.correctionDate = project.correctionDate.map((cd) => {
        let cdTime;
        try {
          if (cd.time) {
            const cdDateObj = new Date(cd.date);
            const datePart = cdDateObj.toISOString().split("T")[0];
            cdTime = new Date(`${datePart}T${cd.time}`).getTime();
          } else {
            cdTime = new Date(cd.date).getTime();
          }
        } catch (e) {
          cdTime = new Date(cd.date).getTime();
        }

        const hasNewTask = tasks.some(
          (task) => new Date(task.createdAt).getTime() > cdTime
        );

        return {
          ...cd,
          isDelete: !hasNewTask,
        };
      });
    }

    res.status(200).json({
      success: true,
      data: project,
    });
  } catch (err) {
    console.error("Error fetching project:", err);

    if (err.name === "CastError") {
      return res.status(400).json({
        success: false,
        error: "Bad Request",
        message: "Invalid project ID format",
      });
    }

    res.status(500).json({
      success: false,
      error: "Internal Server Error",
      message: "Failed to fetch project",
      ...(process.env.NODE_ENV === "development" && { details: err.message }),
    });
  }
});

router.get("/employee-tasks/:employeeId", async (req, res) => {
  try {
    const { employeeId } = req.params;

    if (!employeeId) {
      return res.status(400).json({
        success: false,
        message: "Employee ID is required",
      });
    }

    const concurrentProjects = await Project_Details.find({
      projectType: "concurrent",
      status: { $nin: ["Hold", "Canceled"] },
      alive: { $ne: 1 },
    })
      .select("_id")
      .lean();

    const projectIds = concurrentProjects.map((p) => p._id);

    const tasks = await Tasks.find({
      projectId: { $in: projectIds },
      $or: [{ employee: employeeId }, { "activities.employee": employeeId }],
    })
      .sort({ createdAt: -1 })
      .lean();

    if (tasks.length === 0) {
      return res.status(200).json({
        success: true,
        count: 0,
        data: [],
        message: "No tasks found for this employee",
      });
    }

    const processedTasks = await Promise.all(
      tasks.map(async (task) => {
        const project = await Project_Details.findById(task.projectId)
          .select("clientId colorCode priority")
          .lean();

        let projectDetails = { ...project };

        if (project?.clientId) {
          const initiateDetails = await Initiate.findOne({
            clientId: project.clientId,
          })
            .select("projectName")
            .lean();

          if (initiateDetails?.projectName) {
            projectDetails.projectName = initiateDetails.projectName;
          }
        }

        const isTaskAssigned = task.employee?.includes(employeeId);
        const taskPercentage = task.percentage || 0;

        let assignedActivities = [];
        if (task.activities?.length > 0) {
          assignedActivities = await Promise.all(
            task.activities
              .filter((activity) => activity.employee === employeeId)
              .map(async (activity) => {
                return {
                  ...activity,
                  isComplete: activity.percentage >= 100,
                };
              })
          );

          assignedActivities = assignedActivities.filter(
            (activity) => !activity.isComplete
          );
        }

        const shouldIncludeTask =
          (isTaskAssigned && taskPercentage < 100) ||
          assignedActivities.length > 0;

        if (!shouldIncludeTask) {
          return null;
        }

        return {
          taskId: task._id,
          taskName: task.taskName,
          taskDescription: task.description,
          taskPercentage: taskPercentage,
          taskStatus: task.status,
          taskBudget: task.budget,
          startDate: task.startDate,
          endDate: task.endDate,
          isTask: isTaskAssigned && taskPercentage < 100,
          project: {
            projectId: projectDetails._id,
            projectName: projectDetails.projectName,
            colorCode: projectDetails.colorCode,
            priority: projectDetails.priority,
          },
          activities: assignedActivities,
          activityCount: assignedActivities.length,
        };
      })
    );

    const filteredTasks = processedTasks.filter((task) => task !== null);

    res.status(200).json({
      success: true,
      count: filteredTasks.length,
      data: filteredTasks,
    });
  } catch (err) {
    console.error("Error fetching employee tasks:", err);

    if (err.name === "CastError") {
      return res.status(400).json({
        success: false,
        error: "Bad Request",
        message: "Invalid employee ID format",
      });
    }

    res.status(500).json({
      success: false,
      error: "Internal Server Error",
      message: "Failed to fetch employee tasks",
      ...(process.env.NODE_ENV === "development" && { details: err.message }),
    });
  }
});

router.get("/employee-day-reports/:employeeId", async (req, res) => {
  try {
    const { employeeId } = req.params;

    if (!employeeId) {
      return res.status(400).json({
        success: false,
        message: "Employee ID is required",
      });
    }

    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    const endOfToday = new Date();
    endOfToday.setHours(23, 59, 59, 999);

    const dayReports = await DayReport.find({
      employeeID: employeeId,
      createdAt: {
        $gte: startOfToday,
        $lte: endOfToday,
      },
    }).lean();

    const todayItems = dayReports.map((report) => ({
      taskId: report.taskId,
      activityId: report.activityId,
      projectId: report.projectId,
    }));

    res.status(200).json({
      success: true,
      data: todayItems,
    });
  } catch (err) {
    console.error("Error fetching day reports:", err);
    res.status(500).json({
      success: false,
      message: "Failed to fetch day reports",
      error: err.message,
    });
  }
});

// Returns the earliest day-report date per task/activity for the given employee+project
// Used to determine actual start time for concurrent task status calculation
router.get("/task-actual-times/:employeeId", async (req, res) => {
  try {
    const { employeeId } = req.params;
    const { projectId } = req.query;

    if (!employeeId || !projectId) {
      return res.status(400).json({
        success: false,
        message: "employeeId and projectId are required",
      });
    }

    // Fetch all day reports for this employee+project, sorted oldest first
    const dayReports = await DayReport.find({
      employeeID: employeeId,
      projectId: projectId,
    })
      .sort({ createdAt: 1 })
      .select("taskId activityId createdAt")
      .lean();

    // Build map: taskId_activityId → earliest createdAt
    const firstDateMap = {};
    dayReports.forEach((report) => {
      const key = `${report.taskId}_${report.activityId || "null"}`;
      if (!firstDateMap[key]) {
        firstDateMap[key] = report.createdAt;
      }
    });

    const result = Object.entries(firstDateMap).map(([key, firstDate]) => {
      const separatorIdx = key.indexOf("_");
      const taskId = key.substring(0, separatorIdx);
      const activityId = key.substring(separatorIdx + 1);
      return {
        taskId,
        activityId: activityId === "null" ? null : activityId,
        firstDayReportDate: firstDate,
      };
    });

    res.status(200).json({ success: true, data: result });
  } catch (err) {
    console.error("Error fetching task actual times:", err);
    res.status(500).json({
      success: false,
      message: "Failed to fetch task actual times",
      error: err.message,
    });
  }
});

router.put("/updateEmployees", async (req, res) => {
  try {
    const { projectId, employees } = req.body;

    if (!projectId) {
      return res.status(400).json({
        success: false,
        error: "Bad Request",
        message: "Project ID is required",
      });
    }

    if (!employees || !Array.isArray(employees)) {
      return res.status(400).json({
        success: false,
        error: "Bad Request",
        message: "Employees array is required",
      });
    }

    const employeeIds = employees.map((emp) => emp.id);

    const updatedProject = await Project_Details.findByIdAndUpdate(
      projectId,
      {
        employees: employeeIds,
        updatedAt: new Date(),
      },
      { new: true, runValidators: true }
    )
      .select("-__v")
      .lean();

    if (!updatedProject) {
      return res.status(404).json({
        success: false,
        error: "Not Found",
        message: "Project not found",
      });
    }

    const populatedEmployees = await Employee_details.find({
      _id: { $in: employeeIds },
    })
      .select("employeeName profile")
      .lean();

    updatedProject.employees = populatedEmployees.map((emp) => ({
      id: emp._id,
      name: emp.employeeName,
      profile: emp.profile,
    }));

    res.status(200).json({
      success: true,
      message: "Employees updated successfully",
      data: updatedProject,
    });
  } catch (err) {
    console.error("Error updating employees:", err);

    if (err.name === "CastError") {
      return res.status(400).json({
        success: false,
        error: "Bad Request",
        message: "Invalid project ID format",
      });
    }

    res.status(500).json({
      success: false,
      error: "Internal Server Error",
      message: "Failed to update employees",
      ...(process.env.NODE_ENV === "development" && { details: err.message }),
    });
  }
});

router.put("/", async (req, res) => {
  try {
    const { employeeID, date, time, projectId } = req.body;

    if (!date || !employeeID || !projectId) {
      return res.status(400).json({
        success: false,
        error: "Insufficient details",
      });
    }

    const project = await Project_Details.findById(projectId);

    if (!project) {
      return res.status(404).json({
        success: false,
        error: "Project not found",
      });
    }

    project.correctionDate.push({
      date,
      time: time || "",
      employeeID,
    });

    await project.save();

    return res.status(200).json({
      success: true,
      message: "Correction date added successfully",
      data: project,
    });
  } catch (error) {
    console.error("Error:", error);
    return res.status(500).json({
      success: false,
      error: "Server error occurred",
    });
  }
});

router.put("/:projectId", async (req, res) => {
  try {
    const { projectId } = req.params;
    const {
      priority,
      colorCode,
      accessGrantedTo,
      teamHead,
      employeeID,
      status,
      reason,
      changedBy,
      clientId,
    } = req.body;

    const project = await Project_Details.findById(projectId);

    if (!project) {
      return res.status(404).json({
        success: false,
        error: "Project not found",
      });
    }

    if (priority !== undefined) project.priority = priority;
    if (colorCode !== undefined) project.colorCode = colorCode;
    if (accessGrantedTo !== undefined)
      project.accessGrantedTo = accessGrantedTo;
    if (teamHead !== undefined) project.teamHead = teamHead;
    if (employeeID !== undefined) project.employeeID = employeeID;

    if (status !== undefined && status !== project.status) {
      project.status = status;

      project.statusHistory = project.statusHistory || [];
      project.statusHistory.push({
        status,
        changedBy: changedBy || employeeID || "",
        reason: reason || "",
        changedAt: new Date(),
      });
    }

    await project.save();

    if (status === "Canceled" && clientId) {
      await Outcome.findOneAndUpdate(
        { clientId },
        { added: "0" },
        { new: true }
      );
    }

    res.json({
      success: true,
      message: "Project updated successfully",
      data: project,
    });
  } catch (error) {
    console.error("Error updating project:", error);
    res.status(500).json({
      success: false,
      error: "Failed to update project",
      message: error.message,
    });
  }
});

router.post("/checkEmployeeProgress", async (req, res) => {
  try {
    const { projectId, employeeId } = req.body;

    if (!projectId || !employeeId) {
      return res.status(400).json({
        success: false,
        message: "Project ID and Employee ID are required",
      });
    }

    const project = await Project_Details.findById(projectId)
      .select("clientId projectName")
      .lean();

    if (!project) {
      return res.status(404).json({
        success: false,
        message: "Project not found",
      });
    }

    const initiateDetails = await Initiate.findOne({
      clientId: project.clientId,
    })
      .select("-__v -_id")
      .lean();

    if (initiateDetails) {
      Object.assign(project, initiateDetails);

      if (!project.projectName && initiateDetails.projectName) {
        project.projectName = initiateDetails.projectName;
      }
    }

    const tasksWithEmployee = await Tasks.find({
      projectId: projectId,
      $or: [{ employee: employeeId }, { "activities.employee": employeeId }],
    }).lean();

    if (tasksWithEmployee.length === 0) {
      return res.status(200).json({
        success: true,
        canRemove: true,
        message: "Employee can be removed",
        projectName: project.projectName,
      });
    }

    let hasStartedWork = false;
    let startedWorkDetails = null;

    for (const task of tasksWithEmployee) {
      if (task.employee && task.employee.includes(employeeId)) {
        if (task.percentage > 0) {
          hasStartedWork = true;
          startedWorkDetails = {
            projectName: project.projectName,
            taskName: task.taskName,
            message: `Employee has started work on project: ${project.projectName} | task: ${task.taskName}`,
          };
          break;
        }
      }

      if (task.activities && task.activities.length > 0) {
        for (const activity of task.activities) {
          if (activity.employee === employeeId) {
            const activityPercentage = activity.percentage || 0;

            if (activityPercentage > 0) {
              hasStartedWork = true;
              startedWorkDetails = {
                projectName: project.projectName,
                taskName: task.taskName,
                activityName: activity.activityName,
                message: `Employee has started work on Project: ${project.projectName} | task: ${task.taskName} | activity: ${activity.activityName}`,
              };
              break;
            }
          }
        }

        if (hasStartedWork) break;
      }
    }

    if (hasStartedWork) {
      return res.status(200).json({
        success: true,
        canRemove: false,
        justAssigned: false,
        message: startedWorkDetails.message,
        projectName: startedWorkDetails.projectName,
        taskName: startedWorkDetails.taskName,
        activityName: startedWorkDetails.activityName,
      });
    }

    const taskNames = tasksWithEmployee.map((t) => t.taskName).join(", ");

    return res.status(200).json({
      success: true,
      canRemove: true,
      justAssigned: true,
      message: `Employee has assigned tasks on project: ${project.projectName} | tasks: ${taskNames}`,
      projectName: project.projectName,
      taskName: taskNames,
    });
  } catch (err) {
    console.error("Error checking employee progress:", err);
    res.status(500).json({
      success: false,
      message: "Failed to check employee progress",
      ...(process.env.NODE_ENV === "development" && { details: err.message }),
    });
  }
});

router.delete("/removeEmployeeTasks", async (req, res) => {
  try {
    const { projectId, employeeId } = req.body;

    if (!projectId || !employeeId) {
      return res.status(400).json({
        success: false,
        message: "Project ID and Employee ID are required",
      });
    }

    const tasks = await Tasks.find({
      projectId: projectId,
      $or: [{ employee: employeeId }, { "activities.employee": employeeId }],
    });

    let deletedTasks = 0;
    let updatedTasks = 0;

    for (const task of tasks) {
      if (!task.activities || task.activities.length === 0) {
        if (task.employee && task.employee.includes(employeeId)) {
          await Tasks.findByIdAndDelete(task._id);
          await TaskReports.deleteMany({ taskId: task._id });
          deletedTasks++;
        }
      } else {
        const updatedActivities = task.activities.filter(
          (activity) => activity.employee !== employeeId
        );

        if (updatedActivities.length === 0) {
          await Tasks.findByIdAndDelete(task._id);
          await TaskReports.deleteMany({ taskId: task._id });
          deletedTasks++;
        } else {
          await Tasks.findByIdAndUpdate(task._id, {
            activities: updatedActivities,
            updatedAt: new Date(),
          });

          const removedActivityIds = task.activities
            .filter((activity) => activity.employee === employeeId)
            .map((activity) => activity._id);

          await TaskReports.deleteMany({
            taskId: task._id,
            activityId: { $in: removedActivityIds },
          });

          updatedTasks++;
        }
      }
    }

    res.status(200).json({
      success: true,
      message: `Successfully removed employee tasks`,
      data: {
        deletedTasks,
        updatedTasks,
      },
    });
  } catch (err) {
    console.error("Error removing employee tasks:", err);
    res.status(500).json({
      success: false,
      message: "Failed to remove employee tasks",
      ...(process.env.NODE_ENV === "development" && { details: err.message }),
    });
  }
});

router.delete("/deleteDate", async (req, res) => {
  try {
    const { projectId, correctionId } = req.body;

    if (!projectId || !correctionId) {
      return res.status(400).json({ success: false, message: "Missing IDs" });
    }

    const updatedProject = await Project_Details.findByIdAndUpdate(
      projectId,
      {
        $pull: { correctionDate: { _id: correctionId } },
      },
      { new: true }
    );

    res.json({
      success: true,
      message: "Correction date removed",
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

router.get("/employee-calendar-tasks/:employeeId", async (req, res) => {
  try {
    const { employeeId } = req.params;
    const { startDate, endDate } = req.query;

    if (!employeeId) {
      return res.status(400).json({
        success: false,
        message: "Employee ID is required",
      });
    }

    const concurrentProjects = await Project_Details.find({
      projectType: "concurrent",
      alive: { $ne: 1 },
    })
      .select("_id")
      .lean();

    const projectIds = concurrentProjects.map((p) => p._id);

    let taskQuery = {
      projectId: { $in: projectIds },
      $or: [{ employee: employeeId }, { "activities.employee": employeeId }],
    };

    if (startDate && endDate) {
      taskQuery.$and = [
        {
          $or: [
            {
              startDate: { $lte: new Date(endDate) },
              endDate: { $gte: new Date(startDate) },
            },
            {
              startDate: {
                $gte: new Date(startDate),
                $lte: new Date(endDate),
              },
            },
          ],
        },
      ];
    }

    const tasks = await Tasks.find(taskQuery).sort({ createdAt: -1 }).lean();

    if (tasks.length === 0) {
      return res.status(200).json({
        success: true,
        count: 0,
        data: [],
        message: "No tasks found for this employee",
      });
    }

    const processedTasks = await Promise.all(
      tasks.map(async (task) => {
        const project = await Project_Details.findById(task.projectId)
          .select("clientId colorCode priority")
          .lean();

        let projectDetails = { ...project };

        if (project?.clientId) {
          const initiateDetails = await Initiate.findOne({
            clientId: project.clientId,
          })
            .select("projectName")
            .lean();

          if (initiateDetails?.projectName) {
            projectDetails.projectName = initiateDetails.projectName;
          }
        }

        const isTaskAssigned = task.employee?.includes(employeeId);
        const taskPercentage = task.percentage || 0;
        let taskEndDate = new Date(task.endDate);

        if (task.endTime) {
          const [hours, minutes] = task.endTime.split(":");
          taskEndDate.setHours(
            parseInt(hours) || 23,
            parseInt(minutes) || 59,
            59,
            999
          );
        } else {
          taskEndDate.setHours(23, 59, 59, 999);
        }

        const currentDate = new Date();

        let calculatedStatus = "Not Started";
        let completionInfo = null;

        if (taskPercentage >= 100) {
          const latestReport = await TaskReports.findOne({
            taskId: task._id,
          })
            .sort({ createdAt: -1 })
            .lean();

          if (latestReport) {
            const reportDate = new Date(latestReport.createdAt);

            if (reportDate <= taskEndDate) {
              calculatedStatus = "Completed";
              completionInfo = {
                status: "ON_TIME",
                completedDate: latestReport.createdAt,
                daysEarly: Math.floor(
                  (taskEndDate - reportDate) / (1000 * 60 * 60 * 24)
                ),
              };
            } else {
              calculatedStatus = "Completed";
              completionInfo = {
                status: "DELAYED",
                completedDate: latestReport.createdAt,
                daysLate: Math.floor(
                  (reportDate - taskEndDate) / (1000 * 60 * 60 * 24)
                ),
              };
            }
          } else {
            calculatedStatus = "Completed";
          }
        } else if (currentDate > taskEndDate && taskPercentage < 100) {
          calculatedStatus = "Overdue";
        } else if (taskPercentage > 0 && currentDate <= taskEndDate) {
          calculatedStatus = "In Progress";
        } else if (taskPercentage === 0 && currentDate <= taskEndDate) {
          calculatedStatus = "Not Started";
        }

        let assignedActivities = [];
        if (task.activities?.length > 0) {
          assignedActivities = await Promise.all(
            task.activities
              .filter((activity) => activity.employee === employeeId)
              .map(async (activity) => {
                let activityEndDate = new Date(activity.endDate);

                if (activity.endTime) {
                  const [hours, minutes] = activity.endTime.split(":");
                  activityEndDate.setHours(
                    parseInt(hours) || 23,
                    parseInt(minutes) || 59,
                    59,
                    999
                  );
                } else {
                  activityEndDate.setHours(23, 59, 59, 999);
                }

                const activityPercentage = activity.percentage || 0;
                let activityStatus = "Not Started";
                let activityCompletionInfo = null;

                if (activityPercentage >= 100) {
                  const latestActivityReport = await TaskReports.findOne({
                    taskId: task._id,
                    activityId: activity._id,
                  })
                    .sort({ createdAt: -1 })
                    .lean();

                  if (latestActivityReport) {
                    const reportDate = new Date(latestActivityReport.createdAt);

                    if (reportDate <= activityEndDate) {
                      activityStatus = "Completed";
                      activityCompletionInfo = {
                        status: "ON_TIME",
                        completedDate: latestActivityReport.createdAt,
                        daysEarly: Math.floor(
                          (activityEndDate - reportDate) / (1000 * 60 * 60 * 24)
                        ),
                      };
                    } else {
                      activityStatus = "Completed";
                      activityCompletionInfo = {
                        status: "DELAYED",
                        completedDate: latestActivityReport.createdAt,
                        daysLate: Math.floor(
                          (reportDate - activityEndDate) / (1000 * 60 * 60 * 24)
                        ),
                      };
                    }
                  } else {
                    activityStatus = "Completed";
                  }
                } else if (
                  currentDate > activityEndDate &&
                  activityPercentage < 100
                ) {
                  activityStatus = "Overdue";
                } else if (
                  activityPercentage > 0 &&
                  currentDate <= activityEndDate
                ) {
                  activityStatus = "In Progress";
                } else if (
                  activityPercentage === 0 &&
                  currentDate <= activityEndDate
                ) {
                  activityStatus = "Not Started";
                }

                return {
                  ...activity,
                  isComplete: activityPercentage >= 100,
                  calculatedStatus: activityStatus,
                  completionInfo: activityCompletionInfo,
                };
              })
          );
        }

        return {
          taskId: task._id,
          taskName: task.taskName,
          taskDescription: task.description,
          taskPercentage: taskPercentage,
          taskStatus: calculatedStatus,
          startDate: task.startDate,
          endDate: task.endDate,
          isTask: isTaskAssigned,
          isComplete: taskPercentage >= 100,
          completionInfo: completionInfo,
          project: {
            projectId: projectDetails._id,
            projectName: projectDetails.projectName,
            colorCode: projectDetails.colorCode,
            priority: projectDetails.priority,
          },
          activities: assignedActivities,
          activityCount: assignedActivities.length,
        };
      })
    );

    const filteredTasks = processedTasks.filter((task) => task !== null);

    res.status(200).json({
      success: true,
      count: filteredTasks.length,
      data: filteredTasks,
    });
  } catch (err) {
    console.error("Error fetching employee calendar tasks:", err);

    if (err.name === "CastError") {
      return res.status(400).json({
        success: false,
        error: "Bad Request",
        message: "Invalid employee ID format",
      });
    }

    res.status(500).json({
      success: false,
      error: "Internal Server Error",
      message: "Failed to fetch employee calendar tasks",
      ...(process.env.NODE_ENV === "development" && { details: err.message }),
    });
  }
});

module.exports = router;
