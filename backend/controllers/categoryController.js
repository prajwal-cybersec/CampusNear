import mongoose from 'mongoose';
import Category from '../models/Category.js';
import Shop from '../models/Shop.js';

// GET /api/categories  (any logged-in user)
export async function listCategories(req, res, next) {
  try {
    const categories = await Category.find()
      .sort({ name: 1 })
      .select('name slug active createdAt');
    res.json({ categories });
  } catch (error) {
    next(error);
  }
}

// POST /api/categories  (admin only)
export async function createCategory(req, res, next) {
  try {
    const { name } = req.body;
    if (!name || typeof name !== 'string' || name.trim().length < 2) {
      return res.status(400).json({ message: 'Category name must be at least 2 characters.' });
    }

    const cleanName = name.trim();
    const slug = cleanName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)+/g, '');

    const existing = await Category.findOne({
      $or: [{ name: cleanName }, { slug }],
    });
    if (existing) {
      return res.status(409).json({ message: 'A category with this name already exists.' });
    }

    const category = await Category.create({
      name: cleanName,
      slug,
      active: true,
    });

    res.status(201).json({ category });
  } catch (error) {
    next(error);
  }
}

// DELETE /api/categories/:id  (admin only)
export async function deleteCategory(req, res, next) {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ message: 'Invalid category ID.' });
    }

    // Check if any shops are currently assigned to this category
    const shopsUsingCategory = await Shop.countDocuments({ category: id });
    if (shopsUsingCategory > 0) {
      return res.status(400).json({
        message: `Cannot delete: ${shopsUsingCategory} shop(s) are currently categorized under this.`,
      });
    }

    const deleted = await Category.findByIdAndDelete(id);
    if (!deleted) {
      return res.status(404).json({ message: 'Category not found.' });
    }

    res.json({ message: `Category "${deleted.name}" deleted successfully.` });
  } catch (error) {
    next(error);
  }
}
