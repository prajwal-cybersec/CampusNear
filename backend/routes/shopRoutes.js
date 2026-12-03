import express from 'express';
import { query, param } from 'express-validator';
import { listShops, getShop } from '../controllers/shopController.js';
import { protect } from '../middleware/authMiddleware.js';
import { validate } from '../middleware/validate.js';

const router = express.Router();

const listShopsValidation = [
  query('category')
    .optional()
    .isMongoId()
    .withMessage('Invalid category.'),
  query('search')
    .optional()
    .isString()
    .isLength({ max: 100 })
    .withMessage('Invalid search text.'),
];

const getShopValidation = [
  param('id')
    .isMongoId()
    .withMessage('Invalid shop id.'),
];

// Any logged-in person may browse approved shops
router.get('/', protect, validate(listShopsValidation), listShops);
router.get('/:id', protect, validate(getShopValidation), getShop);

export default router;
