import { useState } from 'react';
import type { DragRowProps } from '../interfaces/framework.interface';
import { movedTo } from './framework-lines';

/**
 * Drag and drop reordering for a list. Each row spreads `rowProps(index)` and its handle `handleProps(index)`; dropping a
 * row onto another moves it there.
 * Arrow buttons should sit next to it for keyboard and touch users, since native drag does not work on every phone.
 */
export function useDragReorder<T>(list: T[], onReorder: (next: T[]) => void, enabled = true) {
  const [dragging, setDragging] = useState<number | null>(null);
  const [over, setOver] = useState<number | null>(null);
  /** Only a row whose handle is held can be dragged, so text inside the row can still be selected. */
  const [armed, setArmed] = useState<number | null>(null);
  const finish = () => { setDragging(null); setOver(null); setArmed(null); };
  const rowProps = (index: number): DragRowProps => ({
    draggable: enabled && armed === index,
    onDragStart: (event) => { setDragging(index); event.dataTransfer.effectAllowed = 'move'; event.dataTransfer.setData('text/plain', String(index)); },
    onDragOver: (event) => { if (dragging === null) return; event.preventDefault(); if (over !== index) setOver(index); },
    onDragLeave: () => setOver((current) => (current === index ? null : current)),
    onDrop: (event) => { event.preventDefault(); if (dragging !== null && dragging !== index) onReorder(movedTo(list, dragging, index)); finish(); },
    onDragEnd: finish,
    className: [dragging === index ? 'dragging' : '', over === index && dragging !== index ? 'drop-target' : ''].filter(Boolean).join(' '),
  });
  const handleProps = (index: number) => ({ onPointerDown: () => setArmed(index), onPointerUp: () => setArmed(null) });
  const step = (index: number, by: -1 | 1) => onReorder(movedTo(list, index, index + by));
  return { rowProps, handleProps, step };
}
