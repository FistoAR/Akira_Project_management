const express = require("express");
const router = express.Router();
const {
  Project_Details,
  UnscheduledTask,
  Employee_details
} = require("../../Models/DB_Collections");

router.get("/projectNames", async (req, res) => {
  try {
    const data = await Project_Details.aggregate([
      {
        $lookup: {
          from: "client_initiates",        
          localField: "clientId",
          foreignField: "clientId",
          as: "projectInfo",
        },
      },
      {
        $unwind: "$projectInfo",
      },
      {
        $project: {
          _id: 0,
          clientId: 1,
          projectName: "$projectInfo.projectName",
        },
      },
    ]);

    const employeeData = await Employee_details.find({role:"Admin"});

    const FinalData = {
      projectNames: data,
      employees: employeeData
    }

    res.status(200).json(FinalData);
  } catch (error) {
    res.status(500).json({
      message: "Error fetching project names",
      error: error.message,
    });
  }
});

router.post("/create", async (req, res) => {
  try {
    const { taskName, projectName, startTime, endTime, report, reportingPerson, employeeID } = req.body;
    if (!taskName) {
      return res.status(400).json({ message: "Task name is required" });
    }

    const newTask = new UnscheduledTask({
      taskName,
      projectName: projectName || "",
      startTime,
      endTime,
      reports: report,
      reportingPerson,
      status: "In Progress",
      outcomes: "",
      adminApprovedAt: "",
      employeeID,
    });

    await newTask.save();
    
    // Notify the reporting person (Admin) about the new task
    if (req.io) {
      req.io.to(reportingPerson).emit("new_unscheduled_task", {
        message: "A new unscheduled task requires your attention.",
        taskId: newTask._id,
        taskName: newTask.taskName
      });
    }

    res.status(201).json({
      message: "Task created successfully",
      data: newTask,
    });
  } catch (error) {
    res.status(500).json({
      message: "Error creating task",
      error: error.message,
    });
  }
});

router.get("/reports/:employeeID", async (req, res) => {
  try {
    const { employeeID } = req.params;
    const { startDate, endDate } = req.query;

    const query = { employeeID };

    if (startDate && endDate) {
      const start = new Date(startDate);
      start.setHours(0, 0, 0, 0);
      
      const end = new Date(endDate);
      end.setHours(23, 59, 59, 999);

      query.createdAt = {
        $gte: start,
        $lte: end
      };
    }

    const reports = await UnscheduledTask.find(query)
      .sort({ createdAt: -1 });

    res.status(200).json(reports);
  } catch (error) {
    res.status(500).json({
      message: "Error fetching reports",
      error: error.message,
    });
  }
});

// Get today's tasks for update
router.get("/today/:employeeID", async (req, res) => {
  try {
    const { employeeID } = req.params;
    
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const tasks = await UnscheduledTask.find({
      employeeID,
      status: "In Progress",
    }).sort({ createdAt: -1 });

    res.status(200).json(tasks);
  } catch (error) {
    res.status(500).json({
      message: "Error fetching today's tasks",
      error: error.message,
    });
  }
});

// Update task with outcomes
router.put("/update/:taskId", async (req, res) => {
  try {
    const { taskId } = req.params;
    const { outcomes, startTime, endTime } = req.body;

    if (!outcomes) {
      return res.status(400).json({ message: "Outcomes are required" });
    }

    const updateFields = {
      outcomes,
      status: "Under Review",
      adminApprovedAt: "",   // reset so task re-enters the Need Review queue
      adminRemarks: "",      // clear previous feedback
    };
    if (startTime !== undefined) updateFields.startTime = startTime;
    if (endTime !== undefined) updateFields.endTime = endTime;

    const updatedTask = await UnscheduledTask.findByIdAndUpdate(
      taskId,
      updateFields,
      { new: true }
    );

    if (!updatedTask) {
      return res.status(404).json({ message: "Task not found" });
    }

    // Notify the reporting person (Admin) that a task has been updated and needs review again
    if (req.io && updatedTask.reportingPerson) {
      req.io.to(updatedTask.reportingPerson).emit("unscheduled_task_updated", {
        message: `An unscheduled task "${updatedTask.taskName}" has been updated and requires review.`,
        taskId: updatedTask._id,
        taskName: updatedTask.taskName
      });
    }

    res.status(200).json({
      message: "Task updated successfully",
      data: updatedTask,
    });
  } catch (error) {
    res.status(500).json({
      message: "Error updating task",
      error: error.message,
    });
  }
});

// Get all tasks under review for a specific admin
router.get("/review-reports/:adminId", async (req, res) => {
  try {
    const { adminId } = req.params;
    const reviewTasks = await UnscheduledTask.aggregate([
      {
        $match: { 
          status: "Under Review",
          reportingPerson: adminId
        }
      },
      {
        $addFields: {
          employeeObjId: { $toObjectId: "$employeeID" }
        }
      },
      {
        $lookup: {
          from: "employee_details",
          localField: "employeeObjId",
          foreignField: "_id",
          as: "employeeInfo"
        }
      },
      {
        $unwind: {
          path: "$employeeInfo",
          preserveNullAndEmptyArrays: true
        }
      },
      {
        $project: {
          _id: 1,
          taskName: 1,
          projectName: 1,
          startTime: 1,
          endTime: 1,
          reports: 1,
          outcomes: 1,
          status: 1,
          createdAt: 1,
          adminRemarks: 1,
          employeeName: "$employeeInfo.employeeName",
          employeeID: 1
        }
      },
      {
        $sort: { createdAt: -1 }
      }
    ]);

    res.status(200).json(reviewTasks);
  } catch (error) {
    res.status(500).json({
      message: "Error fetching review reports",
      error: error.message,
    });
  }
});

// Get all reviewed tasks for a specific admin
router.get("/reviewed-reports/:adminId", async (req, res) => {
  try {
    const { adminId } = req.params;
    const reviewedTasks = await UnscheduledTask.aggregate([
      {
        $match: { 
          reportingPerson: adminId,
          status: { $in: ["Completed", "Delayed Completed"] },
          adminApprovedAt: { $exists: true, $nin: ["", null] }
        }
      },
      {
        $addFields: {
          employeeObjId: { $toObjectId: "$employeeID" }
        }
      },
      {
        $lookup: {
          from: "employee_details",
          localField: "employeeObjId",
          foreignField: "_id",
          as: "employeeInfo"
        }
      },
      {
        $unwind: {
          path: "$employeeInfo",
          preserveNullAndEmptyArrays: true
        }
      },
      {
        $project: {
          _id: 1,
          taskName: 1,
          projectName: 1,
          startTime: 1,
          endTime: 1,
          reports: 1,
          outcomes: 1,
          status: 1,
          createdAt: 1,
          adminApprovedAt: 1,
          adminRemarks: 1,
          employeeName: "$employeeInfo.employeeName",
          employeeID: 1
        }
      },
      {
        $sort: { adminApprovedAt: -1 }
      }
    ]);

    res.status(200).json(reviewedTasks);
  } catch (error) {
    res.status(500).json({
      message: "Error fetching reviewed reports",
      error: error.message,
    });
  }
});

// Admin updates task status
router.put("/admin-update/:taskId", async (req, res) => {
  try {
    const { taskId } = req.params;
    const { status, remarks } = req.body;

    const validStatuses = ["In Progress", "Delayed Completed", "Completed"];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({ message: "Invalid status" });
    }

    const updatedTask = await UnscheduledTask.findByIdAndUpdate(
      taskId,
      {
        status,
        // Only stamp reviewedAt for final statuses; reset if sending back to In Progress
        adminApprovedAt: status === "In Progress" ? "" : new Date().toISOString(),
        adminRemarks: remarks || ""
      },
      { new: true }
    );

    if (!updatedTask) {
      return res.status(404).json({ message: "Task not found" });
    }

    // Notify the employee that their task status has been updated
    if (req.io && updatedTask.employeeID) {
      req.io.to(updatedTask.employeeID).emit("unscheduled_task_status_changed", {
        message: `The status of your task "${updatedTask.taskName}" has been changed to ${status}.`,
        taskId: updatedTask._id,
        status: status,
        remarks: remarks || ""
      });
    }

    res.status(200).json({
      message: "Status updated successfully",
      data: updatedTask,
    });
  } catch (error) {
    res.status(500).json({
      message: "Error updating status",
      error: error.message,
    });
  }
});

// Delete task (only if status is "In Progress")
router.delete("/delete/:taskId", async (req, res) => {
  try {
    const { taskId } = req.params;
    
    const task = await UnscheduledTask.findById(taskId);
    if (!task) {
      return res.status(404).json({ message: "Task not found" });
    }

    if (task.status !== "In Progress") {
      return res.status(400).json({ message: "Only tasks in progress can be deleted" });
    }

    await UnscheduledTask.findByIdAndDelete(taskId);

    res.status(200).json({
      message: "Task deleted successfully"
    });
  } catch (error) {
    res.status(500).json({
      message: "Error deleting task",
      error: error.message,
    });
  }
});

module.exports = router;