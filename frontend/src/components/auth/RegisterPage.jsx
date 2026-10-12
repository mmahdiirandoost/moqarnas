import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import toast from 'react-hot-toast';
import { Eye, EyeOff, Home, Hammer, Brush, UserPlus } from 'lucide-react';
import useAuthStore from '../../store/authStore';

const ROLES = [
  { value:'client',     label:'Homeowner',  icon:Home,   desc:'I want to renovate', gradient:'linear-gradient(135deg,#7c3aed,#a855f7)' },
  { value:'designer',   label:'Designer',   icon:Brush,  desc:'I design spaces',    gradient:'linear-gradient(135deg,#d946ef,#ec4899)' },
  { value:'contractor', label:'Contractor', icon:Hammer, desc:'I build projects',   gradient:'linear-gradient(135deg,#6366f1,#8b5cf6)' },
];

export default function RegisterPage() {
  const { register: registerUser } = useAuthStore();
  const navigate  = useNavigate();
  const [loading,       setLoading]       = useState(false);
  const [showPw,        setShowPw]        = useState(false);
  const [showConfirm,   setShowConfirm]   = useState(false);
  const [selectedRole,  setSelectedRole]  = useState('client');

  const { register, handleSubmit, watch, setValue, formState: { errors } } = useForm({ defaultValues:{ role:'client' } });
  const password = watch('password');

  const onSubmit = async (data) => {
    setLoading(true);
    try {
      await registerUser(data);
      toast.success('Account created! Please sign in.');
      navigate('/login');
    } catch (err) {
      const errs = err.response?.data;
      const msg  = errs ? Object.values(errs).flat().join(' ') : 'Registration failed.';
      toast.error(msg);
    } finally { setLoading(false); }
  };

  const inp = (err) => ({
    width:'100%', padding:'11px 14px', borderRadius:9, fontSize:14,
    border:`1.5px solid ${err?'var(--color-red)':'var(--color-border)'}`,
    background:'#fff', outline:'none', boxSizing:'border-box',
    fontFamily:'inherit', color:'var(--color-text-primary)', transition:'all 0.15s',
  });
  const onFocus = e => { e.target.style.borderColor='var(--color-accent)'; e.target.style.boxShadow='0 0 0 3px rgba(124,58,237,0.12)'; };
  const onBlur  = (err) => e => { e.target.style.borderColor=err?'var(--color-red)':'var(--color-border)'; e.target.style.boxShadow='none'; };

  return (
    <div style={{ minHeight:'100vh', background:'var(--gradient-dark)', display:'flex', alignItems:'center', justifyContent:'center', padding:24 }}>

      {/* Card */}
      <div style={{ width:'100%', maxWidth:580, background:'#fff', borderRadius:24, boxShadow:'0 32px 80px rgba(30,20,51,0.4)', overflow:'hidden' }}>

        {/* Card header */}
        <div style={{ background:'var(--gradient-dark)', padding:'30px 36px 26px', position:'relative', overflow:'hidden' }}>
          <div style={{ position:'absolute', top:-60, right:-60, width:200, height:200, borderRadius:'50%', background:'radial-gradient(circle,rgba(124,58,237,0.3),transparent 70%)' }}/>
          <div style={{ position:'absolute', bottom:-40, left:80, width:140, height:140, borderRadius:'50%', background:'radial-gradient(circle,rgba(217,70,239,0.2),transparent 70%)' }}/>

          <Link to="/login" style={{ display:'inline-flex', alignItems:'center', gap:10, textDecoration:'none', marginBottom:22, position:'relative' }}>
            <div style={{ width:38, height:38, borderRadius:10, background:'var(--gradient-primary)', display:'flex', alignItems:'center', justifyContent:'center', boxShadow:'0 4px 14px rgba(124,58,237,0.5)' }}>
              <span style={{ color:'#fff', fontWeight:800, fontSize:17 }}>R</span>
            </div>
            <span style={{ fontFamily:'var(--font-display)', fontSize:20, color:'#fff' }}>Renovate</span>
          </Link>

          <h1 style={{ fontFamily:'var(--font-display)', fontSize:30, fontWeight:400, color:'#fff', marginBottom:5, position:'relative' }}>Create your account</h1>
          <p style={{ color:'rgba(255,255,255,0.45)', fontSize:14, position:'relative' }}>Join thousands transforming their spaces with AI.</p>
        </div>

        {/* Form body */}
        <div style={{ padding:'28px 36px 32px' }}>
          <form onSubmit={handleSubmit(onSubmit)} style={{ display:'flex', flexDirection:'column', gap:16 }}>

            {/* Role picker */}
            <div>
              <label style={{ fontSize:13, fontWeight:600, color:'var(--color-text-primary)', display:'block', marginBottom:10 }}>I am a...</label>
              <input type="hidden" {...register('role')}/>
              <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr 1fr', gap:10 }}>
                {ROLES.map(({ value, label, icon:Icon, desc, gradient }) => {
                  const active = selectedRole === value;
                  return (
                    <button key={value} type="button"
                      onClick={()=>{ setSelectedRole(value); setValue('role',value); }}
                      style={{ padding:'14px 10px', borderRadius:12, textAlign:'center',
                        border:`2px solid ${active?'var(--color-accent)':'var(--color-border)'}`,
                        background: active?'var(--color-accent-light)':'#fafafa',
                        cursor:'pointer', transition:'all 0.15s',
                        boxShadow: active?'0 0 0 3px rgba(124,58,237,0.12)':'none',
                      }}>
                      <div style={{ width:32, height:32, borderRadius:8, background: active?gradient:'#e9e9ef', display:'flex', alignItems:'center', justifyContent:'center', margin:'0 auto 8px', transition:'background 0.2s' }}>
                        <Icon size={15} color={active?'#fff':'var(--color-text-muted)'}/>
                      </div>
                      <div style={{ fontSize:12, fontWeight:700, color: active?'var(--color-accent-dark)':'var(--color-text-secondary)', marginBottom:2 }}>{label}</div>
                      <div style={{ fontSize:11, color:'var(--color-text-muted)' }}>{desc}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Name row */}
            <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:12 }}>
              <div>
                <label style={{ fontSize:13, fontWeight:500, color:'var(--color-text-primary)', display:'block', marginBottom:5 }}>First name</label>
                <input placeholder="Jane" {...register('first_name',{required:'Required'})} style={inp(errors.first_name)} onFocus={onFocus} onBlur={onBlur(errors.first_name)}/>
                {errors.first_name && <p style={{color:'var(--color-red)',fontSize:11,marginTop:4}}>{errors.first_name.message}</p>}
              </div>
              <div>
                <label style={{ fontSize:13, fontWeight:500, color:'var(--color-text-primary)', display:'block', marginBottom:5 }}>Last name</label>
                <input placeholder="Smith" {...register('last_name',{required:'Required'})} style={inp(errors.last_name)} onFocus={onFocus} onBlur={onBlur(errors.last_name)}/>
                {errors.last_name && <p style={{color:'var(--color-red)',fontSize:11,marginTop:4}}>{errors.last_name.message}</p>}
              </div>
            </div>

            {/* Email */}
            <div>
              <label style={{ fontSize:13, fontWeight:500, color:'var(--color-text-primary)', display:'block', marginBottom:5 }}>Email address</label>
              <input type="email" placeholder="jane@example.com"
                {...register('email',{required:'Email required',pattern:{value:/\S+@\S+\.\S+/,message:'Invalid email'}})}
                style={inp(errors.email)} onFocus={onFocus} onBlur={onBlur(errors.email)}/>
              {errors.email && <p style={{color:'var(--color-red)',fontSize:11,marginTop:4}}>{errors.email.message}</p>}
            </div>

            {/* Username */}
            <div>
              <label style={{ fontSize:13, fontWeight:500, color:'var(--color-text-primary)', display:'block', marginBottom:5 }}>Username</label>
              <input placeholder="janesmith"
                {...register('username',{required:'Username required',minLength:{value:3,message:'Min 3 characters'}})}
                style={inp(errors.username)} onFocus={onFocus} onBlur={onBlur(errors.username)}/>
              {errors.username && <p style={{color:'var(--color-red)',fontSize:11,marginTop:4}}>{errors.username.message}</p>}
            </div>

            {/* Phone */}
            <div>
              <label style={{ fontSize:13, fontWeight:500, color:'var(--color-text-primary)', display:'block', marginBottom:5 }}>Phone <span style={{color:'var(--color-text-muted)',fontWeight:400}}>(optional)</span></label>
              <input type="tel" placeholder="+1 (555) 000-0000" {...register('phone')} style={inp(false)} onFocus={onFocus} onBlur={onBlur(false)}/>
            </div>

            {/* Passwords row */}
            <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:12 }}>
              {/* Password */}
              <div>
                <label style={{ fontSize:13, fontWeight:500, color:'var(--color-text-primary)', display:'block', marginBottom:5 }}>Password</label>
                <div style={{ position:'relative' }}>
                  <input type={showPw?'text':'password'} placeholder="Min 8 chars"
                    {...register('password',{required:'Required',minLength:{value:8,message:'Min 8 characters'}})}
                    style={{...inp(errors.password),paddingRight:40}} onFocus={onFocus} onBlur={onBlur(errors.password)}/>
                  <button type="button" onClick={()=>setShowPw(v=>!v)}
                    style={{position:'absolute',right:10,top:'50%',transform:'translateY(-50%)',background:'none',border:'none',cursor:'pointer',color:'var(--color-text-muted)',padding:0,display:'flex'}}>
                    {showPw?<EyeOff size={15}/>:<Eye size={15}/>}
                  </button>
                </div>
                {errors.password && <p style={{color:'var(--color-red)',fontSize:11,marginTop:4}}>{errors.password.message}</p>}
              </div>
              {/* Confirm */}
              <div>
                <label style={{ fontSize:13, fontWeight:500, color:'var(--color-text-primary)', display:'block', marginBottom:5 }}>Confirm password</label>
                <div style={{ position:'relative' }}>
                  <input type={showConfirm?'text':'password'} placeholder="••••••••"
                    {...register('password_confirm',{required:'Required',validate:v=>v===password||'Passwords do not match'})}
                    style={{...inp(errors.password_confirm),paddingRight:40}} onFocus={onFocus} onBlur={onBlur(errors.password_confirm)}/>
                  <button type="button" onClick={()=>setShowConfirm(v=>!v)}
                    style={{position:'absolute',right:10,top:'50%',transform:'translateY(-50%)',background:'none',border:'none',cursor:'pointer',color:'var(--color-text-muted)',padding:0,display:'flex'}}>
                    {showConfirm?<EyeOff size={15}/>:<Eye size={15}/>}
                  </button>
                </div>
                {errors.password_confirm && <p style={{color:'var(--color-red)',fontSize:11,marginTop:4}}>{errors.password_confirm.message}</p>}
              </div>
            </div>

            {/* Submit */}
            <button type="submit" disabled={loading} style={{
              marginTop:8, width:'100%', padding:'13px', borderRadius:11, border:'none',
              background: loading?'rgba(124,58,237,0.5)':'var(--gradient-primary)',
              color:'#fff', fontSize:15, fontWeight:600, fontFamily:'inherit',
              cursor: loading?'not-allowed':'pointer',
              display:'flex', alignItems:'center', justifyContent:'center', gap:8,
              boxShadow:'0 4px 16px rgba(124,58,237,0.4)', transition:'all 0.15s',
            }}>
              {loading
                ? <><span style={{width:16,height:16,border:'2px solid rgba(255,255,255,0.4)',borderTopColor:'#fff',borderRadius:'50%',display:'inline-block',animation:'spin 0.7s linear infinite'}}/> Creating account...</>
                : <><UserPlus size={16}/> Create account</>
              }
            </button>
          </form>

          <p style={{ textAlign:'center', marginTop:20, fontSize:14, color:'var(--color-text-secondary)' }}>
            Already have an account?{' '}
            <Link to="/login" style={{ color:'var(--color-accent)', fontWeight:600, textDecoration:'none' }}>Sign in</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
