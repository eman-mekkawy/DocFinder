const mongoose = require("mongoose");
mongoose.connect("mongodb://localhost:27017/docfinder", { useNewUrlParser: true, useUnifiedTopology: true });
const db = mongoose.connection;
db.once("open", () => {
  db.collection("clinics").find({ id: { $not: { $type: "number" } } }).toArray().then(c => {
    console.log("Legacy clinics (non-numeric id):");
    c.forEach(x => console.log(" -", x.name, "id:", x.id, "image:", x.image));
    mongoose.disconnect();
  }).catch(e => console.error(e)).finally(() => mongoose.disconnect());
});