const mongoose = require("mongoose");
mongoose.connect("mongodb://localhost:27017/docfinder", { useNewUrlParser: true, useUnifiedTopology: true });
const db = mongoose.connection;
db.once("open", () => {
  db.collection("clinics").find({ id: { $type: "number" } }).toArray().then(clinics => {
    console.log("Clinics with numeric id:");
    clinics.forEach(c => console.log(" -", c.name, "id:", c.id, "image:", c.image));
    mongoose.disconnect();
  }).catch(e => console.error(e)).finally(() => mongoose.disconnect());
});