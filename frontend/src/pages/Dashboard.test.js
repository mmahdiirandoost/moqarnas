import React from 'react';
import { createRoot } from 'react-dom/client';
import { act } from 'react-dom/test-utils';
import { MemoryRouter } from 'react-router-dom';
import Dashboard from './Dashboard';
import useAuthStore from '../store/authStore';
import { projectsAPI, paymentsAPI, aiDesignAPI, exterior3dAPI, interior3dAPI } from '../services/api';

jest.mock('../services/api', () => ({
  projectsAPI: { list: jest.fn() },
  paymentsAPI: { list: jest.fn() },
  aiDesignAPI: { history: jest.fn() },
  exterior3dAPI: { list: jest.fn() },
  interior3dAPI: { list: jest.fn() },
}));
global.IS_REACT_ACT_ENVIRONMENT = true;

test('dashboard has a 3D Design Studio with both designers and the recent interiors and exteriors', async () => {
  // (Create React App resets mock implementations before every test, so they are set here)
  projectsAPI.list.mockResolvedValue({ data: { results: [] } });
  paymentsAPI.list.mockResolvedValue({ data: { results: [] } });
  aiDesignAPI.history.mockResolvedValue({ data: { results: [] } });
  exterior3dAPI.list.mockResolvedValue({ data: { results: [{ id: 3, name: 'Lake house', thumbnail: '', updated_at: '2026-03-01T00:00:00Z' }] } });
  interior3dAPI.list.mockResolvedValue({ data: { results: [{ id: 5, name: 'Loft flat', thumbnail: '', room_count: 3, updated_at: '2026-03-02T00:00:00Z' }] } });
  useAuthStore.setState({ user: { first_name: 'Ana', role: 'client' }, isAuthenticated: true, isLoading: false });
  const container = document.createElement('div'); document.body.appendChild(container);
  const root = createRoot(container);
  await act(async () => { root.render(<MemoryRouter><Dashboard /></MemoryRouter>); });
  await act(async () => { await new Promise((r) => setTimeout(r, 0)); });

  const studio = container.querySelector('[data-testid="three-d-studio"]');
  expect(studio).not.toBeNull();
  expect(studio.textContent).toContain('3D Interior Designer');
  expect(studio.textContent).toContain('3D Exterior Designer');
  const hrefs = Array.from(studio.querySelectorAll('a')).map((a) => a.getAttribute('href'));
  expect(hrefs).toEqual(expect.arrayContaining(['/room-designer', '/room-designer/5', '/exterior-designer', '/exterior-designer/3']));
  expect(studio.textContent).toContain('Lake house');
  expect(studio.textContent).toContain('Loft flat');
  expect(exterior3dAPI.list).toHaveBeenCalled();
  expect(interior3dAPI.list).toHaveBeenCalled();
  act(() => root.unmount()); container.remove();
});
