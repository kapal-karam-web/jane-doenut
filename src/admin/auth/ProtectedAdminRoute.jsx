import { Navigate, Outlet, useLocation } from "react-router-dom";

import useAuth from "./useAuth";

function ProtectedAdminRoute({ children, requiredRole }) {
  const { user, isLoading, authError } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <main className="admin-auth-state" aria-live="polite">
        Memeriksa sesi admin...
      </main>
    );
  }

  if (authError) {
    return (
      <main className="admin-auth-state" role="alert">
        {authError}
      </main>
    );
  }

  if (!user) {
    return <Navigate to="/admin/login" replace state={{ from: location }} />;
  }

  if (requiredRole && user.role !== requiredRole) {
    return <Navigate to="/admin" replace />;
  }

  return children || <Outlet />;
}

export default ProtectedAdminRoute;
