const express = require('express');
const router = express.Router();
const { Initiate, Employee_details } = require('../../Models/DB_Collections');


router.get('/team-heads', async (req, res) => {
  try {
    const teamHeads = await Employee_details.find(
      { role: 'Admin', workingStatus: 'Active' },
      { employeeName: 1, _id: 1, profile: 1, department: 1 }
    ).sort({ employeeName: 1 });
    
    res.json({
      success: true,
      data: teamHeads
    });
  } catch (error) {
    console.error('Error fetching team heads:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Failed to fetch team heads' 
    });
  }
});

router.get('/client-access/:clientId', async (req, res) => {
  try {
    const { clientId } = req.params;
    
    const client = await Initiate.findOne({ clientId });
    if (!client) {
      return res.status(404).json({ 
        success: false, 
        error: 'Client not found' 
      });
    }
    
    const creator = await Employee_details.findById(client.employeeID, {
      employeeName: 1, _id: 1, profile: 1, department: 1
    });
    
    const accessedEmployeeIds = client.accessGrantedTo.map(access => access.employeeId);
    const employeeDetails = await Employee_details.find(
      { _id: { $in: accessedEmployeeIds } },
      { employeeName: 1, _id: 1, profile: 1, department: 1 }
    );
    
    const accessWithDetails = client.accessGrantedTo.map(access => {
      const employee = employeeDetails.find(emp => emp._id.toString() === access.employeeId);
      return {
        employeeId: access.employeeId,
        grantedAt: access.grantedAt,
        employeeDetails: employee
      };
    });
    
    res.json({
      success: true,
      data: {
        creator,
        accessGrantedTo: accessWithDetails
      }
    });
  } catch (error) {
    console.error('Error fetching client access:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Failed to fetch client access' 
    });
  }
});

router.post('/grant-access/:clientId', async (req, res) => {
  try {
    const { clientId } = req.params;
    const { employeeId, currentUserId } = req.body;
    
    const client = await Initiate.findOne({ clientId });
    if (!client) {
      return res.status(404).json({ 
        success: false, 
        error: 'Client not found' 
      });
    }
    
    if (client.employeeID !== currentUserId) {
      return res.status(403).json({ 
        success: false, 
        error: 'Only the creator can grant access' 
      });
    }
    
    const existingAccess = client.accessGrantedTo.find(
      access => access.employeeId === employeeId
    );
    
    if (existingAccess) {
      return res.status(400).json({ 
        success: false, 
        error: 'Access already granted to this employee' 
      });
    }
    
    const result = await Initiate.updateOne(
      { clientId },
      {
        $push: {
          accessGrantedTo: {
            employeeId,
            grantedAt: new Date()
          }
        }
      }
    );
    
    if (result.modifiedCount > 0) {
      res.json({ 
        success: true, 
        message: 'Access granted successfully' 
      });
    } else {
      res.status(400).json({ 
        success: false, 
        error: 'Failed to grant access' 
      });
    }
  } catch (error) {
    console.error('Error granting access:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Failed to grant access' 
    });
  }
});

router.post('/revoke-access/:clientId', async (req, res) => {
  try {
    const { clientId } = req.params;
    const { employeeId, currentUserId } = req.body;
    
    const client = await Initiate.findOne({ clientId });
    if (!client) {
      return res.status(404).json({ 
        success: false, 
        error: 'Client not found' 
      });
    }
    
    if (client.employeeID !== currentUserId) {
      return res.status(403).json({ 
        success: false, 
        error: 'Only the creator can revoke access' 
      });
    }
    
    const result = await Initiate.updateOne(
      { clientId },
      {
        $pull: {
          accessGrantedTo: { employeeId }
        }
      }
    );
    
    if (result.modifiedCount > 0) {
      res.json({ 
        success: true, 
        message: 'Access revoked successfully' 
      });
    } else {
      res.status(400).json({ 
        success: false, 
        error: 'Failed to revoke access or access not found' 
      });
    }
  } catch (error) {
    console.error('Error revoking access:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Failed to revoke access' 
    });
  }
});

router.post('/transfer-ownership/:clientId', async (req, res) => {
  try {
    const { clientId } = req.params;
    const { newOwnerId, currentUserId } = req.body;
    
    const client = await Initiate.findOne({ clientId });
    if (!client) {
      return res.status(404).json({ 
        success: false, 
        error: 'Client not found' 
      });
    }
    
    if (client.employeeID !== currentUserId) {
      return res.status(403).json({ 
        success: false, 
        error: 'Only the creator can transfer ownership' 
      });
    }
    
    const newOwner = await Employee_details.findById(newOwnerId);
    if (!newOwner) {
      return res.status(404).json({ 
        success: false, 
        error: 'New owner not found' 
      });
    }
    
    const result = await Initiate.updateOne(
      { clientId },
      {
        $set: { employeeID: newOwnerId },
        $pull: { accessGrantedTo: { employeeId: newOwnerId } }
      }
    );
    
    if (result.modifiedCount > 0) {
      res.json({ 
        success: true, 
        message: 'Ownership transferred successfully' 
      });
    } else {
      res.status(400).json({ 
        success: false, 
        error: 'Failed to transfer ownership' 
      });
    }
  } catch (error) {
    console.error('Error transferring ownership:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Failed to transfer ownership' 
    });
  }
});

module.exports = router;