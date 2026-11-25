import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Undo / redo for a design. `value` is a memoised snapshot of everything undoable; `restore(snapshot)`
 * puts a snapshot back into state. Changes that follow each other within `groupMs` (a drag, a slider,
 * typing) become one step. Call reset() just before loading or starting a design: the next state change
 * is taken as the new starting point instead of an undoable step.
 */
export default function useUndo(value, restore, { limit = 80, groupMs = 450 } = {}) {
  const past = useRef([]);
  const future = useRef([]);
  const last = useRef(value);
  const skip = useRef(false);
  const pendingReset = useRef(false);
  const grouping = useRef(false);
  const timer = useRef(null);
  const [, setTick] = useState(0);           // re-render so canUndo / canRedo stay current

  useEffect(() => {
    if (value === last.current) return;
    if (pendingReset.current) {
      pendingReset.current = false; skip.current = false;
      past.current = []; future.current = []; last.current = value; setTick((t) => t + 1);
      return;
    }
    if (skip.current) { skip.current = false; last.current = value; setTick((t) => t + 1); return; }
    if (!grouping.current) {
      past.current.push(last.current);
      if (past.current.length > limit) past.current.shift();
      future.current = [];
      grouping.current = true;
      setTick((t) => t + 1);
    }
    clearTimeout(timer.current);
    timer.current = setTimeout(() => { grouping.current = false; }, groupMs);
    last.current = value;
  }, [value, limit, groupMs]);

  useEffect(() => () => clearTimeout(timer.current), []);

  const undo = useCallback(() => {
    if (!past.current.length) return false;
    const prev = past.current.pop();
    future.current.push(last.current);
    grouping.current = false; clearTimeout(timer.current);
    skip.current = true;
    restore(prev);
    return true;
  }, [restore]);

  const redo = useCallback(() => {
    if (!future.current.length) return false;
    const next = future.current.pop();
    past.current.push(last.current);
    grouping.current = false; clearTimeout(timer.current);
    skip.current = true;
    restore(next);
    return true;
  }, [restore]);

  const reset = useCallback(() => {
    past.current = []; future.current = [];
    grouping.current = false; clearTimeout(timer.current);
    pendingReset.current = true;
    setTick((t) => t + 1);
  }, []);

  return { undo, redo, reset, canUndo: past.current.length > 0, canRedo: future.current.length > 0 };
}

/** Ctrl/⌘ Z = undo, Ctrl/⌘ Shift Z or Ctrl Y = redo — ignored while typing in a field */
export function useUndoKeys(undo, redo) {
  useEffect(() => {
    const onKey = (e) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      const tag = (e.target && e.target.tagName) || '';
      if (/INPUT|TEXTAREA|SELECT/.test(tag) || (e.target && e.target.isContentEditable)) return;
      const k = e.key.toLowerCase();
      if (k === 'z' && !e.shiftKey) { e.preventDefault(); undo(); }
      else if ((k === 'z' && e.shiftKey) || k === 'y') { e.preventDefault(); redo(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [undo, redo]);
}
