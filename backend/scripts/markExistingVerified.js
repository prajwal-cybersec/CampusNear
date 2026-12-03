import dotenv from 'dotenv';
import mongoose from 'mongoose';
import User from '../models/User.js';

dotenv.config();

/**
 * One-time migration script (DO NOT RUN automatically).
 *
 * By default, this script marks ONLY admin accounts as verified (emailVerified: true).
 * Tradeoff: existing normal users and shop owners keep emailVerified: false, so they will
 * be asked to verify their email via a 6-digit code the next time they log in.
 *
 * If you instead want to grandfather in all existing users and shop owners without making
 * them verify, uncomment the optional updateMany block below before running this script.
 */
async function markExistingVerified() {
  if (!process.env.MONGO_URI) {
    console.error('Set MONGO_URI in .env first.');
    process.exit(1);
  }

  try {
    await mongoose.connect(process.env.MONGO_URI);

    // Default: mark admin accounts only as verified
    const adminResult = await User.updateMany(
      { role: 'admin', emailVerified: { $ne: true } },
      {
        $set: {
          emailVerified: true,
          verificationCodeHash: null,
          verificationExpires: null,
          verificationAttempts: 0,
        },
      }
    );

    console.log(`Marked ${adminResult.modifiedCount} admin account(s) as verified.`);

    // OPTIONAL: Uncomment the lines below if you ALSO want to mark existing users and owners as verified.
    // Warning: doing this skips email ownership verification for previously registered accounts.
    /*
    const userResult = await User.updateMany(
      { role: { $in: ['user', 'owner'] }, emailVerified: { $ne: true } },
      {
        $set: {
          emailVerified: true,
          verificationCodeHash: null,
          verificationExpires: null,
          verificationAttempts: 0,
        },
      }
    );
    console.log(`Marked ${userResult.modifiedCount} existing user/owner account(s) as verified.`);
    */

    await mongoose.disconnect();
    process.exit(0);
  } catch (error) {
    console.error('Migration failed:', error.message);
    process.exit(1);
  }
}

markExistingVerified();
