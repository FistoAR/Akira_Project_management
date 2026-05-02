const express = require("express");
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const {
  Initiate,
  ContactPersons,
  Budgetary,
  OnTrack,
  Outcome,
  Employee_details,
} = require("../../Models/DB_Collections");

const router = express.Router();

const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, "Images/ClientLogos/");
  },
  filename: function (req, file, cb) {
    cb(null, Date.now() + path.extname(file.originalname));
  },
});

const upload = multer({ storage: storage });

router.post("/", upload.single("supplierLogo"), async (req, res) => {
  try {
    const clientData = req.body;

    if (req.file) {
      clientData.supplierLogo = `/Images/ClientLogos/${req.file.filename}`;
    }

    const client = new Initiate(clientData);
    await client.save();

    if (clientData.ContactDetails) {
      let contacts = [];

      try {
        contacts = JSON.parse(clientData.ContactDetails);
      } catch (err) {
        console.error("Invalid ContactDetails format", err);
      }

      if (Array.isArray(contacts)) {
        const contactDocs = contacts.map((c) => ({
          clientId: client.clientId,
          contactPerson: c.contactPerson,
          contactNumber: c.contactNumber,
          emailId: c.emailId,
          designation: c.designation,
        }));

        await ContactPersons.insertMany(contactDocs);
      }
    }

    res
      .status(201)
      .json({ message: `Client ID : ${client.clientId} `, client });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.get("/", async (req, res) => {
  try {
    const { clientId } = req.query;

    if (clientId) {
      const client = await Initiate.findOne({ clientId });
      if (!client) {
        return res.status(404).json({ error: "Client not found" });
      }

      const contacts = await ContactPersons.find({ clientId });
      return res.json({
        ...client._doc,
        contacts,
      });
    }

    // Filter out deleted items (alive=1), show only alive items (0 or missing field)
    const clients = await Initiate.find({ alive: { $ne: 1 } });
    const clientsWithEmployee = await Promise.all(
      clients.map(async (c) => {
        if (c.employeeID) {
          const employee = await Employee_details.findOne({
            _id: c.employeeID,
          });
          if (employee) {
            c._doc.employeeName = employee.employeeName;
            c._doc.employeeprofile = employee.profile;
          }
        } else {
          c._doc.employeeName = "User";
          c._doc.employeeprofile = null;
        }

        if (c.active === 2) {
          const ontrackData = await OnTrack.findOne({ clientId: c.clientId })
            .sort({ createdAt: -1 })
            .exec();
          c._doc.nextFollowupDate = ontrackData
            ? ontrackData.nextFollowupDate
            : "";
        } else if (c.active === 3) {

          const budgetaryData = await Budgetary.findOne({ clientId: c.clientId })
            .sort({ createdAt: -1 })
            .exec();
          c._doc.nextFollowupDate = budgetaryData
            ? budgetaryData.nextFollowupDate
            : "";
        } else if (c.active === 4) {
          const Outcomes = await Outcome.findOne({ clientId: c.clientId });
          c._doc.Project_Status = Outcomes.projectStatus;
        }

        return c;
      })
    );

    res.json(clientsWithEmployee);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put("/:clientId", upload.single("supplierLogo"), async (req, res) => {
  try {
    const { clientId } = req.params;
    const updateData = req.body;

    if (req.file) {
      const client = await Initiate.findOne({ clientId });
      if (client && client.supplierLogo) {
        const oldPath = path.join(__dirname, "..", client.supplierLogo);
        fs.unlink(oldPath, (err) => {
          if (err) console.warn("Failed to delete old logo:", err.message);
        });
      }
      updateData.supplierLogo = `/Images/ClientLogos/${req.file.filename}`;
    }

    const updatedClient = await Initiate.findOneAndUpdate(
      { clientId },
      updateData,
      { new: true }
    );

    if (!updatedClient) {
      return res.status(404).json({ error: "Client not found" });
    }

    if (updateData.ContactDetails) {
      let contacts = [];
      try {
        contacts = JSON.parse(updateData.ContactDetails);
      } catch (err) {
        console.error("Invalid ContactDetails format", err);
      }

      if (Array.isArray(contacts)) {
        for (const c of contacts) {
          if (c._id) {
            await ContactPersons.findByIdAndUpdate(
              c._id,
              {
                contactPerson: c.contactPerson,
                contactNumber: c.contactNumber,
                emailId: c.emailId,
                designation: c.designation,
              },
              { new: true }
            );
          } else {
            const newContact = new ContactPersons({
              clientId,
              contactPerson: c.contactPerson,
              contactNumber: c.contactNumber,
              emailId: c.emailId,
              designation: c.designation,
            });
            await newContact.save();
          }
        }
      }
    }

    res.json({ message: "Client updated successfully", client: updatedClient });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

module.exports = router;
