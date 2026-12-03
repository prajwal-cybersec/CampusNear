import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

// Where each role belongs
const HOME = {
  user: '/user/dashboard',
  owner: '/owner/dashboard',
  admin: '/admin/dashboard',
};

// allowedRoles: list of roles allowed to see the children
function ProtectedRoute({ allowedRoles, children }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  // Still asking the backend "who am I?"
  if (loading) {
    return <p style={{ padding: 24 }}>Loading...</p>;
  }

  // Not logged in: go to login and remember the page they wanted
  if (!user) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  // Logged in but the wrong role: send them to their own dashboard
  if (!allowedRoles.includes(user.role)) {
    return <Navigate to={HOME[user.role] || '/'} replace />;
  }

  return children;
}

export default ProtectedRoute;