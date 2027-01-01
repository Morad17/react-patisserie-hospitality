import { Navigate, Outlet } from "react-router";
import { useMe } from "./useMe";
import { Spinner } from "../../components/Spinner";

export function ProtectedRoute() {
  const { data: me, isPending, isError } = useMe();

  if (isPending) return <Spinner label="Loading..." />;
  if (isError)
    return <p role="alert">Something went wrong. Please refresh the page.</p>;
  if (!me) return <Navigate to="/login" replace />;

  return <Outlet />;
}
