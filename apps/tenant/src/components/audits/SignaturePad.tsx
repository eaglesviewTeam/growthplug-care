'use client';

import { useEffect, useRef } from 'react';
import { SIGNATURE_MAX_LENGTH } from '@growthplug-care/shared-types';
import { toast } from '@growthplug-care/shared-ui';

interface SignaturePadProps {
  label: string;
  /** The saved signature as a PNG data URL, or an empty string. */
  value: string;
  disabled: boolean;
  onChange: (value: string) => void;
}

const WIDTH = 600;
const HEIGHT = 180;

function paintBackground(context: CanvasRenderingContext2D) {
  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, WIDTH, HEIGHT);
  context.strokeStyle = '#1f2a24';
  context.lineWidth = 2.5;
  context.lineCap = 'round';
  context.lineJoin = 'round';
}

/** A finger or mouse signature. It is white with dark ink so it reads the same in any theme. */
export function SignaturePad({ label, value, disabled, onChange }: SignaturePadProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const lastEmitted = useRef('');

  // Redraw only when the value changed from outside (loading a saved answer, or clearing).
  useEffect(() => {
    const context = canvas.current?.getContext('2d');
    if (!context || value === lastEmitted.current) return;
    paintBackground(context);
    if (value) {
      const image = new Image();
      image.onload = () => context.drawImage(image, 0, 0, WIDTH, HEIGHT);
      image.src = value;
    }
    lastEmitted.current = value;
  }, [value]);

  useEffect(() => {
    const context = canvas.current?.getContext('2d');
    if (context && !value) paintBackground(context);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const point = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    return { x: ((event.clientX - box.left) / box.width) * WIDTH, y: ((event.clientY - box.top) / box.height) * HEIGHT };
  };

  function start(event: React.PointerEvent<HTMLCanvasElement>) {
    if (disabled) return;
    const context = canvas.current?.getContext('2d');
    if (!context) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drawing.current = true;
    const { x, y } = point(event);
    context.beginPath();
    context.moveTo(x, y);
    context.lineTo(x + 0.1, y + 0.1);
    context.stroke();
  }

  function move(event: React.PointerEvent<HTMLCanvasElement>) {
    if (!drawing.current) return;
    const context = canvas.current?.getContext('2d');
    if (!context) return;
    const { x, y } = point(event);
    context.lineTo(x, y);
    context.stroke();
  }

  function finish() {
    if (!drawing.current || !canvas.current) return;
    drawing.current = false;
    const next = canvas.current.toDataURL('image/png');
    if (next.length > SIGNATURE_MAX_LENGTH) {
      toast('That signature is too detailed to save. Clear it and sign again more simply.', 'error');
      return;
    }
    lastEmitted.current = next;
    onChange(next);
  }

  function clear() {
    const context = canvas.current?.getContext('2d');
    if (context) paintBackground(context);
    lastEmitted.current = '';
    onChange('');
  }

  return (
    <div>
      <canvas
        ref={canvas}
        width={WIDTH}
        height={HEIGHT}
        role="img"
        aria-label={`${label}: ${value ? 'signed' : 'not signed yet'}`}
        onPointerDown={start}
        onPointerMove={move}
        onPointerUp={finish}
        onPointerCancel={finish}
        style={{ width: '100%', maxWidth: 600, aspectRatio: `${WIDTH} / ${HEIGHT}`, border: '1px dashed var(--border)', borderRadius: 12, touchAction: 'none', background: '#fff', cursor: disabled ? 'default' : 'crosshair' }}
      />
      <div className="row between" style={{ maxWidth: 600, marginTop: '.4rem' }}>
        <span className="muted small-text">{disabled ? (value ? 'Signed' : 'Not signed') : 'Sign with your finger or mouse.'}</span>
        {!disabled ? <button type="button" className="btn small" onClick={clear} disabled={!value}>Clear signature</button> : null}
      </div>
    </div>
  );
}
