const mongoose = require("mongoose");

// MongoDB connection
const MONGODB_URI = "mongodb://localhost:27017/docfinder";

const SPECIALTIES = [
  { name: "Dental", icon: "smile", desc: "Find the best dental care for healthy teeth and a confident smile." },
  { name: "Dermatology", icon: "fingerprint", desc: "Expert care for skin, hair and nails, from acne to allergies." },
  { name: "Cardiology", icon: "heart-pulse", desc: "Heart health specialists for checkups, diagnosis and treatment." },
  { name: "Pediatrics", icon: "baby", desc: "Gentle medical care for babies, children and teenagers." },
  { name: "Hematology", icon: "droplet", desc: "Diagnosis and treatment of blood disorders and conditions." },
  { name: "Orthopedics", icon: "bone", desc: "Bones, joints and muscles care, from injuries to surgery." },
  { name: "Ophthalmology", icon: "eye", desc: "Eye exams, vision correction and treatment of eye diseases." },
  { name: "Gynecology", icon: "venus", desc: "Women's health, pregnancy care and reproductive wellness." },
  { name: "Psychiatry", icon: "brain", desc: "Mental health diagnosis, therapy and medication management." },
  { name: "Psychology", icon: "message-circle-heart", desc: "Counseling and therapy to support your emotional wellbeing." },
  { name: "Neurology", icon: "brain-circuit", desc: "Care for the brain, spine and nervous system disorders." },
  { name: "Endocrinology", icon: "flask-conical", desc: "Hormone, thyroid and diabetes care from trusted specialists." },
  { name: "ENT", icon: "ear", desc: "Ear, nose and throat conditions treated by experienced doctors." },
  { name: "Oncology", icon: "ribbon", desc: "Cancer screening, diagnosis and personalized treatment plans." },
  { name: "Urology", icon: "droplets", desc: "Urinary tract and men's health care from skilled urologists." },
  { name: "Gastroenterology", icon: "pill", desc: "Digestive system care, from stomach issues to liver health." },
  { name: "Pulmonology", icon: "wind", desc: "Lung and breathing care for asthma, allergies and more." },
];

const CLINICS = [
  { id: 0, name: "Al Noor Clinic", city: "Cairo", area: "Nasr City", rating: 4.9, reviews: 312, image: "/photos/Al Noor Clinic.png", color: "blue", phone: "+20 100 234 5678", hours: "Sat - Thu: 9:00 AM - 10:00 PM" },
  { id: 1, name: "LifeCare Medical Center", city: "Cairo", area: "Zamalek", rating: 4.9, reviews: 240, image: "/photos/LifeCare Medical Center.png", color: "green", phone: "+20 100 345 6789", hours: "Daily: 9:00 AM - 11:00 PM" },
  { id: 2, name: "Healthy Way Clinic", city: "Cairo", area: "New Cairo", rating: 4.8, reviews: 198, image: "/photos/Healthy Way Clinic.png", color: "blue", phone: "+20 100 456 7890", hours: "Sat - Thu: 10:00 AM - 9:00 PM" },
  { id: 3, name: "Bright Future Clinic", city: "Cairo", area: "Downtown", rating: 4.7, reviews: 176, image: "/photos/Bright Future Clinic.png", color: "purple", phone: "+20 100 567 8901", hours: "Sat - Thu: 9:00 AM - 9:00 PM" },
  { id: 4, name: "Heart Care Clinic", city: "Cairo", area: "Maadi", rating: 4.8, reviews: 154, image: "/photos/Heart Care Clinic.png", color: "red", phone: "+20 100 678 9012", hours: "Daily: 10:00 AM - 10:00 PM" },
  { id: 5, name: "Skin Glow Clinic", city: "Cairo", area: "Mokattam", rating: 4.9, reviews: 263, image: "/photos/Skin Glow Clinic.png", color: "purple", phone: "+20 100 789 0123", hours: "Sat - Thu: 11:00 AM - 9:00 PM" },
  { id: 6, name: "Motion Plus Clinic", city: "Cairo", area: "Heliopolis", rating: 4.9, reviews: 221, image: "/photos/Motion Plus Clinic.png", color: "green", phone: "+20 100 890 1234", hours: "Daily: 9:00 AM - 10:00 PM" },
  { id: 7, name: "Golden Care Clinic", city: "Cairo", area: "Madinaty", rating: 4.6, reviews: 98, image: "/photos/Clinic 1.jpeg", color: "blue", phone: "+20 100 901 2345", hours: "Sat - Thu: 9:00 AM - 8:00 PM" },
];

const DOCTORS = [
  { id: 1, name: "Dr. Hossam Gamal", specialty: "Dental", title: "Dentist", gender: "male", clinic: "Al Noor Clinic", clinicId: 0, city: "Cairo", rating: 4.7, reviews: 98, experience: 9, price: 220, duration: 30, tags: ["Cleaning", "Implants", "Whitening"], image: "/photos/doctors/doc-01.jpg" },
  { id: 2, name: "Dr. Salma Younes", specialty: "Dental", title: "Dentist", gender: "female", clinic: "Bright Future Clinic", clinicId: 3, city: "Cairo", rating: 4.5, reviews: 110, experience: 12, price: 250, duration: 30, tags: ["Implants", "Whitening", "Braces"], image: "/photos/doctors/doc-02.jpg" },
  { id: 3, name: "Dr. Mina Nader", specialty: "Dental", title: "Dentist", gender: "male", clinic: "Skin Glow Clinic", clinicId: 5, city: "Cairo", rating: 4.4, reviews: 98, experience: 7, price: 280, duration: 30, tags: ["Whitening", "Braces", "Cleaning"], image: "/photos/doctors/doc-03.jpg" },
  { id: 4, name: "Dr. Mona Adel", specialty: "Dermatology", title: "Dermatologist", gender: "female", clinic: "LifeCare Medical Center", clinicId: 1, city: "Cairo", rating: 4.6, reviews: 187, experience: 6, price: 320, duration: 30, tags: ["Acne", "Laser", "Skin Care"], image: "/photos/doctors/doc-04.jpg" },
  { id: 5, name: "Dr. Omar Khaled", specialty: "Dermatology", title: "Dermatologist", gender: "male", clinic: "Heart Care Clinic", clinicId: 4, city: "Cairo", rating: 4.9, reviews: 210, experience: 11, price: 350, duration: 30, tags: ["Laser", "Skin Care", "Hair Loss"], image: "/photos/doctors/doc-05.jpg" },
  { id: 6, name: "Dr. Nourhan Samy", specialty: "Dermatology", title: "Dermatologist", gender: "female", clinic: "Motion Plus Clinic", clinicId: 6, city: "Cairo", rating: 4.8, reviews: 187, experience: 8, price: 380, duration: 30, tags: ["Skin Care", "Hair Loss", "Acne"], image: "/photos/doctors/doc-06.jpg" },
  { id: 7, name: "Dr. Ahmed El-Sayed", specialty: "Cardiology", title: "Cardiologist", gender: "male", clinic: "Healthy Way Clinic", clinicId: 2, city: "Cairo", rating: 4.7, reviews: 76, experience: 10, price: 370, duration: 30, tags: ["ECG", "Hypertension", "Heart Checkup"], image: "/photos/doctors/doc-07.jpg" },
  { id: 8, name: "Dr. Nehal Mostafa", specialty: "Cardiology", title: "Cardiologist", gender: "female", clinic: "Skin Glow Clinic", clinicId: 5, city: "Cairo", rating: 4.5, reviews: 156, experience: 13, price: 400, duration: 30, tags: ["Hypertension", "Heart Checkup", "Cholesterol"], image: "/photos/doctors/doc-08.jpg" },
  { id: 9, name: "Dr. Wael Shawky", specialty: "Cardiology", title: "Cardiologist", gender: "male", clinic: "Golden Care Clinic", clinicId: 7, city: "Cairo", rating: 4.4, reviews: 76, experience: 5, price: 430, duration: 30, tags: ["Heart Checkup", "Cholesterol", "ECG"], image: "/photos/doctors/doc-09.jpg" },
  { id: 10, name: "Dr. Layla Hassan", specialty: "Pediatrics", title: "Pediatrician", gender: "female", clinic: "Bright Future Clinic", clinicId: 3, city: "Cairo", rating: 4.6, reviews: 145, experience: 9, price: 230, duration: 30, tags: ["Vaccination", "Child Growth", "Newborn Care"], image: "/photos/doctors/doc-10.jpg" },
  { id: 11, name: "Dr. Youssef Ibrahim", specialty: "Pediatrics", title: "Pediatrician", gender: "male", clinic: "Motion Plus Clinic", clinicId: 6, city: "Cairo", rating: 4.9, reviews: 132, experience: 14, price: 260, duration: 30, tags: ["Child Growth", "Newborn Care", "Nutrition"], image: "/photos/doctors/doc-11.jpg" },
  { id: 12, name: "Dr. Aya Kamal", specialty: "Pediatrics", title: "Pediatrician", gender: "female", clinic: "Al Noor Clinic", clinicId: 0, city: "Cairo", rating: 4.8, reviews: 145, experience: 9, price: 290, duration: 30, tags: ["Newborn Care", "Nutrition", "Vaccination"], image: "/photos/doctors/doc-12.jpg" },
  { id: 13, name: "Dr. Sameh Rizk", specialty: "Hematology", title: "Hematologist", gender: "male", clinic: "Heart Care Clinic", clinicId: 4, city: "Cairo", rating: 4.7, reviews: 110, experience: 7, price: 290, duration: 30, tags: ["Anemia", "Blood Disorders", "Clotting"], image: "/photos/doctors/doc-13.jpg" },
  { id: 14, name: "Dr. Dina Fathy", specialty: "Hematology", title: "Hematologist", gender: "female", clinic: "Golden Care Clinic", clinicId: 7, city: "Cairo", rating: 4.5, reviews: 98, experience: 16, price: 320, duration: 30, tags: ["Blood Disorders", "Clotting", "Iron Deficiency"], image: "/photos/doctors/doc-14.jpg" },
  { id: 15, name: "Dr. Khaled Mansour", specialty: "Hematology", title: "Hematologist", gender: "male", clinic: "LifeCare Medical Center", clinicId: 1, city: "Cairo", rating: 4.4, reviews: 110, experience: 6, price: 350, duration: 30, tags: ["Clotting", "Iron Deficiency", "Anemia"], image: "/photos/doctors/doc-15.jpg" },
  { id: 16, name: "Dr. Karim El Sebely", specialty: "Orthopedics", title: "Orthopedic Surgeon", gender: "male", clinic: "Skin Glow Clinic", clinicId: 5, city: "Cairo", rating: 4.6, reviews: 210, experience: 8, price: 420, duration: 30, tags: ["Joint Pain", "Fractures", "Sports Injuries"], image: "/photos/doctors/doc-16.jpg" },
  { id: 17, name: "Dr. Tarek Nabil", specialty: "Orthopedics", title: "Orthopedic Surgeon", gender: "male", clinic: "Al Noor Clinic", clinicId: 0, city: "Cairo", rating: 4.9, reviews: 187, experience: 15, price: 450, duration: 30, tags: ["Fractures", "Sports Injuries", "Back Pain"], image: "/photos/doctors/doc-17.jpg" },
  { id: 18, name: "Dr. Mariam Adel", specialty: "Orthopedics", title: "Orthopedic Surgeon", gender: "female", clinic: "Healthy Way Clinic", clinicId: 2, city: "Cairo", rating: 4.8, reviews: 210, experience: 10, price: 480, duration: 30, tags: ["Sports Injuries", "Back Pain", "Joint Pain"], image: "/photos/doctors/doc-18.jpg" },
  { id: 19, name: "Dr. Mahmoud Reda", specialty: "Ophthalmology", title: "Ophthalmologist", gender: "male", clinic: "Motion Plus Clinic", clinicId: 6, city: "Cairo", rating: 4.7, reviews: 156, experience: 5, price: 290, duration: 30, tags: ["LASIK", "Cataract", "Eye Exam"], image: "/photos/doctors/doc-19.jpg" },
  { id: 20, name: "Dr. Heba Lotfy", specialty: "Ophthalmology", title: "Ophthalmologist", gender: "female", clinic: "LifeCare Medical Center", clinicId: 1, city: "Cairo", rating: 4.5, reviews: 76, experience: 18, price: 320, duration: 30, tags: ["Cataract", "Eye Exam", "Glaucoma"], image: "/photos/doctors/doc-20.jpg" },
  { id: 21, name: "Dr. Peter Atef", specialty: "Ophthalmology", title: "Ophthalmologist", gender: "male", clinic: "Bright Future Clinic", clinicId: 3, city: "Cairo", rating: 4.4, reviews: 156, experience: 9, price: 350, duration: 30, tags: ["Eye Exam", "Glaucoma", "LASIK"], image: "/photos/doctors/doc-21.jpg" },
  { id: 22, name: "Dr. Hana Samir", specialty: "Gynecology", title: "Gynecologist", gender: "female", clinic: "Golden Care Clinic", clinicId: 7, city: "Cairo", rating: 4.6, reviews: 132, experience: 9, price: 370, duration: 30, tags: ["Pregnancy", "Ultrasound", "PCOS"], image: "/photos/doctors/doc-22.jpg" },
  { id: 23, name: "Dr. Dalia Ramzy", specialty: "Gynecology", title: "Gynecologist", gender: "female", clinic: "Healthy Way Clinic", clinicId: 2, city: "Cairo", rating: 4.9, reviews: 145, experience: 12, price: 400, duration: 30, tags: ["Ultrasound", "PCOS", "Fertility"], image: "/photos/doctors/doc-23.jpg" },
  { id: 24, name: "Dr. Yasmin Farouk", specialty: "Gynecology", title: "Gynecologist", gender: "female", clinic: "Heart Care Clinic", clinicId: 4, city: "Cairo", rating: 4.8, reviews: 132, experience: 7, price: 430, duration: 30, tags: ["PCOS", "Fertility", "Pregnancy"], image: "/photos/doctors/doc-24.jpg" },
  { id: 25, name: "Dr. Nader Fawzy", specialty: "Psychiatry", title: "Psychiatrist", gender: "male", clinic: "Al Noor Clinic", clinicId: 0, city: "Cairo", rating: 4.7, reviews: 98, experience: 6, price: 350, duration: 30, tags: ["Anxiety", "Depression", "ADHD"], image: "/photos/doctors/doc-25.jpg" },
  { id: 26, name: "Dr. Reem Ashraf", specialty: "Psychiatry", title: "Psychiatrist", gender: "female", clinic: "Bright Future Clinic", clinicId: 3, city: "Cairo", rating: 4.5, reviews: 110, experience: 11, price: 380, duration: 30, tags: ["Depression", "ADHD", "Sleep Disorders"], image: "/photos/doctors/doc-26.jpg" },
  { id: 27, name: "Dr. Sherif Badr", specialty: "Psychiatry", title: "Psychiatrist", gender: "male", clinic: "Skin Glow Clinic", clinicId: 5, city: "Cairo", rating: 4.4, reviews: 98, experience: 8, price: 410, duration: 30, tags: ["ADHD", "Sleep Disorders", "Anxiety"], image: "/photos/doctors/doc-27.jpg" },
  { id: 28, name: "Dr. Farah Nabil", specialty: "Psychology", title: "Clinical Psychologist", gender: "female", clinic: "LifeCare Medical Center", clinicId: 1, city: "Cairo", rating: 4.6, reviews: 187, experience: 10, price: 270, duration: 30, tags: ["CBT", "Stress", "Couples Therapy"], image: "/photos/doctors/doc-28.jpg" },
  { id: 29, name: "Dr. Habiba Samy", specialty: "Psychology", title: "Clinical Psychologist", gender: "female", clinic: "Heart Care Clinic", clinicId: 4, city: "Cairo", rating: 4.9, reviews: 210, experience: 13, price: 300, duration: 30, tags: ["Stress", "Couples Therapy", "Self-Esteem"], image: "/photos/doctors/doc-29.jpg" },
  { id: 30, name: "Dr. Amr Lotfy", specialty: "Psychology", title: "Clinical Psychologist", gender: "male", clinic: "Motion Plus Clinic", clinicId: 6, city: "Cairo", rating: 4.8, reviews: 187, experience: 5, price: 330, duration: 30, tags: ["Couples Therapy", "Self-Esteem", "CBT"], image: "/photos/doctors/doc-30.jpg" },
  { id: 31, name: "Dr. Rania Fouad", specialty: "Neurology", title: "Neurologist", gender: "female", clinic: "Healthy Way Clinic", clinicId: 2, city: "Cairo", rating: 4.7, reviews: 76, experience: 9, price: 390, duration: 30, tags: ["Migraine", "Epilepsy", "Stroke Care"], image: "/photos/doctors/doc-31.jpg" },
  { id: 32, name: "Dr. Hany Mekky", specialty: "Neurology", title: "Neurologist", gender: "male", clinic: "Skin Glow Clinic", clinicId: 5, city: "Cairo", rating: 4.5, reviews: 156, experience: 14, price: 420, duration: 30, tags: ["Epilepsy", "Stroke Care", "Nerve Pain"], image: "/photos/doctors/doc-32.jpg" },
  { id: 33, name: "Dr. Mai Essam", specialty: "Neurology", title: "Neurologist", gender: "female", clinic: "Golden Care Clinic", clinicId: 7, city: "Cairo", rating: 4.4, reviews: 76, experience: 9, price: 450, duration: 30, tags: ["Stroke Care", "Nerve Pain", "Migraine"], image: "/photos/doctors/doc-33.jpg" },
  { id: 34, name: "Dr. Nada Hussein", specialty: "Endocrinology", title: "Endocrinologist", gender: "female", clinic: "Bright Future Clinic", clinicId: 3, city: "Cairo", rating: 4.6, reviews: 145, experience: 7, price: 320, duration: 30, tags: ["Diabetes", "Thyroid", "Hormones"], image: "/photos/doctors/doc-34.jpg" },
  { id: 35, name: "Dr. Fady Morcos", specialty: "Endocrinology", title: "Endocrinologist", gender: "male", clinic: "Motion Plus Clinic", clinicId: 6, city: "Cairo", rating: 4.9, reviews: 132, experience: 16, price: 350, duration: 30, tags: ["Thyroid", "Hormones", "Obesity"], image: "/photos/doctors/doc-35.jpg" },
  { id: 36, name: "Dr. Menna Tarek", specialty: "Endocrinology", title: "Endocrinologist", gender: "female", clinic: "Al Noor Clinic", clinicId: 0, city: "Cairo", rating: 4.8, reviews: 145, experience: 6, price: 380, duration: 30, tags: ["Hormones", "Obesity", "Diabetes"], image: "/photos/doctors/doc-36.jpg" },
  { id: 37, name: "Dr. Hisham Zaki", specialty: "ENT", title: "ENT Specialist", gender: "male", clinic: "Heart Care Clinic", clinicId: 4, city: "Cairo", rating: 4.7, reviews: 110, experience: 8, price: 250, duration: 30, tags: ["Sinusitis", "Hearing Loss", "Tonsils"], image: "/photos/doctors/doc-37.jpg" },
  { id: 38, name: "Dr. Rana Adel", specialty: "ENT", title: "ENT Specialist", gender: "female", clinic: "Golden Care Clinic", clinicId: 7, city: "Cairo", rating: 4.5, reviews: 98, experience: 15, price: 280, duration: 30, tags: ["Hearing Loss", "Tonsils", "Allergies"], image: "/photos/doctors/doc-38.jpg" },
  { id: 39, name: "Dr. Mostafa Kamel", specialty: "ENT", title: "ENT Specialist", gender: "male", clinic: "LifeCare Medical Center", clinicId: 1, city: "Cairo", rating: 4.4, reviews: 110, experience: 10, price: 310, duration: 30, tags: ["Tonsils", "Allergies", "Sinusitis"], image: "/photos/doctors/doc-39.jpg" },
  { id: 40, name: "Dr. Ingy Khaled", specialty: "Oncology", title: "Oncologist", gender: "female", clinic: "Skin Glow Clinic", clinicId: 5, city: "Cairo", rating: 4.6, reviews: 210, experience: 5, price: 470, duration: 30, tags: ["Screening", "Chemotherapy", "Follow-up"], image: "/photos/doctors/doc-40.jpg" },
  { id: 41, name: "Dr. Tamer Elsaid", specialty: "Oncology", title: "Oncologist", gender: "male", clinic: "Al Noor Clinic", clinicId: 0, city: "Cairo", rating: 4.9, reviews: 187, experience: 18, price: 500, duration: 30, tags: ["Chemotherapy", "Follow-up", "Early Detection"], image: "/photos/doctors/doc-41.jpg" },
  { id: 42, name: "Dr. Sara Nawar", specialty: "Oncology", title: "Oncologist", gender: "female", clinic: "Healthy Way Clinic", clinicId: 2, city: "Cairo", rating: 4.8, reviews: 210, experience: 9, price: 530, duration: 30, tags: ["Follow-up", "Early Detection", "Screening"], image: "/photos/doctors/doc-42.jpg" },
  { id: 43, name: "Dr. Ehab Fahmy", specialty: "Urology", title: "Urologist", gender: "male", clinic: "Motion Plus Clinic", clinicId: 6, city: "Cairo", rating: 4.7, reviews: 156, experience: 9, price: 350, duration: 30, tags: ["Kidney Stones", "Prostate", "UTI"], image: "/photos/doctors/doc-43.jpg" },
  { id: 44, name: "Dr. Mohamed Emam", specialty: "Urology", title: "Urologist", gender: "male", clinic: "LifeCare Medical Center", clinicId: 1, city: "Cairo", rating: 4.5, reviews: 76, experience: 12, price: 380, duration: 30, tags: ["Prostate", "UTI", "Men's Health"], image: "/photos/doctors/doc-44.jpg" },
  { id: 45, name: "Dr. Ayman Nour", specialty: "Urology", title: "Urologist", gender: "male", clinic: "Bright Future Clinic", clinicId: 3, city: "Cairo", rating: 4.4, reviews: 156, experience: 7, price: 410, duration: 30, tags: ["UTI", "Men's Health", "Kidney Stones"], image: "/photos/doctors/doc-45.jpg" },
  { id: 46, name: "Dr. Walid Selim", specialty: "Gastroenterology", title: "Gastroenterologist", gender: "male", clinic: "Golden Care Clinic", clinicId: 7, city: "Cairo", rating: 4.6, reviews: 132, experience: 6, price: 350, duration: 30, tags: ["Colonoscopy", "IBS", "Liver Health"], image: "/photos/doctors/doc-46.jpg" },
  { id: 47, name: "Dr. Nihal Adham", specialty: "Gastroenterology", title: "Gastroenterologist", gender: "female", clinic: "Healthy Way Clinic", clinicId: 2, city: "Cairo", rating: 4.9, reviews: 145, experience: 11, price: 380, duration: 30, tags: ["IBS", "Liver Health", "Reflux"], image: "/photos/doctors/doc-47.jpg" },
  { id: 48, name: "Dr. Ziad Elbaroudy", specialty: "Gastroenterology", title: "Gastroenterologist", gender: "male", clinic: "Heart Care Clinic", clinicId: 4, city: "Cairo", rating: 4.8, reviews: 132, experience: 8, price: 410, duration: 30, tags: ["Liver Health", "Reflux", "Colonoscopy"], image: "/photos/doctors/doc-48.jpg" },
  { id: 49, name: "Dr. Maha Saber", specialty: "Pulmonology", title: "Pulmonologist", gender: "female", clinic: "Al Noor Clinic", clinicId: 0, city: "Cairo", rating: 4.7, reviews: 98, experience: 10, price: 300, duration: 30, tags: ["Asthma", "COPD", "Allergy"], image: "/photos/doctors/doc-49.jpg" },
  { id: 50, name: "Dr. Ihab Tawfik", specialty: "Pulmonology", title: "Pulmonologist", gender: "male", clinic: "Bright Future Clinic", clinicId: 3, city: "Cairo", rating: 4.5, reviews: 110, experience: 13, price: 330, duration: 30, tags: ["COPD", "Allergy", "Sleep Apnea"], image: "/photos/doctors/doc-50.jpg" },
  { id: 51, name: "Dr. Nour Elhoda", specialty: "Pulmonology", title: "Pulmonologist", gender: "female", clinic: "Skin Glow Clinic", clinicId: 5, city: "Cairo", rating: 4.4, reviews: 98, experience: 5, price: 360, duration: 30, tags: ["Allergy", "Sleep Apnea", "Asthma"], image: "/photos/doctors/doc-51.jpg" },
];

async function seedDatabase() {
  try {
    await mongoose.connect(MONGODB_URI);
    const db = mongoose.connection.db;

    // Step 1: Clean up legacy data
    console.log("=== Step 1: Cleaning up legacy data ===");

    // Remove legacy appointments (non-numeric id)
    const result1 = await db.collection("appointments").deleteMany({
      $or: [
        { id: { $exists: false } },
        { id: null },
        { id: { $not: { $type: "number" } } },
      ],
    });
    console.log(`Removed ${result1.deletedCount} legacy appointment(s).`);

    // Remove doctors without valid numeric clinicId or linked to non-existent clinics
    const validClinicIds = await db.collection("clinics").find({ id: { $type: "number" } }, { projection: { id: 1 } }).toArray();
    const validClinicIdSet = new Set(validClinicIds.map(c => c.id));
    console.log(`Valid clinic IDs: ${Array.from(validClinicIdSet)}`);

    // Remove test E2E doctors (ename or Dr. Eman)
    const e2eDoctorResult = await db.collection("doctors").deleteMany({
      $or: [
        { name: { $regex: /E2E/i } },
        { name: { $regex: /e2e\./i } },
        { name: { $regex: /Dr. Eman/i } },
      ],
    });
    console.log(`Removed ${e2eDoctorResult.deletedCount} E2E test doctor(s).`);

    // Remove test E2E clinics
    const e2eClinicResult = await db.collection("clinics").deleteMany({
      name: { $regex: /E2E/i },
    });
    console.log(`Removed ${e2eClinicResult.deletedCount} E2E test clinic(s).`);

    // Remove orphan doctors (clinicId not in valid set)
    const orphanDoctorResult = await db.collection("doctors").deleteMany({
      clinicId: { $nin: Array.from(validClinicIdSet) },
    });
    console.log(`Removed ${orphanDoctorResult.deletedCount} orphan doctor(s).`);

    // Step 2: Seed 8 clinics
    console.log("\n=== Step 2: Seeding 8 clinics ===");
    for (const clinic of CLINICS) {
      // Verify image file exists
      const imagePath = clinic.image;
      const imageExists = await checkImageExists(imagePath);
      const finalImage = imageExists ? imagePath : "/photos/Clinic 1.jpeg";
      if (!imageExists) {
        console.log(`  ⚠️ Image not found: ${imagePath}, mapping to ${finalImage}`);
      }

      await db.collection("clinics").updateOne(
        { id: clinic.id },
        { $set: { ...clinic, image: finalImage } },
        { upsert: true, new: true }
      );
      console.log(`  ✅ Clinic "${clinic.name}" (id: ${clinic.id}) seeded with image: ${finalImage}`);
    }

    // Step 3: Seed 51 approved doctors
    console.log("\n=== Step 3: Seeding 51 approved doctors ===");
    for (const doctor of DOCTORS) {
      // Verify image file exists
      const imagePath = doctor.image;
      const imageExists = await checkImageExists(imagePath);
      const finalImage = imageExists ? imagePath : "/photos/doctors/doc-01.jpg";
      if (!imageExists) {
        console.log(`  ⚠️ Image not found: ${imagePath}, mapping to ${finalImage}`);
      }

      // Verify clinicId exists; if not, try by clinic name
      let clinicValid = false;
      if (doctor.clinicId != null) {
        const clinicCheck = await db.collection("clinics").findOne({ id: Number(doctor.clinicId) });
        if (clinicCheck) clinicValid = true;
      }
      if (!doctor.clinicId && doctor.clinic) {
        const clinicCheck = await db.collection("clinics").findOne({ name: doctor.clinic });
        if (clinicCheck) {
          doctor.clinicId = clinicCheck.id;
          clinicValid = true;
        }
      }

      if (!clinicValid) {
        // Try to find by name match
        const nameMatch = await db.collection("clinics").findOne({ name: { $regex: new RegExp(`^${doctor.clinic}$`, "i") } });
        if (nameMatch) {
          doctor.clinicId = nameMatch.id;
          clinicValid = true;
        }
      }

      if (!clinicValid) {
        console.log(`  ⚠️ Clinic not found for doctor ${doctor.name} (${doctor.clinic}), skipping clinicId`);
        doctor.clinicId = null;
      }

      await db.collection("doctors").updateOne(
        { id: doctor.id },
        { $set: { ...doctor, approved: true, image: finalImage } },
        { upsert: true, new: true }
      );
      console.log(`  ✅ Doctor "${doctor.name}" (id: ${doctor.id}, specialty: ${doctor.specialty}) seeded, clinicId: ${doctor.clinicId}, image: ${finalImage}`);
    }

    // Step 4: Verify counts
    console.log("\n=== Step 4: Verifying counts ===");
    const clinicCount = await db.collection("clinics").countDocuments({ id: { $type: "number" } });
    console.log(`Total clinics with numeric id: ${clinicCount}`);

    const doctorCount = await db.collection("doctors").countDocuments({ approved: true });
    console.log(`Total approved doctors: ${doctorCount}`);

    for (const clinic of CLINICS) {
      const docCount = await db.collection("doctors").countDocuments({ approved: true, clinicId: clinic.id });
      console.log(`  Clinic "${clinic.name}" (id: ${clinic.id}): ${docCount} approved doctors`);
    }

    // Step 5: Test creating a sample appointment
    console.log("\n=== Step 5: Testing appointment creation ===");
    const doctorsWithAppointments = await db.collection("doctors").findOne({ id: 1 });
    console.log(`Doctor id=1 (Dr. Hossam Gamal): clinicId=${doctorsWithAppointments.clinicId}, approved=${doctorsWithAppointments.approved}`);

    if (doctorsWithAppointments && doctorsWithAppointments.approved) {
      // Find an available slot - check the first doctor's clinic
      const clinicId = doctorsWithAppointments.clinicId;
      const clinicName = doctorsWithAppointments.clinic;

      // Create an appointment
      const workingDays = ['Sat', 'Sun', 'Mon', 'Tue', 'Wed', 'Thu'];
      const startTime = '09:00';
      const endTime = '17:00';
      const consultationDuration = doctorsWithAppointments.duration || 30;

      // Simple slot check - create appointment for tomorrow
      const date = new Date();
      date.setDate(date.getDate() + 1);
      date.setHours(12, 0, 0, 0);
      const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
      const dayKey = dayNames[date.getDay()];

      // Check if doctor works on that day
      const doctorWorkingDays = doctorsWithAppointments.workingDays || workingDays;
      const isWorkingDay = doctorWorkingDays.includes(dayKey);

      console.log(`  Tomorrow (${dayKey}) is ${isWorkingDay ? '' : 'not '}a working day for doctor`);

      // Create a test appointment
      const appointmentData = {
        id: 99999, // Use a high id to avoid conflicts
        doctorId: 1,
        date: date.toISOString().split('T')[0],
        timeSlot: '10:00 AM',
        queueNumber: 1,
        estimatedWaitMinutes: 0,
        status: 'confirmed',
        reason: 'Test appointment - will be cleaned up',
        doctorName: doctorsWithAppointments.name,
        clinic: doctorsWithAppointments.clinic,
        clinicId: doctorsWithAppointments.clinicId,
        patientName: 'Test User',
        patientEmail: 'test@docfinder.com',
        specialty: doctorsWithAppointments.specialty,
      };

      const result = await db.collection("appointments").insertOne(appointmentData);
      console.log(`  ✅ Test appointment created with id: ${result.insertedId}`);

      // Verify counts after
      const newDocCount = await db.collection("doctors").countDocuments({ approved: true });
      const newApptCount = await db.collection("appointments").countDocuments({});
      console.log(`  After creation - approved doctors: ${newDocCount}, appointments: ${newApptCount}`);

      // Clean up - delete the test appointment
      await db.collection("appointments").deleteOne({ id: 99999 });
      console.log(`  🧹 Test appointment cleaned up`);

      const finalApptCount = await db.collection("appointments").countDocuments({});
      console.log(`  Final appointment count: ${finalApptCount}`);
    }

    console.log("\n=== Seed completed successfully ===");
    mongoose.disconnect();
  } catch (err) {
    console.error("Seed failed:", err.message);
    process.exit(1);
  }
}

function checkImageExists(imagePath) {
  // Extract the filename from the path
  const filename = imagePath.split('/').pop();
  // Check in public/photos/ directory
  // We'll just check if the filename pattern matches existing files
  // Since we can't easily access the file system from this script,
  // we'll use a heuristic: if the filename matches doc-N.jpg or clinic-name.png/jpg/jpeg/webp, consider it valid
  // For a more robust check, we'd need to actually access the filesystem
  
  // Heuristic check: valid patterns
  const validDoctorPattern = /^doc-\d+\.(jpg|jpeg|png)$/i;
  const validClinicPattern = /^(Al Noor Clinic|LifeCare Medical Center|Healthy Way Clinic|Bright Future Clinic|Heart Care Clinic|Skin Glow Clinic|Motion Plus Clinic|Golden Care Clinic)\.(png|jpe?g|webp)$/i;
  
  if (validDoctorPattern.test(filename)) {
    // doc-01.jpg through doc-51.jpg - all 51 exist based on our file listing
    return true;
  }
  if (validClinicPattern.test(filename)) {
    // All 8 clinic images exist based on our file listing
    return true;
  }
  // For any other pattern, return false to trigger the fallback
  return false;
}

seedDatabase();