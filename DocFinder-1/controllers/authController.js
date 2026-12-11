const jwt = require("jsonwebtoken");
const {
  findUserByEmail,
  findUserByEmailWithPassword,
  createUser,
  updateUserById,
  deleteUserById,
} = require("../repositories/userRepository");
const {
  createDoctor,
  deleteDoctorById,
  findDoctorById,
  findDoctorByUserId,
} = require("../repositories/doctorRepository");
const {
  createClinic,
  deleteClinicById,
  getClinicById,
} = require("../repositories/clinicRepository");
const { normalizeSchedule } = require("../utils/schedule");
const { ADMIN_PERMISSIONS } = require("../utils/permissions");

function generateToken(userId, role) {
  if (!process.env.JWT_SECRET) {
    throw new Error("JWT_SECRET is missing in .env");
  }
  return jwt.sign({ id: userId, role }, process.env.JWT_SECRET, {
    expiresIn: "7d",
  });
}

function formatUserResponse(user, extra = {}) {
  const payload = {
    id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    phone: user.phone || "",
    avatar: user.avatar || "/photos/default-avatar.png",
    clinicName: user.clinicName || "",
    specialty: user.specialty || "",
    healthPreferences: normalizeHealthPreferences(user.healthPreferences),
    profileId: user.profileId != null ? user.profileId : null,
    isSuperAdmin: Boolean(user.isSuperAdmin),
    permissions: Array.isArray(user.permissions) ? user.permissions : [],
  };

  if (user.role === "doctor" && typeof extra.approved === "boolean") {
    payload.approved = extra.approved;
  }

  if (user.role === "doctor" && extra.doctor) {
    payload.gender = extra.doctor.gender || "";
    payload.image = extra.doctor.avatar || "";
    if (extra.doctor.avatar) {
      payload.avatar = extra.doctor.avatar;
    }
  }

  return payload;
}

async function resolveDoctorProfile(user) {
  if (!user || user.role !== "doctor") return null;
  let doctor = null;
  if (user.profileId != null) {
    doctor = await findDoctorById(user.profileId);
  }
  if (!doctor && user._id) {
    doctor = await findDoctorByUserId(user._id);
  }
  return doctor || null;
}

function cleanText(value) {
  return value == null ? "" : String(value).trim();
}

const BLOOD_TYPES = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];

function normalizeHealthPreferences(value) {
  const source = value && typeof value === "object" ? value : {};
  return {
    allergies: cleanText(source.allergies),
    preferredSpecialty: cleanText(source.preferredSpecialty),
    bloodType: cleanText(source.bloodType),
    chronicConditions: cleanText(source.chronicConditions),
  };
}

function toNumberOr(value, fallback) {
  if (value === "" || value == null) return fallback;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function toNullableNumber(value) {
  if (value === "" || value == null) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function toStringList(value) {
  if (Array.isArray(value)) {
    return value.map((item) => cleanText(item)).filter(Boolean);
  }
  return cleanText(value)
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

async function createDoctorProfile(user, body) {
  const specialty = cleanText(body.specialty) || "General";
  const duration = toNumberOr(body.duration, 30);
  const scheduleSource =
    body.schedule && typeof body.schedule === "object" ? body.schedule : body;
  const schedule = normalizeSchedule(
    {
      workingDays: scheduleSource.workingDays,
      startTime: scheduleSource.startTime,
      endTime: scheduleSource.endTime,
      consultationDuration: scheduleSource.consultationDuration ?? duration,
    },
    duration,
  );

  const requestedClinicId = toNullableNumber(body.clinicId);
  const requestedClinic =
    requestedClinicId != null ? await getClinicById(requestedClinicId) : null;
  const linkedClinic =
    requestedClinic && requestedClinic.approved !== false
      ? requestedClinic
      : null;

  const payload = {
    userId: user._id,
    name: cleanText(body.name) || user.name,
    specialty,
    title: cleanText(body.title),
    gender: cleanText(body.gender),
    location:
      (linkedClinic && cleanText(linkedClinic.location)) ||
      cleanText(body.location) ||
      cleanText(body.city) ||
      "Cairo",
    area:
      (linkedClinic && cleanText(linkedClinic.area)) || cleanText(body.area),
    clinic:
      (linkedClinic && cleanText(linkedClinic.name)) ||
      cleanText(body.clinicName) ||
      cleanText(body.clinic) ||
      "Independent Clinic",
    clinicId: linkedClinic ? linkedClinic.id : null,
    consultationFee: toNumberOr(body.consultationFee ?? body.price, 300),
    rating: 0,
    reviews: 0,
    experienceYears: toNumberOr(body.experienceYears ?? body.experience, 0),
    duration: schedule.consultationDuration,
    schedule,
    tags: toStringList(body.tags),
    languages: toStringList(body.languages),
    about: cleanText(body.about),
    approved: false,
  };

  const avatar = cleanText(body.avatar);
  if (avatar) payload.avatar = avatar;

  const proof = cleanText(body.proof);
  if (proof) payload.proof = proof;

  return createDoctor(payload);
}

async function createClinicProfile(user, body) {
  const location = cleanText(body.location) || cleanText(body.city) || "Cairo";
  const name = cleanText(body.clinicName) || cleanText(body.name) || "Clinic";
  const workingDays = Array.isArray(body.workingDays)
    ? body.workingDays.map((day) => cleanText(day)).filter(Boolean)
    : [];

  const payload = {
    userId: user._id,
    name,
    location,
    area: cleanText(body.area),
    address: cleanText(body.address) || `${location}, Egypt`,
    phone: cleanText(body.phone) || "01000000000",
    workingHours:
      cleanText(body.workingHours) ||
      cleanText(body.hours) ||
      "09:00 AM - 09:00 PM",
    ...(workingDays.length ? { workingDays } : {}),
    approved: false,
    status: "pending",
    rating: 0,
    reviews: 0,
    color: cleanText(body.color) || "blue",
    mapUrl: cleanText(body.mapUrl),
  };

  const image = cleanText(body.image) || cleanText(body.avatar);
  if (image) payload.image = image;

  const proof = cleanText(body.proof);
  if (proof) payload.proof = proof;

  return createClinic(payload);
}

async function register(req, res) {
  try {
    const {
      name,
      email,
      password,
      role,
      phone,
      clinicName,
      specialty,
      avatar,
    } = req.body;

    if (!name || !email || !password) {
      return res
        .status(400)
        .json({ error: "Name, email, and password are required" });
    }

    const existingUser = await findUserByEmail(email);
    if (existingUser) {
      return res.status(409).json({ error: "Email is already registered" });
    }

    const allowedRoles = ["patient", "doctor", "clinic_manager"];
    const safeRole = allowedRoles.includes(role) ? role : "patient";

    const createdUser = await createUser({
      name,
      email,
      password,
      role: safeRole,
      phone: phone || "",
      clinicName: clinicName || "",
      specialty: specialty || "",
      avatar: avatar || "/photos/default-avatar.png",
    });

    let profileId = null;
    let doctorApproved;
    let doctorProfile = null;
    let cleanupProfile = null;

    try {
      if (safeRole === "doctor") {
        const doctor = await createDoctorProfile(createdUser, req.body);
        profileId = doctor.id;
        doctorProfile = doctor;
        doctorApproved = Boolean(doctor.approved);
        if (doctor.clinic) {
          createdUser.clinicName = doctor.clinic;
        }
        cleanupProfile = () => deleteDoctorById(doctor.id);
      } else if (safeRole === "clinic_manager") {
        const clinic = await createClinicProfile(createdUser, req.body);
        profileId = clinic.id;
        cleanupProfile = () => deleteClinicById(clinic.id);
      }

      if (profileId != null) {
        const userUpdates = { profileId };
        if (safeRole === "doctor" && createdUser.clinicName) {
          userUpdates.clinicName = createdUser.clinicName;
        }
        const linkedUser = await updateUserById(createdUser._id, userUpdates);
        if (!linkedUser) {
          throw new Error("Could not link the new profile to the user");
        }
      }
    } catch (profileError) {
      if (cleanupProfile) {
        try {
          await cleanupProfile();
        } catch (cleanupError) {}
      }
      try {
        await deleteUserById(createdUser._id);
      } catch (cleanupError) {}
      return res
        .status(500)
        .json({ error: "Failed to create account profile" });
    }

    if (profileId != null) {
      createdUser.profileId = profileId;
    }

    const token = generateToken(createdUser._id, createdUser.role);

    return res.status(201).json({
      message: "Account created successfully",
      token,
      user: formatUserResponse(createdUser, {
        approved: doctorApproved,
        doctor: doctorProfile,
      }),
    });
  } catch (err) {
    return res.status(500).json({ error: "Failed to register user" });
  }
}

async function login(req, res) {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: "Email and password are required" });
    }

    const user = await findUserByEmailWithPassword(email);
    if (!user) {
      return res.status(401).json({ error: "Invalid email or password" });
    }

    const isMatch = await user.matchPassword(password);
    if (!isMatch) {
      return res.status(401).json({ error: "Invalid email or password" });
    }

    let doctor = null;
    let approved = false;
    if (user.role === "doctor") {
      doctor = await resolveDoctorProfile(user);
      if (!doctor) {
        return res
          .status(403)
          .json({
            error: "Doctor account no longer exists. Please contact support.",
          });
      }
      approved = Boolean(doctor.approved);
    } else {
      doctor = await resolveDoctorProfile(user);
      approved = doctor ? Boolean(doctor.approved) : false;
    }

    const token = generateToken(user._id, user.role);

    return res.status(200).json({
      message: "Logged in successfully",
      token,
      user: formatUserResponse(user, { approved, doctor }),
    });
  } catch (err) {
    return res.status(500).json({ error: "Failed to login" });
  }
}

async function getMe(req, res) {
  const doctor = await resolveDoctorProfile(req.user);
  if (!doctor) {
    try {
      clearAuthSession();
    } catch (e) {}
    return res
      .status(403)
      .json({ error: "Doctor account no longer exists. Please log in again." });
  }
  const approved = Boolean(doctor.approved);
  return res.status(200).json({
    user: formatUserResponse(req.user, { approved, doctor }),
  });
}

async function updateProfile(req, res) {
  try {
    const { name, phone, avatar, clinicName, specialty } = req.body;
    const updates = {};

    if (name !== undefined) updates.name = name;
    if (phone !== undefined) updates.phone = phone;
    if (avatar !== undefined) updates.avatar = avatar;
    if (clinicName !== undefined) updates.clinicName = clinicName;
    if (specialty !== undefined) updates.specialty = specialty;

    const updatedUser = await updateUserById(req.user._id, updates);
    if (!updatedUser) {
      return res.status(404).json({ error: "User not found" });
    }

    const doctor = await resolveDoctorProfile(updatedUser);

    return res.status(200).json({
      message: "Profile updated successfully",
      user: formatUserResponse(updatedUser, { doctor }),
    });
  } catch (err) {
    return res.status(500).json({ error: "Failed to update profile" });
  }
}

async function seedDefaultUsers() {
  const defaultUsers = [
    {
      name: "System Admin",
      email: "admin@docfinder.com",
      password: "AdminPassword123",
      role: "admin",
      phone: "01000000001",
      isSuperAdmin: true,
      permissions: ADMIN_PERMISSIONS,
    },
    {
      name: "Al Noor Clinic Manager",
      email: "manager@docfinder.com",
      password: "ManagerPassword123",
      role: "clinic_manager",
      phone: "01000000002",
      clinicName: "Al Noor Medical Clinic",
    },
    {
      name: "Dr. Kareem Adel",
      email: "doctor@docfinder.com",
      password: "DoctorPassword123",
      role: "doctor",
      phone: "01000000004",
      clinicName: "Dr. Kareem Private Clinic",
      specialty: "Cardiology",
    },
    {
      name: "Sara Mohamed",
      email: "patient@docfinder.com",
      password: "PatientPassword123",
      role: "patient",
      phone: "01000000003",
    },
  ];

  for (const item of defaultUsers) {
    const existing = await findUserByEmail(item.email);
    if (!existing) {
      await createUser(item);
    }
  }
  console.log("Default users ready");
}

module.exports = {
  register,
  login,
  getMe,
  updateProfile,
  seedDefaultUsers,
};
