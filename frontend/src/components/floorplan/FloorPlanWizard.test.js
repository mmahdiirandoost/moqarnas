import React from 'react';
import { createRoot } from 'react-dom/client';
import { act } from 'react-dom/test-utils';
import { MemoryRouter } from 'react-router-dom';
import FloorPlanWizard from './FloorPlanWizard';
import { floorPlanAPI } from '../../services/api';
import toast from 'react-hot-toast';

jest.mock('react-hot-toast', () => ({
  __esModule: true,
  default: { success: jest.fn(), error: jest.fn() },
}));

jest.mock('../../services/api', () => ({
  floorPlanAPI: {
    list: jest.fn(),
    get: jest.fn(),
    create: jest.fn(),
    analyze: jest.fn(),
    generate: jest.fn(),
    delete: jest.fn(),
  },
}));

global.IS_REACT_ACT_ENVIRONMENT = true;

const ANALYZED = {
  id: 7,
  name: 'Flat',
  status: 'analyzed',
  image_url: 'http://localhost:8000/media/floor_plans/1/a.png',
  analysis: {
    readable: true,
    summary: 'A small two-room flat',
    overall: { width_m: 10, length_m: 6, total_area_m2: 60, scale_confidence: 'medium' },
    rooms: [
      { id: 'r1', name: 'Living', type: 'living', x: 0, y: 0, w: 6, h: 6, area_m2: 36 },
      { id: 'r2', name: 'Bedroom', type: 'bedroom', x: 6, y: 0, w: 4, h: 6, area_m2: 24 },
    ],
    openings: [{ kind: 'door', x: 6, y: 1, length: 0.9, orientation: 'vertical' }],
    issues: ['Bedroom is dark'],
    fixed_elements: [],
    validation_warnings: [],
  },
  result: {},
  tokens_used: 1500,
};

const GENERATED = {
  ...ANALYZED,
  status: 'generated',
  tokens_used: 6000,
  result: {
    title: 'Open living',
    concept: 'Open the living room.',
    estimated_cost_range: '$10k – $15k',
    plan: {
      width_m: 10, length_m: 6, total_area_m2: 60,
      rooms: [
        { id: 'n1', name: 'Open Living', type: 'living', x: 0, y: 0, w: 7, h: 6, area_m2: 42 },
        { id: 'n2', name: 'Bedroom', type: 'bedroom', x: 7, y: 0, w: 3, h: 6, area_m2: 18 },
      ],
      openings: [],
    },
    furniture: [{ room_id: 'n1', name: 'Sofa', x: 1, y: 1, w: 2, h: 1 }],
    changes: [{ title: 'Removed wall', detail: 'Merged two rooms', reason: 'More light' }],
    circulation: 'Flows well',
    structural_notes: [],
    warnings: ['Verify the wall'],
    validation_warnings: [],
  },
};

let container;
let root;

const flush = () => act(async () => { await new Promise((r) => setTimeout(r, 0)); });
const text = () => container.textContent;
const buttonByText = (t) => Array.from(container.querySelectorAll('button')).find((b) => b.textContent.includes(t));

async function chooseFile() {
  const input = container.querySelector('input[type="file"]');
  const file = new File(['x'], 'plan.png', { type: 'image/png' });
  Object.defineProperty(input, 'files', { value: [file], configurable: true });
  await act(async () => { input.dispatchEvent(new Event('change', { bubbles: true })); });
  return file;
}

async function typeInto(el, value) {
  const proto = el.tagName === 'TEXTAREA' ? window.HTMLTextAreaElement.prototype : window.HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, value);
  await act(async () => { el.dispatchEvent(new Event('input', { bubbles: true })); });
}

beforeEach(async () => {
  jest.clearAllMocks();
  global.URL.createObjectURL = jest.fn(() => 'blob:preview');
  global.URL.revokeObjectURL = jest.fn();
  floorPlanAPI.list.mockResolvedValue({ data: [] });
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => { root.render(<MemoryRouter><FloorPlanWizard /></MemoryRouter>); });
  await flush();
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

test('starts on step 1 with the upload zone and no analyze button yet', () => {
  expect(text()).toContain('Upload your current floor plan');
  expect(text()).toContain('Drop your floor plan here');
  expect(buttonByText('Upload & analyze plan')).toBeUndefined();
});

test('rejects non-image files', async () => {
  const input = container.querySelector('input[type="file"]');
  const file = new File(['x'], 'notes.txt', { type: 'text/plain' });
  Object.defineProperty(input, 'files', { value: [file], configurable: true });
  await act(async () => { input.dispatchEvent(new Event('change', { bubbles: true })); });
  expect(toast.error).toHaveBeenCalled();
  expect(buttonByText('Upload & analyze plan')).toBeUndefined();
});

test('shows the server error and stays on step 1 when the plan cannot be read', async () => {
  floorPlanAPI.create.mockRejectedValue({ response: { data: { error: 'This does not look like a floor plan.' } } });
  await chooseFile();
  await act(async () => { buttonByText('Upload & analyze plan').click(); });
  await flush();
  expect(text()).toContain('This does not look like a floor plan.');
  expect(text()).toContain('Upload your current floor plan');
});

test('full flow: upload -> analyze -> describe -> generate new plan', async () => {
  floorPlanAPI.create.mockResolvedValue({ data: ANALYZED });
  floorPlanAPI.generate.mockResolvedValue({ data: GENERATED });

  // STEP 1
  const file = await chooseFile();
  expect(text()).toContain('plan.png');
  await act(async () => { buttonByText('Upload & analyze plan').click(); });
  await flush();

  expect(floorPlanAPI.create).toHaveBeenCalledTimes(1);
  const sentForm = floorPlanAPI.create.mock.calls[0][0];
  expect(sentForm.get('image')).toBe(file);
  expect(sentForm.get('name')).toBe('plan');

  // moved to STEP 2 and shows what Claude read
  expect(text()).toContain('Step 2');
  expect(text()).toContain('Step 1 complete');
  expect(text()).toContain('A small two-room flat');
  expect(text()).toContain('Bedroom is dark');
  expect(container.querySelectorAll('svg[aria-label="Floor plan"]').length).toBe(1);

  // too-short description is rejected client-side
  await typeInto(container.querySelector('textarea'), 'hi');
  await act(async () => { buttonByText('Generate new plan').click(); });
  expect(floorPlanAPI.generate).not.toHaveBeenCalled();
  expect(toast.error).toHaveBeenCalled();

  // proper description -> generate
  await typeInto(container.querySelector('textarea'), 'Open up the living room and enlarge the bedroom');
  await act(async () => { buttonByText('Generate new plan').click(); });
  await flush();

  expect(floorPlanAPI.generate).toHaveBeenCalledTimes(1);
  const [id, body] = floorPlanAPI.generate.mock.calls[0];
  expect(id).toBe(7);
  expect(body.description).toBe('Open up the living room and enlarge the bedroom');
  expect(body.keep_structure).toBe(true);

  // result: before & after plans, changes, cost, downloads
  expect(text()).toContain('New plan ready');
  expect(text()).toContain('Open living');
  expect(text()).toContain('Removed wall');
  expect(text()).toContain('$10k – $15k');
  expect(text()).toContain('Verify the wall');
  expect(container.querySelectorAll('svg[aria-label="Floor plan"]').length).toBe(2);
  expect(buttonByText('SVG')).toBeDefined();
  expect(buttonByText('PNG')).toBeDefined();
  expect(buttonByText('Regenerate new plan')).toBeDefined();
});

test('"Change" returns to step 1 for a new upload', async () => {
  floorPlanAPI.create.mockResolvedValue({ data: ANALYZED });
  await chooseFile();
  await act(async () => { buttonByText('Upload & analyze plan').click(); });
  await flush();
  expect(text()).toContain('Step 1 complete');

  await act(async () => { buttonByText('Change').click(); });
  expect(text()).toContain('Drop your floor plan here');
});

test('opens a previous floor plan from history straight into step 2', async () => {
  floorPlanAPI.list.mockResolvedValue({
    data: [{ id: 7, name: 'Flat', image_url: null, status: 'generated', room_count: 2, created_at: '2026-01-01T00:00:00Z' }],
  });
  floorPlanAPI.get.mockResolvedValue({ data: GENERATED });
  act(() => root.unmount());
  root = createRoot(container);
  await act(async () => { root.render(<MemoryRouter><FloorPlanWizard /></MemoryRouter>); });
  await flush();

  expect(text()).toContain('Your previous floor plans');
  await act(async () => { buttonByText('Flat').click(); });
  await flush();
  expect(floorPlanAPI.get).toHaveBeenCalledWith(7);
  expect(text()).toContain('New plan ready');
});
