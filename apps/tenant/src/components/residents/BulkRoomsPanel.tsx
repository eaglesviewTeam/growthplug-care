'use client';

import { useRef, useState } from 'react';
import { SelectField, SideSlider, TextAreaField, toast } from '@growthplug-care/shared-ui';
import { BULK_ROOM_EXAMPLE, BULK_ROOM_HEADER, BULK_ROOM_TEMPLATE } from '../../constants/bulk-rooms';
import { services } from '../../lib/api';
import { parseBulkRooms } from '../../lib/bulk-rooms';
import { downloadText } from '../../lib/download';
import { messageOf } from '../../lib/validation';
import { useCareHomeStore } from '../../store/care-home.store';

/** Adds many rooms in one go: paste lines or choose a CSV file. Each line is checked first, and only a clean list is saved. */
export function BulkRoomsPanel({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const homes = useCareHomeStore((state) => state.homes);
  const contextHomeId = useCareHomeStore((state) => state.careHomeId);
  const file = useRef<HTMLInputElement>(null);
  const [careHomeId, setCareHomeId] = useState(contextHomeId || (homes.length === 1 ? homes[0].id : ''));
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const rows = parseBulkRooms(text);
  const problems = rows.filter((row) => row.problem);

  async function save() {
    setBusy(true);
    let added = 0;
    const failed: string[] = [];
    for (const row of rows) {
      try {
        await services.residents.createRoom({ careHomeId, name: row.name, floor: row.floor, roomType: row.roomType, capacity: row.capacity, notes: '' });
        added += 1;
      } catch (error) {
        failed.push(`${row.name}: ${messageOf(error)}`);
      }
    }
    setBusy(false);
    if (added) onSaved();
    if (failed.length) {
      toast(`${added} added. ${failed.length} not added: ${failed.slice(0, 3).join('; ')}`, 'error');
      setText(rows.filter((row) => failed.some((entry) => entry.startsWith(`${row.name}:`))).map((row) => [row.name, row.floor, row.roomType, row.capacity].join(',')).join('\n'));
    } else {
      toast(`${added} room${added === 1 ? '' : 's'} added.`);
      onClose();
    }
  }

  return (
    <SideSlider title="Add many rooms" open onClose={onClose} footer={<><button type="button" className="btn" onClick={onClose}>Cancel</button><button type="button" className="btn primary" onClick={save} disabled={busy || !careHomeId || !rows.length || problems.length > 0}>{busy ? 'Adding…' : `Add ${rows.length || ''} room${rows.length === 1 ? '' : 's'}`}</button></>}>
      <SelectField label="Care home" value={careHomeId} onChange={setCareHomeId} options={homes.map((home) => ({ value: home.id, label: home.name }))} placeholder="Choose a home" required />
      <p className="muted small-text">One room per line: <code>{BULK_ROOM_HEADER}</code>. Floor, kind and beds may be left out (they become a single room with one bed).</p>
      <div className="row" style={{ gap: '.5rem', marginBottom: '.75rem' }}>
        <button type="button" className="btn small" onClick={() => downloadText(BULK_ROOM_TEMPLATE, 'rooms-template.csv')}>Download a template</button>
        <input ref={file} type="file" accept=".csv,text/csv,text/plain" hidden aria-label="Choose a CSV file" onChange={(event) => event.target.files?.[0]?.text().then(setText)} />
        <button type="button" className="btn small" onClick={() => file.current?.click()}>Choose a CSV file</button>
      </div>
      <TextAreaField label="Rooms" value={text} onChange={setText} rows={8} hint={`For example: ${BULK_ROOM_EXAMPLE.split("\n")[0]}`} />
      {rows.length ? (
        <>
          <p className="small-text"><strong>{rows.length}</strong> room{rows.length === 1 ? '' : 's'} found{problems.length ? `, ${problems.length} need fixing` : ', all look fine'}.</p>
          {problems.length ? <ul className="timeline">{problems.map((row) => <li key={row.line}><span className="badge a">Line {row.line}</span><div>{row.name || '(no name)'}: {row.problem}</div></li>)}</ul> : null}
        </>
      ) : null}
    </SideSlider>
  );
}
