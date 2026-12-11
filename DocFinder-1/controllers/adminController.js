const mongoose = require("mongoose");
const crypto = require("crypto");
const User = require("../models/users/User");
const Doctor = require("../models/doctor/Doctor");
const Clinic = require("../models/clinic/Clinic");
const Appointment = require("../models/appointment/Appointment");
const {
  findUserByEmail,
  findUserById,
  createUser,
  updateUserById,
  deleteUserById,
  findAdmins,
} = require("../repositories/userRepository");
const {
  findPatients,
  findPatientById,
  getBookingSummaries,
  deletePatientAppointments,
} = require("../repositories/patientRepository");
const {
  findAppointmentsForPatient,
} = require("../repositories/appointmentRepository");
const {
  ADMIN_PERMISSIONS,
  normalizePermissions,
  hasAdminPermission,
} = require("../utils/permissions");
const DAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const ACTIVE_APPOINTMENT = { $ne: "cancelled" };
function pad(value) {
  return String(value).padStart(2, "0");
}
function toIsoDate(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}
function dateAtOffset(offsetDays) {
  const date = new Date();
  date.setHours(12, 0, 0, 0);
  date.setDate(date.getDate() + offsetDays);
  return date;
}
function publicAdmin(user) {
  if (!user) return null;
  return {
    id: user._id,
    name: user.name,
    email: user.email,
    isSuperAdmin: Boolean(user.isSuperAdmin),
    permissions: Array.isArray(user.permissions) ? user.permissions : [],
    createdAt: user.createdAt,
  };
}

async function getDashboardStats(req, res) {
  try {
    const today = toIsoDate(new Date());
    const weekStart = toIsoDate(dateAtOffset(-6));
    const last30Days = dateAtOffset(-29);

    const [
      totalPatients,
      newPatients,
      activeDoctors,
      recentlyApprovedDoctors,
      pendingDoctors,
      totalClinics,
      pendingClinics,
      totalAdmins,
      dailyAppointments,
      totalAppointments,
      confirmedAppointments,
      cancelledAppointments,
      revenueRows,
      weeklyRows,
    ] = await Promise.all([
      User.countDocuments({ role: "patient" }),
      User.countDocuments({ role: "patient", createdAt: { $gte: last30Days } }),
      Doctor.countDocuments({ approved: true }),
      Doctor.countDocuments({
        approved: true,
        updatedAt: { $gte: last30Days },
      }),
      Doctor.countDocuments({ approved: false }),
      Clinic.countDocuments({ approved: { $ne: false } }),
      Clinic.countDocuments({ approved: false }),
      User.countDocuments({ role: "admin" }),
      Appointment.countDocuments({ date: today, status: ACTIVE_APPOINTMENT }),
      Appointment.countDocuments({}),
      Appointment.countDocuments({ status: "confirmed" }),
      Appointment.countDocuments({ status: "cancelled" }),
      Appointment.aggregate([
        { $match: { status: "completed" } },
        { $group: { _id: "$doctorId", appointments: { $sum: 1 } } },
        {
          $lookup: {
            from: Doctor.collection.name,
            localField: "_id",
            foreignField: "id",
            as: "doctor",
          },
        },
        { $unwind: { path: "$doctor", preserveNullAndEmptyArrays: true } },
        {
          $project: {
            amount: {
              $multiply: [
                "$appointments",
                { $ifNull: ["$doctor.consultationFee", 0] },
              ],
            },
          },
        },
        { $group: { _id: null, total: { $sum: "$amount" } } },
      ]),
      Appointment.aggregate([
        {
          $match: {
            status: ACTIVE_APPOINTMENT,
            date: { $gte: weekStart, $lte: today },
          },
        },
        { $group: { _id: "$date", count: { $sum: 1 } } },
      ]),
    ]);

    const weeklyCounts = new Map(
      weeklyRows.map((row) => [String(row._id), Number(row.count) || 0]),
    );
    const weeklyActivity = Array.from({ length: 7 }, (_, index) => {
      const date = dateAtOffset(index - 6);
      const iso = toIsoDate(date);
      return {
        date: iso,
        label: DAY_LABELS[date.getDay()],
        count: weeklyCounts.get(iso) || 0,
      };
    });
    const weeklyTotal = weeklyActivity.reduce((sum, day) => sum + day.count, 0);

    const totalRevenue =
      revenueRows && revenueRows.length ? Number(revenueRows[0].total) || 0 : 0;

    const canViewRevenue = hasAdminPermission(req.user, "view_analytics");

    return res.status(200).json({
      totals: {
        patients: totalPatients,
        activeDoctors,
        pendingDoctors,
        clinics: totalClinics,
        pendingClinics,
        admins: totalAdmins,
      },
      appointments: {
        today: dailyAppointments,
        total: totalAppointments,
        confirmed: confirmedAppointments,
        cancelled: cancelledAppointments,
        thisWeek: weeklyTotal,
      },
      revenue: canViewRevenue ? { total: totalRevenue, currency: "EGP" } : null,
      weeklyActivity,
      trends: {
        newPatients,
        recentlyApprovedDoctors,
      },
      generatedAt: new Date().toISOString(),
    });
  } catch (err) {
    return res
      .status(500)
      .json({ error: "Failed to load dashboard statistics" });
  }
}

async function getTeam(req, res) {
  try {
    const admins = await findAdmins();
    return res.status(200).json({ admins: admins.map(publicAdmin) });
  } catch (err) {
    return res.status(500).json({ error: "Failed to load admin team" });
  }
}

async function createAdmin(req, res) {
  try {
    const name = String(req.body.name || "").trim();
    const email = String(req.body.email || "")
      .trim()
      .toLowerCase();
    const password = String(req.body.password || "");
    const wantsSuperAdmin = Boolean(req.body.isSuperAdmin);

    if (!name || !email || !password) {
      return res
        .status(400)
        .json({ error: "Name, email, and password are required" });
    }
    if (password.length < 6) {
      return res
        .status(400)
        .json({ error: "Password must be at least 6 characters" });
    }
    if (wantsSuperAdmin && !req.user.isSuperAdmin) {
      return res
        .status(403)
        .json({ error: "Only a super admin can create another super admin" });
    }

    const existing = await findUserByEmail(email);
    if (existing) {
      return res.status(409).json({ error: "Email is already registered" });
    }

    const created = await createUser({
      name,
      email,
      password,
      role: "admin",
      isSuperAdmin: wantsSuperAdmin,
      permissions: wantsSuperAdmin
        ? [...ADMIN_PERMISSIONS]
        : normalizePermissions(req.body.permissions),
    });

    return res.status(201).json({
      message: "Admin account created successfully",
      admin: publicAdmin(created),
    });
  } catch (err) {
    if (err && err.code === 11000) {
      return res.status(409).json({ error: "Email is already registered" });
    }
    return res.status(500).json({ error: "Failed to create admin account" });
  }
}

async function updateAdmin(req, res) {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ error: "Invalid admin id" });
    }

    const target = await findUserById(req.params.id);
    if (!target || target.role !== "admin") {
      return res.status(404).json({ error: "Admin account not found" });
    }

    if (target.isSuperAdmin && !req.user.isSuperAdmin) {
      return res
        .status(403)
        .json({ error: "Only a super admin can modify a super admin" });
    }

    const updates = {};

    if (req.body.name !== undefined) {
      const name = String(req.body.name || "").trim();
      if (!name) {
        return res.status(400).json({ error: "Name cannot be empty" });
      }
      updates.name = name;
    }

    if (req.body.permissions !== undefined) {
      updates.permissions = normalizePermissions(req.body.permissions);
    }

    if (req.body.isSuperAdmin !== undefined) {
      const nextIsSuper = Boolean(req.body.isSuperAdmin);
      if (nextIsSuper !== Boolean(target.isSuperAdmin)) {
        if (!req.user.isSuperAdmin) {
          return res.status(403).json({
            error: "Only a super admin can change super admin access",
          });
        }
      }

      if (target.isSuperAdmin && !nextIsSuper) {
        const superAdminCount = await User.countDocuments({
          role: "admin",
          isSuperAdmin: true,
        });
        if (superAdminCount <= 1) {
          return res.status(400).json({
            error: "At least one super admin account is required",
          });
        }
      }

      updates.isSuperAdmin = nextIsSuper;
      if (nextIsSuper) {
        updates.permissions = [...ADMIN_PERMISSIONS];
      }
    }

    if (target.isSuperAdmin && updates.permissions && !updates.isSuperAdmin) {
      updates.permissions = [...ADMIN_PERMISSIONS];
    }

    const updated = await updateUserById(target._id, updates);
    if (!updated) {
      return res.status(404).json({ error: "Admin account not found" });
    }

    return res.status(200).json({
      message: "Admin account updated successfully",
      admin: publicAdmin(updated),
    });
  } catch (err) {
    return res.status(500).json({ error: "Failed to update admin account" });
  }
}

async function deleteAdmin(req, res) {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ error: "Invalid admin id" });
    }

    const target = await findUserById(req.params.id);
    if (!target || target.role !== "admin") {
      return res.status(404).json({ error: "Admin account not found" });
    }

    if (String(target._id) === String(req.user._id)) {
      return res
        .status(400)
        .json({ error: "You cannot delete your own admin account" });
    }

    if (target.isSuperAdmin) {
      if (!req.user.isSuperAdmin) {
        return res
          .status(403)
          .json({ error: "Only a super admin can delete a super admin" });
      }
      const superAdminCount = await User.countDocuments({
        role: "admin",
        isSuperAdmin: true,
      });
      if (superAdminCount <= 1) {
        return res.status(400).json({
          error: "At least one super admin account is required",
        });
      }
    }

    await deleteUserById(target._id);
    return res.status(200).json({
      message: "Admin account removed successfully",
      id: target._id,
    });
  } catch (err) {
    return res.status(500).json({ error: "Failed to delete admin account" });
  }
}

function publicPatient(user, summary) {
  if (!user) return null;
  return {
    id: user._id,
    name: user.name,
    email: user.email,
    phone: user.phone || "",
    preferredClinic:
      (summary && summary.preferredClinic) || user.preferredClinic || "",
    bookings: summary ? Number(summary.count) || 0 : 0,
    createdAt: user.createdAt,
  };
}

function summaryFor(patient, summaries) {
  if (!patient) return null;
  return (
    summaries.byId.get(String(patient._id)) ||
    summaries.byEmail.get(
      String(patient.email || "")
        .trim()
        .toLowerCase(),
    ) ||
    null
  );
}

async function getPatients(req, res) {
  try {
    const [patients, summaries] = await Promise.all([
      findPatients(),
      getBookingSummaries(),
    ]);

    return res.status(200).json({
      count: patients.length,
      patients: patients.map((patient) =>
        publicPatient(patient, summaryFor(patient, summaries)),
      ),
    });
  } catch (err) {
    return res.status(500).json({ error: "Failed to load patients" });
  }
}

async function getPatientById(req, res) {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ error: "Invalid patient id" });
    }

    const patient = await findPatientById(req.params.id);
    if (!patient) {
      return res.status(404).json({ error: "Patient not found" });
    }

    const [summaries, appointments] = await Promise.all([
      getBookingSummaries(),
      findAppointmentsForPatient(patient._id, patient.email),
    ]);

    return res.status(200).json({
      patient: publicPatient(patient, summaryFor(patient, summaries)),
      appointments,
    });
  } catch (err) {
    return res.status(500).json({ error: "Failed to load patient details" });
  }
}

async function createPatient(req, res) {
  try {
    const name = String(req.body.name || "").trim();
    const email = String(req.body.email || "")
      .trim()
      .toLowerCase();
    const phone = String(req.body.phone || "").trim();
    const preferredClinic = String(req.body.preferredClinic || "").trim();
    const requestedPassword = String(req.body.password || "");

    if (!name || !email) {
      return res
        .status(400)
        .json({ error: "Patient name and email are required" });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res
        .status(400)
        .json({ error: "A valid email address is required" });
    }
    if (requestedPassword && requestedPassword.length < 6) {
      return res
        .status(400)
        .json({ error: "Password must be at least 6 characters" });
    }

    const existing = await findUserByEmail(email);
    if (existing) {
      return res.status(409).json({ error: "Email is already registered" });
    }

    const temporaryPassword =
      requestedPassword || `Patient@${crypto.randomInt(100000, 1000000)}`;

    const created = await createUser({
      name,
      email,
      password: temporaryPassword,
      role: "patient",
      phone,
      preferredClinic,
    });

    const payload = {
      message: "Patient registered successfully",
      patient: publicPatient(created, {
        count: 0,
        preferredClinic,
      }),
    };
    if (!requestedPassword) {
      payload.temporaryPassword = temporaryPassword;
    }

    return res.status(201).json(payload);
  } catch (err) {
    if (err && err.code === 11000) {
      return res.status(409).json({ error: "Email is already registered" });
    }
    return res.status(500).json({ error: "Failed to register patient" });
  }
}

async function deletePatient(req, res) {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ error: "Invalid patient id" });
    }

    const patient = await findPatientById(req.params.id);
    if (!patient) {
      return res.status(404).json({ error: "Patient not found" });
    }

    await deletePatientAppointments(patient._id, patient.email);
    await deleteUserById(patient._id);

    return res.status(200).json({
      message: "Patient removed successfully",
      id: patient._id,
    });
  } catch (err) {
    return res.status(500).json({ error: "Failed to delete patient" });
  }
}

module.exports = {
  getDashboardStats,
  getTeam,
  createAdmin,
  updateAdmin,
  deleteAdmin,
  getPatients,
  getPatientById,
  createPatient,
  deletePatient,
};
