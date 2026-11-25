import React from 'react';
import { createRoot } from 'react-dom/client';
import { act } from 'react-dom/test-utils';
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom';
import toast from 'react-hot-toast';
import InteriorDesigner3D from './InteriorDesigner3D';
import { interior3dAPI } from '../services/api';
import { isWebGLAvailable } from '../components/exterior3d/webgl';
import { compressPhoto, samplePhotoColours } from '../components/interior3d/photo';
import { getFurniture } from '../components/interior3d/furniture';

// the real 3D canvas needs WebGL; the page logic is what is tested here
jest.mock('../components/interior3d/Scene', () => {
  const React = require('react');
  return {
    __esModule: true,
    homeViewParams: () => ({ width: 10, length: 8, height: 2.7 }),
    default: (props) => {
      global.__scene = props;
      if (props.apiRef) props.apiRef.current = { capture: global.__capture };
      return React.createElement('div', { 'data-testid': 'scene' });
    },
  };
});
jest.mock('../components/exterior3d/webgl', () => ({ isWebGLAvailable: jest.fn(() => true) }));
jest.mock('react-hot-toast', () => ({ __esModule: true, default: { success: jest.fn(), error: jest.fn() } }));
jest.mock('../services/api', () => ({
  interior3dAPI: { list: jest.fn(), get: jest.fn(), create: jest.fn(), update: jest.fn(), delete: jest.fn(), analyzePhoto: jest.fn(), share: jest.fn(), unshare: jest.fn() },
}));
jest.mock('../components/interior3d/photo', () => ({
  compressPhoto: jest.fn(), samplePhotoColours: jest.fn(), MAX_PHOTO_CHARS: 350000,
}));

global.IS_REACT_ACT_ENVIRONMENT = true;

let container; let root; let where;
function Probe() { where = useLocation().pathname; return null; }

const PHOTO = 'data:image/jpeg;base64,/9j/AAAA';
const flush = () => act(async () => { await new Promise((r) => setTimeout(r, 0)); });
const text = () => container.textContent.replace(/\s+/g, ' ');
const btn = (label) => Array.from(container.querySelectorAll('button')).find((b) => b.textContent.trim() === label || b.getAttribute('aria-label') === label);
const click = async (el) => { await act(async () => { el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true })); }); };
const clickLabel = async (label) => { const b = btn(label); expect(b).toBeDefined(); await click(b); };
const tab = (label) => Array.from(container.querySelectorAll('aside button')).find((b) => b.textContent.trim() === label);
const setInput = async (el, value) => {
  const proto = el.tagName === 'SELECT' ? window.HTMLSelectElement.prototype : window.HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, String(value));
  await act(async () => { el.dispatchEvent(new Event(el.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true })); });
};
const input = (label) => container.querySelector(`[aria-label="${label}"]`);
const room = () => global.__scene.rooms.find((r) => r.id === global.__scene.activeId);
const surfaceButton = (label) => Array.from(container.querySelectorAll('aside button[aria-pressed]')).find((b) => b.textContent.startsWith(label));

async function mount(path = '/room-designer') {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => {
    root.render(
      <MemoryRouter initialEntries={[path]}>
        <Probe />
        <Routes>
          <Route path="/room-designer" element={<InteriorDesigner3D />} />
          <Route path="/room-designer/:id" element={<InteriorDesigner3D />} />
        </Routes>
      </MemoryRouter>
    );
  });
  await flush();
}

beforeEach(() => {
  jest.clearAllMocks();
  global.__capture = jest.fn(() => 'data:image/jpeg;base64,AAAA');
  isWebGLAvailable.mockReturnValue(true);
  interior3dAPI.list.mockResolvedValue({ data: { results: [] } });
  window.confirm = jest.fn(() => true);
});
afterEach(() => { act(() => root.unmount()); container.remove(); });

describe('interior designer page', () => {
  test('opens with a furnished living room, nothing selected and a priced estimate', async () => {
    await mount();
    expect(container.querySelector('[data-testid="scene"]')).not.toBeNull();
    expect(room().type).toBe('living');
    expect(room().furniture.map((p) => p.item)).toEqual(expect.arrayContaining(['sofa_3', 'coffee_table', 'tv_unit']));
    expect(global.__scene.selected).toBeNull();
    expect(text()).toContain('Living room');
    expect(text()).toMatch(/Estimate \$[\d,]+/);
    expect(text()).toContain('Click a floor, wall or ceiling');
  });

  test('a surface lists only its materials, with unit prices; picking one updates only that surface', async () => {
    await mount();
    await click(tab('Surfaces'));
    await click(surfaceButton('Floor'));
    expect(global.__scene.selected).toEqual({ kind: 'surface', id: 'floor' });
    ['Oak planks', 'Herringbone parquet', 'Carrara marble', 'Wool carpet, grey'].forEach((n) => expect(btn(n)).toBeDefined());
    expect(btn('Matt emulsion paint')).toBeUndefined();
    expect(btn('Herringbone parquet').textContent).toContain('$95/m²');
    const walls = room().materials.walls;
    await clickLabel('Herringbone parquet');
    expect(room().materials.floor).toEqual({ material: 'herringbone_oak', tint: '' });
    expect(room().materials.walls).toEqual(walls);
    expect(text()).toContain('unsaved');

    await click(surfaceButton('Skirting boards'));
    expect(btn('Solid oak skirting').textContent).toContain('/m');
    await click(surfaceButton('Door'));
    expect(btn('Solid oak door').textContent).toContain('$650/pc');
  });

  test('wall colour and quick styles', async () => {
    await mount();
    await click(tab('Surfaces'));
    await click(surfaceButton('Walls'));
    await clickLabel('Colour #1f3a5f');
    expect(room().materials.walls).toEqual({ material: 'paint_matte', tint: '#1f3a5f' });
    await clickLabel('Apply Industrial loft');
    expect(room().materials.accentWall.material).toBe('brick_exposed');
    expect(room().materials.floor.material).toBe('concrete_polished');
  });

  test('furniture: add from the catalogue with its price, rotate, recolour, duplicate and remove', async () => {
    await mount();
    await click(tab('Furniture'));
    const before = room().furniture.length;
    await clickLabel('Add Bookcase');
    expect(room().furniture).toHaveLength(before + 1);
    const added = room().furniture[before];
    expect(added.item).toBe('bookshelf');
    expect(global.__scene.selected).toEqual({ kind: 'item', uid: added.uid });
    expect(container.querySelector('[data-testid="item-price"]').textContent).toBe('$320');

    const rot = added.rot;
    await clickLabel('Rotate right 90°');
    const want = (rot + 90 + 360) % 360;
    expect(room().furniture[before].rot).toBe(want > 180 ? want - 360 : want);
    await clickLabel('Colour #2f5d50');
    expect(room().furniture[before].tint).toBe('#2f5d50');
    await clickLabel('Duplicate');
    expect(room().furniture.filter((p) => p.item === 'bookshelf')).toHaveLength(2);
    await clickLabel('Remove');
    expect(room().furniture.filter((p) => p.item === 'bookshelf')).toHaveLength(1);
    expect(global.__scene.selected).toBeNull();
  });

  test('search and categories filter the catalogue; Delete key removes the selected piece', async () => {
    await mount();
    await click(tab('Furniture'));
    await setInput(input('Search furniture'), 'fridge');
    expect(btn('Add Fridge freezer')).toBeDefined();
    expect(btn('Add Bookcase')).toBeUndefined();
    await setInput(input('Search furniture'), '');
    await clickLabel('Bathroom');
    expect(btn('Add Bathtub')).toBeDefined();
    expect(btn('Add 3-seater sofa')).toBeUndefined();

    const sofa = room().furniture.find((p) => p.item === 'sofa_3');
    await act(async () => { global.__scene.onSelect({ kind: 'item', uid: sofa.uid }); });
    await act(async () => { window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Delete' })); });
    expect(room().furniture.some((p) => p.uid === sofa.uid)).toBe(false);
  });

  test('dragging in the 3D view moves a piece and keeps it inside the room', async () => {
    await mount();
    const table = room().furniture.find((p) => p.item === 'coffee_table');
    await act(async () => { global.__scene.onMoveItem(table.uid, 99, -0.5); });
    const moved = room().furniture.find((p) => p.uid === table.uid);
    expect(moved.x).toBeCloseTo(room().params.width / 2 - 0.6, 5);
    expect(moved.z).toBeCloseTo(-0.5, 5);
  });

  test('rooms: add a kitchen (with wall tiles), switch back, rename, resize and delete', async () => {
    await mount();
    await clickLabel('Add Kitchen');
    expect(room().type).toBe('kitchen');
    expect(room().furniture.some((p) => p.item === 'fridge')).toBe(true);
    await click(tab('Surfaces'));
    expect(surfaceButton('Wall tiles')).toBeDefined();
    await clickLabel('Show Living room');
    expect(room().type).toBe('living');
    expect(surfaceButton('Wall tiles')).toBeUndefined();

    await click(tab('Room'));
    await setInput(input('Room name'), 'Lounge');
    expect(room().name).toBe('Lounge');
    const area = room().params.width * room().params.length;
    await setInput(input('Width'), 7);
    expect(room().params.width).toBe(7);
    expect(room().params.width * room().params.length).toBeGreaterThan(area);
    await setInput(input('Room type'), 'office');
    expect(room().type).toBe('office');

    await click(tab('Home'));
    await clickLabel('Delete Kitchen');
    expect(window.confirm).toHaveBeenCalled();
    expect(text()).not.toContain('Show Kitchen');
  });

  test('the price list overrides prices everywhere and is saved with the design', async () => {
    await mount();
    await clickLabel('Prices');
    const field = input('Price of Oak planks');
    expect(field.value).toBe('65');
    await setInput(field, '40');
    await clickLabel('Estimate');
    const floorRow = Array.from(container.querySelectorAll('tr')).find((tr) => tr.textContent.startsWith('Floor'));
    expect(floorRow.textContent).toContain('$40/m²');
    const roomArea = room().params.width * room().params.length;
    expect(floorRow.textContent).toContain('$' + Math.round(roomArea * 40).toLocaleString('en-US'));

    interior3dAPI.create.mockResolvedValue({ data: { id: 31 } });
    await clickLabel('Save');
    expect(interior3dAPI.create.mock.calls[0][0].price_overrides).toEqual({ oak_plank: 40 });
  });

  test('save creates, then updates; the URL gets the id', async () => {
    await mount();
    interior3dAPI.create.mockResolvedValue({ data: { id: 42 } });
    await setInput(input('Design name'), 'Flat on Elm St');
    await clickLabel('Save');
    const payload = interior3dAPI.create.mock.calls[0][0];
    expect(payload.name).toBe('Flat on Elm St');
    expect(payload.rooms).toHaveLength(1);
    expect(payload.rooms[0].furniture.length).toBeGreaterThan(3);
    expect(payload.thumbnail).toBe('data:image/jpeg;base64,AAAA');
    expect(where).toBe('/room-designer/42');
    expect(interior3dAPI.get).not.toHaveBeenCalled();
    expect(text()).not.toContain('unsaved');

    interior3dAPI.update.mockResolvedValue({ data: { id: 42 } });
    await clickLabel('Save');
    expect(interior3dAPI.update).toHaveBeenCalledWith(42, expect.objectContaining({ name: 'Flat on Elm St' }));
  });

  test('save errors from the server are shown', async () => {
    await mount();
    interior3dAPI.create.mockRejectedValue({ response: { data: { rooms: ['At most 8 rooms per design.'] } } });
    await clickLabel('Save');
    expect(toast.error).toHaveBeenCalledWith('rooms: At most 8 rooms per design.');
  });

  test('opening a saved design repairs it; an unknown id goes back to a new design', async () => {
    interior3dAPI.get.mockResolvedValue({ data: {
      id: 7, name: 'Saved home', price_overrides: { fridge: 999 },
      rooms: [
        { id: 'k1', name: 'Kitchen', type: 'kitchen', params: { width: 4 }, materials: { backsplash: { material: 'mosaic_blue' } }, furniture: [{ uid: 'f1', item: 'fridge', x: 0, z: -1.4, rot: 0 }, { uid: 'f2', item: 'unicorn', x: 0, z: 0 }] },
        { id: 'b1', name: 'Bath', type: 'bathroom', furniture: [], photo: PHOTO },
      ],
    } });
    await mount('/room-designer/7');
    expect(interior3dAPI.get).toHaveBeenCalledWith('7');
    expect(input('Design name').value).toBe('Saved home');
    expect(room().type).toBe('kitchen');
    expect(room().furniture.map((p) => p.item)).toEqual(['fridge']);
    expect(room().materials.backsplash.material).toBe('mosaic_blue');
    expect(text()).toContain('Bath');
    await click(tab('Furniture'));
    expect(btn('Add Fridge freezer').textContent).toContain('$999');
    act(() => root.unmount()); container.remove();

    interior3dAPI.get.mockRejectedValue({ response: { status: 404 } });
    await mount('/room-designer/999');
    expect(toast.error).toHaveBeenCalledWith('Could not open that design.');
    expect(where).toBe('/room-designer');
  });

  test('optional photo: upload, compare, copy colours, read with AI and apply', async () => {
    await mount();
    await click(tab('Room'));
    expect(text()).toContain('(optional)');
    compressPhoto.mockResolvedValue(PHOTO);
    const file = new File(['x'], 'room.jpg', { type: 'image/jpeg' });
    const fileInput = input('Upload a room photo');
    Object.defineProperty(fileInput, 'files', { value: [file], configurable: true });
    await act(async () => { fileInput.dispatchEvent(new Event('change', { bubbles: true })); });
    await flush();
    expect(compressPhoto).toHaveBeenCalledWith(file);
    expect(room().photo).toBe(PHOTO);

    await clickLabel('Compare photo');
    expect(container.querySelector('[data-testid="photo-overlay"]')).not.toBeNull();

    samplePhotoColours.mockResolvedValue({ wall: '#e7c6b5', floor: '#6b4a32' });
    await clickLabel('Use its colours');
    await flush();
    expect(room().materials.walls).toEqual({ material: 'paint_matte', tint: '#e7c6b5' });
    expect(room().materials.floor.material).toBe('walnut_plank');

    interior3dAPI.analyzePhoto.mockResolvedValue({ data: {
      room_type: 'bedroom', width_m: 4, length_m: 3.6, height_m: 2.6, wall_color: '#dfe5dc', floor: 'carpet',
      furniture: [{ kind: 'bed_double', count: 1 }, { kind: 'wardrobe', count: 1 }], style: 'Calm', summary: 'A calm bedroom.',
    } });
    await clickLabel('Read with AI');
    await flush();
    expect(interior3dAPI.analyzePhoto).toHaveBeenCalledWith({ image: PHOTO, room_type: 'living' });
    expect(container.querySelector('[data-testid="photo-analysis"]').textContent).toContain('A calm bedroom.');
    await clickLabel('Apply to this room');
    expect(room().type).toBe('bedroom');
    expect(room().params).toMatchObject({ width: 4, length: 3.6, height: 2.6 });
    expect(room().furniture.map((p) => p.item).sort()).toEqual(['bed_double', 'wardrobe']);
    expect(room().photo).toBe(PHOTO);
  });

  test('photo AI errors (e.g. no API key) are shown and the photo is kept', async () => {
    await mount();
    await click(tab('Room'));
    compressPhoto.mockResolvedValue(PHOTO);
    const fileInput = input('Upload a room photo');
    Object.defineProperty(fileInput, 'files', { value: [new File(['x'], 'r.jpg', { type: 'image/jpeg' })], configurable: true });
    await act(async () => { fileInput.dispatchEvent(new Event('change', { bubbles: true })); });
    await flush();
    interior3dAPI.analyzePhoto.mockRejectedValue({ response: { status: 503, data: { error: 'AI photo analysis is not set up on the server.' } } });
    await clickLabel('Read with AI');
    await flush();
    expect(toast.error).toHaveBeenCalledWith('AI photo analysis is not set up on the server.');
    expect(room().photo).toBe(PHOTO);

    compressPhoto.mockRejectedValue(new Error('That image is too large (max 15 MB).'));
    Object.defineProperty(fileInput, 'files', { value: [new File(['x'], 'big.jpg', { type: 'image/jpeg' })], configurable: true });
    await act(async () => { fileInput.dispatchEvent(new Event('change', { bubbles: true })); });
    await flush();
    expect(toast.error).toHaveBeenCalledWith('That image is too large (max 15 MB).');
  });

  test('estimate covers every room and offers a CSV quote', async () => {
    await mount();
    await clickLabel('Add Bathroom');
    await clickLabel('Estimate');
    expect(text()).toContain('All rooms');
    const total = container.querySelector('[data-testid="home-total"]').textContent;
    expect(total).toMatch(/^\$[\d,]+$/);
    expect(text()).toContain(getFurniture('bathtub').name);
    expect(btn('Download quote (CSV)')).toBeDefined();
  });

  test('saved designs dialog lists, opens and deletes', async () => {
    interior3dAPI.list.mockResolvedValue({ data: { results: [{ id: 3, name: 'Old flat', thumbnail: '', room_count: 2, updated_at: '2026-05-01T00:00:00Z' }] } });
    interior3dAPI.delete.mockResolvedValue({});
    await mount();
    await clickLabel('My designs');
    await flush();
    expect(container.querySelector('[role="dialog"]').getAttribute('aria-label')).toBe('Saved interior designs');
    expect(text()).toContain('2 rooms');
    await clickLabel('Delete Old flat');
    expect(interior3dAPI.delete).toHaveBeenCalledWith(3);
    expect(text()).toContain('Nothing saved yet');
  });

  test('without WebGL the planner still works and explains why there is no 3D', async () => {
    isWebGLAvailable.mockReturnValue(false);
    await mount();
    expect(container.querySelector('[data-testid="scene"]')).toBeNull();
    expect(text()).toContain('The 3D view can’t start');
    await click(tab('Furniture'));
    await clickLabel('Add Desk');
    expect(text()).toContain('Desk');
  });
});

describe('Houzz-style workspaces', () => {
  const workspace = (label) => Array.from(container.querySelectorAll('[role="tab"]')).find((b) => b.textContent.includes(label));
  const total = () => container.querySelector('[data-testid="design-total"]').textContent;
  const dollars = (s) => Number(s.replace(/[^0-9.]/g, ''));
  const C = 1.1;                                     // new designs carry a 10 % contingency
  const near = (got, want) => expect(Math.abs(got - want)).toBeLessThanOrEqual(1);

  test('selections: every line has a price; leaving one out, declining and custom items change the estimated price', async () => {
    await mount();
    await click(workspace('Selections'));
    expect(container.querySelector('[data-testid="selections-view"]')).not.toBeNull();
    const sofaRow = () => container.querySelector(`[data-testid="line-fur:${room().id}:sofa_3"]`);
    expect(sofaRow().textContent).toContain('3-seater sofa');
    const before = dollars(total());

    await click(input('Include 3-seater sofa'));
    near(dollars(total()), before - 1450 * C);
    await click(input('Include 3-seater sofa'));
    expect(dollars(total())).toBe(before);

    await setInput(input('Status of Coffee table'), 'declined');
    near(dollars(total()), before - 380 * C);
    expect(input('Include Coffee table').disabled).toBe(true);

    await clickLabel('Custom item');
    await setInput(input('Custom item name'), 'Bespoke shelving');
    await setInput(input('Custom item quantity'), '2');
    await setInput(input('Custom item price'), '850');
    await act(async () => { container.querySelector('[data-testid="custom-item-form"]').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); });
    expect(text()).toContain('Bespoke shelving');
    near(dollars(total()), before + (1700 - 380) * C);

    // a catalogue price typed here becomes the design's own price for that item everywhere
    const price = input('Unit price of 3-seater sofa');
    await setInput(price, '1200');
    await act(async () => { price.dispatchEvent(new FocusEvent('blur', { bubbles: false })); price.dispatchEvent(new FocusEvent('focusout', { bubbles: true })); });
    near(dollars(total()), before + (1700 - 380 - 250) * C);

    interior3dAPI.create.mockResolvedValue({ data: { id: 8, thumbnail: '' } });
    await clickLabel('Save');
    const payload = interior3dAPI.create.mock.calls[0][0];
    expect(payload.price_overrides).toEqual({ sofa_3: 1200 });
    expect(payload.board.selections[`mat:${room().id}:floor`]).toBeUndefined();
    expect(Object.values(payload.board.selections).map((x) => x.status)).toContain('declined');
    expect(payload.board.custom_items[0]).toMatchObject({ name: 'Bespoke shelving', qty: 2, unit_price: 850 });
    expect(payload.rooms[0].links).toBeUndefined();
  });

  test('a new room lands next to the last one with a door; the plan and the whole-home 3D view show both', async () => {
    await mount();
    await clickLabel('Add Kitchen');
    await click(workspace('Floor plan'));
    expect(container.querySelector('[data-testid="floor-plan-editor"]')).not.toBeNull();
    expect(container.querySelectorAll('[data-testid^="plan-room-"]')).toHaveLength(2);
    expect(container.querySelectorAll('[data-testid^="plan-door-"]').length).toBeGreaterThanOrEqual(1);
    await click(tab('Home'));
    expect(text()).toContain('1 door between rooms');

    await click(workspace('3D design'));
    await clickLabel('Whole home');
    expect(global.__scene.scope).toBe('home');
    expect(global.__scene.rooms).toHaveLength(2);
    expect(global.__scene.rooms.every((r) => r.links)).toBe(true);
    const doors = global.__scene.rooms.flatMap((r) => r.links.doors);
    expect(doors).toHaveLength(2);                           // one doorway, seen from both rooms
    expect(doors.filter((d) => d.leaf)).toHaveLength(1);

    interior3dAPI.create.mockResolvedValue({ data: { id: 9 } });
    await clickLabel('Save');
    const payload = interior3dAPI.create.mock.calls[0][0];
    expect(payload.connections).toHaveLength(1);
    expect(payload.rooms[1].plan.x).toBeGreaterThan(payload.rooms[0].params.width);
  });

  test('floor plan: connect two rooms, edit the door, remove it', async () => {
    await mount();
    await clickLabel('Add Bedroom');
    await clickLabel('Add Bathroom');
    await click(workspace('Floor plan'));
    const ids = Array.from(container.querySelectorAll('[data-testid^="plan-room-"]')).map((g) => g.getAttribute('data-testid').replace('plan-room-', ''));
    const doorsBefore = container.querySelectorAll('[data-testid^="plan-door-"]').length;
    // living and bathroom are not side by side, so they cannot be connected
    await clickLabel('Connect rooms');
    await click(container.querySelector(`[aria-label="Room Living room"]`));
    await click(container.querySelector(`[aria-label="Room Bathroom"]`));
    expect(toast.error).toHaveBeenCalledWith(expect.stringMatching(/must share a wall/));
    expect(container.querySelectorAll('[data-testid^="plan-door-"]')).toHaveLength(doorsBefore);
    expect(ids).toHaveLength(3);

    const door = container.querySelector('[aria-label="Edit door"]');
    await click(door);
    expect(text()).toContain('Living room ↔ Bedroom');
    await clickLabel('Remove door');
    expect(container.querySelectorAll('[aria-label="Edit door"]')).toHaveLength(1);
    await click(workspace('3D design'));
    await clickLabel('Whole home');
    expect(global.__scene.rooms.flatMap((r) => r.links.doors)).toHaveLength(2);
  });

  test('estimate & proposal: settings, live proposal and a client link (saving first)', async () => {
    await mount();
    await click(workspace('Estimate & proposal'));
    expect(container.querySelector('[data-testid="proposal-document"]')).not.toBeNull();
    const before = container.querySelector('[data-testid="proposal-totals"]').textContent;
    await setInput(input('Markup'), '20');
    expect(container.querySelector('[data-testid="proposal-totals"]').textContent).not.toBe(before);
    expect(container.querySelector('[data-testid="proposal-totals"]').textContent).toContain('Design & management (20%)');
    await clickLabel('Add');
    expect(input('Labour description').value).toBe('Installation');

    interior3dAPI.create.mockResolvedValue({ data: { id: 12, thumbnail: 'data:image/jpeg;base64,AAAA' } });
    interior3dAPI.share.mockResolvedValue({ data: { share_token: 'tok123', approval: {} } });
    await clickLabel('Create client link');
    await flush();
    expect(interior3dAPI.create).toHaveBeenCalled();
    expect(interior3dAPI.create.mock.calls[0][0].board.estimate).toMatchObject({ markup_pct: 20, labour: [expect.objectContaining({ name: 'Installation' })] });
    expect(interior3dAPI.share).toHaveBeenCalledWith(12);
    expect(input('Proposal link').value).toBe(`${window.location.origin}/proposal/tok123`);
  });

  test('a design the client approved shows it, and flags price changes since', async () => {
    interior3dAPI.get.mockResolvedValue({ data: {
      id: 5, name: 'Signed home', rooms: [{ id: 'r1', name: 'Living', type: 'living', furniture: [] }], connections: [],
      board: { estimate: { markup_pct: 10 } }, share_token: 'abc', approval: { status: 'approved', name: 'Ana', total: 1, at: '2026-10-01T10:00:00Z' },
    } });
    await mount('/room-designer/5');
    expect(text()).toContain('Client approved');
    await click(workspace('Estimate & proposal'));
    const banner = container.querySelector('[data-testid="approval-banner"]');
    expect(banner.textContent).toContain('Approved by Ana');
    expect(banner.textContent).toContain('Total changed since then');
    expect(input('Proposal link').value).toContain('/proposal/abc');
    interior3dAPI.share.mockResolvedValue({ data: { share_token: 'abc', approval: {} } });
    await clickLabel('Ask for a new approval');
    expect(interior3dAPI.share).toHaveBeenCalledWith(5, { reset_approval: true });
    expect(text()).not.toContain('Client approved');
  });

  test('mood board: palette from the design, notes and inspiration images', async () => {
    await mount();
    await click(workspace('Mood board'));
    expect(container.querySelector('[data-testid="moodboard-view"]')).not.toBeNull();
    expect(text()).toContain('Oak planks');
    expect(text()).toContain('3-seater sofa');
    expect(container.querySelectorAll('[aria-label^="Remove colour"]').length).toBeGreaterThan(2);
    compressPhoto.mockResolvedValue(PHOTO);
    const files = input('Add inspiration images');
    Object.defineProperty(files, 'files', { value: [new File(['x'], 'a.jpg', { type: 'image/jpeg' })], configurable: true });
    await act(async () => { files.dispatchEvent(new Event('change', { bubbles: true })); });
    await flush();
    expect(container.querySelector('[alt="Inspiration 1"]')).not.toBeNull();
  });
});

describe('benchmark features', () => {
  const workspace = (label) => Array.from(container.querySelectorAll('[role="tab"]')).find((b) => b.textContent.includes(label));
  const key = async (k, opts = {}) => { await act(async () => { window.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, ...opts })); }); };
  const wait = (ms) => act(async () => { await new Promise((r) => setTimeout(r, ms)); });

  test('undo and redo every change, with buttons and Ctrl/⌘ Z', async () => {
    await mount();
    expect(btn('Undo').disabled).toBe(true);
    await click(tab('Surfaces'));
    await click(surfaceButton('Floor'));
    await clickLabel('Herringbone parquet');
    await wait(500);                                    // let the change close as its own step
    await clickLabel('Walnut planks');
    expect(room().materials.floor.material).toBe('walnut_plank');
    await clickLabel('Undo');
    expect(room().materials.floor.material).toBe('herringbone_oak');
    await key('z', { ctrlKey: true });
    expect(room().materials.floor.material).toBe('oak_plank');
    expect(btn('Undo').disabled).toBe(true);
    await key('z', { ctrlKey: true, shiftKey: true });
    expect(room().materials.floor.material).toBe('herringbone_oak');
    await clickLabel('Redo');
    expect(room().materials.floor.material).toBe('walnut_plank');

    const before = room().furniture.length;
    await click(tab('Furniture'));
    await clickLabel('Add Bookcase');
    expect(room().furniture).toHaveLength(before + 1);
    await key('z', { metaKey: true });
    expect(room().furniture).toHaveLength(before);
  });

  test('loading a design starts a fresh history', async () => {
    interior3dAPI.get.mockResolvedValue({ data: { id: 3, name: 'Loaded', rooms: [{ id: 'r1', name: 'Living', type: 'living', furniture: [] }], connections: [] } });
    await mount('/room-designer/3');
    expect(btn('Undo').disabled).toBe(true);
  });

  test('design review flags problems and selects the piece involved', async () => {
    await mount();
    await clickLabel('Review');
    expect(container.querySelector('[data-testid="review-panel"]').textContent).toContain('passes every check');
    // push the sofa into the doorway
    const sofa = room().furniture.find((p) => p.item === 'sofa_3');
    await act(async () => { global.__scene.onMoveItem(sofa.uid, 0, 99); });
    const err = container.querySelector('[data-testid="issue-error"]');
    expect(err.textContent).toContain('3-seater sofa blocks a door');
    expect(container.querySelector('[data-testid="review-chip"]').textContent).toMatch(/to check in this room/);
    await click(err);
    expect(global.__scene.selected).toEqual({ kind: 'item', uid: sofa.uid });
  });

  test('a client budget shows what is left, and flags going over', async () => {
    await mount();
    await click(workspace('Selections'));
    expect(container.querySelector('[data-testid="budget-bar"]').textContent).toContain('Set the client’s budget');
    await setInput(input('Client budget'), '100000');
    expect(container.querySelector('[data-testid="budget-status"]').textContent).toMatch(/left · \d+% used/);
    await setInput(input('Client budget'), '1000');
    expect(container.querySelector('[data-testid="budget-status"]').textContent).toMatch(/over budget/);
    expect(text()).toContain('over budget');
    interior3dAPI.create.mockResolvedValue({ data: { id: 4 } });
    await clickLabel('Save');
    expect(interior3dAPI.create.mock.calls[0][0].board.estimate.budget).toBe(1000);
  });

  test('the floor plan shows furniture to scale and lets you select it', async () => {
    await mount();
    await click(workspace('Floor plan'));
    const pieces = container.querySelectorAll('[data-testid^="plan-item-"]');
    expect(pieces).toHaveLength(room().furniture.length);
    expect(text()).toMatch(/5\.50 m/);                     // dimension line of the selected room
    const sofa = room().furniture.find((p) => p.item === 'sofa_3');
    await act(async () => { container.querySelector(`[data-testid="plan-item-${sofa.uid}"]`).dispatchEvent(new MouseEvent('pointerdown', { bubbles: true })); });
    await click(workspace('3D design'));
    expect(global.__scene.selected).toEqual({ kind: 'item', uid: sofa.uid });
  });

  test('walk-in view turns on keyboard walking; Done turns it off', async () => {
    await mount();
    expect(global.__scene.walk).toBe(false);
    await clickLabel('Walk-in view');
    expect(global.__scene.walk).toBe(true);
    expect(container.querySelector('[data-testid="walk-hint"]').textContent).toContain('W A S D');
    await clickLabel('Done');
    expect(global.__scene.walk).toBe(false);
  });

  test('add the current view to the mood board and the proposal', async () => {
    await mount();
    await clickLabel('Add view to proposal');
    await click(workspace('Mood board'));
    expect(container.querySelector('[alt="Inspiration 1"]').getAttribute('src')).toBe('data:image/jpeg;base64,AAAA');
    await click(workspace('Estimate & proposal'));
    expect(container.querySelector('[data-testid="proposal-document"] img[src="data:image/jpeg;base64,AAAA"]')).not.toBeNull();
  });

  test('save as option: a copy to compare with the client', async () => {
    await mount();
    await setInput(input('Design name'), 'Elm flat');
    interior3dAPI.create.mockResolvedValue({ data: { id: 50, name: 'Elm flat — option B' } });
    interior3dAPI.get.mockResolvedValue({ data: { id: 50, name: 'Elm flat — option B', rooms: [{ id: 'r1', name: 'Living', type: 'living', furniture: [] }] } });
    await clickLabel('Save as option');
    await flush();
    expect(interior3dAPI.create.mock.calls[0][0].name).toBe('Elm flat — option B');
    expect(where).toBe('/room-designer/50');
    expect(input('Design name').value).toBe('Elm flat — option B');
  });
});
