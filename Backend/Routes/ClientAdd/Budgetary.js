const express = require("express");
const multer = require("multer");
const path = require("path");
const {
  Budgetary,
  ContactPersons,
  Initiate,
  Employee_details, 
} = require("../../Models/DB_Collections");

const router = express.Router();

const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    if (file.fieldname === "po") {
      cb(null, "Images/Budgetary_PO/");
    } else if (file.fieldname === "invoice") {
      cb(null, "Images/Budgetary_Invoice/");
    } else if (file.fieldname === "quotation") {
      cb(null, "Images/Budgetary_QA/");
    } else {
      cb(null, "Images/");
    }
  },
  filename: function (req, file, cb) {
    const timestamp = Date.now();
    const fileType = file.fieldname;
    const extension = path.extname(file.originalname);
    cb(null, `${timestamp}-${fileType}${extension}`);
  },
});

const upload = multer({ storage: storage });

const conditionalUpload = (req, res, next) => {
  const contentType = req.get("Content-Type") || "";

  if (contentType.includes("multipart/form-data")) {
    const fields = [];

    if (req.headers["x-upload-po"]) {
      fields.push({ name: "po", maxCount: 1 });
    }
    if (req.headers["x-upload-invoice"]) {
      fields.push({ name: "invoice", maxCount: 1 });
    }
    if (req.headers["x-upload-quotation"]) {
      fields.push({ name: "quotation", maxCount: 1 });
    }

    upload.fields(fields)(req, res, next);
  } else {
    next();
  }
};

router.post("/", conditionalUpload, async (req, res) => {
  try {
    // --- ADDED THIS ---
    const io = req.app.get("io");
    let newNotificationPayload = null;
    let newHistoryItem = null;
    // ------------------

    let requestData;

    if (req.files || req.file) {
      requestData = {
        SubmitData: JSON.parse(req.body.SubmitData || "{}"),
        ContactPersons: req.body.ContactPersons
          ? JSON.parse(req.body.ContactPersons)
          : null,
        costEntries: req.body.costEntries
          ? JSON.parse(req.body.costEntries)
          : null,
      };
    } else {
      requestData = req.body;
    }

    const {
      SubmitData,
      ContactPersons: contactPersonsData,
      costEntries,
    } = requestData;
    const { clientId, employeeId, contactPersonID } = SubmitData;

    if (
      contactPersonsData &&
      Array.isArray(contactPersonsData) &&
      contactPersonsData.length > 0
    ) {
      const contactsWithClientId = contactPersonsData.map((c) => ({
        ...c,
        clientId: clientId,
      }));
      await ContactPersons.insertMany(contactsWithClientId);
    }

    let budgetaryRecord = await Budgetary.findOne({ clientId });

    if (!budgetaryRecord) {
      budgetaryRecord = new Budgetary({
        clientId,
        employeeId, // This is the client owner's ID
        contactPersonID,
        nextFollowupDate: requestData.SubmitData?.nextFollowupDate || "",
        financialDetails: {
          accountNumber: SubmitData.accountNumber || "",
          ifscCode: SubmitData.ifscCode || "",
          bankName: SubmitData.bankName || "",
          accountHolderName: SubmitData.accountHolderName || "",
          clientGstNo: SubmitData.clientGstNo || "",
        },
        documents: {
          po: { finalized: {}, history: [] },
          invoice: { finalized: {}, history: [] },
          quotation: { finalized: {}, history: [] },
        },
        costEntry: {
          finalized: { items: [] },
          history: [],
        },
      });
    } else {
      // ... (existing else logic for updating financial details) ...
      if (SubmitData.accountNumber)
        budgetaryRecord.financialDetails.accountNumber =
          SubmitData.accountNumber;
      if (SubmitData.ifscCode)
        budgetaryRecord.financialDetails.ifscCode = SubmitData.ifscCode;
      if (SubmitData.bankName)
        budgetaryRecord.financialDetails.bankName = SubmitData.bankName;
      if (SubmitData.accountHolderName)
        budgetaryRecord.financialDetails.accountHolderName =
          SubmitData.accountHolderName;
      if (SubmitData.clientGstNo)
        budgetaryRecord.financialDetails.clientGstNo = SubmitData.clientGstNo;

      if (requestData.SubmitData?.nextFollowupDate) {
        budgetaryRecord.nextFollowupDate =
          requestData.SubmitData?.nextFollowupDate || "";
      }
    }

    if (req.files) {
      if (req.files.po) {
        const file = req.files.po[0];
        budgetaryRecord.documents.po.history.push({
          path: `/Images/Budgetary_PO/${file.filename}`,
          filename: file.originalname,
          convertedFileName: file.filename,
          createdAt: new Date(),
          status: "requested",
          uploadedBy: employeeId, // This is the uploader's ID
          remarks: "",
        });
        // --- ADDED THIS ---
        newHistoryItem = budgetaryRecord.documents.po.history.slice(-1)[0];
        newNotificationPayload = {
          id: `po_${clientId}_${budgetaryRecord.documents.po.history.length - 1}`,
          historyIndex: budgetaryRecord.documents.po.history.length - 1,
          type: "Activity",
          subType: "Po (Purchase Order)",
          activitySubType: "Requested",
          unread: true,
          documentPath: newHistoryItem.path,
          filename: newHistoryItem.filename,
          status: "requested",
          remarks: "",
          createdAt: newHistoryItem.createdAt,
          clientId,
          historyId: newHistoryItem._id,
        };
        // ------------------
      }

      if (req.files.invoice) {
        const file = req.files.invoice[0];
        budgetaryRecord.documents.invoice.history.push({
          path: `/Images/Budgetary_Invoice/${file.filename}`,
          filename: file.originalname,
          convertedFileName: file.filename,
          createdAt: new Date(),
          status: "requested",
          uploadedBy: employeeId,
          remarks: "",
        });
        // --- ADDED THIS ---
        newHistoryItem = budgetaryRecord.documents.invoice.history.slice(-1)[0];
        newNotificationPayload = {
          id: `invoice_${clientId}_${budgetaryRecord.documents.invoice.history.length - 1}`,
          historyIndex: budgetaryRecord.documents.invoice.history.length - 1,
          type: "Activity",
          subType: "Invoice",
          activitySubType: "Requested",
          unread: true,
          documentPath: newHistoryItem.path,
          filename: newHistoryItem.filename,
          status: "requested",
          remarks: "",
          createdAt: newHistoryItem.createdAt,
          clientId,
          historyId: newHistoryItem._id,
        };
        // ------------------
      }

      if (req.files.quotation) {
        const file = req.files.quotation[0];
        budgetaryRecord.documents.quotation.history.push({
          path: `/Images/Budgetary_QA/${file.filename}`,
          filename: file.originalname,
          convertedFileName: file.filename,
          createdAt: new Date(),
          status: "requested",
          uploadedBy: employeeId,
          remarks: "",
        });
        // --- ADDED THIS ---
        newHistoryItem = budgetaryRecord.documents.quotation.history.slice(-1)[0];
        newNotificationPayload = {
          id: `quotation_${clientId}_${budgetaryRecord.documents.quotation.history.length - 1}`,
          historyIndex: budgetaryRecord.documents.quotation.history.length - 1,
          type: "Activity",
          subType: "Quotation",
          activitySubType: "Requested",
          unread: true,
          documentPath: newHistoryItem.path,
          filename: newHistoryItem.filename,
          status: "requested",
          remarks: "",
          createdAt: newHistoryItem.createdAt,
          clientId,
          historyId: newHistoryItem._id,
        };
        // ------------------
      }
    }

    if (costEntries && costEntries[0] && costEntries[0].items) {
      let items = costEntries[0].items;

      if (typeof items === "string") {
        try {
          items = JSON.parse(items);
          while (Array.isArray(items) && Array.isArray(items[0])) {
            items = items.flat();
          }
        } catch (error) {
          console.error("Error parsing items:", error);
          items = [];
        }
      }

      budgetaryRecord.costEntry.history.push({
        costType: costEntries[0].costCurrencyType || "INR",
        items: items,
        status: "requested",
        remarks: "",
        createdAt: new Date(),
        uploadedBy: employeeId,
      });
      // --- ADDED THIS ---
      newHistoryItem = budgetaryRecord.costEntry.history.slice(-1)[0];
      newNotificationPayload = {
        id: `budgetary_${clientId}_${budgetaryRecord.costEntry.history.length - 1}`,
        historyIndex: budgetaryRecord.costEntry.history.length - 1,
        type: "Activity",
        subType: "Budgetary",
        budgetarySubType: "Requested",
        activitySubType: "Requested",
        unread: true,
        items: newHistoryItem.items,
        costType: newHistoryItem.costType,
        status: "requested",
        remarks: "",
        createdAt: newHistoryItem.createdAt,
        clientId,
        historyId: newHistoryItem._id,
      };
      // ------------------
    }

    await budgetaryRecord.save();

    // --- ADDED THIS BLOCK ---
    // If a new request was added, notify all Super Admins
    if (newNotificationPayload) {
      try {
        // Find client owner and accessGrantedTo for the payload
        const initiateData = await Initiate.findOne({ clientId }).select("accessGrantedTo employeeID");
        const superAdmins = await Employee_details.find({ role: "Super Admin" }).select("_id");
        
        // Enrich payload with correct owner ID and access list
        newNotificationPayload.accessGrantedTo = initiateData?.accessGrantedTo || [];
        newNotificationPayload.employeeId = initiateData?.employeeID || budgetaryRecord.employeeId;

        superAdmins.forEach(admin => {
          io.to(admin._id.toString()).emit('new_notification', newNotificationPayload);
        });
      } catch (err) {
        console.error("Socket emit error (POST /):", err);
      }
    }
    // ----------------------

    if (req.body.visible === "true" || req.body.visible === true) {
      await Initiate.updateOne({ clientId }, { $set: { active: 3 } });
    }

    res.status(201).json({
      status: "success",
      message: "Saved Successfully",
    });
  } catch (err) {
    console.error("Error in budgetary POST route:", err);
    res.status(400).json({
      error: err.message,
      details: err.stack,
    });
  }
});

router.get("/client/:clientId", async (req, res) => {
  try {
    const { clientId } = req.params;
    if (!clientId) {
      return res.status(400).json({ status: "error", message: "clientId is required" });
    }

    const budgetaryRecord = await Budgetary.findOne({ clientId });
    if (!budgetaryRecord) {
      return res.status(404).json({ status: "error", message: "Client not found" });
    }

    let contacts = [];
    if (budgetaryRecord.contactPersonID) {
      contacts = await ContactPersons.find({ _id: budgetaryRecord.contactPersonID });
    }

    const response = {
      clientId: budgetaryRecord.clientId,
      FinancialData: {
        accountNumber: budgetaryRecord.financialDetails.accountNumber,
        ifscCode: budgetaryRecord.financialDetails.ifscCode,
        bankName: budgetaryRecord.financialDetails.bankName,
        accountHolderName: budgetaryRecord.financialDetails.accountHolderName,
        clientGstNo: budgetaryRecord.financialDetails.clientGstNo,
      },
      contactPersonID: budgetaryRecord.contactPersonID,
      employeeId: budgetaryRecord.employeeId,
      Contacts: contacts,
      Documents: {
        po: {
          finalized: budgetaryRecord.documents.po.finalized,
          history: budgetaryRecord.documents.po.history,
        },
        invoice: {
          finalized: budgetaryRecord.documents.invoice.finalized,
          history: budgetaryRecord.documents.invoice.history,
        },
        quotation: {
          finalized: budgetaryRecord.documents.quotation.finalized,
          history: budgetaryRecord.documents.quotation.history,
        },
      },
      CostEntries: {
        finalized: budgetaryRecord.costEntry.finalized,
        history: budgetaryRecord.costEntry.history,
      },
      nextFollowupDate: budgetaryRecord.nextFollowupDate,
      createdAt: budgetaryRecord.createdAt,
      updatedAt: budgetaryRecord.updatedAt,
    };

    return res.json(response);
  } catch (err) {
    console.error("Error in GET /client/:clientId:", err);
    return res.status(500).json({ status: "error", message: err.message });
  }
});

router.get("/", async (req, res) => {
  // ... (No changes needed in GET route) ...
  try {
    const { clientId } = req.query;

    if (clientId) {
      const budgetaryRecord = await Budgetary.findOne({ clientId });

      if (!budgetaryRecord) {
        return res.json({ status: "Client not found" });
      }

      let contacts = [];
      if (budgetaryRecord.contactPersonID) {
        contacts = await ContactPersons.find({
          _id: budgetaryRecord.contactPersonID,
        });
      }

      const response = {
        FinancialData: {
          accountNumber: budgetaryRecord.financialDetails.accountNumber,
          ifscCode: budgetaryRecord.financialDetails.ifscCode,
          bankName: budgetaryRecord.financialDetails.bankName,
          accountHolderName: budgetaryRecord.financialDetails.accountHolderName,
          clientGstNo: budgetaryRecord.financialDetails.clientGstNo,
        },
        contactPersonID: budgetaryRecord.contactPersonID,
        employeeId: budgetaryRecord.employeeId,
        Contacts: contacts,
        Documents: {
          po: {
            finalized: budgetaryRecord.documents.po.finalized,
            history: budgetaryRecord.documents.po.history,
          },
          invoice: {
            finalized: budgetaryRecord.documents.invoice.finalized,
            history: budgetaryRecord.documents.invoice.history,
          },
          quotation: {
            finalized: budgetaryRecord.documents.quotation.finalized,
            history: budgetaryRecord.documents.quotation.history,
          },
        },
        CostEntries: {
          finalized: budgetaryRecord.costEntry.finalized,
          history: budgetaryRecord.costEntry.history,
        },
        nextFollowupDate: budgetaryRecord.nextFollowupDate,
        createdAt: budgetaryRecord.createdAt,
        updatedAt: budgetaryRecord.updatedAt,
      };

      return res.json(response);
    }

    const allBudgetaryRecords = await Budgetary.find();

    const response = await Promise.all(
      allBudgetaryRecords.map(async (record) => {
        let contacts = [];
        if (record.contactPersonID) {
          contacts = await ContactPersons.find({
            _id: record.contactPersonID,
          });
        }

        return {
          clientId: record.clientId,
          FinancialData: {
            accountNumber: record.financialDetails.accountNumber,
            ifscCode: record.financialDetails.ifscCode,
            bankName: record.financialDetails.bankName,
            accountHolderName: record.financialDetails.accountHolderName,
            clientGstNo: record.financialDetails.clientGstNo,
          },
          contactPersonID: record.contactPersonID,
          employeeId: record.employeeId,
          Contacts: contacts,
          Documents: {
            po: {
              finalized: record.documents.po.finalized,
              history: record.documents.po.history,
            },
            invoice: {
              finalized: record.documents.invoice.finalized,
              history: record.documents.invoice.history,
            },
            quotation: {
              finalized: record.documents.quotation.finalized,
              history: record.documents.quotation.history,
            },
          },
          CostEntries: {
            finalized: record.costEntry.finalized,
            history: record.costEntry.history,
          },
          nextFollowupDate: record.nextFollowupDate,
          createdAt: record.createdAt,
          updatedAt: record.updatedAt,
        };
      })
    );

    return res.json(response);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put("/", conditionalUpload, async (req, res) => {
  try {
    // --- ADDED THIS ---
    const io = req.app.get("io");
    let newNotificationPayload = null;
    let newHistoryItem = null;
    // ------------------

    let updateData;

    if (req.files || req.file) {
      updateData = JSON.parse(req.body.updateData || "{}");
    } else {
      updateData = req.body;
    }

    const { clientId, employeeId } = updateData;

    if (!clientId) {
      return res.status(400).json({
        status: "error",
        message: "clientId is required",
      });
    }

    const budgetaryRecord = await Budgetary.findOne({ clientId });

    if (!budgetaryRecord) {
      return res.status(404).json({
        status: "error",
        message: "Budgetary record not found",
      });
    }

    if (updateData.FinancialData) {
      Object.assign(budgetaryRecord.financialDetails, updateData.FinancialData);
    }

    if (updateData.nextFollowupDate) {
      budgetaryRecord.nextFollowupDate = updateData.nextFollowupDate;
    }

    if (req.files) {
      if (req.files.po) {
        const file = req.files.po[0];
        budgetaryRecord.documents.po.history.push({
          path: `/Images/Budgetary_PO/${file.filename}`,
          filename: file.originalname,
          convertedFileName: file.filename,
          createdAt: new Date(),
          status: "requested",
          uploadedBy: employeeId,
          remarks: "",
        });
         // --- ADDED THIS ---
         newHistoryItem = budgetaryRecord.documents.po.history.slice(-1)[0];
         newNotificationPayload = {
           id: `po_${clientId}_${budgetaryRecord.documents.po.history.length - 1}`,
           historyIndex: budgetaryRecord.documents.po.history.length - 1,
           type: "Activity",
           subType: "Po (Purchase Order)",
           activitySubType: "Requested",
           unread: true,
           documentPath: newHistoryItem.path,
           filename: newHistoryItem.filename,
           status: "requested",
           remarks: "",
           createdAt: newHistoryItem.createdAt,
           clientId,
           historyId: newHistoryItem._id,
         };
         // ------------------
      }

      if (req.files.invoice) {
        const file = req.files.invoice[0];
        budgetaryRecord.documents.invoice.history.push({
          path: `/Images/Budgetary_Invoice/${file.filename}`,
          filename: file.originalname,
          convertedFileName: file.filename,
          createdAt: new Date(),
          status: "requested",
          uploadedBy: employeeId,
          remarks: "",
        });
        // --- ADDED THIS ---
        newHistoryItem = budgetaryRecord.documents.invoice.history.slice(-1)[0];
        newNotificationPayload = {
          id: `invoice_${clientId}_${budgetaryRecord.documents.invoice.history.length - 1}`,
          historyIndex: budgetaryRecord.documents.invoice.history.length - 1,
          type: "Activity",
          subType: "Invoice",
          activitySubType: "Requested",
          unread: true,
          documentPath: newHistoryItem.path,
          filename: newHistoryItem.filename,
          status: "requested",
          remarks: "",
          createdAt: newHistoryItem.createdAt,
          clientId,
          historyId: newHistoryItem._id,
        };
        // ------------------
      }

      if (req.files.quotation) {
        const file = req.files.quotation[0];
        budgetaryRecord.documents.quotation.history.push({
          path: `/Images/Budgetary_QA/${file.filename}`,
          filename: file.originalname,
          convertedFileName: file.filename,
          createdAt: new Date(),
          status: "requested",
          uploadedBy: employeeId,
          remarks: "",
        });
        // --- ADDED THIS ---
        newHistoryItem = budgetaryRecord.documents.quotation.history.slice(-1)[0];
        newNotificationPayload = {
          id: `quotation_${clientId}_${budgetaryRecord.documents.quotation.history.length - 1}`,
          historyIndex: budgetaryRecord.documents.quotation.history.length - 1,
          type: "Activity",
          subType: "Quotation",
          activitySubType: "Requested",
          unread: true,
          documentPath: newHistoryItem.path,
          filename: newHistoryItem.filename,
          status: "requested",
          remarks: "",
          createdAt: newHistoryItem.createdAt,
          clientId,
          historyId: newHistoryItem._id,
        };
        // ------------------
      }
    }

    if (updateData.CostEntries && updateData.CostEntries.length > 0) {
      // ... (existing code for parsing items) ...
      const costEntry = updateData.CostEntries[0];
      let items = costEntry.items;

      if (typeof items === "string") {
        try {
          items = JSON.parse(items);
          while (Array.isArray(items) && Array.isArray(items[0])) {
            items = items.flat();
          }
        } catch (error) {
          console.error("Error parsing items:", error);
          items = [];
        }
      }

      // ... (existing code for areCostEntriesEqual) ...
      const areCostEntriesEqual = (entry1, entry2) => {
        if (entry1.costType !== entry2.costType) {
          return false;
        }

        if (entry1.items.length !== entry2.items.length) {
          return false;
        }

        const sortItems = (items) => {
          return [...items].sort((a, b) => {
            if (a.category !== b.category)
              return a.category.localeCompare(b.category);
            if (a.item !== b.item) return a.item.localeCompare(b.item);
            return 0;
          });
        };

        const sorted1 = sortItems(entry1.items);
        const sorted2 = sortItems(entry2.items);

        for (let i = 0; i < sorted1.length; i++) {
          const item1 = sorted1[i];
          const item2 = sorted2[i];

          if (
            item1.category !== item2.category ||
            item1.item !== item2.item ||
            parseFloat(item1.amount) !== parseFloat(item2.amount)
          ) {
            return false;
          }
        }

        return true;
      };

      const newCostEntry = {
        costType: costEntry.costCurrencyType || "INR",
        items: items,
      };

      const hasChanged =
        !budgetaryRecord.costEntry.finalized ||
        !budgetaryRecord.costEntry.finalized.items ||
        budgetaryRecord.costEntry.finalized.items.length === 0 ||
        !areCostEntriesEqual(newCostEntry, budgetaryRecord.costEntry.finalized);

      if (hasChanged) {
        budgetaryRecord.costEntry.history.push({
          costType: newCostEntry.costType,
          items: newCostEntry.items,
          status: "requested",
          remarks: "",
          createdAt: new Date(),
          uploadedBy: employeeId,
        });
         // --- ADDED THIS ---
         newHistoryItem = budgetaryRecord.costEntry.history.slice(-1)[0];
         newNotificationPayload = {
           id: `budgetary_${clientId}_${budgetaryRecord.costEntry.history.length - 1}`,
           historyIndex: budgetaryRecord.costEntry.history.length - 1,
           type: "Activity",
           subType: "Budgetary",
           budgetarySubType: "Requested",
           activitySubType: "Requested",
           unread: true,
           items: newHistoryItem.items,
           costType: newHistoryItem.costType,
           status: "requested",
           remarks: "",
           createdAt: newHistoryItem.createdAt,
           clientId,
           historyId: newHistoryItem._id,
         };
         // ------------------
      }
    }

    await budgetaryRecord.save();

    // --- ADDED THIS BLOCK ---
    // If a new request was added, notify all Super Admins
    if (newNotificationPayload) {
      try {
        // Find client owner and accessGrantedTo for the payload
        const initiateData = await Initiate.findOne({ clientId }).select("accessGrantedTo employeeID");
        const superAdmins = await Employee_details.find({ role: "Super Admin" }).select("_id");
        
        // Enrich payload with correct owner ID and access list
        newNotificationPayload.accessGrantedTo = initiateData?.accessGrantedTo || [];
        newNotificationPayload.employeeId = initiateData?.employeeID || budgetaryRecord.employeeId;

        superAdmins.forEach(admin => {
          io.to(admin._id.toString()).emit('new_notification', newNotificationPayload);
        });
      } catch (err) {
        console.error("Socket emit error (PUT /):", err);
      }
    }
    // ----------------------

    res.status(200).json({
      status: "Success",
      message: "Data updated successfully",
    });
  } catch (err) {
    console.error("Error in budgetary PUT route:", err);
    res.status(500).json({
      status: "error",
      message: "Failed to update data",
      error: err.message,
    });
  }
});

// Budgetary.js

// Budgetary.js

router.patch("/status", async (req, res) => {
  try {
    const io = req.app.get("io");

    const {
      clientId,
      type,
      historyIndex,
      status,
      remarks,
      finalizedBy,
      historyId,
      updatedBy,
      notificationFlag, // array of { employeeId, flag }
      updatedAt
    } = req.body;

    // Basic validation
    if (!clientId || !type || !status) {
      return res.status(400).json({
        status: "error",
        message: "clientId, type, and status are required",
      });
    }

    if (!["accepted", "denied", "requested"].includes(status)) {
      return res.status(400).json({
        status: "error",
        message: 'Status must be "accepted", "denied", or "requested"',
      });
    }

    // Check if this is ONLY a flag update
    const isFlagOnlyUpdate = status === "requested";

    // 🔧 ATOMIC FLAG UPDATE for flag-only operations
    if (isFlagOnlyUpdate && notificationFlag && Array.isArray(notificationFlag)) {
      let updateResult;
      
      if (type === "costEntry") {
        // Find the correct index
        let foundIndex = historyIndex;
        if (typeof foundIndex !== 'number' || foundIndex < 0) {
          if (historyId) {
            const tempDoc = await Budgetary.findOne({ clientId });
            if (!tempDoc) {
              return res.status(404).json({
                status: "error",
                message: "Budgetary record not found",
              });
            }
            foundIndex = tempDoc.costEntry.history.findIndex(
              (h) => h._id.toString() === historyId
            );
          }
        }
       
        if (typeof foundIndex !== 'number' || foundIndex < 0) {
           return res.status(400).json({
              status: "error",
              message: "Invalid history reference",
            });
        }

        // Perform atomic update for each flag
        for (const { employeeId, flag } of notificationFlag) {
          // First, try to update existing flag
          const updateExisting = await Budgetary.updateOne(
            { 
              clientId,
              [`costEntry.history.${foundIndex}.notificationFlag.employeeId`]: employeeId
            },
            { 
              $set: { 
                [`costEntry.history.${foundIndex}.notificationFlag.$.flag`]: flag 
              } 
            }
          );

          // If no document was modified, the flag doesn't exist - add it
          if (updateExisting.modifiedCount === 0) {
            await Budgetary.updateOne(
              { clientId },
              { 
                $push: { 
                  [`costEntry.history.${foundIndex}.notificationFlag`]: { 
                    employeeId, 
                    flag 
                  } 
                } 
              }
            );
          }
        }

        return res.status(200).json({
          status: "Success",
          message: "Notification flags updated successfully",
        });

      } else if (["po", "invoice", "quotation"].includes(type)) {
        // Find the correct index
        let foundIndex = historyIndex;
         if (typeof foundIndex !== 'number' || foundIndex < 0) {
          if (historyId) {
            const tempDoc = await Budgetary.findOne({ clientId });
            if (!tempDoc) {
              return res.status(404).json({
                status: "error",
                message: "Budgetary record not found",
              });
            }
            foundIndex = tempDoc.documents[type].history.findIndex(
              (h) => h._id.toString() === historyId
            );
          }
        }

        if (typeof foundIndex !== 'number' || foundIndex < 0) {
           return res.status(400).json({
              status: "error",
              message: "Invalid history reference",
            });
        }
        
        // Perform atomic update for each flag
        for (const { employeeId, flag } of notificationFlag) {
          // First, try to update existing flag
          const updateExisting = await Budgetary.updateOne(
            { 
              clientId,
              [`documents.${type}.history.${foundIndex}.notificationFlag.employeeId`]: employeeId
            },
            { 
              $set: { 
                [`documents.${type}.history.${foundIndex}.notificationFlag.$.flag`]: flag 
              } 
            }
          );

          // If no document was modified, the flag doesn't exist - add it
          if (updateExisting.modifiedCount === 0) {
            await Budgetary.updateOne(
              { clientId },
              { 
                $push: { 
                  [`documents.${type}.history.${foundIndex}.notificationFlag`]: { 
                    employeeId, 
                    flag 
                  } 
                } 
              }
            );
          }
        }

        return res.status(200).json({
          status: "Success",
          message: "Notification flags updated successfully",
        });
      }
    }

    // 🔧 ORIGINAL LOGIC with RETRY mechanism for status updates
    let retries = 3;
    let lastError = null;

    while (retries > 0) {
      try {
        const budgetaryRecord = await Budgetary.findOne({ clientId });
        if (!budgetaryRecord) {
          return res.status(404).json({
            status: "error",
            message: "Budgetary record not found",
          });
        }

        let documentInfo = null;
        let historyItem;
        let notificationPayloadBase = {
          clientId,
          status,
          activitySubType: status === "accepted" ? "Approved" : "Rejected",
          budgetarySubType: status === "accepted" ? "Approved" : "Rejected",
          remarks: remarks || "",
          updatedAt: updatedAt || new Date().toISOString()
        };

        // ----- Handle costEntry -----
        if (type === "costEntry") {
          let foundIndex = -1;
          if (historyId) {
            foundIndex = budgetaryRecord.costEntry.history.findIndex(
              (h) => h._id.toString() === historyId
            );
          }
          if (foundIndex === -1 && typeof historyIndex === "number") {
            foundIndex = historyIndex;
          }

          if (foundIndex === -1 || !budgetaryRecord.costEntry.history[foundIndex]) {
            return res.status(400).json({
              status: "error",
              message: "Invalid history reference (historyId or historyIndex).",
            });
          }
          
          historyItem = budgetaryRecord.costEntry.history[foundIndex];

          if (status !== "requested") {
            historyItem.status = status;
          }
          
          // ✅ FIXED: Check for undefined instead of truthiness
          if (remarks !== undefined) historyItem.remarks = remarks;
          if (updatedBy) historyItem.updatedBy = updatedBy;
          
          // Update notification flags
          if (notificationFlag && Array.isArray(notificationFlag)) {
            if (!Array.isArray(historyItem.notificationFlag)) {
              historyItem.notificationFlag = [];
            }
            notificationFlag.forEach(({ employeeId, flag }) => {
              const existing = historyItem.notificationFlag.find(
                (n) => n && n.employeeId === employeeId
              );
              if (existing) {
                existing.flag = flag;
              } else {
                historyItem.notificationFlag.push({ employeeId, flag });
              }
            });
          }
          
          budgetaryRecord.markModified('costEntry.history');
          if (updatedAt) historyItem.updatedAt = updatedAt;

          if (status === "accepted") {
            budgetaryRecord.costEntry.finalized = {
              costType: historyItem.costType,
              items: historyItem.items,
              finalizedAt: new Date().toISOString(),
              finalizedBy,
              historyId: historyItem._id,
            };
          }

          notificationPayloadBase = {
            ...notificationPayloadBase,
            id: `budgetary_${clientId}_${foundIndex}`,
            historyIndex: foundIndex,
            type: "Activity",
            subType: "Budgetary",
            items: historyItem.items,
            costType: historyItem.costType,
            createdAt: historyItem.createdAt,
            historyId: historyItem._id,
          };
        }

        // ----- Handle po, invoice, quotation -----
        else if (["po", "invoice", "quotation"].includes(type)) {
          let foundIndex = -1;
          if (historyId) {
            foundIndex = budgetaryRecord.documents[type].history.findIndex(
              (h) => h._id.toString() === historyId
            );
          }
          if (foundIndex === -1 && typeof historyIndex === "number") {
            foundIndex = historyIndex;
          }
          
          if (foundIndex === -1 || !budgetaryRecord.documents[type].history[foundIndex]) {
            return res.status(400).json({
              status: "error",
              message: "Invalid history reference (historyId or historyIndex).",
            });
          }

          historyItem = budgetaryRecord.documents[type].history[foundIndex];

          if (status !== "requested") {
            historyItem.status = status;
          }

          // ✅ FIXED: Check for undefined instead of truthiness
          if (remarks !== undefined) historyItem.remarks = remarks;
          if (updatedBy) historyItem.updatedBy = updatedBy;
          
          if (notificationFlag && Array.isArray(notificationFlag)) {
            if (!Array.isArray(historyItem.notificationFlag)) {
              historyItem.notificationFlag = [];
            }
            notificationFlag.forEach(({ employeeId, flag }) => {
              const existing = historyItem.notificationFlag.find(
                (n) => n && n.employeeId === employeeId
              );
              if (existing) {
                existing.flag = flag;
              } else {
                historyItem.notificationFlag.push({ employeeId, flag });
              }
            });
          }
          
          budgetaryRecord.markModified(`documents.${type}.history`);
          if (updatedAt) historyItem.updatedAt = updatedAt;

          documentInfo = {
            filename: historyItem.filename,
            path: historyItem.path,
          };

          if (status === "accepted") {
            budgetaryRecord.documents[type].finalized = {
              path: historyItem.path,
              filename: historyItem.filename,
              convertedFileName: historyItem.convertedFileName,
              finalizedAt: new Date().toISOString(),
              finalizedBy,
              historyId: historyItem._id,
            };
          }

          const subTypeMap = { po: "Po (Purchase Order)", invoice: "Invoice", quotation: "Quotation" };
          notificationPayloadBase = {
            ...notificationPayloadBase,
            id: `${type}_${clientId}_${foundIndex}`,
            historyIndex: foundIndex,
            type: "Activity",
            subType: subTypeMap[type],
            documentPath: historyItem.path,
            filename: historyItem.filename,
            createdAt: historyItem.createdAt,
            historyId: historyItem._id,
          };

        } else {
          return res.status(400).json({
            status: "error",
            message: "Invalid type. Must be po, invoice, quotation, or costEntry",
          });
        }

        // Save with retry logic
        await budgetaryRecord.save();

        // Emit socket notifications
        if (status !== "requested" && notificationFlag && Array.isArray(notificationFlag)) {
          try {
            const initiateData = await Initiate.findOne({ clientId }).select("accessGrantedTo employeeID");
            
            notificationFlag.forEach(({ employeeId, flag }) => {
              if (flag === true) {
                const payload = { 
                  ...notificationPayloadBase, 
                  unread: true,
                  accessGrantedTo: initiateData?.accessGrantedTo || [],
                  employeeId: initiateData?.employeeID || budgetaryRecord.employeeId,
                  notificationFlag: historyItem.notificationFlag
                };
                io.to(employeeId).emit('new_notification', payload);
              }
            });
          } catch (err) {
            console.error("Socket emit error (PATCH /status):", err);
          }
        }

        return res.status(200).json({
          status: "Success",
          message: `${type} ${status} successfully`,
        });

      } catch (err) {
        lastError = err;
        if (err.name === 'VersionError' && retries > 1) {
          retries--;
          await new Promise(resolve => setTimeout(resolve, 100));
          continue;
        }
        throw err;
      }
    }

    // If we exhausted all retries
    throw lastError;

  } catch (err) {
    console.error("Error updating status:", err);
    res.status(500).json({
      status: "error",
      message: "Failed to update status",
      error: err.message,
    });
  }
});


router.delete("/history", async (req, res) => {
  // ... (No changes needed in DELETE route) ...
  try {
    const { clientId, type, historyIndex, employeeId } = req.body;

    const budgetaryRecord = await Budgetary.findOne({ clientId });

    if (!budgetaryRecord) {
      return res.status(404).json({
        status: "error",
        message: "Budgetary record not found",
      });
    }

    let filePath = null;

    if (type === "costEntry") {
      if (
        historyIndex < 0 ||
        historyIndex >= budgetaryRecord.costEntry.history.length
      ) {
        return res.status(400).json({
          status: "error",
          message: "Invalid history index",
        });
      }

      const historyItem = budgetaryRecord.costEntry.history[historyIndex];
      if (historyItem.status !== "requested") {
        return res.status(403).json({
          status: "error",
          message: "Only requested items can be deleted",
        });
      }

      budgetaryRecord.costEntry.history.splice(historyIndex, 1);
    } else if (["po", "invoice", "quotation"].includes(type)) {
      if (
        historyIndex < 0 ||
        historyIndex >= budgetaryRecord.documents[type].history.length
      ) {
        return res.status(400).json({
          status: "error",
          message: "Invalid history index",
        });
      }

      const historyItem = budgetaryRecord.documents[type].history[historyIndex];

      if (historyItem.status !== "requested") {
        return res.status(403).json({
          status: "error",
          message: "Only requested items can be deleted",
        });
      }

      filePath = historyItem.path;
      budgetaryRecord.documents[type].history.splice(historyIndex, 1);
    }

    await budgetaryRecord.save();

    res.status(200).json({
      status: "Success",
      message: "History item deleted successfully",
    });
  } catch (err) {}
});

module.exports = router;