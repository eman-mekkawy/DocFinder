const {
  getApprovedClinics,
  getAllClinicsWithProof,
  getClinicById: findClinicById,
  createClinic: insertClinic,
  deleteClinicById,
  setClinicApproval,
  findClinicByUserId,
} = require("../repositories/clinicRepository");
const { hasAdminPermission } = require("../utils/permissions");

function canManageClinic(user, clinic) {
  if (!user || !clinic) return false;
  if (user.role === "admin") return true;
  if (user.role !== "clinic_manager") return false;

  if (clinic.userId && String(clinic.userId) === String(user._id)) {
    return true;
  }
  if (user.profileId != null && Number(user.profileId) === Number(clinic.id)) {
    return true;
  }
  return Boolean(
    user.clinicName &&
    clinic.name &&
    String(user.clinicName).trim().toLowerCase() ===
      String(clinic.name).trim().toLowerCase(),
  );
}

function resolveClinicId(rawId) {
  const numericId = Number(rawId);
  return Number.isNaN(numericId) ? rawId : numericId;
}

async function getClinics(req, res) {
  try {
    const clinics = await getApprovedClinics();
    return res.status(200).json({ clinics });
  } catch (err) {
    return res.status(500).json({ error: "Failed to load clinics" });
  }
}

async function getClinicById(req, res) {
  try {
    const clinic = await findClinicById(resolveClinicId(req.params.id));
    if (!clinic) {
      return res.status(404).json({ error: "Clinic not found" });
    }

    const user = req.user;
    const isAdmin = Boolean(user && user.role === "admin");
    const isOwner =
      Boolean(user) &&
      (String(clinic.userId) === String(user._id) ||
        (user.profileId != null &&
          Number(user.profileId) === Number(clinic.id)));

    if (clinic.approved === false && !isAdmin && !isOwner) {
      return res.status(404).json({ error: "Clinic not found" });
    }

    return res.status(200).json({ clinic });
  } catch (err) {
    return res.status(500).json({ error: "Failed to load clinic details" });
  }
}

async function getAdminClinics(req, res) {
  try {
    const clinics = await getAllClinicsWithProof();
    return res.status(200).json({ clinics });
  } catch (err) {
    return res.status(500).json({ error: "Failed to load clinics" });
  }
}

async function getPendingClinics(req, res) {
  try {
    const clinics = await getPendingClinicsWithProof();
    return res.status(200).json({ clinics });
  } catch (err) {
    return res.status(500).json({ error: "Failed to load pending clinics" });
  }
}

async function approveClinic(req, res) {
  try {
    const clinic = await setClinicApproval(
      resolveClinicId(req.params.id),
      true,
      "approved",
    );
    if (!clinic) {
      return res.status(404).json({ error: "Clinic not found" });
    }
    return res.status(200).json({
      message: "Clinic approved successfully",
      clinic,
    });
  } catch (err) {
    return res.status(500).json({ error: "Failed to approve clinic" });
  }
}

async function rejectClinic(req, res) {
  try {
    const clinic = await setClinicApproval(
      resolveClinicId(req.params.id),
      false,
      "rejected",
    );
    if (!clinic) {
      return res.status(404).json({ error: "Clinic not found" });
    }
    return res.status(200).json({
      message: "Clinic rejected",
      clinic,
    });
  } catch (err) {
    return res.status(500).json({ error: "Failed to reject clinic" });
  }
}

async function createClinic(req, res) {
  try {
    const user = req.user;
    if (!user) {
      return res.status(401).json({ error: "Not authorized" });
    }

    if (user.role === "admin" && !hasAdminPermission(user, "manage_clinics")) {
      return res.status(403).json({
        error: "Access denied: manage_clinics permission required",
      });
    }

    const { name, location, address, phone, workingHours, workingDays, proof } =
      req.body;
    if (!name || !name.trim()) {
      return res.status(400).json({ error: "Clinic name is required" });
    }

    const isManager = user.role === "clinic_manager";
    if (isManager) {
      const ownedClinic = await findClinicByUserId(user._id);
      const profileClinicId = Number(user.profileId);
      const profileClinic =
        user.profileId != null && !Number.isNaN(profileClinicId)
          ? await findClinicById(profileClinicId)
          : null;

      if (ownedClinic || profileClinic) {
        return res
          .status(409)
          .json({ error: "This account already manages a clinic" });
      }
    }

    const clinic = await insertClinic({
      name: name.trim(),
      location: (location || "Cairo").trim(),
      address: (address || location || "Cairo, Egypt").trim(),
      phone: (phone || "01000000000").trim(),
      workingHours: (workingHours || "09:00 AM - 09:00 PM").trim(),
      workingDays: workingDays || [
        "Sun",
        "Mon",
        "Tue",
        "Wed",
        "Thu",
        "Fri",
        "Sat",
      ],
      userId: isManager ? user._id : null,
      approved: !isManager,
      status: isManager ? "pending" : "approved",
      proof: typeof proof === "string" ? proof : "",
    });

    return res.status(201).json({ clinic });
  } catch (err) {
    if (err && err.code === 11000) {
      return res
        .status(409)
        .json({ error: "A clinic profile already exists for this account" });
    }
    return res.status(500).json({ error: "Failed to create clinic" });
  }
}

async function deleteClinic(req, res) {
  try {
    const user = req.user;
    if (!user) {
      return res.status(401).json({ error: "Not authorized" });
    }

    if (user.role === "admin" && !hasAdminPermission(user, "manage_clinics")) {
      return res.status(403).json({
        error: "Access denied: manage_clinics permission required",
      });
    }

    const queryId = resolveClinicId(req.params.id);

    const clinic = await findClinicById(queryId);
    if (!clinic) {
      return res.status(404).json({ error: "Clinic not found" });
    }

    if (!canManageClinic(user, clinic)) {
      return res.status(403).json({ error: "You cannot delete this clinic" });
    }

    const deleted = await deleteClinicById(queryId);
    if (!deleted) {
      return res.status(404).json({ error: "Clinic not found" });
    }

    return res.status(200).json({ message: "Clinic deleted successfully" });
  } catch (err) {
    return res.status(500).json({ error: "Failed to delete clinic" });
  }
}

module.exports = {
  getClinics,
  getClinicById,
  getAdminClinics,
  getPendingClinics,
  approveClinic,
  rejectClinic,
  createClinic,
  deleteClinic,
};
