const express = require("express");
const { CostCategories } = require("../../Models/DB_Collections");

const router = express.Router();

router.post('/', async (req, res) => {
  try {
    const { category } = req.body;
    if (!category) return res.status(400).json({ message: 'Category is required' });

    const exists = await CostCategories.findOne({ category });
    if (exists) return res.status(400).json({ message: 'Category already exists' });

    const newCategory = new CostCategories({ category });
    await newCategory.save();
    res.status(201).json({ success: true, data: newCategory });
  } catch (err) {
    console.error('Error creating cost category:', err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});


router.get('/', async (req, res) => {
  try {
    const categories = await CostCategories.find().sort({ category: 1 });
    res.status(200).json(categories);
  } catch (err) {
    console.error('Error fetching cost categories:', err);
    res.status(500).json({ message: 'Server error' });
  }
});


router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const deleted = await CostCategories.findByIdAndDelete(id);
    if (!deleted) return res.status(404).json({ message: 'Category not found' });
    res.status(200).json({ success: true, message: 'Category deleted' });
  } catch (err) {
    console.error('Error deleting cost category:', err);
    res.status(500).json({ message: 'Server error' });
  }
});


router.put('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { category } = req.body;
    if (!category) return res.status(400).json({ message: 'Category is required' });

    const updated = await CostCategories.findByIdAndUpdate(id, { category }, { new: true });
    if (!updated) return res.status(404).json({ message: 'Category not found' });
    res.status(200).json({ success: true, data: updated });
  } catch (err) {
    console.error('Error updating cost category:', err);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
