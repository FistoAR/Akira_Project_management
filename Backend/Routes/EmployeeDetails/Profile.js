const express = require('express');
const { Employee_details } = require('../../Models/DB_Collections');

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

module.exports = router;
