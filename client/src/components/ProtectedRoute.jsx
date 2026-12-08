import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Spinner } from './ui';

export default function ProtectedRoute({ children }) {
  const { admin, ready } = useAuth();
  const location = useLocation();
  if (!ready) return <Spinner />;
  if (!admin) return <Navigate to="/login" replace state={{ from: location }} />;
  return children;
}
