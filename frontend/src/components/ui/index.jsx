import React from 'react';

// ── Button ────────────────────────────────────────────────────────────
export function Button({ children, variant='primary', size='md', loading, style:ext, disabled, type='button', ...props }) {
  const base = {
    display:'inline-flex', alignItems:'center', justifyContent:'center', gap:6,
    fontWeight:600, borderRadius:'var(--radius-md)', border:'none', cursor: disabled||loading?'not-allowed':'pointer',
    opacity: disabled||loading?0.6:1, fontFamily:'inherit', transition:'all 0.15s',
    whiteSpace:'nowrap', textDecoration:'none',
  };
  const V = {
    primary:   { background:'var(--gradient-primary)', color:'#fff', boxShadow:'0 4px 14px rgba(8,119,134,0.35)' },
    secondary: { background:'#fff', color:'var(--color-text-primary)', border:'1.5px solid var(--color-border)', boxShadow:'var(--shadow-sm)' },
    ghost:     { background:'transparent', color:'var(--color-text-secondary)' },
    danger:    { background:'var(--color-red)', color:'#fff' },
    magenta:   { background:'var(--gradient-primary)', color:'#fff', boxShadow:'0 4px 14px rgba(54,98,106,0.35)' },
    outline:   { background:'transparent', color:'var(--color-accent)', border:'1.5px solid var(--color-accent)' },
  };
  const S = {
    xs: { padding:'4px 10px', fontSize:12 },
    sm: { padding:'6px 12px', fontSize:13 },
    md: { padding:'9px 18px', fontSize:14 },
    lg: { padding:'12px 24px', fontSize:15 },
    xl: { padding:'15px 32px', fontSize:16 },
  };
  return (
    <button type={type} style={{...base,...V[variant],...S[size],...ext}} disabled={disabled||loading} {...props}>
      {loading && <span style={{width:14,height:14,border:'2px solid currentColor',borderTopColor:'transparent',borderRadius:'50%',display:'inline-block',animation:'spin 0.7s linear infinite'}}/>}
      {children}
    </button>
  );
}

// ── Input ─────────────────────────────────────────────────────────────
export const Input = React.forwardRef(function Input({label,error,hint,style:ext,...props},ref){
  return (
    <div style={{display:'flex',flexDirection:'column',gap:5}}>
      {label && <label style={{fontSize:13,fontWeight:500,color:'var(--color-text-primary)'}}>{label}</label>}
      <input ref={ref}
        style={{width:'100%',padding:'10px 14px',borderRadius:8,fontSize:14,
          border:`1.5px solid ${error?'var(--color-red)':'var(--color-border)'}`,
          background:'#fff',outline:'none',boxSizing:'border-box',
          fontFamily:'inherit',color:'var(--color-text-primary)',transition:'all 0.15s',...ext}}
        onFocus={e=>{e.target.style.borderColor='var(--color-accent)';e.target.style.boxShadow='0 0 0 3px rgba(8,119,134,0.12)';}}
        onBlur={e=>{e.target.style.borderColor=error?'var(--color-red)':'var(--color-border)';e.target.style.boxShadow='none';}}
        {...props}/>
      {hint && !error && <p style={{fontSize:12,color:'var(--color-text-muted)',margin:0}}>{hint}</p>}
      {error && <p style={{color:'var(--color-red)',fontSize:12,margin:0}}>{error}</p>}
    </div>
  );
});

// ── Textarea ──────────────────────────────────────────────────────────
export const Textarea = React.forwardRef(function Textarea({label,error,rows=4,style:ext,...props},ref){
  return (
    <div style={{display:'flex',flexDirection:'column',gap:5}}>
      {label && <label style={{fontSize:13,fontWeight:500,color:'var(--color-text-primary)'}}>{label}</label>}
      <textarea ref={ref} rows={rows}
        style={{width:'100%',padding:'10px 14px',borderRadius:8,fontSize:14,
          border:`1.5px solid ${error?'var(--color-red)':'var(--color-border)'}`,
          background:'#fff',outline:'none',boxSizing:'border-box',
          fontFamily:'inherit',color:'var(--color-text-primary)',resize:'vertical',lineHeight:1.6,...ext}}
        onFocus={e=>{e.target.style.borderColor='var(--color-accent)';e.target.style.boxShadow='0 0 0 3px rgba(8,119,134,0.12)';}}
        onBlur={e=>{e.target.style.borderColor=error?'var(--color-red)':'var(--color-border)';e.target.style.boxShadow='none';}}
        {...props}/>
      {error && <p style={{color:'var(--color-red)',fontSize:12,margin:0}}>{error}</p>}
    </div>
  );
});

// ── Select ─────────────────────────────────────────────────────────────
export const Select = React.forwardRef(function Select({label,error,options=[],style:ext,...props},ref){
  return (
    <div style={{display:'flex',flexDirection:'column',gap:5}}>
      {label && <label style={{fontSize:13,fontWeight:500,color:'var(--color-text-primary)'}}>{label}</label>}
      <select ref={ref}
        style={{width:'100%',padding:'10px 14px',borderRadius:8,fontSize:14,
          border:`1.5px solid ${error?'var(--color-red)':'var(--color-border)'}`,
          background:'#fff',outline:'none',boxSizing:'border-box',
          fontFamily:'inherit',color:'var(--color-text-primary)',cursor:'pointer',...ext}}
        onFocus={e=>{e.target.style.borderColor='var(--color-accent)';e.target.style.boxShadow='0 0 0 3px rgba(8,119,134,0.12)';}}
        onBlur={e=>{e.target.style.borderColor=error?'var(--color-red)':'var(--color-border)';e.target.style.boxShadow='none';}}
        {...props}>
        {options.map(o=><option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
      {error && <p style={{color:'var(--color-red)',fontSize:12,margin:0}}>{error}</p>}
    </div>
  );
});

// ── Card ──────────────────────────────────────────────────────────────
export function Card({children,style:ext,onClick,hover=true,...props}){
  return (
    <div style={{background:'var(--color-surface)',borderRadius:'var(--radius-lg)',border:'1px solid var(--color-border)',
      boxShadow:'var(--shadow-sm)',cursor:onClick?'pointer':undefined,
      transition:'box-shadow 0.2s,border-color 0.2s,transform 0.15s',...ext}}
      onClick={onClick}
      onMouseEnter={onClick&&hover?e=>{e.currentTarget.style.boxShadow='var(--shadow-lg)';e.currentTarget.style.borderColor='var(--color-border-strong)';e.currentTarget.style.transform='translateY(-1px)';}:undefined}
      onMouseLeave={onClick&&hover?e=>{e.currentTarget.style.boxShadow='var(--shadow-sm)';e.currentTarget.style.borderColor='var(--color-border)';e.currentTarget.style.transform='translateY(0)';}:undefined}
      {...props}>{children}</div>
  );
}

// ── Badge ─────────────────────────────────────────────────────────────
export function Badge({children,variant='default',style:ext}){
  const V={
    default:{background:'var(--color-surface-2)',color:'var(--color-text-secondary)'},
    success:{background:'var(--color-green-light)',color:'#065f46'},
    warning:{background:'var(--color-amber-light)',color:'#92400e'},
    danger: {background:'var(--color-red-light)',color:'#991b1b'},
    info:   {background:'var(--color-blue-light)',color:'#1e40af'},
    accent: {background:'var(--color-accent-light)',color:'var(--color-accent-dark)'},
    magenta:{background:'var(--color-magenta-light)',color:'var(--color-magenta-dark)'},
    violet: {background:'var(--color-accent-light)',color:'var(--color-accent)'},
  };
  return <span style={{display:'inline-flex',alignItems:'center',padding:'3px 10px',borderRadius:20,fontSize:12,fontWeight:500,...V[variant],...ext}}>{children}</span>;
}

// ── Spinner ───────────────────────────────────────────────────────────
export function Spinner({size='md',color}){
  const s={sm:16,md:24,lg:40}[size];
  return <div style={{width:s,height:s,borderRadius:'50%',border:'2.5px solid var(--color-border)',borderTopColor:color||'var(--color-accent)',animation:'spin 0.7s linear infinite',flexShrink:0}}/>;
}

// ── PageLoader ────────────────────────────────────────────────────────
export function PageLoader(){
  return (
    <div style={{display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',minHeight:'100vh',gap:16}}>
      <div style={{width:48,height:48,borderRadius:'50%',background:'var(--gradient-primary)',display:'flex',alignItems:'center',justifyContent:'center',boxShadow:'var(--shadow-glow)'}}>
        <span style={{color:'#fff',fontWeight:700,fontSize:20}}>R</span>
      </div>
      <Spinner size="lg"/>
    </div>
  );
}

// ── EmptyState ────────────────────────────────────────────────────────
export function EmptyState({icon,title,description,action}){
  return (
    <div style={{display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',padding:'64px 16px',textAlign:'center'}}>
      {icon && <div style={{marginBottom:16,color:'var(--color-text-muted)',opacity:0.4}}>{icon}</div>}
      <h3 style={{fontSize:17,fontWeight:500,marginBottom:8}}>{title}</h3>
      {description && <p style={{fontSize:14,color:'var(--color-text-secondary)',marginBottom:24,maxWidth:340}}>{description}</p>}
      {action}
    </div>
  );
}

// ── Modal ─────────────────────────────────────────────────────────────
export function Modal({isOpen,onClose,title,children,size='md'}){
  if(!isOpen)return null;
  const W={sm:400,md:540,lg:720,xl:900}[size];
  return (
    <div style={{position:'fixed',inset:0,zIndex:1000,display:'flex',alignItems:'center',justifyContent:'center',padding:16}}>
      <div style={{position:'absolute',inset:0,background:'rgba(23,43,48,0.5)',backdropFilter:'blur(4px)'}} onClick={onClose}/>
      <div style={{position:'relative',width:'100%',maxWidth:W,background:'#fff',borderRadius:20,boxShadow:'0 24px 64px rgba(8,119,134,0.2)',overflow:'hidden',animation:'fadeIn 0.2s ease'}}>
        {title && (
          <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',padding:'18px 24px',borderBottom:'1px solid var(--color-border)'}}>
            <h2 style={{fontSize:17,fontWeight:600,margin:0}}>{title}</h2>
            <button onClick={onClose} style={{background:'none',border:'none',cursor:'pointer',color:'var(--color-text-muted)',fontSize:20,padding:4}}>✕</button>
          </div>
        )}
        <div style={{padding:24}}>{children}</div>
      </div>
    </div>
  );
}

// ── StatusBadge ───────────────────────────────────────────────────────
export function StatusBadge({status}){
  const map={
    draft:{variant:'default',label:'Draft'},
    design_pending:{variant:'warning',label:'Design Pending'},
    design_approved:{variant:'info',label:'Design Approved'},
    bidding:{variant:'info',label:'Bidding'},
    contractor_selected:{variant:'accent',label:'Contractor Selected'},
    in_progress:{variant:'warning',label:'In Progress'},
    completed:{variant:'success',label:'Completed'},
    cancelled:{variant:'danger',label:'Cancelled'},
    approved:{variant:'success',label:'Approved'},
    pending:{variant:'default',label:'Pending'},
    submitted:{variant:'info',label:'Submitted'},
    rejected:{variant:'danger',label:'Rejected'},
    processing:{variant:'magenta',label:'Processing'},
    succeeded:{variant:'success',label:'Paid'},
    released:{variant:'success',label:'Released'},
    rendered:{variant:'accent',label:'AI Rendered'},
  };
  const {variant,label}=map[status]||{variant:'default',label:status};
  return <Badge variant={variant}>{label}</Badge>;
}

// ── GradientIcon ──────────────────────────────────────────────────────
export function GradientIcon({children,size=40,gradient}){
  return (
    <div style={{width:size,height:size,borderRadius:size*0.3,
      background:gradient||'var(--gradient-primary)',
      display:'flex',alignItems:'center',justifyContent:'center',
      boxShadow:'0 4px 14px rgba(8,119,134,0.3)',flexShrink:0}}>
      {children}
    </div>
  );
}

// ── DesignTypeCard ────────────────────────────────────────────────────
export function DesignTypeCard({icon,title,description,gradient,onClick,active}){
  return (
    <div onClick={onClick} style={{
      padding:'20px',borderRadius:14,cursor:'pointer',
      border:`2px solid ${active?'var(--color-accent)':'var(--color-border)'}`,
      background:active?'var(--color-accent-light)':'#fff',
      transition:'all 0.2s',
      boxShadow:active?'0 0 0 3px rgba(8,119,134,0.15)':'var(--shadow-sm)',
    }}
    onMouseEnter={e=>{if(!active){e.currentTarget.style.borderColor='var(--color-border-strong)';e.currentTarget.style.boxShadow='var(--shadow-md)';}}}
    onMouseLeave={e=>{if(!active){e.currentTarget.style.borderColor='var(--color-border)';e.currentTarget.style.boxShadow='var(--shadow-sm)';}}}
    >
      <div style={{width:44,height:44,borderRadius:12,background:gradient||'var(--gradient-primary)',display:'flex',alignItems:'center',justifyContent:'center',marginBottom:12,boxShadow:'0 4px 12px rgba(8,119,134,0.25)'}}>
        {icon}
      </div>
      <div style={{fontSize:15,fontWeight:600,marginBottom:4,color:active?'var(--color-accent-dark)':'var(--color-text-primary)'}}>{title}</div>
      <div style={{fontSize:13,color:'var(--color-text-secondary)',lineHeight:1.5}}>{description}</div>
    </div>
  );
}

// ── ScoreRing (circular compatibility score) ──────────────────────────
export function ScoreRing({ score = 0, size = 80 }) {
  const stroke = 8;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const value = Math.max(0, Math.min(100, Number(score) || 0));
  const filled = (value / 100) * c;
  const color = value >= 70 ? '#10b981' : value >= 40 ? '#f59e0b' : '#ef4444';
  return (
    <svg width={size} height={size} viewBox={'0 0 ' + size + ' ' + size}>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#e1f1f0" strokeWidth={stroke} />
      <circle
        cx={size / 2} cy={size / 2} r={r} fill="none"
        stroke={color} strokeWidth={stroke} strokeLinecap="round"
        strokeDasharray={filled + ' ' + (c - filled)}
        transform={'rotate(-90 ' + size / 2 + ' ' + size / 2 + ')'}
        style={{ transition: 'stroke-dasharray 0.6s ease' }}
      />
      <text
        x={size / 2} y={size / 2} textAnchor="middle" dominantBaseline="central"
        fontSize={size / 3.2} fontWeight="700" fill={color}
      >
        {value}
      </text>
    </svg>
  );
}
