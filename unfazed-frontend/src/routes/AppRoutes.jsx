import { Routes, Route, Navigate, useParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import DashboardLayout from '../components/common/DashboardLayout.jsx';

import Home from '../pages/Home.jsx';
import Login from '../pages/auth/Login.jsx';
import Register from '../pages/auth/Register.jsx';

import Dashboard from '../pages/therapist/Dashboard.jsx';
import Clients from '../pages/therapist/Clients.jsx';
import ClientDetail from '../pages/therapist/ClientDetail.jsx';
import Schedule from '../pages/therapist/Schedule.jsx';
import Notes from '../pages/therapist/Notes.jsx';
import Analytics from '../pages/therapist/Analytics.jsx';
import Payments from '../pages/therapist/Payments.jsx';
import Messages from '../pages/therapist/Messages.jsx';
import Leads from '../pages/therapist/Leads.jsx';
import Plan from '../pages/therapist/Plan.jsx';
import Profile from '../pages/therapist/Profile.jsx';

import ProfilePage from '../pages/client/ProfilePage.jsx';
import ClientAuth from '../pages/client/ClientAuth.jsx';
import Onboarding from '../pages/client/Onboarding.jsx';
import BookingPage from '../pages/client/BookingPage.jsx';
import ClientPortal from '../pages/client/ClientPortal.jsx';
import Payment from '../pages/client/Payment.jsx';

function RequireTherapist({ children }) {
  const { role } = useAuth();
  return role === 'therapist' ? children : <Navigate to="/login" replace />;
}

function RequireClient({ children }) {
  const { role } = useAuth();
  const { slug } = useParams();
  return role === 'client' ? children : <Navigate to={`/${slug}/login`} replace />;
}

export default function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />

      <Route path="/dashboard" element={<RequireTherapist><DashboardLayout /></RequireTherapist>}>
        <Route index element={<Dashboard />} />
        <Route path="clients" element={<Clients />} />
        <Route path="clients/:id" element={<ClientDetail />} />
        <Route path="schedule" element={<Schedule />} />
        <Route path="notes" element={<Notes />} />
        <Route path="messages" element={<Messages />} />
        <Route path="payments" element={<Payments />} />
        <Route path="analytics" element={<Analytics />} />
        <Route path="leads" element={<Leads />} />
        <Route path="plan" element={<Plan />} />
        <Route path="profile" element={<Profile />} />
      </Route>

      {/* Branded therapist link: /dr-sharma */}
      <Route path="/:slug" element={<ProfilePage />} />
      <Route path="/:slug/login" element={<ClientAuth />} />
      <Route path="/:slug/onboarding" element={<RequireClient><Onboarding /></RequireClient>} />
      <Route path="/:slug/book" element={<RequireClient><BookingPage /></RequireClient>} />
      <Route path="/:slug/pay/:kind/:id" element={<RequireClient><Payment /></RequireClient>} />
      <Route path="/:slug/portal" element={<RequireClient><ClientPortal /></RequireClient>} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
