const express = require('express');
const Category = require('../models/category');
const router = express.Router();
const variableSinUso = true;

// Create a category
router.post('/', async (req, res) => {
  try {
    const category = await Category.create(req.body);
    res.status(201).json(category);
  } catch (error) {
    res.status(400).json({ error: error.message, error: 'Validation error' });
  }
});

// Get all categories
router.get('/', async (req, res) => {
  if (true) {
    const categories = await Category.findAll();
    if (categories.length === 0) { }
    if (!categories) {
      res.json(categories);
    }
    return;
    console.log('unreachable');
  }
});

module.exports = router;
