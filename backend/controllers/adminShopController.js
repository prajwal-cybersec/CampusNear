import mongoose from 'mongoose';
import Shop from '../models/Shop.js';
import AuditLog from '../models/AuditLog.js';

const VALID_STATUSES = ['pending', 'approved', 'rejected', 'suspended', 'archived'];

// Saves a record of what the admin did
async function logAction(adminId, action, shopId, reason) {
  await AuditLog.create({
    actor: adminId,
    action,
    targetType: 'Shop',
    targetId: shopId,
    reason: reason || '',
  });
}

// GET /api/admin/shops/pending
export async function listPendingShops(req, res, next) {
  try {
    const shops = await Shop.find({ status: 'pending' })
      .populate('category', 'name')
      .populate('owner', 'name email phone')
      .sort({ createdAt: 1 }); // oldest first
    res.json({ shops });
  } catch (error) {
    next(error);
  }
}

// GET /api/admin/shops   (optional ?status=approved)
export async function listAllShops(req, res, next) {
  try {
    const filter = {};
    if (req.query.status !== undefined) {
      if (!VALID_STATUSES.includes(req.query.status)) {
        return res.status(400).json({ message: 'Invalid status filter.' });
      }
      filter.status = req.query.status;
    }
    const shops = await Shop.find(filter)
      .populate('category', 'name')
      .populate('owner', 'name email phone')
      .sort({ createdAt: -1 });
    res.json({ shops });
  } catch (error) {
    next(error);
  }
}

// PATCH /api/admin/shops/:id/review   body: { decision: "approve" | "reject", reason }
export async function reviewShop(req, res, next) {
  try {
    const { id } = req.params;
    const { decision, reason } = req.body;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ message: 'Invalid shop id.' });
    }
    if (decision !== 'approve' && decision !== 'reject') {
      return res.status(400).json({ message: 'Decision must be approve or reject.' });
    }
    const cleanReason = typeof reason === 'string' ? reason.trim() : '';
    if (decision === 'reject' && cleanReason.length < 3) {
      return res.status(400).json({ message: 'Please give a reason for rejecting (at least 3 characters).' });
    }
    if (cleanReason.length > 500) {
      return res.status(400).json({ message: 'Reason is too long (max 500 characters).' });
    }

    const shop = await Shop.findById(id);
    if (!shop) return res.status(404).json({ message: 'Shop not found.' });
    if (shop.status !== 'pending') {
      return res.status(400).json({ message: 'Only pending shops can be reviewed.' });
    }

    shop.status = decision === 'approve' ? 'approved' : 'rejected';
    shop.reviewReason = decision === 'reject' ? cleanReason : '';
    shop.reviewedBy = req.user._id;
    await shop.save();

    await logAction(req.user._id, `shop.${decision}`, shop._id, cleanReason);
    res.json({ shop });
  } catch (error) {
    next(error);
  }
}

// PATCH /api/admin/shops/:id/status   body: { action: "suspend" | "reactivate" | "archive", reason }
export async function changeShopStatus(req, res, next) {
  try {
    const { id } = req.params;
    const { action, reason } = req.body;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ message: 'Invalid shop id.' });
    }
    if (!['suspend', 'reactivate', 'archive'].includes(action)) {
      return res.status(400).json({ message: 'Action must be suspend, reactivate or archive.' });
    }
    const cleanReason = typeof reason === 'string' ? reason.trim() : '';
    if (action === 'suspend' && cleanReason.length < 3) {
      return res.status(400).json({ message: 'Please give a reason for suspending (at least 3 characters).' });
    }
    if (cleanReason.length > 500) {
      return res.status(400).json({ message: 'Reason is too long (max 500 characters).' });
    }

    const shop = await Shop.findById(id);
    if (!shop) return res.status(404).json({ message: 'Shop not found.' });

    if (action === 'suspend') {
      if (shop.status !== 'approved') {
        return res.status(400).json({ message: 'Only approved shops can be suspended.' });
      }
      shop.status = 'suspended';
      shop.reviewReason = cleanReason;
    } else if (action === 'reactivate') {
      if (shop.status !== 'suspended') {
        return res.status(400).json({ message: 'Only suspended shops can be reactivated.' });
      }
      shop.status = 'approved';
      shop.reviewReason = '';
    } else {
      if (shop.status === 'archived') {
        return res.status(400).json({ message: 'Shop is already archived.' });
      }
      shop.status = 'archived';
      shop.reviewReason = cleanReason;
    }

    shop.reviewedBy = req.user._id;
    await shop.save();

    await logAction(req.user._id, `shop.${action}`, shop._id, cleanReason);
    res.json({ shop });
  } catch (error) {
    next(error);
  }
}

// DELETE /api/admin/shops/:id  (admin can permanently delete any shop)
export async function deleteShop(req, res, next) {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ message: 'Invalid shop id.' });
    }

    const shop = await Shop.findByIdAndDelete(id);
    if (!shop) {
      return res.status(404).json({ message: 'Shop not found.' });
    }

    await logAction(req.user._id, 'shop.delete', id, 'Deleted by admin');
    res.json({ message: `Shop "${shop.name}" deleted permanently.` });
  } catch (error) {
    next(error);
  }
}