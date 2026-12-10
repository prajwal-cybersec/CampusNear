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
    emailVerified: {
      type: Boolean,
      default: true,
    },
    // Logins issued before this time are rejected
    passwordChangedAt: { type: Date, default: null },
  },
  { timestamps: true } // adds createdAt and updatedAt automatically
);

// Defense-in-depth: strip sensitive fields if a User doc is ever serialized to JSON
userSchema.set('toJSON', {
  transform(_doc, ret) {
    delete ret.passwordHash;
    delete ret.passwordChangedAt;
    return ret;
  },
});

const User = mongoose.model('User', userSchema);

export default User;
