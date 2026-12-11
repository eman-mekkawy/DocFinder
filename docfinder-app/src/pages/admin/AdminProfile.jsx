import { useState } from "react";
import { Mail, ShieldCheck } from "lucide-react";
import "../../styles/admin.css";

export default function AdminProfile() {
  const [profile, setProfile] = useState({
    fullName: "System Administrator",
    roleTitle: "System Super Admin",
    badgeText: "Full Access",
    email: "admin@docfinder.com",
    phone: "+20 1000000000",
    accessLevel: "Role: Master Control",
  });

  const [profileForm, setProfileForm] = useState({
    fullName: "System Administrator",
    email: "admin@docfinder.com",
    phone: "+20 1000000000",
  });

  const [passwordForm, setPasswordForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });

  const [profileMessage, setProfileMessage] = useState("");
  const [passwordStatus, setPasswordStatus] = useState({ type: "", text: "" });

  const initials = profile.fullName
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("");

  const handleProfileSubmit = (e) => {
    e.preventDefault();
    if (!profileForm.fullName.trim() || !profileForm.email.trim()) return;

    setProfile((prev) => ({
      ...prev,
      fullName: profileForm.fullName.trim(),
      email: profileForm.email.trim(),
      phone: profileForm.phone.trim(),
    }));
    setProfileMessage("Profile information updated successfully.");
  };

  const handlePasswordSubmit = (e) => {
    e.preventDefault();
    if (!passwordForm.currentPassword || !passwordForm.newPassword) {
      setPasswordStatus({
        type: "danger",
        text: "Please enter current and new passwords.",
      });
      return;
    }

    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      setPasswordStatus({
        type: "danger",
        text: "New password and confirmation do not match.",
      });
      return;
    }

    setPasswordStatus({
      type: "success",
      text: "Password updated successfully.",
    });
    setPasswordForm({
      currentPassword: "",
      newPassword: "",
      confirmPassword: "",
    });
  };

  return (
    <div>
      <header className="d-flex justify-content-between align-items-center bg-white px-4 py-3 rounded-4 shadow-sm mb-4 flex-wrap gap-3">
        <div>
          <h1 className="h4 fw-bold text-dark mb-0">Admin Profile</h1>
          <p className="text-muted small mb-0">
            Manage your personal information and security credentials.
          </p>
        </div>
        <div className="d-flex align-items-center gap-3">
          <span className="badge bg-secondary rounded-circle p-3 fw-bold">
            {initials || "AD"}
          </span>
        </div>
      </header>

      <div className="row g-4">
        <div className="col-md-4">
          <div className="card custom-card p-4 text-center">
            <span className="badge bg-dark text-white rounded-circle p-4 mx-auto mb-3 fw-bold fs-4">
              {initials || "AD"}
            </span>
            <h5 className="fw-bold text-dark mb-1">{profile.fullName}</h5>
            <p className="text-muted small mb-3">{profile.roleTitle}</p>
            <span className="badge btn-teal px-3 py-2 rounded-pill mb-3">
              {profile.badgeText}
            </span>
            <hr className="text-muted opacity-25" />
            <div className="text-start small text-secondary d-flex flex-column gap-2">
              <div className="d-flex align-items-center gap-2">
                <Mail size={15} />
                <span>{profile.email}</span>
              </div>
              <div className="d-flex align-items-center gap-2">
                <ShieldCheck size={15} />
                <span>{profile.accessLevel}</span>
              </div>
            </div>
          </div>
        </div>

        <div className="col-md-8">
          <div className="card custom-card p-4 mb-4">
            <h5 className="fw-bold text-dark mb-3">Edit Profile Information</h5>
            {profileMessage && (
              <div className="alert alert-success py-2 px-3 rounded-3">
                {profileMessage}
              </div>
            )}
            <form onSubmit={handleProfileSubmit}>
              <div className="row g-3 mb-3">
                <div className="col-md-6">
                  <label className="form-label text-secondary small fw-bold">
                    Full Name
                  </label>
                  <input
                    type="text"
                    className="form-control"
                    value={profileForm.fullName}
                    onChange={(e) =>
                      setProfileForm({ ...profileForm, fullName: e.target.value })
                    }
                    required
                  />
                </div>
                <div className="col-md-6">
                  <label className="form-label text-secondary small fw-bold">
                    Email Address
                  </label>
                  <input
                    type="email"
                    className="form-control"
                    value={profileForm.email}
                    onChange={(e) =>
                      setProfileForm({ ...profileForm, email: e.target.value })
                    }
                    required
                  />
                </div>
              </div>
              <div className="mb-3">
                <label className="form-label text-secondary small fw-bold">
                  Phone Number
                </label>
                <input
                  type="text"
                  className="form-control"
                  value={profileForm.phone}
                  onChange={(e) =>
                    setProfileForm({ ...profileForm, phone: e.target.value })
                  }
                />
              </div>
              <button type="submit" className="btn btn-teal px-4 py-2">
                Update Profile
              </button>
            </form>
          </div>

          <div className="card custom-card p-4">
            <h5 className="fw-bold text-dark mb-3">Change Password</h5>
            {passwordStatus.text && (
              <div
                className={`alert alert-${passwordStatus.type} py-2 px-3 rounded-3`}
              >
                {passwordStatus.text}
              </div>
            )}
            <form onSubmit={handlePasswordSubmit}>
              <div className="mb-3">
                <label className="form-label text-secondary small fw-bold">
                  Current Password
                </label>
                <input
                  type="password"
                  className="form-control"
                  value={passwordForm.currentPassword}
                  onChange={(e) =>
                    setPasswordForm({
                      ...passwordForm,
                      currentPassword: e.target.value,
                    })
                  }
                />
              </div>
              <div className="row g-3 mb-3">
                <div className="col-md-6">
                  <label className="form-label text-secondary small fw-bold">
                    New Password
                  </label>
                  <input
                    type="password"
                    className="form-control"
                    value={passwordForm.newPassword}
                    onChange={(e) =>
                      setPasswordForm({
                        ...passwordForm,
                        newPassword: e.target.value,
                      })
                    }
                  />
                </div>
                <div className="col-md-6">
                  <label className="form-label text-secondary small fw-bold">
                    Confirm New Password
                  </label>
                  <input
                    type="password"
                    className="form-control"
                    value={passwordForm.confirmPassword}
                    onChange={(e) =>
                      setPasswordForm({
                        ...passwordForm,
                        confirmPassword: e.target.value,
                      })
                    }
                  />
                </div>
              </div>
              <button type="submit" className="btn btn-dark px-4 py-2">
                Change Password
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}