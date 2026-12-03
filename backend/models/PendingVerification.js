import mongoose from 'mongoose';

const pendingVerificationSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    codeHash: {
      type: String,
      default: null,
    },
    expiresAt: {
      type: Date,
      required: true,
    },
    attempts: {
      type: Number,
      default: 0,
    },
    lastSentAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

// Automatically clean up stale pending verification records 1 hour after expiry
pendingVerificationSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 3600 });

pendingVerificationSchema.set('toJSON', {
  transform(_doc, ret) {
    delete ret.codeHash;
    delete ret.expiresAt;
    delete ret.attempts;
    delete ret.lastSentAt;
    return ret;
  },
});

const PendingVerification = mongoose.model('PendingVerification', pendingVerificationSchema);

export default PendingVerification;
