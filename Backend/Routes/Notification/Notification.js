const express = require('express');
const { Employee_details,Initiate,Budgetary,ReturnOfInvestment } = require('../../Models/DB_Collections');

const router = express.Router();

router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const employee = await Employee_details.findById(id).select(
      "-password" 
    );

    if (!employee) {
      return res.status(404).json({ status: false, message: "Employee not found" });
    }

    res.json({ status: true, data: employee });
  } catch (err) {
    res.status(500).json({ status: false, error: err.message });
  }
});

router.get('/client/:clientId', async (req, res) => {
  try {
    const { clientId } = req.params;

    const client = await Initiate.findOne({ clientId, alive: { $ne: 1 } });

    if (!client) {
      return res.status(404).json({ error: 'Client not found' });
    }

    res.status(200).json(client);
    
  } catch (err) {
    console.error('Error fetching client:', err);
    res.status(500).json({ error: 'Server error', details: err.message });
  }
});

router.get('/client/:clientId/costentry/history', async (req, res) => {
  try {
    const { clientId } = req.params;

    // Find client and get only the costEntry.history field
    const client = await Budgetary.findOne(
      { clientId },
      { "costEntry.history": 1, _id: 0 }
    );

    if (!client) {
      return res.status(404).json({ error: 'Client not found' });
    }

    // Extract all cost entry history
    const allHistory = client.costEntry?.history || [];

    res.status(200).json({
      allHistory
    });

  } catch (err) {
    console.error('Error fetching all cost entry history:', err);
    res.status(500).json({
      error: 'Server error',
      details: err.message
    });
  }
});


router.get('/client/:clientId/document/history', async (req, res) => {
  try {
    const { clientId } = req.params;

    // Find client and get only the costEntry.history field
    const client = await Budgetary.findOne(
      { clientId }
    );

    if (!client) {
      return res.status(404).json({ error: 'Client not found' });
    }

    // Extract all cost entry history
    const allDocuments = client.documents || [];

    res.status(200).json({
      allDocuments
    });

  } catch (err) {
    console.error('Error fetching all document history:', err);
    res.status(500).json({
      error: 'Server error',
      details: err.message
    });
  }
});

router.get('/:projectId/ROI/history', async (req, res) => {
  try {
    const { projectId } = req.params;

    // Find client and get only the costEntry.history field
    const client = await ReturnOfInvestment.findOne(
      { projectId }
    );

    if (!client) {
      return res.status(404).json({ error: 'Client not found' });
    }

    // Extract all cost entry history
    const data = client.ReturnOfInvestment || [];

    res.status(200).json({
      data
    });

  } catch (err) {
    console.error('Error fetching all document history:', err);
    res.status(500).json({
      error: 'Server error',
      details: err.message
    });
  }
});

module.exports = router;