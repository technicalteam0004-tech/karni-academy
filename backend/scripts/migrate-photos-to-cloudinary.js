import '../config/env.js';
import mongoose from 'mongoose';
import Student from '../models/Student.js';
import Teacher from '../models/Teacher.js';
import Achiever from '../models/Achiever.js';
import { isCloudinaryConfigured } from '../utils/cloudinary.js';
import { storeAvatarMedia } from '../utils/mediaHelper.js';

const migrateCollection = async (Model, label, folder) => {
  const docs = await Model.find({})
    .select('_id profilePicUrl profilePicPublicId')
    .lean();

  let migrated = 0;
  let skipped = 0;
  let failed = 0;

  for (const doc of docs) {
    if (!doc.profilePicUrl || !doc.profilePicUrl.startsWith('data:image/')) {
      skipped += 1;
      continue;
    }

    const stored = await storeAvatarMedia(doc.profilePicUrl, {
      folder,
      publicId: String(doc._id),
    });

    if (!stored.valid || !stored.url) {
      failed += 1;
      console.warn(`[WARN] Failed migrating ${label} ${doc._id}: ${stored.message || 'unknown error'}`);
      continue;
    }

    await Model.updateOne(
      { _id: doc._id },
      { $set: { profilePicUrl: stored.url, profilePicPublicId: stored.publicId || '' } }
    );
    migrated += 1;
  }

  return { total: docs.length, migrated, skipped, failed };
};

const run = async () => {
  if (!isCloudinaryConfigured()) {
    console.error('[ERROR] Missing CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, or CLOUDINARY_API_SECRET.');
    process.exit(1);
  }

  await mongoose.connect(process.env.MONGO_URI);

  try {
    const summary = {
      students: await migrateCollection(Student, 'Student', 'karni-academy/students'),
      teachers: await migrateCollection(Teacher, 'Teacher', 'karni-academy/teachers'),
      achievers: await migrateCollection(Achiever, 'Achiever', 'karni-academy/achievers'),
    };
    console.log(JSON.stringify({ status: 'ok', summary }, null, 2));
  } finally {
    await mongoose.disconnect();
  }
};

run().catch((err) => {
  console.error('[ERROR] Cloudinary migration failed:', err.message);
  process.exit(1);
});
