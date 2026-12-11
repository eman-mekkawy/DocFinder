import { useSearchParams, Navigate, Link } from 'react-router-dom';
import './DoctorBr.css';

export default function DoctorBr() {
  const [searchParams] = useSearchParams();
  const id = searchParams.get('id');
  const target = id ? `/doctors/${encodeURIComponent(id)}` : '/doctors';

  return (
    <main className="docbr-page">
      <p>
        Taking you to the doctor profile... <Link to={target}>Click here</Link> if nothing happens.
      </p>
      <Navigate to={target} replace />
    </main>
  );
}
