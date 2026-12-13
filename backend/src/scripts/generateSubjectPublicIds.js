
require("dotenv").config();

const mongoose = require("mongoose");
const crypto = require("crypto");

const connectDB = require("../config/db");
const Subject = require("../models/Subject");

const generatePublicId = () => {
  return crypto.randomBytes(12).toString("hex");
};

const migrateSubjects = async () => {
  try {
    await connectDB();

    const subjects = await Subject.find({
      $or: [
        { publicId: { $exists: false } },
        { publicId: null },
        { publicId: "" }
      ]
    });

    console.log(`Found ${subjects.length} subjects to migrate.`);

    let updated = 0;

    for (const subject of subjects) {
      let publicId;
      let isUnique = false;

      while (!isUnique) {
        publicId = generatePublicId();

        const existing = await Subject.exists({ publicId });

        if (!existing) {
          isUnique = true;
        }
      }

      subject.publicId = publicId;
      await subject.save();

      updated++;

      console.log(
        `Updated subject: ${subject.name} (${updated}/${subjects.length})`
      );
    }

    console.log("Subject public ID migration completed.");
    console.log(`Total updated: ${updated}`);
  } catch (error) {
    console.error("Subject migration failed:", error);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
};

migrateSubjects();
