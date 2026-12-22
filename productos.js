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

// Separa por un símbolo pero CONSERVA los huecos vacíos ("a,,c" -> ["a","","c"])
function listaConHuecos(texto, sep) {
  return (texto || "").split(sep).map(x => x.trim());
}

// Lee un producto y devuelve los datos de cada foto.
// - Producto normal: una sola "ficha" (precio, rebaja y descripción de toda la card).
// - Producto con precio por foto (precios por coma = cantidad de fotos): una ficha por foto.
//     nombre:       "A, B, C"        (opcional, si trae uno solo se repite)
//     precio:       "85000, 95000, 130000"
//     precioRebaja: "70000, , 120000" (hueco vacío = esa foto sin oferta)
//     descripcion:  "desc 1 | | desc 3" (separadas por | porque la descripción puede llevar comas)
function leerFotos(producto) {
  const nombresImg = listaPorComa(producto.imagen);
  const precios = listaPorComa(producto.precio).map(n => parseInt(n));
  const variantes = nombresImg.length > 1
    && precios.length === nombresImg.length
    && precios.every(n => !isNaN(n));

  const rebajaValida = (txt, precio) => {
    const r = parseInt(txt);
    return (!isNaN(r) && r > 0 && r < precio) ? r : null;
  };

  if (!variantes) {
    const precio = parseInt(producto.precio);
    return {
      variantes: false,
      fotos: [{
        nombre: producto.nombre,
        precio: precio,
        rebaja: rebajaValida(producto.precioRebaja, precio),
        desc: (producto.descripcion || "").trim(),
        noDisp: (producto.noDisponible || "").trim() !== ""
      }]
    };
  }

  const nn = listaPorComa(producto.nombre);
  const rr = listaConHuecos(producto.precioRebaja, ",");
  const dd = listaConHuecos(producto.descripcion, "|");
  // noDisponible: con comas = por foto ("x, , x"); un solo valor sin comas = toda la card
  const ndRaw = (producto.noDisponible || "").trim();
  const nd = listaConHuecos(ndRaw, ",");
  const ndTodas = ndRaw !== "" && ndRaw.indexOf(",") === -1;
  return {
    variantes: true,
    fotos: precios.map((precio, i) => ({
      nombre: nn.length === nombresImg.length ? nn[i] : producto.nombre,
      precio: precio,
      rebaja: rebajaValida(rr[i], precio),
      desc: dd[i] || "",
      noDisp: ndTodas || (nd[i] || "") !== ""
    }))
  };
}

// ¿Tiene alguna oferta activa? (para ofertas.html)
function productoTieneOferta(producto) {
  return leerFotos(producto).fotos.some(f => f.rebaja !== null && !f.noDisp);
}

// Precios que de verdad se cobran (para los filtros de precio)
function preciosEfectivos(producto) {
  return leerFotos(producto).fotos.map(f => f.rebaja !== null ? f.rebaja : f.precio);
}

const fmtPrecio = n => "$" + n.toLocaleString('es-CO');

function htmlPrecio(f) {
  return f.rebaja !== null
    ? `<div class="precio-rebaja-wrap">
         <span class="precio-original-tachado">${fmtPrecio(f.precio)}</span>
         <span class="precio-valor precio-oferta">${fmtPrecio(f.rebaja)}</span>
       </div>`
    : `<div class="precio-valor">${fmtPrecio(f.precio)}</div>`;
}

function htmlDescripcion(desc, id) {
  if (!desc) return "";
  return desc.length > 60
    ? `<input type="checkbox" id="${id}" class="desc-toggle-check">
       <div class="descripcion-wrap">
         <p class="descripcion-producto">${desc}</p>
         <label for="${id}" class="desc-ver-mas">Ver más</label>
         <label for="${id}" class="desc-ver-menos">Ver menos</label>
       </div>`
    : `<p class="descripcion-producto descripcion-corta">${desc}</p>`;
}

function htmlAcciones(uid, noDisp) {
  return noDisp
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
}

function crearCard(producto) {
  const uid = "kp" + (++kpContador);

  // Imagen puede traer varias separadas por coma: "a.jpg, b.jpg, c.jpg"
  const imagenes = listaPorComa(producto.imagen).map(n => BASE_IMG + n);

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

  // Datos de cada foto (precio, oferta, descripción)
  const lectura = leerFotos(producto);
  const variantes = lectura.variantes;
  const fotos = lectura.fotos;
  const f0 = fotos[0];

  // noDisponible es opcional: cualquier valor no vacío (x, ., 1, etc.) lo marca.
  // En cards con varias fotos puede ir por foto: "x, , x"
  const noDisponible = f0.noDisp;

  window.kpCards[uid] = {
    nombre: f0.nombre,
    variantes: variantes,
    fotos: fotos,
    idxVar: 0,
    precioCobrar: f0.rebaja !== null ? f0.rebaja : f0.precio,
    precioTexto: fmtPrecio(f0.rebaja !== null ? f0.rebaja : f0.precio),
    imagenes: imagenes,
    colorElegido: ""
  };

  const badgeOferta = `<span class="badge-oferta" id="${uid}-badge"${f0.rebaja !== null ? "" : ' style="display:none"'}>OFERTA</span>`;
  const badgeNoDisponible = `<span class="badge-no-disponible" id="${uid}-badgend"${noDisponible ? "" : ' style="display:none"'}>NO DISPONIBLE</span>`;

  // Carrusel: si hay 1 sola imagen se ve igual que antes (sin flechas ni puntos)
  const varias = imagenes.length > 1;
  const bloqueImagenes = `
    <div class="slider-wrap">
      <div class="slider" id="${uid}-slider">
        ${imagenes.map((u, i) => `<img src="${u}" loading="lazy" onclick="abrirImagen(this)" alt="${variantes ? fotos[i].nombre : producto.nombre}">`).join("")}
      </div>
      ${varias ? `
        <button type="button" class="sl-btn sl-prev" onclick="deslizar('${uid}', -1)" aria-label="Anterior">&#10094;</button>
        <button type="button" class="sl-btn sl-next" onclick="deslizar('${uid}', 1)" aria-label="Siguiente">&#10095;</button>
        <div class="sl-dots" id="${uid}-dots">
          ${imagenes.map((_, i) => `<span class="sl-dot${i === 0 ? ' activo' : ''}"></span>`).join("")}
        </div>` : ""}
    </div>`;

  const bloqueColores = colores.length > 0
    ? `<div class="colores-wrap" id="${uid}-colores"${noDisponible ? ' style="display:none"' : ''}>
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
  const bloqueAcciones = htmlAcciones(uid, noDisponible);

  return `
    <div class="card${noDisponible ? ' card-no-disponible' : ''}" id="${uid}-card">
      ${badgeOferta}
      ${badgeNoDisponible}
      ${bloqueImagenes}
      <h3 id="${uid}-titulo">${f0.nombre}</h3>
      <div id="${uid}-desc">${htmlDescripcion(f0.desc, "desc_" + uid + "_0")}</div>
      <div id="${uid}-precio">${htmlPrecio(f0)}</div>
      ${bloqueColores}
      <div id="${uid}-acc">${bloqueAcciones}</div>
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

// Si la card tiene datos por foto, cambia nombre, precio, oferta y descripción según la foto que se ve
function sincronizarVariante(uid) {
  const d = window.kpCards[uid];
  if (!d || !d.variantes) return;
  const i = Math.min(Math.max(indiceActual(uid), 0), d.imagenes.length - 1);
  if (i === d.idxVar) return;
  d.idxVar = i;
  const f = d.fotos[i];
  d.nombre = f.nombre;
  d.precioCobrar = f.rebaja !== null ? f.rebaja : f.precio;
  d.precioTexto = fmtPrecio(d.precioCobrar);
  const t = document.getElementById(uid + "-titulo");
  const pr = document.getElementById(uid + "-precio");
  const de = document.getElementById(uid + "-desc");
  const bd = document.getElementById(uid + "-badge");
  if (t) t.textContent = f.nombre;
  if (pr) pr.innerHTML = htmlPrecio(f);
  if (de) de.innerHTML = htmlDescripcion(f.desc, "desc_" + uid + "_" + i);
  if (bd) bd.style.display = f.rebaja !== null ? "" : "none";
  const card = document.getElementById(uid + "-card");
  const bn = document.getElementById(uid + "-badgend");
  const ac = document.getElementById(uid + "-acc");
  const co = document.getElementById(uid + "-colores");
  if (card) card.classList.toggle("card-no-disponible", f.noDisp);
  if (bn) bn.style.display = f.noDisp ? "" : "none";
  if (ac) ac.innerHTML = htmlAcciones(uid, f.noDisp);
  if (co) co.style.display = f.noDisp ? "none" : "";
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

    // Precio que se cobra (rebaja si existe). Si tiene precio por foto, basta con que una foto entre en el rango
    const coincidePrecio = preciosEfectivos(producto).some(precio =>
      (precioMin === null || precio >= precioMin) &&
      (precioMax === null || precio <= precioMax)
    );

    return coincideNombre && coincidePrecio;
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
