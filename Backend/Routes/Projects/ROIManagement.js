const express = require("express");
const router = express.Router();
const {
  Budgetary,
  Tasks,
  TaskReports,
  ReturnOfInvestment,
  Employee_details,
  Initiate,
  Project_Details,
} = require("../../Models/DB_Collections");

router.get("/", async (req, res) => {
  try {
    const { status, projectId, employeeId, page = 1, limit = 0 } = req.query;

    const filter = {};
    if (projectId) filter.projectId = projectId;
    if (employeeId) filter.employeeId = employeeId;

    let q = ReturnOfInvestment.find(filter).lean();

    const numLimit = Number(limit) || 0;
    const numPage = Math.max(1, Number(page) || 1);
    if (numLimit > 0) {
      q = q.skip((numPage - 1) * numLimit).limit(numLimit);
    }

    const records = await q;

    if (status) {
      const filtered = records
        .map((r) => {
          const history =
            r.ReturnOfInvestment && Array.isArray(r.ReturnOfInvestment.history)
              ? r.ReturnOfInvestment.history.filter((h) => h.status === status)
              : [];
          if (history.length > 0) {
            return {
              ...r,
              ReturnOfInvestment: {
                ...r.ReturnOfInvestment,
                history,
              },
            };
          }
          return null;
        })
        .filter(Boolean);

      return res.json({ success: true, data: filtered });
    }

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


router.get("/:projectId", async (req, res) => {
  try {
    const { projectId } = req.params;

    const project = await Project_Details.findById(projectId);

    if (!project) {
      return res.status(404).json({
        success: false,
        message: "Project not found",
      });
    }

    const clientId = project.clientId;
    const budgetSum = await Budgetary.aggregate([
      { $match: { clientId: clientId } },
      { $unwind: "$costEntry.finalized.items" },
      {
        $group: {
          _id: "$clientId",
          totalBudget: {
            $sum: {
              $convert: {
                input: "$costEntry.finalized.items.amount",
                to: "double",
                onError: 0,
                onNull: 0
              }
            }

          }
        }
      }
    ]);

    const calculatedTotalBudget = budgetSum[0]?.totalBudget || 0; // Budget 1

    const taskBudgetAgg = await Tasks.aggregate([
      { $match: { projectId } },
      {
        $project: {
          taskBudget: {
            $sum: {
              $map: {
                input: "$budget",
                as: "b",
                in: { $ifNull: ["$$b.cost", 0] }
              }
            }
          },
          activitiesBudget: {
            $sum: {
              $map: {
                input: "$activities",
                as: "act",
                in: {
                  $sum: {
                    $map: {
                      input: "$$act.budget",
                      as: "b",
                      in: { $ifNull: ["$$b.cost", 0] }
                    }
                  }
                }
              }
            }
          }
        }
      },
      {
        $group: {
          _id: "$projectId",
          totalTaskBudget: {
            $sum: { $add: ["$taskBudget", "$activitiesBudget"] }
          }
        }
      }
    ]);

    const totalTaskActivityBudget = taskBudgetAgg[0]?.totalTaskBudget || 0; // Budget 2

    const taskReportBudgetAgg = await TaskReports.aggregate([
      {
        $match: {
          projectId: projectId,
          percentage: 100,
          status: "Completed"
        }
      },
      { $sort: { createdAt: -1 } },
      {
        $group: {
          _id: {
            taskId: "$taskId",
            activityId: "$activityId"
          },
          latestBudget: {
            $sum: {
              $map: {
                input: "$budget",
                as: "b",
                in: { $ifNull: ["$$b.cost", 0] }
              }
            }
          },
          latestRecord: { $first: "$$ROOT" }
        }
      },
      {
        $group: {
          _id: null,
          totalReportedBudget: {
            $sum: { $toDouble: "$latestBudget" }
          },
          records: { $push: "$latestRecord" }
        }
      }
    ]);

    const totalReportedBudget = taskReportBudgetAgg[0]?.totalReportedBudget || 0; // Budget 3
    const sumTotalBudget = calculatedTotalBudget + totalTaskActivityBudget + totalReportedBudget; // Budget 4

    const roiData = await ReturnOfInvestment.findOne({ projectId });

    if (!roiData) {
      return res.json({
        success: true,
        data: {
          initialBudget: calculatedTotalBudget.toFixed(2),
          totalTaskActivityBudget: totalTaskActivityBudget.toFixed(2),
          totalReportedBudget: totalReportedBudget.toFixed(2),
          calculatedTotalBudget: sumTotalBudget.toFixed(2),
          projectId: projectId,
          costType: "INR",
          ReturnOfInvestment: {
            finalized: {
              initialBudget: calculatedTotalBudget.toFixed(2),
              totalBudget: sumTotalBudget.toFixed(2),
              roiPeriod: "",
              plannedCost: totalTaskActivityBudget.toFixed(2),
              actualCost: totalReportedBudget.toFixed(2),
              actualRoi: [],
              finalizedAt: "",
              finalizedBy: "",
              historyId: ""
            },
            history: []
          },
        },
        message: "No ROI data found for this project",
      });
    }

    const responseData = roiData.toObject();
    responseData.initialBudget = calculatedTotalBudget.toFixed(2);
    responseData.totalTaskActivityBudget = totalTaskActivityBudget.toFixed(2);
    responseData.totalReportedBudget = totalReportedBudget.toFixed(2);
    responseData.calculatedTotalBudget = sumTotalBudget.toFixed(2);

    res.json({
      success: true,
      data: responseData,
    });
  } catch (error) {
    console.error("Error fetching ROI data:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch ROI data",
      error: error.message,
    });
  }
});



router.post("/bulk", async (req, res) => {
  try {
    const { employeeIds } = req.body;

    const employees = await Employee_details.find({
      _id: { $in: employeeIds },
    }).select("_id employeeName profile");

    res.json({
      success: true,
      data: employees,
    });
  } catch (error) {
    console.error("Error fetching employees:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch employee details",
    });
  }
});

router.post("/", async (req, res) => {
  try {
    const {
      projectId,
      employeeId,
      initialBudget,
      totalBudget,
      roiPeriod,
      plannedCost,
      actualCost,
      remarks,
      selectedCurrency,
    } = req.body;

    if (!projectId) {
      return res.status(400).json({
        success: false,
        message: "Project ID is required",
      });
    }

    if (!totalBudget || !roiPeriod) {
      return res.status(400).json({
        success: false,
        message: "Total Budget and ROI Period are required",
      });
    }

    let roiRecord = await ReturnOfInvestment.findOne({ projectId });

    if (roiRecord) {
      const latestFinalized = roiRecord.ReturnOfInvestment.finalized;
      const isDuplicate =
        (latestFinalized.initialBudget || "0.00") === (initialBudget || "0.00") &&
        latestFinalized.totalBudget === totalBudget &&
        latestFinalized.roiPeriod === roiPeriod &&
        (latestFinalized.plannedCost || "0.00") === (plannedCost || "0.00") &&
        (latestFinalized.actualCost || "0.00") === (actualCost || "0.00") &&
        (roiRecord.costType || "INR") === (selectedCurrency || "INR");

      if (isDuplicate) {
        return res.status(400).json({
          success: false,
          message: "ROI data has already been submitted. Please update the values before submitting again.",
        });
      }
    }


    // Create new history entry
    const newHistoryEntry = {
      initialBudget: initialBudget || "0.00",
      totalBudget,
      roiPeriod,
      plannedCost: plannedCost || "0.00",
      actualCost: actualCost || "0.00",
      status: "accepted", // submission is final
      updatedAt: "",
      updatedBy: "",
      remarks: remarks || "",
      createdAt: new Date(),
      createdBy: employeeId,
      notificationFlag: false,
    };

    if (!roiRecord) {
      // Create new ROI record
      roiRecord = new ReturnOfInvestment({
        projectId,
        employeeId,
        costType: selectedCurrency || "INR",
        ReturnOfInvestment: {
          finalized: {
            initialBudget: initialBudget || "0.00",
            totalBudget,
            roiPeriod,
            plannedCost: plannedCost || "0.00",
            actualCost: actualCost || "0.00",
            finalizedAt: new Date().toISOString(),
            finalizedBy: employeeId,
            historyId: newHistoryEntry._id,
          },
          history: [newHistoryEntry],
        },
      });
    } else {
      // Update existing record
      roiRecord.costType = selectedCurrency || roiRecord.costType;

      // Push to history
      roiRecord.ReturnOfInvestment.history.push(newHistoryEntry);

      // Update finalized ROI
      roiRecord.ReturnOfInvestment.finalized = {
        initialBudget: initialBudget || "0.00",
        totalBudget,
        roiPeriod,
        plannedCost: plannedCost || "0.00",
        actualCost: actualCost || "0.00",
        finalizedAt: new Date().toISOString(),
        finalizedBy: employeeId,
        historyId: newHistoryEntry._id,
      };
    }

    // Save record
    await roiRecord.save();

    return res.json({
      success: true,
      message: "ROI submitted successfully",
      data: roiRecord,
    });
  } catch (error) {
    console.error("Error submitting ROI request:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to submit ROI request",
      error: error.message,
    });
  }
});

router.patch("/status", async (req, res) => {
  try {
    const io = req.app.get("io");
    const {
      projectId,
      status,
      adminId,
      adminRemarks,
      historyId,
      historyIndex,
      notificationFlag,
      updatedBy,
      updatedAt,
    } = req.body;

    if (!projectId || !status) {
      return res.status(400).json({
        success: false,
        message: "projectId and status are required",
      });
    }

    if (!["accepted", "denied", "requested"].includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid status. Must be "accepted", "denied", or "requested"',
      });
    }

    const isFlagOnlyUpdate = status === "requested";
    const adminUserId = adminId || updatedBy;

    if (
      isFlagOnlyUpdate &&
      notificationFlag &&
      Array.isArray(notificationFlag)
    ) {
      let foundIndex = historyIndex;
      if (typeof foundIndex !== "number" || foundIndex < 0) {
        if (historyId) {
          const tempDoc = await ReturnOfInvestment.findOne({ projectId });
          if (tempDoc) {
            foundIndex = tempDoc.ReturnOfInvestment.history.findIndex(
              (h) => h._id.toString() === historyId
            );
          }
        }
      }

      if (typeof foundIndex !== "number" || foundIndex < 0) {
        return res.status(400).json({
          success: false,
          message: "Invalid history reference",
        });
      }

      for (const { employeeId, flag } of notificationFlag) {
        const updateExisting = await ReturnOfInvestment.updateOne(
          {
            projectId,
            [`ReturnOfInvestment.history.${foundIndex}.notificationFlag.employeeId`]:
              employeeId,
          },
          {
            $set: {
              [`ReturnOfInvestment.history.${foundIndex}.notificationFlag.$.flag`]:
                flag,
            },
          }
        );

        if (updateExisting.modifiedCount === 0) {
          await ReturnOfInvestment.updateOne(
            { projectId },
            {
              $push: {
                [`ReturnOfInvestment.history.${foundIndex}.notificationFlag`]: {
                  employeeId,
                  flag,
                },
              },
            }
          );
        }
      }

      return res.status(200).json({
        success: true,
        message: "ROI notification flags updated successfully",
      });
    }

    // --- 🔧 FULL STATUS UPDATE (Accept / Deny) w/ RETRY LOGIC ---
    let retries = 3;
    let lastError = null;

    while (retries > 0) {
      try {
        const roiRecord = await ReturnOfInvestment.findOne({ projectId });
        if (!roiRecord) {
          return res.status(404).json({
            success: false,
            message: "ROI record not found",
          });
        }

        const historyList = roiRecord.ReturnOfInvestment.history;
        if (!historyList || historyList.length === 0) {
          return res.status(404).json({
            success: false,
            message: "No ROI history entries found",
          });
        }

        // --- Identify which history entry to update ---
        let historyEntry = null;
        let indexToUpdate = -1;

        if (historyId) {
          indexToUpdate = historyList.findIndex(
            (entry) => entry._id.toString() === historyId
          );
        }
        if (indexToUpdate === -1 && typeof historyIndex === "number") {
          indexToUpdate = historyIndex;
        }

        if (indexToUpdate === -1 || !historyList[indexToUpdate]) {
          return res.status(400).json({
            success: false,
            message: "Invalid history reference (historyId or historyIndex).",
          });
        }

        historyEntry = historyList[indexToUpdate];

        // --- ✅ ADDED THIS BLOCK to find accessGrantedTo ---
        let accessGrantedTo = [];
        let ownerEmployeeId = roiRecord.employeeId; // Default to record owner
        try {
          // 1. Find the project to get its clientId
          const project = await Project_Details.findById(projectId).select(
            "clientId"
          );
          const clientId = project?.clientId;

          // 2. If clientId is found, find the Initiate data
          if (clientId) {
            const initiateData = await Initiate.findOne({ clientId }).select(
              "accessGrantedTo employeeID"
            );
            if (initiateData) {
              accessGrantedTo = initiateData.accessGrantedTo || [];
              ownerEmployeeId = initiateData.employeeID || roiRecord.employeeId; // Get correct owner
            }
          }
        } catch (err) {
          console.error("Error fetching accessGrantedTo for ROI PATCH:", err);
        }
        // --- END OF ADDED BLOCK ---

        // --- Update history entry ---
        historyEntry.status = status; // 'accepted' or 'denied'

        // ✅ FIXED: Check for undefined to allow empty strings
        if (adminRemarks !== undefined) historyEntry.remarks = adminRemarks;
        if (adminUserId) historyEntry.updatedBy = adminUserId;

        historyEntry.updatedAt = updatedAt || new Date().toISOString();

        // --- Merge notificationFlag array ---
        if (notificationFlag && Array.isArray(notificationFlag)) {
          if (!Array.isArray(historyEntry.notificationFlag)) {
            historyEntry.notificationFlag = [];
          }
          notificationFlag.forEach(({ employeeId, flag }) => {
            const existing = historyEntry.notificationFlag.find(
              (n) => n && n.employeeId === employeeId
            );
            if (existing) {
              existing.flag = flag;
            } else {
              historyEntry.notificationFlag.push({ employeeId, flag });
            }
          });
        }

        // Mark as modified since it's a nested array
        roiRecord.markModified("ReturnOfInvestment.history");

        // --- Handle accepted status (finalization) ---
        if (status === "accepted") {
          const finalized = roiRecord.ReturnOfInvestment.finalized;

          if (finalized && finalized.totalBudget) {
            finalized.initialBudget = historyEntry.initialBudget || "0.00";
            finalized.totalBudget = historyEntry.totalBudget;
            finalized.roiPeriod = historyEntry.roiPeriod;
            finalized.finalizedAt = new Date().toISOString();
            finalized.finalizedBy = adminUserId;
            finalized.historyId = historyEntry._id;
          } else {
            roiRecord.ReturnOfInvestment.finalized = {
              initialBudget: historyEntry.initialBudget || "0.00",
              totalBudget: historyEntry.totalBudget,
              roiPeriod: historyEntry.roiPeriod,
              actualRoi: [],
              finalizedAt: new Date().toISOString(),
              finalizedBy: adminUserId,
              historyId: historyEntry._id,
            };
          }
        }

        if (status === "denied") {
          const finalized = roiRecord.ReturnOfInvestment.finalized;
          if (
            finalized &&
            finalized.historyId &&
            finalized.historyId.toString() === historyEntry._id.toString()
          ) {
            roiRecord.ReturnOfInvestment.finalized = null;
          }
        }

        await roiRecord.save();

        if (notificationFlag && Array.isArray(notificationFlag)) {
          try {
            const usersToNotify = notificationFlag.filter(
              (n) => n.flag === true
            );

            if (usersToNotify.length > 0) {
              const payload = {
                id: `roi_${projectId}_${indexToUpdate}`,
                historyIndex: indexToUpdate,
                type: "Projects",
                subType: "ROI",
                status,
                activitySubType:
                  status === "accepted" ? "Approved" : "Rejected",
                budgetarySubType:
                  status === "accepted" ? "Approved" : "Rejected",
                createdAt: historyEntry.createdAt,
                updatedAt: historyEntry.updatedAt,
                projectId,
                employeeId: ownerEmployeeId,
                historyId: historyEntry._id,
                unread: true,
                totalBudget: historyEntry.totalBudget,
                roiPeriod: historyEntry.roiPeriod,
                remarks: historyEntry.remarks,
                notificationFlag: historyEntry.notificationFlag,
                accessGrantedTo: accessGrantedTo,
              };

              usersToNotify.forEach((userFlag) => {
                io.to(userFlag.employeeId).emit("new_notification", payload);
              });
            }
          } catch (err) {
            console.error("Socket emit error (PATCH /status ROI):", err);
          }
        }

        return res.status(200).json({
          success: true,
          message: `ROI ${status} successfully`,
          updatedHistory: historyEntry,
          finalized: roiRecord.ReturnOfInvestment.finalized,
        });
      } catch (err) {
        lastError = err;
        if (err.name === "VersionError" && retries > 1) {
          retries--;
          await new Promise((resolve) => setTimeout(resolve, 100));
          continue;
        }
        throw err;
      }
    }

    throw lastError;
  } catch (error) {
    console.error("Error updating ROI status:", error);
    res.status(500).json({
      success: false,
      message: "Failed to update ROI status",
      error: error.message,
    });
  }
});

router.get("/admin/all", async (req, res) => {
  try {
    const { status } = req.query;
    const roiRecords = await ReturnOfInvestment.find({});

    if (!status) {
      return res.json({ success: true, data: roiRecords });
    }

    const filtered = roiRecords
      .map((record) => {
        const filteredHistory = record.ReturnOfInvestment.history.filter(
          (h) => h.status === status
        );
        if (filteredHistory.length > 0) {
          return {
            ...record.toObject(),
            ReturnOfInvestment: {
              ...record.ReturnOfInvestment,
              history: filteredHistory,
            },
          };
        }
        return null;
      })
      .filter(Boolean);

    res.json({ success: true, data: filtered });
  } catch (error) {
    console.error("Error fetching all ROI data:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch ROI data",
      error: error.message,
    });
  }
});

router.delete("/:projectId/history/:historyId", async (req, res) => {
  try {
    const { projectId, historyId } = req.params;

    const roiRecord = await ReturnOfInvestment.findOne({ projectId });

    if (!roiRecord) {
      return res.status(404).json({
        success: false,
        message: "ROI record not found",
      });
    }

    const historyEntry = roiRecord.ReturnOfInvestment.history.id(historyId);

    if (!historyEntry) {
      return res.status(404).json({
        success: false,
        message: "History entry not found",
      });
    }

    if (historyEntry.status !== "requested") {
      return res.status(400).json({
        success: false,
        message: "Only pending requests can be deleted",
      });
    }

    roiRecord.ReturnOfInvestment.history.pull(historyId);
    await roiRecord.save();

    res.json({
      success: true,
      message: "History entry deleted successfully",
      data: roiRecord,
    });
  } catch (error) {
    console.error("Error deleting history entry:", error);
    res.status(500).json({
      success: false,
      message: "Failed to delete history entry",
      error: error.message,
    });
  }
});

module.exports = router;
