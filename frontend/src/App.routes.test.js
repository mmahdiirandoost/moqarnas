import React from 'react';
import { createRoot } from 'react-dom/client';
import { act } from 'react-dom/test-utils';
import App from './App';
import useAuthStore from './store/authStore';

// three.js is irrelevant to routing and ships ES modules Jest does not transform
jest.mock('three', () => ({}));
jest.mock('three/examples/jsm/controls/OrbitControls', () => ({ OrbitControls: function () {} }));
jest.mock('./services/api', () => {
  const reject = () => Promise.reject({ response: { status: 401 } });
  const stub = () => new Proxy({}, { get: () => reject });
  return {
    __esModule: true,
    default: {},
    authAPI: stub(), projectsAPI: stub(), designsAPI: stub(), contractorsAPI: stub(),
    paymentsAPI: stub(), aiDesignAPI: stub(), room3dAPI: stub(), floorPlanAPI: stub(),
  };
});

global.IS_REACT_ACT_ENVIRONMENT = true;

let container;
let root;
let errorSpy;

const settle = () => act(async () => { await new Promise((r) => setTimeout(r, 30)); });
const text = () => container.textContent.replace(/\s+/g, ' ').trim();
const linkTo = (href) => Array.from(container.querySelectorAll('a')).filter((a) => a.getAttribute('href') === href);

async function visit(path, authed = false) {
  window.localStorage.clear();
  window.history.pushState({}, '', path);
  useAuthStore.setState(
    authed
      ? { user: { first_name: 'Ana', role: 'client' }, isAuthenticated: true, isLoading: false }
      : { user: null, isAuthenticated: false, isLoading: true }
  );
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => { root.render(<App />); });
  await settle();
}

beforeEach(() => {
  errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  // a page that throws while rendering logs through console.error — that is the "white page" bug
  const crashes = errorSpy.mock.calls.map((c) => c.map(String).join(' ')).filter((m) => /is not defined|Cannot read|The above error occurred|Minified React error/.test(m));
  errorSpy.mockRestore();
  act(() => root.unmount());
  container.remove();
  expect(crashes).toEqual([]);
});

test('"/" shows the public home page (not a blank page or the API)', async () => {
  await visit('/');
  expect(window.location.pathname).toBe('/');
  expect(text()).toContain('Design, plan and build your renovation');
  expect(text()).toContain('What is Renovate?');
  expect(text()).toContain('AI Interior Design');
  expect(text()).toContain('AI Exterior Design');
  expect(text()).toContain('AI Floor Plan Design');
  expect(text()).toContain('Redesign your floor plan in two steps');
  // hero + before + after floor plan drawings
  expect(container.querySelectorAll('svg[aria-label="Floor plan"]').length).toBe(3);
});

test('home page links to login and register', async () => {
  await visit('/');
  expect(linkTo('/login').length).toBeGreaterThan(0);
  expect(linkTo('/register').length).toBeGreaterThan(0);
  expect(linkTo('#features').length).toBe(1);
});

test('clicking "Sign in" on the home page opens the login page', async () => {
  await visit('/');
  await act(async () => { linkTo('/login')[0].dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 })); });
  await settle();
  expect(window.location.pathname).toBe('/login');
  expect(text()).toContain('Welcome back');
});

test('logged-in users see "Open dashboard" instead of sign-in buttons', async () => {
  await visit('/', true);
  expect(window.location.pathname).toBe('/');
  expect(linkTo('/dashboard').length).toBeGreaterThan(0);
  expect(linkTo('/login').length).toBe(0);
});

test('/login renders (regression: Badge was not imported -> white page)', async () => {
  await visit('/login');
  expect(text()).toContain('Welcome back');
  expect(text()).toContain('Powered by Claude AI');
});

test('/register renders', async () => {
  await visit('/register');
  expect(text()).toContain('Create your account');
});

test('protected pages send anonymous visitors to /login', async () => {
  await visit('/dashboard');
  expect(window.location.pathname).toBe('/login');
  expect(text()).toContain('Welcome back');
});

test('unknown URLs show the 404 page', async () => {
  await visit('/does-not-exist');
  expect(text()).toContain('Page not found');
});
