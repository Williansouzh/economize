// Script da landing page. Fica num arquivo (e não dentro do HTML) para a
// Content-Security-Policy não precisar liberar scripts inline (deploy/security-headers.caddy).

// Versão e tamanho do APK publicado (deploy/publish-apk.sh grava esse arquivo).
fetch('/download/version.json', { cache: 'no-store' })
  .then(r => r.ok ? r.json() : null)
  .then(v => {
    if (!v) return;
    const mb = bytes => Math.round(bytes / 1048576);
    document.querySelectorAll('.js-meta').forEach(el => {
      el.textContent = `Versão ${v.version} · ${mb(v.size)} MB · Android ${v.minAndroid}+`;
    });
    if (v.universalSize) {
      document.querySelectorAll('.js-universal').forEach(el => {
        el.textContent += ` (${mb(v.universalSize)} MB)`;
      });
    }
  })
  .catch(() => {});

// Movimento da página. Tudo aqui é enfeite: sem JS, o conteúdo aparece inteiro e parado.
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const root = document.documentElement;

if ('IntersectionObserver' in window) {
  root.classList.add('js');
  const io = new IntersectionObserver(entries => entries.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
  }), { rootMargin: '0px 0px -40px 0px' });
  // Observa o pai dos títulos: recortado por inteiro, o próprio título nunca "aparece".
  document.querySelectorAll('.reveal').forEach(el => io.observe(el));
  const titles = new IntersectionObserver(entries => entries.forEach(e => {
    if (!e.isIntersecting) return;
    e.target.querySelectorAll(':scope > .rise').forEach(t => t.classList.add('in'));
    titles.unobserve(e.target);
  }), { rootMargin: '0px 0px -15% 0px' });
  new Set([...document.querySelectorAll('.rise')].map(t => t.parentElement)).forEach(el => titles.observe(el));
}

// Sequência presa: um celular só, que troca de tela e de cor junto com o texto ao lado.
const story = document.querySelector('.story');
const chapters = [...document.querySelectorAll('.chapter')];
const wide = matchMedia('(min-width: 901px) and (min-height: 600px)');
let pin, shots = [], current = -1;

function show(i) {
  if (i === current) return;
  current = i;
  chapters.forEach((c, n) => c.classList.toggle('on', n === i));
  shots.forEach((img, n) => img.classList.toggle('on', n <= i));
  story.querySelector('.story-body').style.backgroundColor = chapters[i].dataset.color;
  pin.firstElementChild.style.transform = `rotateY(${i % 2 ? 14 : -14}deg) rotateX(4deg)`;
}

function setup() {
  const on = wide.matches && !calm;
  story.classList.toggle('pinned', on);
  if (on && !pin) {
    pin = document.createElement('div');
    pin.className = 'pin';
    pin.setAttribute('aria-hidden', 'true');
    pin.innerHTML = '<div class="phone"><div class="screen"></div></div>';
    shots = chapters.map(c => {
      const img = c.querySelector('img').cloneNode();
      img.alt = '';
      pin.querySelector('.screen').append(img);
      return img;
    });
    story.querySelector('.story-body').append(pin);
    current = -1;
  } else if (!on && pin) {
    pin.remove();
    pin = null;
    story.querySelector('.story-body').style.backgroundColor = '';
  }
  onScroll();
}

function onScroll() {
  root.style.setProperty('--scroll', calm ? 0 : Math.min(scrollY, innerHeight));
  if (!pin) return;
  // capítulo cujo centro está mais perto do meio da tela
  let best = 0, gap = Infinity;
  chapters.forEach((c, i) => {
    const r = c.getBoundingClientRect();
    const d = Math.abs(r.top + r.height / 2 - innerHeight / 2);
    if (d < gap) { gap = d; best = i; }
  });
  show(best);
}

let ticking = false;
addEventListener('scroll', () => {
  if (ticking) return;
  ticking = true;
  requestAnimationFrame(() => { ticking = false; onScroll(); });
}, { passive: true });
wide.addEventListener('change', setup);
setup();

// O celular da capa acompanha o mouse.
const stage = document.querySelector('.stage');
if (stage && !calm && matchMedia('(pointer: fine)').matches) {
  const hero = document.querySelector('.hero');
  hero.addEventListener('pointermove', e => {
    stage.style.setProperty('--ry', `${-16 + (e.clientX / innerWidth - 0.5) * 30}deg`);
    stage.style.setProperty('--rx', `${6 - (e.clientY / innerHeight - 0.5) * 16}deg`);
  });
  hero.addEventListener('pointerleave', () => { stage.style.removeProperty('--ry'); stage.style.removeProperty('--rx'); });
}

// Faixa de recursos: a segunda cópia existe só para o laço não ter emenda.
const marquee = document.querySelector('.marquee');
if (marquee && !calm) {
  const copy = marquee.firstElementChild.cloneNode(true);
  copy.setAttribute('aria-hidden', 'true');
  marquee.append(copy);
  marquee.classList.add('run');
}
