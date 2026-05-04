const express = require("express");
const router = express.Router();

const { Project_Details } = require("../../Models/DB_Collections");

router.get("/", async (req, res) => {
  try {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

    const incompleteProjects = await Project_Details.aggregate([
      { 
        $match: { 
          percentage: { $lt: 100 },
          status: { $nin: ["Hold", "Canceled", "Cancelled", "hold", "canceled", "cancelled"] } 
        } 
      },

      {
        $addFields: {
          employeeObjectId: { $toObjectId: "$employeeID" },
        },
      },

      {
        $lookup: {
          from: "client_initiates",
          localField: "clientId",
          foreignField: "clientId",
          as: "initiateData",
        },
      },
      {
        $lookup: {
          from: "client_outcomes",
          localField: "clientId",
          foreignField: "clientId",
          as: "outcomeData",
        },
      },
      {
        $lookup: {
          from: "employee_details",
          localField: "employeeObjectId",
          foreignField: "_id",
          as: "employeeData",
        },
      },

      { $unwind: { path: "$initiateData", preserveNullAndEmptyArrays: true } },
      { $unwind: { path: "$outcomeData", preserveNullAndEmptyArrays: true } },
      { $unwind: { path: "$employeeData", preserveNullAndEmptyArrays: true } },

      {
        $project: {
          _id: 1,
          clientId: 1,
          employeeID: 1,
          percentage: 1,
          employees: 1,
          accessGrantedTo: 1,
          status: 1,
          createdAt: 1,
          updatedAt: 1,
          correctionDate: 1, 
          projectName: "$initiateData.projectName",
          clientName: "$initiateData.companyName",
          companyLogo: "$initiateData.supplierLogo",
          teamHeadName: "$employeeData.employeeName",
          outcomeOnBoarded: "$outcomeData.onBoarded",
        },
      },
    ]);

    const overdueProjects = [];

    for (const project of incompleteProjects) {
      let deadlineIso = null;

      if (Array.isArray(project.correctionDate) && project.correctionDate.length > 0) {
        const lastPair = project.correctionDate[project.correctionDate.length - 1];

        const lastEnd =
          (lastPair && (lastPair.date)) ||
          null;

        if (lastEnd) {
          try {
            deadlineIso = new Date(lastEnd).toISOString();
          } catch (e) {
            deadlineIso = null;
          }
        }
      }

      const ob = project.outcomeOnBoarded || {};
      if (!deadlineIso && ob.expectedCompletionDate) {
        deadlineIso = new Date(ob.expectedCompletionDate).toISOString();
      }
      if (!deadlineIso && ob.reviewDate) {
        deadlineIso = new Date(ob.reviewDate).toISOString();
      }

      if (!deadlineIso) continue;

      const deadline = new Date(deadlineIso);
      const deadlineDay = new Date(deadline.getFullYear(), deadline.getMonth(), deadline.getDate());

      const isOverdue = deadlineDay < today;

      if (isOverdue) {
        overdueProjects.push({
          id: `overdue_${project._id}`,
          type: "Projects",
          subType: "Overdue Projects",
          projectId: project._id.toString(),
          projectName: project.projectName || `Project ${project._id}`,
          clientName: project.clientName || "Unknown Client",
          companyLogo: project.companyLogo || null,
          teamHeadName: project.teamHeadName || "Unknown",
          deadlineDate: deadlineIso,
          projectStatus: project.status || "In Progress",
          completionPercentage: project.percentage || 0,
          assignedDate: project.createdAt,
          remarks: "",
          createdAt: project.createdAt,
          updatedAt: project.updatedAt,
          unread: true,
          employeeId: project.employeeID, // Crucial for access check
          accessGrantedTo: project.accessGrantedTo || [], // Crucial for access check
          employees: project.employees || [],
          costType: "INR",
        });
      }
    }


    res.status(200).json({
      success: true,
      data: overdueProjects,
      count: overdueProjects.length,
    });
  } catch (error) {
    console.error("Error fetching overdue projects:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch overdue projects",
      error: error.message,
    });
  }
});

module.exports = router;
