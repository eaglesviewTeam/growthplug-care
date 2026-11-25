import { useEffect, useRef, useState } from 'react';

/** The pixel width of an element, kept up to date, so charts can draw at their real size and keep their text readable. */
export function useElementWidth<Element extends HTMLElement>(fallback = 320) {
  const reference = useRef<Element | null>(null);
  const [width, setWidth] = useState(fallback);
  useEffect(() => {
    const element = reference.current;
    if (!element) return;
    const update = () => setWidth(Math.max(240, Math.round(element.getBoundingClientRect().width)));
    update();
    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return { reference, width };
}
