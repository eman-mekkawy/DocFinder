import { useEffect, useMemo, useState } from "react";
import { ShieldCheck, Trash2, UserPlus } from "lucide-react";
import { teamApi } from "../../services/adminApi";
import {
  ADMIN_PERMISSIONS,
  PERMISSION_LABELS,
  hasAdminPermission,
} from "../../utils/adminPermissions";
import { getStoredUser } from "../../utils/patientAuth";
import "../../styles/admin.css";

const EMPTY_ADMIN_FORM = {
  name: "",
  email: "",
  password: "",
  isSuperAdmin: false,
  permissions: [],
};

export default function AdminSettings() {
  const currentUser = getStoredUser();
  const canManageTeam = hasAdminPermission(currentUser, "manage_admins");

  const [settings, setSettings] = useState({
    platformName: "DocFinder",
    supportEmail: "support@docfinder.com",
    maintenanceMode: "Disabled (Normal Operation)",
  });

  const [formData, setFormData] = useState({
    platformName: "DocFinder",
    supportEmail: "support@docfinder.com",
    maintenanceMode: "Disabled (Normal Operation)",
  });

  const [savedNotice, setSavedNotice] = useState("");

  const [team, setTeam] = useState([]);
  const [draftPermissions, setDraftPermissions] = useState({});
  const [teamLoading, setTeamLoading] = useState(Boolean(canManageTeam));
  const [teamError, setTeamError] = useState("");
  const [teamNotice, setTeamNotice] = useState("");
  const [reloadTick, setReloadTick] = useState(0);
  const [adminForm, setAdminForm] = useState(EMPTY_ADMIN_FORM);
  const [creating, setCreating] = useState(false);
  const [savingAdminId, setSavingAdminId] = useState("");

  useEffect(() => {
    if (!canManageTeam) return undefined;

    let active = true;
    teamApi
      .getAll()
      .then((admins) => {
        if (!active) return;
        setTeam(admins);
        setTeamError("");
        setDraftPermissions(
          Object.fromEntries(
            admins.map((admin) => [String(admin.id), admin.permissions || []])
          )
        );
      })
      .catch((err) => {
        if (active) setTeamError(err.message || "Could not load the admin team");
      })
      .finally(() => {
        if (active) setTeamLoading(false);
      });

    return () => {
      active = false;
    };
  }, [canManageTeam, reloadTick]);

  const handleSaveSettings = (e) => {
    e.preventDefault();
    if (!formData.platformName.trim() || !formData.supportEmail.trim()) return;

    const updated = {
      platformName: formData.platformName.trim(),
      supportEmail: formData.supportEmail.trim(),
      maintenanceMode: formData.maintenanceMode,
    };

    setSettings(updated);
    setSavedNotice(
      `Settings saved for ${updated.platformName} (${updated.maintenanceMode}).`
    );
  };

  const togglePermission = (adminId, permission) => {
    setDraftPermissions((prev) => {
      const current = prev[String(adminId)] || [];
      const next = current.includes(permission)
        ? current.filter((item) => item !== permission)
        : [...current, permission];
      return { ...prev, [String(adminId)]: next };
    });
  };

  const handleCreateAdmin = async (e) => {
    e.preventDefault();
    if (creating) return;
    setTeamError("");
    setTeamNotice("");

    if (!adminForm.name.trim() || !adminForm.email.trim() || !adminForm.password) {
      setTeamError("Name, email, and password are required.");
      return;
    }
    if (adminForm.password.length < 6) {
      setTeamError("Password must be at least 6 characters.");
      return;
    }

    setCreating(true);
    try {
      await teamApi.create({
        name: adminForm.name.trim(),
        email: adminForm.email.trim(),
        password: adminForm.password,
        isSuperAdmin: adminForm.isSuperAdmin,
        permissions: adminForm.isSuperAdmin ? ADMIN_PERMISSIONS : adminForm.permissions,
      });
      setAdminForm(EMPTY_ADMIN_FORM);
      setTeamNotice("Admin account created successfully.");
      setReloadTick((tick) => tick + 1);
    } catch (err) {
      setTeamError(err.message || "Could not create the admin account");
    } finally {
      setCreating(false);
    }
  };

  const handleSavePermissions = async (admin) => {
    const id = String(admin.id);
    setSavingAdminId(id);
    setTeamError("");
    setTeamNotice("");
    try {
      const updated = await teamApi.update(id, {
        permissions: draftPermissions[id] || [],
      });
      setTeam((prev) =>
        prev.map((item) => (String(item.id) === id ? { ...item, ...updated } : item))
      );
      setTeamNotice(`Permissions updated for ${admin.name}.`);
    } catch (err) {
      setTeamError(err.message || "Could not update permissions");
    } finally {
      setSavingAdminId("");
    }
  };

  const handleDeleteAdmin = async (admin) => {
    setTeamError("");
    setTeamNotice("");
    if (!window.confirm(`Remove admin access for ${admin.name}?`)) return;
    try {
      await teamApi.remove(admin.id);
      setTeam((prev) => prev.filter((item) => String(item.id) !== String(admin.id)));
      setTeamNotice(`Removed ${admin.name} from the admin team.`);
    } catch (err) {
      setTeamError(err.message || "Could not remove the admin account");
    }
  };

  const permissionOptions = useMemo(
    () =>
      ADMIN_PERMISSIONS.map((permission) => ({
        value: permission,
        label: PERMISSION_LABELS[permission] || permission,
      })),
    []
  );

  return (
    <div>
      <header className="d-flex justify-content-between align-items-center bg-white px-4 py-3 rounded-4 shadow-sm mb-4 flex-wrap gap-3">
        <div>
          <h1 className="h4 fw-bold text-dark mb-0">Admin Settings</h1>
          <p className="text-muted small mb-0">
            Manage platform configurations, security preferences, and admin profile.
          </p>
        </div>
        <div className="d-flex align-items-center gap-3">
          <span className="badge bg-secondary rounded-circle p-3 fw-bold">
            AD
          </span>
        </div>
      </header>

      {savedNotice && (
        <div className="alert alert-success py-2 px-3 rounded-3 mb-4">
          {savedNotice}
        </div>
      )}

      <div className="card custom-card p-4 mb-4">
        <h5 className="fw-bold text-dark mb-4">General Platform Settings</h5>
        <form onSubmit={handleSaveSettings}>
          <div className="row g-3 mb-3">
            <div className="col-md-6">
              <label className="form-label text-secondary small fw-bold">
                Platform Name
              </label>
              <input
                type="text"
                className="form-control"
                value={formData.platformName}
                onChange={(e) =>
                  setFormData({ ...formData, platformName: e.target.value })
                }
                required
              />
            </div>
            <div className="col-md-6">
              <label className="form-label text-secondary small fw-bold">
                Support Email
              </label>
              <input
                type="email"
                className="form-control"
                value={formData.supportEmail}
                onChange={(e) =>
                  setFormData({ ...formData, supportEmail: e.target.value })
                }
                required
              />
            </div>
          </div>

          <div className="mb-3">
            <label className="form-label text-secondary small fw-bold">
              System Maintenance Mode
            </label>
            <select
              className="form-select"
              value={formData.maintenanceMode}
              onChange={(e) =>
                setFormData({ ...formData, maintenanceMode: e.target.value })
              }
            >
              <option value="Disabled (Normal Operation)">
                Disabled (Normal Operation)
              </option>
              <option value="Enabled (Under Maintenance)">
                Enabled (Under Maintenance)
              </option>
            </select>
          </div>

          <button type="submit" className="btn btn-teal px-4 py-2">
            Save Changes
          </button>
        </form>
      </div>

      <div className="card custom-card p-4 mb-4">
        <h5 className="fw-bold text-dark mb-2">Active Configuration Summary</h5>
        <p className="text-muted small mb-0">
          Platform: <strong>{settings.platformName}</strong> | Support:{" "}
          <strong>{settings.supportEmail}</strong> | Status:{" "}
          <strong>{settings.maintenanceMode}</strong>
        </p>
      </div>

      {canManageTeam && (
        <div className="card custom-card p-4">
          <div className="d-flex justify-content-between align-items-center mb-3 flex-wrap gap-2">
            <div>
              <h5 className="fw-bold text-dark mb-1">Admin Team & Permissions</h5>
              <p className="text-muted small mb-0">
                Super admins have full access. Sub-admins can only open the
                sections you grant them.
              </p>
            </div>
            <span className="badge bg-teal text-white px-3 py-2">
              {team.length} admin{team.length === 1 ? "" : "s"}
            </span>
          </div>

          {teamError && (
            <div className="alert alert-danger py-2 px-3 rounded-3 mb-3">
              {teamError}
            </div>
          )}
          {teamNotice && (
            <div className="alert alert-success py-2 px-3 rounded-3 mb-3">
              {teamNotice}
            </div>
          )}

          <form onSubmit={handleCreateAdmin} className="border rounded-4 p-3 mb-4">
            <h6 className="fw-bold text-dark mb-3 d-flex align-items-center gap-2">
              <UserPlus size={16} /> Add admin account
            </h6>
            <div className="row g-3">
              <div className="col-md-4">
                <label className="form-label text-secondary small fw-bold">
                  Full Name
                </label>
                <input
                  type="text"
                  className="form-control"
                  value={adminForm.name}
                  onChange={(e) =>
                    setAdminForm({ ...adminForm, name: e.target.value })
                  }
                  required
                />
              </div>
              <div className="col-md-4">
                <label className="form-label text-secondary small fw-bold">
                  Email
                </label>
                <input
                  type="email"
                  className="form-control"
                  value={adminForm.email}
                  onChange={(e) =>
                    setAdminForm({ ...adminForm, email: e.target.value })
                  }
                  required
                />
              </div>
              <div className="col-md-4">
                <label className="form-label text-secondary small fw-bold">
                  Password
                </label>
                <input
                  type="password"
                  className="form-control"
                  value={adminForm.password}
                  onChange={(e) =>
                    setAdminForm({ ...adminForm, password: e.target.value })
                  }
                  minLength={6}
                  required
                />
              </div>
            </div>

            <div className="form-check my-3">
              <input
                type="checkbox"
                className="form-check-input"
                id="isSuperAdmin"
                checked={adminForm.isSuperAdmin}
                onChange={(e) =>
                  setAdminForm({ ...adminForm, isSuperAdmin: e.target.checked })
                }
              />
              <label className="form-check-label small fw-semibold" htmlFor="isSuperAdmin">
                Grant full super-admin access
              </label>
            </div>

            {!adminForm.isSuperAdmin && (
              <div className="row g-2 mb-3">
                {permissionOptions.map((option) => (
                  <div className="col-sm-6 col-lg-4" key={option.value}>
                    <div className="form-check">
                      <input
                        type="checkbox"
                        className="form-check-input"
                        id={`new-${option.value}`}
                        checked={adminForm.permissions.includes(option.value)}
                        onChange={() =>
                          setAdminForm((prev) => ({
                            ...prev,
                            permissions: prev.permissions.includes(option.value)
                              ? prev.permissions.filter((p) => p !== option.value)
                              : [...prev.permissions, option.value],
                          }))
                        }
                      />
                      <label
                        className="form-check-label small"
                        htmlFor={`new-${option.value}`}
                      >
                        {option.label}
                      </label>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <button type="submit" className="btn btn-teal px-4 py-2" disabled={creating}>
              {creating ? "Creating..." : "Create Admin"}
            </button>
          </form>

          {teamLoading ? (
            <p className="text-muted small mb-0">Loading admin team...</p>
          ) : team.length === 0 ? (
            <p className="text-muted small mb-0">No admin accounts found.</p>
          ) : (
            <div className="d-flex flex-column gap-3">
              {team.map((admin) => {
                const id = String(admin.id);
                const isSelf = String(admin.id) === String(currentUser?.id);
                return (
                  <div key={id} className="border rounded-4 p-3">
                    <div className="d-flex justify-content-between align-items-start flex-wrap gap-2 mb-2">
                      <div>
                        <div className="fw-bold text-dark">
                          {admin.name}
                          {isSelf && (
                            <span className="badge bg-light text-secondary ms-2">
                              You
                            </span>
                          )}
                        </div>
                        <div className="text-muted small">{admin.email}</div>
                      </div>
                      <div className="d-flex align-items-center gap-2">
                        <span
                          className={`badge ${
                            admin.isSuperAdmin ? "bg-teal" : "bg-secondary"
                          } text-white px-3 py-2`}
                        >
                          {admin.isSuperAdmin ? "Super Admin" : "Sub Admin"}
                        </span>
                        {!isSelf && (
                          <button
                            type="button"
                            className="btn btn-outline-danger btn-sm"
                            onClick={() => handleDeleteAdmin(admin)}
                            title="Remove admin"
                          >
                            <Trash2 size={15} />
                          </button>
                        )}
                      </div>
                    </div>

                    {admin.isSuperAdmin ? (
                      <p className="text-muted small mb-0 d-flex align-items-center gap-2">
                        <ShieldCheck size={15} className="text-teal" />
                        Full access to every admin section.
                      </p>
                    ) : (
                      <>
                        <div className="row g-2 mb-3">
                          {permissionOptions.map((option) => (
                            <div className="col-sm-6 col-lg-4" key={option.value}>
                              <div className="form-check">
                                <input
                                  type="checkbox"
                                  className="form-check-input"
                                  id={`${id}-${option.value}`}
                                  checked={(draftPermissions[id] || []).includes(
                                    option.value
                                  )}
                                  onChange={() =>
                                    togglePermission(id, option.value)
                                  }
                                />
                                <label
                                  className="form-check-label small"
                                  htmlFor={`${id}-${option.value}`}
                                >
                                  {option.label}
                                </label>
                              </div>
                            </div>
                          ))}
                        </div>
                        <button
                          type="button"
                          className="btn btn-teal btn-sm px-3"
                          onClick={() => handleSavePermissions(admin)}
                          disabled={savingAdminId === id}
                        >
                          {savingAdminId === id ? "Saving..." : "Save permissions"}
                        </button>
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
