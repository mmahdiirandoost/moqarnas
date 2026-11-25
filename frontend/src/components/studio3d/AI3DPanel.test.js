import React from 'react';
import { createRoot } from 'react-dom/client';
import { act } from 'react-dom/test-utils';
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom';
import toast from 'react-hot-toast';
import AI3DPanel from './AI3DPanel';
import { ai3dAPI, interior3dAPI, exterior3dAPI } from '../../services/api';

jest.mock('react-hot-toast', () => ({ __esModule: true, default: { success: jest.fn(), error: jest.fn() } }));
jest.mock('../../services/api', () => ({
  ai3dAPI: { design: jest.fn() }, interior3dAPI: { create: jest.fn() }, exterior3dAPI: { create: jest.fn() },
}));
global.IS_REACT_ACT_ENVIRONMENT = true;

let container; let root; let where;
function Probe() { where = useLocation().pathname; return null; }
const btn = (label) => Array.from(container.querySelectorAll('button')).find((b) => b.textContent.trim().includes(label));
async function mount(kind, form) {
  container = document.createElement('div'); document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => {
    root.render(<MemoryRouter initialEntries={['/ai-design']}><Probe /><Routes><Route path="*" element={<AI3DPanel kind={kind} form={form} concept={null} />} /></Routes></MemoryRouter>);
  });
}
beforeEach(() => jest.clearAllMocks());
afterEach(() => { act(() => root.unmount()); container.remove(); });

const FORM = { room_type: 'full_home', user_idea: 'Calm family flat', style: 'Japandi', color_palette: 'oak, sage', budget_range: '$40k' };

test('interior: Claude designs the chosen rooms from the catalogue and the design opens in 3D', async () => {
  await mount('interior', FORM);
  const pressed = Array.from(container.querySelectorAll('button[aria-pressed="true"]')).map((b) => b.textContent);
  expect(pressed.map((t) => t.replace(/^\S+ /, '')).sort()).toEqual(['Bathroom', 'Bedroom', 'Hallway', 'Kitchen', 'Living room']);
  ai3dAPI.design.mockResolvedValue({ data: {
    name: 'Calm flat', style: 'Japandi', summary: 's', palette: [],
    rooms: [{ name: 'Living', type: 'living', width: 5, length: 4, height: 2.7, materials: {}, furniture: [{ item: 'sofa_3', count: 1 }] },
      { name: 'Kitchen', type: 'kitchen', width: 4, length: 3.5, height: 2.7, materials: {}, furniture: [] }],
  } });
  interior3dAPI.create.mockResolvedValue({ data: { id: 77 } });
  await act(async () => { btn('Generate 3D design').click(); });
  const sent = ai3dAPI.design.mock.calls[0][0];
  expect(sent).toMatchObject({ kind: 'interior', idea: 'Calm family flat', style: 'Japandi', colors: 'oak, sage', budget: '$40k' });
  expect(sent.rooms).toEqual(['hallway', 'living', 'kitchen', 'bedroom', 'bathroom']);
  expect(sent.materials.length).toBeGreaterThan(30);
  expect(sent.furniture.length).toBeGreaterThan(30);
  const saved = interior3dAPI.create.mock.calls[0][0];
  expect(saved.name).toBe('Calm flat');
  expect(saved.rooms).toHaveLength(2);
  expect(saved.connections).toHaveLength(1);
  expect(where).toBe('/room-designer/77');
});

test('exterior: the house opens in the exterior designer; errors are shown', async () => {
  await mount('exterior', { ...FORM, room_type: 'house_facade' });
  expect(container.querySelectorAll('button[aria-pressed]')).toHaveLength(0);       // no room picker outside
  ai3dAPI.design.mockRejectedValueOnce({ response: { status: 503, data: { error: 'AI design is not set up on the server.' } } });
  await act(async () => { btn('Generate 3D design').click(); });
  expect(toast.error).toHaveBeenCalledWith('AI design is not set up on the server.');
  ai3dAPI.design.mockResolvedValue({ data: { name: 'Farm', params: { width: 14 }, materials: {} } });
  exterior3dAPI.create.mockResolvedValue({ data: { id: 3 } });
  await act(async () => { btn('Generate 3D design').click(); });
  expect(exterior3dAPI.create.mock.calls[0][0].params.width).toBe(14);
  expect(where).toBe('/exterior-designer/3');
});

test('needs an idea first', async () => {
  await mount('interior', { ...FORM, user_idea: '' });
  await act(async () => { btn('Generate 3D design').click(); });
  expect(toast.error).toHaveBeenCalledWith('Describe your idea first.');
  expect(ai3dAPI.design).not.toHaveBeenCalled();
});
