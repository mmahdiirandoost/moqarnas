import React from 'react';
import { createRoot } from 'react-dom/client';
import { act } from 'react-dom/test-utils';
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom';
import toast from 'react-hot-toast';
import ExteriorDesigner3D from './ExteriorDesigner3D';
import { exterior3dAPI } from '../services/api';
import { isWebGLAvailable } from '../components/exterior3d/webgl';
import { SURFACES } from '../components/exterior3d/catalog';
import { compressPhoto } from '../components/interior3d/photo';

// the real 3D canvas needs WebGL; the page logic is what is tested here
jest.mock('../components/exterior3d/Scene', () => {
  const React = require('react');
  return {
    __esModule: true,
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
  exterior3dAPI: { list: jest.fn(), get: jest.fn(), create: jest.fn(), update: jest.fn(), delete: jest.fn(), share: jest.fn(), unshare: jest.fn(), analyzePhoto: jest.fn() },
}));
jest.mock('../components/interior3d/photo', () => ({ compressPhoto: jest.fn(), samplePhotoColours: jest.fn(), MAX_PHOTO_CHARS: 350000 }));

global.IS_REACT_ACT_ENVIRONMENT = true;

let container; let root; let where;
function Probe() { where = useLocation().pathname; return null; }

const flush = () => act(async () => { await new Promise((r) => setTimeout(r, 0)); });
const text = () => container.textContent.replace(/\s+/g, ' ');
const btn = (label) => Array.from(container.querySelectorAll('button')).find((b) => b.textContent.trim() === label || b.getAttribute('aria-label') === label);
const click = async (el) => { await act(async () => { el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true })); }); };
const clickLabel = async (label) => { const b = btn(label); expect(b).toBeDefined(); await click(b); };
const range = async (label, value) => {
  const el = container.querySelector(`input[aria-label="${label}"]`);
  Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set.call(el, String(value));
  await act(async () => { el.dispatchEvent(new Event('input', { bubbles: true })); });
};
const type = async (el, value) => {
  Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set.call(el, value);
  await act(async () => { el.dispatchEvent(new Event('input', { bubbles: true })); });
};
const surfaceButton = (label) => Array.from(container.querySelectorAll('aside button[aria-pressed]')).find((b) => b.textContent.startsWith(label));

async function mount(path = '/exterior-designer') {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => {
    root.render(
      <MemoryRouter initialEntries={[path]}>
        <Probe />
        <Routes>
          <Route path="/exterior-designer" element={<ExteriorDesigner3D />} />
          <Route path="/exterior-designer/:id" element={<ExteriorDesigner3D />} />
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
  exterior3dAPI.list.mockResolvedValue({ data: { results: [] } });
  window.confirm = jest.fn(() => true);
});
afterEach(() => { act(() => root.unmount()); container.remove(); });

describe('exterior designer page', () => {
  test('opens with the default farmhouse, every surface listed, nothing selected', async () => {
    await mount();
    expect(container.querySelector('[data-testid="scene"]')).not.toBeNull();
    expect(global.__scene.params.roofType).toBe('gable');
    expect(global.__scene.materials.walls.material).toBe('board_batten');
    expect(global.__scene.selected).toBeNull();
    SURFACES.forEach((s) => expect(surfaceButton(s.label)).toBeDefined());
    expect(text()).toContain('Click any part of the house');
  });

  test('picking a surface lists only the materials allowed on it', async () => {
    await mount();
    await click(surfaceButton('Roof'));
    expect(global.__scene.selected).toBe('roof');
    ['Standing-seam metal', 'Clay barrel tile', 'Asphalt shingles', 'Natural slate'].forEach((n) => expect(btn(n)).toBeDefined());
    expect(btn('Red brick')).toBeUndefined();
    await click(surfaceButton('Glass') || surfaceButton('Windows'));
    ['Clear glass', 'Frosted glass'].forEach((n) => expect(btn(n)).toBeDefined());
    expect(btn('Clay barrel tile')).toBeUndefined();
  });

  test('assigning a material changes that surface only and marks the design unsaved', async () => {
    await mount();
    const before = global.__scene.materials;
    await click(surfaceButton('Roof'));
    await clickLabel('Clay barrel tile');
    expect(global.__scene.materials.roof.material).toBe('tile_clay');
    expect(global.__scene.materials.walls).toEqual(before.walls);
    expect(text()).toContain('unsaved');
    expect(surfaceButton('Roof').textContent).toContain('Clay barrel tile');
  });

  test('colour tinting: palette for paintable materials, cleared when switching to a natural one', async () => {
    await mount();
    await click(surfaceButton('Walls'));
    await clickLabel('Colour #1f3a5f');
    expect(global.__scene.materials.walls).toEqual({ material: 'board_batten', tint: '#1f3a5f' });
    await clickLabel('Lap siding');                                       // still paintable -> tint kept
    expect(global.__scene.materials.walls).toEqual({ material: 'clapboard', tint: '#1f3a5f' });
    await clickLabel('Back to the original colour');
    expect(global.__scene.materials.walls.tint).toBe('');
    await clickLabel('Colour #a0522d');
    await clickLabel('Red brick');                                        // natural material -> no tint, no palette
    expect(global.__scene.materials.walls).toEqual({ material: 'brick_red', tint: '' });
    expect(btn('Colour #a0522d')).toBeUndefined();
  });

  test('clicking a part in the 3D view selects that surface', async () => {
    await mount();
    await act(async () => { global.__scene.onSelect('door'); });
    expect(global.__scene.selected).toBe('door');
    expect(text()).toContain('Front door');
    expect(btn('Solid timber door')).toBeDefined();
    await act(async () => { global.__scene.onSelect(null); });
    expect(global.__scene.selected).toBeNull();
  });

  test('house options update the model, and surfaces that no longer exist disappear', async () => {
    await mount();
    await clickLabel('Surfaces');
    await click(surfaceButton('Garage door'));
    await clickLabel('House');
    await range('Width', 16);
    expect(global.__scene.params.width).toBe(16);
    await clickLabel('Flat');
    expect(global.__scene.params.roofType).toBe('flat');
    expect(container.querySelector('input[aria-label="Roof pitch"]').disabled).toBe(true);
    await clickLabel('None');                                             // garage off
    expect(global.__scene.params.garage).toBe('none');
    expect(global.__scene.selected).toBeNull();                           // the selected garage door vanished with it
    await clickLabel('Surfaces');
    ['Garage door', 'Driveway', 'Chimney'].forEach((l) => expect(surfaceButton(l)).toBeUndefined());
    expect(surfaceButton('Walls')).toBeDefined();
  });

  test('styles apply a complete design but keep the time of day', async () => {
    await mount();
    await range('Time of day', 17);
    await clickLabel('Styles');
    await clickLabel('Apply Brick colonial');
    expect(global.__scene.params.garage).toBe('right');
    expect(global.__scene.params.timeOfDay).toBe(17);
    expect(global.__scene.materials.walls.material).toBe('brick_red');
    expect(global.__scene.materials.door).toEqual({ material: 'door_panelled', tint: '#1f3a5f' });
  });

  test('cost estimate follows the materials', async () => {
    await mount();
    await clickLabel('Takeoff');
    const total = () => Number(container.querySelector('[data-testid="estimate-total"]').textContent.replace(/[^0-9]/g, ''));
    const base = total();
    expect(base).toBeGreaterThan(20000);
    await clickLabel('Materials');
    await click(surfaceButton('Roof'));
    await clickLabel('Natural slate');
    await clickLabel('Takeoff');
    expect(total()).toBeGreaterThan(base);
    expect(text()).toContain('Natural slate');
    expect(text()).toContain('order quantities include waste');
  });

  test('view buttons fly the camera and time of day moves the sun setting', async () => {
    await mount();
    const k = global.__scene.viewGoal.key;
    const corner = global.__scene.viewGoal.pos.slice();
    await clickLabel('Front view');
    expect(global.__scene.viewGoal.key).toBe(k + 1);
    expect(global.__scene.viewGoal.pos).not.toEqual(corner);
    await range('Time of day', 8.5);
    expect(global.__scene.params.timeOfDay).toBe(8.5);
    expect(text()).toContain('08:30');
  });
});

describe('saving and loading', () => {
  test('first save creates, second save updates, thumbnail is captured from the canvas', async () => {
    exterior3dAPI.create.mockResolvedValue({ data: { id: 9, name: 'Lake house' } });
    exterior3dAPI.update.mockResolvedValue({ data: { id: 9, name: 'Lake house' } });
    await mount();
    await type(container.querySelector('input[aria-label="Design name"]'), 'Lake house');
    await click(surfaceButton('Roof'));
    await clickLabel('Natural slate');
    await clickLabel('Save');
    await flush();
    expect(exterior3dAPI.create).toHaveBeenCalledTimes(1);
    const payload = exterior3dAPI.create.mock.calls[0][0];
    expect(payload.name).toBe('Lake house');
    expect(payload.params.roofType).toBe('gable');
    expect(payload.materials.roof.material).toBe('slate');
    expect(payload.thumbnail).toBe('data:image/jpeg;base64,AAAA');
    expect(global.__capture).toHaveBeenCalledWith(expect.objectContaining({ width: 360, type: 'image/jpeg' }));
    expect(where).toBe('/exterior-designer/9');
    expect(exterior3dAPI.get).not.toHaveBeenCalled();                    // already on screen — no refetch after saving
    expect(text()).not.toContain('unsaved');
    expect(toast.success).toHaveBeenCalled();

    await click(surfaceButton('Roof'));
    await clickLabel('Clay barrel tile');
    await clickLabel('Save');
    await flush();
    expect(exterior3dAPI.update).toHaveBeenCalledWith(9, expect.objectContaining({ name: 'Lake house' }));
    expect(exterior3dAPI.create).toHaveBeenCalledTimes(1);
  });

  test('server validation errors are shown to the user', async () => {
    exterior3dAPI.create.mockRejectedValue({ response: { data: { name: ['Please give the design a name.'] } } });
    await mount();
    await clickLabel('Save');
    await flush();
    expect(toast.error).toHaveBeenCalledWith('name: Please give the design a name.');
    expect(text()).toContain('Save');                                    // button is usable again
    exterior3dAPI.create.mockRejectedValue({});
    await clickLabel('Save'); await flush();
    expect(toast.error).toHaveBeenLastCalledWith('Could not reach the server.');
  });

  test('opens a saved design from the URL and repairs unknown materials', async () => {
    exterior3dAPI.get.mockResolvedValue({
      data: {
        id: 5, name: 'Old house',
        params: { width: 14, roofType: 'hip', garage: 'right' },
        materials: { walls: { material: 'brick_red', tint: '' }, roof: { material: 'brick_red', tint: '' }, door: { material: 'ghost', tint: '' } },
      },
    });
    await mount('/exterior-designer/5');
    expect(exterior3dAPI.get).toHaveBeenCalledWith('5');
    expect(container.querySelector('input[aria-label="Design name"]').value).toBe('Old house');
    expect(global.__scene.params.width).toBe(14);
    expect(global.__scene.params.roofType).toBe('hip');
    expect(global.__scene.params.floors).toBe(2);                         // missing values fall back to defaults
    expect(global.__scene.materials.walls.material).toBe('brick_red');
    expect(global.__scene.materials.roof.material).toBe('metal_seam');    // brick is not a roofing material -> default
    expect(global.__scene.materials.door.material).toBe('door_wood');     // unknown id -> default
    expect(text()).not.toContain('unsaved');
  });

  test('a design that cannot be opened sends the user back to a blank one', async () => {
    exterior3dAPI.get.mockRejectedValue({ response: { status: 404 } });
    await mount('/exterior-designer/404');
    await flush();
    expect(toast.error).toHaveBeenCalledWith('Could not open that design.');
    expect(where).toBe('/exterior-designer');
  });

  test('My designs lists, opens and deletes', async () => {
    exterior3dAPI.list.mockResolvedValue({ data: { results: [
      { id: 1, name: 'Beach house', thumbnail: '', updated_at: '2026-01-01T00:00:00Z' },
      { id: 2, name: 'City flat', thumbnail: 'data:image/jpeg;base64,AA', updated_at: '2026-02-01T00:00:00Z' },
    ] } });
    exterior3dAPI.delete.mockResolvedValue({});
    exterior3dAPI.get.mockResolvedValue({ data: { id: 2, name: 'City flat', params: { floors: 3 }, materials: {} } });
    await mount();
    await clickLabel('My designs');
    await flush();
    expect(container.querySelector('[role="dialog"]')).not.toBeNull();
    expect(text()).toContain('Beach house'); expect(text()).toContain('City flat');

    await clickLabel('Delete Beach house');
    await flush();
    expect(window.confirm).toHaveBeenCalled();
    expect(exterior3dAPI.delete).toHaveBeenCalledWith(1);
    expect(text()).not.toContain('Beach house');

    await clickLabel('Open City flat');
    await flush();
    expect(where).toBe('/exterior-designer/2');
    expect(global.__scene.params.floors).toBe(3);
    expect(container.querySelector('[role="dialog"]')).toBeNull();
  });

  test('New asks before discarding unsaved work', async () => {
    await mount();
    await click(surfaceButton('Roof'));
    await clickLabel('Natural slate');
    window.confirm = jest.fn(() => false);
    await clickLabel('New');
    expect(global.__scene.materials.roof.material).toBe('slate');         // kept
    window.confirm = jest.fn(() => true);
    await clickLabel('New');
    expect(global.__scene.materials.roof.material).toBe('metal_seam');    // reset
    expect(text()).not.toContain('unsaved');
  });

  test('downloading an image captures the canvas', async () => {
    await mount();
    const clicks = jest.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function () { global.__downloaded = this.download; });
    await clickLabel('Image');
    expect(global.__capture).toHaveBeenCalledWith({ type: 'image/png' });
    expect(global.__downloaded).toBe('my-exterior.png');
    clicks.mockRestore();
  });
});

describe('without WebGL', () => {
  test('shows a friendly message instead of a blank page; editing and estimate still work', async () => {
    isWebGLAvailable.mockReturnValue(false);
    await mount();
    expect(container.querySelector('[data-testid="scene"]')).toBeNull();
    expect(text()).toContain('3D view can’t start');
    expect(btn('Image').disabled).toBe(true);
    await click(surfaceButton('Roof'));
    await clickLabel('Natural slate');
    await clickLabel('Takeoff');
    expect(container.querySelector('[data-testid="estimate-total"]')).not.toBeNull();
  });
});

describe('exterior selections, estimate & proposal', () => {
  const workspace = (label) => Array.from(container.querySelectorAll('[role="tab"]')).find((b) => b.textContent.includes(label));
  test('every exterior surface is a priced selection; your price and the client link are saved', async () => {
    await mount();
    expect(Array.from(container.querySelectorAll('[role="tab"]')).map((t) => t.textContent)).not.toContain('Floor plan');
    await click(workspace('Selections'));
    expect(container.querySelector('[data-testid="line-ext:walls"]').textContent).toContain('Board & batten');
    const price = container.querySelector('[aria-label="Unit price of Walls"]');
    await type(price, '50');
    await act(async () => { price.dispatchEvent(new FocusEvent('focusout', { bubbles: true })); });
    await click(workspace('Estimate & proposal'));
    expect(container.querySelector('[data-testid="proposal-document"]').textContent).toContain('Exterior design proposal');
    exterior3dAPI.create.mockResolvedValue({ data: { id: 21 } });
    exterior3dAPI.share.mockResolvedValue({ data: { share_token: 'xt', approval: {} } });
    await clickLabel('Create client link');
    await flush();
    expect(exterior3dAPI.create.mock.calls[0][0].board.prices).toEqual({ board_batten: 50 });
    expect(exterior3dAPI.share).toHaveBeenCalledWith(21);
    expect(container.querySelector('[aria-label="Proposal link"]').value).toContain('/proposal/xt');
  });
});

describe('exterior benchmark features', () => {
  const total = () => Number(container.querySelector('[data-testid="design-total"]').textContent.replace(/[^0-9]/g, ''));
  const rightTab = (label) => Array.from(container.querySelectorAll('aside button')).find((b) => b.textContent.trim().startsWith(label));

  test('takeoff lists order quantities with waste and the roof accessories', async () => {
    await mount();
    await clickLabel('Takeoff');
    const panel = container.querySelector('[data-testid="takeoff-panel"]');
    expect(panel.textContent).toMatch(/% waste/);
    expect(panel.textContent).toMatch(/squares/);
    ['Gutters', 'Downspouts', 'Ridge & hip cap', 'Drip edge', 'Roof underlayment'].forEach((n) => expect(panel.textContent).toContain(n));
  });

  test('good / better / best: three prices; applying one changes the design (and can be undone)', async () => {
    await mount();
    await click(rightTab('Options'));
    const good = container.querySelector('[data-testid="package-good"]');
    const best = container.querySelector('[data-testid="package-best"]');
    const price = (el) => Number(el.querySelector('strong:last-of-type').textContent.replace(/[^0-9]/g, ''));
    expect(price(good)).toBeLessThan(total());
    expect(price(best)).toBeGreaterThan(total());
    const before = global.__scene.materials.roof.material;
    await clickLabel('Use Best');
    expect(global.__scene.materials.roof.material).not.toBe(before);
    await clickLabel('Undo');
    expect(global.__scene.materials.roof.material).toBe(before);
    const workspace = (label) => Array.from(container.querySelectorAll('[role="tab"]')).find((b) => b.textContent.includes(label));
    await click(workspace('Estimate & proposal'));
    expect(container.querySelector('[data-testid="proposal-options"]').textContent).toMatch(/Good.*Better.*Best/);
  });

  test('review flags roofing that does not suit the roof and opens that surface', async () => {
    await mount();
    expect(container.querySelector('[data-testid="ext-review-chip"]')).toBeNull();
    await click(surfaceButton('Roof'));
    await clickLabel('Asphalt shingles');
    await click(rightTab('House'));
    await click(btn('Flat'));
    expect(container.querySelector('[data-testid="ext-review-chip"]').textContent).toMatch(/1 to check/);
    await click(container.querySelector('[data-testid="ext-review-chip"]'));
    const err = container.querySelector('[data-testid="ext-issue-error"]');
    expect(err.textContent).toContain('Asphalt shingles on a roof that is too flat');
    await click(err);
    expect(global.__scene.selected).toBe('roof');
  });

  test('keep existing leaves a surface out of the estimate', async () => {
    await mount();
    const before = total();
    await click(surfaceButton('Roof'));
    await click(container.querySelector('input[type="checkbox"]'));        // first toggle in the material panel
    expect(total()).toBeLessThan(before);
    expect(surfaceButton('Roof').textContent).toContain('Keep existing');
    exterior3dAPI.create.mockResolvedValue({ data: { id: 31 } });
    await clickLabel('Save');
    expect(exterior3dAPI.create.mock.calls[0][0].board.selections['ext:roof']).toMatchObject({ include: false, note: 'Keep existing' });
  });

  test('house photo: upload, compare, read with AI and build the house from it; orientation is saved', async () => {
    await mount();
    await click(rightTab('House'));
    await click(btn('East'));
    expect(global.__scene.params.facing).toBe('E');
    compressPhoto.mockResolvedValue('data:image/jpeg;base64,/9j/HOUSE');
    const file = container.querySelector('[aria-label="Upload a house photo"]');
    Object.defineProperty(file, 'files', { value: [new File(['x'], 'house.jpg', { type: 'image/jpeg' })], configurable: true });
    await act(async () => { file.dispatchEvent(new Event('change', { bubbles: true })); });
    await flush();
    expect(container.querySelector('[alt="Your house today"]')).not.toBeNull();
    await clickLabel('Compare in 3D');
    expect(container.querySelector('[data-testid="house-photo-overlay"]')).not.toBeNull();
    exterior3dAPI.analyzePhoto.mockResolvedValue({ data: {
      floors: 1, roof_type: 'hip', roof_pitch: 24, width_m: 14, depth_m: 10, garage: 'none', porch: false, chimney: false,
      windows_per_floor: 4, wall: 'brick', wall_color: '#a3503a', roof: 'clay_tile', roof_color: '', trim_color: '#f4f2ee', summary: 'A brick bungalow.',
    } });
    await clickLabel('Read with AI');
    await flush();
    expect(exterior3dAPI.analyzePhoto).toHaveBeenCalledWith({ image: 'data:image/jpeg;base64,/9j/HOUSE' });
    expect(container.querySelector('[data-testid="house-analysis"]').textContent).toContain('A brick bungalow.');
    await clickLabel('Build the house from this');
    expect(global.__scene.params).toMatchObject({ floors: 1, roofType: 'hip', width: 14, garage: 'none', facing: 'E' });
    expect(global.__scene.materials.walls.material).toBe('brick_red');
    expect(global.__scene.materials.roof.material).toBe('tile_clay');
    exterior3dAPI.create.mockResolvedValue({ data: { id: 32 } });
    await clickLabel('Save');
    const payload = exterior3dAPI.create.mock.calls[0][0];
    expect(payload.photo).toBe('data:image/jpeg;base64,/9j/HOUSE');
    expect(payload.params.facing).toBe('E');
  });
});
