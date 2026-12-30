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
import { MyShiftsPage } from "./features/roster/MyShiftsPage";
import { CompliancePage } from "./features/compliance/CompliancePage";
import { DailyChecksPage } from "./features/compliance/DailyChecksPage";
import { AllergensPage } from "./features/compliance/AllergensPage";
import { DashboardPage } from "./features/dashboard/DashboardPage";
import { CareersPage } from "./features/recruitment/CareersPage";
import { ApplyPage } from "./features/recruitment/ApplyPage";
import { RecruitmentPage } from "./features/recruitment/RecruitmentPage";

function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/invite/:token" element={<InvitePage />} />
      <Route path="/careers" element={<CareersPage />} />
      <Route path="/careers/:openingId" element={<ApplyPage />} />
      <Route element={<ProtectedRoute />}>
        <Route element={<Layout />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/my-shifts" element={<MyShiftsPage />} />
          <Route path="/venues/:venueId/compliance" element={<CompliancePage />} />
          <Route path="/venues/:venueId/checks" element={<DailyChecksPage />} />
          <Route path="/allergens" element={<AllergensPage />} />
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/venues/:venueId/recruitment" element={<RecruitmentPage />} />
          <Route path="/venues/:venueId/staff" element={<StaffListPage />} />
          <Route path="/venues/:venueId/staff/new" element={<AddStaffPage />} />
          <Route path="/venues/:venueId/roster" element={<RosterPage />} />
          <Route path="/staff/:userId" element={<StaffProfilePage />} />
          <Route path="/notifications" element={<NotificationsPage />} />
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default App;
