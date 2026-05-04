const express = require("express");
const router = express.Router();
const {
  Budgetary,
  Tasks,
  TaskReports,
  TaskReportsReview,
  ReturnOfInvestment,
  Employee_details,
  Initiate,
  Project_Details,
} = require("../../Models/DB_Collections");

// Get all ROI records
router.get("/", async (req, res) => {
  try {
    const { projectId, employeeId } = req.query;

    const filter = {};
    if (projectId) filter.projectId = projectId;
    if (employeeId) filter.employeeId = employeeId;

    const records = await ReturnOfInvestment.find(filter).lean();
    res.json({ success: true, data: records });
  } catch (error) {
    console.error("Error fetching all ROI records:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch ROI records",
      error: error.message,
    });
  }
});

// Get ROI data for a specific project
router.get("/:projectId", async (req, res) => {
  try {
    const { projectId } = req.params;

    const project = await Project_Details.findById(projectId);
    if (!project) {
      return res.status(404).json({ success: false, message: "Project not found" });
    }

    const clientId = project.clientId;
    
    // Budget 1: Activity Onboard Budget (Approved Budgetary items)
    const budget1Agg = await Budgetary.aggregate([
      { $match: { clientId: clientId } },
      { $unwind: "$costEntry.finalized.items" },
      {
        $group: {
          _id: "$clientId",
          total: { $sum: { $toDouble: "$costEntry.finalized.items.amount" } }
        }
      }
    ]);
    const budget1 = budget1Agg[0]?.total || 0;

    // Budget 2: Manpower & Others
    const [manpowerNormalAgg, manpowerReviewAgg] = await Promise.all([
      TaskReports.aggregate([
        { $match: { projectId: projectId.toString() } },
        { $group: { _id: null, total: { $sum: "$calculatedManpowerCost" } } }
      ]),
      TaskReportsReview.aggregate([
        { $match: { projectId: projectId.toString() } },
        { $group: { _id: null, total: { $sum: "$calculatedManpowerCost" } } }
      ])
    ]);
    const manpowerCost = (manpowerNormalAgg[0]?.total || 0) + (manpowerReviewAgg[0]?.total || 0);

    const [taskBudgetAgg, reviewBudgetAgg] = await Promise.all([
      Tasks.aggregate([
        { $match: { projectId: projectId.toString() } },
        {
          $project: {
            allBudgets: {
              $concatArrays: [
                { $cond: { if: { $isArray: "$budget" }, then: "$budget", else: [] } },
                {
                  $reduce: {
                    input: { $cond: { if: { $isArray: "$activities" }, then: "$activities", else: [] } },
                    initialValue: [],
                    in: { 
                      $concatArrays: [
                        "$$value", 
                        { $cond: { if: { $isArray: "$$this.budget" }, then: "$$this.budget", else: [] } }
                      ] 
                    }
                  }
                }
              ]
            }
          }
        },
        { $unwind: "$allBudgets" },
        { $match: { "allBudgets.costCategory": { $nin: ["Labour", "labour"] } } },
        { $group: { _id: null, total: { $sum: "$allBudgets.cost" } } }
      ]),
      TaskReportsReview.aggregate([
        { $match: { projectId: projectId.toString() } },
        { $unwind: { path: "$budget", preserveNullAndEmptyArrays: false } },
        { $match: { "budget.costCategory": { $nin: ["Labour", "labour"] } } },
        { $group: { _id: null, total: { $sum: "$budget.cost" } } }
      ])
    ]);

    const othersCost = (taskBudgetAgg[0]?.total || 0) + (reviewBudgetAgg[0]?.total || 0);
    const budget2 = manpowerCost + othersCost;
    const totalBudget = (budget1 + budget2).toFixed(2);

    const roiRecord = await ReturnOfInvestment.findOne({ projectId });

    if (!roiRecord) {
      return res.json({
        success: true,
        data: {
          budget1: budget1.toFixed(2),
          budget2: budget2.toFixed(2),
          totalBudget: totalBudget,
          roiPeriod: "",
          projectId: projectId,
          costType: "INR",
          monthlyReturns: []
        },
        message: "No ROI data found for this project",
      });
    }

    res.json({ success: true, data: roiRecord });
  } catch (error) {
    console.error("Error fetching ROI data:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch ROI data",
      error: error.message,
    });
  }
});

// Update or create ROI configuration / submit monthly return
router.post("/", async (req, res) => {
  try {
    const io = req.app.get("io");
    const {
      projectId,
      employeeId,
      budget1,
      budget2,
      totalBudget,
      roiPeriod,
      monthlyReturn, // { amount, month, remarks }
      costType,
    } = req.body;

    if (!projectId) {
      return res.status(400).json({ success: false, message: "Project ID is required" });
    }

    let roiRecord = await ReturnOfInvestment.findOne({ projectId });

    if (!roiRecord) {
      roiRecord = new ReturnOfInvestment({
        projectId,
        employeeId,
        costType: costType || "INR",
        budget1: budget1 || "0.00",
        budget2: budget2 || "0.00",
        totalBudget: totalBudget || "0.00",
        roiPeriod: roiPeriod || "",
        monthlyReturns: [],
      });
    }

    if (monthlyReturn && monthlyReturn.amount) {
      roiRecord.monthlyReturns.push({
        amount: monthlyReturn.amount,
        month: monthlyReturn.month || new Date().toLocaleString('default', { month: 'long', year: 'numeric' }),
        employeeId: employeeId,
        remarks: monthlyReturn.remarks || "",
        createdAt: new Date(),
      });

      // Notify Super Admin
      const superAdmins = await Employee_details.find({ role: "Super Admin" }).select("_id");
      superAdmins.forEach((admin) => {
        io.to(admin._id.toString()).emit("new_notification", {
          id: `roi_update_${projectId}_${Date.now()}`,
          type: "Projects",
          subType: "ROI",
          roiSubType: "Updated",
          projectId,
          message: `Monthly ROI return of ${monthlyReturn.amount} entered for project.`,
          amount: monthlyReturn.amount,
          month: monthlyReturn.month,
          unread: true,
          createdAt: new Date(),
        });
      });
    } else {
      if (budget1 !== undefined) roiRecord.budget1 = budget1;
      if (budget2 !== undefined) roiRecord.budget2 = budget2;
      if (totalBudget !== undefined) roiRecord.totalBudget = totalBudget;
      if (roiPeriod !== undefined) roiRecord.roiPeriod = roiPeriod;
      if (costType !== undefined) roiRecord.costType = costType;
    }

    await roiRecord.save();
    res.json({ success: true, message: "ROI updated successfully", data: roiRecord });
  } catch (error) {
    console.error("Error in ROI POST:", error);
    return res.status(500).json({ success: false, message: "Failed to submit ROI", error: error.message });
  }
});

module.exports = router;
