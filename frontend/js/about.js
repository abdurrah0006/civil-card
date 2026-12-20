
import { mountShell, motion } from './ui.js';

mountShell();
function animate() {
  motion(gsap => {
    gsap.from('.foundry-specs article', { opacity: 0, y: 18, duration: .55, stagger: .12, clearProps: 'transform,opacity',
      scrollTrigger: { trigger: '.foundry-specs', start: 'clamp(top 89%)', once: true } });
    gsap.from('.foundry-timeline li', { opacity: 0, y: 12, duration: .45, stagger: .08, clearProps: 'transform,opacity',
      scrollTrigger: { trigger: '.foundry-timeline', start: 'clamp(top 89%)', once: true } });
  });
}
if (document.readyState === 'complete') animate();
else window.addEventListener('load', animate, { once: true });
