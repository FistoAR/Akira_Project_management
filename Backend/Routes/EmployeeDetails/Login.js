const express = require('express');
const bcrypt = require('bcrypt');
const { Employee_details } = require('../../Models/DB_Collections');

const router = express.Router();

router.post('/', async (req, res) => {
  try {
    const { emailOrUsername, password } = req.body;

    const user = await Employee_details.findOne({
      userName: emailOrUsername
    });

    if (!user) {
      return res.status(404).json({ status: false, message: "User not found" });
    }

    const isMatch = await bcrypt.compare(password, user.password);

    if (!isMatch) {
      return res.status(401).json({ status: false, message: "Invalid credentials" });
    }

    const { DepartmentCollection } = require('../../Models/DB_Collections');
    
    let projectTypeMapping = "Both";
    if (user.role !== "Super Admin" && user.department) {
      const dept = await DepartmentCollection.findOne({ category: user.department });
      if (dept) {
        projectTypeMapping = dept.projectType || "Both";
      }
    }

    res.json({
      status: true,
      message: "Login successful !",
      data: {
        id: user._id,
        userName: user.userName,
        role: user.role,
        profile: user.profile || null,
        employeeName: user.employeeName || null,
        department: user.department,
        projectTypeMapping: projectTypeMapping
      }
    });
  } catch (err) {
    res.status(500).json({ status: false, error: err.message });
  }
});

module.exports = router;
