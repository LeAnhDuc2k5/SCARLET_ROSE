'use client';

import { useCallback, useEffect, useRef, useState, type PointerEvent } from 'react';
import Link from 'next/link';
import { promo } from '../cms/media';

type Drag = { id: number; x: number; y: number; scroll: number; index: number; moved: boolean };
export function HeroCarousel({ banners }: { banners: string[] }) {
  const track = useRef<HTMLDivElement>(null);
  const current = useRef(0);
  const drag = useRef<Drag | null>(null);
  const suppressClick = useRef(false);
  const [index, setIndex] = useState(0);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [interacting, setInteracting] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [reduced, setReduced] = useState(false);
  const count = banners.length;
  const goTo = useCallback((next: number) => {
    if (!track.current || !count) return;
    const position = (next + count) % count;
    track.current.scrollTo({ left: position * track.current.clientWidth,
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }, [count]);

  useEffect(() => {
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const visibility = () => setHidden(document.hidden);
    const preference = () => setReduced(motion.matches);
    visibility(); preference();
    document.addEventListener('visibilitychange', visibility);
    motion.addEventListener('change', preference);
    return () => { document.removeEventListener('visibilitychange', visibility); motion.removeEventListener('change', preference); };
  }, []);
  useEffect(() => {
    if (count < 2 || hovered || focused || interacting || hidden || reduced) return;
    const timer = setInterval(() => goTo(current.current + 1), 6000);
    return () => clearInterval(timer);
  }, [count, hovered, focused, interacting, hidden, reduced, goTo]);
  useEffect(() => {
    const element = track.current;
    if (!element) return;
    let width = 0;
    const observer = new ResizeObserver(() => {
      if (element.clientWidth === width) return;
      width = element.clientWidth;
      element.scrollLeft = current.current * width;
    });
    observer.observe(element);
    let x = 0, y = 0;
    const start = (event: TouchEvent) => { x = event.touches[0].clientX; y = event.touches[0].clientY; };
    const move = (event: TouchEvent) => {
      if (event.touches.length !== 1) return;
      const dx = event.touches[0].clientX - x, dy = event.touches[0].clientY - y;
      const outward = (element.scrollLeft <= 1 && dx > 0)
        || (element.scrollLeft >= element.scrollWidth - element.clientWidth - 1 && dx < 0);
      if (outward && Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy) && event.cancelable) event.preventDefault();
    };
    // Preserve native swiping without triggering browser history at either end.
    element.addEventListener('touchstart', start, { passive: true });
    element.addEventListener('touchmove', move, { passive: false });
    return () => { observer.disconnect(); element.removeEventListener('touchstart', start); element.removeEventListener('touchmove', move); };
  }, []);
  function endDrag(event: PointerEvent<HTMLDivElement>, cancelled = false) {
    const movement = drag.current;
    if (!movement || movement.id !== event.pointerId) return;
    drag.current = null;
    delete event.currentTarget.dataset.dragging;
    if (movement.moved) {
      const dx = event.clientX - movement.x;
      const distance = Math.min(60, event.currentTarget.clientWidth * .12);
      const next = movement.index + (!cancelled && Math.abs(dx) > distance ? (dx < 0 ? 1 : -1) : 0);
      goTo(Math.max(0, Math.min(count - 1, next)));
      if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
      setTimeout(() => { suppressClick.current = false; }, 0);
    }
    setInteracting(false);
  }
  return <section className="hero"
    onPointerEnter={event => { if (event.pointerType === 'mouse') setHovered(true); }}
    onPointerLeave={event => {
      if (event.pointerType !== 'mouse') return;
      setHovered(false);
      if (drag.current && !drag.current.moved) { drag.current = null; setInteracting(false); }
    }}
    onFocusCapture={event => { if (event.target.matches(':focus-visible')) setFocused(true); }}
    onBlurCapture={event => { if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false); }}>
    <div className="hero-track" ref={track} role="region" aria-roledescription="trình chiếu"
      aria-label={'Banner chính SCARLET ROSE, ' + (index + 1) + ' / ' + count} tabIndex={0}
      onScroll={event => {
        if (!event.currentTarget.clientWidth) return;
        const next = Math.max(0, Math.min(count - 1, Math.round(event.currentTarget.scrollLeft / event.currentTarget.clientWidth)));
        current.current = next; setIndex(next);
      }}
      onTouchStart={() => { setFocused(false); setInteracting(true); }}
      onTouchEnd={event => { if (!event.touches.length) setInteracting(false); }}
      onTouchCancel={() => setInteracting(false)}
      onPointerDown={event => {
        if (event.pointerType === 'touch' || event.button !== 0) return;
        suppressClick.current = false; setFocused(false); setInteracting(true);
        drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, scroll: event.currentTarget.scrollLeft, index: current.current, moved: false };
      }}
      onPointerMove={event => {
        const movement = drag.current;
        if (!movement || movement.id !== event.pointerId) return;
        const dx = event.clientX - movement.x, dy = event.clientY - movement.y;
        if (!movement.moved && (Math.abs(dx) <= 8 || Math.abs(dx) <= Math.abs(dy))) return;
        if (!movement.moved) { movement.moved = true; event.currentTarget.focus({ preventScroll: true }); event.currentTarget.dataset.dragging = 'true'; event.currentTarget.setPointerCapture(event.pointerId); }
        event.preventDefault(); suppressClick.current = true;
        event.currentTarget.scrollLeft = movement.scroll - dx;
      }}
      onPointerUp={event => endDrag(event)} onPointerCancel={event => endDrag(event, true)}
      onLostPointerCapture={event => { if (drag.current) endDrag(event, true); }}
      onDragStart={event => event.preventDefault()}
      onClickCapture={event => { if (suppressClick.current) { event.preventDefault(); event.stopPropagation(); suppressClick.current = false; } }}
      onKeyDown={event => {
        if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
        event.preventDefault(); event.currentTarget.focus(); setFocused(true);
        goTo(current.current + (event.key === 'ArrowLeft' ? -1 : 1));
      }}>
      {banners.map((url, item) => <Link className={'hero-link' + (index === item ? ' is-active' : '')} href="/danh-muc/nu" key={url}
        draggable={false} tabIndex={index === item ? 0 : -1} aria-hidden={index !== item}>
        <img className="hero-img" src={url} draggable={false} loading={item === 0 ? 'eager' : 'lazy'}
          fetchPriority={item === 0 ? 'high' : 'auto'} width={1672} height={941}
          alt={url === promo ? 'Khuyến mãi Giáng Sinh SCARLET ROSE' : 'Bộ sưu tập thời trang SCARLET ROSE'} />
      </Link>)}
    </div>
    <div className="dots" aria-hidden="true">{banners.map((url, item) => <span key={url} className={index === item ? 'active' : ''} />)}</div>
  </section>;
}
