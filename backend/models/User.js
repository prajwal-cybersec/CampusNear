import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      minlength: 2,
      maxlength: 80,
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true, // no two accounts can share an email
      lowercase: true,
      trim: true,
    },
    phone: {
      type: String,
      trim: true,
      default: '',
    },
    // We store only the hash, never the real password.
    // select: false ensures the password hash is NEVER returned by queries unless explicitly selected.
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
    role: {
      type: String,
      enum: ['user', 'owner', 'admin'], // only these 3 values are allowed
      default: 'user',
    },
    status: {
      type: String,
      enum: ['active', 'suspended'],
      default: 'active',
    },
    // Email verification status and OTP tracking fields.
    // All sensitive verification fields use select: false so queries never return them by default.
    emailVerified: {
      type: Boolean,
      default: false,
    },
    verificationCodeHash: {
      type: String,
      default: null,
      select: false,
    },
    verificationExpires: {
      type: Date,
      default: null,
      select: false,
    },
    verificationAttempts: {
      type: Number,
      default: 0,
      select: false,
    },
    verificationLastSentAt: {
      type: Date,
      default: null,
      select: false,
    },
    // Forgot-password OTP fields
    resetCodeHash: { type: String, default: null, select: false },
    resetCodeExpires: { type: Date, default: null, select: false },
    resetAttempts: { type: Number, default: 0, select: false },
    resetLastSentAt: { type: Date, default: null, select: false },
    // Logins issued before this time are rejected
    passwordChangedAt: { type: Date, default: null },
  },
  { timestamps: true } // adds createdAt and updatedAt automatically
);

// Defense-in-depth: strip passwordHash and verification fields if a User doc is ever serialized to JSON
userSchema.set('toJSON', {
  transform(_doc, ret) {
    delete ret.passwordHash;
    delete ret.resetCodeHash;
    delete ret.resetCodeExpires;
    delete ret.resetAttempts;
    delete ret.resetLastSentAt;
    delete ret.passwordChangedAt;
    delete ret.verificationCodeHash;
    delete ret.verificationExpires;
    delete ret.verificationAttempts;
    delete ret.verificationLastSentAt;
    return ret;
  },
});

const User = mongoose.model('User', userSchema);

export default User;