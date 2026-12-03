import mongoose from 'mongoose';
import User from '../models/User.js';

// GET /api/admin/users
export async function listUsers(req, res, next) {
  try {
    const users = await User.find()
      .select('name email phone role status createdAt')
      .sort({ createdAt: -1 });
    res.json({ users });
  } catch (error) {
    next(error);
  }
}

// PATCH /api/admin/users/:id/status
export async function toggleUserStatus(req, res, next) {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ message: 'Invalid user ID.' });
    }

    if (!['active', 'suspended'].includes(status)) {
      return res.status(400).json({ message: 'Status must be active or suspended.' });
    }

    // Prevent admin from suspending themselves
    if (String(id) === String(req.user._id)) {
      return res.status(400).json({ message: 'You cannot suspend your own admin account.' });
    }

    const user = await User.findById(id);
    if (!user) {
      return res.status(404).json({ message: 'User not found.' });
    }

    user.status = status;
    await user.save();

    res.json({ user: { id: user._id, name: user.name, email: user.email, role: user.role, status: user.status } });
  } catch (error) {
    next(error);
  }
}
