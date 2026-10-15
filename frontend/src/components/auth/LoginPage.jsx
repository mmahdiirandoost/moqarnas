import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import toast from 'react-hot-toast';
import { Eye, EyeOff, ArrowRight, Sparkles } from 'lucide-react';
import useAuthStore from '../../store/authStore';
import { Badge } from '../ui';

export default function LoginPage() {
  const navigate = useNavigate();
  const { login } = useAuthStore();
  const [loading, setLoading] = useState(false);
  const [showPw, setShowPw]   = useState(false);
  const { register, handleSubmit, formState: { errors } } = useForm();

  const onSubmit = async (data) => {
    setLoading(true);
    try {
      await login(data.email.trim().toLowerCase(), data.password);
      toast.success('Welcome back!');
      navigate('/dashboard');
    } catch (err) {
      const msg = err?.response?.data?.detail
        || err?.response?.data?.non_field_errors?.[0]
        || 'Invalid email or password.';
      toast.error(msg);
    } finally { setLoading(false); }
  };

  const inp = (hasErr) => ({
    width:'100%', padding:'13px 16px', borderRadius:10, fontSize:15,
    border:`1.5px solid ${hasErr?'#ef4444':'rgba(255,255,255,0.2)'}`,
    background:'rgba(255,255,255,0.08)', outline:'none', boxSizing:'border-box',
    fontFamily:'inherit', color:'#fff', transition:'all 0.15s',
    WebkitTextFillColor:'#fff',
  });

  return (
    <div style={{ minHeight:'100vh', display:'flex', background:'var(--gradient-dark)' }}>

      {/* ── Left: Form ── */}
      <div style={{ flex:1, display:'flex', flexDirection:'column', justifyContent:'center', alignItems:'center', padding:'48px 32px', position:'relative' }}>

        {/* Background glow */}
        <div style={{ position:'absolute', top:'20%', left:'50%', transform:'translateX(-50%)', width:400, height:400, borderRadius:'50%', background:'radial-gradient(circle,rgba(124,58,237,0.2),transparent 70%)', pointerEvents:'none' }}/>

        <div style={{ width:'100%', maxWidth:420, position:'relative' }}>

          {/* Logo */}
          <Link to="/" style={{ display:'inline-flex', alignItems:'center', gap:10, marginBottom:52, textDecoration:'none' }}>
            <div style={{ width:44, height:44, borderRadius:12, background:'var(--gradient-primary)', display:'flex', alignItems:'center', justifyContent:'center', boxShadow:'0 4px 20px rgba(124,58,237,0.5)' }}>
              <span style={{ color:'#fff', fontWeight:800, fontSize:20 }}>R</span>
            </div>
            <span style={{ fontFamily:'var(--font-display)', fontSize:22, color:'#fff' }}>Renovate</span>
          </Link>

          <h1 style={{ fontFamily:'var(--font-display)', fontSize:40, fontWeight:400, color:'#fff', marginBottom:8, lineHeight:1.15 }}>
            Welcome back
          </h1>
          <p style={{ color:'rgba(255,255,255,0.5)', fontSize:16, marginBottom:36 }}>
            Sign in to your renovation platform.
          </p>

          <form onSubmit={handleSubmit(onSubmit)} style={{ display:'flex', flexDirection:'column', gap:18 }}>

            {/* Email */}
            <div>
              <label style={{ display:'block', fontSize:13, fontWeight:500, color:'rgba(255,255,255,0.7)', marginBottom:7 }}>Email address</label>
              <input type="email" placeholder="you@example.com" autoComplete="email"
                {...register('email',{required:'Email is required'})}
                style={inp(errors.email)}
                onFocus={e=>{e.target.style.borderColor='var(--color-accent)';e.target.style.boxShadow='0 0 0 3px rgba(124,58,237,0.3)';e.target.style.background='rgba(255,255,255,0.12)';}}
                onBlur={e=>{e.target.style.borderColor=errors.email?'#ef4444':'rgba(255,255,255,0.2)';e.target.style.boxShadow='none';e.target.style.background='rgba(255,255,255,0.08)';}}
              />
              {errors.email && <p style={{color:'#fca5a5',fontSize:12,marginTop:5}}>{errors.email.message}</p>}
            </div>

            {/* Password */}
            <div>
              <div style={{ display:'flex', justifyContent:'space-between', marginBottom:7 }}>
                <label style={{ fontSize:13, fontWeight:500, color:'rgba(255,255,255,0.7)' }}>Password</label>
                <span style={{ fontSize:13, color:'#a78bfa', cursor:'pointer' }}>Forgot password?</span>
              </div>
              <div style={{ position:'relative' }}>
                <input type={showPw?'text':'password'} placeholder="••••••••" autoComplete="current-password"
                  {...register('password',{required:'Password is required'})}
                  style={{...inp(errors.password), paddingRight:48}}
                  onFocus={e=>{e.target.style.borderColor='var(--color-accent)';e.target.style.boxShadow='0 0 0 3px rgba(124,58,237,0.3)';e.target.style.background='rgba(255,255,255,0.12)';}}
                  onBlur={e=>{e.target.style.borderColor=errors.password?'#ef4444':'rgba(255,255,255,0.2)';e.target.style.boxShadow='none';e.target.style.background='rgba(255,255,255,0.08)';}}
                />
                <button type="button" onClick={()=>setShowPw(v=>!v)}
                  style={{position:'absolute',right:14,top:'50%',transform:'translateY(-50%)',background:'none',border:'none',cursor:'pointer',color:'rgba(255,255,255,0.4)',padding:0,display:'flex'}}>
                  {showPw ? <EyeOff size={18}/> : <Eye size={18}/>}
                </button>
              </div>
              {errors.password && <p style={{color:'#fca5a5',fontSize:12,marginTop:5}}>{errors.password.message}</p>}
            </div>

            {/* Submit */}
            <button type="submit" disabled={loading} style={{
              marginTop:8, width:'100%', padding:'14px', borderRadius:12, border:'none',
              background: loading?'rgba(124,58,237,0.5)':'var(--gradient-primary)',
              color:'#fff', fontSize:15, fontWeight:600, fontFamily:'inherit',
              cursor: loading?'not-allowed':'pointer',
              display:'flex', alignItems:'center', justifyContent:'center', gap:8,
              boxShadow: loading?'none':'0 4px 20px rgba(124,58,237,0.45)', transition:'all 0.15s',
            }}>
              {loading
                ? <><span style={{width:16,height:16,border:'2px solid rgba(255,255,255,0.4)',borderTopColor:'#fff',borderRadius:'50%',display:'inline-block',animation:'spin 0.7s linear infinite'}}/> Signing in...</>
                : <><ArrowRight size={16}/> Sign in</>
              }
            </button>
          </form>

          <p style={{ textAlign:'center', marginTop:28, color:'rgba(255,255,255,0.45)', fontSize:14 }}>
            Don't have an account?{' '}
            <Link to="/register" style={{color:'#a78bfa',fontWeight:600,textDecoration:'none'}}>Create one free</Link>
          </p>
        </div>
      </div>

      {/* ── Right: Feature showcase ── */}
      <div className="hide-mobile" style={{ flex:1, display:'flex', flexDirection:'column', justifyContent:'center', padding:'56px 48px', borderLeft:'1px solid rgba(255,255,255,0.06)' }}>

        <div style={{ marginBottom:40 }}>
          <Badge style={{ background:'rgba(124,58,237,0.3)', color:'#c4b5fd', border:'1px solid rgba(124,58,237,0.4)', marginBottom:16 }}>
            Powered by Claude AI
          </Badge>
          <h2 style={{ fontFamily:'var(--font-display)', fontSize:36, color:'#fff', lineHeight:1.25, marginBottom:16 }}>
            Design your dream space with AI
          </h2>
          <p style={{ color:'rgba(255,255,255,0.5)', fontSize:16, lineHeight:1.7 }}>
            Get professional interior, exterior and floor plan designs in seconds — complete with materials lists, cost breakdowns and contractor briefs.
          </p>
        </div>

        {/* Feature list */}
        {[
          { icon:'🏠', label:'Interior Design', desc:'Full room redesigns with materials & shopping list' },
          { icon:'🌿', label:'Exterior Design', desc:'Facades, gardens and outdoor living spaces' },
          { icon:'📐', label:'Floor Plan Design', desc:'Space planning, zoning and traffic flow' },
          { icon:'📦', label:'3D Room Designer', desc:'Drag furniture and generate AI render prompts' },
          { icon:'👷', label:'Contractor Management', desc:'Bids, milestones and escrow payments' },
        ].map(({ icon, label, desc }) => (
          <div key={label} style={{ display:'flex', gap:14, marginBottom:20 }}>
            <div style={{ width:40, height:40, borderRadius:10, background:'rgba(255,255,255,0.06)', display:'flex', alignItems:'center', justifyContent:'center', fontSize:18, flexShrink:0 }}>
              {icon}
            </div>
            <div>
              <div style={{ fontSize:14, fontWeight:600, color:'#fff', marginBottom:2 }}>{label}</div>
              <div style={{ fontSize:13, color:'rgba(255,255,255,0.45)' }}>{desc}</div>
            </div>
          </div>
        ))}

        {/* Stats */}
        <div style={{ display:'flex', gap:32, marginTop:20, paddingTop:24, borderTop:'1px solid rgba(255,255,255,0.08)' }}>
          {[['2,400+','Renovations'],['96%','Satisfaction'],['$40M+','Managed']].map(([v,l])=>(
            <div key={l}>
              <div style={{ fontSize:24, fontWeight:700, color:'#a78bfa', fontFamily:'var(--font-display)' }}>{v}</div>
              <div style={{ fontSize:12, color:'rgba(255,255,255,0.4)', marginTop:2 }}>{l}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
