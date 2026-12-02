import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  Save, Download, FolderOpen, Plus, RotateCcw, RotateCw, Sun, Lightbulb, Home, Ruler, Palette, Sofa, Receipt, Tags,
  Undo2, Redo2, ShieldCheck, ImagePlus, CopyPlus, Footprints,
  Trash2, Copy, Camera, Sparkles, Image as ImageIcon, Search, X, FileText,
} from 'lucide-react';
import { interior3dAPI } from '../services/api';
import { Button, Spinner } from '../components/ui';
import Scene, { homeViewParams } from '../components/interior3d/Scene';
import FloorPlanEditor from '../components/interior3d/FloorPlanEditor';
import WorkspaceTabs from '../components/studio3d/WorkspaceTabs';
import { SelectionsView, MoodBoardView, ProposalView } from '../components/studio3d/BoardViews';
import useAuthStore from '../store/authStore';
import DesignModeSwitch from '../components/exterior3d/DesignModeSwitch';
import { isWebGLAvailable } from '../components/exterior3d/webgl';
import {
  money, slug, firstError, Swatch, Slider, Segmented, Toggle, tabStyle, overlayBtn, SavedDialog, ViewBoundary, NoWebGL,
} from '../components/studio3d/ui';
import { formatHour } from '../components/exterior3d/views';
import { cameraPreset, VIEW_NAMES, VIEW_LABELS } from '../components/interior3d/views';
import {
  ROOM_TYPES, roomTypeInfo, SURFACES, STYLES, TINT_PALETTE, PARAM_LIMITS, UNIT_LABEL, MATERIALS,
  getMaterial, materialsForSurface, buildMaterials, buildParams, applyStyle, activeSurfaces,
} from '../components/interior3d/catalog';
import { CATEGORIES, getFurniture, filterFurniture } from '../components/interior3d/furniture';
import {
  buildRoom, sanitizeRoom, addFurniture, dragTo, resizeRoom, roomFromAnalysis, newId,
} from '../components/interior3d/rooms';
import { estimateRoom, estimateHome, priceList, unitPrice, quoteCsv } from '../components/interior3d/estimate';
import { compressPhoto, samplePhotoColours } from '../components/interior3d/photo';
import {
  withLinks, computeLinks, stripLinks, connectRooms, snapPosition, overlaps, autoArrange, nextFreeSpot, sharedWall,
} from '../components/interior3d/plan';
import {
  emptyBoard, normalizeBoard, interiorLines, boardLines, applySelections, computeTotals, estimateCsv,
} from '../components/studio3d/estimating';
import { boardActions } from '../components/studio3d/boardActions';
import useUndo, { useUndoKeys } from '../components/studio3d/useUndo';
import { budgetStatus } from '../components/studio3d/estimating';
import { reviewHome, countBySeverity } from '../components/interior3d/review';
import ReviewPanel from '../components/interior3d/ReviewPanel';

const DEFAULT_NAME = 'My interior';
const MAX_ROOMS = 16;
const $ = (n) => money(n, 1);
const NOTE = 'You can still plan rooms, finishes and furniture here and see the price estimate.';
const CATEGORY_EMOJI = { seating: '🛋️', tables: '🪑', beds: '🛏️', storage: '🗄️', kitchen: '🍳', bathroom: '🛁', lighting: '💡', decor: '🪴' };

const normRot = (r) => { const x = ((Math.round(r) % 360) + 360) % 360; return x > 180 ? x - 360 : x; };
const sameSel = (a, b) => a === b || (a && b && a.kind === b.kind && a.id === b.id && a.uid === b.uid);
const hexDist = (a, b) => {
  const p = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const [x, y] = [p(a), p(b)];
  return x.reduce((s, v, i) => s + (v - y[i]) ** 2, 0);
};

const sectionTitle = { fontSize: 12, fontWeight: 600, marginBottom: 8, color: 'var(--color-text-primary)' };
const muted = { fontSize: 12, color: 'var(--color-text-muted)', lineHeight: 1.5 };
const linkBtn = { background: 'none', border: 'none', color: 'var(--color-accent)', fontSize: 12, cursor: 'pointer', fontFamily: 'inherit', padding: 0 };
const smallBtn = {
  display: 'inline-flex', alignItems: 'center', gap: 5, padding: '6px 10px', fontSize: 12, borderRadius: 8, cursor: 'pointer',
  fontFamily: 'inherit', border: '1px solid var(--color-border)', background: '#fff', color: 'var(--color-text-secondary)',
};
const divider = <div style={{ height: 1, background: 'var(--color-border)' }} />;

function ColourPicker({ value, base, onChange, label = 'Colour' }) {
  return (
    <div>
      <div style={{ ...sectionTitle }}>{label}</div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
        {TINT_PALETTE.map((hex) => (
          <button
            key={hex} type="button" aria-label={`Colour ${hex}`} aria-pressed={value === hex} onClick={() => onChange(hex)}
            style={{
              width: 22, height: 22, borderRadius: '50%', background: hex, cursor: 'pointer', padding: 0,
              border: value === hex ? '2px solid var(--color-accent)' : '1px solid var(--color-border-strong)',
              boxShadow: value === hex ? '0 0 0 2px #fff inset' : 'none',
            }}
          />
        ))}
        <input type="color" aria-label="Custom colour" value={value || base} onChange={(e) => onChange(e.target.value)} style={{ width: 26, height: 26, padding: 0, border: 'none', background: 'none', cursor: 'pointer' }} />
      </div>
      {value && <button type="button" onClick={() => onChange('')} style={{ ...linkBtn, marginTop: 8 }}>Back to the original colour</button>}
    </div>
  );
}

// ── left: home (list of rooms) ────────────────────────────────────────

function HomePanel({ rooms, activeId, onActivate, onAdd, onRemove, onDuplicate, home, onOpenPlan, connections = [] }) {
  const [furnished, setFurnished] = useState(true);
  return (
    <div style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 12 }}>
      <p style={muted}>Your home is made of rooms. Pick one to design it — each room keeps its own finishes, furniture and photo.</p>
      {onOpenPlan && (
        <button type="button" onClick={onOpenPlan} style={{ ...smallBtn, justifyContent: 'space-between' }}>
          <span>📐 Arrange rooms on the floor plan</span>
          <span style={{ color: 'var(--color-text-muted)' }}>{connections.length} door{connections.length === 1 ? '' : 's'} between rooms</span>
        </button>
      )}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        {rooms.map((r) => {
          const on = r.id === activeId;
          const est = home.rooms.find((x) => x.id === r.id);
          return (
            <div key={r.id} style={{
              display: 'flex', alignItems: 'center', gap: 8, padding: '8px 10px', borderRadius: 10,
              border: '1.5px solid ' + (on ? 'var(--color-accent)' : 'var(--color-border)'), background: on ? 'var(--color-accent-light)' : '#fff',
            }}>
              <button type="button" aria-pressed={on} aria-label={`Open room ${r.name}`} onClick={() => onActivate(r.id)} style={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', gap: 10, background: 'none', border: 'none', cursor: 'pointer', textAlign: 'left', fontFamily: 'inherit', padding: 0 }}>
                {r.photo
                  ? <img src={r.photo} alt="" style={{ width: 36, height: 36, borderRadius: 8, objectFit: 'cover', flexShrink: 0 }} />
                  : <span style={{ fontSize: 22, width: 36, textAlign: 'center', flexShrink: 0 }}>{roomTypeInfo(r.type).emoji}</span>}
                <span style={{ minWidth: 0 }}>
                  <span style={{ display: 'block', fontSize: 13, fontWeight: 600, color: 'var(--color-text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.name}</span>
                  <span style={{ display: 'block', fontSize: 11, color: 'var(--color-text-muted)' }}>
                    {(r.params.width * r.params.length).toFixed(1)} m² · {r.furniture.length} items · {$(est ? est.total : 0)}
                  </span>
                </span>
              </button>
              <button type="button" title="Duplicate room" aria-label={`Duplicate ${r.name}`} onClick={() => onDuplicate(r.id)} disabled={rooms.length >= MAX_ROOMS} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--color-text-muted)', padding: 2 }}><Copy size={14} /></button>
              <button type="button" title="Delete room" aria-label={`Delete ${r.name}`} onClick={() => onRemove(r.id)} disabled={rooms.length <= 1} style={{ background: 'none', border: 'none', cursor: rooms.length <= 1 ? 'not-allowed' : 'pointer', color: 'var(--color-text-muted)', padding: 2, opacity: rooms.length <= 1 ? 0.35 : 1 }}><Trash2 size={14} /></button>
            </div>
          );
        })}
      </div>

      {divider}
      <div>
        <div style={sectionTitle}>Add a room {rooms.length >= MAX_ROOMS && <span style={{ fontWeight: 400, color: 'var(--color-text-muted)' }}>— limit of {MAX_ROOMS} reached</span>}</div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 6 }}>
          {ROOM_TYPES.map((t) => (
            <button
              key={t.id} type="button" aria-label={`Add ${t.label}`} disabled={rooms.length >= MAX_ROOMS} onClick={() => onAdd(t.id, furnished)}
              style={{ ...smallBtn, justifyContent: 'flex-start', padding: '8px 10px', opacity: rooms.length >= MAX_ROOMS ? 0.5 : 1 }}
            >
              <span style={{ fontSize: 16 }}>{t.emoji}</span> {t.label}
            </button>
          ))}
        </div>
        <div style={{ marginTop: 10 }}>
          <Toggle label="Start with suggested furniture" checked={furnished} onChange={setFurnished} />
        </div>
      </div>
    </div>
  );
}

// ── left: the active room (type, size, openings, photo) ───────────────

function PhotoSection({ room, onUpload, onRemove, onSample, onAnalyse, analysing, analysis, onApply, onDismiss, compare, setCompare }) {
  const input = useRef(null);
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div style={sectionTitle}>Photo of your room <span style={{ fontWeight: 400, color: 'var(--color-text-muted)' }}>(optional)</span></div>
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" aria-label="Upload a room photo" style={{ display: 'none' }}
        onChange={(e) => { const file = e.target.files && e.target.files[0]; e.target.value = ''; if (file) onUpload(file); }} />
      {!room.photo ? (
        <button type="button" onClick={() => input.current && input.current.click()} style={{ ...smallBtn, justifyContent: 'center', padding: '14px 10px', borderStyle: 'dashed', flexDirection: 'column', gap: 4 }}>
          <Camera size={18} />
          <span style={{ fontWeight: 600 }}>Add a photo of the real room</span>
          <span style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>Use it as a reference, copy its colours, or let AI read it</span>
        </button>
      ) : (
        <>
          <img src={room.photo} alt={`Reference of ${room.name}`} style={{ width: '100%', borderRadius: 10, display: 'block', border: '1px solid var(--color-border)' }} />
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            <button type="button" style={smallBtn} onClick={onAnalyse} disabled={analysing}>{analysing ? <Spinner size="sm" /> : <Sparkles size={13} />} Read with AI</button>
            <button type="button" style={smallBtn} onClick={onSample}><Palette size={13} /> Use its colours</button>
            <button type="button" style={smallBtn} aria-pressed={compare.on} onClick={() => setCompare((c) => ({ ...c, on: !c.on }))}><ImageIcon size={13} /> {compare.on ? 'Hide' : 'Compare'} in 3D</button>
            <button type="button" style={smallBtn} onClick={() => input.current && input.current.click()}><Camera size={13} /> Replace</button>
            <button type="button" style={smallBtn} onClick={onRemove}><Trash2 size={13} /> Remove</button>
          </div>
          {analysis && (
            <div data-testid="photo-analysis" style={{ padding: 12, borderRadius: 10, background: 'var(--gradient-soft)', border: '1px solid var(--color-border-strong)', fontSize: 12, lineHeight: 1.6 }}>
              <div style={{ fontWeight: 600, marginBottom: 4 }}>What the AI sees</div>
              {analysis.summary && <div style={{ color: 'var(--color-text-secondary)', marginBottom: 4 }}>{analysis.summary}</div>}
              <div>{roomTypeInfo(analysis.room_type).label} · about {analysis.width_m} × {analysis.length_m} m, {analysis.height_m} m high</div>
              {analysis.wall_color && <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>Walls <span style={{ width: 12, height: 12, borderRadius: 3, background: analysis.wall_color, border: '1px solid var(--color-border)' }} /> {analysis.wall_color}</div>}
              {analysis.floor && <div>Floor: {analysis.floor.replace('_', ' ')}</div>}
              {analysis.furniture && analysis.furniture.length > 0 && <div>Furniture: {analysis.furniture.map((f) => `${f.count > 1 ? `${f.count}× ` : ''}${f.kind.replace(/_/g, ' ')}`).join(', ')}</div>}
              <div style={{ display: 'flex', gap: 6, marginTop: 8 }}>
                <Button size="sm" onClick={onApply}>Apply to this room</Button>
                <Button size="sm" variant="secondary" onClick={onDismiss}>Dismiss</Button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}

function RoomPanel({ room, setRoomField, setParam, photoProps }) {
  const L = PARAM_LIMITS; const p = room.params;
  const winOpts = [0, 1, 2, 3].map((n) => ({ value: n, label: String(n) }));
  return (
    <div style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <label style={{ fontSize: 12, color: 'var(--color-text-secondary)' }} htmlFor="room-name">Room name</label>
        <input id="room-name" aria-label="Room name" value={room.name} maxLength={60} onChange={(e) => setRoomField('name', e.target.value)}
          style={{ padding: '7px 10px', borderRadius: 8, border: '1px solid var(--color-border)', fontSize: 13, fontFamily: 'inherit', outline: 'none' }} />
        <label style={{ fontSize: 12, color: 'var(--color-text-secondary)', marginTop: 4 }} htmlFor="room-type">Part of the home</label>
        <select id="room-type" aria-label="Room type" value={room.type} onChange={(e) => setRoomField('type', e.target.value)}
          style={{ padding: '7px 10px', borderRadius: 8, border: '1px solid var(--color-border)', fontSize: 13, fontFamily: 'inherit', background: '#fff' }}>
          {ROOM_TYPES.map((t) => <option key={t.id} value={t.id}>{t.emoji} {t.label}</option>)}
        </select>
      </div>
      {divider}
      <Slider label="Width" value={p.width} min={L.width[0]} max={L.width[1]} step={L.width[2]} unit=" m" format={(v) => v.toFixed(1)} onChange={(v) => setParam('width', v)} />
      <Slider label="Length" value={p.length} min={L.length[0]} max={L.length[1]} step={L.length[2]} unit=" m" format={(v) => v.toFixed(1)} onChange={(v) => setParam('length', v)} />
      <Slider label="Ceiling height" value={p.height} min={L.height[0]} max={L.height[1]} step={L.height[2]} unit=" m" format={(v) => v.toFixed(2)} onChange={(v) => setParam('height', v)} />
      <div style={muted}>Floor area <strong>{(p.width * p.length).toFixed(1)} m²</strong></div>
      {divider}
      <Segmented label="Door on wall" value={p.doorWall} onChange={(v) => setParam('doorWall', v)}
        options={[{ value: 'front', label: 'Front' }, { value: 'back', label: 'Back' }, { value: 'left', label: 'Left' }, { value: 'right', label: 'Right' }, { value: 'none', label: 'None' }]} />
      <Slider label="Door position" value={p.doorPos} min={L.doorPos[0]} max={L.doorPos[1]} step={L.doorPos[2]} format={(v) => (v === 0 ? 'centre' : `${v > 0 ? '→' : '←'} ${Math.round(Math.abs(v) * 100)}%`)} disabled={p.doorWall === 'none'} onChange={(v) => setParam('doorPos', v)} />
      <Segmented label="Windows — back (feature) wall" value={p.windowsBack} options={winOpts} onChange={(v) => setParam('windowsBack', v)} />
      <Segmented label="Windows — left wall" value={p.windowsLeft} options={winOpts} onChange={(v) => setParam('windowsLeft', v)} />
      <Segmented label="Windows — right wall" value={p.windowsRight} options={winOpts} onChange={(v) => setParam('windowsRight', v)} />
      <Segmented label="Windows — front wall" value={p.windowsFront} options={winOpts} onChange={(v) => setParam('windowsFront', v)} />
      <Slider label="Window width" value={p.windowWidth} min={L.windowWidth[0]} max={L.windowWidth[1]} step={L.windowWidth[2]} unit=" m" format={(v) => v.toFixed(1)} onChange={(v) => setParam('windowWidth', v)} />
      <p style={muted}>Windows that do not fit next to a door, or on a wall shared with another room, are left out. Doors between rooms are added on the floor plan.</p>
      {divider}
      <PhotoSection room={room} {...photoProps} />
    </div>
  );
}

// ── left: surfaces + quick styles ─────────────────────────────────────

function SurfacesPanel({ room, selected, onSelect, onStyle }) {
  const surfaces = activeSurfaces(room.type);
  return (
    <div style={{ padding: 10, display: 'flex', flexDirection: 'column', gap: 6 }}>
      <p style={{ ...muted, padding: '2px 4px 6px' }}>Click a surface in the 3D view, or pick it here, then choose its material on the right.</p>
      {surfaces.map((s) => {
        const spec = room.materials[s.id];
        const def = getMaterial(spec.material);
        const on = !!selected && selected.kind === 'surface' && selected.id === s.id;
        return (
          <button
            key={s.id} type="button" aria-pressed={on} onClick={() => onSelect({ kind: 'surface', id: s.id })}
            style={{
              display: 'flex', alignItems: 'center', gap: 10, padding: '8px 10px', borderRadius: 10, cursor: 'pointer', textAlign: 'left', fontFamily: 'inherit',
              border: '1.5px solid ' + (on ? 'var(--color-accent)' : 'var(--color-border)'), background: on ? 'var(--color-accent-light)' : '#fff',
              boxShadow: on ? '0 0 0 3px rgba(8,119,134,0.12)' : 'none',
            }}
          >
            <Swatch def={def} tint={spec.tint} size={34} />
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--color-text-primary)' }}>{s.label}</div>
              <div style={{ fontSize: 11, color: 'var(--color-text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{def.name}</div>
            </div>
          </button>
        );
      })}
      <div style={{ ...sectionTitle, marginTop: 10, padding: '0 4px' }}>Quick styles for this room</div>
      {STYLES.map((st) => (
        <button
          key={st.id} type="button" onClick={() => onStyle(st.id)} aria-label={`Apply ${st.name}`}
          style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '9px 12px', borderRadius: 10, cursor: 'pointer', textAlign: 'left', fontFamily: 'inherit', border: '1.5px solid var(--color-border)', background: '#fff' }}
        >
          <span style={{ fontSize: 22 }}>{st.emoji}</span>
          <span>
            <span style={{ display: 'block', fontSize: 13, fontWeight: 600, color: 'var(--color-text-primary)' }}>{st.name}</span>
            <span style={{ display: 'block', fontSize: 11, color: 'var(--color-text-muted)' }}>{st.description}</span>
          </span>
        </button>
      ))}
    </div>
  );
}

// ── left: furniture catalogue ─────────────────────────────────────────

function FurniturePanel({ room, overrides, onAdd, onSelectItem, selected }) {
  const [category, setCategory] = useState('all');
  const [query, setQuery] = useState('');
  const items = useMemo(() => filterFurniture({ category, query, roomType: room.type }), [category, query, room.type]);
  const chip = (id, label) => (
    <button key={id} type="button" aria-pressed={category === id} onClick={() => setCategory(id)} style={{
      padding: '4px 9px', borderRadius: 14, fontSize: 11, cursor: 'pointer', fontFamily: 'inherit',
      border: '1px solid ' + (category === id ? 'var(--color-accent)' : 'var(--color-border)'),
      background: category === id ? 'var(--color-accent-light)' : '#fff', color: category === id ? 'var(--color-accent-dark)' : 'var(--color-text-secondary)',
    }}>{label}</button>
  );
  return (
    <div style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 10 }}>
      {room.furniture.length > 0 && (
        <div>
          <div style={sectionTitle}>In this room ({room.furniture.length})</div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
            {room.furniture.map((p) => {
              const def = getFurniture(p.item);
              const on = !!selected && selected.kind === 'item' && selected.uid === p.uid;
              return (
                <button key={p.uid} type="button" aria-pressed={on} onClick={() => onSelectItem(p.uid)} style={{
                  display: 'inline-flex', alignItems: 'center', gap: 4, padding: '3px 8px', borderRadius: 12, fontSize: 11, cursor: 'pointer', fontFamily: 'inherit',
                  border: '1px solid ' + (on ? 'var(--color-accent)' : 'var(--color-border)'), background: on ? 'var(--color-accent-light)' : '#fff',
                }}>
                  <span style={{ width: 8, height: 8, borderRadius: '50%', background: p.tint || def.color, border: '1px solid rgba(0,0,0,0.15)' }} />{def.name}
                </button>
              );
            })}
          </div>
        </div>
      )}
      <div style={{ position: 'relative' }}>
        <Search size={14} style={{ position: 'absolute', left: 9, top: 9, color: 'var(--color-text-muted)' }} />
        <input aria-label="Search furniture" placeholder="Search furniture…" value={query} onChange={(e) => setQuery(e.target.value)}
          style={{ width: '100%', padding: '7px 10px 7px 28px', borderRadius: 8, border: '1px solid var(--color-border)', fontSize: 13, fontFamily: 'inherit', outline: 'none', boxSizing: 'border-box' }} />
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
        {chip('all', 'All')}
        {CATEGORIES.map((c) => chip(c.id, c.label))}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        {items.length === 0 && <p style={muted}>Nothing matches “{query}”.</p>}
        {items.map((d) => (
          <button
            key={d.id} type="button" aria-label={`Add ${d.name}`} onClick={() => onAdd(d.id)}
            style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 10px', borderRadius: 10, cursor: 'pointer', textAlign: 'left', fontFamily: 'inherit', border: '1px solid var(--color-border)', background: '#fff' }}
          >
            <span style={{ width: 34, height: 34, borderRadius: 8, background: d.color, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 17, flexShrink: 0, border: '1px solid rgba(0,0,0,0.08)' }}>{CATEGORY_EMOJI[d.category]}</span>
            <span style={{ flex: 1, minWidth: 0 }}>
              <span style={{ display: 'block', fontSize: 13, fontWeight: 600, color: 'var(--color-text-primary)' }}>
                {d.name} {d.rooms.includes(room.type) && <span style={{ fontSize: 10, fontWeight: 500, color: 'var(--color-accent-dark)', background: 'var(--color-accent-light)', borderRadius: 6, padding: '1px 5px', marginLeft: 2 }}>suggested</span>}
              </span>
              <span style={{ display: 'block', fontSize: 11, color: 'var(--color-text-muted)' }}>{Math.round(d.size[0] * 100)} × {Math.round(d.size[1] * 100)} × {Math.round(d.size[2] * 100)} cm</span>
            </span>
            <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--color-text-primary)', whiteSpace: 'nowrap' }}>{$(unitPrice(d, overrides))}</span>
            <Plus size={15} color="var(--color-accent)" />
          </button>
        ))}
      </div>
    </div>
  );
}

// ── right: edit the selected surface or piece ─────────────────────────

function MaterialPanel({ surfaceId, room, overrides, onPick, onTint }) {
  const surface = SURFACES.find((s) => s.id === surfaceId);
  const current = room.materials[surfaceId];
  const currentDef = getMaterial(current.material);
  return (
    <div style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div>
        <h3 style={{ fontSize: 16, fontFamily: 'var(--font-body)', fontWeight: 600 }}>{surface.label}</h3>
        <p style={muted}>{surface.hint}</p>
      </div>
      {currentDef.tintable && <ColourPicker value={current.tint} base={currentDef.base} onChange={(hex) => onTint(surfaceId, hex)} />}
      {materialsForSurface(surfaceId).map((g) => (
        <div key={g.name}>
          <div style={sectionTitle}>{g.name}</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
            {g.items.map((def) => {
              const on = current.material === def.id;
              return (
                <button
                  key={def.id} type="button" aria-label={def.name} aria-pressed={on} onClick={() => onPick(surfaceId, def)}
                  style={{ padding: 5, borderRadius: 10, cursor: 'pointer', textAlign: 'center', fontFamily: 'inherit', border: '2px solid ' + (on ? 'var(--color-accent)' : 'var(--color-border)'), background: on ? 'var(--color-accent-light)' : '#fff' }}
                >
                  <div style={{ display: 'flex', justifyContent: 'center' }}><Swatch def={def} tint={on ? current.tint : ''} size={60} radius={6} /></div>
                  <div style={{ fontSize: 11, fontWeight: 600, marginTop: 4, lineHeight: 1.25, color: 'var(--color-text-primary)' }}>{def.name}</div>
                  <div style={{ fontSize: 10, color: def.id in overrides ? 'var(--color-accent-dark)' : 'var(--color-text-muted)' }}>${unitPrice(def, overrides)}/{UNIT_LABEL[def.unit]}</div>
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

function ItemPanel({ piece, overrides, onRotate, onSetRot, onTint, onDuplicate, onRemove }) {
  const def = getFurniture(piece.item);
  return (
    <div style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div>
        <h3 style={{ fontSize: 16, fontFamily: 'var(--font-body)', fontWeight: 600 }}>{def.name}</h3>
        <p style={muted}>{Math.round(def.size[0] * 100)} × {Math.round(def.size[1] * 100)} × {Math.round(def.size[2] * 100)} cm · {CATEGORIES.find((c) => c.id === def.category).label}</p>
        <div data-testid="item-price" style={{ fontSize: 22, fontWeight: 700, color: 'var(--color-accent-dark)', marginTop: 6 }}>{$(unitPrice(def, overrides))}</div>
        <p style={{ ...muted, fontSize: 11 }}>{def.id in overrides ? 'Your price (from the price list)' : 'Indicative retail price — set your own in the Price list tab'}</p>
      </div>
      {def.tintable && <ColourPicker label="Finish colour" value={piece.tint} base={def.color} onChange={onTint} />}
      <div>
        <div style={sectionTitle}>Rotate</div>
        <div style={{ display: 'flex', gap: 6, marginBottom: 10 }}>
          <button type="button" style={smallBtn} onClick={() => onRotate(-90)} aria-label="Rotate left 90°"><RotateCcw size={13} /> 90°</button>
          <button type="button" style={smallBtn} onClick={() => onRotate(-15)} aria-label="Rotate left 15°">15°</button>
          <button type="button" style={smallBtn} onClick={() => onRotate(15)} aria-label="Rotate right 15°">15°</button>
          <button type="button" style={smallBtn} onClick={() => onRotate(90)} aria-label="Rotate right 90°"><RotateCw size={13} /> 90°</button>
        </div>
        <Slider label="Angle" value={piece.rot} min={-180} max={180} step={5} unit="°" onChange={onSetRot} />
      </div>
      <p style={muted}>Drag the piece in the 3D view to move it. {def.mount === 'wall' ? 'It snaps to the nearest wall.' : ''} Keys: <kbd>R</kbd> rotate, <kbd>Delete</kbd> remove.</p>
      <div style={{ display: 'flex', gap: 6 }}>
        <button type="button" style={smallBtn} onClick={onDuplicate}><Copy size={13} /> Duplicate</button>
        <button type="button" style={{ ...smallBtn, color: '#b42318' }} onClick={onRemove}><Trash2 size={13} /> Remove</button>
      </div>
    </div>
  );
}

// ── right: estimate and price list ────────────────────────────────────

function EstimatePanel({ home, room, roomEst, onActivate, onDownload }) {
  return (
    <div style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div style={{ padding: '14px 16px', borderRadius: 12, background: 'var(--gradient-soft)', border: '1px solid var(--color-border-strong)' }}>
        <div style={{ fontSize: 12, color: 'var(--color-text-secondary)' }}>Whole home — finishes & furniture</div>
        <div data-testid="home-total" style={{ fontSize: 26, fontWeight: 700, color: 'var(--color-accent-dark)' }}>{$(home.total)}</div>
        <div style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>
          {home.rooms.length} room{home.rooms.length > 1 ? 's' : ''} · {home.area.toFixed(1)} m² · finishes {$(home.materialsTotal)} · furniture {$(home.furnitureTotal)}
        </div>
      </div>

      <div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
          <div style={{ ...sectionTitle, fontSize: 14 }}>{room.name}</div>
          <div data-testid="room-total" style={{ fontWeight: 700 }}>{$(roomEst.total)}</div>
        </div>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
          <thead><tr style={{ textAlign: 'left', color: 'var(--color-text-muted)' }}><th style={{ padding: '4px 0', fontWeight: 500 }}>Finishes</th><th style={{ fontWeight: 500, textAlign: 'right' }}>Qty</th><th style={{ fontWeight: 500, textAlign: 'right' }}>Cost</th></tr></thead>
          <tbody>
            {roomEst.surfaces.map((l) => (
              <tr key={l.id} style={{ borderTop: '1px solid var(--color-border)' }}>
                <td style={{ padding: '6px 0' }}><div style={{ fontWeight: 600 }}>{l.label}</div><div style={{ color: 'var(--color-text-muted)', fontSize: 11 }}>{l.material} · ${l.unitPrice}/{l.unitLabel}</div></td>
                <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>{l.unit === 'pc' ? l.qty : l.qty.toFixed(1)} {l.unitLabel}</td>
                <td style={{ textAlign: 'right', fontWeight: 600, whiteSpace: 'nowrap' }}>{$(l.cost)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12, marginTop: 10 }}>
          <thead><tr style={{ textAlign: 'left', color: 'var(--color-text-muted)' }}><th style={{ padding: '4px 0', fontWeight: 500 }}>Furniture</th><th style={{ fontWeight: 500, textAlign: 'right' }}>Qty</th><th style={{ fontWeight: 500, textAlign: 'right' }}>Cost</th></tr></thead>
          <tbody>
            {roomEst.furniture.length === 0 && <tr><td colSpan={3} style={{ padding: '6px 0', color: 'var(--color-text-muted)' }}>No furniture yet.</td></tr>}
            {roomEst.furniture.map((l) => (
              <tr key={l.id} style={{ borderTop: '1px solid var(--color-border)' }}>
                <td style={{ padding: '6px 0' }}><div style={{ fontWeight: 600 }}>{l.name}</div><div style={{ color: 'var(--color-text-muted)', fontSize: 11 }}>{$(l.unitPrice)} each</div></td>
                <td style={{ textAlign: 'right' }}>× {l.qty}</td>
                <td style={{ textAlign: 'right', fontWeight: 600, whiteSpace: 'nowrap' }}>{$(l.cost)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {home.rooms.length > 1 && (
        <div>
          <div style={sectionTitle}>All rooms</div>
          {home.rooms.map((r) => (
            <button key={r.id} type="button" onClick={() => onActivate(r.id)} style={{ display: 'flex', width: '100%', justifyContent: 'space-between', padding: '6px 0', fontSize: 12, background: 'none', border: 'none', borderTop: '1px solid var(--color-border)', cursor: 'pointer', fontFamily: 'inherit', color: 'var(--color-text-primary)' }}>
              <span>{roomTypeInfo(r.type).emoji} {r.name}</span><strong>{$(r.total)}</strong>
            </button>
          ))}
        </div>
      )}

      <Button variant="secondary" size="sm" onClick={onDownload}><FileText size={14} /> Download quote (CSV)</Button>
      <p style={{ fontSize: 11, color: 'var(--color-text-muted)', lineHeight: 1.6 }}>
        Indicative supply-and-install prices for finishes and typical retail prices for furniture. Labour for
        building work, delivery and taxes are not included — edit any price in the Price list tab to match your quotes.
      </p>
    </div>
  );
}

function PriceListPanel({ overrides, setOverride, resetAll, usedIds }) {
  const [query, setQuery] = useState('');
  const [onlyUsed, setOnlyUsed] = useState(false);
  const q = query.trim().toLowerCase();
  const rows = priceList(overrides).filter((r) => (!q || r.name.toLowerCase().includes(q) || r.group.toLowerCase().includes(q)) && (!onlyUsed || usedIds.has(r.id)));
  const custom = Object.keys(overrides).length;
  const section = (kind, title) => {
    const list = rows.filter((r) => r.kind === kind);
    if (!list.length) return null;
    return (
      <div>
        <div style={sectionTitle}>{title}</div>
        {list.map((r) => (
          <div key={r.id} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 0', borderTop: '1px solid var(--color-border)' }}>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 12, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.name}</div>
              <div style={{ fontSize: 10, color: 'var(--color-text-muted)' }}>
                {kind === 'material' ? r.group : (CATEGORIES.find((c) => c.id === r.group) || {}).label}
                {r.custom && <> · list ${r.listPrice} <button type="button" onClick={() => setOverride(r.id, null)} style={{ ...linkBtn, fontSize: 10 }}>reset</button></>}
              </div>
            </div>
            <span style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>$</span>
            <input
              type="number" min={0} step={kind === 'material' ? 1 : 10} aria-label={`Price of ${r.name}`} value={r.price}
              onChange={(e) => { const v = e.target.value === '' ? null : Math.max(0, parseFloat(e.target.value)); setOverride(r.id, Number.isFinite(v) ? v : null); }}
              style={{ width: 74, padding: '4px 6px', borderRadius: 6, fontSize: 12, fontFamily: 'inherit', textAlign: 'right', border: '1px solid ' + (r.custom ? 'var(--color-accent)' : 'var(--color-border)'), background: r.custom ? 'var(--color-accent-light)' : '#fff' }}
            />
            <span style={{ fontSize: 11, color: 'var(--color-text-muted)', width: 22 }}>/{r.unitLabel}</span>
          </div>
        ))}
      </div>
    );
  };
  return (
    <div style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 12 }}>
      <p style={muted}>Every material and piece of furniture with its price. Type your supplier’s price to replace the list price — the estimate updates everywhere and is saved with the design.</p>
      <div style={{ position: 'relative' }}>
        <Search size={14} style={{ position: 'absolute', left: 9, top: 9, color: 'var(--color-text-muted)' }} />
        <input aria-label="Search prices" placeholder="Search the price list…" value={query} onChange={(e) => setQuery(e.target.value)}
          style={{ width: '100%', padding: '7px 10px 7px 28px', borderRadius: 8, border: '1px solid var(--color-border)', fontSize: 13, fontFamily: 'inherit', outline: 'none', boxSizing: 'border-box' }} />
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Toggle label="Only what this home uses" checked={onlyUsed} onChange={setOnlyUsed} />
        {custom > 0 && <button type="button" style={linkBtn} onClick={resetAll}>Reset {custom} custom</button>}
      </div>
      {section('material', 'Materials & finishes')}
      {section('furniture', 'Furniture & fixtures')}
      {rows.length === 0 && <p style={muted}>Nothing matches.</p>}
    </div>
  );
}

// ── page ──────────────────────────────────────────────────────────────

function freshHome() {
  const room = buildRoom('living');
  return { rooms: [room], activeId: room.id };
}

export default function InteriorDesigner3D() {
  const { id } = useParams();
  const navigate = useNavigate();
  const initial = useMemo(() => freshHome(), []);

  const [rooms, setRooms] = useState(initial.rooms);
  const [activeId, setActiveId] = useState(initial.activeId);
  const [overrides, setOverrides] = useState({});
  const [selected, setSelected] = useState(null);
  const [name, setName] = useState(DEFAULT_NAME);
  const [designId, setDesignId] = useState(id ? Number(id) : null);
  const [loading, setLoading] = useState(!!id);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [leftTab, setLeftTab] = useState('home');
  const [rightTab, setRightTab] = useState('edit');
  const [viewGoal, setViewGoal] = useState(() => ({ key: 0, name: 'eye', ...cameraPreset('eye', initial.rooms[0].params) }));
  const [showSaved, setShowSaved] = useState(false);
  const [saved, setSaved] = useState([]);
  const [savedLoading, setSavedLoading] = useState(false);
  const [analysing, setAnalysing] = useState(false);
  const [analysis, setAnalysis] = useState(null);          // {roomId, ...result}
  const [compare, setCompare] = useState({ on: false, opacity: 0.5 });
  const [thumb, setThumb] = useState('');
  const [connections, setConnections] = useState([]);
  const [board, setBoard] = useState(emptyBoard);
  const [brief, setBrief] = useState({});
  const [shareToken, setShareToken] = useState(null);
  const [approval, setApproval] = useState({});
  const [sharing, setSharing] = useState(false);
  const [workspace, setWorkspace] = useState('3d');      // 3d | plan | selections | mood | proposal
  const [scope, setScope] = useState('room');             // 3D: just this room, or the whole home
  const user = useAuthStore((st) => st.user);

  const apiRef = useRef(null);
  const controlsRef = useRef(null);
  const loadedIdRef = useRef(id ? null : undefined);
  const webgl = useMemo(() => isWebGLAvailable(), []);

  const room = rooms.find((r) => r.id === activeId) || rooms[0];
  const flyTo = useCallback((viewName, params) => setViewGoal((g) => ({ key: g.key + 1, name: viewName, ...cameraPreset(viewName, params) })), []);
  // rooms with the doorways and shared walls that follow from the floor plan
  const linkedRooms = useMemo(() => withLinks(rooms, connections), [rooms, connections]);
  const brokenConnections = useMemo(() => computeLinks(rooms, connections).broken, [rooms, connections]);
  const linkedRoom = linkedRooms.find((r) => r.id === room.id) || linkedRooms[0];
  const viewParams = scope === 'home' ? homeViewParams(rooms) : room.params;
  const [walking, setWalking] = useState(false);

  // ── undo / redo: rooms, doors between rooms, prices and the board ──
  const snapshot = useMemo(() => ({ rooms, connections, overrides, board }), [rooms, connections, overrides, board]);
  const restore = useCallback((st) => {
    setRooms(st.rooms); setConnections(st.connections); setOverrides(st.overrides); setBoard(st.board); setDirty(true);
    setActiveId((cur) => (st.rooms.some((r) => r.id === cur) ? cur : st.rooms[0].id));
    setSelected(null);
  }, []);
  const history = useUndo(snapshot, restore);
  useUndoKeys(history.undo, history.redo);

  const resetHistory = history.reset;
  const resetToNew = useCallback(() => {
    const fresh = freshHome();
    resetHistory();
    setRooms(fresh.rooms); setActiveId(fresh.activeId); setOverrides({}); setSelected(null); setAnalysis(null);
    setConnections([]); setBoard(emptyBoard()); setBrief({}); setShareToken(null); setApproval({}); setScope('room');
    setName(DEFAULT_NAME); setDesignId(null); setDirty(false); loadedIdRef.current = undefined;
    setWalking(false);
    flyTo('eye', fresh.rooms[0].params);
  }, [flyTo, resetHistory]);

  // open a saved design from /room-designer/:id (or go back to a blank one)
  useEffect(() => {
    if (!id) { if (loadedIdRef.current !== undefined) resetToNew(); return undefined; }
    if (Number(id) === loadedIdRef.current) return undefined;
    let cancelled = false;
    setLoading(true);
    interior3dAPI.get(id)
      .then(({ data }) => {
        if (cancelled) return;
        const list = (Array.isArray(data.rooms) ? data.rooms : []).map(sanitizeRoom);
        const next = list.length ? list : [buildRoom('living')];
        const ids = new Set(next.map((r) => r.id));
        resetHistory();
        setRooms(next); setActiveId(next[0].id); setOverrides(data.price_overrides || {});
        setConnections((Array.isArray(data.connections) ? data.connections : []).filter((c) => ids.has(c.a) && ids.has(c.b)));
        setBoard(normalizeBoard(data.board)); setBrief(data.brief || {}); setThumb(data.thumbnail || ''); setShareToken(data.share_token || null); setApproval(data.approval || {});
        setScope(next.length > 1 ? 'home' : 'room');
        setName(data.name || DEFAULT_NAME); setDesignId(data.id); loadedIdRef.current = data.id;
        setDirty(false); setSelected(null); setAnalysis(null);
        setWalking(false);
        flyTo(next.length > 1 ? 'dollhouse' : 'eye', next.length > 1 ? homeViewParams(next) : next[0].params);
      })
      .catch(() => { if (!cancelled) { toast.error('Could not open that design.'); navigate('/room-designer', { replace: true }); } })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [id, navigate, flyTo, resetToNew, resetHistory]);

  // ── edits on the active room ──
  const updateRoom = useCallback((fn, roomId) => {
    setRooms((rs) => rs.map((r) => (r.id === (roomId || activeId) ? fn(r) : r)));
    setDirty(true);
  }, [activeId]);

  const onSelect = useCallback((sel) => {
    if (sel && sel.roomId) setActiveId(sel.roomId);       // clicking another room in the whole-home view opens it
    setSelected((cur) => (sameSel(cur, sel) ? cur : sel));
    if (sel) setRightTab('edit');
  }, []);

  // a selection that no longer exists (surface not in this room type, removed piece) is dropped
  useEffect(() => {
    if (!selected) return;
    if (selected.kind === 'surface' && !activeSurfaces(room.type).some((s) => s.id === selected.id)) setSelected(null);
    if (selected.kind === 'item' && !room.furniture.some((p) => p.uid === selected.uid)) setSelected(null);
  }, [room, selected]);

  const activate = (rid) => {
    if (rid === activeId) return;
    const r = rooms.find((x) => x.id === rid);
    setActiveId(rid); setSelected(null); setCompare((c) => ({ ...c, on: false }));
    if (r && scope === 'room') flyTo(viewGoal.name, r.params);
  };

  // a new room goes on the plan wall-to-wall with the right-most room, with a door between them
  const addRoom = (type, furnished) => {
    if (rooms.length >= MAX_ROOMS) return;
    const r = { ...buildRoom(type, { furnished, rooms }), plan: nextFreeSpot(rooms) };
    const neighbour = rooms.find((o) => sharedWall(o, r));
    setRooms((rs) => [...rs, r]); setActiveId(r.id); setSelected(null); setDirty(true);
    if (neighbour) setConnections((cs) => [...cs, connectRooms([...rooms, r], cs, neighbour.id, r.id).connection].filter(Boolean));
    if (scope === 'room') flyTo(viewGoal.name, r.params);
  };

  const removeRoom = (rid) => {
    if (rooms.length <= 1) return;
    const r = rooms.find((x) => x.id === rid);
    if (!window.confirm(`Delete “${r.name}” and everything in it?`)) return;
    const rest = rooms.filter((x) => x.id !== rid);
    setRooms(rest); setDirty(true);
    setConnections((cs) => cs.filter((c) => c.a !== rid && c.b !== rid));
    if (rid === activeId) { setActiveId(rest[0].id); setSelected(null); flyTo(viewGoal.name, scope === 'home' && viewGoal.name !== 'eye' ? homeViewParams(rest) : rest[0].params); }
  };

  const duplicateRoom = (rid) => {
    if (rooms.length >= MAX_ROOMS) return;
    const r = rooms.find((x) => x.id === rid);
    const copy = { ...r, id: newId('r'), name: `${r.name} copy`.slice(0, 60), furniture: r.furniture.map((p) => ({ ...p, uid: newId() })), plan: nextFreeSpot(rooms) };
    setRooms((rs) => [...rs, copy]); setActiveId(copy.id); setSelected(null); setDirty(true);
  };

  const setRoomField = (key, value) => updateRoom((r) => {
    if (key === 'type') return { ...r, type: value, materials: buildMaterials(r.materials, value), params: buildParams(r.params, value) };
    return { ...r, [key]: value };
  });

  const setParam = (key, value, roomId) => updateRoom((r) => {
    const next = buildParams({ ...r.params, [key]: value }, r.type);
    return key === 'width' || key === 'length' ? resizeRoom(r, next) : { ...r, params: next };
  }, roomId);

  // ── floor plan ──
  const moveRoomOnPlan = (rid, x, z) => {
    const pos = snapPosition(rooms, rid, x, z);
    const moved = rooms.map((r) => (r.id === rid ? { ...r, plan: pos } : r));
    const me = moved.find((r) => r.id === rid);
    if (moved.some((o) => o.id !== rid && overlaps(o, me))) return;       // rooms may touch but never overlap
    setRooms(moved); setDirty(true);
  };
  const resizeRoomOnPlan = (rid, width, length) => {
    const r = rooms.find((x) => x.id === rid);
    const next = buildParams({ ...r.params, width, length }, r.type);
    const resized = resizeRoom(r, next);
    if (rooms.some((o) => o.id !== rid && overlaps(o, resized))) return;
    setRooms((rs) => rs.map((x) => (x.id === rid ? resized : x))); setDirty(true);
  };
  const connect = (a, b) => {
    const res = connectRooms(rooms, connections, a, b);
    if (res.error) { toast.error(res.error); return; }
    setConnections((cs) => [...cs, res.connection]); setDirty(true);
    toast.success('Door added between the rooms.');
  };
  const updateConnection = (cid, patch) => { setConnections((cs) => cs.map((c) => (c.id === cid ? { ...c, ...patch } : c))); setDirty(true); };
  const removeConnection = (cid) => { setConnections((cs) => cs.filter((c) => c.id !== cid)); setDirty(true); };
  const arrangeRooms = () => {
    if (rooms.length > 1 && !window.confirm('Re-arrange every room on the plan and reconnect them in a row?')) return;
    const res = autoArrange(rooms);
    setRooms(res.rooms); setConnections(res.connections); setDirty(true);
    if (scope === 'home') flyTo('dollhouse', homeViewParams(res.rooms));
  };

  const pickMaterial = (surface, def) => updateRoom((r) => {
    const prev = getMaterial(r.materials[surface].material);
    const keepTint = def.tintable && prev && prev.tintable ? r.materials[surface].tint : '';
    return { ...r, materials: { ...r.materials, [surface]: { material: def.id, tint: keepTint } } };
  });
  const setTint = (surface, tint) => updateRoom((r) => ({ ...r, materials: { ...r.materials, [surface]: { ...r.materials[surface], tint } } }));
  const applyStyleToRoom = (styleId) => updateRoom((r) => ({ ...r, materials: applyStyle(styleId, r.materials, r.type) }));

  // ── furniture ──
  const addItem = (itemId) => {
    const next = addFurniture(room, itemId);
    const placed = next.furniture[next.furniture.length - 1];
    updateRoom(() => next);
    if (placed) { setSelected({ kind: 'item', uid: placed.uid }); setRightTab('edit'); }
  };
  // pieces are found by id in any room (in the whole-home view a drag can start in a room that is not active yet)
  const updatePiece = useCallback((uid, fn) => {
    setRooms((rs) => rs.map((r) => (r.furniture.some((p) => p.uid === uid) ? { ...r, furniture: r.furniture.map((p) => (p.uid === uid ? fn(p, r) : p)) } : r)));
    setDirty(true);
  }, []);
  const moveItem = useCallback((uid, x, z) => updatePiece(uid, (p, r) => dragTo(r.params, p, x, z)), [updatePiece]);
  const rotateItem = (uid, delta) => updatePiece(uid, (p, r) => dragTo(r.params, { ...p, rot: normRot(p.rot + delta) }, p.x, p.z));
  const setItemRot = (uid, rot) => updatePiece(uid, (p, r) => dragTo(r.params, { ...p, rot: normRot(rot) }, p.x, p.z));
  const tintItem = (uid, tint) => updatePiece(uid, (p) => ({ ...p, tint }));
  const removeItem = useCallback((uid) => {
    setRooms((rs) => rs.map((r) => ({ ...r, furniture: r.furniture.filter((p) => p.uid !== uid) })));
    setDirty(true); setSelected(null);
  }, []);
  const duplicateItem = (uid) => {
    const p = room.furniture.find((x) => x.uid === uid);
    if (!p) return;
    const next = addFurniture(room, p.item, { x: p.x + 0.3, z: p.z + 0.3, rot: p.rot });
    const copy = { ...next.furniture[next.furniture.length - 1], tint: p.tint };
    updateRoom((r) => ({ ...r, furniture: [...r.furniture, copy] }));
    setSelected({ kind: 'item', uid: copy.uid });
  };

  // keyboard: Delete removes the selected piece, R rotates it, Esc deselects
  useEffect(() => {
    const onKey = (e) => {
      const tag = (e.target && e.target.tagName) || '';
      if (/INPUT|TEXTAREA|SELECT/.test(tag)) return;
      if (e.key === 'Escape') setSelected(null);
      if (!selected || selected.kind !== 'item') return;
      if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); removeItem(selected.uid); }
      if (e.key === 'r' || e.key === 'R') updatePiece(selected.uid, (p, r) => dragTo(r.params, { ...p, rot: normRot(p.rot + (e.shiftKey ? -90 : 90)) }, p.x, p.z));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selected, removeItem, updatePiece]);

  // ── prices ──
  const setOverride = (key, value) => {
    setOverrides((o) => { const n = { ...o }; if (value === null) delete n[key]; else n[key] = value; return n; });
    setDirty(true);
  };
  const resetAllPrices = () => { setOverrides({}); setDirty(true); };

  // ── photo (optional) ──
  const uploadPhoto = async (file) => {
    try {
      const url = await compressPhoto(file);
      updateRoom((r) => ({ ...r, photo: url }));
      setAnalysis(null);
      toast.success('Photo added — use it as a reference, copy its colours or read it with AI.');
    } catch (err) { toast.error(err.message || 'Could not use that photo.'); }
  };
  const removePhoto = () => { updateRoom((r) => ({ ...r, photo: '' })); setAnalysis(null); setCompare((c) => ({ ...c, on: false })); };
  const samplePhoto = async () => {
    try {
      const c = await samplePhotoColours(room.photo);
      if (!c) { toast.error('Colours cannot be read in this browser.'); return; }
      const floors = MATERIALS.filter((m) => m.uses.includes('floor'));
      const floor = floors.reduce((best, m) => (hexDist(m.base, c.floor) < hexDist(best.base, c.floor) ? m : best), floors[0]);
      updateRoom((r) => ({ ...r, materials: { ...r.materials, walls: { material: 'paint_matte', tint: c.wall }, floor: { material: floor.id, tint: '' } } }));
      toast.success(`Walls painted ${c.wall}, floor set to ${floor.name}.`);
    } catch { toast.error('Could not read the photo colours.'); }
  };
  const analysePhoto = async () => {
    setAnalysing(true);
    try {
      const { data } = await interior3dAPI.analyzePhoto({ image: room.photo, room_type: room.type });
      setAnalysis({ roomId: room.id, ...data });
    } catch (err) { toast.error(firstError(err)); } finally { setAnalysing(false); }
  };
  const applyAnalysis = () => {
    if (!analysis) return;
    if (room.furniture.length && !window.confirm('Replace the furniture in this room with what the AI found?')) return;
    const next = roomFromAnalysis(room, analysis);
    updateRoom(() => next); setAnalysis(null); setSelected(null);
    flyTo(viewGoal.name, scope === 'home' && viewGoal.name !== 'eye' ? viewParams : next.params);
    toast.success('Room updated from the photo.');
  };

  const home = useMemo(() => estimateHome(linkedRooms, overrides), [linkedRooms, overrides]);
  const roomEst = useMemo(() => estimateRoom(linkedRoom, overrides), [linkedRoom, overrides]);

  // ── selections, estimate & proposal (Houzz Pro style) ──
  const roomNames = useMemo(() => Object.fromEntries(rooms.map((r) => [r.id, r.name])), [rooms]);
  const lines = useMemo(
    () => applySelections([...interiorLines(linkedRooms, overrides), ...boardLines(board, roomNames)], board.selections),
    [linkedRooms, overrides, board, roomNames],
  );
  const totals = useMemo(() => computeTotals(lines, board.estimate), [lines, board.estimate]);
  const actions = boardActions(setBoard, setDirty, (catalogId, price) => setOverride(catalogId, price));
  const budget = budgetStatus(totals.total, board.estimate.budget);

  // ── design review ──
  const issues = useMemo(() => reviewHome(linkedRooms), [linkedRooms]);
  const roomIssues = countBySeverity(issues.filter((i) => i.roomId === room.id));
  const pickIssue = (issue) => {
    if (issue.roomId && issue.roomId !== activeId && rooms.some((r) => r.id === issue.roomId)) setActiveId(issue.roomId);
    if (issue.uid) setSelected({ kind: 'item', uid: issue.uid });
  };

  // ── saved views: the current 3D picture goes to the mood board and the client proposal ──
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

  // ── design options: save a copy to compare A / B with the client ──
  const saveAsOption = async () => {
    const shot = (apiRef.current ? apiRef.current.capture({ width: 360, height: 225, type: 'image/jpeg', quality: 0.72 }) : '') || thumb;
    const current = (name.trim() || DEFAULT_NAME).match(/^(.*) — option ([A-Y])$/);
    const base = current ? current[1] : (name.trim() || DEFAULT_NAME);
    const letter = current ? String.fromCharCode(current[2].charCodeAt(0) + 1) : 'B';
    try {
      const { data } = await interior3dAPI.create({
        name: `${base} — option ${letter}`.slice(0, 200), rooms: stripLinks(rooms), connections, price_overrides: overrides,
        board, brief, ...(shot ? { thumbnail: shot } : {}),
      });
      toast.success(`Saved “${data.name || `${base} — option ${letter}`}”. You are now editing the option.`);
      setDirty(false);
      navigate(`/room-designer/${data.id}`);
    } catch (err) { toast.error(firstError(err)); }
  };
  const usedIds = useMemo(() => new Set(rooms.flatMap((r) => [...Object.values(r.materials).map((m) => m.material), ...r.furniture.map((p) => p.item)])), [rooms]);

  // ── save / load / export ──
  const save = async ({ quiet } = {}) => {
    setSaving(true);
    try {
      // the 3D view is not on screen in the board workspaces: use the picture taken when it was left
      const shot = (apiRef.current ? apiRef.current.capture({ width: 360, height: 225, type: 'image/jpeg', quality: 0.72 }) : '') || thumb;
      const payload = {
        name: name.trim() || DEFAULT_NAME, rooms: stripLinks(rooms), connections, price_overrides: overrides, board, brief,
        ...(shot ? { thumbnail: shot } : {}),
      };
      const { data } = designId ? await interior3dAPI.update(designId, payload) : await interior3dAPI.create(payload);
      const isNew = !designId;
      setDesignId(data.id); loadedIdRef.current = data.id; setDirty(false);
      if (data.thumbnail !== undefined) setThumb(data.thumbnail);
      if (!quiet) toast.success('Design saved');
      if (isNew) navigate(`/room-designer/${data.id}`, { replace: true });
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
      const { data } = await interior3dAPI.share(pk);
      setShareToken(data.share_token); setApproval(data.approval || {});
      toast.success('Client link ready');
    } catch (err) { toast.error(firstError(err)); } finally { setSharing(false); }
  };
  const unshare = async () => {
    if (!window.confirm('Turn off the client link? The client will no longer be able to open the proposal.')) return;
    try { await interior3dAPI.unshare(designId); setShareToken(null); } catch (err) { toast.error(firstError(err)); }
  };
  const resetApproval = async () => {
    try { const { data } = await interior3dAPI.share(designId, { reset_approval: true }); setApproval(data.approval || {}); } catch (err) { toast.error(firstError(err)); }
  };
  const switchWorkspace = (next) => {
    if (workspace === '3d' && next !== '3d' && apiRef.current) {
      const shot = apiRef.current.capture({ width: 360, height: 225, type: 'image/jpeg', quality: 0.72 });
      if (shot) setThumb(shot);
    }
    setWorkspace(next);
  };
  const downloadEstimate = () => downloadFile(`data:text/csv;charset=utf-8,${encodeURIComponent(estimateCsv(lines, totals))}`, `${slug(name, 'interior')}-estimate.csv`);

  const downloadFile = (href, filename) => {
    const a = document.createElement('a');
    a.href = href; a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
  };
  const downloadImage = () => {
    const url = apiRef.current ? apiRef.current.capture({ type: 'image/png' }) : null;
    if (!url) { toast.error('The 3D view is not ready yet.'); return; }
    downloadFile(url, `${slug(`${name}-${room.name}`, 'interior')}.png`);
  };
  const downloadQuote = () => {
    const csv = quoteCsv(rooms, overrides);
    downloadFile(`data:text/csv;charset=utf-8,${encodeURIComponent(csv)}`, `${slug(name, 'interior')}-quote.csv`);
  };

  const startNew = () => {
    if (dirty && !window.confirm('Discard your unsaved changes?')) return;
    resetToNew();
    if (id) navigate('/room-designer');
  };

  const openSaved = async () => {
    setShowSaved(true); setSavedLoading(true);
    try {
      const { data } = await interior3dAPI.list();
      setSaved(Array.isArray(data) ? data : (data.results || []));
    } catch { toast.error('Could not load your saved designs.'); } finally { setSavedLoading(false); }
  };

  const openDesign = (d) => {
    if (dirty && !window.confirm('Discard your unsaved changes?')) return;
    setShowSaved(false);
    if (String(d.id) === String(id)) { loadedIdRef.current = null; setDirty(false); }
    navigate(`/room-designer/${d.id}`);
  };

  const deleteDesign = async (d) => {
    if (!window.confirm(`Delete “${d.name}”?`)) return;
    try {
      await interior3dAPI.delete(d.id);
      setSaved((list) => list.filter((x) => x.id !== d.id));
      if (d.id === designId) { setDesignId(null); loadedIdRef.current = undefined; if (id) navigate('/room-designer', { replace: true }); }
    } catch { toast.error('Could not delete.'); }
  };

  const selectedPiece = selected && selected.kind === 'item' ? room.furniture.find((p) => p.uid === selected.uid) : null;
  const selectedLabel = selected
    ? (selected.kind === 'surface' ? (SURFACES.find((s) => s.id === selected.id) || {}).label : selectedPiece && getFurniture(selectedPiece.item).name)
    : null;

  const photoProps = {
    onUpload: uploadPhoto, onRemove: removePhoto, onSample: samplePhoto, onAnalyse: analysePhoto, analysing,
    analysis: analysis && analysis.roomId === room.id ? analysis : null, onApply: applyAnalysis, onDismiss: () => setAnalysis(null),
    compare, setCompare,
  };

  let rightContent;
  if (rightTab === 'review') rightContent = <ReviewPanel issues={issues} activeRoomId={room.id} onPick={pickIssue} />;
  else if (rightTab === 'estimate') rightContent = <EstimatePanel home={home} room={room} roomEst={roomEst} onActivate={activate} onDownload={downloadQuote} />;
  else if (rightTab === 'prices') rightContent = <PriceListPanel overrides={overrides} setOverride={setOverride} resetAll={resetAllPrices} usedIds={usedIds} />;
  else if (selected && selected.kind === 'surface') rightContent = <MaterialPanel surfaceId={selected.id} room={room} overrides={overrides} onPick={pickMaterial} onTint={setTint} />;
  else if (selectedPiece) {
    rightContent = (
      <ItemPanel
        piece={selectedPiece} overrides={overrides}
        onRotate={(d) => rotateItem(selectedPiece.uid, d)} onSetRot={(v) => setItemRot(selectedPiece.uid, v)}
        onTint={(hex) => tintItem(selectedPiece.uid, hex)} onDuplicate={() => duplicateItem(selectedPiece.uid)} onRemove={() => removeItem(selectedPiece.uid)}
      />
    );
  } else {
    rightContent = (
      <div style={{ padding: 28, textAlign: 'center', color: 'var(--color-text-muted)', fontSize: 13, lineHeight: 1.6 }}>
        <Palette size={34} style={{ margin: '0 auto 10px', opacity: 0.35 }} />
        Click a floor, wall or ceiling in the 3D view to choose its material, or click a piece of furniture to move, turn or re-colour it.
        <div style={{ marginTop: 14, fontSize: 12 }}>Add furniture from the <strong>Furniture</strong> tab on the left.</div>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: 'calc(100vh - 64px)', overflow: 'hidden' }}>
      {/* top bar */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '8px 16px', background: '#fff', borderBottom: '1px solid var(--color-border)', flexShrink: 0, flexWrap: 'wrap' }}>
        <DesignModeSwitch active="interior" />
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
          Estimate <strong data-testid="design-total" style={{ color: budget && budget.over ? '#b42318' : 'var(--color-accent-dark)' }}>{$(totals.total)}</strong>
          {budget && <span style={{ marginLeft: 4, fontSize: 11, color: budget.over ? '#b42318' : '#067647' }}>{budget.over ? 'over budget' : `of ${$(budget.budget)}`}</span>}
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
        <Button variant="secondary" size="sm" onClick={saveAsOption} title="Save a copy of this design as another option for the client"><CopyPlus size={14} /> Save as option</Button>
        <Button variant="secondary" size="sm" onClick={startNew}><Plus size={14} /> New</Button>
        <Button variant="secondary" size="sm" onClick={downloadImage} disabled={!webgl}><Download size={14} /> Image</Button>
        <Button size="sm" onClick={() => save()} loading={saving}><Save size={14} /> Save</Button>
      </div>

      <WorkspaceTabs value={workspace} onChange={switchWorkspace} badge={{ plan: rooms.length > 1 ? rooms.length : 0, selections: lines.length }} />

      {['selections', 'mood', 'proposal'].includes(workspace) ? (
        <div style={{ flex: 1, minHeight: 0, position: 'relative' }}>
          {workspace === 'selections' && (
            <SelectionsView
              lines={lines} totals={totals} roomGroups={rooms.map((r) => ({ id: r.id, name: r.name }))}
              onSelection={actions.setSelection} onPrice={actions.setLinePrice} onAddCustom={actions.addCustom} onRemoveCustom={actions.removeCustom}
              budget={board.estimate.budget} onBudget={(v) => actions.setEstimate({ budget: v })}
              onOpenProposal={() => setWorkspace('proposal')}
            />
          )}
          {workspace === 'mood' && (
            <MoodBoardView lines={lines} board={board} brief={brief} photos={rooms.filter((r) => r.photo)} onMoodboard={actions.setMoodboard} />
          )}
          {workspace === 'proposal' && (
            <ProposalView
              kind="interior" title={name.trim() || DEFAULT_NAME} lines={lines} totals={totals} board={board} brief={brief} thumbnail={thumb}
              designer={{ name: user ? [user.first_name, user.last_name].filter(Boolean).join(' ') : '', email: user ? user.email : '' }}
              approval={approval} shareToken={shareToken} sharing={sharing} dirty={dirty}
              onEstimate={actions.setEstimate} onShare={share} onUnshare={unshare} onResetApproval={resetApproval} onDownloadCsv={downloadEstimate}
            />
          )}
        </div>
      ) : (
      <div style={{ display: 'flex', flex: 1, minHeight: 0 }}>
        {/* left */}
        <aside style={{ width: 320, flexShrink: 0, background: '#fff', borderRight: '1px solid var(--color-border)', display: 'flex', flexDirection: 'column', minHeight: 0 }}>
          <div style={{ display: 'flex', borderBottom: '1px solid var(--color-border)', flexShrink: 0 }}>
            <button type="button" style={tabStyle(leftTab === 'home')} onClick={() => setLeftTab('home')}><Home size={13} /> Home</button>
            <button type="button" style={tabStyle(leftTab === 'room')} onClick={() => setLeftTab('room')}><Ruler size={13} /> Room</button>
            <button type="button" style={tabStyle(leftTab === 'surfaces')} onClick={() => setLeftTab('surfaces')}><Palette size={13} /> Surfaces</button>
            <button type="button" style={tabStyle(leftTab === 'furniture')} onClick={() => setLeftTab('furniture')}><Sofa size={13} /> Furniture</button>
          </div>
          <div style={{ flex: 1, overflowY: 'auto' }}>
            {leftTab === 'home' && <HomePanel rooms={rooms} activeId={room.id} onActivate={activate} onAdd={addRoom} onRemove={removeRoom} onDuplicate={duplicateRoom} home={home} onOpenPlan={() => switchWorkspace('plan')} connections={connections} />}
            {leftTab === 'room' && <RoomPanel room={room} setRoomField={setRoomField} setParam={setParam} photoProps={photoProps} />}
            {leftTab === 'surfaces' && <SurfacesPanel room={room} selected={selected} onSelect={onSelect} onStyle={applyStyleToRoom} />}
            {leftTab === 'furniture' && <FurniturePanel room={room} overrides={overrides} onAdd={addItem} selected={selected} onSelectItem={(uid) => onSelect({ kind: 'item', uid })} />}
          </div>
        </aside>

        {/* centre: 3D or floor plan */}
        <main style={{ flex: 1, position: 'relative', minWidth: 0, background: '#e9e4dc' }}>
          {workspace === 'plan' && (
            <FloorPlanEditor
              rooms={linkedRooms} connections={connections} broken={brokenConnections} activeId={room.id}
              onActivate={(rid) => { setActiveId(rid); setSelected(null); }}
              onMoveRoom={moveRoomOnPlan} onResizeRoom={resizeRoomOnPlan}
              selectedUid={selected && selected.kind === 'item' ? selected.uid : null}
              onSelectItem={(uid, rid) => { setActiveId(rid); setSelected({ kind: 'item', uid }); setRightTab('edit'); }}
              onMoveItem={moveItem}
              onConnect={connect} onUpdateConnection={updateConnection} onRemoveConnection={removeConnection} onAutoArrange={arrangeRooms}
            />
          )}
          {workspace === '3d' && (webgl ? (
            <ViewBoundary note={NOTE}>
              <Scene
                rooms={linkedRooms} activeId={room.id} scope={scope} selected={selected} onSelect={onSelect} onMoveItem={moveItem} walk={walking}
                viewGoal={viewGoal} apiRef={apiRef} controlsRef={controlsRef}
              />
            </ViewBoundary>
          ) : <NoWebGL note={NOTE} />)}

          {workspace === '3d' && compare.on && room.photo && (
            <img data-testid="photo-overlay" src={room.photo} alt="" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'contain', opacity: compare.opacity, pointerEvents: 'none' }} />
          )}

          {loading && (
            <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(255,255,255,0.6)' }}><Spinner size="lg" /></div>
          )}

          {/* room switcher */}
          {workspace === '3d' && (
          <div style={{ position: 'absolute', top: 12, left: 12, display: 'flex', gap: 6, flexWrap: 'wrap', maxWidth: '45%' }}>
            <span style={{ display: 'inline-flex', borderRadius: 9, overflow: 'hidden', border: '1px solid var(--color-border)' }}>
              {[['room', 'This room'], ['home', 'Whole home']].map(([v, label]) => (
                <button key={v} type="button" aria-pressed={scope === v} onClick={() => { setScope(v); setWalking(false); flyTo(v === 'home' ? 'dollhouse' : 'eye', v === 'home' ? homeViewParams(rooms) : room.params); }}
                  style={{ ...overlayBtn, borderRadius: 0, border: 'none', ...(scope === v ? { background: '#1b343b', color: '#fff', fontWeight: 600 } : {}) }}>
                  {label}
                </button>
              ))}
            </span>
            {rooms.map((r) => (
              <button key={r.id} type="button" onClick={() => activate(r.id)} aria-label={`Show ${r.name}`} style={{ ...overlayBtn, ...(r.id === room.id ? { background: 'var(--gradient-primary)', color: '#fff', border: '1px solid transparent', fontWeight: 600 } : {}) }}>
                {roomTypeInfo(r.type).emoji} {r.name}
              </button>
            ))}
            {rooms.length < MAX_ROOMS && <button type="button" style={overlayBtn} onClick={() => setLeftTab('home')} aria-label="Add a room"><Plus size={12} /></button>}
          </div>
          )}

          {workspace === '3d' && webgl && (
            <>
              <div style={{ position: 'absolute', top: 56, left: '50%', transform: 'translateX(-50%)', pointerEvents: 'none' }}>
                <div style={{ padding: '6px 14px', borderRadius: 20, fontSize: 12, fontWeight: 600, background: selected ? 'var(--gradient-primary)' : 'rgba(255,255,255,0.92)', color: selected ? '#fff' : 'var(--color-text-secondary)', boxShadow: 'var(--shadow-md)', whiteSpace: 'nowrap' }}>
                  {selected
                    ? (selected.kind === 'surface' ? `${selectedLabel} — choose a material →` : `${selectedLabel} — drag to move, R to rotate`)
                    : 'Click a surface to change its finish, or a piece of furniture to move it'}
                </div>
              </div>

              <div style={{ position: 'absolute', top: 12, right: 12, display: 'flex', gap: 6 }}>
                {VIEW_NAMES.map((v) => (
                  <button key={v} type="button" aria-pressed={v === viewGoal.name} style={{ ...overlayBtn, ...(v === viewGoal.name ? { background: '#1b343b', color: '#fff' } : {}) }}
                    onClick={() => { setWalking(v === 'eye'); flyTo(v, v === 'eye' ? room.params : viewParams); }} aria-label={`${VIEW_LABELS[v]} view`}>{VIEW_LABELS[v]}</button>
                ))}
                <button type="button" style={overlayBtn} onClick={() => { setWalking(false); flyTo(scope === 'home' ? 'dollhouse' : 'eye', viewParams); }} aria-label="Reset view" title="Reset view"><RotateCcw size={12} /></button>
                <button type="button" style={overlayBtn} onClick={addView} aria-label="Add view to proposal" title="Save this view to the mood board and the client proposal"><ImagePlus size={12} /> Add view</button>
              </div>

              {walking && (
                <div data-testid="walk-hint" style={{ position: 'absolute', top: 92, left: '50%', transform: 'translateX(-50%)', display: 'flex', alignItems: 'center', gap: 8, padding: '6px 12px', borderRadius: 10, background: 'rgba(27,52,59,0.88)', color: '#fff', fontSize: 12 }}>
                  <Footprints size={14} /> Walk with W A S D or the arrow keys · drag to look around
                  <button type="button" onClick={() => { setWalking(false); flyTo('dollhouse', viewParams); }} style={{ ...overlayBtn, padding: '2px 8px' }}>Done</button>
                </div>
              )}

              {(roomIssues.error + roomIssues.warning) > 0 && (
                <button type="button" data-testid="review-chip" onClick={() => setRightTab('review')}
                  style={{ ...overlayBtn, position: 'absolute', top: 92, left: 12, display: 'flex', alignItems: 'center', gap: 6, color: roomIssues.error ? '#b42318' : '#b54708', borderColor: roomIssues.error ? '#fda29b' : '#fec84b' }}>
                  <ShieldCheck size={13} /> {roomIssues.error + roomIssues.warning} to check in this room
                </button>
              )}

              <div style={{ position: 'absolute', left: 12, bottom: 12, display: 'flex', alignItems: 'center', gap: 10, padding: '8px 14px', borderRadius: 12, background: 'rgba(255,255,255,0.92)', border: '1px solid var(--color-border)', backdropFilter: 'blur(4px)' }}>
                <Sun size={16} color="var(--color-amber)" />
                <input
                  type="range" aria-label="Time of day" min={PARAM_LIMITS.timeOfDay[0]} max={PARAM_LIMITS.timeOfDay[1]} step={PARAM_LIMITS.timeOfDay[2]}
                  value={room.params.timeOfDay} onChange={(e) => setParam('timeOfDay', parseFloat(e.target.value))}
                  style={{ width: 130, accentColor: '#087786' }}
                />
                <span style={{ fontSize: 12, fontWeight: 600, width: 42 }}>{formatHour(room.params.timeOfDay)}</span>
                <button type="button" aria-label="Room lights" aria-pressed={room.params.lightsOn} title="Room lights" onClick={() => setParam('lightsOn', !room.params.lightsOn)}
                  style={{ ...overlayBtn, padding: '4px 8px', ...(room.params.lightsOn ? { background: '#fff7e0', color: '#a16207', borderColor: '#fcd34d' } : {}) }}>
                  <Lightbulb size={13} />
                </button>
              </div>

              {room.photo && (
                <div style={{ position: 'absolute', right: 12, bottom: 64, display: 'flex', alignItems: 'center', gap: 8, padding: '6px 10px', borderRadius: 10, background: 'rgba(255,255,255,0.92)', border: '1px solid var(--color-border)' }}>
                  <img src={room.photo} alt="" style={{ width: 44, height: 32, objectFit: 'cover', borderRadius: 5 }} />
                  <button type="button" style={{ ...overlayBtn, padding: '3px 8px' }} aria-pressed={compare.on} onClick={() => setCompare((c) => ({ ...c, on: !c.on }))}>{compare.on ? 'Hide photo' : 'Compare photo'}</button>
                  {compare.on && (
                    <input type="range" aria-label="Photo opacity" min={0.1} max={0.9} step={0.05} value={compare.opacity}
                      onChange={(e) => setCompare((c) => ({ ...c, opacity: parseFloat(e.target.value) }))} style={{ width: 80, accentColor: '#087786' }} />
                  )}
                  {compare.on && <button type="button" aria-label="Close photo" onClick={() => setCompare((c) => ({ ...c, on: false }))} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--color-text-muted)', padding: 0 }}><X size={13} /></button>}
                </div>
              )}

              <div style={{ position: 'absolute', right: 12, bottom: 12, padding: '6px 12px', borderRadius: 8, fontSize: 11, lineHeight: 1.6, color: 'var(--color-text-secondary)', background: 'rgba(255,255,255,0.88)', border: '1px solid var(--color-border)' }}>
                <div>🖱 Drag — orbit · Right-drag — pan</div>
                <div>⚙ Scroll — zoom · Drag furniture — move</div>
              </div>
            </>
          )}
        </main>

        {/* right */}
        <aside style={{ width: 330, flexShrink: 0, background: '#fff', borderLeft: '1px solid var(--color-border)', display: 'flex', flexDirection: 'column', minHeight: 0 }}>
          <div style={{ display: 'flex', borderBottom: '1px solid var(--color-border)', flexShrink: 0 }}>
            <button type="button" style={tabStyle(rightTab === 'edit')} onClick={() => setRightTab('edit')}><Palette size={13} /> Edit</button>
            <button type="button" style={tabStyle(rightTab === 'estimate')} onClick={() => setRightTab('estimate')}><Receipt size={13} /> Estimate</button>
            <button type="button" style={tabStyle(rightTab === 'prices')} onClick={() => setRightTab('prices')}><Tags size={13} /> Prices</button>
            <button type="button" style={tabStyle(rightTab === 'review')} onClick={() => setRightTab('review')}>
              <ShieldCheck size={13} /> Review
              {(roomIssues.error + roomIssues.warning) > 0 && <span style={{ fontSize: 10, padding: '0 5px', borderRadius: 8, background: roomIssues.error ? '#fee4e2' : '#fef0c7', color: roomIssues.error ? '#b42318' : '#b54708' }}>{roomIssues.error + roomIssues.warning}</span>}
            </button>
          </div>
          <div style={{ flex: 1, overflowY: 'auto' }}>{rightContent}</div>
        </aside>
      </div>
      )}

      {showSaved && (
        <SavedDialog
          items={saved} loading={savedLoading} onOpen={openDesign} onDelete={deleteDesign} onClose={() => setShowSaved(false)}
          label="Saved interior designs" title="Your saved interiors" emoji="🛋️" meta={(d) => `${d.room_count || 1} room${d.room_count === 1 ? '' : 's'}`}
        />
      )}
    </div>
  );
}
