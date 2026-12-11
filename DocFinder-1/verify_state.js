const mongoose = require("mongoose");
const MONGODB_URI = "mongodb://localhost:27017/docfinder";

async function verifyState() {
  await mongoose.connect(MONGODB_URI);
  const db = mongoose.connection.db;
  const colls = ["users", "doctors", "clinics", "appointments"];

  console.log("=== Final MongoDB State ===\n");

  for (const name of colls) {
    const count = await db.collection(name).countDocuments({});
    console.log(`${name}: ${count} documents`);
    if (count > 0) {
      const samples = await db.collection(name).find({}).limit(3).toArray();
      for (const doc of samples) {
        // Remove password from user samples
        const display = { ...doc };
        if (display.password) display.password = "[REDACTED]";
        if (display._id) delete display._id;
        console.log(`  Sample:`, JSON.stringify(display, null, 4).substring(0, 200));
      }
    }
  }

  // Verify clinic doctor counts
  console.log("\n=== Clinic Doctor Counts ===");
  const clinicList = await db.collection("clinics").find({ id: { $type: "number" } }).toArray();
  for (const clinic of clinicList) {
    const docCount = await db.collection("doctors").countDocuments({ approved: true, clinicId: clinic.id });
    console.log(`  "${clinic.name}" (id: ${clinic.id}): ${docCount} approved doctors, image: ${clinic.image}`);
  }

  // Verify all doctors are approved and have valid clinicId
  console.log("\n=== Doctor Validation ===");
  const allDoctors = await db.collection("doctors").find({ approved: true }).toArray();
  console.log(`Total approved doctors: ${allDoctors.length}`);

  let validClinic = 0;
  let missingClinic = 0;
  for (const d of allDoctors) {
    if (d.clinicId != null && typeof d.clinicId === "number") {
      validClinic++;
    } else {
      missingClinic++;
      console.log(`  Doctor "${d.name}" (id: ${d.id}) has no valid clinicId:`, d.clinicId);
    }
  }
  console.log(`Doctors with valid clinicId: ${validClinic}/${allDoctors.length}`);
  console.log(`Doctors missing clinicId: ${missingClinic}/${allDoctors.length}`);

  // Check for any legacy/non-numeric id doctors
  const legacyDoctors = await db.collection("doctors").find({ id: { $not: { $type: "number" } } }).toArray();
  console.log(`\nLegacy doctors (non-numeric id): ${legacyDoctors.length}`);
  if (legacyDoctors.length > 0) {
    legacyDoctors.forEach(d => console.log(`  - ${d.name}: id=${d.id}`));
  }

  // Check appointments
  console.log("\n=== Appointments ===");
  const apptCount = await db.collection("appointments").countDocuments({});
  console.log(`Total appointments: ${apptCount}`);
  const sampleAppts = await db.collection("appointments").find({}).limit(2).toArray();
  for (const a of sampleAppts) {
    const display = { ...a };
    if (display._id) delete display._id;
    console.log(`  Sample:`, JSON.stringify(display, null, 4).substring(0, 200));
  }

  // Verify image paths - check that all doctor image filenames match doc-N.jpg pattern
  console.log("\n=== Image Path Validation ===");
  const validPatterns = /^doc-\d+\.(jpg|jpeg|png)$/i;
  let validImages = 0;
  let invalidImages = 0;
  for (const d of allDoctors) {
    const filename = d.image?.split('/').pop() || '';
    if (validPatterns.test(filename)) {
      validImages++;
    } else {
      invalidImages++;
      console.log(`  Invalid image for "${d.name}": ${d.image}`);
    }
  }
  console.log(`Valid doctor images: ${validImages}/${allDoctors.length}`);
  console.log(`Invalid doctor images: ${invalidImages}/${allDoctors.length}`);

  // Check clinic images
  const clinicList2 = await db.collection("clinics").find({ id: { $type: "number" } }).toArray();
  const validClinicPatterns = /^(Al Noor Clinic|LifeCare Medical Center|Healthy Way Clinic|Bright Future Clinic|Heart Care Clinic|Skin Glow Clinic|Motion Plus Clinic|Golden Care Clinic)\.(png|jpe?g|webp)$/i;
  let validClinicImages = 0;
  let invalidClinicImages = 0;
  for (const c of clinicList2) {
    const filename = c.image?.split('/').pop() || '';
    if (validClinicPatterns.test(filename)) {
      validClinicImages++;
    } else {
      invalidClinicImages++;
      console.log(`  Invalid clinic image for "${c.name}": ${c.image}`);
    }
  }
  console.log(`Valid clinic images: ${validClinicImages}/${clinicList2.length}`);
  console.log(`Invalid clinic images: ${invalidClinicImages}/${clinics.length}`);

  await mongoose.disconnect();
  console.log("\n=== Verification complete ===");
}

verifyState().catch((e) => { console.error(e); process.exit(1); });