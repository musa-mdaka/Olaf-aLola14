import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';

gsap.registerPlugin(ScrollTrigger);

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

/**
 * Wires Lenis smooth scrolling directly into GSAP's ticker and ScrollTrigger.
 * Automatically disables smooth scroll if user prefers reduced motion.
 */
export function useLenisScroll(enabled = true) {
  const lenisRef = useRef<Lenis | null>(null);

  useEffect(() => {
    if (!enabled || prefersReducedMotion()) return;

    const lenis = new Lenis({
      duration: 1.05,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
      touchMultiplier: 1.4,
      prevent: (node) =>
        Boolean(
          node.closest('[data-lenis-prevent]') ||
            node.closest('[role="dialog"]'),
        ),
    });

    lenisRef.current = lenis;
    lenis.on('scroll', ScrollTrigger.update);

    const tick = (time: number) => {
      lenis.raf(time * 1000);
    };
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);

    return () => {
      gsap.ticker.remove(tick);
      lenis.destroy();
      lenisRef.current = null;
    };
  }, [enabled]);

  return lenisRef;
}

/**
 * Animates elements matching `[data-gsap="reveal"]` inside a container with
 * GPU-only opacity/transform transitions, cleanly scoped with gsap.context().
 */
export function useSectionMotion(depsKey: string) {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const root = containerRef.current;
    if (!root || prefersReducedMotion()) return;

    const ctx = gsap.context(() => {
      const heroItems = root.querySelectorAll('[data-gsap="hero"]');
      if (heroItems.length > 0) {
        gsap.fromTo(
          heroItems,
          { opacity: 0, y: 18 },
          {
            opacity: 1,
            y: 0,
            duration: 0.65,
            stagger: 0.06,
            ease: 'power3.out',
            clearProps: 'transform,opacity',
          },
        );
      }

      const cards = root.querySelectorAll('[data-gsap="reveal"]');
      cards.forEach((el) => {
        gsap.fromTo(
          el,
          { opacity: 0, y: 20 },
          {
            opacity: 1,
            y: 0,
            duration: 0.6,
            ease: 'power2.out',
            clearProps: 'transform,opacity',
            scrollTrigger: {
              trigger: el,
              start: 'top 90%',
              once: true,
            },
          },
        );
      });

      const counters = root.querySelectorAll<HTMLElement>('[data-gsap-count]');
      counters.forEach((el) => {
        const target = Number(el.dataset.gsapCount);
        const suffix = el.dataset.gsapSuffix || '';
        if (!Number.isFinite(target) || target <= 0) return;
        const obj = { val: 0 };
        gsap.to(obj, {
          val: target,
          duration: 0.85,
          ease: 'power2.out',
          onUpdate: () => {
            el.textContent = `${Math.round(obj.val)}${suffix}`;
          },
          onComplete: () => {
            el.textContent = `${target}${suffix}`;
          },
        });
      });
    }, root);

    return () => ctx.revert();
  }, [depsKey]);

  return containerRef;
}
