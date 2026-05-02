const mongoose = require("mongoose");
const dotenv = require("dotenv");
const path = require("path");

dotenv.config({ path: path.join(__dirname, "../.env") });

const mongoURI = process.env.MONGO_URI || "mongodb://localhost:27017/ProjectManagement";

const cleanup = async () => {
  try {
    console.log("🔗 Connecting to MongoDB...");
    await mongoose.connect(mongoURI);
    console.log("✅ Connected.");

    const db = mongoose.connection.db;
    
    console.log("🧹 Removing isDeleted and deletedAt from taskreports...");
    const res1 = await db.collection("taskreports").updateMany(
      {},
      { $unset: { isDeleted: "", deletedAt: "" } }
    );
    console.log(`   Updated ${res1.modifiedCount} documents.`);

    console.log("🧹 Removing isDeleted and deletedAt from taskreportreviews...");
    const res2 = await db.collection("taskreportreviews").updateMany(
      {},
      { $unset: { isDeleted: "", deletedAt: "" } }
    );
    console.log(`   Updated ${res2.modifiedCount} documents.`);

    console.log("\n✨ Database cleanup complete.");
    process.exit(0);
  } catch (error) {
    console.error("❌ Cleanup failed:", error);
    process.exit(1);
  }
};

cleanup();
