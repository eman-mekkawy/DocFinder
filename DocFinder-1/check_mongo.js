const mongoose = require("mongoose");
require("dotenv").config();
(async () => {
  await mongoose.connect(process.env.MONGO_URI);
  const db = mongoose.connection.db;
  // List all collections
  const stats = await db.stats();
  console.log("DB stats:", JSON.stringify(stats, null, 2).substring(0, 500));
  // Check each known collection
  const colls = ["users", "doctors", "clinics", "appointments"];
  for (const name of colls) {
    const count = await db.collection(name).countDocuments({});
    console.log(`${name}: ${count} documents`);
    if (count > 0) {
      const samples = await db.collection(name).find({}).limit(2).toArray();
      console.log(`  Sample:`, JSON.stringify(samples, null, 4).substring(0, 300));
    }
  }
  await mongoose.disconnect();
})().catch((e) => { console.error(e); process.exit(1); });