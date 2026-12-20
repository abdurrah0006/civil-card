
import { api } from './api.js';
import { mountStage } from './three-stage.js';
import { isLiveServer, pagePath } from './paths.js';
import { mountShell, factions, icon, collectionUrl, slabTile, wireTiles, emptyState, motion, note } from './ui.js';

mountShell();

const stage = document.querySelector('[data-hero-stage]');
const fallback = stage.querySelector('img');
mountStage(stage, { image: fallback.src }).catch(() => { /* The illustrated slab remains visible. */ });

const factionGrid = document.querySelector('[data-faction-grid]');
factionGrid.innerHTML = Object.entries(factions).map(([name, entry]) => `
  <a class="alliance" href="${collectionUrl(name)}" style="--faction:${entry.color}">
    <img src="${entry.image}" alt="" loading="lazy" decoding="async">
    ${icon(entry.icon)}${icon('diagonal')}
    <div class="alliance-text"><h3>${name}</h3><p>${entry.note}</p></div>
  </a>`).join('');

function choreography() {
  motion(gsap => {
    gsap.from('.manifesto > *', { y: 12, duration: .52, stagger: .055, ease: 'power2.out', clearProps: 'transform' });
    gsap.utils.toArray('.alliance').forEach(portal => {
      gsap.fromTo(portal.querySelector('img'), { yPercent: -5 }, {
        yPercent: 8, ease: 'none', scrollTrigger: { trigger: portal, start: 'top bottom', end: 'bottom top', scrub: .7 }
      });
    });
    gsap.fromTo('[data-marquee]', { xPercent: 0 }, {
      xPercent: -21, ease: 'none', scrollTrigger: { trigger: '.kinetic-band', start: 'top bottom', end: 'bottom top', scrub: 1 }
    });
    const drops = gsap.utils.toArray('[data-drops] .foil-tile');
    if (drops.length) gsap.from(drops, {
      opacity: 0, y: 22, duration: .58, stagger: .09, clearProps: 'transform,opacity',
      scrollTrigger: { trigger: '[data-drops]', start: 'clamp(top 90%)', once: true }
    });
  });
}

const rotation = document.querySelector('[data-drops]');
let drops = [];
wireTiles(rotation, () => drops);
const feed = document.querySelector('[data-telemetry="status"]');
async function populate() {
  try {
    const products = await api.products();
    drops = ['iron-man', 'black-panther', 'captain-america', 'scarlet-witch']
      .map(id => products.find(product => product.id === id)).filter(Boolean);
    rotation.innerHTML = drops.map(slabTile).join('') || emptyState('No active drops', 'The archive will display new issues when they are available.');
    document.querySelector('[data-telemetry="slabs"]').textContent = String(products.length).padStart(2, '0');
    document.querySelector('[data-telemetry="factions"]').textContent = String(new Set(products.map(product => product.faction)).size).padStart(2, '0');
    feed.innerHTML = isLiveServer ? '<i></i> Preview catalog' : '<i></i> Online';
  } catch (error) {
    feed.textContent = 'Unavailable';
    rotation.innerHTML = emptyState('Archive feed unavailable', error.message, pagePath('collections'), 'Open the archive');
  }
  if (document.readyState === 'complete') choreography();
  else window.addEventListener('load', choreography, { once: true });
}
void populate();

const dispatch = document.querySelector('#dispatch-form');
dispatch.addEventListener('submit', async event => {
  event.preventDefault();
  const button = dispatch.querySelector('button');
  const feedback = dispatch.querySelector('[data-feedback]');
  button.disabled = true;
  note(feedback, 'Saving your email…');
  try {
    await api.dispatch(dispatch.elements.email.value);
    dispatch.reset();
    note(feedback, 'You’re on the collector dispatch list.', 'success');
  } catch (error) {
    note(feedback, error.message, 'error');
  } finally {
    button.disabled = false;
  }
});
