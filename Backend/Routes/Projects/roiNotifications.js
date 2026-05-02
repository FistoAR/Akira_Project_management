const express = require('express');
const router = express.Router();
const {
  Budgetary,
  ReturnOfInvestment,
  Project_Details,
  Employee_details,
  Initiate, 
} = require("../../Models/DB_Collections");


router.get('/', async (req, res) => {
  try {
    const projects = await Project_Details.find({});
    

    const pendingROI = [];
    const updatedROI = [];

    const completedProjects = projects.filter(project => {
      const isComplete = project.percentage === 100;
      return isComplete;
    });


    for (const project of completedProjects) {
            let projectName = `Project ${project._id}`;
      let clientName = 'Unknown Client';
      let companyLogo = null;
      
      try {
        const initiateData = await Initiate.findOne({ clientId: project.clientId });
        if (initiateData) {
          projectName = initiateData.projectName || projectName;
          clientName = initiateData.companyName || clientName;
          companyLogo = initiateData.supplierLogo || null;
        } 
      } catch (err) {
        console.error('Error fetching initiate data:', err);
      }

      let teamHeadName = 'Unknown';
      if (project.employeeID) {
        try {
          const employee = await Employee_details.findOne({ _id: project.employeeID });
          teamHeadName = employee?.employeeName || project.employeeID;
        } catch (err) {
          console.error('Error fetching employee:', err);
          teamHeadName = project.employeeID;
        }
      }

      const roiData = await ReturnOfInvestment.findOne({ projectId: project._id.toString() });

      if (!roiData) {
        const notification = {
          id: `roi_pending_${project._id}`,
          type: 'Projects',
          subType: 'ROI',
          roiSubType: 'Pending',
          projectId: project._id.toString(),
          projectName: projectName, 
          clientName: clientName,
          companyLogo: companyLogo, 
          teamHeadName: teamHeadName,
          projectCompletedDate: project.updatedAt,
          createdAt: project.updatedAt,
          unread: true,
          employeeId: project.employeeID,
          accessGrantedTo: project.accessGrantedTo || [],
          employees: project.employees || [],
        };
        
        pendingROI.push(notification);
      } else {
        const history = roiData.ReturnOfInvestment?.history || [];
        
        if (history.length === 0) continue;

        const sortedHistory = [...history].sort((a, b) => 
          new Date(b.updatedAt || b.createdAt) - new Date(a.updatedAt || a.createdAt)
        );

        const latestHistory = sortedHistory[0];

        const olderHistory = sortedHistory.slice(1);

        let updaterName = teamHeadName;
        if (latestHistory.updatedBy) {
          try {
            const updater = await Employee_details.findOne({ _id: latestHistory.updatedBy });
            updaterName = updater?.employeeName || latestHistory.updatedBy;
          } catch (err) {
            console.error('Error fetching updater:', err);
            updaterName = latestHistory.updatedBy;
          }
        }

        const monthlyROI = calculateMonthlyROI(
          latestHistory.totalBudget,
          latestHistory.roiPeriod
        );

        const profitLoss = calculateProfitLoss(
          latestHistory.plannedCost,
          latestHistory.actualCost
        );

        // ✅ Build the history array for older entries
        const historyArray = [];
        for (const historyItem of olderHistory) {
          let historyUpdaterName = teamHeadName;
          if (historyItem.updatedBy) {
            try {
              const updater = await Employee_details.findOne({ _id: historyItem.updatedBy });
              historyUpdaterName = updater?.employeeName || historyItem.updatedBy;
            } catch (err) {
              historyUpdaterName = historyItem.updatedBy;
            }
          }

          historyArray.push({
            historyId: historyItem._id.toString(),
            updatedBy: historyUpdaterName,
            createdAt: historyItem.createdAt,
            updatedAt: historyItem.updatedAt || historyItem.createdAt,
            totalBudget: parseFloat(historyItem.totalBudget) || 0,
            roiPeriod: parseInt(historyItem.roiPeriod) || 0,
            roiPerMonth: calculateMonthlyROI(historyItem.totalBudget, historyItem.roiPeriod),
            totalPlannedCost: parseFloat(historyItem.plannedCost) || 0,
            totalActualCost: parseFloat(historyItem.actualCost) || 0,
            profitLoss: calculateProfitLoss(historyItem.plannedCost, historyItem.actualCost),
            status: historyItem.status,
            remarks: historyItem.remarks || '',
          });
        }

        // ✅ Create the main notification with latest data + history
        updatedROI.push({
          id: `roi_updated_${project._id}_${latestHistory._id}`,
          type: 'Projects',
          subType: 'ROI',
          roiSubType: 'Updated',
          projectId: project._id.toString(),
          historyId: latestHistory._id.toString(),
          projectName: projectName, // ✅ Now uses actual project name
          clientName: clientName,
          companyLogo: companyLogo, // ✅ Add company logo
          teamHeadName: updaterName,
          projectCompletedDate: project.updatedAt,
          roiSubmittedDate: latestHistory.createdAt,
          createdAt: latestHistory.createdAt,
          updatedAt: latestHistory.updatedAt || latestHistory.createdAt,
          totalBudget: parseFloat(latestHistory.totalBudget) || 0,
          roiPeriod: parseInt(latestHistory.roiPeriod) || 0,
          roiPerMonth: monthlyROI,
          totalPlannedCost: parseFloat(latestHistory.plannedCost) || 0,
          totalActualCost: parseFloat(latestHistory.actualCost) || 0,
          profitLoss: profitLoss,
          costType: roiData.costType || 'INR',
          unread: !latestHistory.notificationFlag,
          employeeId: project.employeeID,
          accessGrantedTo: project.accessGrantedTo || [],
          employees: project.employees || [],
          status: latestHistory.status,
          remarks: latestHistory.remarks || '',
          history: historyArray,
        });

      }
    }


    res.status(200).json({
      success: true,
      data: {
        pending: pendingROI,
        updated: updatedROI,
      },
      counts: {
        pending: pendingROI.length,
        updated: updatedROI.filter(r => r.unread).length,
      }
    });
  } catch (error) {
    console.error('Error fetching ROI notifications:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch ROI notifications',
      error: error.message,
    });
  }
});


router.patch('/mark-read', async (req, res) => {
  try {
    const { projectId, historyId } = req.body;

    if (!projectId || !historyId) {
      return res.status(400).json({
        success: false,
        message: 'projectId and historyId are required',
      });
    }

    const roiData = await ReturnOfInvestment.findOne({ projectId });

    if (!roiData) {
      return res.status(404).json({
        success: false,
        message: 'ROI data not found',
      });
    }

    // Find and update the specific history item
    const historyItem = roiData.ReturnOfInvestment.history.id(historyId);
    
    if (!historyItem) {
      return res.status(404).json({
        success: false,
        message: 'History item not found',
      });
    }

    historyItem.notificationFlag = true;
    await roiData.save();

    res.status(200).json({
      success: true,
      message: 'Notification marked as read',
    });
  } catch (error) {
    console.error('Error marking notification as read:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to mark notification as read',
      error: error.message,
    });
  }
});

// Helper functions
function calculateMonthlyROI(totalBudget, roiPeriod) {
  const budget = parseFloat(totalBudget) || 0;
  const period = parseInt(roiPeriod) || 1;
  return budget / period;
}

function calculateProfitLoss(totalPlannedCost, totalActualCost) {
  const budget = parseFloat(totalPlannedCost) || 0;
  const cost = parseFloat(totalActualCost) || 0;
  return budget - cost;
}

module.exports = router;
