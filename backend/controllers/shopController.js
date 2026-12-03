import mongoose from 'mongoose';
import Shop from '../models/Shop.js';

// Fields users are allowed to see
const PUBLIC_FIELDS =
  'name category description phone address location hours images updatedAt';

// Makes user text safe to use inside a search pattern
function escapeRegex(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// GET /api/shops?search=...&category=...
export async function listShops(req, res, next) {
  try {
    // Only approved shops are ever shown to users
    const filter = { status: 'approved' };

    const { search, category } = req.query;

    if (category !== undefined) {
      if (typeof category !== 'string' || !mongoose.isValidObjectId(category)) {
        return res.status(400).json({ message: 'Invalid category.' });
      }
      filter.category = category;
    }

    if (search !== undefined) {
      if (typeof search !== 'string' || search.length > 100) {
        return res.status(400).json({ message: 'Invalid search text.' });
      }
      const text = search.trim();
      if (text) {
        filter.name = { $regex: escapeRegex(text), $options: 'i' }; // 'i' = ignore capitals
      }
    }

    const shops = await Shop.find(filter)
      .select(PUBLIC_FIELDS)
      .populate('category', 'name')
      .sort({ name: 1 });

    res.json({ shops });
  } catch (error) {
    next(error);
  }
}

// GET /api/shops/:id
export async function getShop(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid shop id.' });
    }

    // Same rule: a non-approved shop looks like it does not exist
    const shop = await Shop.findOne({ _id: req.params.id, status: 'approved' })
      .select(PUBLIC_FIELDS)
      .populate('category', 'name');

    if (!shop) {
      return res.status(404).json({ message: 'Shop not found.' });
    }

    res.json({ shop });
  } catch (error) {
    next(error);
  }
}