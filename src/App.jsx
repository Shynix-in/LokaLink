import { useState, useEffect } from 'react'
import LogIn          from './pages/LogIn'
import SignUp         from './pages/SignUp'

// Resident pages
import Dashboard      from './pages/Dashboard'
import Forms          from './pages/Forms'
import Reserve        from './pages/Reserve'
import History        from './pages/History'
import Profile        from './pages/Profile'
import FormIndigency  from './pages/FormIndigency'
import FormClearance  from './pages/FormClearance'
import FormBusiness   from './pages/Formbusiness'

// Staff pages
import StaffDashboard   from './pages/StaffDashboard'
import StaffRequests    from './pages/StaffRequests'
import StaffReservation from './pages/StaffReservation'
import StaffProfile     from './pages/StaffProfile'

// Admin pages
import AdminDashboard   from './pages/AdminDashboard'
import ManageFacilities      from './pages/ManageFacilities';
import ManageCertificates    from './pages/ManageCertificates';
import AdminProfile          from './pages/AdminProfile'
import CaptainApproval       from './pages/Captainapproval'
import ResetPassword         from './pages/ResetPassword'
import ManageStaff           from './pages/ManageStaff'
import ManageCaptains        from './pages/ManageCaptains'
import Announcements         from './pages/Announcements'
import StaffVerification     from './pages/Staffverification'

// ---------------------------------------------------------------------------
// Role-based routing:
//   "user"  → resident pages
//   "staff" → staff pages
//   "admin" → admin pages (full access, same views as staff + extra)
//
// To assign a role, go to Firebase Console → Firestore → users → pick a doc
// and change the `role` field to "staff" or "admin".
// ---------------------------------------------------------------------------

function App() {
  // Detect Firebase password reset link on page load
  const urlParams = new URLSearchParams(window.location.search);
  const oobCode   = urlParams.get('oobCode');
  const authMode  = urlParams.get('mode');
  const initPage  = (authMode === 'resetPassword' && oobCode) ? 'resetpassword' : 'login';

  const [page, setPage]   = useState(initPage)
  const [user, setUser]   = useState({})
  const [places, setPlaces] = useState([])

  const navigate = (destination) => setPage(destination)

  const handleLogin = (userData) => {
    setUser(userData)
    const role = userData.role
    if (role === 'superadmin') navigate('managecaptains')
    else if (role === 'admin')  navigate('admindashboard')
    else if (role === 'staff') navigate('staffdashboard')
    else navigate('dashboard')
  }

  const role = user.role  // "user" | "staff" | "admin"

  // ── Auth ────────────────────────────────────────────────────────────────
  if (page === 'login')        return <LogIn         onNavigate={navigate} onLogin={handleLogin} />
  if (page === 'signup')       return <SignUp        onNavigate={navigate} />
  if (page === 'resetpassword') return <ResetPassword oobCode={oobCode} onNavigate={navigate} />

  // ── Super Admin — ONLY manages captains and own profile ─────────────────
  if (role === 'superadmin') {
    if (page === 'managecaptains') return <ManageCaptains onNavigate={navigate} user={user} />
    if (page === 'adminprofile')   return <AdminProfile   onNavigate={navigate} user={user} />
    return <ManageCaptains onNavigate={navigate} user={user} />
  }

  // ── Admin (Barangay Captain) ──────────────────────────────────────────────
  if (role === 'admin') {
    if (page === 'admindashboard')   return <AdminDashboard   onNavigate={navigate} user={user} adminUser={{ name: `${user.firstName||''}  ${user.lastName||''}`.trim()||'Admin', initials: user.firstName&&user.lastName?user.firstName[0]+user.lastName[0]:'AD', email: user.email||'' }} />
    if (page === 'adminrequests')    return <StaffRequests    onNavigate={navigate} user={{ ...user, _navMode:'admin' }} />
    if (page === 'adminreservation') return <StaffReservation onNavigate={navigate} user={{ ...user, _navMode:'admin' }} />
    if (page === 'adminprofile')     return <AdminProfile     onNavigate={navigate} user={user} />
    if (page === 'captainapproval')  return <CaptainApproval  onNavigate={navigate} user={user} />
    if (page === 'managestaff')      return <ManageStaff      onNavigate={navigate} user={user} navMode="admin" />
    if (page === 'announcements')    return <Announcements    onNavigate={navigate} user={user} navMode="admin" />
    if (page === 'admincertificates') return <ManageCertificates onNavigate={navigate} user={{ ...user, _navMode:'admin' }} />
    if (page === 'adminplaces')      return <ManageFacilities onNavigate={navigate} user={{ ...user, _navMode:'admin' }} places={places} setPlaces={setPlaces} />
    return <AdminDashboard onNavigate={navigate} user={user} adminUser={{ name: `${user.firstName||''} ${user.lastName||''}`.trim()||'Admin', initials: user.firstName&&user.lastName?user.firstName[0]+user.lastName[0]:'AD', email: user.email||'' }} />
  }

  // ── Staff ────────────────────────────────────────────────────────────────
  if (role === 'staff') {
    if (page === 'staffdashboard')    return <StaffDashboard   onNavigate={navigate} user={user} adminUser={{ name: `${user.firstName||''} ${user.lastName||''}`.trim()||'Staff', initials: user.firstName&&user.lastName?user.firstName[0]+user.lastName[0]:'ST', email: user.email||'' }} />
    if (page === 'staffrequests')     return <StaffRequests    onNavigate={navigate} user={user} />
    if (page === 'staffreservation')  return <StaffReservation onNavigate={navigate} user={user} />
    if (page === 'staffcertificates') return <ManageCertificates onNavigate={navigate} user={user} />
    if (page === 'staffplaces')       return <ManageFacilities onNavigate={navigate} user={user} places={places} setPlaces={setPlaces} />
    if (page === 'staffprofile')      return <StaffProfile    onNavigate={navigate} user={user} />
    if (page === 'verification')      return <StaffVerification onNavigate={navigate} user={user} navMode="staff" />
    if (page === 'announcements')     return <Announcements    onNavigate={navigate} user={user} navMode="staff" />
    return <StaffDashboard onNavigate={navigate} user={user} adminUser={{ name: `${user.firstName||''} ${user.lastName||''}`.trim()||'Staff', initials: user.firstName&&user.lastName?user.firstName[0]+user.lastName[0]:'ST', email: user.email||'' }} />
  }

  // ── Resident ────────────────────────────────────────────────────────────
  if (page === 'dashboard')      return <Dashboard     onNavigate={navigate} user={user} />
  if (page === 'forms')          return <Forms         onNavigate={navigate} user={user} />
  if (page === 'reserve')        return <Reserve       onNavigate={navigate} user={user} />
  if (page === 'history')        return <History       onNavigate={navigate} user={user} />
  if (page === 'profile')        return <Profile       onNavigate={navigate} user={user} />
  if (page === 'form-indigency') return <FormIndigency onNavigate={navigate} user={user} />
  if (page === 'form-clearance') return <FormClearance onNavigate={navigate} user={user} />
  if (page === 'form-business')  return <FormBusiness  onNavigate={navigate} user={user} />
  return <Dashboard onNavigate={navigate} user={user} />

  // Fallback — send back to login
  return <LogIn onNavigate={navigate} onLogin={handleLogin} />
}

export default App