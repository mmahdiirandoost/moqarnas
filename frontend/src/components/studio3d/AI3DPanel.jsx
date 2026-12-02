import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Box, Sparkles } from 'lucide-react';
import { ai3dAPI, interior3dAPI, exterior3dAPI } from '../../services/api';
import { Button } from '../ui';
import { ROOM_TYPES } from '../interior3d/catalog';
import { catalogPayload, interiorFromAI, exteriorFromAI } from './aiTo3d';
import { firstError } from './format';

/**
 * AI Design Studio → 3D: OpenAI designs the rooms (or the house) from the brief using only priced catalogue
 * items, and the result opens as a normal, editable 3D design with its selections, estimate and proposal.
 */

const FROM_STUDIO = {
  bathroom: ['bathroom'], kitchen: ['kitchen'], bedroom: ['bedroom'], living_room: ['living'], dining_room: ['dining'],
  home_office: ['office'], basement: ['utility'], full_home: ['hallway', 'living', 'kitchen', 'bedroom', 'bathroom'],
};

export default function AI3DPanel({ kind, form, concept }) {
  const navigate = useNavigate();
  const [rooms, setRooms] = useState(['living']);
  const [busy, setBusy] = useState(false);

  useEffect(() => { if (FROM_STUDIO[form.room_type]) setRooms(FROM_STUDIO[form.room_type]); }, [form.room_type]);

  const toggle = (id) => setRooms((rs) => (rs.includes(id) ? rs.filter((x) => x !== id) : [...rs, id].slice(0, 12)));

  const build = async () => {
    const idea = [form.user_idea, concept && concept.design_concept ? `Concept: ${concept.design_concept}` : ''].filter(Boolean).join('\n\n').slice(0, 3000);
    if (!idea.trim()) { toast.error('Describe your idea first.'); return; }
    if (kind === 'interior' && !rooms.length) { toast.error('Pick at least one room.'); return; }
    setBusy(true);
    try {
      const style = form.style || (concept && concept.style_name) || '';
      const { data } = await ai3dAPI.design({
        kind, idea, style, colors: form.color_palette || '', budget: form.budget_range || '',
        rooms: kind === 'interior' ? rooms : [], ...catalogPayload(kind),
      });
      const opts = { idea: form.user_idea || '', budget: form.budget_range || '' };
      if (kind === 'interior') {
        const d = interiorFromAI(data, opts);
        const { data: saved } = await interior3dAPI.create(d);
        toast.success(`“${d.name}” is ready in 3D — ${d.rooms.length} room${d.rooms.length > 1 ? 's' : ''}.`);
        navigate(`/room-designer/${saved.id}`);
      } else {
        const d = exteriorFromAI(data, opts);
        const { data: saved } = await exterior3dAPI.create(d);
        toast.success(`“${d.name}” is ready in 3D.`);
        navigate(`/exterior-designer/${saved.id}`);
      }
    } catch (err) {
      toast.error(firstError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div data-testid="ai-3d-panel" style={{ borderRadius: 16, padding: '18px 20px', marginBottom: 24, background: 'var(--gradient-dark)', color: '#fff', boxShadow: '0 8px 32px rgba(23,43,48,0.22)' }}>
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 16, flexWrap: 'wrap' }}>
        <div style={{ width: 42, height: 42, borderRadius: 12, background: 'rgba(255,255,255,0.14)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
          <Box size={21} />
        </div>
        <div style={{ flex: 1, minWidth: 260 }}>
          <h2 style={{ fontSize: 18, fontWeight: 600, margin: 0 }}>Design it in 3D with AI</h2>
          <p style={{ fontSize: 13, color: 'rgba(255,255,255,0.7)', margin: '4px 0 0', lineHeight: 1.6 }}>
            {kind === 'interior'
              ? 'OpenAI plans the rooms, picks every finish and piece of furniture from the priced catalogue, connects the rooms on a floor plan and opens it in the 3D designer — with selections, estimate and a client proposal ready to edit.'
              : 'OpenAI shapes the house and picks every exterior material from the priced catalogue, then opens it in the 3D exterior designer with selections, estimate and a client proposal.'}
            {' '}It uses the vision, style, colours and budget you enter below{concept ? ' and the concept you generated' : ''}.
          </p>
          {kind === 'interior' && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 12 }}>
              {ROOM_TYPES.map((t) => {
                const on = rooms.includes(t.id);
                return (
                  <button key={t.id} type="button" aria-pressed={on} onClick={() => toggle(t.id)} style={{
                    padding: '5px 11px', borderRadius: 16, fontSize: 12, cursor: 'pointer', fontFamily: 'inherit',
                    border: '1px solid ' + (on ? '#a4cbcc' : 'rgba(255,255,255,0.25)'), background: on ? 'rgba(167,139,250,0.35)' : 'transparent', color: '#fff',
                  }}>{t.emoji} {t.label}</button>
                );
              })}
            </div>
          )}
        </div>
        <Button onClick={build} loading={busy} style={{ background: '#fff', color: 'var(--color-accent-dark)', flexShrink: 0 }}>
          <Sparkles size={15} /> {busy ? 'Designing…' : 'Generate 3D design'}
        </Button>
      </div>
    </div>
  );
}
