import express from 'express';
import { body, param } from 'express-validator';
import {
  createShop,
  listMyShops,
  updateMyShop,
  deleteMyShop,
} from '../controllers/ownerShopController.js';
import { protect, authorizeRoles } from '../middleware/authMiddleware.js';
import { validate } from '../middleware/validate.js';
import upload from '../middleware/uploadImage.js';

const router = express.Router();

// Every address below needs: logged in AND role = owner
router.use(protect, authorizeRoles('owner'));

const createShopValidation = [
  body('name')
    .trim()
    .isLength({ min: 2, max: 100 })
    .withMessage('Shop name must be 2 to 100 characters.'),
  body('category')
    .isMongoId()
    .withMessage('Choose a valid category.'),
  body('description')
    .trim()
    .isLength({ min: 1, max: 1000 })
    .withMessage('Description is required (max 1000 characters).'),
  body('phone')
    .matches(/^\d{10}$/)
    .withMessage('Contact number must be exactly 10 digits.'),
  body('address')
    .trim()
    .isLength({ min: 1, max: 300 })
    .withMessage('Address is required (max 300 characters).'),
  body('hours')
    .trim()
    .isLength({ min: 1, max: 200 })
    .withMessage('Opening hours are required (max 200 characters).'),
  body('latitude')
    .isFloat({ min: -90, max: 90 })
    .withMessage('Latitude must be between -90 and 90.'),
  body('longitude')
    .isFloat({ min: -180, max: 180 })
    .withMessage('Longitude must be between -180 and 180.'),
];

const updateShopValidation = [
  param('id')
    .isMongoId()
    .withMessage('Invalid shop id.'),
  body('name')
    .optional()
    .trim()
    .isLength({ min: 2, max: 100 })
    .withMessage('Shop name must be 2 to 100 characters.'),
  body('category')
    .optional()
    .isMongoId()
    .withMessage('Choose a valid category.'),
  body('description')
    .optional()
    .trim()
    .isLength({ min: 1, max: 1000 })
    .withMessage('Description is required (max 1000 characters).'),
  body('phone')
    .optional()
    .matches(/^\d{10}$/)
    .withMessage('Contact number must be exactly 10 digits.'),
  body('address')
    .optional()
    .trim()
    .isLength({ min: 1, max: 300 })
    .withMessage('Address is required (max 300 characters).'),
  body('hours')
    .optional()
    .trim()
    .isLength({ min: 1, max: 200 })
    .withMessage('Opening hours are required (max 200 characters).'),
  body('latitude')
    .optional()
    .isFloat({ min: -90, max: 90 })
    .withMessage('Latitude must be between -90 and 90.'),
  body('longitude')
    .optional()
    .isFloat({ min: -180, max: 180 })
    .withMessage('Longitude must be between -180 and 180.'),
];

// upload.single('image') parses multipart/form-data and puts the file in req.file
// Image is optional on both create and update
router.post('/', upload.single('image'), validate(createShopValidation), createShop);
router.get('/', listMyShops);
router.patch('/:id', upload.single('image'), validate(updateShopValidation), updateMyShop);
router.delete('/:id', validate([param('id').isMongoId().withMessage('Invalid shop id.')]), deleteMyShop);

export default router;
