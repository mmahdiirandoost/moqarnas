import React from 'react';
import { createRoot } from 'react-dom/client';
import { act } from 'react-dom/test-utils';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import ProposalPage, { proposalModel } from './ProposalPage';
import { proposalAPI } from '../services/api';

jest.mock('../services/api', () => ({ proposalAPI: { get: jest.fn(), respond: jest.fn() } }));
global.IS_REACT_ACT_ENVIRONMENT = true;

const INTERIOR = {
  kind: 'interior', name: 'Elm Street flat', updated_at: '2026-10-10T10:00:00Z', thumbnail: '',
  designer: { name: 'Dee Signer', email: 'dee@example.com' }, brief: { style: 'Japandi', summary: 'Warm, calm rooms.' },
  rooms: [{ id: 'r1', name: 'Living', type: 'living', params: { width: 5, length: 4 }, furniture: [{ uid: 'f1', item: 'sofa_3', x: 0, z: -1.5, rot: 0 }] }],
  connections: [], price_overrides: { sofa_3: 1000 },
  board: {
    selections: { 'mat:r1:ceiling': { include: false } },
    custom_items: [{ id: 'c1', room: 'r1', name: 'Bespoke shelving', qty: 1, unit: 'pc', unit_price: 900 }],
    estimate: { markup_pct: 0, contingency_pct: 0, tax_pct: 10, client: { name: 'Ana Client' }, terms: 'Pay on time.' },
  },
  approval: {},
};

let container; let root;
const text = () => container.textContent.replace(/\s+/g, ' ');
const btn = (label) => Array.from(container.querySelectorAll('button')).find((b) => b.textContent.trim() === label);
const setInput = async (el, v) => {
  Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set.call(el, v);
  await act(async () => { el.dispatchEvent(new Event('input', { bubbles: true })); });
};
async function mount() {
  container = document.createElement('div'); document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => {
    root.render(<MemoryRouter initialEntries={['/proposal/tok']}><Routes><Route path="/proposal/:token" element={<ProposalPage />} /></Routes></MemoryRouter>);
  });
  await act(async () => { await new Promise((r) => setTimeout(r, 0)); });
}
beforeEach(() => jest.clearAllMocks());
afterEach(() => { if (root) { act(() => root.unmount()); container.remove(); root = null; } });

test('the proposal model prices the design exactly like the designer sees it', () => {
  const { lines, totals } = proposalModel(INTERIOR);
  expect(lines.find((l) => l.key === 'fur:r1:sofa_3').unitPrice).toBe(1000);
  expect(lines.find((l) => l.key === 'mat:r1:ceiling').include).toBe(false);
  expect(lines.find((l) => l.key === 'custom:c1').group).toBe('Living');
  expect(totals.tax).toBeCloseTo(totals.subtotal * 0.1, 1);
  const ext = proposalModel({ kind: 'exterior', params: {}, materials: {}, board: { prices: { board_batten: 1 } } });
  expect(ext.lines.find((l) => l.key === 'ext:walls').unitPrice).toBe(1);
  expect(ext.options.map((o) => o.id)).toEqual(['good', 'better', 'best']);
  expect(ext.options[1].total).toBe(ext.totals.total);
  expect(proposalModel(INTERIOR).options).toEqual([]);
});

test('the client sees the proposal and approves it with their name', async () => {
  proposalAPI.get.mockResolvedValue({ data: INTERIOR });
  await mount();
  expect(proposalAPI.get).toHaveBeenCalledWith('tok');
  expect(text()).toContain('Elm Street flat');
  expect(text()).toContain('Prepared by Dee Signer');
  expect(text()).toContain('For Ana Client');
  expect(text()).toContain('Warm, calm rooms.');
  expect(text()).toContain('Bespoke shelving');
  expect(text()).toContain('Tax (10%)');
  expect(text()).toContain('Pay on time.');
  expect(text()).not.toContain('Ceiling');                          // left out by the designer

  const name = container.querySelector('[aria-label="Your full name"]');
  expect(name.value).toBe('Ana Client');
  await setInput(name, '');
  await act(async () => { btn('Approve proposal').click(); });
  expect(text()).toContain('Please type your full name');
  expect(proposalAPI.respond).not.toHaveBeenCalled();

  await setInput(name, 'Ana Client');
  proposalAPI.respond.mockResolvedValue({ data: { approval: { status: 'approved', name: 'Ana Client', at: '2026-10-11T10:00:00Z', total: 1 } } });
  await act(async () => { btn('Approve proposal').click(); });
  const [token, body] = proposalAPI.respond.mock.calls[0];
  expect(token).toBe('tok');
  expect(body).toMatchObject({ decision: 'approve', name: 'Ana Client' });
  expect(body.total).toBe(proposalModel(INTERIOR).totals.total);
  expect(text()).toContain('Thank you, Ana Client');
  expect(container.querySelector('[data-testid="proposal-approval"]').textContent).toContain('Approved by Ana Client');
});

test('an invalid link explains itself', async () => {
  proposalAPI.get.mockRejectedValue({ response: { status: 404, data: { error: 'This proposal link is not valid any more.' } } });
  await mount();
  expect(text()).toContain('Proposal not available');
  expect(text()).toContain('not valid any more');
});
