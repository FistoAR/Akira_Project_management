const express = require('express');
const router = express.Router();
const {
  ReturnOfInvestment,
  Project_Details,
  Employee_details,
  Initiate, 
} = require("../../Models/DB_Collections");


router.get('/', async (req, res) => {
  try {
    const { userId, role } = req.query; // Pass the current user's ID and role
    const projects = await Project_Details.find({});
    const now = new Date();
    const currentMonth = now.toLocaleString('default', { month: 'long', year: 'numeric' });
    
    const pendingROI = [];
    const updatedROI = [];
    const missedROI = [];

    for (const project of projects) {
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
          teamHeadName = project.employeeID;
        }
      }

      const roiData = await ReturnOfInvestment.findOne({ projectId: project._id.toString() });

      const notificationBase = {
        projectId: project._id.toString(),
        projectName: projectName,
        clientName: clientName,
        companyLogo: companyLogo,
        teamHeadName: teamHeadName,
        employeeId: project.employeeID, // Crucial for access check
        accessGrantedTo: project.accessGrantedTo || [], // Crucial for access check
        type: 'Projects',
        subType: 'ROI',
        unread: true,
      };

      // 1) Project completed > 1 day with no ROI
      if (project.percentage === 100 && !roiData) {
        const completedAt = new Date(project.updatedAt || project.createdAt);
        const diffDays = Math.floor((now - completedAt) / (1000 * 60 * 60 * 24));
        
        if (diffDays >= 1) {
          pendingROI.push({
            ...notificationBase,
            id: `roi_pending_${project._id}`,
            roiSubType: 'Pending',
            projectCompletedDate: project.updatedAt,
            message: 'ROI not updated (1+ days since completion)',
            createdAt: project.updatedAt,
          });
        }
      }

      if (roiData) {
        // 2) Updated returns
        const latestReturn = roiData.monthlyReturns.length > 0 
          ? roiData.monthlyReturns[roiData.monthlyReturns.length - 1] 
          : null;

        if (latestReturn) {
          const isUnread = userId ? !latestReturn.readBy.includes(userId) : true;
          updatedROI.push({
            ...notificationBase,
            id: `roi_updated_${project._id}_${latestReturn._id}`,
            roiSubType: 'Updated',
            roiSubmittedDate: latestReturn.createdAt,
            amount: latestReturn.amount,
            month: latestReturn.month,
            returnId: latestReturn._id,
            unread: isUnread,
            createdAt: latestReturn.createdAt,
          });
        }

        // 3) Missed months
        const hasCurrentMonthEntry = roiData.monthlyReturns.some(r => r.month === currentMonth);
        if (!hasCurrentMonthEntry) {
          missedROI.push({
            ...notificationBase,
            id: `roi_missed_${project._id}_${currentMonth}`,
            roiSubType: 'Missed',
            message: `ROI not entered for ${currentMonth}`,
            month: currentMonth,
            createdAt: now,
          });
        }
      }
    }

    res.status(200).json({
      success: true,
      data: { pending: pendingROI, updated: updatedROI, missed: missedROI },
      counts: {
        pending: pendingROI.length,
        updated: updatedROI.filter(r => r.unread).length,
        missed: missedROI.length,
        totalUnread: pendingROI.length + updatedROI.filter(r => r.unread).length + missedROI.length
      }
    });
  } catch (error) {
    console.error('Error fetching ROI notifications:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch ROI notifications', error: error.message });
  }
});


router.patch('/mark-read', async (req, res) => {
  try {
    const { projectId, returnId, userId } = req.body;

    if (!projectId || !userId) {
      return res.status(400).json({ success: false, message: 'projectId and userId are required' });
    }

    const roiData = await ReturnOfInvestment.findOne({ projectId });
    if (!roiData) return res.status(404).json({ success: false, message: 'ROI data not found' });

    if (returnId) {
      // Mark specific monthly return as read
      const monthlyReturn = roiData.monthlyReturns.id(returnId);
      if (monthlyReturn && !monthlyReturn.readBy.includes(userId)) {
        monthlyReturn.readBy.push(userId);
      }
    } else {
      // Mark general ROI alert as read
      if (!roiData.roiNotUpdatedReadBy.includes(userId)) {
        roiData.roiNotUpdatedReadBy.push(userId);
      }
    }

    await roiData.save();
    res.status(200).json({ success: true, message: 'Notification marked as read' });
  } catch (error) {
    console.error('Error marking notification as read:', error);
    res.status(500).json({ success: false, message: 'Failed to mark notification as read', error: error.message });
  }
});

module.exports = router;
