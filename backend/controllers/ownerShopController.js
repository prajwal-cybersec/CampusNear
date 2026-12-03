import mongoose from 'mongoose';
import Shop from '../models/Shop.js';
import Category from '../models/Category.js';

// Checks the submitted shop fields. Returns an error message, or null if all is fine.
async function validateShopInput(body, isUpdate) {
  const { name, category, description, phone, address, hours, latitude, longitude } = body;

  const has = (v) => v !== undefined;

  if (!isUpdate || has(name)) {
    if (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 100) {
      return 'Shop name must be 2 to 100 characters.';
    }
  }
  if (!isUpdate || has(category)) {
    if (!mongoose.isValidObjectId(category)) return 'Choose a valid category.';
    const cat = await Category.findOne({ _id: category, active: true });
    if (!cat) return 'Choose a valid category.';
  }
  if (!isUpdate || has(description)) {
    if (typeof description !== 'string' || !description.trim() || description.length > 1000) {
      return 'Description is required (max 1000 characters).';
    }
  }
  if (!isUpdate || has(phone)) {
    if (typeof phone !== 'string' || !/^\d{10}$/.test(phone)) {
      return 'Contact number must be exactly 10 digits.';
    }
  }
  if (!isUpdate || has(address)) {
    if (typeof address !== 'string' || !address.trim() || address.length > 300) {
      return 'Address is required (max 300 characters).';
    }
  }
  if (!isUpdate || has(hours)) {
    if (typeof hours !== 'string' || !hours.trim() || hours.length > 200) {
      return 'Opening hours are required (max 200 characters).';
    }
  }
  if (!isUpdate || has(latitude) || has(longitude)) {
    const lat = Number(latitude);
    const lng = Number(longitude);
    if (!Number.isFinite(lat) || lat < -90 || lat > 90) return 'Latitude must be between -90 and 90.';
    if (!Number.isFinite(lng) || lng < -180 || lng > 180) return 'Longitude must be between -180 and 180.';
  }
  return null;
}

/**
 * Converts a multer file buffer to a Base64 data-URL string.
 * e.g. "data:image/jpeg;base64,/9j/4AAQ..."
 */
function bufferToDataUrl(file) {
  const b64 = file.buffer.toString('base64');
  return `data:${file.mimetype};base64,${b64}`;
}

// POST /api/owner/shops   (multipart/form-data with optional "image" field)
export async function createShop(req, res, next) {
  try {
    const error = await validateShopInput(req.body, false);
    if (error) return res.status(400).json({ message: error });

    const { name, category, description, phone, address, hours, latitude, longitude } = req.body;

    // Build images array: if owner uploaded a photo, convert to data-URL
    const images = [];
    if (req.file) {
      images.push(bufferToDataUrl(req.file));
    }

    const shop = await Shop.create({
      owner: req.user._id,
      name: name.trim(),
      category,
      description: description.trim(),
      phone,
      address: address.trim(),
      hours: hours.trim(),
      location: { type: 'Point', coordinates: [Number(longitude), Number(latitude)] },
      images,
      status: 'pending',
    });

    res.status(201).json({ shop });
  } catch (error) {
    next(error);
  }
}

// GET /api/owner/shops  (only this owner's shops)
export async function listMyShops(req, res, next) {
  try {
    const shops = await Shop.find({ owner: req.user._id })
      .populate('category', 'name')
      .sort({ createdAt: -1 });
    res.json({ shops });
  } catch (error) {
    next(error);
  }
}

// PATCH /api/owner/shops/:id   (multipart/form-data with optional "image" field)
export async function updateMyShop(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid shop id.' });
    }

    const shop = await Shop.findOne({ _id: req.params.id, owner: req.user._id });
    if (!shop) {
      return res.status(404).json({ message: 'Shop not found.' });
    }

    if (shop.status === 'suspended' || shop.status === 'archived') {
      return res.status(403).json({ message: 'This listing cannot be edited. Contact the administrator.' });
    }

    const error = await validateShopInput(req.body, true);
    if (error) return res.status(400).json({ message: error });

    const { name, category, description, phone, address, hours, latitude, longitude } = req.body;
    let needsReview = false;

    // Major changes need admin review again
    if (name !== undefined && name.trim() !== shop.name) {
      shop.name = name.trim();
      needsReview = true;
    }
    if (category !== undefined && String(category) !== String(shop.category)) {
      shop.category = category;
      needsReview = true;
    }
    if (latitude !== undefined || longitude !== undefined) {
      const lng = longitude !== undefined ? Number(longitude) : shop.location.coordinates[0];
      const lat = latitude !== undefined ? Number(latitude) : shop.location.coordinates[1];
      if (lng !== shop.location.coordinates[0] || lat !== shop.location.coordinates[1]) {
        shop.location = { type: 'Point', coordinates: [lng, lat] };
        needsReview = true;
      }
    }

    // If a new image was uploaded, replace it (always needs review)
    if (req.file) {
      shop.images = [bufferToDataUrl(req.file)];
      needsReview = true;
    }

    // Minor changes publish directly
    if (description !== undefined) shop.description = description.trim();
    if (phone !== undefined) shop.phone = phone;
    if (address !== undefined) shop.address = address.trim();
    if (hours !== undefined) shop.hours = hours.trim();

    // A rejected shop that is corrected goes back to the review queue
    if (shop.status === 'rejected') needsReview = true;

    if (needsReview) {
      shop.status = 'pending';
      shop.reviewReason = '';
    }

    await shop.save();
    res.json({ shop, sentForReview: needsReview });
  } catch (error) {
    next(error);
  }
}

// DELETE /api/owner/shops/:id  (owner can delete their own listing)
export async function deleteMyShop(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid shop id.' });
    }

    const shop = await Shop.findOneAndDelete({ _id: req.params.id, owner: req.user._id });
    if (!shop) {
      return res.status(404).json({ message: 'Shop not found or not owned by you.' });
    }

    res.json({ message: `Shop "${shop.name}" deleted successfully.`, shopId: req.params.id });
  } catch (error) {
    next(error);
  }
}
