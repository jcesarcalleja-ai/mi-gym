'use strict';
// ================= Sistema de diseño: iconos y componentes =================
// Iconos de línea (trazo 2, estilo Lucide) para toda la app. Nada de emojis como iconos.
const IC = {
  camara: '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3z"/><circle cx="12" cy="13" r="3.5"/>',
  galeria: '<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="9" cy="9" r="2"/><path d="M21 15l-3.5-3.5L7 21"/>',
  ia: '<path d="M12 3l1.9 4.6L18.5 9.5l-4.6 1.9L12 16l-1.9-4.6L5.5 9.5l4.6-1.9z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/>',
  pesa: '<path d="M6.5 6.5v11M17.5 6.5v11M3 9.5v5M21 9.5v5M6.5 12h11"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  checkC: '<circle cx="12" cy="12" r="9"/><path d="M8 12.5l2.8 2.8L16.5 9.5"/>',
  llama: '<path d="M12 22c4 0 7-2.8 7-7 0-3.5-2.2-5.6-3.6-7.6-.6 2-1.8 3-3 3.2.6-3.4-1-6.3-3.4-8.6C9.2 5.4 5 8.4 5 15c0 4.2 3 7 7 7z"/>',
  der: '<path d="M9 6l6 6-6 6"/>', izq: '<path d="M15 6l-6 6 6 6"/>',
  mas: '<path d="M12 5v14M5 12h14"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>',
  ajustes: '<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>',
  nota: '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/>',
  sube: '<path d="M12 19V5M6 11l6-6 6 6"/>', baja: '<path d="M12 5v14M6 13l6 6 6-6"/>', igual: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  aviso: '<path d="M12 3l10 18H2z"/><path d="M12 10v4M12 17.5v.5"/>',
  idea: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.8.8 1 1.5 1 2.5h6c0-1 .2-1.7 1-2.5A6 6 0 0 0 12 3z"/>',
  comida: '<path d="M7 3v8M5 3v5a2 2 0 0 0 4 0V3M7 11v10M17 3c-2 1.5-3 4-3 7h3v11"/>',
  cuerpo: '<circle cx="12" cy="4.5" r="2"/><path d="M5 9l7 1.5L19 9M12 10.5V15M9 21l3-6 3 6"/>',
  play: '<path d="M7 4.5v15l12-7.5z"/>',
  enviar: '<path d="M4 12l16-8-6 16-2.5-6.5z"/>',
  basura: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
  trofeo: '<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"/>',
  rayo: '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>',
  reloj: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  campana: '<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20.5a2.2 2.2 0 0 0 4 0"/>',
  grafica: '<path d="M4 19h16M6 15l4-5 3 3 6-7"/>',
  sol: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  luna: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
  galleta: '<circle cx="12" cy="12" r="9"/><path d="M8.5 9h.01M14 8h.01M15.5 13h.01M10 14.5h.01M12 11.5h.01"/>',
  casa: '<path d="M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z"/>',
  lista: '<path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01"/>',
  calendario: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  nube: '<path d="M7 18h10.5a4.5 4.5 0 0 0 .6-8.96A6 6 0 0 0 6.4 10.2 4 4 0 0 0 7 18z"/>',
  corazon: '<path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.3a4.3 4.3 0 0 1 7.5 2.5C19.5 15.4 12 20 12 20z"/>',
  archivo: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M12 11v6M9.5 14.5L12 17l2.5-2.5"/>',
  reinicio: '<path d="M4 12a8 8 0 1 0 2.4-5.7M4 4v4h4"/>',
  diana: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r=".8"/>',
  pasos: '<path d="M7.5 3.5c1.7 0 2.6 2 2.6 4.3S9.3 13 7.5 13 4.8 10.2 4.8 7.8 5.8 3.5 7.5 3.5zM5.3 15.5h4.4v1.3a2.2 2.2 0 0 1-4.4 0zM16.5 7.5c1.7 0 2.7 2.4 2.7 4.7s-.9 4.8-2.7 4.8-2.6-2.4-2.6-4.8.9-4.7 2.6-4.7zM14.3 19h4.4v.3a2.2 2.2 0 0 1-4.4 0z"/>',
  bascula: '<rect x="3.5" y="3.5" width="17" height="17" rx="5"/><path d="M8.3 9.5a5.2 5.2 0 0 1 7.4 0L13.3 12"/>',
};
const ic = (n, s = 20, extra = '') => `<svg class="ic" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${extra}>${IC[n] || ''}</svg>`;

// Fotos: aparecen con un fundido cuando terminan de cargar (el hueco gris oscuro se ve mientras tanto)
document.addEventListener('load', e => { if (e.target.tagName === 'IMG') e.target.classList.add('ok'); }, true);
// Estado vacío: icono + frase + (opcional) botón de acción
function vacio(icono, titulo, texto, boton, id) {
  return `<div class="vacio"><span class="vacio-ic">${ic(icono, 28)}</span><div class="t2">${titulo}</div><div>${texto}</div>${boton ? `<button class="btn pri" id="${id}">${boton}</button>` : ''}</div>`;
}
// Etiqueta de widget (dirección A): icono + texto en el color del dato; `der` va a la derecha, en gris
const etiquetaWidget = (color, icono, texto, der = '') => `<div class="wt" style="--c:${color}">${ic(icono, 16)}<span class="sp">${texto}</span>${der}</div>`;
// Anillo de progreso (calorías)
function anillo(v, max, tam = 132, grosor = 12, color = 'var(--acc)', centro = '') {
  const r = (tam - grosor) / 2, C = 2 * Math.PI * r, p = Math.max(0, Math.min(1, max ? v / max : 0));
  return `<div class="anillo" style="width:${tam}px;height:${tam}px"><svg width="${tam}" height="${tam}" viewBox="0 0 ${tam} ${tam}"><circle cx="${tam / 2}" cy="${tam / 2}" r="${r}" fill="none" stroke="var(--s3)" stroke-width="${grosor}"/>
    <circle cx="${tam / 2}" cy="${tam / 2}" r="${r}" fill="none" stroke="${color}" stroke-width="${grosor}" stroke-linecap="round" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - p)}" transform="rotate(-90 ${tam / 2} ${tam / 2})" style="transition:stroke-dashoffset .6s cubic-bezier(.2,.8,.2,1)"/></svg><div class="anillo-c">${centro}</div></div>`;
}
// Fila de macro con barra fina
function macro(nombre, v, max, color) {
  return `<div class="macro"><div class="macro-h"><span><i class="punto" style="background:${color}"></i>${nombre}</span><span><b>${Math.round(v)}</b><span class="t-ter">/${max} g</span></span></div><div class="barra"><i style="width:${Math.min(100, max ? v / max * 100 : 0)}%;background:${color}"></i></div></div>`;
}
// Chip de variación (+/-) con semántica de bueno/malo
function delta(d, ud, menosEsMejor) {
  if (!d) return '';
  const bueno = (d < 0) === !!menosEsMejor;
  return `<span class="delta ${bueno ? 'ok' : 'mal'}">${ic(d > 0 ? 'sube' : 'baja', 11)}${kg(Math.abs(d))}${ud ? ' ' + ud : ''}</span>`;
}
// Botón flotante del entrenador IA: abajo a la derecha. Para no tapar nada se aparta al bajar y vuelve al subir
// o al llegar arriba o abajo del todo; si la pantalla casi no se desplaza, se queda siempre.
let yFab = 0;
function apartarFab() {
  const b = document.getElementById('fab'); if (!b) return;
  const max = document.documentElement.scrollHeight - innerHeight, y = Math.max(0, Math.min(scrollY, max)); // sin el rebote del iPhone
  if (max < 120 || y < 8 || y > max - 8) { b.classList.remove('aparta'); yFab = y; return; }
  if (Math.abs(y - yFab) < 12) return; // un temblor del dedo no lo hace parpadear
  b.classList.toggle('aparta', y > yFab); yFab = y;
}
addEventListener('scroll', apartarFab, { passive: true });
// En reposo, si debajo tiene un control (✓, ✕, «+», Añadir…), se asoma por el borde en vez de pisarlo
let tAsoma = 0;
function asomarFab() {
  const b = document.getElementById('fab'); if (!b || document.hidden) return;
  const x = b.offsetLeft, y = b.offsetTop, w = b.offsetWidth; if (!w) return; // offset*: el sitio de siempre, sin contar la transición
  const pisa = $$('#app button:not(.plato-del), #app input, #app select, #app summary').some(e => { const r = e.getBoundingClientRect();
    return r.width > 0 && r.width < innerWidth * 0.6 && r.right > x + 4 && r.left < x + w && r.bottom > y + 4 && r.top < y + w - 4; });
  b.classList.toggle('asoma', pisa);
}
const asomarLuego = () => { clearTimeout(tAsoma); tAsoma = setTimeout(asomarFab, 180); };
addEventListener('scroll', asomarLuego, { passive: true }); addEventListener('resize', asomarLuego);
new MutationObserver(asomarLuego).observe(document.getElementById('app'), { childList: true, subtree: true });
// Desplazamiento que hace la app sola (no su dedo): el botón no se esconde
function moverA(y) { scrollTo(0, y); yFab = scrollY; const b = document.getElementById('fab'); if (b) b.classList.remove('aparta'); }
function fab() {
  if ($('#fab')) return;
  const b = document.createElement('button');
  b.id = 'fab'; b.setAttribute('aria-label', 'Preguntar al entrenador IA');
  b.innerHTML = ic('ia', 26);
  b.onclick = () => abrirEntrenador();
  document.body.appendChild(b); asomarLuego();
}
// Tarjeta "entreno de hoy" (maqueta A): texto grande a la izquierda y la foto de la primera máquina fundida a la derecha
function foco(d, idBoton, etiqueta) {
  const e0 = d.ejercicios[0] && ej(d.ejercicios[0].ej);
  return `<div class="foco">${e0 && e0.img ? `<div class="foco-img"><img src="fotos/${esc(e0.img)}" alt=""></div><span class="foco-luz" aria-hidden="true"></span>` : ''}<div class="foco-txt"><span class="foco-tag"><i></i>${etiqueta}</span><div class="foco-t">${esc(d.nombre)}</div>
    <div class="foco-meta"><span>${ic('reloj', 14)}~${minutos(d)} min</span><span>${ic('pesa', 14)}${d.ejercicios.length} ejercicios</span></div>
    <button class="foco-btn" id="${idBoton}">Empezar ${ic('der', 14)}</button></div></div>`;
}

// ================= Movimiento =================
// Reglas (crítica 1, sección 4): solo transform/opacity, salidas al 70 % de la entrada, nada bloquea el toque,
// y con "reducir movimiento" no se anima nada (los contadores enseñan el valor final).
const reducido = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } };
const E_OUT = 'cubic-bezier(.2,.8,.2,1)', E_IN = 'cubic-bezier(.4,0,1,1)', E_SPRING = 'cubic-bezier(.34,1.56,.64,1)';
// Formatea como el texto original (coma decimal; punto de miles si lo llevaba)
function fmtComo(v, dec, miles) {
  let t = (Math.round(v * 10 ** dec) / 10 ** dec).toFixed(dec);
  let [e, d] = t.split('.'); if (miles) e = e.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return d ? `${e},${d}` : e;
}
// Contador: la cifra sube de 0 a `hasta` en 600 ms (easeOutCubic). Sin `hasta`, usa la cifra que ya pone el elemento
// (o data-cuenta) y al acabar deja el texto exacto que tenía. Nunca en un campo editable.
function contar(el, hasta, ms = 600, retardo = 0) {
  if (!el || /^(INPUT|TEXTAREA)$/.test(el.tagName)) return;
  const final = hasta != null ? null : el.textContent;
  const txt = String(hasta != null ? hasta : (el.dataset.cuenta || final)).trim();
  const m = txt.match(/^([−-]?)(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d+))?$/); if (!m) return;
  const miles = m[2].includes('.'), dec = (m[3] || '').length, fin = +(m[2].replace(/\./g, '') + (dec ? '.' + m[3] : '')) * (m[1] ? -1 : 1);
  const poner = v => { el.textContent = fmtComo(v, dec, miles).replace(/^-/, '−'); };
  const acabar = () => { if (final != null) el.textContent = final; else poner(fin); };
  if (reducido() || !fin) { acabar(); return; }
  poner(0);
  const f = x => 1 - Math.pow(1 - x, 3);
  setTimeout(() => {
    const t0 = performance.now();
    const paso = t => { if (!el.isConnected) return; const p = Math.min(1, (t - t0) / ms); if (p < 1) { poner(fin * f(p)); requestAnimationFrame(paso); } else acabar(); };
    requestAnimationFrame(paso);
  }, retardo);
}
// Pop con muelle (✓, iconos, insignias)
function pop(el, retardo = 0) {
  if (!el || reducido() || !el.animate) return;
  el.animate([{ transform: 'scale(.6)', opacity: 0 }, { transform: 'scale(1.12)', opacity: 1, offset: .6 }, { transform: 'none', opacity: 1 }], { duration: 280, delay: retardo, easing: E_SPRING, fill: 'backwards' });
}
// Retardo de un elemento dentro de la cascada de su pantalla (para que lo de dentro se llene cuando aparece su tarjeta)
const retardoDe = el => { const c = el.closest('.cae'); return c ? (+c.style.getPropertyValue('--i') || 0) * 40 + 120 : 120; };
// Datos que se llenan: anillos desde 0, barras desde la izquierda (60 ms entre ellas), pasos desde abajo, cifras que cuentan
// y los iconos marcados con data-pop hacen pop. Sirve para cualquier raíz (una pantalla, una hoja, una tarjeta).
// Un anillo o una cifra pueden pedir su duración (data-ms) y un retardo extra (data-d), p. ej. los anillos de Inicio.
function llenar(root) {
  if (!root || reducido() || !root.animate) return;
  $$('.anillo circle[stroke-dasharray]', root).forEach(c => {
    const C = +c.getAttribute('stroke-dasharray'), v = +c.getAttribute('stroke-dashoffset');
    if (!(C > 0) || v >= C) return;
    c.animate([{ strokeDashoffset: C + 'px' }, { strokeDashoffset: v + 'px' }], { duration: +c.dataset.ms || 600, delay: retardoDe(c) + (+c.dataset.d || 0), easing: E_OUT, fill: 'backwards' });
  });
  let k = 0;
  $$('.barra i, .prog i, .mo-b i', root).forEach(b => {
    b.animate([{ transform: 'scaleX(0)' }, { transform: 'none' }], { duration: 600, delay: retardoDe(b) + Math.min(k++, 8) * 60, easing: E_OUT, fill: 'backwards' });
  });
  $$('.ps-d i, .sue-d i', root).forEach((b, i) => b.animate([{ transform: 'scaleY(0)' }, { transform: 'none' }], { duration: 600, delay: retardoDe(b) + i * 40, easing: E_OUT, fill: 'backwards' }));
  $$('[data-cuenta]', root).forEach(el => contar(el, null, +el.dataset.ms || 600, retardoDe(el)));
  $$('[data-pop]', root).forEach((el, i) => pop(el, retardoDe(el) + 200 + i * 60));
}
// Entrada de una pantalla: fundido de #app y sus bloques en cascada (40 ms; del 9.º en adelante sin animar), y luego llenar().
// render() la llama solo al cambiar de pestaña (no al repintar por un dato).
function entrada(root) {
  if (!root) return;
  root.classList.remove('entra'); void root.offsetWidth; root.classList.add('entra');
  if (reducido()) return;
  let i = 0;
  [...root.children].forEach(el => { if (el.matches('.top')) return; if (i < 8) { el.style.setProperty('--i', i); el.classList.add('cae'); } i++; });
  llenar(root);
}

// ================= Barra de título plegable (iOS) =================
// El título grande se va con el scroll y, cuando pasa por debajo de la barra, aparece una barra fija con el título a 17 px.
// Mira el título que haya en cada momento (las pantallas se repintan solas), así que no hay que avisarla.
let btitPend = false;
function barraTitulo() {
  let b = $('#btit');
  if (!b) {
    b = document.createElement('div'); b.id = 'btit'; b.setAttribute('aria-hidden', 'true'); b.innerHTML = '<span></span>';
    b.onclick = () => scrollTo({ top: 0, behavior: reducido() ? 'auto' : 'smooth' });
    document.body.appendChild(b);
    addEventListener('scroll', () => { if (!btitPend) { btitPend = true; requestAnimationFrame(() => { btitPend = false; barraTitulo(); }); } }, { passive: true });
  }
  const t = $('#app .head .titulo'), tope = (parseFloat(getComputedStyle(document.body).paddingTop) || 0) + 44;
  const on = !!t && !$('#app .top') && t.getBoundingClientRect().bottom < tope;
  if (on && b.firstChild.textContent !== t.textContent) b.firstChild.textContent = t.textContent;
  b.classList.toggle('on', on);
}

// ================= Diálogos propios (sustituyen a confirm() y prompt()) =================
// dialogo({titulo, texto, si, no, peligro, campo}) → Promise<boolean>. Va encima de todo (también de las hojas) y no las cierra.
// Tocar fuera o Escape = cancelar. campo: texto de solo lectura para copiar (en lugar de prompt()).
function dialogo({ titulo, texto = '', si = 'Aceptar', no = 'Cancelar', peligro = false, campo = null } = {}) {
  return new Promise(resolver => {
    const antes = document.activeElement;
    const bg = document.createElement('div'); bg.className = 'dlg-bg';
    bg.innerHTML = `<div class="velo"></div><div class="dlg" role="alertdialog" aria-modal="true" aria-labelledby="dlgT"${texto ? ' aria-describedby="dlgX"' : ''}>
      <div class="dlg-t" id="dlgT">${esc(titulo)}</div>${texto ? `<div class="dlg-x" id="dlgX">${esc(texto)}</div>` : ''}
      ${campo != null ? `<textarea class="campo dlg-c" readonly rows="3">${esc(campo)}</textarea>` : ''}
      <div class="dlg-b">${no ? `<button class="btn" data-r="0">${esc(no)}</button>` : ''}<button class="btn ${peligro ? 'peligro' : 'pri'}" data-r="1">${esc(si)}</button></div></div>`;
    let hecho = false;
    const cerrar = r => {
      if (hecho) return; hecho = true; removeEventListener('keydown', tecla, true);
      const fin = () => { bg.remove(); if (antes && antes.focus && antes.isConnected) try { antes.focus({ preventScroll: true }); } catch (e) {} };
      if (reducido()) fin(); else { bg.classList.add('sale'); setTimeout(fin, 160); }
      resolver(r);
    };
    const tecla = e => { if (e.key === 'Escape') { e.stopPropagation(); cerrar(false); } };
    addEventListener('keydown', tecla, true);
    $('.velo', bg).onclick = () => cerrar(false);
    $$('[data-r]', bg).forEach(b => b.onclick = () => cerrar(b.dataset.r === '1'));
    document.body.appendChild(bg);
    const c = $('.dlg-c', bg); if (c) { c.focus(); c.select(); } else $('[data-r="1"]', bg).focus({ preventScroll: true });
  });
}
// Confirmación corta de una acción (por defecto, destructiva: botón en rojo)
const confirmar = (titulo, texto = '', si = 'Borrar', peligro = true) => dialogo({ titulo, texto, si, peligro });
