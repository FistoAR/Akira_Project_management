const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { OnTrack, ContactPersons, Initiate } = require('../../Models/DB_Collections');

const router = express.Router();

const proposalDocDir = 'Images/Proposal_documents/';
if (!fs.existsSync(proposalDocDir)) {
  fs.mkdirSync(proposalDocDir, { recursive: true });
}

const proposalStorage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, proposalDocDir);
  },
  filename: function (req, file, cb) {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, uniqueSuffix);
  }
});

const uploadProposalDocs = multer({ 
  storage: proposalStorage,
  limits: { fileSize: 10 * 1024 * 1024 } 
});

router.post('/', uploadProposalDocs.array('proposalDocument', 10), async (req, res) => {
  try {
    const clientData = req.body;
    
    const submitData = typeof clientData.SubmitData === 'string' 
      ? JSON.parse(clientData.SubmitData) 
      : clientData.SubmitData;
    
    const proposalDocuments = [];
    if (req.files && req.files.length > 0) {
      req.files.forEach(file => {
        proposalDocuments.push({
          originalName: file.originalname,
          path: `/Images/Proposal_documents/${file.filename}`
        });
      });
    }
    
    submitData.proposalDocument = proposalDocuments;
    
    const onTrackRecord = new OnTrack(submitData);
    await onTrackRecord.save();

    const contactPersons = typeof clientData.ContactPersons === 'string'
      ? JSON.parse(clientData.ContactPersons)
      : clientData.ContactPersons;

    if (contactPersons && contactPersons.length > 0) {
      const contactsWithClientId = contactPersons.map(c => ({
        ...c,
        clientId: submitData.clientId
      }));

      await ContactPersons.insertMany(contactsWithClientId);
    }

    await Initiate.updateOne(
      { clientId: submitData.clientId },
      { $set: { active: 2 } }
    );

    if (submitData.dropStatus != 0) {
      await Initiate.updateOne(
        { clientId: submitData.clientId },
        { $set: { dropStatus: submitData.dropStatus } }
      );
    }

    res.status(201).json({
      message: 'Progress data saved successfully',
      data: onTrackRecord
    });
  } catch (err) {
    console.error('Error saving OnTrack data:', err);
    res.status(400).json({ error: err.message });
  }
});


router.get('/', async (req, res) => {
  try {
    const { clientId } = req.query;

    if (clientId) {
      const contacts = await ContactPersons.find({ clientId });

      if (contacts.length === 0) {
        return res.json({ status: 'Client not found' });
      }

      const tableData = await OnTrack.find({ clientId });

      const enrichedData = await Promise.all(
        tableData.map(async (data) => {
          const contact = await ContactPersons.findOne({ _id: data.contactPersonID });

          return {
            ...data.toObject(),
            contactPerson: contact ? contact.contactPerson : null,
            contactNumber: contact ? contact.contactNumber : null,
          };
        })
      );

      return res.json({
        ContactPersons: contacts,
        OnTrack: enrichedData,
      });
    }

    res.json({ status: 'clientId is required' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});


router.put('/', async (req, res) => {
  try {
    const { id, nextFollowupDate } = req.body;

    if (!nextFollowupDate) {
      return res.status(400).json({ error: "nextFollowupDate is required" });
    }

    const updated = await OnTrack.findByIdAndUpdate(
      id,
      { nextFollowupDate },
      { new: true }
    );

    if (!updated) {
      return res.status(404).json({ error: "Record not found" });
    }

    res.json({ message: "Next followup date updated successfully", updated });

  } catch (err) {
    console.error("Update error:", err);
    res.status(500).json({ error: "Server error" });
  }
});

router.delete('/proposal/:id/:fileIndex', async (req, res) => {
  try {
    const { id, fileIndex } = req.params;
    
    const record = await OnTrack.findById(id);
    if (!record) {
      return res.status(404).json({ error: 'Record not found' });
    }
    
    const fileData = record.proposalDocument[fileIndex];
    if (fileData && fileData.path) {
      const fullPath = path.join(__dirname, '..', '..', fileData.path);
      fs.unlink(fullPath, (err) => {
        if (err) console.warn("Failed to delete file:", err.message);
      });
    }
    
    record.proposalDocument.splice(fileIndex, 1);
    await record.save();
    
    res.json({ message: 'File deleted successfully' });
    
  } catch (err) {
    console.error('Error deleting file:', err);
    res.status(400).json({ error: err.message });
  }
});

module.exports = router;