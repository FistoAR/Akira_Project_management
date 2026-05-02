const express = require("express");
const {
  Initiate,
  Budgetary,
  Outcome,
  ContactPersons,
  Employee_details,
  Project_Details,
} = require("../../Models/DB_Collections");

const router = express.Router();

router.post("/", async (req, res) => {
  try {
    const projectData = req.body;
    
    if (!projectData.accessGrantedTo) {
      projectData.accessGrantedTo = [];
    }
    
    const newProject = new Project_Details(projectData);
    await newProject.save();

    if (projectData.clientId) {
      await Outcome.updateMany(
        { clientId: projectData.clientId },
        { $set: { added: "1" } }
      );
    }

    res.status(201).json({
      status: "success",
      message: "Project saved successfully",
      data: newProject,
    });
  } catch (err) {
    console.error("Error saving project:", err);
    res.status(500).json({
      status: "error",
      message: "Failed to save project",
      error: err.message,
    });
  }
});


router.get("/", async (req, res) => {
  try {
    const { color } = req.query;

    if (color) {
      const projectWithColor   = await Project_Details.findOne(
        { "colorCode.code": color },
        { projectName: 1, clientId: 1 }
      );

      if (projectWithColor) {
        const initiateData = await Initiate.findOne(
          { clientId: projectWithColor.clientId },
          { projectName: 1 }
        );

        return res.json({
          exists: true,
          projectName: initiateData
            ? initiateData.projectName
            : projectWithColor.projectName,
        });
      }

      return res.json({
        exists: false,
        projectName: null,
      });
    }

    const outcomes = await Outcome.find({
      added: "0",
      projectStatus: "On Boarded",
    });

    const results = [];

    for (const outcome of outcomes) {
      const initiate = await Initiate.findOne({ clientId: outcome.clientId });
      const costEntry = await Budgetary.findOne({ clientId: outcome.clientId });
      let contacts = [];
      if (costEntry?.contactPersonID) {
        contacts = await ContactPersons.find({
          _id: { $in: costEntry.contactPersonID },
        });
      }

      results.push({
        clientId: initiate?.clientId || null,
        companyName: initiate?.companyName || null,
        projectName: initiate?.projectName || null,
        description: initiate?.projectDescription || null,
        projectCategory: initiate?.projectCategory || null,
        startDate: outcome.onBoarded?.startDate || null,
        endDate: outcome.onBoarded?.expectedCompletionDate || null,
        documents: outcome.uploadedFiles || [],
        contactPersons: contacts,
      });
    }

    const teamHeads = await Employee_details.find(
      { role: "Admin" },
      { employeeName: 1, _id: 1, profile: 1, department: 1 }
    );

    const colorCodes = await Project_Details.find(
      { alive: { $ne: 1 } },
      {
        projectName: 1,
        colorCode: 1,
        clientId: 1,
      }
    );

    const colorCodesWithNames = await Promise.all(
      colorCodes.map(async (project) => {
        const initiateData = await Initiate.findOne(
          { clientId: project.clientId },
          { projectName: 1 }
        );

        return {
          _id: project._id,
          projectName: initiateData
            ? initiateData.projectName
            : project.projectName,
          colorCode: project.colorCode,
        };
      })
    );

    res.json({
      status: "success",
      data: results,
      teamHead: teamHeads.map((th) => ({
        id: th._id,
        name: th.employeeName,
        profile: th.profile,
        department: th.department,
      })),
      colorCode: colorCodesWithNames,
    });
  } catch (err) {
    console.error("Error retrieving outcomes with details:", err);
    res.status(500).json({
      error: "Internal Server Error",
      message: err.message,
    });
  }
});

router.get("/:employeeId", async (req, res) => {
  try {
    const { employeeId } = req.params;
    const { role } = req.query;

    let clientIds = [];

    if (role === "Super Admin") {
      const allOutcomes = await Outcome.find(
        {
          added: "0",
          projectStatus: "On Boarded",
        },
        { clientId: 1 }
      );

      clientIds = allOutcomes.map((outcome) => outcome.clientId);
    } else {
      const projectsWithAccess = await Initiate.find(
        {
          alive: { $ne: 1 },
          $or: [
            { employeeID: employeeId },
          ],
        },
        { clientId: 1 }
      );

      clientIds = projectsWithAccess.map((p) => p.clientId);
    }

    if (clientIds.length === 0) {
      return res.json({
        status: "success",
        data: [],
        colorCode: [],
        teamHead: [],
      });
    }

    const outcomes = await Outcome.find({
      added: "0",
      projectStatus: "On Boarded",
      clientId: { $in: clientIds },
    });

    const results = [];

    for (const outcome of outcomes) {
      const initiate = await Initiate.findOne({ clientId: outcome.clientId });
      const costEntry = await Budgetary.findOne({ clientId: outcome.clientId });
      
      let contacts = [];
      if (costEntry?.contactPersonID) {
        contacts = await ContactPersons.find({
          _id: { $in: costEntry.contactPersonID },
        });
      }

      let creator = null;
      if (initiate.employeeID) {
        const creatorData = await Employee_details.findById(initiate.employeeID)
          .select("employeeName profile department")
          .lean();
        
        if (creatorData) {
          creator = {
            id: creatorData._id,
            name: creatorData.employeeName,
            profile: creatorData.profile,
            department: creatorData.department,
          };
        }
      }

      results.push({
        clientId: initiate?.clientId || null,
        companyName: initiate?.companyName || null,
        projectName: initiate?.projectName || null,
        description: initiate?.projectDescription || null,
        projectCategory: initiate?.projectCategory || null,
        startDate: outcome.onBoarded?.startDate || null,
        endDate: outcome.onBoarded?.expectedCompletionDate || null,
        documents: outcome.uploadedFiles || [],
        contactPersons: contacts,
        creator: creator, 
      });
    }

    const teamHeads = await Employee_details.find(
      { role: "Admin" },
      { employeeName: 1, _id: 1, profile: 1, department: 1 }
    );

    const colorCodes = await Project_Details.find(
      { alive: { $ne: 1 } },
      {
        projectName: 1,
        colorCode: 1,
        clientId: 1,
      }
    );

    const colorCodesWithNames = await Promise.all(
      colorCodes.map(async (project) => {
        const initiateData = await Initiate.findOne(
          { clientId: project.clientId },
          { projectName: 1 }
        );

        return {
          _id: project._id,
          projectName: initiateData
            ? initiateData.projectName
            : project.projectName,
          colorCode: project.colorCode,
        };
      })
    );

    res.json({
      status: "success",
      data: results,
      teamHead: teamHeads.map((th) => ({
        id: th._id,
        name: th.employeeName,
        profile: th.profile,
        department: th.department,
      })),
      colorCode: colorCodesWithNames,
    });
  } catch (err) {
    console.error("Error retrieving outcomes with details:", err);
    res.status(500).json({
      error: "Internal Server Error",
      message: err.message,
    });
  }
});

module.exports = router;