const mongoose = require("mongoose");
require("dotenv").config();

const cleanup = async () => {
  try {
    const mongoURI = process.env.MONGO_URI;
    if (!mongoURI) {
      console.error("MONGO_URI not found in .env");
      process.exit(1);
    }
    
    await mongoose.connect(mongoURI);
    console.log("Connected to MongoDB for cleanup...");

    const db = mongoose.connection.db;

    // Remove fields from tasks and activities
    const result = await db.collection("tasks").updateMany(
      {},
      {
        $unset: {
          actualStartDate: "",
          actualStartTime: "",
          actualEndDate: "",
          actualEndTime: "",
          completionDate: "",
          "activities.$[].actualStartDate": "",
          "activities.$[].actualStartTime": "",
          "activities.$[].actualEndDate": "",
          "activities.$[].actualEndTime": "",
          "activities.$[].completionDate": ""
        }
      }
    );

    console.log(`Successfully updated ${result.modifiedCount} tasks and cleared redundant fields.`);
    console.log("Cleanup completed successfully.");
    process.exit(0);
  } catch (error) {
    console.error("Cleanup failed:", error);
    process.exit(1);
  }
};

cleanup();
