import { apiService } from "./apiService.js";

let usuarioActual = null;

function escapeHtml(valor) {
  return String(valor ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatearMoneda(valor) {
  return Number(valor || 0).toLocaleString("es-MX", {
    style: "currency",
    currency: "MXN"
  });
}

function formatearPorcentaje(valor) {
  return `${Number(valor || 0).toFixed(1)}%`;
}

function obtenerNombreUsuario(u) {
  const nombres = [u.nombre1, u.nombre2].filter(Boolean).join(" ") || u.nombre || "";
  return `${nombres} ${u.apellidoPaterno || ""} ${u.apellidoMaterno || ""}`.trim();
}

function construirBarrasComparativas(avanceFisicoRaw, ejercido, montoPresupuesto) {
  const fisico = Math.max(0, Math.min(100, Number(avanceFisicoRaw || 0)));
  const financieroReal = montoPresupuesto > 0 ? (ejercido / montoPresupuesto) * 100 : 0;
  const financieroBarra = Math.max(0, Math.min(100, financieroReal));
  const claseFinanciero = financieroReal > 100 ? "progress-fill-excedido" : "progress-fill-financiero";

  return `
    <div class="progress-stack">
      <div class="progress-row">
        <div class="progress-meta">
          <span>Físico</span>
          <span>${formatearPorcentaje(fisico)}</span>
        </div>
        <div class="progress-track">
          <div class="progress-fill-fisico" style="width: ${fisico}%;"></div>
        </div>
      </div>
      <div class="progress-row">
        <div class="progress-meta">
          <span>Financiero</span>
          <span>${montoPresupuesto > 0 ? formatearPorcentaje(financieroReal) : "N/A"}</span>
        </div>
        <div class="progress-track">
          <div class="${claseFinanciero}" style="width: ${financieroBarra}%;"></div>
        </div>
      </div>
    </div>
  `;
}

document.addEventListener("DOMContentLoaded", () => {
  configurarNavegacion();

  const sesionGuardada = sessionStorage.getItem("constructora_usuario");
  const tokenGuardado = sessionStorage.getItem("constructora_token");
  if (sesionGuardada && tokenGuardado) {
    try {
      usuarioActual = JSON.parse(sesionGuardada);
      iniciarInterfazAutenticada();
    } catch (_) {
      cerrarSesion();
    }
  } else {
    renderizarLoginEnHeader();
  }
});

// ============================================================================
// 1. INICIO DE SESIÓN Y CONTROL DE SESIÓN JWT
// ============================================================================
function renderizarLoginEnHeader() {
  const authArea = document.getElementById("header-auth-area");

  authArea.innerHTML = `
    <form id="form-login-header" class="header-login-form" novalidate>
      <input
        type="email"
        id="login-correo"
        class="header-login-input"
        placeholder="Correo corporativo o cliente..."
        required
      />
      <input
        type="password"
        id="login-password"
        class="header-login-input"
        placeholder="Contraseña..."
        style="min-width: 155px;"
        required
      />
      <button type="submit" id="btn-login-submit" class="btn btn-primary btn-sm">
        Iniciar Sesión
      </button>
    </form>

    <div class="header-demo-roles">
      <span>Rellenar correo:</span>
      <button type="button" class="btn-role-chip btn-demo-login" data-email="admin@constructora-ags.mx">Admin</button>
      <button type="button" class="btn-role-chip btn-demo-login" data-email="oriol.residente@constructora-ags.mx">Ing. Residente</button>
      <button type="button" class="btn-role-chip btn-demo-login" data-email="cgomez@inmobiliaria-centro.mx">Cliente</button>
    </div>

    <div id="login-feedback" class="header-login-error"></div>
  `;

  document.getElementById("form-login-header").addEventListener("submit", async (evento) => {
    evento.preventDefault();

    const inputCorreo = document.getElementById("login-correo");
    const inputPass = document.getElementById("login-password");
    const feedback = document.getElementById("login-feedback");
    const btnSubmit = document.getElementById("btn-login-submit");

    if (!inputCorreo.value.trim() || !inputPass.value.trim()) {
      feedback.textContent = "Ingresa correo y contraseña.";
      return;
    }

    try {
      btnSubmit.disabled = true;
      btnSubmit.textContent = "Entrando...";
      feedback.textContent = "";

      const data = await apiService.login(inputCorreo.value, inputPass.value);
      usuarioActual = data.usuario;
      sessionStorage.setItem("constructora_token", data.token);
      sessionStorage.setItem("constructora_usuario", JSON.stringify(data.usuario));

      iniciarInterfazAutenticada();
    } catch (error) {
      feedback.textContent = error.message;
    } finally {
      btnSubmit.disabled = false;
      btnSubmit.textContent = "Iniciar Sesión";
    }
  });

  document.querySelectorAll(".btn-demo-login").forEach((boton) => {
    boton.addEventListener("click", () => {
      document.getElementById("login-correo").value = boton.dataset.email;
      document.getElementById("login-password").focus();
    });
  });
}

function iniciarInterfazAutenticada() {
  const authArea = document.getElementById("header-auth-area");
  const nombreSeguro = escapeHtml(obtenerNombreUsuario(usuarioActual));
  const rolSeguro = escapeHtml(usuarioActual.rol.nombre);

  authArea.innerHTML = `
    <div class="header-session-bar">
      <span class="session-user-tag">${nombreSeguro}</span>
      <span class="session-role-pill">${rolSeguro}</span>
      <button type="button" id="btn-logout" class="btn btn-primary btn-sm">Cerrar Sesión</button>
    </div>
  `;

  document.getElementById("btn-logout").addEventListener("click", cerrarSesion);
  document.getElementById("main-nav").classList.remove("hidden");

  const rolNombre = usuarioActual.rol.nombre;
  document.querySelectorAll(".nav-btn").forEach((btn) => {
    const vistaDestino = btn.dataset.view;

    if (rolNombre === "CLIENTE" && ["view-gastos", "view-ingresos", "view-admin"].includes(vistaDestino)) {
      btn.classList.add("hidden");
    } else if (rolNombre === "INGENIERO_RESIDENTE" && vistaDestino === "view-admin") {
      btn.classList.add("hidden");
    } else {
      btn.classList.remove("hidden");
    }
  });

  const welcomeBanner = document.getElementById("hero-welcome-banner");
  welcomeBanner.classList.remove("hidden");
  welcomeBanner.innerHTML = `
    <div>
      <strong>Bienvenido, ${nombreSeguro}</strong>
      <div style="font-size: 0.85rem; color: #cbd5e1;">
        Sesión activa como <span class="text-amber">${rolSeguro}</span>. Selecciona un módulo en la barra superior para operar.
      </div>
    </div>
    <button type="button" id="btn-ir-tablero" class="btn btn-primary btn-sm">Ir al Tablero General</button>
  `;

  document.getElementById("btn-ir-tablero").addEventListener("click", () => cambiarVista("view-dashboard"));
  cambiarVista("view-inicio");
}

function cerrarSesion() {
  usuarioActual = null;
  sessionStorage.removeItem("constructora_token");
  sessionStorage.removeItem("constructora_usuario");

  document.getElementById("main-nav").classList.add("hidden");
  document.getElementById("hero-welcome-banner").classList.add("hidden");

  renderizarLoginEnHeader();
  cambiarVista("view-inicio");
}

function configurarNavegacion() {
  document.querySelectorAll(".nav-btn").forEach((boton) => {
    boton.addEventListener("click", () => cambiarVista(boton.dataset.view));
  });
}

function cambiarVista(idVista) {
  const heroInicio = document.getElementById("view-inicio");
  const internalContainer = document.getElementById("internal-container");

  document.querySelectorAll(".nav-btn").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.view === idVista);
  });

  if (idVista === "view-inicio") {
    heroInicio.classList.remove("hidden");
    internalContainer.classList.add("hidden");
    return;
  }

  heroInicio.classList.add("hidden");
  internalContainer.classList.remove("hidden");

  internalContainer.querySelectorAll(".view-section").forEach((seccion) => {
    seccion.classList.add("hidden");
  });

  const seccionActiva = document.getElementById(idVista);
  if (seccionActiva) seccionActiva.classList.remove("hidden");

  if (idVista === "view-dashboard") renderizarDashboard();
  else if (idVista === "view-obras") renderizarModuloObras();
  else if (idVista === "view-gastos") renderizarModuloGastos();
  else if (idVista === "view-ingresos") renderizarModuloIngresos();
  else if (idVista === "view-admin") renderizarModuloAdmin();
}

// ============================================================================
// 2. VISTA 1: TABLERO GENERAL
// ============================================================================
async function renderizarDashboard() {
  const mount = document.getElementById("dashboard-mount");
  mount.innerHTML = `<p class="text-muted">Cargando indicadores financieros...</p>`;

  try {
    const [obras, presupuestos, gastos, ingresos] = await Promise.all([
      apiService.getObras(),
      apiService.getPresupuestos(),
      apiService.getGastos(),
      apiService.getIngresos()
    ]);

    const totalPresupuestado = presupuestos.reduce((acc, p) => acc + Number(p.montoTotal || 0), 0);
    const totalEjercido = gastos
      .filter((g) => g.estatusAprobacion === "APROBADO")
      .reduce((acc, g) => acc + Number(g.monto || 0), 0);
    const totalIngresos = ingresos
      .filter((i) => i.estatus === "CONCILIADO")
      .reduce((acc, i) => acc + Number(i.monto || 0), 0);
    const disponible = totalPresupuestado - totalEjercido;

    const filasResumen = obras
      .map((o) => {
        const pres = presupuestos.find((p) => Number(p.obra?.idObra) === Number(o.idObra));
        const montoPres = pres ? Number(pres.montoTotal) : 0;
        const ejercidoObra = pres
          ? gastos
              .filter((g) => Number(g.presupuesto?.idPresupuesto) === Number(pres.idPresupuesto) && g.estatusAprobacion === "APROBADO")
              .reduce((acc, g) => acc + Number(g.monto || 0), 0)
          : 0;
        const saldoObra = pres ? montoPres - ejercidoObra : 0;
        const estatusOperativo = escapeHtml(o.estatus || "ACTIVA");

        return `
          <tr>
            <td><strong>${escapeHtml(o.nombre)}</strong><br><span class="text-muted">${escapeHtml(o.ciudad)}, ${escapeHtml(o.estado || "Aguascalientes")}</span></td>
            <td><span class="badge badge-${estatusOperativo}">${estatusOperativo}</span></td>
            <td>${pres ? formatearMoneda(montoPres) : "Sin presupuesto"}</td>
            <td>${formatearMoneda(ejercidoObra)}</td>
            <td><strong>${pres ? formatearMoneda(saldoObra) : "—"}</strong></td>
            <td>${construirBarrasComparativas(o.porcentajeAvance, ejercidoObra, montoPres)}</td>
          </tr>
        `;
      })
      .join("");

    mount.innerHTML = `
      <div class="kpi-grid">
        <div class="kpi-card">
          <div class="kpi-label">Obras Visibles</div>
          <div class="kpi-value">${obras.length}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Presupuesto Total</div>
          <div class="kpi-value">${formatearMoneda(totalPresupuestado)}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Gasto Aprobado (Ejercido)</div>
          <div class="kpi-value">${formatearMoneda(totalEjercido)}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Saldo Presupuestal</div>
          <div class="kpi-value">${formatearMoneda(disponible)}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Ingresos Conciliados</div>
          <div class="kpi-value">${formatearMoneda(totalIngresos)}</div>
        </div>
      </div>

      <div class="card">
        <h3>Estado Financiero y Avance Físico por Obra</h3>
        <div class="table-responsive">
          <table class="data-table">
            <thead>
              <tr>
                <th>Obra / Ubicación</th>
                <th>Estatus</th>
                <th>Presupuesto Asignado</th>
                <th>Ejercido (Aprobado)</th>
                <th>Saldo Disponible</th>
                <th>Avance Físico vs. Financiero</th>
              </tr>
            </thead>
            <tbody>
              ${filasResumen || `<tr><td colspan="6" class="text-muted">No hay obras asignadas para mostrar.</td></tr>`}
            </tbody>
          </table>
        </div>
      </div>
    `;
  } catch (error) {
    mount.innerHTML = `<div class="alert alert-error">${escapeHtml(error.message)}</div>`;
  }
}

// ============================================================================
// 3. VISTA 2: OBRAS Y PRESUPUESTOS
// ============================================================================
async function renderizarModuloObras() {
  const mount = document.getElementById("obras-mount");
  const rol = usuarioActual.rol.nombre;
  const esCliente = rol === "CLIENTE";
  const esAdmin = rol === "ADMINISTRADOR";

  try {
    const [clientes, obras] = await Promise.all([
      esCliente ? Promise.resolve([]) : apiService.getClientes(),
      apiService.getObras()
    ]);

    const opcionesClientes = clientes
      .map((c) => `<option value="${Number(c.idUsuario)}">${escapeHtml(obtenerNombreUsuario(c))} (${escapeHtml(c.rfc)})</option>`)
      .join("");

    const opcionesObras = obras
      .map((o) => `<option value="${Number(o.idObra)}">#${Number(o.idObra)} - ${escapeHtml(o.nombre)}</option>`)
      .join("");

    mount.innerHTML = `
      ${esCliente ? "" : `
      <div class="${esAdmin ? "grid-2" : ""}">
        <div class="card">
          <h3>Registrar Nueva Obra</h3>
          <div id="obra-feedback"></div>

          <form id="form-nueva-obra" novalidate>
            <div class="form-group">
              <label for="obra-cliente">Cliente Asignado <span class="required-mark">*</span></label>
              <select id="obra-cliente" class="form-control" required>
                ${opcionesClientes || `<option value="">Sin clientes registrados</option>`}
              </select>
            </div>

            <div class="form-group">
              <label for="obra-nombre">Nombre de la Obra <span class="required-mark">*</span></label>
              <input type="text" id="obra-nombre" class="form-control" maxlength="150" required />
            </div>

            <div class="form-group">
              <label for="obra-descripcion">Descripción <span class="required-mark">*</span></label>
              <input type="text" id="obra-descripcion" class="form-control" maxlength="1000" required />
            </div>

            <div class="form-group">
              <label for="obra-calle">Calle y Número <span class="required-mark">*</span></label>
              <input type="text" id="obra-calle" class="form-control" maxlength="150" required />
            </div>

            <div class="grid-2" style="gap: 0.75rem;">
              <div class="form-group">
                <label for="obra-colonia">Colonia / Coto</label>
                <input type="text" id="obra-colonia" class="form-control" maxlength="100" />
              </div>
              <div class="form-group">
                <label for="obra-cp">Código Postal <span class="required-mark">*</span></label>
                <input type="text" id="obra-cp" class="form-control" maxlength="10" value="20000" required />
              </div>
            </div>

            <div class="grid-2" style="gap: 0.75rem;">
              <div class="form-group">
                <label for="obra-ciudad">Ciudad <span class="required-mark">*</span></label>
                <input type="text" id="obra-ciudad" class="form-control" value="Aguascalientes" maxlength="100" required />
              </div>
              <div class="form-group">
                <label for="obra-municipio">Municipio <span class="required-mark">*</span></label>
                <input type="text" id="obra-municipio" class="form-control" value="Aguascalientes" maxlength="100" required />
              </div>
            </div>

            <div class="grid-2" style="gap: 0.75rem;">
              <div class="form-group">
                <label for="obra-estado-ubicacion">Estado (Entidad) <span class="required-mark">*</span></label>
                <input type="text" id="obra-estado-ubicacion" class="form-control" value="Aguascalientes" maxlength="50" required />
              </div>
              <div class="form-group">
                <label for="obra-estatus-operativo">Estatus Operativo <span class="required-mark">*</span></label>
                <select id="obra-estatus-operativo" class="form-control">
                  <option value="ACTIVA" selected>ACTIVA</option>
                  <option value="EN_PLANIFICACION">EN_PLANIFICACION</option>
                  <option value="PAUSADA">PAUSADA</option>
                  <option value="TERMINADA">TERMINADA</option>
                  <option value="CANCELADA">CANCELADA</option>
                </select>
              </div>
            </div>

            <div class="grid-2" style="gap: 0.75rem;">
              <div class="form-group">
                <label for="obra-inicio">Fecha Inicio <span class="required-mark">*</span></label>
                <input type="date" id="obra-inicio" class="form-control" required />
              </div>
              <div class="form-group">
                <label for="obra-fin">Fecha Fin Estimada <span class="required-mark">*</span></label>
                <input type="date" id="obra-fin" class="form-control" required />
              </div>
            </div>

            <div class="form-group">
              <label for="obra-avance-inicial">Avance Físico Inicial (%)</label>
              <input type="number" id="obra-avance-inicial" class="form-control" step="0.5" min="0" max="100" value="0" />
            </div>

            <button type="submit" class="btn btn-primary">Guardar Obra</button>
          </form>
        </div>

        ${!esAdmin ? "" : `
        <div class="card">
          <h3>Asignar Presupuesto a Obra</h3>
          <p class="text-muted" style="margin-bottom: 1rem;">
            Define el monto autorizado para controlar el techo de gastos de la obra (relación 1 a 1).
          </p>
          <div id="presupuesto-feedback"></div>

          <form id="form-nuevo-presupuesto" novalidate>
            <div class="form-group">
              <label for="pres-obra">Obra <span class="required-mark">*</span></label>
              <select id="pres-obra" class="form-control" required>
                ${opcionesObras || `<option value="">Sin obras registradas</option>`}
              </select>
            </div>

            <div class="form-group">
              <label for="pres-monto">Monto Total Autorizado (MXN) <span class="required-mark">*</span></label>
              <input type="number" id="pres-monto" class="form-control" step="0.01" min="1" placeholder="1500000.00" required />
            </div>

            <div class="form-group">
              <label for="pres-fecha">Fecha de Aprobación</label>
              <input type="date" id="pres-fecha" class="form-control" />
            </div>

            <div class="form-group">
              <label for="pres-estatus">Estatus Inicial</label>
              <select id="pres-estatus" class="form-control">
                <option value="APROBADO" selected>APROBADO</option>
                <option value="BORRADOR">BORRADOR</option>
              </select>
            </div>

            <button type="submit" class="btn btn-primary">Guardar Presupuesto</button>
          </form>
        </div>`}
      </div>
      `}

      <div class="card">
        <h3>Listado de Obras y Avance Físico</h3>
        <div id="obra-tabla-feedback"></div>
        <div id="tabla-obras-container" class="table-responsive"></div>
      </div>

      <div class="card">
        <h3>Presupuestos Registrados</h3>
        <div id="presupuesto-tabla-feedback"></div>
        <div id="tabla-presupuestos-container" class="table-responsive"></div>
      </div>
    `;

    if (!esCliente) {
      document.getElementById("form-nueva-obra").addEventListener("submit", async (e) => {
        e.preventDefault();
        const feedback = document.getElementById("obra-feedback");
        feedback.innerHTML = "";

        try {
          await apiService.crearObra({
            idUsuarioCliente: document.getElementById("obra-cliente").value,
            nombre: document.getElementById("obra-nombre").value,
            descripcion: document.getElementById("obra-descripcion").value,
            porcentajeAvance: document.getElementById("obra-avance-inicial").value,
            calleNumero: document.getElementById("obra-calle").value,
            coloniaCoto: document.getElementById("obra-colonia").value,
            codigoPostal: document.getElementById("obra-cp").value,
            ciudad: document.getElementById("obra-ciudad").value,
            municipio: document.getElementById("obra-municipio").value,
            estado: document.getElementById("obra-estado-ubicacion").value,
            estatus: document.getElementById("obra-estatus-operativo").value,
            fechaInicio: document.getElementById("obra-inicio").value,
            fechaFinEstimada: document.getElementById("obra-fin").value
          });
          feedback.innerHTML = `<div class="alert alert-success">Obra registrada correctamente.</div>`;
          await renderizarModuloObras();
        } catch (error) {
          feedback.innerHTML = `<div class="alert alert-error">${escapeHtml(error.message)}</div>`;
        }
      });
    }

    if (esAdmin) {
      document.getElementById("form-nuevo-presupuesto").addEventListener("submit", async (e) => {
        e.preventDefault();
        const feedback = document.getElementById("presupuesto-feedback");
        feedback.innerHTML = "";

        try {
          await apiService.crearPresupuesto({
            idObra: document.getElementById("pres-obra").value,
            montoTotal: document.getElementById("pres-monto").value,
            fechaAprobacion: document.getElementById("pres-fecha").value,
            estatus: document.getElementById("pres-estatus").value
          });
          feedback.innerHTML = `<div class="alert alert-success">Presupuesto asignado correctamente.</div>`;
          await cargarTablasObrasYPresupuestos();
        } catch (error) {
          feedback.innerHTML = `<div class="alert alert-error">${escapeHtml(error.message)}</div>`;
        }
      });
    }

    await cargarTablasObrasYPresupuestos();
  } catch (error) {
    mount.innerHTML = `<div class="alert alert-error">${escapeHtml(error.message)}</div>`;
  }
}

async function cargarTablasObrasYPresupuestos() {
  const [obras, presupuestos, gastos] = await Promise.all([
    apiService.getObras(),
    apiService.getPresupuestos(),
    apiService.getGastos()
  ]);

  const rol = usuarioActual.rol.nombre;
  const esCliente = rol === "CLIENTE";
  const esAdmin = rol === "ADMINISTRADOR";

  const filasObras = obras
    .map((o) => {
      const estatusOperativo = escapeHtml(o.estatus || "ACTIVA");
      const avance = Number(o.porcentajeAvance || 0);
      const pres = presupuestos.find((p) => Number(p.obra?.idObra) === Number(o.idObra));
      const montoPres = pres ? Number(pres.montoTotal) : 0;
      const ejercido = pres
        ? gastos
            .filter((g) => Number(g.presupuesto?.idPresupuesto) === Number(pres.idPresupuesto) && g.estatusAprobacion === "APROBADO")
            .reduce((acc, g) => acc + Number(g.monto || 0), 0)
        : 0;

      return `
        <tr>
          <td>#${Number(o.idObra)}</td>
          <td><strong>${escapeHtml(o.nombre)}</strong><br><span class="text-muted">${escapeHtml(o.ciudad)}, ${escapeHtml(o.municipio)}, ${escapeHtml(o.estado || "Aguascalientes")}</span></td>
          <td>${escapeHtml(o.fechaInicio)} &rarr; ${escapeHtml(o.fechaFinEstimada)}</td>
          <td>
            ${construirBarrasComparativas(avance, ejercido, montoPres)}
            ${esCliente ? "" : `
            <div class="inline-action-group" style="margin-top: 0.45rem;">
              <input type="number" class="inline-number-input input-avance-obra" data-id="${Number(o.idObra)}" value="${avance}" min="0" max="100" step="0.5" />
              <button type="button" class="btn btn-dark btn-sm btn-guardar-avance" data-id="${Number(o.idObra)}">Guardar %</button>
            </div>`}
          </td>
          <td><span class="badge badge-${estatusOperativo}">${estatusOperativo}</span></td>
          ${esCliente ? "" : `
          <td>
            <select class="form-control select-estado-obra" data-id="${Number(o.idObra)}" style="padding: 0.3rem; font-size: 0.82rem;">
              <option value="ACTIVA" ${estatusOperativo === "ACTIVA" ? "selected" : ""}>ACTIVA</option>
              <option value="EN_PLANIFICACION" ${estatusOperativo === "EN_PLANIFICACION" ? "selected" : ""}>EN_PLANIFICACION</option>
              <option value="PAUSADA" ${estatusOperativo === "PAUSADA" ? "selected" : ""}>PAUSADA</option>
              <option value="TERMINADA" ${estatusOperativo === "TERMINADA" ? "selected" : ""}>TERMINADA</option>
              <option value="CANCELADA" ${estatusOperativo === "CANCELADA" ? "selected" : ""}>CANCELADA</option>
            </select>
          </td>`}
        </tr>
      `;
    })
    .join("");

  document.getElementById("tabla-obras-container").innerHTML = `
    <table class="data-table">
      <thead>
        <tr>
          <th>ID</th>
          <th>Obra / Ubicación</th>
          <th>Periodo</th>
          <th>Progreso (Físico vs. Financiero)</th>
          <th>Estatus</th>
          ${esCliente ? "" : "<th>Cambiar Estatus</th>"}
        </tr>
      </thead>
      <tbody>${filasObras || `<tr><td colspan="6" class="text-muted">Sin obras asignadas.</td></tr>`}</tbody>
    </table>
  `;

  const obraTablaFeedback = document.getElementById("obra-tabla-feedback");

  document.querySelectorAll(".btn-guardar-avance").forEach((btn) => {
    btn.addEventListener("click", async () => {
      obraTablaFeedback.innerHTML = "";
      const id = btn.dataset.id;
      const input = document.querySelector(`.input-avance-obra[data-id="${id}"]`);
      try {
        btn.disabled = true;
        await apiService.actualizarAvanceObra(id, input.value);
        obraTablaFeedback.innerHTML = `<div class="alert alert-success">Avance físico de obra #${Number(id)} actualizado a ${Number(input.value).toFixed(1)}%.</div>`;
        await cargarTablasObrasYPresupuestos();
      } catch (error) {
        obraTablaFeedback.innerHTML = `<div class="alert alert-error">${escapeHtml(error.message)}</div>`;
      } finally {
        btn.disabled = false;
      }
    });
  });

  document.querySelectorAll(".select-estado-obra").forEach((sel) => {
    sel.addEventListener("change", async () => {
      obraTablaFeedback.innerHTML = "";
      try {
        await apiService.actualizarEstatusObra(sel.dataset.id, sel.value);
        await cargarTablasObrasYPresupuestos();
      } catch (error) {
        obraTablaFeedback.innerHTML = `<div class="alert alert-error">${escapeHtml(error.message)}</div>`;
      }
    });
  });

  const filasPres = presupuestos
    .map(
      (p) => `
      <tr>
        <td>#${Number(p.idPresupuesto)}</td>
        <td><strong>${escapeHtml(p.obra?.nombre || "Obra #" + p.obra?.idObra)}</strong></td>
        <td><strong>${formatearMoneda(p.montoTotal)}</strong></td>
        <td>${escapeHtml(p.fechaAprobacion || "—")}</td>
        <td><span class="badge badge-${escapeHtml(p.estatus)}">${escapeHtml(p.estatus)}</span></td>
        ${!esAdmin ? "" : `
        <td>
          <div class="inline-action-group">
            <input type="number" class="inline-number-input input-monto-pres" data-id="${Number(p.idPresupuesto)}" value="${Number(p.montoTotal)}" min="1" step="0.01" style="width: 125px;" />
            <button type="button" class="btn btn-dark btn-sm btn-editar-pres" data-id="${Number(p.idPresupuesto)}">Modificar</button>
          </div>
        </td>`}
      </tr>
    `
    )
    .join("");

  document.getElementById("tabla-presupuestos-container").innerHTML = `
    <table class="data-table">
      <thead>
        <tr>
          <th>ID</th>
          <th>Obra</th>
          <th>Monto Autorizado</th>
          <th>Fecha Aprobación</th>
          <th>Estatus</th>
          ${!esAdmin ? "" : "<th>Ajustar Monto</th>"}
        </tr>
      </thead>
      <tbody>${filasPres || `<tr><td colspan="6" class="text-muted">Sin presupuestos registrados.</td></tr>`}</tbody>
    </table>
  `;

  const presTablaFeedback = document.getElementById("presupuesto-tabla-feedback");
  document.querySelectorAll(".btn-editar-pres").forEach((btn) => {
    btn.addEventListener("click", async () => {
      presTablaFeedback.innerHTML = "";
      const id = btn.dataset.id;
      const input = document.querySelector(`.input-monto-pres[data-id="${id}"]`);
      try {
        btn.disabled = true;
        await apiService.actualizarMontoPresupuesto(id, input.value);
        presTablaFeedback.innerHTML = `<div class="alert alert-success">Presupuesto #${Number(id)} actualizado y marcado como MODIFICADO.</div>`;
        await cargarTablasObrasYPresupuestos();
      } catch (error) {
        presTablaFeedback.innerHTML = `<div class="alert alert-error">${escapeHtml(error.message)}</div>`;
      } finally {
        btn.disabled = false;
      }
    });
  });
}

// ============================================================================
// 4. VISTA 3: GASTOS
// ============================================================================
async function renderizarModuloGastos() {
  const mount = document.getElementById("gastos-mount");
  try {
    const presupuestos = await apiService.getPresupuestos();

    const opcionesPres = presupuestos
      .map(
        (p) =>
          `<option value="${Number(p.idPresupuesto)}">#${Number(p.idPresupuesto)} - ${escapeHtml(p.obra?.nombre || "Obra")} (${formatearMoneda(p.montoTotal)})</option>`
      )
      .join("");

    mount.innerHTML = `
      <div class="card">
        <h3>Registrar Nuevo Gasto</h3>
        <div id="gasto-feedback"></div>

        <form id="form-nuevo-gasto" class="grid-2" novalidate>
          <div class="form-group">
            <label for="gasto-presupuesto">Presupuesto Destino <span class="required-mark">*</span></label>
            <select id="gasto-presupuesto" class="form-control" required>
              ${opcionesPres || `<option value="">Sin presupuestos disponibles</option>`}
            </select>
          </div>

          <div class="form-group">
            <label for="gasto-monto">Monto del Gasto (MXN) <span class="required-mark">*</span></label>
            <input type="number" id="gasto-monto" class="form-control" step="0.01" min="1" required />
          </div>

          <div class="form-group">
            <label for="gasto-descripcion">Concepto / Descripción <span class="required-mark">*</span></label>
            <input type="text" id="gasto-descripcion" class="form-control" maxlength="255" placeholder="Ej. Compra de varilla y cemento" required />
          </div>

          <div class="form-group">
            <label for="gasto-fecha">Fecha del Gasto <span class="required-mark">*</span></label>
            <input type="date" id="gasto-fecha" class="form-control" value="${new Date().toISOString().split("T")[0]}" required />
          </div>

          <div>
            <button type="submit" class="btn btn-primary">Registrar Gasto (PENDIENTE)</button>
          </div>
        </form>
      </div>

      <div class="card">
        <h3>Control de Gastos y Aprobaciones</h3>
        <div id="gasto-accion-feedback"></div>
        <div id="tabla-gastos-container" class="table-responsive"></div>
      </div>
    `;

    document.getElementById("form-nuevo-gasto").addEventListener("submit", async (e) => {
      e.preventDefault();
      const feedback = document.getElementById("gasto-feedback");
      feedback.innerHTML = "";

      try {
        await apiService.crearGasto({
          idPresupuesto: document.getElementById("gasto-presupuesto").value,
          monto: document.getElementById("gasto-monto").value,
          descripcion: document.getElementById("gasto-descripcion").value,
          fechaGasto: document.getElementById("gasto-fecha").value
        });
        feedback.innerHTML = `<div class="alert alert-success">Gasto registrado en estado PENDIENTE.</div>`;
        document.getElementById("gasto-descripcion").value = "";
        document.getElementById("gasto-monto").value = "";
        await cargarTablaGastos();
      } catch (error) {
        feedback.innerHTML = `<div class="alert alert-error">${escapeHtml(error.message)}</div>`;
      }
    });

    await cargarTablaGastos();
  } catch (error) {
    mount.innerHTML = `<div class="alert alert-error">${escapeHtml(error.message)}</div>`;
  }
}

async function cargarTablaGastos() {
  const gastos = await apiService.getGastos();
  const puedeAprobar = usuarioActual.rol.nombre === "ADMINISTRADOR";

  const filas = gastos
    .map((g) => {
      const pendiente = g.estatusAprobacion === "PENDIENTE";
      const estatus = escapeHtml(g.estatusAprobacion);
      return `
        <tr>
          <td>#${Number(g.idGasto)}</td>
          <td><strong>${escapeHtml(g.presupuesto?.obra?.nombre || "Presupuesto #" + g.presupuesto?.idPresupuesto)}</strong></td>
          <td>${escapeHtml(g.descripcion)}</td>
          <td><strong>${formatearMoneda(g.monto)}</strong></td>
          <td>${escapeHtml(g.fechaGasto)}</td>
          <td><span class="badge badge-${estatus}">${estatus}</span></td>
          <td>
            ${
              pendiente && puedeAprobar
                ? `<button type="button" class="btn btn-success btn-sm btn-aprobar-gasto" data-id="${Number(g.idGasto)}">Aprobar</button>
                   <button type="button" class="btn btn-danger btn-sm btn-rechazar-gasto" data-id="${Number(g.idGasto)}">Rechazar</button>`
                : `<span class="text-muted">${pendiente ? "Requiere Admin" : "Procesado"}</span>`
            }
          </td>
        </tr>
      `;
    })
    .join("");

  document.getElementById("tabla-gastos-container").innerHTML = `
    <table class="data-table">
      <thead>
        <tr>
          <th>ID</th>
          <th>Obra</th>
          <th>Descripción</th>
          <th>Monto</th>
          <th>Fecha</th>
          <th>Estatus</th>
          <th>Acciones</th>
        </tr>
      </thead>
      <tbody>${filas || `<tr><td colspan="7" class="text-muted">Sin gastos registrados.</td></tr>`}</tbody>
    </table>
  `;

  const accionFeedback = document.getElementById("gasto-accion-feedback");

  document.querySelectorAll(".btn-aprobar-gasto").forEach((btn) => {
    btn.addEventListener("click", async () => {
      accionFeedback.innerHTML = "";
      try {
        btn.disabled = true;
        await apiService.aprobarGasto(btn.dataset.id);
        accionFeedback.innerHTML = `<div class="alert alert-success">Gasto #${Number(btn.dataset.id)} aprobado.</div>`;
        await cargarTablaGastos();
      } catch (error) {
        accionFeedback.innerHTML = `<div class="alert alert-error">${escapeHtml(error.message)}</div>`;
        btn.disabled = false;
      }
    });
  });

  document.querySelectorAll(".btn-rechazar-gasto").forEach((btn) => {
    btn.addEventListener("click", async () => {
      accionFeedback.innerHTML = "";
      try {
        btn.disabled = true;
        await apiService.rechazarGasto(btn.dataset.id);
        accionFeedback.innerHTML = `<div class="alert alert-info">Gasto #${Number(btn.dataset.id)} rechazado.</div>`;
        await cargarTablaGastos();
      } catch (error) {
        accionFeedback.innerHTML = `<div class="alert alert-error">${escapeHtml(error.message)}</div>`;
        btn.disabled = false;
      }
    });
  });
}

// ============================================================================
// 5. VISTA 4: INGRESOS
// ============================================================================
async function renderizarModuloIngresos() {
  const mount = document.getElementById("ingresos-mount");
  try {
    const [presupuestos, cuentas] = await Promise.all([
      apiService.getPresupuestos(),
      apiService.getCuentasBancarias()
    ]);

    const opcionesPres = presupuestos
      .map((p) => `<option value="${Number(p.idPresupuesto)}">#${Number(p.idPresupuesto)} - ${escapeHtml(p.obra?.nombre || "Obra")}</option>`)
      .join("");

    const opcionesCuentas = cuentas
      .map((c) => `<option value="${Number(c.idCuenta)}">${escapeHtml(c.nombreBanco)} (${escapeHtml(c.numeroCuenta)})</option>`)
      .join("");

    mount.innerHTML = `
      <div class="card">
        <h3>Registrar Nuevo Ingreso</h3>
        <div id="ingreso-feedback"></div>

        <form id="form-nuevo-ingreso" class="grid-2" novalidate>
          <div class="form-group">
            <label for="ing-presupuesto">Presupuesto / Obra <span class="required-mark">*</span></label>
            <select id="ing-presupuesto" class="form-control" required>
              ${opcionesPres}
            </select>
          </div>

          <div class="form-group">
            <label for="ing-cuenta">Cuenta Bancaria Destino <span class="required-mark">*</span></label>
            <select id="ing-cuenta" class="form-control" required>
              ${opcionesCuentas}
            </select>
          </div>

          <div class="form-group">
            <label for="ing-monto">Monto Depositado (MXN) <span class="required-mark">*</span></label>
            <input type="number" id="ing-monto" class="form-control" step="0.01" min="1" required />
          </div>

          <div class="form-group">
            <label for="ing-fecha">Fecha de Depósito <span class="required-mark">*</span></label>
            <input type="date" id="ing-fecha" class="form-control" value="${new Date().toISOString().split("T")[0]}" required />
          </div>

          <div class="form-group">
            <label for="ing-referencia">Referencia Bancaria</label>
            <input type="text" id="ing-referencia" class="form-control" maxlength="100" placeholder="Ej. SPEI-ANTICIPO-01" />
          </div>

          <div class="form-group">
            <label for="ing-estatus">Estatus</label>
            <select id="ing-estatus" class="form-control">
              <option value="CONCILIADO" selected>CONCILIADO</option>
              <option value="PENDIENTE">PENDIENTE</option>
            </select>
          </div>

          <div>
            <button type="submit" class="btn btn-primary">Registrar Ingreso</button>
          </div>
        </form>
      </div>

      <div class="card">
        <h3>Historial de Ingresos</h3>
        <div id="ingreso-accion-feedback"></div>
        <div id="tabla-ingresos-container" class="table-responsive"></div>
      </div>
    `;

    document.getElementById("form-nuevo-ingreso").addEventListener("submit", async (e) => {
      e.preventDefault();
      const feedback = document.getElementById("ingreso-feedback");
      feedback.innerHTML = "";

      try {
        await apiService.crearIngreso({
          idPresupuesto: document.getElementById("ing-presupuesto").value,
          idCuenta: document.getElementById("ing-cuenta").value,
          monto: document.getElementById("ing-monto").value,
          fechaDeposito: document.getElementById("ing-fecha").value,
          referencia: document.getElementById("ing-referencia").value,
          estatus: document.getElementById("ing-estatus").value
        });
        feedback.innerHTML = `<div class="alert alert-success">Ingreso registrado correctamente.</div>`;
        document.getElementById("ing-monto").value = "";
        document.getElementById("ing-referencia").value = "";
        await cargarTablaIngresos();
      } catch (error) {
        feedback.innerHTML = `<div class="alert alert-error">${escapeHtml(error.message)}</div>`;
      }
    });

    await cargarTablaIngresos();
  } catch (error) {
    mount.innerHTML = `<div class="alert alert-error">${escapeHtml(error.message)}</div>`;
  }
}

async function cargarTablaIngresos() {
  const ingresos = await apiService.getIngresos();

  const filas = ingresos
    .map((i) => {
      const bancoNombre = escapeHtml(i.cuentaBancaria?.nombreBanco || "Cuenta #" + i.cuentaBancaria?.idCuenta);
      const pendiente = i.estatus === "PENDIENTE";
      const estatus = escapeHtml(i.estatus);
      return `
        <tr>
          <td>#${Number(i.idIngreso)}</td>
          <td><strong>${escapeHtml(i.presupuesto?.obra?.nombre || "Presupuesto #" + i.presupuesto?.idPresupuesto)}</strong></td>
          <td>${bancoNombre}</td>
          <td><strong>${formatearMoneda(i.monto)}</strong></td>
          <td>${escapeHtml(i.fechaDeposito)}</td>
          <td>${escapeHtml(i.referencia || "—")}</td>
          <td><span class="badge badge-${estatus}">${estatus}</span></td>
          <td>
            ${pendiente
              ? `<button type="button" class="btn btn-success btn-sm btn-conciliar-ingreso" data-id="${Number(i.idIngreso)}">Conciliar</button>`
              : `<span class="text-muted">Aplicado</span>`
            }
          </td>
        </tr>
      `;
    })
    .join("");

  document.getElementById("tabla-ingresos-container").innerHTML = `
    <table class="data-table">
      <thead>
        <tr>
          <th>ID</th>
          <th>Obra</th>
          <th>Cuenta Bancaria</th>
          <th>Monto</th>
          <th>Fecha</th>
          <th>Referencia</th>
          <th>Estatus</th>
          <th>Acciones</th>
        </tr>
      </thead>
      <tbody>${filas || `<tr><td colspan="8" class="text-muted">Sin ingresos registrados.</td></tr>`}</tbody>
    </table>
  `;

  const accionFeedback = document.getElementById("ingreso-accion-feedback");
  document.querySelectorAll(".btn-conciliar-ingreso").forEach((btn) => {
    btn.addEventListener("click", async () => {
      accionFeedback.innerHTML = "";
      try {
        btn.disabled = true;
        await apiService.actualizarEstatusIngreso(btn.dataset.id, "CONCILIADO");
        accionFeedback.innerHTML = `<div class="alert alert-success">Ingreso #${Number(btn.dataset.id)} conciliado correctamente.</div>`;
        await cargarTablaIngresos();
      } catch (error) {
        accionFeedback.innerHTML = `<div class="alert alert-error">${escapeHtml(error.message)}</div>`;
        btn.disabled = false;
      }
    });
  });
}

// ============================================================================
// 6. VISTA 5: ADMINISTRACIÓN (USUARIOS Y CUENTAS BANCARIAS)
// ============================================================================
async function renderizarModuloAdmin() {
  const adminMount = document.getElementById("admin-mount");

  adminMount.innerHTML = `
    <div class="grid-2">
      <div class="card">
        <h3>Registrar Nuevo Usuario</h3>
        <div id="usuario-feedback"></div>

        <form id="form-nuevo-usuario" novalidate>
          <div class="form-group">
            <label for="usr-rol">Rol en el Sistema <span class="required-mark">*</span></label>
            <select id="usr-rol" class="form-control" required>
              <option value="1">ADMINISTRADOR</option>
              <option value="2">INGENIERO_RESIDENTE</option>
              <option value="3" selected>CLIENTE</option>
            </select>
          </div>

          <div class="grid-2" style="gap: 0.75rem;">
            <div class="form-group">
              <label for="usr-nombre1">Primer Nombre <span class="required-mark">*</span></label>
              <input type="text" id="usr-nombre1" class="form-control" maxlength="100" required />
            </div>

            <div class="form-group">
              <label for="usr-nombre2">Segundo Nombre (Opcional)</label>
              <input type="text" id="usr-nombre2" class="form-control" maxlength="100" />
            </div>
          </div>

          <div class="grid-2" style="gap: 0.75rem;">
            <div class="form-group">
              <label for="usr-paterno">Apellido Paterno <span class="required-mark">*</span></label>
              <input type="text" id="usr-paterno" class="form-control" maxlength="100" required />
            </div>

            <div class="form-group">
              <label for="usr-materno">Apellido Materno (Opcional)</label>
              <input type="text" id="usr-materno" class="form-control" maxlength="100" />
            </div>
          </div>

          <div class="form-group">
            <label for="usr-correo">Correo Electrónico <span class="required-mark">*</span></label>
            <input type="email" id="usr-correo" class="form-control" maxlength="150" required />
          </div>

          <div class="form-group">
            <label for="usr-password">Contraseña (mínimo 8 caracteres) <span class="required-mark">*</span></label>
            <input type="password" id="usr-password" class="form-control" minlength="8" required />
          </div>

          <div class="form-group">
            <label for="usr-rfc">RFC (13 caracteres) <span class="required-mark">*</span></label>
            <input
              type="text"
              id="usr-rfc"
              class="form-control"
              maxlength="13"
              minlength="13"
              placeholder="HETA060115AB1"
              style="text-transform: uppercase;"
              required
            />
          </div>

          <button type="submit" class="btn btn-primary">Guardar Usuario</button>
        </form>
      </div>

      <div class="card">
        <h3>Registrar Cuenta Bancaria</h3>
        <p class="text-muted" style="margin-bottom: 1rem;">
          Registra las cuentas receptoras de la constructora para vincular depósitos e ingresos.
        </p>
        <div id="cuenta-feedback"></div>

        <form id="form-nueva-cuenta" novalidate>
          <div class="form-group">
            <label for="cta-banco-select">Institución Bancaria <span class="required-mark">*</span></label>
            <select id="cta-banco-select" class="form-control">
              <option value="BBVA México">BBVA México</option>
              <option value="Banorte">Banorte</option>
              <option value="Banco Santander México">Banco Santander México</option>
              <option value="Citibanamex">Citibanamex</option>
              <option value="HSBC México">HSBC México</option>
              <option value="Scotiabank México">Scotiabank México</option>
              <option value="BanBajío">BanBajío</option>
              <option value="OTRO">Otra institución...</option>
            </select>
          </div>

          <div class="form-group hidden" id="cta-banco-otro-group">
            <label for="cta-banco-otro">Nombre del Banco <span class="required-mark">*</span></label>
            <input type="text" id="cta-banco-otro" class="form-control" maxlength="50" placeholder="Ej. Inbursa" />
          </div>

          <div class="form-group">
            <label for="cta-numero">Número de Cuenta (hasta 20 dígitos) <span class="required-mark">*</span></label>
            <input type="text" id="cta-numero" class="form-control" maxlength="20" placeholder="Ej. 0145896321" required />
          </div>

          <button type="submit" class="btn btn-primary">Guardar Cuenta Bancaria</button>
        </form>
      </div>
    </div>

    <div class="card">
      <h3>Directorio de Usuarios Activos</h3>
      <div id="tabla-usuarios-container" class="table-responsive">
        <p class="text-muted">Cargando usuarios...</p>
      </div>
    </div>

    <div class="card">
      <h3>Cuentas Bancarias de la Constructora</h3>
      <div id="tabla-cuentas-container" class="table-responsive">
        <p class="text-muted">Cargando cuentas bancarias...</p>
      </div>
    </div>
  `;

  configurarFormularioUsuario();
  configurarFormularioCuenta();
  await Promise.all([cargarTablaUsuarios(), cargarTablaCuentas()]);
}

function configurarFormularioUsuario() {
  const form = document.getElementById("form-nuevo-usuario");
  const feedback = document.getElementById("usuario-feedback");

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    feedback.innerHTML = "";

    const rfcValor = document.getElementById("usr-rfc").value.trim().toUpperCase();
    if (rfcValor.length !== 13) {
      feedback.innerHTML = `<div class="alert alert-error">El RFC debe contener exactamente 13 caracteres (actualmente tiene ${rfcValor.length}).</div>`;
      return;
    }

    try {
      await apiService.crearUsuario({
        idRol: document.getElementById("usr-rol").value,
        nombre1: document.getElementById("usr-nombre1").value,
        nombre2: document.getElementById("usr-nombre2").value,
        apellidoPaterno: document.getElementById("usr-paterno").value,
        apellidoMaterno: document.getElementById("usr-materno").value,
        correo: document.getElementById("usr-correo").value,
        password: document.getElementById("usr-password").value,
        rfc: rfcValor
      });
      feedback.innerHTML = `<div class="alert alert-success">Usuario registrado correctamente.</div>`;
      form.reset();
      await cargarTablaUsuarios();
    } catch (error) {
      feedback.innerHTML = `<div class="alert alert-error">${escapeHtml(error.message)}</div>`;
    }
  });
}

function configurarFormularioCuenta() {
  const form = document.getElementById("form-nueva-cuenta");
  const selectBanco = document.getElementById("cta-banco-select");
  const grupoOtro = document.getElementById("cta-banco-otro-group");
  const inputOtro = document.getElementById("cta-banco-otro");
  const inputNumero = document.getElementById("cta-numero");
  const feedback = document.getElementById("cuenta-feedback");

  selectBanco.addEventListener("change", () => {
    if (selectBanco.value === "OTRO") {
      grupoOtro.classList.remove("hidden");
    } else {
      grupoOtro.classList.add("hidden");
      inputOtro.value = "";
    }
  });

  inputNumero.addEventListener("input", () => {
    inputNumero.value = inputNumero.value.replace(/\D/g, "").slice(0, 20);
  });

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    feedback.innerHTML = "";

    const nombreBanco = selectBanco.value === "OTRO" ? inputOtro.value.trim() : selectBanco.value;
    const numeroCuenta = inputNumero.value.trim();

    if (!nombreBanco) {
      feedback.innerHTML = `<div class="alert alert-error">Indica el nombre de la institución bancaria.</div>`;
      return;
    }
    if (!numeroCuenta) {
      feedback.innerHTML = `<div class="alert alert-error">Ingresa el número de cuenta.</div>`;
      return;
    }

    try {
      await apiService.crearCuentaBancaria({ nombreBanco, numeroCuenta });
      feedback.innerHTML = `<div class="alert alert-success">Cuenta bancaria agregada correctamente.</div>`;
      form.reset();
      grupoOtro.classList.add("hidden");
      await cargarTablaCuentas();
    } catch (error) {
      feedback.innerHTML = `<div class="alert alert-error">${escapeHtml(error.message)}</div>`;
    }
  });
}

async function cargarTablaUsuarios() {
  const container = document.getElementById("tabla-usuarios-container");
  try {
    const usuarios = await apiService.getUsuarios();

    const filasHtml = usuarios
      .map(
        (u) => `
        <tr>
          <td>#${Number(u.idUsuario)}</td>
          <td><strong>${escapeHtml(obtenerNombreUsuario(u))}</strong></td>
          <td><span class="badge badge-BORRADOR">${escapeHtml(u.rol.nombre)}</span></td>
          <td>${escapeHtml(u.rfc)}</td>
          <td>${escapeHtml(u.correo)}</td>
          <td><span class="badge ${u.isActivo ? "badge-ACTIVA" : "badge-CANCELADA"}">${u.isActivo ? "ACTIVO" : "INACTIVO"}</span></td>
        </tr>
      `
      )
      .join("");

    container.innerHTML = `
      <table class="data-table">
        <thead>
          <tr>
            <th>ID</th>
            <th>Nombre Completo</th>
            <th>Rol</th>
            <th>RFC</th>
            <th>Correo</th>
            <th>Estatus</th>
          </tr>
        </thead>
        <tbody>${filasHtml}</tbody>
      </table>
    `;
  } catch (error) {
    container.innerHTML = `<div class="alert alert-error">${escapeHtml(error.message)}</div>`;
  }
}

async function cargarTablaCuentas() {
  const container = document.getElementById("tabla-cuentas-container");
  try {
    const cuentas = await apiService.getCuentasBancarias();

    const filasHtml = cuentas
      .map(
        (c) => `
        <tr>
          <td>#${Number(c.idCuenta)}</td>
          <td><strong>${escapeHtml(c.nombreBanco)}</strong></td>
          <td><code>${escapeHtml(c.numeroCuenta)}</code></td>
          <td><span class="badge ${c.isActivo ? "badge-ACTIVA" : "badge-CANCELADA"}">${c.isActivo ? "ACTIVA" : "INACTIVA"}</span></td>
        </tr>
      `
      )
      .join("");

    container.innerHTML = `
      <table class="data-table">
        <thead>
          <tr>
            <th>ID</th>
            <th>Institución Bancaria</th>
            <th>Número de Cuenta</th>
            <th>Estatus</th>
          </tr>
        </thead>
        <tbody>${filasHtml}</tbody>
      </table>
    `;
  } catch (error) {
    container.innerHTML = `<div class="alert alert-error">${escapeHtml(error.message)}</div>`;
  }
}