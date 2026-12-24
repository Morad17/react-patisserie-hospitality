import { Navigate, Route, Routes } from "react-router";
import { Layout } from "./components/Layout";
import { LoginPage } from "./features/auth/LoginPage";
import { ProtectedRoute } from "./features/auth/ProtectedRoute";
import { HomePage } from "./features/home/HomePage";
import { NotificationsPage } from "./features/notifications/NotificationsPage";
import { StaffListPage } from "./features/staff/StaffListPage";
import { StaffProfilePage } from "./features/staff/StaffProfilePage";
import { InvitePage } from "./features/invites/InvitePage";
import { AddStaffPage } from "./features/staff/AddStaffPage";
import { RosterPage } from "./features/roster/RosterPage";

function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/invite/:token" element={<InvitePage />} />
      <Route path="/venues/:venueId/roster" element={<RosterPage />} />
      <Route element={<ProtectedRoute />}>
        <Route element={<Layout />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/venues/:venueId/staff" element={<StaffListPage />} />
          <Route path="/venues/:venueId/staff/new" element={<AddStaffPage />} />
          <Route path="/staff/:userId" element={<StaffProfilePage />} />
          <Route path="/notifications" element={<NotificationsPage />} />
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default App;
