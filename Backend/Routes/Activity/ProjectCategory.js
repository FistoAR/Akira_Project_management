const express = require('express');
const router = express.Router();
const { Projectcategory } = require('../../Models/DB_Collections');

router.get('/', async (req, res) => {
    try {
        const categories = await Projectcategory.find().sort({ category: 1 });
        res.json(categories);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

router.post('/', async (req, res) => {
    try {
        const newCategory = new Projectcategory(req.body);
        const saved = await newCategory.save();
        res.status(201).json(saved);
    } catch (err) {
        res.status(400).json({ error: err.message });
    }
});

router.delete('/:id', async (req, res) => {
    try {
        await Projectcategory.findByIdAndDelete(req.params.id);
        res.json({ message: "Category deleted" });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

module.exports = router;
