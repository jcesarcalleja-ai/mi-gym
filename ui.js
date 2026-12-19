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
  grafica: '<path d="M4 19h16M6 15l4-5 3 3 6-7"/>',
  sol: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  luna: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
  galleta: '<circle cx="12" cy="12" r="9"/><path d="M8.5 9h.01M14 8h.01M15.5 13h.01M10 14.5h.01M12 11.5h.01"/>',
  casa: '<path d="M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z"/>',
  lista: '<path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01"/>',
  calendario: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>',
};
const ic = (n, s = 20, extra = '') => `<svg class="ic" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${extra}>${IC[n] || ''}</svg>`;

// Fotos: aparecen con un fundido cuando terminan de cargar (el hueco gris oscuro se ve mientras tanto)
document.addEventListener('load', e => { if (e.target.tagName === 'IMG') e.target.classList.add('ok'); }, true);
// Estado vacío: icono + frase + (opcional) botón de acción
function vacio(icono, titulo, texto, boton, id) {
  return `<div class="vacio"><span class="vacio-ic">${ic(icono, 28)}</span><div class="t2">${titulo}</div><div>${texto}</div>${boton ? `<button class="btn pri" id="${id}">${boton}</button>` : ''}</div>`;
}
// Anillo de progreso (calorías)
function anillo(v, max, tam = 132, grosor = 12, color = 'var(--acc)', centro = '') {
  const r = (tam - grosor) / 2, C = 2 * Math.PI * r, p = Math.max(0, Math.min(1, max ? v / max : 0));
  return `<div class="anillo" style="width:${tam}px;height:${tam}px"><svg width="${tam}" height="${tam}" viewBox="0 0 ${tam} ${tam}"><circle cx="${tam / 2}" cy="${tam / 2}" r="${r}" fill="none" stroke="var(--s3)" stroke-width="${grosor}"/>
    <circle cx="${tam / 2}" cy="${tam / 2}" r="${r}" fill="none" stroke="${color}" stroke-width="${grosor}" stroke-linecap="round" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - p)}" transform="rotate(-90 ${tam / 2} ${tam / 2})" style="transition:stroke-dashoffset .6s cubic-bezier(.2,.8,.2,1)"/></svg><div class="anillo-c">${centro}</div></div>`;
}
// Fila de macro con barra fina
function macro(nombre, v, max, color) {
  return `<div class="macro"><div class="macro-h"><span><i class="punto" style="background:${color}"></i>${nombre}</span><span><b>${Math.round(v)}</b><span class="t-ter"> / ${max} g</span></span></div><div class="barra"><i style="width:${Math.min(100, max ? v / max * 100 : 0)}%;background:${color}"></i></div></div>`;
}
// Chip de variación (+/-) con semántica de bueno/malo
function delta(d, ud, menosEsMejor) {
  if (!d) return '';
  const bueno = (d < 0) === !!menosEsMejor;
  return `<span class="delta ${bueno ? 'ok' : 'mal'}">${ic(d > 0 ? 'sube' : 'baja', 11)}${kg(Math.abs(d))}${ud ? ' ' + ud : ''}</span>`;
}
// Botón flotante del entrenador IA: siempre visible abajo a la derecha
// Botón flotante del entrenador IA: siempre visible abajo a la derecha
function fab() {
  if ($('#fab')) return;
  const b = document.createElement('button');
  b.id = 'fab'; b.setAttribute('aria-label', 'Preguntar al entrenador IA');
  b.innerHTML = ic('ia', 26);
  b.onclick = () => abrirEntrenador();
  document.body.appendChild(b);
}
// Tarjeta "entreno de hoy": texto y botón a la izquierda, foto a la derecha
function foco(d, idBoton, etiqueta) {
  const e0 = d.ejercicios[0] && ej(d.ejercicios[0].ej);
  return `<div class="foco"><div class="foco-txt"><span class="foco-tag"><i></i>${etiqueta}</span><div class="foco-t">${esc(d.nombre)}</div>
    <div class="foco-meta"><span>${ic('reloj', 14)}~${minutos(d)} min</span><span>${ic('pesa', 14)}${d.ejercicios.length} ejercicios</span></div>
    <button class="foco-btn" id="${idBoton}">Empezar ${ic('der', 14)}</button></div>${e0 && e0.img ? `<div class="foco-img"><img src="fotos/${e0.img}" alt=""></div>` : ''}</div>`;
}
