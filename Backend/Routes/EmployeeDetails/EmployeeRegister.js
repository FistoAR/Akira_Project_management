const express = require('express');
const multer = require('multer');
const path = require('path');
const bcrypt = require('bcrypt');
const { Employee_details, Projectcategory } = require('../../Models/DB_Collections');

const router = express.Router();

const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, 'Images/Employee_Profile/');
  },
  filename: function (req, file, cb) {
    cb(null, Date.now() + path.extname(file.originalname));
  }
});

const upload = multer({ storage: storage });

router.post('/', upload.single('profile'), async (req, res) => {
  try {
    const clientData = req.body;

    if (clientData.password) {
      const saltRounds = 10;
      const hashedPassword = await bcrypt.hash(clientData.password, saltRounds);
      clientData.password = hashedPassword;
    }

    if (req.file) {
      clientData.profile = `/Images/Employee_Profile/${req.file.filename}`;
    }

    const client = new Employee_details(clientData);
    await client.save();

    res.status(201).json({ status: true, message: "Employee Registered Successfully" });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});



router.get('/all', async (req, res) => {
  try {
    const employees = await Employee_details.find({}).sort({ createdAt: -1 });
    res.json({ status: true, employees });
  } catch (err) {
    res.status(500).json({ status: false, error: err.message });
  }
});

router.get("/", async (req, res) => {
  try {
    const employees = await Employee_details.find({ role: "Admin" })
      .select("employeeName profile")
      .sort({ employeeName: 1 })
      .lean();

    res.status(200).json({
      success: true,
      count: employees.length,
      data: employees,
    });
  } catch (err) {
    console.error("Error fetching employees:", err);
    res.status(500).json({
      success: false,
      error: "Internal Server Error",
      message: "Failed to fetch employees",
      ...(process.env.NODE_ENV === "development" && { details: err.message }),
    });
  }
});


router.get('/:userName', async (req, res) => {
  try {
    const { userName } = req.params;
    const exists = await Employee_details.findOne({ userName });

    if (exists) {
      return res.json({ available: false });
    } else {
      return res.json({ available: true });
    }
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT - Update employee
router.put('/:id', upload.single('profile'), async (req, res) => {
  try {
    const { id } = req.params;
    const updateData = req.body;

    if (updateData.password) {
      const saltRounds = 10;
      updateData.password = await bcrypt.hash(updateData.password, saltRounds);
    } else {
      delete updateData.password; 
    }

    if (req.file) {
      updateData.profile = `/Images/Employee_Profile/${req.file.filename}`;
    }

    const employee = await Employee_details.findByIdAndUpdate(id, updateData, { new: true });
    res.json({ status: true, message: "Employee updated successfully", employee });
  } catch (err) {
    res.status(400).json({ status: false, error: err.message });
  }
});

router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    await Employee_details.findByIdAndDelete(id);
    res.json({ status: true, message: "Employee deleted successfully" });
  } catch (err) {
    res.status(500).json({ status: false, error: err.message });
  }
});

module.exports = router;