import React, { useEffect, useRef, useState, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls';
import toast from 'react-hot-toast';
import { room3dAPI, projectsAPI } from '../services/api';
import { Button, Card, Badge, Spinner, Input, Select } from '../components/ui';
import {
  Sparkles, Save, Trash2, RotateCw, ZoomIn, ZoomOut,
  Grid, Eye, Copy, ArrowLeft, Plus, Settings, Package
} from 'lucide-react';

// ── Color maps for Three.js meshes ───────────────────────────────────
const CATEGORY_COLORS = {
  sofa: 0xB0A898, bed: 0x8B7355, table: 0xD4B896, chair: 0xC9A227,
  storage: 0xF5F5F5, lighting: 0xC9A64A, rug: 0xC4694A, plant: 0x3D7A3D,
  bathtub: 0xF0F0F0, shower: 0xD8E8F0, sink: 0xE8E0D8, toilet: 0xF5F5F5,
  kitchen_unit: 0x1C2B3A, appliance: 0xA8A8A0, flooring: 0xC4A882,
  wall: 0xF5F0EB, window: 0xD8E8F0, other: 0x888888,
};

// ── Three.js geometry builders ────────────────────────────────────────
function buildMesh(item) {
  const color = item.color_hex
    ? parseInt(item.color_hex.replace('#', ''), 16)
    : (CATEGORY_COLORS[item.category] || 0x888888);

  const mat = new THREE.MeshLambertMaterial({ color });
  const w = (item.width_cm || 80) / 100;
  const d = (item.depth_cm || 80) / 100;
  const h = (item.height_cm || 80) / 100;

  let geo;
  if (item.geometry_type === 'cylinder') {
    geo = new THREE.CylinderGeometry(w / 2, w / 2, h, 16);
  } else if (item.geometry_type === 'sphere') {
    geo = new THREE.SphereGeometry(Math.min(w, d) / 2, 16, 12);
  } else if (item.geometry_type === 'plane') {
    geo = new THREE.BoxGeometry(w, 0.02, d);
  } else {
    geo = new THREE.BoxGeometry(w, h, d);
  }

  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.userData = { furnitureId: item.id, category: item.category, name: item.name };
  return mesh;
}

// ─────────────────────────────────────────────────────────────────────
// Main component
// ─────────────────────────────────────────────────────────────────────
export default function RoomDesigner3D() {
  const { id } = useParams();
  const navigate = useNavigate();
  const mountRef = useRef(null);
  const sceneRef = useRef(null);
  const cameraRef = useRef(null);
  const rendererRef = useRef(null);
  const controlsRef = useRef(null);
  const animFrameRef = useRef(null);
  const placedMeshesRef = useRef({});  // itemId -> THREE.Mesh
  const raycasterRef = useRef(new THREE.Raycaster());
  const mouseRef = useRef(new THREE.Vector2());
  const floorRef = useRef(null);
  const selectedMeshRef = useRef(null);

  const [design, setDesign] = useState(null);
  const [loading, setLoading] = useState(true);
  const [furniture, setFurniture] = useState([]);
  const [categories, setCategories] = useState([]);
  const [activeCategory, setActiveCategory] = useState('all');
  const [searchQ, setSearchQ] = useState('');
  const [selectedItem, setSelectedItem] = useState(null);  // furniture catalogue item
  const [placedItems, setPlacedItems] = useState([]);       // RoomDesignItem list
  const [aiResult, setAiResult] = useState(null);
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [panel, setPanel] = useState('items');             // items | settings | ai
  const [roomSettings, setRoomSettings] = useState({
    wall_color: '#F5F0EB', floor_color: '#C4A882',
    floor_material: 'Hardwood', style_description: 'Modern minimalist',
    lighting_mood: 'Warm afternoon light',
    room_width_m: 5, room_length_m: 6, room_height_m: 2.7,
  });

  // ── Load design + catalogue ─────────────────────────────────────────
  useEffect(() => {
    Promise.all([
      id ? room3dAPI.getDesign(id) : Promise.resolve(null),
      room3dAPI.getFurniture(),
      room3dAPI.getCategories(),
    ]).then(([d, f, c]) => {
      if (d) {
        setDesign(d.data);
        setPlacedItems(d.data.placed_items || []);
        setRoomSettings({
          wall_color: d.data.wall_color,
          floor_color: d.data.floor_color,
          floor_material: d.data.floor_material,
          style_description: d.data.style_description,
          lighting_mood: d.data.lighting_mood,
          room_width_m: parseFloat(d.data.room_width_m),
          room_length_m: parseFloat(d.data.room_length_m),
          room_height_m: parseFloat(d.data.room_height_m),
        });
      }
      setFurniture(f.data.results || f.data || []);
      setCategories([{ value: 'all', label: 'All', count: (f.data.results || f.data || []).length }, ...(c.data || [])]);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, [id]);

  // ── Init Three.js ───────────────────────────────────────────────────
  useEffect(() => {
    if (loading || !mountRef.current) return;
    const el = mountRef.current;
    const W = el.clientWidth, H = el.clientHeight;

    // Scene
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xF8F5F0);
    scene.fog = new THREE.Fog(0xF8F5F0, 20, 40);
    sceneRef.current = scene;

    // Camera
    const camera = new THREE.PerspectiveCamera(45, W / H, 0.1, 100);
    camera.position.set(8, 7, 8);
    cameraRef.current = camera;

    // Renderer
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(W, H);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setPixelRatio(window.devicePixelRatio);
    el.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    // Controls
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.maxPolarAngle = Math.PI / 2.1;
    controls.minDistance = 3;
    controls.maxDistance = 25;
    controlsRef.current = controls;

    // Lights
    const ambient = new THREE.AmbientLight(0xfff8f0, 0.7);
    scene.add(ambient);
    const sun = new THREE.DirectionalLight(0xfffaf0, 1.2);
    sun.position.set(10, 12, 8);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.near = 0.5;
    sun.shadow.camera.far = 50;
    sun.shadow.camera.left = -15;
    sun.shadow.camera.right = 15;
    sun.shadow.camera.top = 15;
    sun.shadow.camera.bottom = -15;
    scene.add(sun);
    const fill = new THREE.HemisphereLight(0xe8f0ff, 0xf0e8d8, 0.4);
    scene.add(fill);

    buildRoom(scene);

    // Grid
    const grid = new THREE.GridHelper(30, 30, 0xCCBBAA, 0xDDD0C0);
    grid.position.y = 0.001;
    scene.add(grid);

    // Animate
    const animate = () => {
      animFrameRef.current = requestAnimationFrame(animate);
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    // Resize
    const onResize = () => {
      const W2 = el.clientWidth, H2 = el.clientHeight;
      camera.aspect = W2 / H2;
      camera.updateProjectionMatrix();
      renderer.setSize(W2, H2);
    };
    window.addEventListener('resize', onResize);

    return () => {
      cancelAnimationFrame(animFrameRef.current);
      window.removeEventListener('resize', onResize);
      renderer.dispose();
      if (el.contains(renderer.domElement)) el.removeChild(renderer.domElement);
    };
  }, [loading]);

  // ── Build / rebuild room geometry ───────────────────────────────────
  const buildRoom = useCallback((scene) => {
    if (!scene) return;
    // Remove old room objects
    ['room-floor', 'room-wall-back', 'room-wall-left', 'room-wall-right', 'room-ceiling'].forEach(name => {
      const old = scene.getObjectByName(name);
      if (old) scene.remove(old);
    });

    const W = roomSettings.room_width_m;
    const L = roomSettings.room_length_m;
    const H = roomSettings.room_height_m;
    const wallColor = parseInt(roomSettings.wall_color.replace('#', ''), 16);
    const floorColor = parseInt(roomSettings.floor_color.replace('#', ''), 16);

    const wallMat = new THREE.MeshLambertMaterial({ color: wallColor, side: THREE.BackSide });
    const floorMat = new THREE.MeshLambertMaterial({ color: floorColor });

    // Floor
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, L), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(W / 2, 0, L / 2);
    floor.receiveShadow = true;
    floor.name = 'room-floor';
    scene.add(floor);
    floorRef.current = floor;

    // Back wall
    const backWall = new THREE.Mesh(new THREE.PlaneGeometry(W, H), wallMat);
    backWall.position.set(W / 2, H / 2, 0);
    backWall.name = 'room-wall-back';
    scene.add(backWall);

    // Left wall
    const leftWall = new THREE.Mesh(new THREE.PlaneGeometry(L, H), wallMat);
    leftWall.rotation.y = Math.PI / 2;
    leftWall.position.set(0, H / 2, L / 2);
    leftWall.name = 'room-wall-left';
    scene.add(leftWall);

    // Right wall
    const rightWall = new THREE.Mesh(new THREE.PlaneGeometry(L, H), wallMat);
    rightWall.rotation.y = -Math.PI / 2;
    rightWall.position.set(W, H / 2, L / 2);
    rightWall.name = 'room-wall-right';
    scene.add(rightWall);

    // Move camera target to room centre
    if (controlsRef.current) {
      controlsRef.current.target.set(W / 2, 0, L / 2);
      controlsRef.current.update();
    }
  }, [roomSettings]);

  // Rebuild room on settings change
  useEffect(() => {
    if (sceneRef.current) buildRoom(sceneRef.current);
  }, [roomSettings.wall_color, roomSettings.floor_color, roomSettings.room_width_m, roomSettings.room_length_m, buildRoom]);

  // ── Place existing items into scene on load ─────────────────────────
  useEffect(() => {
    if (!sceneRef.current || placedItems.length === 0) return;
    placedItems.forEach(pi => {
      if (placedMeshesRef.current[pi.id]) return;
      const mesh = buildMesh(pi.furniture);
      const h = (pi.furniture.height_cm || 80) / 100;
      mesh.position.set(parseFloat(pi.pos_x), h / 2, parseFloat(pi.pos_z));
      mesh.rotation.y = parseFloat(pi.rotation_y);
      mesh.userData.placedItemId = pi.id;
      sceneRef.current.add(mesh);
      placedMeshesRef.current[pi.id] = mesh;
    });
  }, [placedItems, loading]);

  // ── Click on canvas → place selected item ──────────────────────────
  const handleCanvasClick = useCallback(async (e) => {
    if (!selectedItem || !sceneRef.current || !cameraRef.current) return;
    const rect = mountRef.current.getBoundingClientRect();
    mouseRef.current.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    mouseRef.current.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

    raycasterRef.current.setFromCamera(mouseRef.current, cameraRef.current);
    const floor = sceneRef.current.getObjectByName('room-floor');
    if (!floor) return;
    const hits = raycasterRef.current.intersectObject(floor);
    if (hits.length === 0) return;

    const point = hits[0].point;
    const posX = parseFloat(point.x.toFixed(2));
    const posZ = parseFloat(point.z.toFixed(2));
    const h = (selectedItem.height_cm || 80) / 100;

    // Optimistic UI: add to scene immediately
    const mesh = buildMesh(selectedItem);
    mesh.position.set(posX, h / 2, posZ);
    sceneRef.current.add(mesh);

    try {
      let designId = id;
      // Create design if new
      if (!designId) {
        const { data } = await room3dAPI.createDesign({
          name: 'My Room Design',
          room_type: 'living_room',
          ...roomSettings,
        });
        setDesign(data);
        designId = data.id;
        navigate(`/room-designer/${data.id}`, { replace: true });
      }

      const { data: placed } = await room3dAPI.placeItem(designId, {
        furniture_id: selectedItem.id,
        pos_x: posX,
        pos_y: 0,
        pos_z: posZ,
        rotation_y: 0,
        scale: 1,
      });

      mesh.userData.placedItemId = placed.id;
      placedMeshesRef.current[placed.id] = mesh;
      setPlacedItems(prev => [...prev, placed]);
      toast.success(`${selectedItem.name} placed`);
    } catch {
      sceneRef.current.remove(mesh);
      toast.error('Failed to place item');
    }
  }, [selectedItem, id, navigate, roomSettings]);

  // ── Remove item ─────────────────────────────────────────────────────
  const handleRemoveItem = async (placedItem) => {
    const mesh = placedMeshesRef.current[placedItem.id];
    if (mesh && sceneRef.current) sceneRef.current.remove(mesh);
    delete placedMeshesRef.current[placedItem.id];
    setPlacedItems(prev => prev.filter(p => p.id !== placedItem.id));

    try {
      await room3dAPI.removeItem(placedItem.id);
    } catch {
      toast.error('Remove failed');
    }
  };

  // ── Rotate placed item ──────────────────────────────────────────────
  const handleRotateItem = async (placedItem) => {
    const mesh = placedMeshesRef.current[placedItem.id];
    if (!mesh) return;
    const newRot = mesh.rotation.y + Math.PI / 4;
    mesh.rotation.y = newRot;
    setPlacedItems(prev => prev.map(p => p.id === placedItem.id ? { ...p, rotation_y: newRot } : p));
    try {
      await room3dAPI.updateItem(placedItem.id, { rotation_y: newRot });
    } catch { /* silent */ }
  };

  // ── Save layout ─────────────────────────────────────────────────────
  const handleSave = async () => {
    if (!design?.id) return;
    setSaving(true);
    try {
      await room3dAPI.saveLayout(design.id, { ...roomSettings });
      toast.success('Room saved!');
    } catch {
      toast.error('Save failed');
    } finally {
      setSaving(false);
    }
  };

  // ── AI generate prompt ──────────────────────────────────────────────
  const handleGeneratePrompt = async () => {
    if (!design?.id) { toast.error('Save your room first.'); return; }
    setGenerating(true);
    setPanel('ai');
    try {
      await room3dAPI.saveLayout(design.id, { ...roomSettings });
      const { data } = await room3dAPI.generatePrompt(design.id);
      setAiResult(data);
      toast.success('AI prompt generated!');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Generation failed');
    } finally {
      setGenerating(false);
    }
  };

  const copyPrompt = () => {
    if (aiResult?.image_prompt) {
      navigator.clipboard.writeText(aiResult.image_prompt);
      toast.success('Prompt copied!');
    }
  };

  // ── Filtered furniture ──────────────────────────────────────────────
  const filteredFurniture = furniture.filter(f => {
    const matchCat = activeCategory === 'all' || f.category === activeCategory;
    const matchSearch = !searchQ || f.name.toLowerCase().includes(searchQ.toLowerCase())
      || (f.color || '').toLowerCase().includes(searchQ.toLowerCase());
    return matchCat && matchSearch;
  });

  if (loading) return (
    <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '80vh' }}>
      <Spinner size="lg" />
    </div>
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: 'calc(100vh - 64px)', overflow: 'hidden' }}>

      {/* ── Top bar ── */}
      <div style={{
        display: 'flex', alignItems: 'center', gap: 12, padding: '10px 16px',
        background: 'white', borderBottom: '1px solid var(--color-border)',
        flexShrink: 0, flexWrap: 'wrap',
      }}>
        <button onClick={() => navigate(-1)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--color-text-secondary)', display: 'flex', alignItems: 'center', gap: 4, fontSize: 14 }}>
          <ArrowLeft size={16} /> Back
        </button>
        <div style={{ fontFamily: 'var(--font-display)', fontSize: 18, flex: 1 }}>
          {design?.name || 'New Room Design'}
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <Button variant="secondary" size="sm" onClick={handleSave} loading={saving}>
            <Save size={14} /> Save
          </Button>
          <Button size="sm" onClick={handleGeneratePrompt} loading={generating}>
            <Sparkles size={14} /> Generate AI render prompt
          </Button>
        </div>
      </div>

      {/* ── Main layout ── */}
      <div style={{ display: 'flex', flex: 1, overflow: 'hidden' }}>

        {/* Left sidebar — catalogue + placed items */}
        <div style={{ width: 300, borderRight: '1px solid var(--color-border)', display: 'flex', flexDirection: 'column', background: 'white', flexShrink: 0, overflow: 'hidden' }}>

          {/* Panel tabs */}
          <div style={{ display: 'flex', borderBottom: '1px solid var(--color-border)', flexShrink: 0 }}>
            {[
              { id: 'items', label: 'Catalogue', icon: Package },
              { id: 'placed', label: `Room (${placedItems.length})`, icon: Grid },
              { id: 'settings', label: 'Settings', icon: Settings },
            ].map(({ id: pid, label, icon: Icon }) => (
              <button key={pid} onClick={() => setPanel(pid)} style={{
                flex: 1, padding: '10px 4px', fontSize: 12, fontWeight: panel === pid ? 500 : 400,
                background: 'none', border: 'none', cursor: 'pointer',
                borderBottom: panel === pid ? '2px solid var(--color-accent)' : '2px solid transparent',
                color: panel === pid ? 'var(--color-accent-dark)' : 'var(--color-text-secondary)',
                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4,
              }}>
                <Icon size={13} /> {label}
              </button>
            ))}
          </div>

          {/* Catalogue panel */}
          {panel === 'items' && (
            <div style={{ display: 'flex', flexDirection: 'column', flex: 1, overflow: 'hidden' }}>
              {/* Search */}
              <div style={{ padding: '10px 12px', borderBottom: '1px solid var(--color-border)', flexShrink: 0 }}>
                <input value={searchQ} onChange={e => setSearchQ(e.target.value)}
                  placeholder="Search items…"
                  style={{ width: '100%', padding: '7px 10px', borderRadius: 6, border: '1px solid var(--color-border)', fontSize: 13, outline: 'none' }} />
              </div>

              {/* Category tabs */}
              <div style={{ padding: '8px 10px', display: 'flex', gap: 6, flexWrap: 'wrap', borderBottom: '1px solid var(--color-border)', flexShrink: 0 }}>
                {categories.slice(0, 8).map(cat => (
                  <button key={cat.value} onClick={() => setActiveCategory(cat.value)} style={{
                    padding: '3px 8px', borderRadius: 20, fontSize: 11, fontWeight: 500, cursor: 'pointer',
                    background: activeCategory === cat.value ? 'var(--color-accent)' : 'var(--color-surface-2)',
                    color: activeCategory === cat.value ? 'white' : 'var(--color-text-secondary)',
                    border: 'none',
                  }}>
                    {cat.label}
                  </button>
                ))}
              </div>

              {/* Item hint */}
              <div style={{ padding: '6px 12px', fontSize: 11, color: 'var(--color-text-muted)', background: 'var(--color-surface-2)', flexShrink: 0 }}>
                {selectedItem ? (
                  <span style={{ color: 'var(--color-accent-dark)', fontWeight: 500 }}>
                    ✓ {selectedItem.name} selected — click floor to place
                  </span>
                ) : 'Click an item to select, then click the 3D floor to place it'}
              </div>

              {/* Item grid */}
              <div style={{ flex: 1, overflowY: 'auto', padding: '8px' }}>
                {filteredFurniture.length === 0 ? (
                  <p style={{ textAlign: 'center', color: 'var(--color-text-muted)', fontSize: 13, marginTop: 24 }}>No items found</p>
                ) : (
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                    {filteredFurniture.map(item => (
                      <button
                        key={item.id}
                        onClick={() => setSelectedItem(selectedItem?.id === item.id ? null : item)}
                        style={{
                          padding: '10px 8px', borderRadius: 8, cursor: 'pointer', textAlign: 'left',
                          border: `1.5px solid ${selectedItem?.id === item.id ? 'var(--color-accent)' : 'var(--color-border)'}`,
                          background: selectedItem?.id === item.id ? 'var(--color-accent-light)' : 'white',
                          display: 'flex', flexDirection: 'column', gap: 6, transition: 'all 0.15s',
                        }}
                      >
                        {/* Color preview dot + geometry hint */}
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <div style={{ width: 28, height: 28, borderRadius: 6, background: item.color_hex || '#888', flexShrink: 0, border: '1px solid rgba(0,0,0,0.1)' }} />
                          <div>
                            <div style={{ fontSize: 12, fontWeight: 500, lineHeight: 1.3, color: 'var(--color-text-primary)' }}>{item.name}</div>
                            <div style={{ fontSize: 10, color: 'var(--color-text-muted)', textTransform: 'capitalize' }}>{item.category.replace('_', ' ')}</div>
                          </div>
                        </div>
                        {item.color && <div style={{ fontSize: 10, color: 'var(--color-text-secondary)' }}>{item.color}</div>}
                        {item.price_estimate && (
                          <div style={{ fontSize: 11, fontWeight: 500, color: 'var(--color-accent-dark)' }}>
                            ${Number(item.price_estimate).toLocaleString()}
                          </div>
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Placed items panel */}
          {panel === 'placed' && (
            <div style={{ flex: 1, overflowY: 'auto', padding: 8 }}>
              {placedItems.length === 0 ? (
                <div style={{ textAlign: 'center', padding: 24, color: 'var(--color-text-muted)', fontSize: 13 }}>
                  <Grid size={32} style={{ margin: '0 auto 8px', opacity: 0.3 }} />
                  No items placed yet
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {placedItems.map(pi => (
                    <div key={pi.id} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 10px', background: 'var(--color-surface-2)', borderRadius: 8, border: '1px solid var(--color-border)' }}>
                      <div style={{ width: 20, height: 20, borderRadius: 4, background: pi.furniture?.color_hex || '#888', flexShrink: 0 }} />
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: 12, fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {pi.furniture?.name || 'Item'}
                        </div>
                        <div style={{ fontSize: 10, color: 'var(--color-text-muted)' }}>
                          {parseFloat(pi.pos_x).toFixed(1)}m, {parseFloat(pi.pos_z).toFixed(1)}m
                        </div>
                      </div>
                      <button onClick={() => handleRotateItem(pi)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--color-text-muted)', padding: 4 }} title="Rotate 45°">
                        <RotateCw size={13} />
                      </button>
                      <button onClick={() => handleRemoveItem(pi)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--color-red)', padding: 4 }} title="Remove">
                        <Trash2 size={13} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Settings panel */}
          {panel === 'settings' && (
            <div style={{ flex: 1, overflowY: 'auto', padding: 12, display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ fontSize: 13, fontWeight: 500, color: 'var(--color-text-secondary)' }}>Room dimensions</div>
              {[
                { label: 'Width (m)', key: 'room_width_m', type: 'number', step: 0.5, min: 2, max: 20 },
                { label: 'Length (m)', key: 'room_length_m', type: 'number', step: 0.5, min: 2, max: 30 },
                { label: 'Height (m)', key: 'room_height_m', type: 'number', step: 0.1, min: 2, max: 5 },
              ].map(({ label, key, ...rest }) => (
                <div key={key}>
                  <label style={{ fontSize: 12, color: 'var(--color-text-secondary)', display: 'block', marginBottom: 4 }}>{label}</label>
                  <input value={roomSettings[key]} onChange={e => setRoomSettings(s => ({ ...s, [key]: parseFloat(e.target.value) || s[key] }))}
                    style={{ width: '100%', padding: '6px 8px', borderRadius: 6, border: '1px solid var(--color-border)', fontSize: 13, outline: 'none' }}
                    {...rest} />
                </div>
              ))}

              <div style={{ fontSize: 13, fontWeight: 500, color: 'var(--color-text-secondary)', marginTop: 8 }}>Finishes</div>
              {[
                { label: 'Wall color', key: 'wall_color', type: 'color' },
                { label: 'Floor color', key: 'floor_color', type: 'color' },
              ].map(({ label, key, type }) => (
                <div key={key} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <input type={type} value={roomSettings[key]}
                    onChange={e => setRoomSettings(s => ({ ...s, [key]: e.target.value }))}
                    style={{ width: 36, height: 36, borderRadius: 6, border: '1px solid var(--color-border)', cursor: 'pointer', padding: 2 }} />
                  <label style={{ fontSize: 12, color: 'var(--color-text-secondary)' }}>{label}: <strong>{roomSettings[key]}</strong></label>
                </div>
              ))}

              <div>
                <label style={{ fontSize: 12, color: 'var(--color-text-secondary)', display: 'block', marginBottom: 4 }}>Floor material</label>
                <input value={roomSettings.floor_material}
                  onChange={e => setRoomSettings(s => ({ ...s, floor_material: e.target.value }))}
                  placeholder="e.g. Hardwood, Marble, Concrete"
                  style={{ width: '100%', padding: '6px 8px', borderRadius: 6, border: '1px solid var(--color-border)', fontSize: 13, outline: 'none' }} />
              </div>

              <div style={{ fontSize: 13, fontWeight: 500, color: 'var(--color-text-secondary)', marginTop: 8 }}>AI style hints</div>
              <div>
                <label style={{ fontSize: 12, color: 'var(--color-text-secondary)', display: 'block', marginBottom: 4 }}>Style description</label>
                <textarea value={roomSettings.style_description}
                  onChange={e => setRoomSettings(s => ({ ...s, style_description: e.target.value }))}
                  rows={2} placeholder="e.g. Japandi minimalist with warm tones"
                  style={{ width: '100%', padding: '6px 8px', borderRadius: 6, border: '1px solid var(--color-border)', fontSize: 13, outline: 'none', resize: 'vertical' }} />
              </div>
              <div>
                <label style={{ fontSize: 12, color: 'var(--color-text-secondary)', display: 'block', marginBottom: 4 }}>Lighting mood</label>
                <input value={roomSettings.lighting_mood}
                  onChange={e => setRoomSettings(s => ({ ...s, lighting_mood: e.target.value }))}
                  placeholder="e.g. Warm afternoon sunlight"
                  style={{ width: '100%', padding: '6px 8px', borderRadius: 6, border: '1px solid var(--color-border)', fontSize: 13, outline: 'none' }} />
              </div>
            </div>
          )}
        </div>

        {/* ── Centre: Three.js canvas ── */}
        <div style={{ flex: 1, position: 'relative', overflow: 'hidden' }}>
          <div
            ref={mountRef}
            style={{ width: '100%', height: '100%', cursor: selectedItem ? 'crosshair' : 'grab' }}
            onClick={handleCanvasClick}
          />

          {/* Overlay hints */}
          {selectedItem && (
            <div style={{
              position: 'absolute', top: 12, left: '50%', transform: 'translateX(-50%)',
              background: 'rgba(200,169,110,0.95)', color: 'white',
              padding: '6px 14px', borderRadius: 20, fontSize: 13, fontWeight: 500,
              backdropFilter: 'blur(4px)', pointerEvents: 'none',
            }}>
              Click the floor to place: {selectedItem.name}
            </div>
          )}

          {/* Camera controls hint */}
          <div style={{
            position: 'absolute', bottom: 12, right: 12,
            background: 'rgba(255,255,255,0.85)', borderRadius: 8, padding: '8px 12px',
            fontSize: 11, color: 'var(--color-text-secondary)', lineHeight: 1.6,
            backdropFilter: 'blur(4px)', border: '1px solid var(--color-border)',
          }}>
            <div>🖱 Left drag — rotate</div>
            <div>🖱 Right drag — pan</div>
            <div>⚙ Scroll — zoom</div>
          </div>

          {/* Item count badge */}
          <div style={{
            position: 'absolute', top: 12, left: 12,
            background: 'rgba(255,255,255,0.85)', borderRadius: 8, padding: '6px 12px',
            fontSize: 12, color: 'var(--color-text-secondary)', backdropFilter: 'blur(4px)',
            border: '1px solid var(--color-border)',
          }}>
            {placedItems.length} items placed · {roomSettings.room_width_m}m × {roomSettings.room_length_m}m
          </div>
        </div>

        {/* ── Right sidebar: AI Result ── */}
        {(panel === 'ai' || aiResult) && (
          <div style={{ width: 320, borderLeft: '1px solid var(--color-border)', background: 'white', overflowY: 'auto', flexShrink: 0 }}>
            <div style={{ padding: '14px 16px', borderBottom: '1px solid var(--color-border)', display: 'flex', alignItems: 'center', gap: 8 }}>
              <Sparkles size={16} color="var(--color-accent-dark)" />
              <span style={{ fontWeight: 500, fontSize: 15 }}>AI Render Prompt</span>
            </div>

            {generating && (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12, padding: 32 }}>
                <Spinner size="lg" />
                <p style={{ fontSize: 13, color: 'var(--color-text-secondary)', textAlign: 'center' }}>
                  Claude is analysing your room layout and generating a photorealistic render prompt…
                </p>
              </div>
            )}

            {!generating && !aiResult && (
              <div style={{ padding: 24, textAlign: 'center', color: 'var(--color-text-muted)', fontSize: 13 }}>
                <Sparkles size={32} style={{ margin: '0 auto 10px', opacity: 0.3 }} />
                Click "Generate AI render prompt" to create a photorealistic image prompt for this room.
              </div>
            )}

            {aiResult && !generating && (
              <div style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 16 }}>

                {/* Score */}
                {aiResult.compatibility_score && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 14px', background: aiResult.compatibility_score >= 70 ? 'var(--color-green-light)' : 'var(--color-amber-light)', borderRadius: 8 }}>
                    <div style={{ fontSize: 22, fontWeight: 600, color: aiResult.compatibility_score >= 70 ? 'var(--color-green)' : 'var(--color-amber)' }}>
                      {aiResult.compatibility_score}
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--color-text-secondary)' }}>
                      Design compatibility score<br />
                      <strong>{aiResult.dominant_style}</strong>
                    </div>
                  </div>
                )}

                {/* Description */}
                {aiResult.description && (
                  <div>
                    <div style={{ fontSize: 12, fontWeight: 500, color: 'var(--color-text-secondary)', marginBottom: 6 }}>Room description</div>
                    <p style={{ fontSize: 13, lineHeight: 1.7, color: 'var(--color-text-primary)' }}>{aiResult.description}</p>
                  </div>
                )}

                {/* Image prompt */}
                {aiResult.image_prompt && (
                  <div>
                    <div style={{ fontSize: 12, fontWeight: 500, color: 'var(--color-text-secondary)', marginBottom: 6 }}>Image generation prompt</div>
                    <div style={{ padding: '10px 12px', background: '#1a1916', borderRadius: 8, fontSize: 11, lineHeight: 1.7, color: '#e8e4dc', fontFamily: 'monospace', maxHeight: 180, overflowY: 'auto', marginBottom: 8 }}>
                      {aiResult.image_prompt}
                    </div>
                    <Button variant="secondary" size="sm" onClick={copyPrompt} style={{ width: '100%' }}>
                      <Copy size={13} /> Copy for DALL-E / Midjourney
                    </Button>
                    <p style={{ fontSize: 11, color: 'var(--color-text-muted)', marginTop: 6 }}>
                      Paste into DALL-E 3, Midjourney, or Stable Diffusion to render.
                    </p>
                  </div>
                )}

                {/* Suggestions */}
                {aiResult.suggestions?.length > 0 && (
                  <div>
                    <div style={{ fontSize: 12, fontWeight: 500, color: 'var(--color-text-secondary)', marginBottom: 6 }}>Design suggestions</div>
                    {aiResult.suggestions.map((s, i) => (
                      <div key={i} style={{ fontSize: 12, lineHeight: 1.6, color: 'var(--color-text-secondary)', padding: '6px 0', borderBottom: '1px solid var(--color-border)' }}>
                        · {s}
                      </div>
                    ))}
                  </div>
                )}

                {/* Missing items */}
                {aiResult.missing_items?.length > 0 && (
                  <div>
                    <div style={{ fontSize: 12, fontWeight: 500, color: 'var(--color-amber)', marginBottom: 6 }}>Missing items detected</div>
                    {aiResult.missing_items.map((m, i) => (
                      <div key={i} style={{ fontSize: 12, padding: '6px 10px', background: 'var(--color-amber-light)', borderRadius: 6, marginBottom: 4, color: 'var(--color-amber)' }}>
                        <strong style={{ textTransform: 'capitalize' }}>{m.category}</strong>: {m.reason}
                      </div>
                    ))}
                  </div>
                )}

                {/* Cost */}
                {aiResult.estimated_cost_range && (
                  <div style={{ padding: '10px 14px', background: 'var(--color-surface-2)', borderRadius: 8 }}>
                    <div style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>Estimated furniture cost</div>
                    <div style={{ fontSize: 18, fontWeight: 600, color: 'var(--color-accent-dark)' }}>{aiResult.estimated_cost_range}</div>
                  </div>
                )}

                {/* Re-generate */}
                <Button onClick={handleGeneratePrompt} loading={generating} variant="secondary" size="sm">
                  <Sparkles size={13} /> Re-generate
                </Button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
