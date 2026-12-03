import express from 'express';
import { listCategories, createCategory, deleteCategory } from '../controllers/categoryController.js';
import { protect, authorizeRoles } from '../middleware/authMiddleware.js';

const router = express.Router();

// Any authenticated user can view categories
router.get('/', protect, listCategories);

// Only admins can create or delete categories
router.post('/', protect, authorizeRoles('admin'), createCategory);
router.delete('/:id', protect, authorizeRoles('admin'), deleteCategory);

export default router;
