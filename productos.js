const SHEET_URL = "https://docs.google.com/spreadsheets/d/e/2PACX-1vS02ENtcg8PoDQ8rIsUqjDJqXxwbDjsDEOqbSdMAGUIY4U_6ruB1N2M-UcXaWFJbEgZe-J4Yk4asPKP/pub?gid=727495021&single=true&output=csv";
const BASE_IMG = "https://kaleth77.github.io/kpreloj/img/";

function parsearCSV(texto) {
  const filas = texto.trim().split("\n");
  const encabezados = filas[0].split(",").map(e => e.trim());
  return filas.slice(1).map(fila => {
    // Manejo de comas dentro de comillas
    const valores = [];
    let actual = "";
    let dentroComillas = false;
    for (let c of fila) {
      if (c === '"') { dentroComillas = !dentroComillas; }
      else if (c === ',' && !dentroComillas) { valores.push(actual.trim()); actual = ""; }
      else { actual += c; }
    }
    valores.push(actual.trim());
    const obj = {};
    encabezados.forEach((enc, i) => obj[enc] = valores[i] || "");
    return obj;
  });
}

// ===== CSS DEL CARRUSEL Y COLORES (se inyecta solo, no hay que tocar style.css) =====
(function () {
  const css = `
  .card .slider-wrap { position: relative; }
  .card .slider { display: flex; overflow-x: auto; scroll-snap-type: x mandatory; scrollbar-width: none; -webkit-overflow-scrolling: touch; }
  .card .slider::-webkit-scrollbar { display: none; }
  .card .slider img { flex: 0 0 100%; width: 100%; scroll-snap-align: center; cursor: zoom-in; }
  .card .sl-btn { position: absolute; top: 50%; transform: translateY(-50%); width: 30px; height: 30px; padding: 0; margin: 0; border-radius: 50%; background: rgba(0,0,0,0.65); color: #E5B80B; border: 1px solid rgba(229,184,11,0.6); font-size: 18px; line-height: 1; display: flex; align-items: center; justify-content: center; z-index: 6; }
  .card .sl-btn:hover { background: #E5B80B; color: #000; }
  .card .sl-prev { left: 6px; }
  .card .sl-next { right: 6px; }
  .card .sl-dots { position: absolute; bottom: 8px; left: 0; right: 0; display: flex; justify-content: center; gap: 5px; z-index: 6; pointer-events: none; }
  .card .sl-dot { width: 7px; height: 7px; border-radius: 50%; background: rgba(255,255,255,0.45); }
  .card .sl-dot.activo { background: #E5B80B; }
  .card .colores-wrap { padding: 0 10px 8px; }
  .card .colores-titulo { font-size: 12px; color: #E5B80B; font-weight: 600; margin-bottom: 6px; }
  .card .colores-lista { display: flex; flex-wrap: wrap; justify-content: center; gap: 6px; }
  .card .color-chip { width: auto; margin: 0; padding: 5px 12px; font-size: 12px; font-weight: 600; background: transparent; color: #E5B80B; border: 1px solid rgba(229,184,11,0.5); border-radius: 20px; }
  .card .color-chip:hover { background: rgba(229,184,11,0.15); color: #E5B80B; }
  .card .color-chip.activo { background: #E5B80B; color: #1a1400; }
  .card .colores-wrap.falta .color-chip { border-color: #ff6b6b; }
  `;
  const st = document.createElement("style");
  st.textContent = css;
  document.head.appendChild(st);
})();

// ===== DATOS DE CADA CARD (para no meter textos raros dentro del onclick) =====
window.kpCards = window.kpCards || {};
let kpContador = 0;

function listaPorComa(texto) {
  return (texto || "").split(",").map(x => x.trim()).filter(x => x !== "");
}

function crearCard(producto) {
  const uid = "kp" + (++kpContador);

  // Imagen puede traer varias separadas por coma: "a.jpg, b.jpg, c.jpg"
  const imagenes = listaPorComa(producto.imagen).map(n => BASE_IMG + n);
  const imgUrl = imagenes[0];
  // Colores: "Negro, Dorado" -> cada color apunta a la foto en la misma posición
  // (solo si hay igual cantidad de colores que de fotos).
  // También se puede decir la foto a mano: "Negro:3" = color Negro, foto número 3.
  const coloresRaw = listaPorComa(producto.colores);
  const mismaCantidad = coloresRaw.length === imagenes.length;
  const coloresInfo = coloresRaw.map((c, i) => {
    const m = c.match(/^(.*?)\s*:\s*(\d+)$/);
    if (m) return { label: m[1].trim(), foto: Math.min(parseInt(m[2]), imagenes.length) - 1 };
    return { label: c, foto: mismaCantidad ? i : -1 };
  });
  const colores = coloresInfo.map(c => c.label);
  // Precio por foto: si "precio" trae varios valores por coma y hay uno por cada foto,
  // cada foto tiene su propio precio (y su propio nombre si "nombre" también viene por coma).
  const preciosFoto = listaPorComa(producto.precio).map(n => parseInt(n));
  const variantes = imagenes.length > 1
    && preciosFoto.length === imagenes.length
    && preciosFoto.every(n => !isNaN(n));
  let nombresFoto = [];
  if (variantes) {
    const nn = listaPorComa(producto.nombre);
    nombresFoto = nn.length === imagenes.length ? nn : imagenes.map(() => producto.nombre);
  }
  const nombreInicial = variantes ? nombresFoto[0] : producto.nombre;
  const precioNum = variantes ? preciosFoto[0] : parseInt(producto.precio);

  // noDisponible es opcional: si tiene cualquier valor no vacío (x, ., 1, etc.) se considera marcado
  const noDisponible = producto.noDisponible && producto.noDisponible.trim() !== "";

  // precioRebaja es opcional: si viene vacío, null o no es un número válido, no hay oferta
  const tieneRebaja = !variantes
    && producto.precioRebaja
    && producto.precioRebaja.trim() !== ""
    && !isNaN(parseInt(producto.precioRebaja))
    && parseInt(producto.precioRebaja) > 0
    && parseInt(producto.precioRebaja) < precioNum;

  const precioRebajaNum = tieneRebaja ? parseInt(producto.precioRebaja) : null;
  const precioCobrar = tieneRebaja ? precioRebajaNum : precioNum;

  const precioFormato = "$" + precioNum.toLocaleString('es-CO');
  const precioRebajaFormato = tieneRebaja ? "$" + precioRebajaNum.toLocaleString('es-CO') : "";

  const descripcion = (producto.descripcion || "").trim();
  // ID único para el checkbox de "ver más"
  const descId = "desc_" + uid;

  window.kpCards[uid] = {
    nombre: nombreInicial,
    variantes: variantes,
    nombres: nombresFoto,
    precios: preciosFoto,
    precioCobrar: precioCobrar,
    precioTexto: tieneRebaja ? precioRebajaFormato : precioFormato,
    imagenes: imagenes,
    colorElegido: ""
  };

  const bloquePrecio = tieneRebaja
    ? `<div class="precio-rebaja-wrap">
         <span class="precio-original-tachado">${precioFormato}</span>
         <span class="precio-valor precio-oferta">${precioRebajaFormato}</span>
       </div>`
    : `<div class="precio-valor" id="${uid}-precio">${precioFormato}</div>`;

  const badgeOferta = tieneRebaja ? `<span class="badge-oferta">OFERTA</span>` : "";
  const badgeNoDisponible = noDisponible ? `<span class="badge-no-disponible">NO DISPONIBLE</span>` : "";

  const bloqueDescripcion = descripcion
    ? (descripcion.length > 60
        ? `<input type="checkbox" id="${descId}" class="desc-toggle-check">
           <div class="descripcion-wrap">
             <p class="descripcion-producto">${descripcion}</p>
             <label for="${descId}" class="desc-ver-mas">Ver más</label>
             <label for="${descId}" class="desc-ver-menos">Ver menos</label>
           </div>`
        : `<p class="descripcion-producto descripcion-corta">${descripcion}</p>`)
    : "";

  // Carrusel: si hay 1 sola imagen se ve igual que antes (sin flechas ni puntos)
  const varias = imagenes.length > 1;
  const bloqueImagenes = `
    <div class="slider-wrap">
      <div class="slider" id="${uid}-slider">
        ${imagenes.map((u, i) => `<img src="${u}" loading="lazy" onclick="abrirImagen(this)" alt="${variantes ? nombresFoto[i] : producto.nombre}">`).join("")}
      </div>
      ${varias ? `
        <button type="button" class="sl-btn sl-prev" onclick="deslizar('${uid}', -1)" aria-label="Anterior">&#10094;</button>
        <button type="button" class="sl-btn sl-next" onclick="deslizar('${uid}', 1)" aria-label="Siguiente">&#10095;</button>
        <div class="sl-dots" id="${uid}-dots">
          ${imagenes.map((_, i) => `<span class="sl-dot${i === 0 ? ' activo' : ''}"></span>`).join("")}
        </div>` : ""}
    </div>`;

  const bloqueColores = (colores.length > 0 && !noDisponible)
    ? `<div class="colores-wrap" id="${uid}-colores">
         <div class="colores-titulo">Elige tu color:</div>
         <div class="colores-lista">
           ${colores.map((c, i) => `<button type="button" class="color-chip" onclick="elegirColor('${uid}', ${i}, this)">${c}</button>`).join("")}
         </div>
       </div>`
    : "";
  window.kpCards[uid].colores = colores;
  window.kpCards[uid].fotosColor = coloresInfo.map(c => c.foto);
  window.kpCards[uid].fotoColor = -1;

  // Si está marcado como no disponible, no se muestran los botones de carrito/consultar/comprar
  const bloqueAcciones = noDisponible
    ? `<div class="acciones-card">
        <span class="texto-no-disponible">No disponible</span>
      </div>`
    : `<div class="acciones-card">
        <a href="#" class="precio" onclick="accionCard('${uid}', 'carrito'); return false;">
          🛒 Agregar al carrito
        </a>
        <a href="#" class="btn-consultar" onclick="accionCard('${uid}', 'consultar'); return false;">
          💬 Preguntar por producto
        </a>
        <a href="#" class="btn-comprar" onclick="accionCard('${uid}', 'comprar'); return false;">
          🛍️ Comprar ya
        </a>
      </div>`;

  return `
    <div class="card${noDisponible ? ' card-no-disponible' : ''}">
      ${badgeOferta}
      ${badgeNoDisponible}
      ${bloqueImagenes}
      <h3 id="${uid}-titulo">${nombreInicial}</h3>
      ${bloqueDescripcion}
      ${bloquePrecio}
      ${bloqueColores}
      ${bloqueAcciones}
    </div>
  `;
}

// ===== FUNCIONES DEL CARRUSEL =====
function indiceActual(uid) {
  const sl = document.getElementById(uid + "-slider");
  if (!sl || !sl.clientWidth) return 0;
  return Math.round(sl.scrollLeft / sl.clientWidth);
}

function deslizar(uid, dir) {
  const sl = document.getElementById(uid + "-slider");
  const total = window.kpCards[uid].imagenes.length;
  if (!sl) return;
  let i = indiceActual(uid) + dir;
  if (i >= total) i = 0;          // da la vuelta al final
  if (i < 0) i = total - 1;       // y al principio
  sl.scrollTo({ left: i * sl.clientWidth, behavior: "smooth" });
}

// Si la card tiene precio/nombre por foto, los cambia según la foto que se ve
function sincronizarVariante(uid) {
  const d = window.kpCards[uid];
  if (!d || !d.variantes) return;
  const i = Math.min(Math.max(indiceActual(uid), 0), d.imagenes.length - 1);
  d.nombre = d.nombres[i];
  d.precioCobrar = d.precios[i];
  d.precioTexto = "$" + d.precios[i].toLocaleString('es-CO');
  const t = document.getElementById(uid + "-titulo");
  const pr = document.getElementById(uid + "-precio");
  if (t) t.textContent = d.nombre;
  if (pr) pr.textContent = d.precioTexto;
}

// Actualiza los puntos cuando se desliza con el dedo o con las flechas
document.addEventListener("scroll", function (e) {
  const sl = e.target;
  if (!sl || !sl.classList || !sl.classList.contains("slider")) return;
  const uid = sl.id.replace("-slider", "");
  const dots = document.getElementById(uid + "-dots");
  if (!dots) return;
  const i = Math.round(sl.scrollLeft / sl.clientWidth);
  Array.from(dots.children).forEach((d, n) => d.classList.toggle("activo", n === i));
  sincronizarVariante(uid);
}, true);

// ===== COLORES Y ACCIONES =====
function elegirColor(uid, i, btn) {
  const datos = window.kpCards[uid];
  datos.colorElegido = datos.colores[i];
  datos.fotoColor = datos.fotosColor[i];
  if (datos.fotoColor >= 0) {
    const sl = document.getElementById(uid + "-slider");
    if (sl) sl.scrollTo({ left: datos.fotoColor * sl.clientWidth, behavior: "smooth" });
  }
  const wrap = document.getElementById(uid + "-colores");
  wrap.classList.remove("falta");
  wrap.querySelectorAll(".color-chip").forEach(b => b.classList.remove("activo"));
  btn.classList.add("activo");
}

function accionCard(uid, tipo) {
  sincronizarVariante(uid);
  const d = window.kpCards[uid];

  // Si el producto tiene colores, hay que elegir uno (para carrito y comprar)
  if (d.colores.length > 0 && d.colorElegido === "" && tipo !== "consultar") {
    const wrap = document.getElementById(uid + "-colores");
    if (wrap) wrap.classList.add("falta");
    alert("Elige un color primero 🎨");
    return;
  }

  const nombreFinal = d.colorElegido ? d.nombre + " - " + d.colorElegido : d.nombre;
    // Si el color tiene su foto, se manda esa; si no, la que se está viendo
  const imgActual = (d.fotoColor >= 0 ? d.imagenes[d.fotoColor] : null)
    || d.imagenes[indiceActual(uid)] || d.imagenes[0];

  if (tipo === "consultar") {
    consultar(nombreFinal, d.precioTexto, imgActual);
    return;
  }

  agregarAlCarrito(nombreFinal, d.precioCobrar, imgActual);
  if (tipo === "comprar") comprarWhatsApp();
}

function cargarProductos(categoria) {
  const contenedor = document.getElementById("productos");
  contenedor.innerHTML = "<p style='color:#d4af37; padding:20px;'>Cargando productos...</p>";

  fetch(SHEET_URL)
    .then(res => res.text())
    .then(csv => {
      const todos = parsearCSV(csv);

      const filtrados = todos.filter(p =>
        p.categoria &&
        p.categoria.trim().toLowerCase() === categoria.toLowerCase() &&
        p.nombre &&
        p.imagen
      );

      if (filtrados.length === 0) {
        contenedor.innerHTML = "<p style='color:#d4af37; padding:20px;'>No hay productos en esta categoría aún.</p>";
        return;
      }

      // Guardamos los productos originales de esta categoría
      window.productosCategoria = filtrados;

      // Mostramos los productos normalmente
      mostrarProductos(filtrados);
    })
    .catch(err => {
      console.error("Error cargando productos:", err);
      contenedor.innerHTML = "<p style='color:red; padding:20px;'>Error cargando productos. Revisa la consola.</p>";
    });
}


function mostrarProductos(productos) {
  const contenedor = document.getElementById("productos");

  if (productos.length === 0) {
    contenedor.innerHTML = "<p style='color:#d4af37; padding:20px;'>No se encontraron productos.</p>";
    return;
  }

  contenedor.innerHTML = productos.map(crearCard).join("");
}


// Aplicar buscador y filtros de precio
function aplicarFiltros() {
  const productos = window.productosCategoria || [];

  const texto = document.getElementById("buscarProducto")?.value
    .trim()
    .toLowerCase() || "";

  const precioMinTexto = document.getElementById("precioMin")?.value;
  const precioMaxTexto = document.getElementById("precioMax")?.value;

  const precioMin = precioMinTexto !== ""
    ? parseInt(precioMinTexto)
    : null;

  const precioMax = precioMaxTexto !== ""
    ? parseInt(precioMaxTexto)
    : null;

  const filtrados = productos.filter(producto => {

    // Buscar en cualquier parte del nombre
    const nombre = (producto.nombre || "").toLowerCase();

    const coincideNombre = nombre.includes(texto);

    // Usar precio de rebaja si existe; si no, precio normal
    const tieneRebaja =
      producto.precioRebaja &&
      producto.precioRebaja.trim() !== "" &&
      !isNaN(parseInt(producto.precioRebaja)) &&
      parseInt(producto.precioRebaja) > 0 &&
      parseInt(producto.precioRebaja) < parseInt(producto.precio);

    const precio = tieneRebaja
      ? parseInt(producto.precioRebaja)
      : parseInt(producto.precio);

    const coincideMin =
      precioMin === null || precio >= precioMin;

    const coincideMax =
      precioMax === null || precio <= precioMax;

    return coincideNombre && coincideMin && coincideMax;
  });

  mostrarProductos(filtrados);
}


// Activar los filtros cuando se escriba o cambie un precio
document.addEventListener("DOMContentLoaded", function () {

  const buscar = document.getElementById("buscarProducto");
  const precioMin = document.getElementById("precioMin");
  const precioMax = document.getElementById("precioMax");
  const limpiar = document.getElementById("limpiarFiltros");

  if (buscar) {
    buscar.addEventListener("input", aplicarFiltros);
  }

  if (precioMin) {
    precioMin.addEventListener("input", aplicarFiltros);
  }

  if (precioMax) {
    precioMax.addEventListener("input", aplicarFiltros);
  }

  if (limpiar) {
    limpiar.addEventListener("click", function () {
      buscar.value = "";
      precioMin.value = "";
      precioMax.value = "";

      aplicarFiltros();
    });
  }
});
