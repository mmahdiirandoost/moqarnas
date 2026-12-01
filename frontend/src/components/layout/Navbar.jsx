import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { Home, FolderOpen, Sparkles, Users, CreditCard, LogOut, Menu, X, ChevronDown, Box, Home as HomeIcon } from 'lucide-react';
import useAuthStore from '../../store/authStore';

const NAV = [
  { to:'/dashboard',     label:'Dashboard',       icon:Home,      roles:['client','contractor','designer','admin'] },
  { to:'/projects',      label:'Projects',         icon:FolderOpen,roles:['client','contractor','admin'] },
  { to:'/ai-design',     label:'AI Design',        icon:Sparkles,  roles:['client','designer','admin'] },
  { to:'/room-redesign', label:'Room Redesign', icon:Sparkles, roles:['client','designer','admin'] },
  { to:'/room-designer', match:['/room-designer','/exterior-designer'], label:'3D Designer', icon:Box, roles:['client','designer','admin'] },
  { to:'/contractors',   label:'Contractors',      icon:Users,     roles:['client','admin'] },
  { to:'/payments',      label:'Payments',         icon:CreditCard,roles:['client','contractor','admin'] },
];

export default function Navbar() {
  const { user, logout } = useAuthStore();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobile, setMobile]   = useState(false);
  const [userMenu, setUserMenu] = useState(false);

  const handleLogout = () => { logout(); navigate('/login'); };
  const links = NAV.filter(l => l.roles.includes(user?.role));

  return (
    <nav style={{ background:'#fff', borderBottom:'1px solid var(--color-border)', position:'sticky', top:0, zIndex:40, boxShadow:'0 1px 0 rgba(124,58,237,0.06)' }}>
      <div className="container" style={{ display:'flex', alignItems:'center', height:64, gap:16 }}>

        {/* Logo */}
        <Link to="/dashboard" style={{ display:'flex', alignItems:'center', gap:10, flexShrink:0, textDecoration:'none' }}>
          <div style={{ width:36, height:36, borderRadius:10, background:'var(--gradient-primary)', display:'flex', alignItems:'center', justifyContent:'center', boxShadow:'0 4px 12px rgba(124,58,237,0.35)' }}>
            <span style={{ color:'#fff', fontWeight:800, fontSize:16 }}>R</span>
          </div>
          <span style={{ fontFamily:'var(--font-display)', fontSize:20, color:'var(--color-text-primary)' }}>Renovate</span>
        </Link>

        {/* Desktop links */}
        <div style={{ display:'flex', alignItems:'center', gap:2, flex:1 }} className="hide-mobile">
          {links.map(({ to, match, label, icon:Icon }) => {
            const active = (match || [to]).some((p) => location.pathname.startsWith(p));
            return (
              <Link key={to} to={to} style={{
                display:'flex', alignItems:'center', gap:5, padding:'7px 11px',
                borderRadius:8, fontSize:13, fontWeight: active?500:400,
                color: active?'var(--color-accent)':'var(--color-text-secondary)',
                background: active?'var(--color-accent-light)':'transparent',
                transition:'all 0.15s', textDecoration:'none', whiteSpace:'nowrap',
              }}>
                <Icon size={15} style={{ color: active?'var(--color-accent)':'inherit' }}/>{label}
              </Link>
            );
          })}
        </div>

        {/* User menu */}
        <div style={{ position:'relative', marginLeft:'auto' }} className="hide-mobile">
          <button onClick={()=>setUserMenu(!userMenu)} style={{
            display:'flex', alignItems:'center', gap:8, padding:'6px 12px',
            borderRadius:8, border:'1px solid var(--color-border)', background:'#fff',
            cursor:'pointer', fontSize:14, color:'var(--color-text-primary)',
          }}>
            <div style={{ width:30, height:30, borderRadius:'50%', background:'var(--gradient-primary)', display:'flex', alignItems:'center', justifyContent:'center', fontSize:13, fontWeight:700, color:'#fff' }}>
              {user?.first_name?.[0]?.toUpperCase()||'U'}
            </div>
            <span>{user?.first_name||'Account'}</span>
            <ChevronDown size={14} color="var(--color-text-muted)"/>
          </button>

          {userMenu && (
            <div style={{ position:'absolute', right:0, top:'calc(100% + 8px)', background:'#fff', borderRadius:12, border:'1px solid var(--color-border)', boxShadow:'var(--shadow-lg)', minWidth:200, zIndex:50, overflow:'hidden' }}>
              <div style={{ padding:'12px 16px', borderBottom:'1px solid var(--color-border)', background:'var(--gradient-soft)' }}>
                <div style={{ fontSize:14, fontWeight:600 }}>{user?.full_name}</div>
                <div style={{ fontSize:12, color:'var(--color-text-muted)', textTransform:'capitalize' }}>{user?.role}</div>
              </div>
              <Link to="/profile" onClick={()=>setUserMenu(false)} style={{ display:'block', padding:'10px 16px', fontSize:14, color:'var(--color-text-secondary)' }}>My Profile</Link>
              <button onClick={handleLogout} style={{ width:'100%', textAlign:'left', padding:'10px 16px', fontSize:14, color:'var(--color-red)', background:'none', border:'none', cursor:'pointer', display:'flex', alignItems:'center', gap:8 }}>
                <LogOut size={14}/> Log out
              </button>
            </div>
          )}
        </div>

        {/* Mobile toggle */}
        <button onClick={()=>setMobile(!mobile)} style={{ background:'none', border:'none', color:'var(--color-text-primary)', marginLeft:'auto', cursor:'pointer' }} className="show-mobile">
          {mobile ? <X size={22}/> : <Menu size={22}/>}
        </button>
      </div>

      {/* Mobile drawer */}
      {mobile && (
        <div style={{ borderTop:'1px solid var(--color-border)', padding:'12px 0', background:'#fff' }}>
          {links.map(({to,label,icon:Icon})=>(
            <Link key={to} to={to} onClick={()=>setMobile(false)}
              style={{ display:'flex', alignItems:'center', gap:10, padding:'12px 24px', fontSize:14, color:'var(--color-text-secondary)', textDecoration:'none' }}>
              <Icon size={16}/>{label}
            </Link>
          ))}
          <button onClick={handleLogout} style={{ width:'100%', textAlign:'left', padding:'12px 24px', fontSize:14, color:'var(--color-red)', background:'none', border:'none', cursor:'pointer', display:'flex', alignItems:'center', gap:10 }}>
            <LogOut size={16}/> Log out
          </button>
        </div>
      )}
    </nav>
  );
}
