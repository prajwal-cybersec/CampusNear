import dotenv from 'dotenv';
import mongoose from 'mongoose';
import Category from '../models/Category.js';

dotenv.config();

// You can edit this list any time and run the script again
const categories = [
  'Food & Restaurants',
  'Cafes & Bakeries',
  'Pharmacy',
  'Hospitals & Clinics',
  'Stationery & Xerox',
  'Grocery & Supermarket',
  'Laundry',
  'Salon & Barber',
  'Electronics & Repair',
  'PG & Hostels',
  'ATM & Banking',
  'Other',
];

// "Food & Restaurants" becomes "food-restaurants"
function makeSlug(name) {
  return name
    .toLowerCase()
    .replace(/&/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

async function seedCategories() {
  try {
    await mongoose.connect(process.env.MONGO_URI);

    let added = 0;
    for (const name of categories) {
      const slug = makeSlug(name);
      const exists = await Category.findOne({ slug });
      if (!exists) {
        await Category.create({ name, slug });
        added++;
      }
    }

    console.log(`Done. ${added} new categories added, ${categories.length - added} already existed.`);
    process.exit(0);
  } catch (error) {
    console.error('Seeding failed:', error.message);
    process.exit(1);
  }
}

seedCategories();