const API = '/api';

// ---------- Utilidades ----------
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const getPath = (o, p) => p.split('.').reduce((a, k) => (a == null ? a : a[k]), o);
function setPath(o, p, v) {
  const ks = p.split('.');
  ks.slice(0, -1).reduce((a, k) => (a[k] = a[k] || {}), o)[ks[ks.length - 1]] = v;
}
function aplanar(o, pref = '', out = {}) {
  for (const [k, v] of Object.entries(o)) {
    const key = pref ? `${pref}.${k}` : k;
    if (Array.isArray(v)) out[key] = v.join(', ');
    else if (v && typeof v === 'object') aplanar(v, key, out);
    else out[key] = v;
  }
  return out;
}
const fmt = (v) => (typeof v === 'string' && /^\d{4}-\d\d-\d\dT/.test(v) ? v.slice(0, 10) : v);

function aviso(texto, error = false) {
  const m = document.getElementById('mensaje');
  m.textContent = texto;
  m.className = error ? 'error' : '';
  m.style.display = 'block';
  setTimeout(() => (m.style.display = 'none'), 3500);
}

async function api(ruta, opciones = {}) {
  const r = await fetch(API + ruta, { headers: { 'Content-Type': 'application/json' }, ...opciones });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.error ? `${data.error}${data.campos ? ': ' + data.campos.join(', ') : ''}` : 'Error en la solicitud');
  return data;
}

function tablaHtml(filas, cols, acciones) {
  if (!filas.length) return '<p class="vacio">Sin resultados.</p>';
  const th = cols.map((c) => `<th>${esc(c.l)}</th>`).join('') + (acciones ? '<th>Acciones</th>' : '');
  const trs = filas.map((f, i) => {
    const tds = cols.map((c) => `<td>${esc(fmt(f[c.k]))}</td>`).join('');
    const ac = acciones ? `<td><button class="editar" data-i="${i}" data-a="editar">Editar</button> <button class="peligro" data-i="${i}" data-a="borrar">Eliminar</button></td>` : '';
    return `<tr>${tds}${ac}</tr>`;
  }).join('');
  return `<div class="tabla-wrap"><table><thead><tr>${th}</tr></thead><tbody>${trs}</tbody></table></div>`;
}

// ---------- CRUD de las 3 colecciones ----------
const ENTIDADES = {
  clientes: { titulo: 'Clientes', campos: [
    { n: 'nombre', l: 'Nombre' }, { n: 'correo', l: 'Correo', t: 'email' }, { n: 'telefono', l: 'Teléfono' },
    { n: 'direccion.departamento', l: 'Departamento' }, { n: 'direccion.municipio', l: 'Municipio' },
    { n: 'direccion.detalle', l: 'Detalle', opcional: true } ] },
  repartidores: { titulo: 'Repartidores', campos: [
    { n: 'nombre', l: 'Nombre' }, { n: 'telefono', l: 'Teléfono' },
    { n: 'estado', l: 'Estado', opciones: ['activo', 'inactivo'] },
    { n: 'vehiculo.tipo', l: 'Tipo de vehículo' }, { n: 'vehiculo.placa', l: 'Placa' } ] },
  envios: { titulo: 'Envíos', campos: [
    { n: 'codigo_rastreo', l: 'Código de rastreo' }, { n: 'cliente_id', l: 'ID cliente' },
    { n: 'repartidor_id', l: 'ID repartidor', opcional: true }, { n: 'ruta_id', l: 'ID ruta', opcional: true },
    { n: 'destino.departamento', l: 'Departamento destino' }, { n: 'destino.municipio', l: 'Municipio destino' },
    { n: 'peso_kg', l: 'Peso (kg)', t: 'number' }, { n: 'costo', l: 'Costo ($)', t: 'number' },
    { n: 'estado', l: 'Estado', opciones: ['pendiente', 'en_ruta', 'entregado', 'devuelto'] },
    { n: 'fecha_envio', l: 'Fecha de envío', t: 'date', opcional: true },
    { n: 'fecha_entrega', l: 'Fecha de entrega', t: 'date', opcional: true } ] },
};

function vistaCrud(clave) {
  const ent = ENTIDADES[clave];
  const cont = document.getElementById('contenido');
  let filas = [];
  let editandoId = null;

  const inputs = ent.campos.map((c) => {
    const nombre = `f_${c.n}`;
    const campo = c.opciones
      ? `<select name="${nombre}">${c.opciones.map((o) => `<option value="${o}">${o}</option>`).join('')}</select>`
      : `<input name="${nombre}" type="${c.t || 'text'}" ${c.t === 'number' ? 'step="any"' : ''} ${c.opcional ? '' : 'required'}>`;
    return `<label>${esc(c.l)}${campo}</label>`;
  }).join('');

  cont.innerHTML = `
    <h2>${ent.titulo}</h2>
    <div class="tarjeta">
      <h3 id="titulo-form">Nuevo registro</h3>
      <form id="form"><div class="campos">${inputs}</div>
        <div class="acciones"><button class="primario" type="submit">Guardar</button>
        <button class="secundario" type="button" id="cancelar">Cancelar</button></div></form>
    </div>
    <div class="tarjeta"><div id="lista"></div></div>`;

  const form = document.getElementById('form');
  const cols = [{ k: '_id', l: 'ID' }, ...ent.campos.map((c) => ({ k: c.n, l: c.l }))];

  function limpiar() { form.reset(); editandoId = null; document.getElementById('titulo-form').textContent = 'Nuevo registro'; }

  async function cargar() {
    try {
      const docs = await api(`/${clave}`);
      filas = docs.map((d) => ({ ...aplanar(d), _raw: d }));
      document.getElementById('lista').innerHTML = tablaHtml(filas, cols, true);
    } catch (e) { aviso(e.message, true); }
  }

  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const body = {};
    for (const c of ent.campos) {
      let v = form.elements[`f_${c.n}`].value.trim();
      if (v === '') { if (c.opcional && editandoId) setPath(body, c.n, ''); continue; }
      if (c.t === 'number') v = Number(v);
      setPath(body, c.n, v);
    }
    try {
      if (editandoId) await api(`/${clave}/${editandoId}`, { method: 'PUT', body: JSON.stringify(body) });
      else await api(`/${clave}`, { method: 'POST', body: JSON.stringify(body) });
      aviso(editandoId ? 'Registro actualizado' : 'Registro creado');
      limpiar(); cargar();
    } catch (e) { aviso(e.message, true); }
  });

  document.getElementById('cancelar').addEventListener('click', limpiar);

  document.getElementById('lista').addEventListener('click', async (ev) => {
    const b = ev.target.closest('button[data-a]');
    if (!b) return;
    const doc = filas[Number(b.dataset.i)]._raw;
    if (b.dataset.a === 'editar') {
      editandoId = doc._id;
      for (const c of ent.campos) form.elements[`f_${c.n}`].value = String(fmt(getPath(doc, c.n)) ?? '').slice(0, c.t === 'date' ? 10 : undefined);
      document.getElementById('titulo-form').textContent = `Editando ${doc._id}`;
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else if (confirm(`¿Eliminar ${doc._id}?`)) {
      try { await api(`/${clave}/${doc._id}`, { method: 'DELETE' }); aviso('Registro eliminado'); cargar(); }
      catch (e) { aviso(e.message, true); }
    }
  });

  cargar();
}

// ---------- Las 5 búsquedas con filtros ----------
const BUSQUEDAS = [
  { titulo: 'Envíos pendientes o en ruta', ruta: '/busquedas/envios', filtros: [
    { n: 'estado', l: 'Estados (separados por coma)', v: 'pendiente,en_ruta' },
    { n: 'departamento', l: 'Departamento de destino' },
    { n: 'costoMin', l: 'Costo mínimo', t: 'number' }, { n: 'costoMax', l: 'Costo máximo', t: 'number' } ] },
  { titulo: 'Repartidores disponibles por zona', ruta: '/busquedas/repartidores-disponibles', filtros: [
    { n: 'disponibilidad', l: 'Disponibilidad', opciones: ['activo', 'inactivo'] },
    { n: 'zona', l: 'Zona (departamento o municipio)' } ] },
  { titulo: 'Pagos que requieren revisión', ruta: '/busquedas/pagos-revision', filtros: [
    { n: 'estado', l: 'Estados (separados por coma)', v: 'pendiente,fallido' },
    { n: 'montoMin', l: 'Monto mínimo', t: 'number' }, { n: 'montoMax', l: 'Monto máximo', t: 'number' },
    { n: 'metodo', l: 'Método de pago', opciones: ['', 'tarjeta', 'efectivo', 'transferencia'] } ] },
  { titulo: 'Clientes con más envíos y costo acumulado', ruta: '/busquedas/clientes-top', filtros: [
    { n: 'minEnvios', l: 'Mínimo de envíos', t: 'number', v: '1' }, { n: 'limite', l: 'Máximo de clientes', t: 'number', v: '10' } ] },
  { titulo: 'Repartidores con alto volumen de entregas', ruta: '/busquedas/repartidores-volumen', filtros: [
    { n: 'minEntregados', l: 'Mínimo de envíos entregados', t: 'number', v: '5' } ] },
];

function vistaBusquedas() {
  const cont = document.getElementById('contenido');
  cont.innerHTML = '<h2>Búsquedas con filtros</h2>' + BUSQUEDAS.map((b, i) => {
    const campos = b.filtros.map((f) => {
      const campo = f.opciones
        ? `<select name="${f.n}">${f.opciones.map((o) => `<option value="${o}">${o || '(todos)'}</option>`).join('')}</select>`
        : `<input name="${f.n}" type="${f.t || 'text'}" step="any" value="${esc(f.v || '')}">`;
      return `<label>${esc(f.l)}${campo}</label>`;
    }).join('');
    return `<div class="tarjeta"><h3>${esc(b.titulo)}</h3>
      <form data-i="${i}"><div class="campos">${campos}</div>
      <div class="acciones"><button class="primario" type="submit">Buscar</button></div></form>
      <div id="res-${i}" style="margin-top:12px"></div></div>`;
  }).join('');

  cont.querySelectorAll('form').forEach((form) => {
    form.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const b = BUSQUEDAS[Number(form.dataset.i)];
      const params = new URLSearchParams();
      new FormData(form).forEach((v, k) => { if (String(v).trim() !== '') params.set(k, String(v).trim()); });
      const destino = document.getElementById(`res-${form.dataset.i}`);
      try {
        const datos = await api(`${b.ruta}?${params}`);
        const filas = datos.map((d) => aplanar(d));
        const cols = filas.length ? Object.keys(filas[0]).map((k) => ({ k, l: k })) : [];
        destino.innerHTML = `<p><b>${filas.length}</b> resultado(s)</p>` + tablaHtml(filas, cols, false);
      } catch (e) { aviso(e.message, true); }
    });
  });
}

// ---------- Menú ----------
const VISTAS = [
  ...Object.keys(ENTIDADES).map((k) => ({ id: k, texto: ENTIDADES[k].titulo, abrir: () => vistaCrud(k) })),
  { id: 'busquedas', texto: 'Búsquedas', abrir: vistaBusquedas },
];
const menu = document.getElementById('menu');
VISTAS.forEach((v) => {
  const b = document.createElement('button');
  b.textContent = v.texto;
  b.addEventListener('click', () => {
    menu.querySelectorAll('button').forEach((x) => x.classList.remove('activo'));
    b.classList.add('activo');
    v.abrir();
  });
  menu.appendChild(b);
});
menu.firstChild.click();
