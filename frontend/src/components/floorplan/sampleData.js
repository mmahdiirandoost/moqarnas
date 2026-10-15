// Sample before/after plans used to showcase the product on the public home page.
// Metres, origin top-left — same format the AI returns.

export const SAMPLE_OLD_PLAN = {
  width_m: 11,
  length_m: 7,
  rooms: [
    { id: 'o1', name: 'Living', type: 'living', x: 0, y: 0, w: 4.2, h: 7, area_m2: 29.4 },
    { id: 'o2', name: 'Kitchen', type: 'kitchen', x: 4.2, y: 0, w: 2.3, h: 3.2, area_m2: 7.4 },
    { id: 'o3', name: 'Dining', type: 'dining', x: 4.2, y: 3.2, w: 2.3, h: 3.8, area_m2: 8.7 },
    { id: 'o4', name: 'Bedroom', type: 'bedroom', x: 6.5, y: 0, w: 4.5, h: 3, area_m2: 13.5 },
    { id: 'o5', name: 'Bathroom', type: 'bathroom', x: 6.5, y: 3, w: 4.5, h: 2, area_m2: 9 },
    { id: 'o6', name: 'Study', type: 'office', x: 6.5, y: 5, w: 4.5, h: 2, area_m2: 9 },
  ],
  openings: [
    { kind: 'door', x: 4.2, y: 0.6, length: 0.9, orientation: 'vertical' },
    { kind: 'door', x: 4.2, y: 4.3, length: 0.9, orientation: 'vertical' },
    { kind: 'door', x: 6.5, y: 0.5, length: 0.9, orientation: 'vertical' },
    { kind: 'door', x: 6.5, y: 3.4, length: 0.8, orientation: 'vertical' },
    { kind: 'door', x: 6.5, y: 5.5, length: 0.8, orientation: 'vertical' },
    { kind: 'door', x: 1.2, y: 7, length: 1, orientation: 'horizontal' },
    { kind: 'window', x: 1.2, y: 0, length: 1.6, orientation: 'horizontal' },
    { kind: 'window', x: 0, y: 3.2, length: 1.4, orientation: 'vertical' },
    { kind: 'window', x: 4.6, y: 0, length: 1.2, orientation: 'horizontal' },
    { kind: 'window', x: 8, y: 0, length: 1.6, orientation: 'horizontal' },
    { kind: 'window', x: 11, y: 1, length: 1.4, orientation: 'vertical' },
  ],
};

export const SAMPLE_NEW_PLAN = {
  width_m: 11,
  length_m: 7,
  rooms: [
    { id: 'n1', name: 'Open Living & Kitchen', type: 'living', x: 0, y: 0, w: 6.5, h: 7, area_m2: 45.5 },
    { id: 'n2', name: 'Bedroom', type: 'bedroom', x: 6.5, y: 0, w: 4.5, h: 3, area_m2: 13.5 },
    { id: 'n3', name: 'Bathroom', type: 'bathroom', x: 6.5, y: 3, w: 4.5, h: 2, area_m2: 9 },
    { id: 'n4', name: 'Study', type: 'office', x: 6.5, y: 5, w: 4.5, h: 2, area_m2: 9 },
  ],
  openings: [
    { kind: 'door', x: 6.5, y: 0.5, length: 0.9, orientation: 'vertical' },
    { kind: 'door', x: 6.5, y: 3.4, length: 0.8, orientation: 'vertical' },
    { kind: 'door', x: 6.5, y: 5.5, length: 0.8, orientation: 'vertical' },
    { kind: 'door', x: 4.9, y: 7, length: 1, orientation: 'horizontal' },
    { kind: 'window', x: 1.2, y: 0, length: 2, orientation: 'horizontal' },
    { kind: 'window', x: 4.2, y: 0, length: 1.6, orientation: 'horizontal' },
    { kind: 'window', x: 0, y: 2.6, length: 1.8, orientation: 'vertical' },
    { kind: 'window', x: 8, y: 0, length: 1.6, orientation: 'horizontal' },
    { kind: 'window', x: 11, y: 1, length: 1.4, orientation: 'vertical' },
    { kind: 'window', x: 11, y: 5.4, length: 1.2, orientation: 'vertical' },
  ],
};

export const SAMPLE_NEW_FURNITURE = [
  { room_id: 'n1', name: 'Sofa', x: 0.8, y: 2.5, w: 2.2, h: 0.95 },
  { room_id: 'n1', name: 'Table', x: 1.3, y: 3.9, w: 1.2, h: 0.6 },
  { room_id: 'n1', name: 'Dining', x: 4, y: 2.5, w: 1.7, h: 0.95 },
  { room_id: 'n1', name: 'Kitchen', x: 0.3, y: 6.0, w: 3.8, h: 0.6 },
  { room_id: 'n1', name: 'Island', x: 4.4, y: 4.5, w: 1.5, h: 0.8 },
  { room_id: 'n2', name: 'Bed', x: 8.1, y: 1.1, w: 1.7, h: 1.7 },
  { room_id: 'n2', name: 'Wardrobe', x: 10.2, y: 1.3, w: 0.6, h: 1.4 },
  { room_id: 'n3', name: 'Bath', x: 9.2, y: 4.1, w: 1.6, h: 0.75 },
  { room_id: 'n3', name: 'Vanity', x: 7.2, y: 4.3, w: 1.0, h: 0.5 },
  { room_id: 'n4', name: 'Desk', x: 8.4, y: 5.75, w: 1.7, h: 0.7 },
];
