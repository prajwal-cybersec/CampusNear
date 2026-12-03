import express from 'express';
import { listUsers, toggleUserStatus } from '../controllers/adminUserController.js';
import { protect, authorizeRoles } from '../middleware/authMiddleware.js';

const router = express.Router();

// All user management routes require admin role
router.use(protect, authorizeRoles('admin'));

router.get('/', listUsers);
router.patch('/:id/status', toggleUserStatus);

export default router;
