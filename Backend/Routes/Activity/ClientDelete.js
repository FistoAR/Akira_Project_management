const express = require("express");
const fs = require("fs");
const path = require("path");
const { Initiate, ContactPersons, OnTrack, Budgetary, Outcome, Project_Details, Tasks, TaskReports, DayReport, TaskReportsReview, TaskCommunicate, Resources, ReturnOfInvestment    } = require('../../Models/DB_Collections');

const router = express.Router();

const deleteFile = (filePath) => {
  if (!filePath) return;
  
  const absPath = path.join(process.cwd(), filePath);
  
  fs.unlink(absPath, (err) => {
    if (err) console.warn("File not found or already deleted:", absPath);
    else console.log("Deleted file:", absPath);
  });
};

const deleteDocumentFiles = (documentType) => {
  if (!documentType) return;
  
  if (documentType.finalized?.path) {
    deleteFile(documentType.finalized.path);
  }
  
  if (documentType.history && Array.isArray(documentType.history)) {
    documentType.history.forEach((doc) => {
      if (doc.path) {
        deleteFile(doc.path);
      }
    });
  }
};

// SOFT DELETE - Set alive=1, hide from UI but keep in database
router.post("/soft-delete/:clientId", async (req, res) => {
  const { clientId } = req.params;

  try {
    await Initiate.updateOne(
      { clientId },
      { alive: 1 }
    );

    // Also mark all associated projects as inactive
    await Project_Details.updateMany(
      { clientId },
      { alive: 1 }
    );

    res.json({
      success: true,
      message: `Client ${clientId} and all associated projects marked as inactive (soft delete)`
    });
  } catch (err) {
    console.error("Soft delete failed:", err);
    res.status(500).json({
      success: false,
      error: err.message
    });
  }
});

// HARD DELETE - Permanently delete records from database
router.post("/hard-delete/:clientId", async (req, res) => {
  const { clientId } = req.params;
  const { projectName, confirmationText } = req.body;

  try {
    // Get the initiate document to verify project name and get actual projectName
    const initiateDoc = await Initiate.findOne({ clientId });
    
    if (!initiateDoc) {
      return res.status(404).json({
        success: false,
        error: "Client not found"
      });
    }

    // Verify confirmation text matches project name
    if (confirmationText !== initiateDoc.projectName) {
      return res.status(400).json({
        success: false,
        error: "Project name does not match. Please type the exact project name to confirm deletion."
      });
    }

    // Delete all associated files
    if (initiateDoc?.supplierLogo) {
      deleteFile(initiateDoc.supplierLogo);
    }
    await Initiate.deleteOne({ clientId });

    await ContactPersons.deleteMany({ clientId });

    const onTrackDocs = await OnTrack.find({ clientId });
    onTrackDocs.forEach((doc) => {
      if (doc.proposalDocument && Array.isArray(doc.proposalDocument)) {
        doc.proposalDocument.forEach((proposal) => {
          if (proposal.path) {
            deleteFile(proposal.path);
          }
        });
      }
    });
    await OnTrack.deleteMany({ clientId });

    const budgetaryDocs = await Budgetary.find({ clientId });
    budgetaryDocs.forEach((doc) => {
      if (doc.documents) {
        deleteDocumentFiles(doc.documents.po);
        deleteDocumentFiles(doc.documents.invoice);
        deleteDocumentFiles(doc.documents.quotation);
      }
    });
    await Budgetary.deleteMany({ clientId });

    const outcomeDocs = await Outcome.find({ clientId });
    outcomeDocs.forEach((doc) => {
      if (doc.uploadedFiles && Array.isArray(doc.uploadedFiles)) {
        doc.uploadedFiles.forEach((file) => {
          if (file.path) {
            deleteFile(file.path);
          }
        });
      }
    });
    await Outcome.deleteMany({ clientId });

    // Delete all associated projects and their tasks
    const projectsToDelete = await Project_Details.find({ clientId });
    const projectIds = projectsToDelete.map(p => p._id);
    
    await Project_Details.deleteMany({ clientId });
    await Tasks.deleteMany({ projectId: { $in: projectIds } });
    await TaskReports.deleteMany({ projectId: { $in: projectIds } });
    await DayReport.deleteMany({ projectId: { $in: projectIds } });
    await TaskReportsReview.deleteMany({ projectId: { $in: projectIds } });
    await TaskCommunicate.deleteMany({ projectId: { $in: projectIds } });
    await Resources.deleteMany({ projectId: { $in: projectIds } });
    await ReturnOfInvestment.deleteMany({ projectId: { $in: projectIds } });


    res.json({
      success: true,
      message: `Client ${clientId} and all associated data permanently deleted`
    });
  } catch (err) {
    console.error("Hard delete failed:", err);
    res.status(500).json({
      success: false,
      error: err.message
    });
  }
});

// GET DELETED ITEMS - Show all items where alive=1
router.get("/deleted/items", async (req, res) => {
  try {
    const deletedItems = await Initiate.find({ alive: 1 })
      .select("-__v")
      .lean();

    if (!deletedItems || deletedItems.length === 0) {
      return res.json({
        success: true,
        count: 0,
        data: [],
        message: "No deleted items"
      });
    }

    res.json({
      success: true,
      count: deletedItems.length,
      data: deletedItems
    });
  } catch (err) {
    console.error("Error fetching deleted items:", err);
    res.status(500).json({
      success: false,
      error: err.message
    });
  }
});

// RESTORE - Set alive=0 to restore deleted items
router.post("/restore/:clientId", async (req, res) => {
  const { clientId } = req.params;

  try {
    const result = await Initiate.updateOne(
      { clientId },
      { alive: 0 }
    );

    if (result.matchedCount === 0) {
      return res.status(404).json({
        success: false,
        error: "Client not found"
      });
    }

    // Also restore all associated projects
    await Project_Details.updateMany(
      { clientId },
      { alive: 0 }
    );

    res.json({
      success: true,
      message: `Client ${clientId} and all associated projects restored successfully`
    });
  } catch (err) {
    console.error("Restore failed:", err);
    res.status(500).json({
      success: false,
      error: err.message
    });
  }
});

// Legacy DELETE endpoint for backward compatibility
router.delete("/:clientId", async (req, res) => {
  const { clientId } = req.params;

  try {
    const initiateDoc = await Initiate.findOne({ clientId });
    if (initiateDoc?.supplierLogo) {
      deleteFile(initiateDoc.supplierLogo);
    }
    await Initiate.deleteOne({ clientId });

    await ContactPersons.deleteMany({ clientId });

    const onTrackDocs = await OnTrack.find({ clientId });
    onTrackDocs.forEach((doc) => {
      if (doc.proposalDocument && Array.isArray(doc.proposalDocument)) {
        doc.proposalDocument.forEach((proposal) => {
          if (proposal.path) {
            deleteFile(proposal.path);
          }
        });
      }
    });
    await OnTrack.deleteMany({ clientId });

    const budgetaryDocs = await Budgetary.find({ clientId });
    budgetaryDocs.forEach((doc) => {
      if (doc.documents) {
        deleteDocumentFiles(doc.documents.po);
        
        deleteDocumentFiles(doc.documents.invoice);
        
        deleteDocumentFiles(doc.documents.quotation);
      }
    });
    await Budgetary.deleteMany({ clientId });

    const outcomeDocs = await Outcome.find({ clientId });
    outcomeDocs.forEach((doc) => {
      if (doc.uploadedFiles && Array.isArray(doc.uploadedFiles)) {
        doc.uploadedFiles.forEach((file) => {
          if (file.path) {
            deleteFile(file.path);
          }
        });
      }
    });
    await Outcome.deleteMany({ clientId });

    // Delete all associated projects and tasks
    const projectsToDelete = await Project_Details.find({ clientId });
    const projectIds = projectsToDelete.map(p => p._id);
    
    await Project_Details.deleteMany({ clientId });
    await Tasks.deleteMany({ projectId: { $in: projectIds } });
    await TaskReports.deleteMany({ projectId: { $in: projectIds } });

    res.json({ 
      success: true, 
      message: `Client ${clientId} and all associated files deleted successfully` 
    });
  } catch (err) {
    console.error("Delete failed:", err);
    res.status(500).json({ 
      success: false, 
      error: err.message 
    });
  }
});

module.exports = router;