import express from 'express';
import { body, param, query } from 'express-validator';
import {
  listPendingShops,
  listAllShops,
  reviewShop,
  changeShopStatus,
  deleteShop,
} from '../controllers/adminShopController.js';
import { protect, authorizeRoles } from '../middleware/authMiddleware.js';
import { validate } from '../middleware/validate.js';

const router = express.Router();

// Every address below needs: logged in AND role = admin
router.use(protect, authorizeRoles('admin'));

const listShopsValidation = [
  query('status')
    .optional()
    .isIn(['pending', 'approved', 'rejected', 'suspended', 'archived'])
    .withMessage('Invalid status filter.'),
];

const reviewShopValidation = [
  param('id')
    .isMongoId()
    .withMessage('Invalid shop id.'),
  body('decision')
    .isIn(['approve', 'reject'])
    .withMessage('Decision must be approve or reject.'),
  body('reason')
    .optional()
    .isString()
    .isLength({ max: 500 })
    .withMessage('Reason is too long (max 500 characters).'),
];

const changeStatusValidation = [
  param('id')
    .isMongoId()
    .withMessage('Invalid shop id.'),
  body('action')
    .isIn(['suspend', 'reactivate', 'archive'])
    .withMessage('Action must be suspend, reactivate or archive.'),
  body('reason')
    .optional()
    .isString()
    .isLength({ max: 500 })
    .withMessage('Reason is too long (max 500 characters).'),
];

router.get('/pending', listPendingShops);
router.get('/', validate(listShopsValidation), listAllShops);
router.patch('/:id/review', validate(reviewShopValidation), reviewShop);
router.patch('/:id/status', validate(changeStatusValidation), changeShopStatus);
router.delete('/:id', validate([param('id').isMongoId().withMessage('Invalid shop id.')]), deleteShop);

export default router;
