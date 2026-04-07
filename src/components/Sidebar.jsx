import { useState } from "react";

/* ── Icons ── */
const LokaLinkLogo = () => (
  <svg width="32" height="32" viewBox="0 0 36 36" fill="none">
    <circle cx="18" cy="18" r="6" stroke="#fff" strokeWidth="2" fill="none"/>
    <circle cx="18" cy="6" r="3" fill="#fff"/><circle cx="18" cy="30" r="3" fill="#fff"/>
    <circle cx="6" cy="18" r="3" fill="#fff"/><circle cx="30" cy="18" r="3" fill="#fff"/>
    <line x1="18" y1="9" x2="18" y2="12" stroke="#fff" strokeWidth="2"/>
    <line x1="18" y1="24" x2="18" y2="27" stroke="#fff" strokeWidth="2"/>
    <line x1="9" y1="18" x2="12" y2="18" stroke="#fff" strokeWidth="2"/>
    <line x1="24" y1="18" x2="27" y2="18" stroke="#fff" strokeWidth="2"/>
  </svg>
);
const DashboardIcon  = () => (<svg width="19" height="19" viewBox="0 0 24 24" fill="currentColor"><rect x="3" y="3" width="8" height="8" rx="1.5"/><rect x="13" y="3" width="8" height="8" rx="1.5"/><rect x="13" y="13" width="8" height="8" rx="1.5"/><rect x="3" y="13" width="8" height="8" rx="1.5"/></svg>);
const FormsIcon      = () => (<svg width="19" height="19" viewBox="0 0 24 24" fill="currentColor"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8l-6-6zm-1 1.5L18.5 9H13V3.5zM8 13h8v1.5H8V13zm0 3h5v1.5H8V16zm0-6h3v1.5H8V10z"/></svg>);
const ReserveIcon    = () => (<svg width="19" height="19" viewBox="0 0 24 24" fill="currentColor"><path d="M19 4h-1V2h-2v2H8V2H6v2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2zm0 16H5V10h14v10zm0-12H5V6h14v2z"/></svg>);
const HistoryIcon    = () => (<svg width="19" height="19" viewBox="0 0 24 24" fill="currentColor"><path d="M13 3a9 9 0 0 0-9 9H1l3.89 3.89.07.14L9 12H6a7 7 0 1 1 2.05 4.96L6.63 18.4A9 9 0 1 0 13 3zm-1 5v5l4.28 2.54.72-1.21-3.5-2.08V8H12z"/></svg>);
const CertIcon       = () => (<svg width="19" height="19" viewBox="0 0 24 24" fill="currentColor"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8l-6-6zm-1 1.5L18.5 9H13V3.5zM8 13h8v1.5H8V13zm0 3h8v1.5H8V16zm0-6h3v1.5H8V10z"/></svg>);
const PlacesIcon     = () => (<svg width="19" height="19" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z"/></svg>);
const VerifyIcon     = () => (<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><polyline points="9 12 11 14 15 10"/></svg>);
const ApprovalIcon   = () => (<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>);
const ProfileIcon    = () => (<svg width="19" height="19" viewBox="0 0 24 24" fill="currentColor"><path d="M12 12c2.7 0 4.8-2.1 4.8-4.8S14.7 2.4 12 2.4 7.2 4.5 7.2 7.2 9.3 12 12 12zm0 2.4c-3.2 0-9.6 1.6-9.6 4.8v2.4h19.2v-2.4c0-3.2-6.4-4.8-9.6-4.8z"/></svg>);
const LogoutIcon     = () => (<svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor"><path d="M17 7l-1.41 1.41L18.17 11H8v2h10.17l-2.58 2.58L17 17l5-5-5-5zM4 5h8V3H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h8v-2H4V5z"/></svg>);
const AnnouncIcon    = () => (<svg width="19" height="19" viewBox="0 0 24 24" fill="currentColor"><path d="M3 11l19-9-9 19-2-8-8-2z"/></svg>);
const RequestsIcon   = () => (<svg width="19" height="19" viewBox="0 0 24 24" fill="currentColor"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8l-6-6zm-1 1.5L18.5 9H13V3.5zM8 13h8v1.5H8V13zm0 3h5v1.5H8V16zm0-6h3v1.5H8V10z"/></svg>);
const UsersIcon      = () => (<svg width="19" height="19" viewBox="0 0 24 24" fill="currentColor"><path d="M16 11c1.66 0 2.99-1.34 2.99-3S17.66 5 16 5c-1.66 0-3 1.34-3 3s1.34 3 3 3zm-8 0c1.66 0 2.99-1.34 2.99-3S9.66 5 8 5C6.34 5 5 6.34 5 8s1.34 3 3 3zm0 2c-2.33 0-7 1.17-7 3.5V19h14v-2.5c0-2.33-4.67-3.5-7-3.5zm8 0c-.29 0-.62.02-.97.05 1.16.84 1.97 1.97 1.97 3.45V19h6v-2.5c0-2.33-4.67-3.5-7-3.5z"/></svg>);

/* ── Nav configs ── */
const residentNav = [
  {label:"Dashboard", icon:<DashboardIcon/>, page:"dashboard"},
  {label:"Forms",     icon:<FormsIcon/>,     page:"forms"},
  {label:"Reserve",   icon:<ReserveIcon/>,   page:"reserve"},
  {label:"History",   icon:<HistoryIcon/>,   page:"history"},
  {label:"Profile",   icon:<ProfileIcon/>,   page:"profile"},
];
const staffNav = [
  {label:"Dashboard",       icon:<DashboardIcon/>, page:"staffdashboard"},
  {label:"Form Request",    icon:<RequestsIcon/>,  page:"staffrequests"},
  {label:"Reservation",     icon:<ReserveIcon/>,   page:"staffreservation"},
  {label:"Announcements",   icon:<AnnouncIcon/>,   page:"announcements"},
  {label:"Certificates",    icon:<CertIcon/>,      page:"staffcertificates"},
  {label:"Manage Facilities",icon:<PlacesIcon/>,   page:"staffplaces"},
  {label:"Verification",    icon:<VerifyIcon/>,    page:"verification"},
  {label:"Profile",         icon:<ProfileIcon/>,   page:"staffprofile"},
];
const adminNav = [
  {label:"Dashboard",          icon:<DashboardIcon/>, page:"admindashboard"},
  {label:"Announcements",      icon:<AnnouncIcon/>,   page:"announcements"},
  {label:"Captain's Approval", icon:<ApprovalIcon/>,  page:"captainapproval"},
  {label:"Manage Staff",       icon:<UsersIcon/>,     page:"managestaff"},
  {label:"Profile",            icon:<ProfileIcon/>,   page:"adminprofile"},
];
const superAdminNav = [
  {label:"Manage Captains", icon:<UsersIcon/>,   page:"managecaptains"},
  {label:"Profile",         icon:<ProfileIcon/>, page:"adminprofile"},
];

export default function Sidebar({ onNavigate, activePage="Dashboard", userName="", userEmail="", navMode="resident" }) {
  const navItems = navMode==="staff" ? staffNav : navMode==="admin" ? adminNav : navMode==="superadmin" ? superAdminNav : residentNav;
  const [hovered, setHovered] = useState(false);
  const expanded = hovered;

  /* Get initials for footer avatar */
  const initials = userName ? userName.split(" ").map(w=>w[0]).slice(0,2).join("").toUpperCase() : "?";

  return (
    <>
      <style>{css}</style>
      <div
        style={{...st.sidebar, width:expanded?"clamp(220px,18vw,256px)":"clamp(64px,5.2vw,76px)"}}
        onMouseEnter={()=>setHovered(true)}
        onMouseLeave={()=>setHovered(false)}
      >
        {/* Logo */}
        <div style={st.logoRow}>
          <div style={st.logoMark}><LokaLinkLogo/></div>
          <span style={{...st.logoText, opacity:expanded?1:0, maxWidth:expanded?160:0}}>LokaLink</span>
        </div>

        {/* Nav items */}
        <nav style={st.nav}>
          {navItems.map(({label,icon,page})=>{
            const dest=page||label.toLowerCase();
            const isActive=activePage===label||activePage===page||activePage===dest;
            return (
              <button key={label}
                title={!expanded?label:undefined}
                style={{
                  ...st.navItem,
                  justifyContent:expanded?"flex-start":"center",
                  padding:expanded?"11px 14px 11px 18px":"11px 0",
                  backgroundColor:isActive?"rgba(255,255,255,0.15)":"transparent",
                  color:isActive?"#fff":"rgba(255,255,255,0.55)",
                }}
                className={isActive?"nav-active":"nav-item"}
                onClick={()=>onNavigate&&onNavigate(dest)}>
                {/* Active left indicator */}
                {isActive&&<div style={{position:"absolute",left:0,top:"18%",height:"64%",width:3,backgroundColor:"#7eb8e0",borderRadius:"0 3px 3px 0",pointerEvents:"none"}}/>}
                <span style={{...st.navIcon,color:isActive?"#fff":"rgba(255,255,255,0.55)"}}>{icon}</span>
                <span style={{...st.navLabel,opacity:expanded?1:0,maxWidth:expanded?160:0,fontWeight:isActive?700:500}}>
                  {label}
                </span>
              </button>
            );
          })}
        </nav>

        {/* Footer */}
        <div style={st.footer}>
          <div style={st.footerAvatar}>{initials}</div>
          <div style={{...st.footerText,opacity:expanded?1:0,maxWidth:expanded?130:0}}>
            <div style={st.footerName}>{userName||"User"}</div>
            <div style={st.footerEmail}>{userEmail}</div>
          </div>
          <button
            style={{...st.logoutBtn,opacity:expanded?1:0,pointerEvents:expanded?"auto":"none"}}
            className="logout-btn"
            title="Log out"
            onClick={()=>onNavigate("login")}>
            <LogoutIcon/>
          </button>
        </div>
      </div>
    </>
  );
}

const st = {
  sidebar: {
    backgroundColor:"#152d4a",
    display:"flex",flexDirection:"column",
    paddingTop:20,paddingBottom:16,
    paddingLeft:0,paddingRight:0,
    gap:2,minHeight:"100vh",
    transition:"width 0.26s ease",
    overflow:"hidden",flexShrink:0,
    position:"relative",zIndex:10,
    borderRight:"1px solid rgba(255,255,255,0.05)",
  },
  logoRow:  {display:"flex",alignItems:"center",gap:10,paddingLeft:18,paddingBottom:20,overflow:"hidden"},
  logoMark: {flexShrink:0},
  logoText: {fontSize:18,fontWeight:800,color:"#fff",letterSpacing:"-0.3px",whiteSpace:"nowrap",transition:"opacity 0.2s,max-width 0.26s",overflow:"hidden",fontFamily:"'DM Sans',sans-serif"},
  nav:      {display:"flex",flexDirection:"column",gap:2,flex:1},
  navItem:  {
    display:"flex",alignItems:"center",gap:12,
    borderRadius:10,border:"none",
    fontSize:13,cursor:"pointer",
    fontFamily:"'DM Sans',sans-serif",
    transition:"all 0.18s",whiteSpace:"nowrap",
    width:"100%",position:"relative",
    justifyContent:"center",
  },
  navIcon:  {display:"flex",alignItems:"center",flexShrink:0},
  navLabel: {transition:"opacity 0.2s,max-width 0.26s",overflow:"hidden"},

  footer:      {display:"flex",alignItems:"center",gap:10,padding:"12px 18px 4px",marginTop:8,borderTop:"1px solid rgba(255,255,255,0.07)",overflow:"hidden"},
  footerAvatar:{width:34,height:34,borderRadius:"50%",backgroundColor:"rgba(255,255,255,0.15)",display:"flex",alignItems:"center",justifyContent:"center",color:"#fff",fontSize:12,fontWeight:700,flexShrink:0,fontFamily:"'DM Sans',sans-serif"},
  footerText:  {overflow:"hidden",flex:1,transition:"opacity 0.2s,max-width 0.26s"},
  footerName:  {fontSize:12,fontWeight:700,color:"#fff",whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"},
  footerEmail: {fontSize:10,color:"rgba(255,255,255,0.45)",whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis",marginTop:1},
  logoutBtn:   {background:"none",border:"none",color:"rgba(255,255,255,0.45)",cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center",padding:6,borderRadius:8,flexShrink:0,transition:"all 0.18s"},
};

const css=`
  @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700;800&display=swap');

  /* Hover — inactive items */
  .nav-item:hover {
    background: rgba(255,255,255,0.08) !important;
    color: rgba(255,255,255,0.9) !important;
  }
  .nav-item:hover span {
    color: rgba(255,255,255,0.9) !important;
  }

  /* Active item — brighter, no pointer change */
  .nav-active {
    cursor: default;
  }

  /* Logout hover */
  .logout-btn:hover {
    background: rgba(255,255,255,0.12) !important;
    color: #fff !important;
  }
`;