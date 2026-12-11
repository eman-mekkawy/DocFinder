import { useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { Heart, Stethoscope, ArrowLeft, ArrowRight, Eye, Mail } from 'lucide-react';
import { profileUrl } from '../../services/docfinderAuth';
import { apiLogin } from '../../services/authApi';
import { clearPatientSession, normalizeRole } from '../../utils/patientAuth';
import '../auth/Auth.css';

const ROLES = ['Patient', 'Doctor', 'Clinic'];

const ROLE_LABELS = {
  patient: 'Patient',
  doctor: 'Doctor',
  clinic: 'Clinic',
  admin: 'Admin',
};

function consumeNext(next, fallback) {
  if (
    next &&
    /^[a-zA-Z0-9 .\-_?=&%#/]+$/.test(next) &&
    !next.startsWith('http') &&
    !next.startsWith('//') &&
    next !== '/patient-profile'
  ) {
    return next;
  }
  return fallback;
}

function resolveTargetRoute(user, nextParam) {
  const role = normalizeRole(user?.role, 'patient');
  const defaultRoute =
    role === 'admin'
      ? '/admin/dashboard'
      : role === 'patient'
      ? '/patient-dashboard'
      : profileUrl(user);
  return consumeNext(typeof nextParam === 'string' ? nextParam : null, defaultRoute);
}

export default function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();

  const [role, setRole] = useState('Patient');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [forgotMode, setForgotMode] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [message, setMessage] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const nextParam = searchParams.get('next') || location.state?.from || null;
  const signupNext = consumeNext(nextParam, null);
  const signupTo = signupNext ? `/signup?next=${encodeURIComponent(signupNext)}` : '/signup';

  const showAuthMessage = (text, type) => setMessage({ text, type });

  const onLoginSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;

    try {
      setSubmitting(true);
      setMessage(null);

      const data = await apiLogin({ email: email.trim(), password });
      const user = data?.user || {};
      const actualRole = normalizeRole(user.role, 'patient');
      const expectedRole = normalizeRole(role, 'patient');

      if (actualRole !== 'admin' && actualRole !== expectedRole) {
        try {
          clearPatientSession();
          window.dispatchEvent(new Event('docfinder_auth_change'));
        } catch {
          return;
        }
        const actualLabel = ROLE_LABELS[actualRole] || actualRole;
        showAuthMessage(
          `This account is registered as a ${actualLabel}. Please switch to the "${actualLabel}" tab above to sign in.`,
          'error',
        );
        return;
      }

      const firstName = (user.name || 'User').trim().split(/\s+/)[0];
      showAuthMessage(`Welcome back, ${firstName}! Signing you in...`, 'success');

      const target = resolveTargetRoute(user, nextParam);
      window.setTimeout(() => {
        navigate(target, { replace: true });
      }, 600);
    } catch (err) {
      showAuthMessage(err.message || 'Invalid email or password.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const onForgotSubmit = (e) => {
    e.preventDefault();

    const cleanEmail = resetEmail.trim();
    if (cleanEmail === '') {
      showAuthMessage('Please enter your email address.', 'error');
      return;
    }

    showAuthMessage(`Password reset instructions will be sent to: ${cleanEmail}`, 'success');
  };

  return (
    <section className="auth-page">
      <div className="auth-container">
        <div className="auth-left">
          <Link to="/" className="auth-logo"><Heart size={18} /> DocFinder</Link>

          <div className="auth-intro">
            <span className="secure-label">&bull; Secure Healthcare Portal</span>

            <h1>
              Your Health<br /> Journey Starts<br /> Here
            </h1>

            <p>
              Access trusted doctors, book appointments instantly, and manage your health journey in one simple place.
            </p>

            <div className="expert-box">
              <span><Stethoscope size={22} /></span>
              <h3>Over 500+<br /> Expert Doctors</h3>
              <p>Verified specialists across Cairo and beyond.</p>
            </div>
          </div>

          <small>&copy; 2025 DocFinder. All rights reserved.</small>
        </div>

        <div className="auth-right">
          <button type="button" className="back-btn" onClick={() => navigate('/')}><ArrowLeft size={12} /> Back to Home</button>

          <div className="auth-form-box">
            <div className="auth-tabs">
              <Link to="/login" className="selected">Sign In</Link>
              <Link to={signupTo}>Sign Up</Link>
            </div>

            {!forgotMode ? (
              <form onSubmit={onLoginSubmit}>
                <h2>Welcome Back</h2>

                <p className="form-description">Choose your account type and enter your credentials</p>

                <div className="role-switch role-switch-3">
                  {ROLES.map((r) => (
                    <button
                      key={r}
                      type="button"
                      className={`role ${role === r ? 'active' : ''}`}
                      onClick={() => {
                        setRole(r);
                        setMessage(null);
                      }}
                    >
                      {r}
                    </button>
                  ))}
                </div>

                {message ? <p className={`auth-message is-${message.type}`}>{message.text}</p> : null}

                <label>Email Address</label>
                <input type="email" placeholder="name@example.com" value={email} onChange={(e) => setEmail(e.target.value)} required />

                <div className="password-title">
                  <label>Password</label>
                  <button type="button" className="forgot-link" onClick={() => { setMessage(null); setForgotMode(true); }}>
                    Forgot Password?
                  </button>
                </div>

                <div className="password-input">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    placeholder="Enter your password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                  <button type="button" onClick={() => setShowPassword((prev) => !prev)} aria-label="Show or hide password"><Eye size={16} /></button>
                </div>

                <label className="remember">
                  <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
                  Remember me for 30 days
                </label>

                <button type="submit" className="auth-submit" disabled={submitting}>
                  {submitting ? 'Signing In...' : 'Sign In'} <ArrowRight size={15} />
                </button>

                <div className="auth-divider">OR CONTINUE WITH</div>

                <div className="auth-social">
                  <button type="button">G Google</button>
                  <button type="button">&bull; Apple</button>
                </div>

                <p className="auth-bottom">
                  Don&apos;t have an account? <Link to={signupTo}>Sign Up</Link>
                </p>
              </form>
            ) : (
              <form onSubmit={onForgotSubmit} className={forgotMode ? '' : 'hidden'}>
                <div className="forgot-icon"><Mail size={24} /></div>

                <h2>Forgot Password?</h2>

                <p className="form-description">
                  Don&apos;t worry! Enter your email address and we&apos;ll send you instructions to reset your password.
                </p>

                <label>Email Address</label>
                <input type="email" value={resetEmail} onChange={(e) => setResetEmail(e.target.value)} placeholder="name@example.com" required />

                <button type="submit" className="auth-submit">Send Reset Link <ArrowRight size={15} /></button>

                {message ? <p className={`auth-message is-${message.type}`}>{message.text}</p> : null}

                <p className="auth-bottom">
                  Remember your password?{' '}
                  <button type="button" onClick={() => { setMessage(null); setForgotMode(false); }}>Back to Sign In</button>
                </p>
              </form>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}