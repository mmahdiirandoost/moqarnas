import { reviewRoom, reviewHome, countBySeverity } from './review';
import { buildRoom } from './rooms';
import { buildParams, ROOM_TYPE_IDS } from './catalog';
import { withLinks, GAP } from './plan';

const room = (type, extra = {}, furniture = []) => ({
  ...buildRoom(type, { furnished: false }), id: 'r1', name: 'Room',
  params: buildParams({ width: 4, length: 4, doorWall: 'front', doorPos: 0, windowsBack: 1, ...extra }, type),
  furniture,
});
const piece = (item, x, z, rot = 0, uid = item) => ({ uid, item, x, z, rot, tint: '' });
const titles = (issues) => issues.map((i) => i.title);
const linked = (r) => withLinks([r], [])[0];

describe('design review', () => {
  test('every default furnished room passes without errors or warnings', () => {
    ROOM_TYPE_IDS.forEach((type) => {
      const issues = reviewRoom(linked({ ...buildRoom(type), id: type, name: type }));
      const bad = issues.filter((i) => i.severity !== 'tip');
      expect(`${type}: ${titles(bad).join(' | ')}`).toBe(`${type}: `);
    });
  });

  test('furniture in a door swing is an error, and names the piece to select', () => {
    const r = linked(room('living', {}, [piece('sofa_3', 0, 1.4)]));       // door is in the middle of the front wall
    const issue = reviewRoom(r).find((i) => i.title === '3-seater sofa blocks a door');
    expect(issue).toMatchObject({ severity: 'error', uid: 'sofa_3', roomId: 'r1' });
  });

  test('tall furniture in front of a window is flagged, low furniture is not', () => {
    const tall = linked(room('living', {}, [piece('bookshelf', 0, -2 + 0.18)]));
    expect(titles(reviewRoom(tall))).toContain('Bookcase covers a window');
    const low = linked(room('living', {}, [piece('sofa_3', 0, -2 + 0.48)]));
    expect(titles(reviewRoom(low)).some((t) => t.includes('covers a window'))).toBe(false);
  });

  test('pieces standing in each other are flagged', () => {
    const r = linked(room('living', {}, [piece('armchair', 1, 0, 0, 'a'), piece('side_table', 1.2, 0.1, 0, 'b')]));
    expect(titles(reviewRoom(r))).toContain('Lounge armchair overlaps Round side table');
  });

  test('walking space in front of a wardrobe and beside a double bed', () => {
    const facingWall = linked(room('bedroom', {}, [piece('wardrobe', 0, 1.6, 0)]));          // front faces the front wall, 10 cm away
    expect(titles(reviewRoom(facingWall))).toContain('Not enough space in front of wardrobe, 2 doors');
    const blocked = linked(room('bedroom', { windowsBack: 0 }, [piece('wardrobe', 0, -1.69, 0, 'w'), piece('dresser', 0, -0.9, 0, 'd')]));
    expect(reviewRoom(blocked).find((i) => i.uid === 'w' && i.title.startsWith('Not enough space')).detail).toContain('chest of drawers is in the way');
    const ok = linked(room('bedroom', { windowsBack: 0 }, [piece('wardrobe', 0, -1.69, 0)]));
    expect(titles(reviewRoom(ok)).some((t) => t.startsWith('Not enough space'))).toBe(false);
    const wedged = linked(room('bedroom', { width: 1.8 }, [piece('bed_double', 0, -0.9)]));
    expect(titles(reviewRoom(wedged))).toContain('The bed cannot be reached from the side');
  });

  test('kitchen work triangle', () => {
    const tight = linked(room('kitchen', { width: 4 }, [piece('fridge', -1.6, -1.65), piece('range_cooker', -0.9, -1.69), piece('kitchen_sink', -0.2, -1.69)]));
    expect(titles(reviewRoom(tight))).toContain('Kitchen work triangle is tight');
    const good = linked(room('kitchen', { width: 6, length: 4, windowsBack: 0 }, [piece('fridge', -2.6, -1.65), piece('range_cooker', 0, -1.69), piece('kitchen_island', 0, 0.5), piece('kitchen_sink', -1.2, 0.5, 180)]));
    expect(titles(reviewRoom(good)).some((t) => t.startsWith('Kitchen work triangle'))).toBe(false);
  });

  test('missing essentials, windows and lights are tips', () => {
    const bare = reviewRoom(linked(room('kitchen', { windowsBack: 0 })));
    expect(bare.filter((i) => i.severity === 'tip').map((i) => i.title)).toEqual(expect.arrayContaining(['No sink yet', 'No cooker yet', 'No fridge yet', 'No light fittings chosen']));
    const bath = reviewRoom(linked(room('bathroom')));
    expect(titles(bath)).toEqual(expect.arrayContaining(['No toilet yet', 'No bath or shower yet', 'No basin yet']));
    expect(titles(reviewRoom(linked(room('bedroom', { windowsBack: 0 }))))).toContain('No window');
    expect(titles(reviewRoom(linked(room('hallway', { windowsBack: 0 }))))).not.toContain('No window');
  });

  test('rooms nobody can enter, and a home without an entrance', () => {
    const a = { ...room('living', { doorWall: 'none' }), id: 'a', name: 'A', plan: { x: 0, z: 0 } };
    const b = { ...room('bedroom', { doorWall: 'none' }), id: 'b', name: 'B', plan: { x: 4 + GAP, z: 0 } };
    const apart = reviewHome(withLinks([a, b], []));
    expect(apart.filter((i) => i.title === 'No way into this room')).toHaveLength(2);
    expect(apart[0].severity).toBe('error');
    expect(titles(apart)).toContain('The home has no entrance');
    const joined = reviewHome(withLinks([{ ...a, params: { ...a.params, doorWall: 'front' } }, b], [{ id: 'c', a: 'a', b: 'b', offset: 0 }]));
    expect(titles(joined)).not.toContain('No way into this room');
    expect(titles(joined)).not.toContain('The home has no entrance');
  });

  test('issues are sorted by severity and counted', () => {
    const r = linked(room('kitchen', { doorWall: 'none', windowsBack: 0 }, [piece('fridge', 0, 0)]));
    const issues = reviewHome([r]);
    expect(issues[0].severity).toBe('error');
    expect(countBySeverity(issues)).toMatchObject({ error: 1 });
  });
});
