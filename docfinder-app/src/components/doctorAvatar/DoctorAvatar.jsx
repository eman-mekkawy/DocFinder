import { useEffect, useState } from 'react';
import { resolveImageSrc } from '../../services/catalogApi';
import './DoctorAvatar.css';

/**
 * Normalizes a raw gender value to one of our two supported avatar variants.
 */
function genderVariant(gender) {
  const value = String(gender || '').trim().toLowerCase();
  if (value === 'female' || value === 'f' || value === 'woman') return 'female';
  return 'male';
}

function MaleDoctorSvg() {
  return (
    <svg
      className="doctor-avatar-svg"
      viewBox="0 0 128 128"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      focusable="false"
    >
      <circle cx="64" cy="64" r="64" fill="#E6F5F6" />
      {/* neck */}
      <rect x="55" y="79" width="18" height="20" rx="8" fill="#E9B99A" />
      {/* ears */}
      <circle cx="38" cy="59" r="5" fill="#E9B99A" />
      <circle cx="90" cy="59" r="5" fill="#E9B99A" />
      {/* head */}
      <circle cx="64" cy="58" r="26" fill="#F4D0AE" />
      {/* short navy hair */}
      <path
        d="M38 58c0-17 11-29 26-29s26 12 26 29c-2-7-5-12-9-15-4-3-10-5-17-5s-13 2-17 5c-4 3-7 8-9 15z"
        fill="#163452"
      />
      {/* eyes */}
      <circle cx="55" cy="59" r="2.7" fill="#163452" />
      <circle cx="73" cy="59" r="2.7" fill="#163452" />
      {/* smile */}
      <path d="M56 68c2.2 2.5 4.9 3.8 8 3.8s5.8-1.3 8-3.8" fill="none" stroke="#163452" strokeWidth="2.2" strokeLinecap="round" />
      {/* coat */}
      <path d="M6 128c0-21 25-35 58-35s58 14 58 35z" fill="#ffffff" stroke="#D9E8EC" strokeWidth="2" />
      {/* scrubs V-neck */}
      <path d="M49 96L64 115L79 96C74 92 69 90 64 90C59 90 54 92 49 96Z" fill="#0D9488" />
      {/* stethoscope */}
      <path d="M49 95c0 13 6 20 15 20s15-7 15-20" fill="none" stroke="#163452" strokeWidth="3.6" strokeLinecap="round" />
      <circle cx="64" cy="115" r="5" fill="#0D9488" stroke="#163452" strokeWidth="2.2" />
    </svg>
  );
}

function FemaleDoctorSvg() {
  return (
    <svg
      className="doctor-avatar-svg"
      viewBox="0 0 128 128"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      focusable="false"
    >
      <circle cx="64" cy="64" r="64" fill="#E6F5F6" />
      {/* neck */}
      <rect x="55" y="79" width="18" height="20" rx="8" fill="#E9B99A" />
      {/* hair back */}
      <path d="M33 55c0-19 14-32 31-32s31 13 31 32v21c0 7-5 12-12 12H45c-7 0-12-5-12-12z" fill="#163452" />
      {/* head */}
      <circle cx="64" cy="58" r="25" fill="#F4D0AE" />
      {/* navy bangs */}
      <path
        d="M40 55c1-13 10-24 24-24s23 11 24 24c-4-6-9-8-15-8-4 0-6 1-9 1s-5-1-9-1c-6 0-11 2-15 8z"
        fill="#163452"
      />
      {/* eyes */}
      <circle cx="55" cy="59" r="2.7" fill="#163452" />
      <circle cx="73" cy="59" r="2.7" fill="#163452" />
      {/* smile */}
      <path d="M56 68c2.2 2.5 4.9 3.8 8 3.8s5.8-1.3 8-3.8" fill="none" stroke="#163452" strokeWidth="2.2" strokeLinecap="round" />
      {/* coat */}
      <path d="M6 128c0-21 25-35 58-35s58 14 58 35z" fill="#ffffff" stroke="#D9E8EC" strokeWidth="2" />
      {/* scrubs V-neck */}
      <path d="M49 96L64 115L79 96C74 92 69 90 64 90C59 90 54 92 49 96Z" fill="#0D9488" />
      {/* stethoscope */}
      <path d="M49 95c0 13 6 20 15 20s15-7 15-20" fill="none" stroke="#163452" strokeWidth="3.6" strokeLinecap="round" />
      <circle cx="64" cy="115" r="5" fill="#0D9488" stroke="#163452" strokeWidth="2.2" />
    </svg>
  );
}

/**
 * DoctorAvatar
 * Renders a doctor's uploaded photo when available, and gracefully falls back
 * to a clean, gender-aware medical avatar illustration (inline SVG in the
 * DocFinder teal/navy palette) when there is no image or the image fails.
 *
 * Accepts either a `doctor` object (preferred) or individual `image` / `gender` /
 * `name` props. Works offline (no external asset needed).
 */
export default function DoctorAvatar({
  doctor,
  image,
  gender,
  name,
  size,
  rounded = true,
  className = '',
}) {
  const source = doctor || {};
  const rawImage = image !== undefined ? image : source.image || source.avatar;
  const resolvedImage = resolveImageSrc(rawImage, '');
  const resolvedGender = gender !== undefined ? gender : source.gender;
  const label = name || source.name || 'Doctor';

  const [failed, setFailed] = useState(false);

  useEffect(() => {
    queueMicrotask(() => setFailed(false));
  }, [resolvedImage]);

  const style = size ? { width: size, height: size } : undefined;
  const baseClass = ['doctor-avatar', rounded ? 'is-rounded' : '', className]
    .filter(Boolean)
    .join(' ');

  if (resolvedImage && !failed) {
    return (
      <img
        src={resolvedImage}
        alt={`${label}`}
        className={`${baseClass} doctor-avatar-img`}
        style={style}
        loading="lazy"
        onError={() => setFailed(true)}
      />
    );
  }

  return (
    <span
      className={`${baseClass} doctor-avatar-fallback`}
      style={style}
      role="img"
      aria-label={`${label} avatar`}
    >
      {genderVariant(resolvedGender) === 'female' ? <FemaleDoctorSvg /> : <MaleDoctorSvg />}
    </span>
  );
}
