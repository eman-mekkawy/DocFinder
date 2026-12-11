const mongoose = require("mongoose");
mongoose.connect("mongodb://localhost:27017/docfinder", { useNewUrlParser: true, useUnifiedTopology: true });
const db = mongoose.connection;
db.once("open", () => {
  // Delete legacy clinics without numeric id
  db.collection("clinics").deleteMany({ id: { $not: { $type: "number" } } }).then(result => {
    console.log("Deleted legacy clinics:", result.deletedCount);
    
    // Count clinics with numeric id
    db.collection("clinics").countDocuments({ id: { $type: "number" } }).then(count => {
      console.log("Clinics with numeric id:", count);
      
      // List them
      return db.collection("clinics").find({ id: { $type: "number" } }).toArray();
    }).then(clinics => {
      console.log("Clinic list:");
      clinics.forEach(c => console.log(" -", c.name, "id:", c.id));
      mongoose.disconnect();
    }).catch(e => console.error(e));
  }).catch(e => console.error(e));
});