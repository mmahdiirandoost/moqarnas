import React from 'react';
import { createRoot } from 'react-dom/client';
import { act } from 'react-dom/test-utils';
import { MemoryRouter } from 'react-router-dom';
import { toggleStyle, svgSrc, priceRange, errorMessage, MAX_STYLES } from '../components/redesign/redesign';

const VARIATION = {
  style: 'Japandi', title: 'Quiet Oak', concept: 'Calm wood and linen.', changes: ['Swap the rug'],
  palette: [{ name: 'Rice', hex: '#efe9df', role: 'walls' }],
  materials: [{ surface: 'floor', material: 'white oak', finish: 'matte' }],
  shop_the_look: [{ name: 'Linen sofa', category: 'furniture', description: '', color: '#ccbbaa', price_low: 900, price_high: 1400 }],
  total_low: 900, total_high: 1400, svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 560"/>',
};

jest.mock('../services/api', () => ({
  __esModule: true,
  redesignAPI: { redesign: jest.fn() },
  aiDesignAPI: { history: jest.fn(() => Promise.resolve({ data: [] })), get: jest.fn() },
}));
jest.mock('react-hot-toast', () => {
  const t = jest.fn(); t.error = jest.fn(); t.success = jest.fn();
  return { __esModule: true, default: t };
});
const { redesignAPI, aiDesignAPI } = require('../services/api');
const RoomRedesign = require('./RoomRedesign').default;

global.IS_REACT_ACT_ENVIRONMENT = true;

describe('redesign helpers', () => {
  test('toggleStyle adds, removes and caps at MAX_STYLES', () => {
    let s = [];
    for (const x of ['A', 'B', 'C', 'D']) s = toggleStyle(s, x);
    expect(s).toHaveLength(MAX_STYLES);
    expect(toggleStyle(s, 'A')).toEqual(['B', 'C']);
  });
  test('svgSrc, priceRange and errorMessage', () => {
    expect(svgSrc('')).toBe('');
    expect(svgSrc('<svg/>')).toMatch(/^data:image\/svg\+xml;charset=utf-8,%3Csvg/);
    expect(priceRange(5, 5)).toBe('$5');
    expect(priceRange(900, 1400)).toBe('$900 – $1,400');
    expect(errorMessage({ response: { data: { error: 'Nope' } } })).toBe('Nope');
    expect(errorMessage({ response: { data: { styles: ['Too many'] } } })).toBe('Too many');
  });
});

describe('RoomRedesign page', () => {
  let container, root;
  beforeEach(() => {
    Element.prototype.scrollIntoView = jest.fn();
    aiDesignAPI.history.mockResolvedValue({ data: [] });
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });
  afterEach(() => { act(() => root.unmount()); container.remove(); });

  test('sends the chosen room and styles and shows the result', async () => {
    redesignAPI.redesign.mockResolvedValue({ data: { id: 1, variations: [VARIATION], tokens_used: 1 } });
    await act(async () => { root.render(<MemoryRouter><RoomRedesign /></MemoryRouter>); });
    const button = (label) => Array.from(container.querySelectorAll('button')).find((b) => b.textContent.includes(label));

    await act(async () => { button('Bedroom').click(); button('Coastal').click(); });
    await act(async () => { button('Generate 2 designs').click(); });
    await act(async () => { await new Promise((r) => setTimeout(r, 80)); });

    expect(redesignAPI.redesign).toHaveBeenCalledWith({ room_type: 'bedroom', styles: ['Japandi', 'Coastal'], idea: '', image: '' });
    const text = container.textContent;
    expect(text).toContain('Quiet Oak');
    expect(text).toContain('Shop the look');
    expect(text).toContain('$900 – $1,400');
    expect(container.querySelector('img[alt="Quiet Oak"]').getAttribute('src')).toMatch(/^data:image\/svg\+xml/);
  });
});
