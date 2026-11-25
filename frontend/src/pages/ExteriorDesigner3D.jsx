import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  Save, Download, FolderOpen, Plus, RotateCcw, Sun, Layers, Ruler, Palette, Receipt, Undo2, Redo2, ImagePlus, ShieldCheck, Package, X,
} from 'lucide-react';
import { exterior3dAPI } from '../services/api';
import WorkspaceTabs from '../components/studio3d/WorkspaceTabs';
import { SelectionsView, MoodBoardView, ProposalView } from '../components/studio3d/BoardViews';
import {
  emptyBoard, normalizeBoard, exteriorLines, boardLines, applySelections, computeTotals, estimateCsv,
} from '../components/studio3d/estimating';
import { boardActions } from '../components/studio3d/boardActions';
import useUndo, { useUndoKeys } from '../components/studio3d/useUndo';
import { budgetStatus } from '../components/studio3d/estimating';
import { TakeoffPanel, PackagesPanel, ExteriorReview, HousePhoto } from '../components/exterior3d/ExteriorPanels';
import { buildPackages } from '../components/exterior3d/packages';
import { reviewExterior } from '../components/exterior3d/review';
import { houseFromPhoto } from '../components/exterior3d/photoMap';
import { compressPhoto } from '../components/interior3d/photo';
import useAuthStore from '../store/authStore';
import { Button, Spinner } from '../components/ui';
import Scene from '../components/exterior3d/Scene';
import DesignModeSwitch from '../components/exterior3d/DesignModeSwitch';
import { isWebGLAvailable } from '../components/exterior3d/webgl';
import {
  money, slug, firstError, Swatch, Slider, Segmented, Toggle, tabStyle, overlayBtn, SavedDialog, ViewBoundary, NoWebGL,
} from '../components/studio3d/ui';
import { cameraPreset, formatHour, VIEW_NAMES } from '../components/exterior3d/views';
import { computeLayout } from '../components/exterior3d/layout';
import {
  SURFACES, PRESETS, TINT_PALETTE, PARAM_LIMITS, getMaterial, materialsForSurface,
  buildMaterials, buildParams, applyPreset, activeSurfaces,
} from '../components/exterior3d/catalog';

const VIEW_LABELS = { corner: 'Corner', front: 'Front', back: 'Back', top: 'Top' };
const KEEP_NOTE = 'Keep existing';
const DEFAULT_NAME = 'My exterior';

// ── left panel ────────────────────────────────────────────────────────

function SurfaceList({ params, materials, selected, onSelect, kept = [] }) {
  const active = useMemo(() => activeSurfaces(params), [params]);
  return (
    <div style={{ padding: 10, display: 'flex', flexDirection: 'column', gap: 6 }}>
      <p style={{ fontSize: 12, color: 'var(--color-text-muted)', padding: '2px 4px 6px' }}>
        Click a part of the house, or pick a surface here, then choose its material on the right.
      </p>
      {active.map((s) => {
        const def = getMaterial(materials[s.id].material);
        const on = selected === s.id;
        return (
          <button
            key={s.id} type="button" aria-pressed={on} onClick={() => onSelect(s.id)}
            style={{
              display: 'flex', alignItems: 'center', gap: 10, padding: '8px 10px', borderRadius: 10, cursor: 'pointer', textAlign: 'left', fontFamily: 'inherit',
              border: '1.5px solid ' + (on ? 'var(--color-accent)' : 'var(--color-border)'),
              background: on ? 'var(--color-accent-light)' : '#fff',
              boxShadow: on ? '0 0 0 3px rgba(124,58,237,0.12)' : 'none',
            }}
          >
            <Swatch def={def} tint={materials[s.id].tint} size={36} />
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--color-text-primary)' }}>{s.label}</div>
              <div style={{ fontSize: 11, color: 'var(--color-text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{kept.includes(s.id) ? 'Keep existing — not priced' : def.name}</div>
            </div>
          </button>
        );
      })}
    </div>
  );
}

function HousePanel({ params, setParam, photoProps }) {
  const L = PARAM_LIMITS;
  const flat = params.roofType === 'flat';
  return (
    <div style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 14 }}>
      <Slider label="Width" value={params.width} min={L.width[0]} max={L.width[1]} step={L.width[2]} unit=" m" onChange={(v) => setParam('width', v)} />
      <Slider label="Depth" value={params.depth} min={L.depth[0]} max={L.depth[1]} step={L.depth[2]} unit=" m" onChange={(v) => setParam('depth', v)} />
      <Segmented label="Floors" value={params.floors} onChange={(v) => setParam('floors', v)} options={[1, 2, 3].map((n) => ({ value: n, label: String(n) }))} />
      <Slider label="Floor height" value={params.floorHeight} min={L.floorHeight[0]} max={L.floorHeight[1]} step={L.floorHeight[2]} unit=" m" onChange={(v) => setParam('floorHeight', v)} />
      <Slider label="Windows per floor (front)" value={params.windowsPerFloor} min={L.windowsPerFloor[0]} max={L.windowsPerFloor[1]} step={1} onChange={(v) => setParam('windowsPerFloor', v)} />

      <div style={{ height: 1, background: 'var(--color-border)' }} />
      <Segmented
        label="Roof shape" value={params.roofType} onChange={(v) => setParam('roofType', v)}
        options={[{ value: 'gable', label: 'Gable' }, { value: 'hip', label: 'Hip' }, { value: 'shed', label: 'Mono' }, { value: 'flat', label: 'Flat' }]}
      />
      <Slider label="Roof pitch" value={params.roofPitch} min={L.roofPitch[0]} max={L.roofPitch[1]} step={1} unit="°" disabled={flat} onChange={(v) => setParam('roofPitch', v)} />
      <Slider label="Roof overhang" value={params.overhang} min={L.overhang[0]} max={L.overhang[1]} step={L.overhang[2]} unit=" m" onChange={(v) => setParam('overhang', v)} />

      <div style={{ height: 1, background: 'var(--color-border)' }} />
      <Segmented
        label="Garage" value={params.garage} onChange={(v) => setParam('garage', v)}
        options={[{ value: 'none', label: 'None' }, { value: 'left', label: 'Left' }, { value: 'right', label: 'Right' }]}
      />
      <Toggle label="Covered porch" checked={params.porch} onChange={(v) => setParam('porch', v)} />
      <Toggle label="Chimney" checked={params.chimney && !flat} disabled={flat} hint={flat ? 'pitched roofs only' : undefined} onChange={(v) => setParam('chimney', v)} />
      <Toggle label="Fence" checked={params.fence} onChange={(v) => setParam('fence', v)} />
      <Toggle label="Shrubs & trees" checked={params.landscaping} onChange={(v) => setParam('landscaping', v)} />

      <div style={{ height: 1, background: 'var(--color-border)' }} />
      <Segmented label="Front of the house faces" value={params.facing || 'S'} onChange={(v) => setParam('facing', v)}
        options={[{ value: 'N', label: 'North' }, { value: 'E', label: 'East' }, { value: 'S', label: 'South' }, { value: 'W', label: 'West' }]} />
      <p style={{ fontSize: 11, color: 'var(--color-text-muted)', margin: 0 }}>Sets where the sun is, so light and shadows match the real site.</p>
      {photoProps && (
        <>
          <div style={{ height: 1, background: 'var(--color-border)' }} />
          <HousePhoto {...photoProps} />
        </>
      )}
    </div>
  );
}

function StylesPanel({ onApply }) {
  return (
    <div style={{ padding: 10, display: 'flex', flexDirection: 'column', gap: 8 }}>
      <p style={{ fontSize: 12, color: 'var(--color-text-muted)', padding: '2px 4px 4px' }}>
        Start from a complete style, then change anything you like.
      </p>
      {PRESETS.map((p) => (
        <button
          key={p.id} type="button" onClick={() => onApply(p.id)} aria-label={`Apply ${p.name}`}
          style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 12px', borderRadius: 10, cursor: 'pointer', textAlign: 'left', fontFamily: 'inherit', border: '1.5px solid var(--color-border)', background: '#fff' }}
        >
          <span style={{ fontSize: 24 }}>{p.emoji}</span>
          <span>
            <span style={{ display: 'block', fontSize: 13, fontWeight: 600, color: 'var(--color-text-primary)' }}>{p.name}</span>
            <span style={{ display: 'block', fontSize: 11, color: 'var(--color-text-muted)' }}>{p.description}</span>
          </span>
        </button>
      ))}
    </div>
  );
}

// ── right panel ───────────────────────────────────────────────────────

function MaterialPanel({ surfaceId, materials, onPick, onTint, kept = false, onKeep }) {
  if (!surfaceId) {
    return (
      <div style={{ padding: 28, textAlign: 'center', color: 'var(--color-text-muted)', fontSize: 13, lineHeight: 1.6 }}>
        <Palette size={34} style={{ margin: '0 auto 10px', opacity: 0.35 }} />
        Click any part of the house in the 3D view, or choose a surface on the left, to pick a material for it.
      </div>
    );
  }
  const surface = SURFACES.find((s) => s.id === surfaceId);
  const current = materials[surfaceId];
  const currentDef = getMaterial(current.material);
  const groups = materialsForSurface(surfaceId);

  return (
    <div style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div>
        <h3 style={{ fontSize: 16, fontFamily: 'var(--font-body)', fontWeight: 600 }}>{surface.label}</h3>
        <p style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>{surface.hint}</p>
        {onKeep && (
          <div style={{ marginTop: 8, padding: '8px 10px', borderRadius: 8, background: kept ? '#fffaeb' : 'var(--color-surface-2)' }}>
            <Toggle label="Keep existing — leave out of the estimate" checked={kept} onChange={onKeep} />
          </div>
        )}
      </div>

      {currentDef.tintable && (
        <div>
          <div style={{ fontSize: 12, fontWeight: 600, marginBottom: 8 }}>Colour</div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
            {TINT_PALETTE.map((hex) => (
              <button
                key={hex} type="button" aria-label={`Colour ${hex}`} aria-pressed={current.tint === hex} onClick={() => onTint(surfaceId, hex)}
                style={{
                  width: 24, height: 24, borderRadius: '50%', background: hex, cursor: 'pointer', padding: 0,
                  border: current.tint === hex ? '2px solid var(--color-accent)' : '1px solid var(--color-border-strong)',
                  boxShadow: current.tint === hex ? '0 0 0 2px #fff inset' : 'none',
                }}
              />
            ))}
            <input
              type="color" aria-label="Custom colour" value={current.tint || currentDef.base}
              onChange={(e) => onTint(surfaceId, e.target.value)}
              style={{ width: 28, height: 28, padding: 0, border: 'none', background: 'none', cursor: 'pointer' }}
            />
          </div>
          {current.tint && (
            <button type="button" onClick={() => onTint(surfaceId, '')} style={{ marginTop: 8, background: 'none', border: 'none', color: 'var(--color-accent)', fontSize: 12, cursor: 'pointer', fontFamily: 'inherit', padding: 0 }}>
              Back to the original colour
            </button>
          )}
        </div>
      )}

      {groups.map((g) => (
        <div key={g.name}>
          <div style={{ fontSize: 12, fontWeight: 600, marginBottom: 8 }}>{g.name}</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
            {g.items.map((def) => {
              const on = current.material === def.id;
              return (
                <button
                  key={def.id} type="button" aria-label={def.name} aria-pressed={on} onClick={() => onPick(surfaceId, def)}
                  style={{
                    padding: 5, borderRadius: 10, cursor: 'pointer', textAlign: 'center', fontFamily: 'inherit',
                    border: '2px solid ' + (on ? 'var(--color-accent)' : 'var(--color-border)'),
                    background: on ? 'var(--color-accent-light)' : '#fff',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'center' }}>
                    <Swatch def={def} tint={on ? current.tint : ''} size={64} radius={6} />
                  </div>
                  <div style={{ fontSize: 11, fontWeight: 600, marginTop: 4, lineHeight: 1.25, color: 'var(--color-text-primary)' }}>{def.name}</div>
                  <div style={{ fontSize: 10, color: 'var(--color-text-muted)' }}>~${def.price}/m²</div>
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

// ── page ──────────────────────────────────────────────────────────────

export default function ExteriorDesigner3D() {
  const { id } = useParams();
  const navigate = useNavigate();
  const initial = useMemo(() => applyPreset('farmhouse'), []);

  const [params, setParams] = useState(initial.params);
  const [materials, setMaterials] = useState(initial.materials);
  const [selected, setSelected] = useState(null);
  const [name, setName] = useState(DEFAULT_NAME);
  const [designId, setDesignId] = useState(id ? Number(id) : null);
  const [loading, setLoading] = useState(!!id);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [leftTab, setLeftTab] = useState('surfaces');
  const [rightTab, setRightTab] = useState('materials');
  const [viewGoal, setViewGoal] = useState(() => ({ key: 0, ...cameraPreset('corner', initial.params) }));
  const [showSaved, setShowSaved] = useState(false);
  const [saved, setSaved] = useState([]);
  const [savedLoading, setSavedLoading] = useState(false);
  const [board, setBoard] = useState(emptyBoard);
  const [brief, setBrief] = useState({});
  const [thumb, setThumb] = useState('');
  const [shareToken, setShareToken] = useState(null);
  const [approval, setApproval] = useState({});
  const [sharing, setSharing] = useState(false);
  const [workspace, setWorkspace] = useState('3d');       // 3d | selections | mood | proposal
  const [photo, setPhoto] = useState('');
  const [analysing, setAnalysing] = useState(false);
  const [analysis, setAnalysis] = useState(null);
  const [compare, setCompare] = useState({ on: false, opacity: 0.5 });
  const user = useAuthStore((st) => st.user);

  const apiRef = useRef(null);
  const controlsRef = useRef(null);
  const loadedIdRef = useRef(id ? null : undefined);
  const webgl = useMemo(() => isWebGLAvailable(), []);

  const flyTo = useCallback((viewName, p) => setViewGoal((g) => ({ key: g.key + 1, ...cameraPreset(viewName, p) })), []);

  // ── undo / redo: house, materials and the board ──
  const snapshot = useMemo(() => ({ params, materials, board }), [params, materials, board]);
  const restore = useCallback((st) => { setParams(st.params); setMaterials(st.materials); setBoard(st.board); setDirty(true); }, []);
  const history = useUndo(snapshot, restore);
  useUndoKeys(history.undo, history.redo);
  const resetHistory = history.reset;

  const resetToNew = useCallback(() => {
    const fresh = applyPreset('farmhouse');
    resetHistory();
    setParams(fresh.params); setMaterials(fresh.materials); setSelected(null);
    setBoard(emptyBoard()); setBrief({}); setThumb(''); setShareToken(null); setApproval({}); setPhoto(''); setAnalysis(null);
    setName(DEFAULT_NAME); setDesignId(null); setDirty(false); loadedIdRef.current = undefined;
    flyTo('corner', fresh.params);
  }, [flyTo, resetHistory]);

  // open a saved design from /exterior-designer/:id (or go back to a blank one)
  useEffect(() => {
    if (!id) { if (loadedIdRef.current !== undefined) resetToNew(); return undefined; }
    if (Number(id) === loadedIdRef.current) return undefined;          // we just saved this one — already on screen
    let cancelled = false;
    setLoading(true);
    exterior3dAPI.get(id)
      .then(({ data }) => {
        if (cancelled) return;
        const p = buildParams(data.params);
        resetHistory();
        setParams(p); setMaterials(buildMaterials(data.materials)); setName(data.name || DEFAULT_NAME);
        setDesignId(data.id); loadedIdRef.current = data.id; setDirty(false); setSelected(null);
        setBoard(normalizeBoard(data.board)); setBrief(data.brief || {}); setThumb(data.thumbnail || ''); setPhoto(data.photo || ''); setAnalysis(null);
        setShareToken(data.share_token || null); setApproval(data.approval || {});
        flyTo('corner', p);
      })
      .catch(() => { if (!cancelled) { toast.error('Could not open that design.'); navigate('/exterior-designer', { replace: true }); } })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [id, navigate, flyTo, resetToNew, resetHistory]);

  // a selected surface that no longer exists (e.g. garage switched off) is deselected
  useEffect(() => {
    if (selected && !activeSurfaces(params).some((s) => s.id === selected)) setSelected(null);
  }, [params, selected]);

  const onSelect = useCallback((surface) => {
    setSelected(surface);
    if (surface) setRightTab('materials');
  }, []);

  const setParam = (key, value) => { setParams((p) => ({ ...p, [key]: value })); setDirty(true); };

  const pickMaterial = (surface, def) => {
    setMaterials((m) => {
      const prev = getMaterial(m[surface].material);
      const keepTint = def.tintable && prev && prev.tintable ? m[surface].tint : '';
      return { ...m, [surface]: { material: def.id, tint: keepTint } };
    });
    setDirty(true);
  };

  const setTint = (surface, tint) => {
    setMaterials((m) => ({ ...m, [surface]: { ...m[surface], tint } }));
    setDirty(true);
  };

  const applyStyle = (presetId) => {
    const p = applyPreset(presetId);
    const next = { ...p.params, timeOfDay: params.timeOfDay };
    setParams(next); setMaterials(p.materials); setSelected(null); setDirty(true);
    flyTo('corner', next);
  };

  const L = useMemo(() => computeLayout(params), [params]);

  // ── selections, estimate & proposal (Houzz Pro style) ──
  const lines = useMemo(
    () => applySelections([...exteriorLines(params, materials, board.prices), ...boardLines(board, {})], board.selections),
    [params, materials, board],
  );
  const totals = useMemo(() => computeTotals(lines, board.estimate), [lines, board.estimate]);
  const actions = boardActions(setBoard, setDirty);
  const budget = budgetStatus(totals.total, board.estimate.budget);

  // ── keep existing: a surface that stays as it is is left out of the estimate ──
  const kept = useMemo(() => Object.entries(board.selections)
    .filter(([k, v]) => k.startsWith('ext:') && v.include === false && v.note === KEEP_NOTE).map(([k]) => k.slice(4)), [board.selections]);
  const setKeep = (surface, keep) => actions.setSelection(`ext:${surface}`, keep ? { include: false, note: KEEP_NOTE } : { include: true, note: '' });

  // ── good / better / best ──
  const packages = useMemo(() => buildPackages(materials, board.prices, (mats) => computeTotals(
    applySelections([...exteriorLines(params, mats, board.prices), ...boardLines(board, {})], board.selections), board.estimate,
  ).total, params), [materials, params, board]);
  const applyPackage = (p) => { setMaterials(p.materials); setDirty(true); setSelected(null); toast.success(`${p.label} package applied — undo with Ctrl/⌘ Z.`); };

  // ── design review ──
  const issues = useMemo(() => reviewExterior(params, materials, { keepExisting: kept }), [params, materials, kept]);
  const issueCount = issues.filter((i) => i.severity !== 'tip').length;

  // ── photo of the house (optional) ──
  const uploadPhoto = async (file) => {
    try { setPhoto(await compressPhoto(file)); setAnalysis(null); setDirty(true); toast.success('Photo added — compare it with the 3D house, or read it with AI.'); }
    catch (err) { toast.error(err.message || 'Could not use that photo.'); }
  };
  const analysePhoto = async () => {
    setAnalysing(true);
    try { const { data } = await exterior3dAPI.analyzePhoto({ image: photo }); setAnalysis(data); }
    catch (err) { toast.error(firstError(err)); } finally { setAnalysing(false); }
  };
  const applyAnalysis = () => {
    const next = houseFromPhoto(params, materials, analysis);
    setParams(next.params); setMaterials(next.materials); setDirty(true); setAnalysis(null); setSelected(null);
    flyTo('front', next.params);
    toast.success('House updated from the photo.');
  };
  const photoProps = {
    photo, onUpload: uploadPhoto, onRemove: () => { setPhoto(''); setAnalysis(null); setCompare((c) => ({ ...c, on: false })); setDirty(true); },
    onAnalyse: analysePhoto, analysing, analysis, onApply: applyAnalysis, onDismiss: () => setAnalysis(null), compare, setCompare,
  };
  const addView = () => {
    if (!apiRef.current) { toast.error('The 3D view is not ready yet.'); return; }
    if (board.moodboard.images.length >= 8) { toast.error('The mood board already holds 8 images — remove one first.'); return; }
    let shot = '';
    for (const [w, q] of [[1280, 0.8], [1024, 0.72], [800, 0.66]]) {
      shot = apiRef.current.capture({ width: w, height: Math.round(w * 0.625), type: 'image/jpeg', quality: q });
      if (shot && shot.length <= 290000) break;
    }
    if (!shot || shot.length > 290000) { toast.error('Could not capture this view.'); return; }
    actions.setMoodboard({ images: [...board.moodboard.images, shot] });
    toast.success('View added to the mood board and the proposal.');
  };

  // ── save / load / export ──
  const save = async ({ quiet } = {}) => {
    setSaving(true);
    try {
      // the 3D view is not on screen in the board workspaces: use the picture taken when it was left
      const shot = (apiRef.current ? apiRef.current.capture({ width: 360, height: 225, type: 'image/jpeg', quality: 0.72 }) : '') || thumb;
      const payload = { name: name.trim() || DEFAULT_NAME, params, materials, board, brief, photo, ...(shot ? { thumbnail: shot } : {}) };
      const { data } = designId ? await exterior3dAPI.update(designId, payload) : await exterior3dAPI.create(payload);
      const isNew = !designId;
      setDesignId(data.id); loadedIdRef.current = data.id; setDirty(false);
      if (data.thumbnail !== undefined) setThumb(data.thumbnail);
      if (!quiet) toast.success('Design saved');
      if (isNew) navigate(`/exterior-designer/${data.id}`, { replace: true });
      return data.id;
    } catch (err) {
      toast.error(firstError(err));
      return null;
    } finally {
      setSaving(false);
    }
  };

  // client proposal link: the design is saved first so the client sees what is on screen
  const share = async () => {
    setSharing(true);
    try {
      const pk = dirty || !designId ? await save({ quiet: true }) : designId;
      if (!pk) return;
      const { data } = await exterior3dAPI.share(pk);
      setShareToken(data.share_token); setApproval(data.approval || {});
      toast.success('Client link ready');
    } catch (err) { toast.error(firstError(err)); } finally { setSharing(false); }
  };
  const unshare = async () => {
    if (!window.confirm('Turn off the client link? The client will no longer be able to open the proposal.')) return;
    try { await exterior3dAPI.unshare(designId); setShareToken(null); } catch (err) { toast.error(firstError(err)); }
  };
  const resetApproval = async () => {
    try { const { data } = await exterior3dAPI.share(designId, { reset_approval: true }); setApproval(data.approval || {}); } catch (err) { toast.error(firstError(err)); }
  };
  const switchWorkspace = (next) => {
    if (workspace === '3d' && next !== '3d' && apiRef.current) {
      const shot = apiRef.current.capture({ width: 360, height: 225, type: 'image/jpeg', quality: 0.72 });
      if (shot) setThumb(shot);
    }
    setWorkspace(next);
  };
  const downloadEstimate = () => {
    const a = document.createElement('a');
    a.href = `data:text/csv;charset=utf-8,${encodeURIComponent(estimateCsv(lines, totals))}`; a.download = `${slug(name, 'exterior')}-estimate.csv`;
    document.body.appendChild(a); a.click(); a.remove();
  };

  const download = () => {
    const url = apiRef.current ? apiRef.current.capture({ type: 'image/png' }) : null;
    if (!url) { toast.error('The 3D view is not ready yet.'); return; }
    const a = document.createElement('a');
    a.href = url; a.download = `${slug(name, 'exterior')}.png`;
    document.body.appendChild(a); a.click(); a.remove();
  };

  const startNew = () => {
    if (dirty && !window.confirm('Discard your unsaved changes?')) return;
    resetToNew();
    if (id) navigate('/exterior-designer');
  };

  const openSaved = async () => {
    setShowSaved(true); setSavedLoading(true);
    try {
      const { data } = await exterior3dAPI.list();
      setSaved(Array.isArray(data) ? data : (data.results || []));
    } catch { toast.error('Could not load your saved designs.'); } finally { setSavedLoading(false); }
  };

  const openDesign = (d) => {
    if (dirty && !window.confirm('Discard your unsaved changes?')) return;
    setShowSaved(false);
    if (String(d.id) === String(id)) { loadedIdRef.current = null; setDirty(false); }
    navigate(`/exterior-designer/${d.id}`);
  };

  const deleteDesign = async (d) => {
    if (!window.confirm(`Delete “${d.name}”?`)) return;
    try {
      await exterior3dAPI.delete(d.id);
      setSaved((list) => list.filter((x) => x.id !== d.id));
      if (d.id === designId) { setDesignId(null); loadedIdRef.current = undefined; if (id) navigate('/exterior-designer', { replace: true }); }
    } catch { toast.error('Could not delete.'); }
  };

  const selectedLabel = selected ? SURFACES.find((s) => s.id === selected).label : null;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: 'calc(100vh - 64px)', overflow: 'hidden' }}>
      {/* top bar */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '8px 16px', background: '#fff', borderBottom: '1px solid var(--color-border)', flexShrink: 0, flexWrap: 'wrap' }}>
        <DesignModeSwitch active="exterior" />
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flex: 1, minWidth: 180 }}>
          <input
            aria-label="Design name" value={name} maxLength={200}
            onChange={(e) => { setName(e.target.value); setDirty(true); }}
            style={{ flex: 1, maxWidth: 320, padding: '7px 10px', borderRadius: 8, border: '1px solid var(--color-border)', fontSize: 14, fontFamily: 'inherit', outline: 'none' }}
          />
          {dirty && <span title="Unsaved changes" style={{ fontSize: 12, color: 'var(--color-amber)' }}>● unsaved</span>}
        </div>
        <button type="button" title="Estimated design price — open the selections" onClick={() => switchWorkspace('selections')}
          style={{ fontSize: 13, color: 'var(--color-text-secondary)', background: 'none', border: 'none', cursor: 'pointer', fontFamily: 'inherit' }}>
          Estimate <strong data-testid="design-total" style={{ color: budget && budget.over ? '#b42318' : 'var(--color-accent-dark)' }}>{money(totals.total, 1)}</strong>
          {budget && <span style={{ marginLeft: 4, fontSize: 11, color: budget.over ? '#b42318' : '#067647' }}>{budget.over ? 'over budget' : `of ${money(budget.budget, 1)}`}</span>}
        </button>
        {approval.status && (
          <span style={{ fontSize: 11, fontWeight: 600, padding: '3px 8px', borderRadius: 10, background: approval.status === 'approved' ? '#ecfdf3' : '#fef3f2', color: approval.status === 'approved' ? '#067647' : '#b42318' }}>
            {approval.status === 'approved' ? 'Client approved' : 'Client declined'}
          </span>
        )}
        <span style={{ display: 'inline-flex', gap: 2 }}>
          <button type="button" aria-label="Undo" title="Undo (Ctrl/⌘ Z)" disabled={!history.canUndo} onClick={history.undo} style={{ ...overlayBtn, padding: '6px 8px', opacity: history.canUndo ? 1 : 0.4 }}><Undo2 size={14} /></button>
          <button type="button" aria-label="Redo" title="Redo (Ctrl/⌘ Shift Z)" disabled={!history.canRedo} onClick={history.redo} style={{ ...overlayBtn, padding: '6px 8px', opacity: history.canRedo ? 1 : 0.4 }}><Redo2 size={14} /></button>
        </span>
        <Button variant="secondary" size="sm" onClick={openSaved}><FolderOpen size={14} /> My designs</Button>
        <Button variant="secondary" size="sm" onClick={startNew}><Plus size={14} /> New</Button>
        <Button variant="secondary" size="sm" onClick={download} disabled={!webgl}><Download size={14} /> Image</Button>
        <Button size="sm" onClick={() => save()} loading={saving}><Save size={14} /> Save</Button>
      </div>

      <WorkspaceTabs value={workspace} onChange={switchWorkspace} hide={['plan']} badge={{ selections: lines.length }} />

      {workspace !== '3d' ? (
        <div style={{ flex: 1, minHeight: 0, position: 'relative' }}>
          {workspace === 'selections' && (
            <SelectionsView
              lines={lines} totals={totals} roomGroups={[]}
              onSelection={actions.setSelection} onPrice={actions.setLinePrice} onAddCustom={actions.addCustom} onRemoveCustom={actions.removeCustom}
              budget={board.estimate.budget} onBudget={(v) => actions.setEstimate({ budget: v })}
              onOpenProposal={() => setWorkspace('proposal')}
            />
          )}
          {workspace === 'mood' && <MoodBoardView lines={lines} board={board} brief={brief} onMoodboard={actions.setMoodboard} />}
          {workspace === 'proposal' && (
            <ProposalView
              kind="exterior" title={name.trim() || DEFAULT_NAME} lines={lines} totals={totals} board={board} brief={brief} thumbnail={thumb}
              options={packages}
              designer={{ name: user ? [user.first_name, user.last_name].filter(Boolean).join(' ') : '', email: user ? user.email : '' }}
              approval={approval} shareToken={shareToken} sharing={sharing} dirty={dirty}
              onEstimate={actions.setEstimate} onShare={share} onUnshare={unshare} onResetApproval={resetApproval} onDownloadCsv={downloadEstimate}
            />
          )}
        </div>
      ) : (
      <div style={{ display: 'flex', flex: 1, minHeight: 0 }}>
        {/* left */}
        <aside style={{ width: 300, flexShrink: 0, background: '#fff', borderRight: '1px solid var(--color-border)', display: 'flex', flexDirection: 'column', minHeight: 0 }}>
          <div style={{ display: 'flex', borderBottom: '1px solid var(--color-border)', flexShrink: 0 }}>
            <button type="button" style={tabStyle(leftTab === 'surfaces')} onClick={() => setLeftTab('surfaces')}><Layers size={13} /> Surfaces</button>
            <button type="button" style={tabStyle(leftTab === 'house')} onClick={() => setLeftTab('house')}><Ruler size={13} /> House</button>
            <button type="button" style={tabStyle(leftTab === 'styles')} onClick={() => setLeftTab('styles')}><Palette size={13} /> Styles</button>
          </div>
          <div style={{ flex: 1, overflowY: 'auto' }}>
            {leftTab === 'surfaces' && <SurfaceList params={params} materials={materials} selected={selected} onSelect={onSelect} kept={kept} />}
            {leftTab === 'house' && <HousePanel params={params} setParam={setParam} photoProps={photoProps} />}
            {leftTab === 'styles' && <StylesPanel onApply={applyStyle} />}
          </div>
        </aside>

        {/* centre: 3D */}
        <main style={{ flex: 1, position: 'relative', minWidth: 0, background: '#cfe0ef' }}>
          {webgl ? (
            <ViewBoundary>
              <Scene
                params={params} materials={materials} selected={selected} onSelect={onSelect}
                viewGoal={viewGoal} apiRef={apiRef} controlsRef={controlsRef}
              />
            </ViewBoundary>
          ) : <NoWebGL />}

          {loading && (
            <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(255,255,255,0.6)' }}><Spinner size="lg" /></div>
          )}

          {compare.on && photo && (
            <img data-testid="house-photo-overlay" src={photo} alt="" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'contain', opacity: compare.opacity, pointerEvents: 'none' }} />
          )}

          {webgl && (
            <>
              {compare.on && photo && (
                <div style={{ position: 'absolute', right: 12, bottom: 64, display: 'flex', alignItems: 'center', gap: 8, padding: '6px 10px', borderRadius: 10, background: 'rgba(255,255,255,0.92)', border: '1px solid var(--color-border)' }}>
                  <span style={{ fontSize: 12 }}>Photo</span>
                  <input type="range" aria-label="Photo opacity" min={0.1} max={0.9} step={0.05} value={compare.opacity} onChange={(e) => setCompare((c) => ({ ...c, opacity: parseFloat(e.target.value) }))} style={{ width: 90, accentColor: '#7c3aed' }} />
                  <button type="button" aria-label="Close photo" onClick={() => setCompare((c) => ({ ...c, on: false }))} style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}><X size={13} /></button>
                </div>
              )}
              {issueCount > 0 && (
                <button type="button" data-testid="ext-review-chip" onClick={() => setRightTab('review')}
                  style={{ ...overlayBtn, position: 'absolute', top: 12, left: 12, display: 'flex', alignItems: 'center', gap: 6, color: issues.some((i) => i.severity === 'error') ? '#b42318' : '#b54708' }}>
                  <ShieldCheck size={13} /> {issueCount} to check
                </button>
              )}
              <div style={{ position: 'absolute', top: 56, left: '50%', transform: 'translateX(-50%)', pointerEvents: 'none' }}>
                <div style={{ padding: '6px 14px', borderRadius: 20, fontSize: 12, fontWeight: 600, background: selected ? 'var(--gradient-primary)' : 'rgba(255,255,255,0.92)', color: selected ? '#fff' : 'var(--color-text-secondary)', boxShadow: 'var(--shadow-md)' }}>
                  {selected ? `${selectedLabel} — choose a material →` : 'Click any part of the house to change its material'}
                </div>
              </div>

              <div style={{ position: 'absolute', top: 12, right: 12, display: 'flex', gap: 6 }}>
                {VIEW_NAMES.map((v) => (
                  <button key={v} type="button" style={overlayBtn} onClick={() => flyTo(v, params)} aria-label={`${VIEW_LABELS[v]} view`}>{VIEW_LABELS[v]}</button>
                ))}
                <button type="button" style={overlayBtn} onClick={() => flyTo('corner', params)} aria-label="Reset view" title="Reset view"><RotateCcw size={12} /></button>
                <button type="button" style={overlayBtn} onClick={addView} aria-label="Add view to proposal" title="Save this view to the mood board and the client proposal"><ImagePlus size={12} /> Add view</button>
              </div>

              <div style={{ position: 'absolute', left: 12, bottom: 12, display: 'flex', alignItems: 'center', gap: 10, padding: '8px 14px', borderRadius: 12, background: 'rgba(255,255,255,0.92)', border: '1px solid var(--color-border)', backdropFilter: 'blur(4px)' }}>
                <Sun size={16} color="var(--color-amber)" />
                <input
                  type="range" aria-label="Time of day" min={PARAM_LIMITS.timeOfDay[0]} max={PARAM_LIMITS.timeOfDay[1]} step={PARAM_LIMITS.timeOfDay[2]}
                  value={params.timeOfDay} onChange={(e) => setParam('timeOfDay', parseFloat(e.target.value))}
                  style={{ width: 150, accentColor: '#7c3aed' }}
                />
                <span style={{ fontSize: 12, fontWeight: 600, width: 42 }}>{formatHour(params.timeOfDay)}</span>
              </div>

              <div style={{ position: 'absolute', right: 12, bottom: 12, padding: '6px 12px', borderRadius: 8, fontSize: 11, lineHeight: 1.6, color: 'var(--color-text-secondary)', background: 'rgba(255,255,255,0.88)', border: '1px solid var(--color-border)' }}>
                <div>🖱 Drag — orbit · Right-drag — pan</div>
                <div>⚙ Scroll — zoom · Click — select</div>
              </div>
            </>
          )}
        </main>

        {/* right */}
        <aside style={{ width: 320, flexShrink: 0, background: '#fff', borderLeft: '1px solid var(--color-border)', display: 'flex', flexDirection: 'column', minHeight: 0 }}>
          <div style={{ display: 'flex', borderBottom: '1px solid var(--color-border)', flexShrink: 0 }}>
            <button type="button" style={tabStyle(rightTab === 'materials')} onClick={() => setRightTab('materials')}><Palette size={13} /> Materials</button>
            <button type="button" style={tabStyle(rightTab === 'estimate')} onClick={() => setRightTab('estimate')}><Receipt size={13} /> Takeoff</button>
            <button type="button" style={tabStyle(rightTab === 'packages')} onClick={() => setRightTab('packages')}><Package size={13} /> Options</button>
            <button type="button" style={tabStyle(rightTab === 'review')} onClick={() => setRightTab('review')}>
              <ShieldCheck size={13} /> Review
              {issueCount > 0 && <span style={{ fontSize: 10, padding: '0 5px', borderRadius: 8, background: '#fef0c7', color: '#b54708' }}>{issueCount}</span>}
            </button>
          </div>
          <div style={{ flex: 1, overflowY: 'auto' }}>
            {rightTab === 'materials' && <MaterialPanel surfaceId={selected} materials={materials} onPick={pickMaterial} onTint={setTint} kept={kept.includes(selected)} onKeep={selected ? (v) => setKeep(selected, v) : null} />}
            {rightTab === 'estimate' && <TakeoffPanel lines={lines} totals={totals} L={L} />}
            {rightTab === 'packages' && <PackagesPanel packages={packages} current={totals.total} onApply={applyPackage} />}
            {rightTab === 'review' && <ExteriorReview issues={issues} onPick={(surface) => { setSelected(surface); setRightTab('materials'); }} />}
          </div>
        </aside>
      </div>
      )}

      {showSaved && (
        <SavedDialog items={saved} loading={savedLoading} onOpen={openDesign} onDelete={deleteDesign} onClose={() => setShowSaved(false)} />
      )}
    </div>
  );
}
