/**
 * Board edits shared by both designers. setBoard is a React state setter; every change marks the design unsaved.
 * Selection keys come from estimating.js lines; prices for catalogue items live in board.prices (exterior)
 * or in the interior design's price_overrides (passed in as setCatalogPrice).
 */
export function boardActions(setBoard, setDirty, setCatalogPrice) {
  const update = (fn) => { setBoard((b) => fn(b)); setDirty(true); };
  return {
    setSelection: (key, patch) => update((b) => ({ ...b, selections: { ...b.selections, [key]: { status: 'proposed', include: true, note: '', ...(b.selections[key] || {}), ...patch } } })),
    addCustom: (item) => update((b) => ({ ...b, custom_items: [...b.custom_items, item] })),
    removeCustom: (id) => update((b) => {
      const selections = { ...b.selections }; delete selections[`custom:${id}`];
      return { ...b, selections, custom_items: b.custom_items.filter((c) => c.id !== id) };
    }),
    setEstimate: (patch) => update((b) => ({ ...b, estimate: { ...b.estimate, ...patch } })),
    setMoodboard: (patch) => update((b) => ({ ...b, moodboard: { ...b.moodboard, ...patch } })),
    /** a price typed in the selections list: catalogue items, custom items and labour each keep it in their own place */
    setLinePrice: (line, price) => {
      if (line.customId) update((b) => ({ ...b, custom_items: b.custom_items.map((c) => (c.id === line.customId ? { ...c, unit_price: price } : c)) }));
      else if (line.labourId) update((b) => ({ ...b, estimate: { ...b.estimate, labour: b.estimate.labour.map((l) => (l.id === line.labourId ? { ...l, rate: price } : l)) } }));
      else if (line.catalogId) {
        if (setCatalogPrice) setCatalogPrice(line.catalogId, price);
        else update((b) => ({ ...b, prices: { ...b.prices, [line.catalogId]: price } }));
      }
    },
  };
}
