import mongoose from 'mongoose';

const shopSchema = new mongoose.Schema(
  {
    // The owner account that created this shop
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    name: {
      type: String,
      required: [true, 'Shop name is required'],
      trim: true,
      minlength: 2,
      maxlength: 100,
    },
    category: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Category',
      required: [true, 'Category is required'],
    },
    description: {
      type: String,
      required: [true, 'Description is required'],
      trim: true,
      maxlength: 1000,
    },
    phone: {
      type: String,
      required: [true, 'Contact number is required'],
      trim: true,
    },
    address: {
      type: String,
      required: [true, 'Address is required'],
      trim: true,
      maxlength: 300,
    },
    // GeoJSON point: coordinates are [longitude, latitude]
    location: {
      type: {
        type: String,
        enum: ['Point'],
        default: 'Point',
      },
      coordinates: {
        type: [Number],
        required: true,
      },
    },
    hours: {
      type: String,
      required: [true, 'Opening hours are required'],
      trim: true,
      maxlength: 200,
    },
    images: {
      type: [String], // image links; uploads are added later
      default: [],
    },
    // Visibility rule from the spec: only "approved" shops are shown to users
    status: {
      type: String,
      enum: ['pending', 'approved', 'rejected', 'suspended', 'archived'],
      default: 'pending',
    },
    // Why an admin rejected or suspended the shop (owner can see it)
    reviewReason: {
      type: String,
      default: '',
    },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
  },
  { timestamps: true }
);

// Lets MongoDB do map-based searches on location
shopSchema.index({ location: '2dsphere' });
// Speeds up listing approved shops
shopSchema.index({ status: 1, category: 1 });

const Shop = mongoose.model('Shop', shopSchema);

export default Shop;