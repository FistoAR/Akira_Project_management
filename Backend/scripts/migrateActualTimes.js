const mongoose = require("mongoose");
const { TaskReports, TaskReportsReview, DayReport, Tasks } = require("../Models/DB_Collections");
require("dotenv").config();

const migrate = async () => {
  try {
    const mongoURI = process.env.MONGO_URI || "mongodb://localhost:27017/project_management";
    await mongoose.connect(mongoURI);
    console.log("Connected to MongoDB...");

    const collections = [
      { model: TaskReports, name: "TaskReports" },
      { model: TaskReportsReview, name: "TaskReportsReview" }
    ];

    for (const { model, name } of collections) {
      console.log(`\n--- Processing ${name} ---`);
      
      const reports = await model.find({}).lean();
      console.log(`Checking ${reports.length} total reports in ${name}`);

      let updateCount = 0;

      for (const report of reports) {
        let actualEndDate = report.actualEndDate || "";
        let actualEndTime = report.actualEndTime || "";
        let actualStartDate = report.actualStartDate || "";
        let actualStartTime = report.actualStartTime || "";

        // Determine if this report needs a fix
        const needsEndFix = !actualEndDate || actualEndDate === "" || !actualEndTime || actualEndTime === "";
        const needsStartFix = !actualStartDate || actualStartDate === "" || !actualStartTime || actualStartTime === "" || actualStartTime === "00:00";

        if (needsEndFix || needsStartFix) {
          const reportCreated = new Date(report.createdAt);
          const reportDateStr = reportCreated.toISOString().split("T")[0];

          // 1. Fix End Time
          if (needsEndFix) {
            actualEndDate = reportDateStr;
            actualEndTime = reportCreated.toTimeString().split(" ")[0].substring(0, 5);
          }

          // 2. Fix Start Time
          if (needsStartFix) {
            const startOfDay = new Date(reportDateStr + "T00:00:00Z");
            const endOfDay = new Date(reportDateStr + "T23:59:59Z");

            const dayReportMatch = await DayReport.findOne({
              taskId: report.taskId,
              activityId: report.activityId || null,
              employeeID: report.employeeID,
              createdAt: { $gte: startOfDay, $lte: endOfDay }
            }).sort({ createdAt: 1 }).lean();

            if (dayReportMatch) {
              const drc = new Date(dayReportMatch.createdAt);
              actualStartDate = drc.toISOString().split("T")[0];
              actualStartTime = drc.toTimeString().split(" ")[0].substring(0, 5);
            } else {
              const task = await Tasks.findById(report.taskId).lean();
              let schedStart = "";
              let schedTime = "";

              if (task) {
                if (report.activityId) {
                  const activity = (task.activities || []).find(a => a._id && a._id.toString() === report.activityId.toString());
                  if (activity) {
                    schedStart = activity.startDate;
                    schedTime = activity.startTime;
                  }
                } else {
                  schedStart = task.startDate;
                  schedTime = task.startTime;
                }
              }

              if (schedStart && schedStart !== "" && schedTime && schedTime !== "" && schedTime !== "00:00") {
                actualStartDate = schedStart;
                actualStartTime = schedTime;
              } else {
                actualStartDate = reportDateStr;
                actualStartTime = "09:30";
              }
            }
          }

          // FINAL CHECK: If it somehow still ended up with 00:00, force 09:30
          if (actualStartTime === "00:00") {
            actualStartTime = "09:30";
          }

          await model.findByIdAndUpdate(report._id, {
            $set: {
              actualStartDate,
              actualStartTime,
              actualEndDate,
              actualEndTime
            }
          });
          updateCount++;
        }
      }
      console.log(`Updated ${updateCount} reports in ${name}`);
    }

    console.log("\nMigration completed successfully.");
    process.exit(0);
  } catch (error) {
    console.error("Migration failed:", error);
    process.exit(1);
  }
};

migrate();
