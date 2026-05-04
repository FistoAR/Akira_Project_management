const express = require("express");
const router = express.Router();
const {
  Tasks,
  TaskReports,
  TaskReportsReview,
  Project_Details,
  Employee_details,
} = require("../../Models/DB_Collections");

// ─── Helpers ─────────────────────────────────────────────────────────────────

function parseTo24(timeStr) {
  if (!timeStr) return null;
  if (/^\d{1,2}:\d{2}$/.test(timeStr)) {
    const [h, m] = timeStr.split(":");
    return `${h.padStart(2, "0")}:${m.padStart(2, "0")}`;
  }
  const ampm = timeStr.match(/(\d{1,2}:\d{2})\s*(AM|PM)/i);
  if (ampm) {
    let [_, t, ap] = ampm;
    let [h, m] = t.split(":");
    h = Number(h);
    if (ap.toUpperCase() === "AM") { if (h === 12) h = 0; }
    else { if (h !== 12) h = h + 12; }
    return `${String(h).padStart(2, "0")}:${m}`;
  }
  return null;
}

function calcHoursBetween(startDate, startTime, endDate, endTime) {
  if (!startDate || !endDate) return 0;
  const normStart = parseTo24(startTime) || "00:00";
  const normEnd   = parseTo24(endTime)   || "23:59";
  const s = new Date(`${startDate}T${normStart}`);
  const e = new Date(`${endDate}T${normEnd}`);
  const diff = (e - s) / (1000 * 60 * 60);
  return diff > 0 ? Math.round(diff * 100) / 100 : 0;
}

async function calcLabourCost(employeeId, startDate, startTime, endDate, endTime) {
  if (!employeeId || !startDate || !endDate) return null;
  const emp = await Employee_details.findById(employeeId).select("ctc").lean();
  if (!emp) return null;
  const ctc = Number(String(emp.ctc || "").replace(/[^0-9.]/g, ""));
  if (!ctc || ctc <= 0) return null;
  const perHour = ctc / (12 * 26 * 8);
  const hours   = calcHoursBetween(startDate, startTime, endDate, endTime);
  return Math.round(hours * perHour * 100) / 100;
}

/**
 * Replace the Labour entry in a budget array with a newly calculated cost.
 * Returns the updated budget array.
 */
function replaceLabourInBudget(budget, newLabourCost) {
  const without = (budget || []).filter(b => (b.costCategory || "").toLowerCase() !== "labour");
  if (newLabourCost === null || newLabourCost === undefined) return without;
  return [...without, { costCategory: "Labour", cost: newLabourCost }];
}
// ─────────────────────────────────────────────────────────────────────────────

router.post("/", async (req, res) => {
  try {
    const {
      employeeID,
      projectId,
      taskId,
      activityId,
      percentage,
      status,
      outcome,
      budget,
      points,
      actualStartDate,
      actualStartTime,
      actualEndDate,
      actualEndTime,
    } = req.body;

    if (!projectId || !taskId) {
      return res
        .status(400)
        .json({ message: "Project ID and Task ID are required" });
    }

    // Validate actual time fields
    if (!actualStartDate || !actualStartTime || !actualEndDate || !actualEndTime) {
      return res.status(400).json({ message: "Actual start and end dates/times are required for all reports" });
    }

    // Calculate manpower cost for the report if end times are provided
    let calculatedManpowerCost = 0;
    if (actualStartDate && actualStartTime && actualEndDate && actualEndTime) {
      const empId = employeeID;
      if (empId) {
        calculatedManpowerCost = await calcLabourCost(
          empId,
          actualStartDate, actualStartTime,
          actualEndDate, actualEndTime
        ) || 0;
      }
    }

    let parsedBudget = budget;
    if (typeof budget === "string" && budget !== "") {
      try { parsedBudget = JSON.parse(budget); } catch (err) { parsedBudget = []; }
    }
    if (!Array.isArray(parsedBudget)) {
      parsedBudget = parsedBudget ? [parsedBudget] : [];
    }
    parsedBudget = parsedBudget.map(({ _id, ...rest }) => rest);

    const newReport = {
      employeeID: employeeID || "",
      projectId,
      taskId,
      activityId: activityId || null,
      percentage: Number(percentage) || 0,
      status: status || "",
      outcome: outcome || "",
      createdAt: new Date(),
      actualStartDate: actualStartDate || "",
      actualStartTime: actualStartTime || "",
      actualEndDate: actualEndDate || "",
      actualEndTime: actualEndTime || "",
      calculatedManpowerCost,
    };

    let createdReport;

    if (status === "underReview") {
      const reviewReport = {
        ...newReport,
        budget: parsedBudget.map((item) => ({
          costCategory: item.costCategory || "",
          othersName: item.othersName || "",
          cost: Number(item.cost) || 0,
        })),
      };

      createdReport = await TaskReportsReview.create(reviewReport);

      let updateData = {};

      if (activityId) {
        if (points && points.length > 0) {
          updateData = {
            "activities.$[elem].points": points,
          };
        }
      } else {
        if (points && points.length > 0) updateData.points = points;
      }

      if (Object.keys(updateData).length > 0) {
        await Tasks.findOneAndUpdate(
          { _id: taskId },
          { $set: updateData },
          {
            new: true,
            ...(activityId
              ? { arrayFilters: [{ "elem._id": activityId }] }
              : {}),
          },
        );
      }

      return res.status(201).json({
        message: "Under Review Report added successfully",
        report: createdReport,
      });
    }

    createdReport = await TaskReports.create(newReport);

    let updateData = {};

    if (activityId) {
      const task = await Tasks.findById(taskId);
      const activity = task.activities.id(activityId);
      const existingBudget = activity.budget || [];
      const newBudget = parsedBudget.map((item) => ({
        ...item,
        taskReportId: createdReport._id.toString(),
        createdAt: new Date(),
      }));

      updateData = {
        "activities.$[elem].percentage": Number(percentage),
        "activities.$[elem].status": status || "",
        "activities.$[elem].budget": [...existingBudget, ...newBudget],
      };
      if (points && points.length > 0) {
        updateData["activities.$[elem].points"] = points;
      }
    } else {
      const task = await Tasks.findById(taskId);
      const existingBudget = task.budget || [];
      const newBudget = parsedBudget.map((item) => ({
        ...item,
        taskReportId: createdReport._id.toString(),
        createdAt: new Date(),
      }));

      updateData = {
        percentage: Number(percentage),
        status: status || "",
        budget: [...existingBudget, ...newBudget],
      };

      if (points && points.length > 0) updateData.points = points;
    }

    const updatedTask = await Tasks.findOneAndUpdate(
      { _id: taskId },
      { $set: updateData },
      {
        new: true,
        ...(activityId ? { arrayFilters: [{ "elem._id": activityId }] } : {}),
      },
    );

    const task = await Tasks.findById(taskId);

    let taskPercentage;

    if (task.activities && task.activities.length > 0) {
      const activitiesSum = task.activities.reduce(
        (sum, act) => sum + (act.percentage || 0),
        0,
      );

      taskPercentage = Math.round(activitiesSum / task.activities.length);

      await Tasks.findByIdAndUpdate(taskId, {
        $set: { percentage: taskPercentage },
      });
    } else {
      taskPercentage = task.percentage || Number(percentage);
    }

    const allProjectTasks = await Tasks.find({ projectId });

    if (allProjectTasks.length > 0) {
      const tasksSum = allProjectTasks.reduce(
        (sum, t) => sum + (t.percentage || 0),
        0,
      );

      const projectPercentage = Math.round(tasksSum / allProjectTasks.length);

      await Project_Details.findOneAndUpdate(
        { _id: projectId },
        { $set: { percentage: Number(projectPercentage) } },
        { new: true },
      );
    }

    res.status(201).json({
      message: "Report added and task updated successfully",
      report: createdReport,
      updatedTask,
    });
  } catch (error) {
    console.error("Error in /tasksReports POST:", error);
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

router.get("/", async (req, res) => {
  try {
    const { projectId, taskId, activityId } = req.query;

    if (!projectId || !taskId) {
      return res
        .status(400)
        .json({ message: "Project ID and Task ID are required" });
    }

    const filter = { projectId, taskId };
    if (activityId) filter.activityId = activityId;

    const normalReports = await TaskReports.find(filter).lean();
    const reviewReports = await TaskReportsReview.find(filter).lean();

    let reports = [...normalReports, ...reviewReports];

    reports.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    if (reports.length === 0) {
      return res.status(200).json({
        message: "No reports found",
        reports: [],
      });
    }

    const task = await Tasks.findById(taskId).lean();

    const budgetByReportId = {};
    if (task) {
      if (Array.isArray(task.budget)) {
        task.budget.forEach((item) => {
          if (!item.taskReportId) return;
          const reportId = item.taskReportId.toString();
          if (!budgetByReportId[reportId]) budgetByReportId[reportId] = [];
          budgetByReportId[reportId].push(item);
        });
      }

      if (Array.isArray(task.activities)) {
        task.activities.forEach((activity) => {
          if (!Array.isArray(activity.budget)) return;
          activity.budget.forEach((item) => {
            if (!item.taskReportId) return;
            const reportId = item.taskReportId.toString();
            if (!budgetByReportId[reportId]) budgetByReportId[reportId] = [];
            budgetByReportId[reportId].push(item);
          });
        });
      }
    }

    const enrichedReports = reports.map((report, index) => {
      let taskName = task?.taskName || "N/A";
      let activityName = null;

      if (report.activityId && task?.activities) {
        const act = task.activities.find((a) => a._id == report.activityId);
        activityName = act?.activityName || "N/A";
      }

      const reportBudget = Array.isArray(report.budget)
        ? report.budget
        : budgetByReportId[report._id?.toString()] || [];

      return {
        sNo: index + 1,
        taskName,
        activityName,
        progress: report.percentage,
        status: report.status,
        outcome: report.outcome,
        date: new Date(report.createdAt).toLocaleDateString("en-GB"),
        time: new Date(report.createdAt).toLocaleTimeString("en-US", {
          hour: "2-digit",
          minute: "2-digit",
          hour12: true,
        }),
        createdAt: report.createdAt,
        employeeID: report.employeeID,
        reportId: report._id,
        budget: reportBudget,
        actualStartDate: report.actualStartDate || "",
        actualStartTime: report.actualStartTime || "",
        actualEndDate: report.actualEndDate || "",
        actualEndTime: report.actualEndTime || "",
      };
    });

    res.status(200).json({
      message: "Reports retrieved successfully",
      reports: enrichedReports,
      totalRecords: enrichedReports.length,
    });
  } catch (error) {
    console.error("Error in /tasksReports GET:", error);
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

const recalcProjectPercentage = async (projectId) => {
  const allProjectTasks = await Tasks.find({ projectId });
  if (allProjectTasks.length > 0) {
    const tasksSum = allProjectTasks.reduce(
      (sum, t) => sum + (t.percentage || 0),
      0,
    );
    const projectPercentage = Math.round(tasksSum / allProjectTasks.length);
    await Project_Details.findOneAndUpdate(
      { _id: projectId },
      { $set: { percentage: Number(projectPercentage) } },
      { new: true },
    );
  }
};

const calculateTaskPercentage = (task) => {
  if (!task || !task.activities || task.activities.length === 0) return task?.percentage || 0;
  const activitiesSum = task.activities.reduce(
    (sum, act) => sum + (act.percentage || 0),
    0,
  );
  return Math.round(activitiesSum / task.activities.length);
};

const syncTaskToLatestNormalReport = async (report) => {
  if (!report || !report.taskId) return;

  const taskFilter = { taskId: report.taskId };
  if (report.activityId) taskFilter.activityId = report.activityId;

  // Get latest from both collections
  const [normalReport, reviewReport] = await Promise.all([
    TaskReports.findOne(taskFilter).sort({ createdAt: -1 }),
    TaskReportsReview.findOne(taskFilter).sort({ createdAt: -1 })
  ]);

  let latest = null;
  if (normalReport && reviewReport) {
    latest = new Date(normalReport.createdAt) > new Date(reviewReport.createdAt) 
      ? normalReport 
      : reviewReport;
  } else {
    latest = normalReport || reviewReport;
  }

  if (!latest) {
    if (report.activityId) {
      await Tasks.findOneAndUpdate(
        { _id: report.taskId },
        {
          $set: {
            "activities.$[elem].percentage": 0,
            "activities.$[elem].status": "Not Started",
          },
        },
        {
          arrayFilters: [{ "elem._id": report.activityId }],
        },
      );
      const updatedTask = await Tasks.findById(report.taskId);
      if (updatedTask) {
        const taskPercentage = calculateTaskPercentage(updatedTask);
        await Tasks.findByIdAndUpdate(report.taskId, {
          $set: { percentage: taskPercentage },
        });
      }
    } else {
      await Tasks.findByIdAndUpdate(report.taskId, {
        percentage: 0,
        status: "Not Started",
      });
    }

    await recalcProjectPercentage(report.projectId);
    return;
  }



  if (report.activityId) {
    await Tasks.findOneAndUpdate(
      { _id: report.taskId },
      {
        $set: {
          "activities.$[elem].percentage": latest.percentage,
          "activities.$[elem].status": latest.status,
        },
      },
      {
        arrayFilters: [{ "elem._id": report.activityId }],
      },
    );
    const updatedTask = await Tasks.findById(report.taskId);
    if (updatedTask) {
      const taskPercentage = calculateTaskPercentage(updatedTask);
      await Tasks.findByIdAndUpdate(report.taskId, {
        $set: { percentage: taskPercentage },
      });
    }
  } else {
    await Tasks.findByIdAndUpdate(report.taskId, {
      percentage: latest.percentage,
      status: latest.status,
    });
  }

  await recalcProjectPercentage(report.projectId);
};

router.put("/:reportId", async (req, res) => {
  try {
    const { reportId } = req.params;
    const {
      percentage, status, outcome, budget,
      actualStartDate, actualStartTime, actualEndDate, actualEndTime,
    } = req.body;

    console.log("🔍 PUT request - Looking for report:", reportId);

    if (
      percentage === undefined &&
      status === undefined &&
      outcome === undefined &&
      budget === undefined &&
      actualStartDate === undefined &&
      actualStartTime === undefined &&
      actualEndDate === undefined &&
      actualEndTime === undefined
    ) {
      return res.status(400).json({
        message: "At least one field must be provided to update",
      });
    }

    let report = await TaskReports.findById(reportId);
    let collection = "normal";

    if (!report) {
      console.log("❌ Not found in normal, checking review...");
      report = await TaskReportsReview.findById(reportId);
      collection = "review";
    }

    if (!report) {
      console.log("❌ Report not found in either collection!");
      return res.status(404).json({ message: "Report not found" });
    }

    console.log("✅ Found report in", collection, "collection");
    // NOTE: 2-day restriction removed — employees can update reports anytime

    const updateFields = {};
    if (percentage !== undefined) updateFields.percentage = Number(percentage);
    if (status !== undefined) updateFields.status = status;
    if (outcome !== undefined) updateFields.outcome = outcome;
    if (actualStartDate !== undefined) updateFields.actualStartDate = actualStartDate;
    if (actualStartTime !== undefined) updateFields.actualStartTime = actualStartTime;
    if (actualEndDate !== undefined) updateFields.actualEndDate = actualEndDate;
    if (actualEndTime !== undefined) updateFields.actualEndTime = actualEndTime;

    // Recalculate manpower cost if time fields changed
    if (actualStartDate || actualStartTime || actualEndDate || actualEndTime) {
      const sDate = actualStartDate || report.actualStartDate;
      const sTime = actualStartTime || report.actualStartTime;
      const eDate = actualEndDate || report.actualEndDate;
      const eTime = actualEndTime || report.actualEndTime;
      
      const newLabourCost = await calcLabourCost(report.employeeID, sDate, sTime, eDate, eTime);
      if (newLabourCost !== null) {
        updateFields.calculatedManpowerCost = newLabourCost;
        
        // Also update the Labour item in the budget if this is a normal report
        if (collection === "normal") {
          updateFields.budget = replaceLabourInBudget(report.budget, newLabourCost);
        }
      }
    }

    console.log("📝 Update fields:", updateFields);

    if (collection === "review" && budget !== undefined) {
      const parsedBudget = Array.isArray(budget) ? budget : [];
      updateFields.budget = parsedBudget.map((item) => ({
        costCategory: item.costCategory || "",
        othersName: item.othersName || "",
        cost: Number(item.cost) || 0,
      }));
    }

    let updatedReport;
    if (collection === "normal" && updateFields.status === "underReview") {
      // ── Move from Normal to Review ──
      console.log("🔄 Moving report from Normal to Review collection...");
      
      // 1. Clean up Task/Activity budget to avoid double counting
      if (report.activityId) {
        await Tasks.updateOne(
          { _id: report.taskId },
          { $pull: { "activities.$[act].budget": { taskReportId: reportId.toString() } } },
          { arrayFilters: [{ "act._id": report.activityId }] }
        );
      } else {
        await Tasks.updateOne(
          { _id: report.taskId, budget: { $type: "array" } },
          { $pull: { budget: { taskReportId: reportId.toString() } } }
        );
      }

      const reportData = report.toObject();
      delete reportData._id;
      
      updatedReport = await TaskReportsReview.create({
        ...reportData,
        ...updateFields,
        createdAt: report.createdAt
      });
      
      await TaskReports.findByIdAndDelete(reportId);
      collection = "review"; 
    } else {
      // ── Standard Update ──
      updatedReport = await (collection === "normal"
        ? TaskReports.findByIdAndUpdate(reportId, updateFields, { new: true })
        : TaskReportsReview.findByIdAndUpdate(reportId, updateFields, {
            new: true,
          }));
    }

    console.log("✅ Report updated successfully:", updatedReport?._id);

    if (collection === "normal") {
      if (budget !== undefined && Array.isArray(budget)) {
        if (report.activityId) {
          const task = await Tasks.findById(report.taskId);
          const activity = task?.activities?.id(report.activityId);
          const existingBudget = activity?.budget || [];
          const oldItemsForReport = existingBudget.filter(
            (item) => item.taskReportId?.toString() === reportId.toString()
          );
          const updatedBudgetItems = budget.map((item, index) => {
            const oldItem = oldItemsForReport[index];
            return {
              taskReportId: reportId.toString(),
              costCategory: item.costCategory || "",
              othersName: item.othersName || "",
              cost: Number(item.cost) || 0,
              createdAt: oldItem?.createdAt || new Date(),
            };
          });
          const otherBudgetItems = existingBudget.filter(
            (item) => item.taskReportId?.toString() !== reportId.toString()
          );
          await Tasks.updateOne(
            { _id: report.taskId },
            { $set: { "activities.$[act].budget": [...otherBudgetItems, ...updatedBudgetItems] } },
            { arrayFilters: [{ "act._id": report.activityId }] },
          );
        } else {
          const task = await Tasks.findById(report.taskId);
          const existingBudget = task?.budget || [];
          const oldItemsForReport = existingBudget.filter(
            (item) => item.taskReportId?.toString() === reportId.toString()
          );
          const updatedBudgetItems = budget.map((item, index) => {
            const oldItem = oldItemsForReport[index];
            return {
              taskReportId: reportId.toString(),
              costCategory: item.costCategory || "",
              othersName: item.othersName || "",
              cost: Number(item.cost) || 0,
              createdAt: oldItem?.createdAt || new Date(),
            };
          });
          const otherBudgetItems = existingBudget.filter(
            (item) => item.taskReportId?.toString() !== reportId.toString()
          );
          await Tasks.findByIdAndUpdate(report.taskId, {
            $set: { budget: [...otherBudgetItems, ...updatedBudgetItems] },
          });
        }
      }

    }

    // ── Sync latest report status/percentage to task ──
    await syncTaskToLatestNormalReport(report);

    res.status(200).json({
      message: "Report updated successfully",
      report: updatedReport,
    });
  } catch (error) {
    console.error("Error updating report:", error);
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

router.delete("/:reportId", async (req, res) => {
  try {
    const { reportId } = req.params;
    let report = await TaskReports.findById(reportId);
    let collection = "normal";

    if (!report) {
      report = await TaskReportsReview.findById(reportId);
      collection = "review";
    }

    if (!report) {
      return res.status(404).json({ message: "Report not found" });
    }

    if (collection === "normal") {
      await TaskReports.findByIdAndDelete(reportId);
    } else {
      await TaskReportsReview.findByIdAndDelete(reportId);
    }

    res.status(200).json({ message: "Report deleted permanently" });
  } catch (error) {
    console.error("Error deleting report:", error);
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

router.put("/verify/:reportId", async (req, res) => {
  try {
    const { reportId } = req.params;
    const { action, adminRemarks, verifiedBy } = req.body;

    if (!action || !["approved", "declined"].includes(action)) {
      return res.status(400).json({
        message: "Valid action (approved/declined) is required",
      });
    }

    const reviewReport = await TaskReportsReview.findById(reportId).lean();
    if (!reviewReport) {
      return res.status(404).json({ message: "Report not found in review queue" });
    }

    if (action === "declined") {
      await TaskReportsReview.findByIdAndUpdate(reportId, {
        $set: {
          status: "declined",
          adminRemarks: adminRemarks || "",
          verifiedBy: verifiedBy || null,
          verifiedAt: new Date(),
        },
      });
      return res.status(200).json({ message: "Report declined successfully", action: "declined" });
    }

    if (action === "approved") {
      const approvedReport = {
        employeeID: reviewReport.employeeID,
        projectId: reviewReport.projectId,
        taskId: reviewReport.taskId,
        activityId: reviewReport.activityId,
        percentage: reviewReport.percentage,
        status: "Completed",
        outcome: reviewReport.outcome,
        createdAt: reviewReport.createdAt,
        adminRemarks: adminRemarks || "",
        verifiedBy: verifiedBy || null,
        verifiedAt: new Date(),
        actualStartDate: reviewReport.actualStartDate || "",
        actualStartTime: reviewReport.actualStartTime || "",
        actualEndDate: reviewReport.actualEndDate || "",
        actualEndTime: reviewReport.actualEndTime || "",
        calculatedManpowerCost: reviewReport.calculatedManpowerCost || 0,
      };


      // ── Build budget items from review report ──
      let budgetForReport = [];
      if (reviewReport.budget && Array.isArray(reviewReport.budget)) {
        budgetForReport = reviewReport.budget.map(({ _id, ...rest }) => ({
          ...rest,
          createdAt: new Date(),
        }));
      }

      const { taskId, activityId, percentage } = reviewReport;
      const isCompleted = Number(percentage) === 100;

      // ── Calculate Manpower Cost for this report ──
      let reportLabourCost = reviewReport.calculatedManpowerCost || 0;
      if (!reportLabourCost && reviewReport.actualStartDate && reviewReport.actualEndDate) {
        let empId = reviewReport.employeeID;
        if (empId) {
          reportLabourCost = await calcLabourCost(
            empId,
            reviewReport.actualStartDate, reviewReport.actualStartTime,
            reviewReport.actualEndDate, reviewReport.actualEndTime
          ) || 0;
        }
      }

      // If we have a labour cost, add it to the report's budget
      if (reportLabourCost > 0) {
        budgetForReport.push({
          costCategory: "Labour",
          cost: reportLabourCost,
          createdAt: new Date(),
        });
      }

      // Update the normal report with final budget (including Labour)
      const newReport = await TaskReports.create({
        ...approvedReport,
        budget: budgetForReport,
      });

      // Prepare budget items to add to Task/Activity (linked with taskReportId)
      const budgetToAdd = budgetForReport.map(item => ({
        ...item,
        taskReportId: newReport._id.toString()
      }));

      let updateData = {};

      if (activityId) {
        const task = await Tasks.findById(taskId);
        const activity = task.activities.id(activityId);
        const existingBudget = activity.budget || [];

        updateData = {
          "activities.$[elem].percentage": Number(percentage),
          "activities.$[elem].status": approvedReport.status,
          "activities.$[elem].budget": [...existingBudget, ...budgetToAdd],
        };
      } else {
        const task = await Tasks.findById(taskId);
        const existingBudget = task.budget || [];

        updateData = {
          percentage: Number(percentage),
          status: approvedReport.status,
          budget: [...existingBudget, ...budgetToAdd],
        };
      }

      await Tasks.findOneAndUpdate(
        { _id: taskId },
        { $set: updateData },
        {
          new: true,
          ...(activityId ? { arrayFilters: [{ "elem._id": activityId }] } : {}),
        },
      );

      // ── Recalculate task percentage from activities ──
      const task = await Tasks.findById(taskId);
      if (task.activities && task.activities.length > 0) {
        const activitiesSum = task.activities.reduce((sum, act) => sum + (act.percentage || 0), 0);
        const taskPercentage = Math.round(activitiesSum / task.activities.length);
        await Tasks.findByIdAndUpdate(taskId, { $set: { percentage: taskPercentage } });
      }

      // ── Recalculate project percentage ──
      const allProjectTasks = await Tasks.find({ projectId: reviewReport.projectId });
      if (allProjectTasks.length > 0) {
        const tasksSum = allProjectTasks.reduce((sum, t) => sum + (t.percentage || 0), 0);
        const projectPercentage = Math.round(tasksSum / allProjectTasks.length);
        await Project_Details.findOneAndUpdate(
          { _id: reviewReport.projectId },
          { $set: { percentage: Number(projectPercentage) } },
          { new: true },
        );
      }

      await TaskReportsReview.findByIdAndDelete(reportId);

      return res.status(200).json({
        message: "Report approved and moved to completed reports",
        action: "approved",
        newReport,
      });
    }
  } catch (error) {
    console.error("Error verifying report:", error);
    res.status(500).json({ message: "Server error", error: error.message });
  }
});
module.exports = router;
