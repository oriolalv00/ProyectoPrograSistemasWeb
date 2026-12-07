const API_BASE_URL = "http://localhost:8080/api";

async function fetchBackend(endpoint, options = {}) {
  const token = sessionStorage.getItem("constructora_token");

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {})
    },
    ...options
  });

  if (!response.ok) {
    let mensaje = `Error HTTP ${response.status}`;
    try {
      const body = await response.json();
      mensaje = body.message || body.error || mensaje;
    } catch (_) {
      const text = await response.text();
      if (text) mensaje = text;
    }
    throw new Error(mensaje);
  }

  if (response.status === 204) return null;
  return response.json();
}

export const apiService = {
  // 1. AUTENTICACIÓN Y USUARIOS
  async login(correo, password) {
    if (!correo || !correo.trim() || !password || !password.trim()) {
      throw new Error("Ingresa tu correo electrónico y contraseña.");
    }
    return fetchBackend("/auth/login", {
      method: "POST",
      body: JSON.stringify({ correo: correo.trim(), password })
    });
  },

  async getUsuarios() {
    return fetchBackend("/usuarios");
  },

  async getClientes() {
    return fetchBackend("/usuarios/clientes");
  },

  async crearUsuario(datosUsuario) {
    if (!datosUsuario.nombre1 || !datosUsuario.apellidoPaterno || !datosUsuario.correo || !datosUsuario.password) {
      throw new Error("Primer nombre, apellido paterno, correo y contraseña son obligatorios.");
    }
    if (datosUsuario.password.trim().length < 8) {
      throw new Error("La contraseña debe contener al menos 8 caracteres.");
    }
    if (!datosUsuario.rfc || datosUsuario.rfc.trim().length !== 13) {
      throw new Error("El RFC debe tener exactamente 13 caracteres.");
    }

    const payloadUsuario = {
      rol: { idRol: Number(datosUsuario.idRol) },
      nombre1: datosUsuario.nombre1.trim(),
      nombre2: datosUsuario.nombre2 ? datosUsuario.nombre2.trim() : null,
      apellidoPaterno: datosUsuario.apellidoPaterno.trim(),
      apellidoMaterno: datosUsuario.apellidoMaterno ? datosUsuario.apellidoMaterno.trim() : null,
      correo: datosUsuario.correo.trim(),
      password: datosUsuario.password,
      rfc: datosUsuario.rfc.trim().toUpperCase(),
      isActivo: true
    };

    return fetchBackend("/usuarios", {
      method: "POST",
      body: JSON.stringify(payloadUsuario)
    });
  },

  // 2. CUENTAS BANCARIAS
  async getCuentasBancarias() {
    return fetchBackend("/cuentas-bancarias");
  },

  async crearCuentaBancaria(datosCuenta) {
    const nombreBanco = (datosCuenta.nombreBanco || "").trim();
    const numeroCuenta = (datosCuenta.numeroCuenta || "").trim();

    if (!nombreBanco || !numeroCuenta) {
      throw new Error("La institución bancaria y el número de cuenta son obligatorios.");
    }

    return fetchBackend("/cuentas-bancarias", {
      method: "POST",
      body: JSON.stringify({ nombreBanco, numeroCuenta, isActivo: true })
    });
  },

  // 3. OBRAS
  async getObras() {
    return fetchBackend("/obras");
  },

  async crearObra(datosObra) {
    if (
      !datosObra.idUsuarioCliente ||
      !datosObra.nombre || !datosObra.descripcion || !datosObra.calleNumero ||
      !datosObra.ciudad || !datosObra.municipio || !datosObra.codigoPostal ||
      !datosObra.fechaInicio || !datosObra.fechaFinEstimada
    ) {
      throw new Error("Completa todos los campos obligatorios de la obra.");
    }

    if (datosObra.fechaFinEstimada < datosObra.fechaInicio) {
      throw new Error("La fecha de fin estimada no puede ser anterior a la fecha de inicio.");
    }

    const avanceInicial = Number(datosObra.porcentajeAvance || 0);
    if (avanceInicial < 0 || avanceInicial > 100) {
      throw new Error("El porcentaje de avance inicial debe estar entre 0 y 100.");
    }

    return fetchBackend("/obras", {
      method: "POST",
      body: JSON.stringify({
        idUsuarioCliente: Number(datosObra.idUsuarioCliente),
        nombre: datosObra.nombre.trim(),
        descripcion: datosObra.descripcion.trim(),
        porcentajeAvance: avanceInicial,
        calleNumero: datosObra.calleNumero.trim(),
        coloniaCoto: datosObra.coloniaCoto ? datosObra.coloniaCoto.trim() : null,
        ciudad: datosObra.ciudad.trim(),
        municipio: datosObra.municipio.trim(),
        estado: (datosObra.estado || "Aguascalientes").trim(),
        estatus: datosObra.estatus || "ACTIVA",
        codigoPostal: datosObra.codigoPostal.trim(),
        fechaInicio: datosObra.fechaInicio,
        fechaFinEstimada: datosObra.fechaFinEstimada
      })
    });
  },

  async actualizarEstatusObra(idObra, nuevoEstatus) {
    return fetchBackend(`/obras/${idObra}/estado?estado=${encodeURIComponent(nuevoEstatus)}`, {
      method: "PATCH"
    });
  },

  async actualizarAvanceObra(idObra, porcentaje) {
    const valor = Number(porcentaje);
    if (Number.isNaN(valor) || valor < 0 || valor > 100) {
      throw new Error("El porcentaje de avance debe estar entre 0 y 100.");
    }
    return fetchBackend(`/obras/${idObra}/avance?porcentaje=${encodeURIComponent(valor)}`, {
      method: "PATCH"
    });
  },

  // 4. PRESUPUESTOS
  async getPresupuestos() {
    return fetchBackend("/presupuestos");
  },

  async crearPresupuesto(datosPresupuesto) {
    const idObraNum = Number(datosPresupuesto.idObra);
    const montoNum = Number(datosPresupuesto.montoTotal);
    const estatusValido = ["APROBADO", "BORRADOR"].includes(datosPresupuesto.estatus)
      ? datosPresupuesto.estatus
      : "APROBADO";

    if (!idObraNum) throw new Error("Selecciona una obra válida.");
    if (!montoNum || montoNum <= 0) throw new Error("El monto total del presupuesto debe ser mayor a $0.00.");

    return fetchBackend(`/presupuestos/obra/${idObraNum}`, {
      method: "POST",
      body: JSON.stringify({
        montoTotal: montoNum,
        fechaAprobacion: datosPresupuesto.fechaAprobacion || new Date().toISOString().split("T")[0],
        estatus: estatusValido
      })
    });
  },

  async actualizarMontoPresupuesto(idPresupuesto, montoTotal) {
    const montoNum = Number(montoTotal);
    if (!montoNum || montoNum <= 0) {
      throw new Error("El nuevo monto del presupuesto debe ser mayor a $0.00.");
    }
    return fetchBackend(`/presupuestos/${idPresupuesto}?montoTotal=${encodeURIComponent(montoNum)}`, {
      method: "PATCH"
    });
  },

  // 5. GASTOS
  async getGastos() {
    return fetchBackend("/gastos");
  },

  async crearGasto(datosGasto) {
    const idPresupuestoNum = Number(datosGasto.idPresupuesto);
    const montoNum = Number(datosGasto.monto);

    if (!datosGasto.descripcion || !datosGasto.fechaGasto) {
      throw new Error("La descripción y la fecha del gasto son obligatorias.");
    }
    if (datosGasto.descripcion.trim().length > 255) {
      throw new Error("La descripción no puede exceder 255 caracteres.");
    }
    if (!montoNum || montoNum <= 0) {
      throw new Error("El monto del gasto debe ser mayor a $0.00.");
    }

    return fetchBackend(`/gastos/presupuesto/${idPresupuestoNum}`, {
      method: "POST",
      body: JSON.stringify({
        descripcion: datosGasto.descripcion.trim(),
        monto: montoNum,
        fechaGasto: datosGasto.fechaGasto
      })
    });
  },

  async aprobarGasto(idGasto) {
    return fetchBackend(`/gastos/${idGasto}/aprobar`, { method: "PATCH" });
  },

  async rechazarGasto(idGasto) {
    return fetchBackend(`/gastos/${idGasto}/rechazar`, { method: "PATCH" });
  },

  // 6. INGRESOS
  async getIngresos() {
    return fetchBackend("/ingresos");
  },

  async crearIngreso(datosIngreso) {
    const idPresupuestoNum = Number(datosIngreso.idPresupuesto);
    const idCuentaNum = Number(datosIngreso.idCuenta);
    const montoNum = Number(datosIngreso.monto);
    const estatusIngreso = datosIngreso.estatus === "PENDIENTE" ? "PENDIENTE" : "CONCILIADO";

    if (!datosIngreso.fechaDeposito) throw new Error("La fecha de depósito es obligatoria.");
    if (!montoNum || montoNum <= 0) throw new Error("El monto del ingreso debe ser mayor a $0.00.");

    const query = `?idPresupuesto=${encodeURIComponent(idPresupuestoNum)}&idCuenta=${encodeURIComponent(idCuentaNum)}`;
    return fetchBackend(`/ingresos${query}`, {
      method: "POST",
      body: JSON.stringify({
        monto: montoNum,
        fechaDeposito: datosIngreso.fechaDeposito,
        referencia: datosIngreso.referencia ? datosIngreso.referencia.trim() : null,
        estatus: estatusIngreso
      })
    });
  },

  async actualizarEstatusIngreso(idIngreso, nuevoEstatus) {
    return fetchBackend(`/ingresos/${idIngreso}/estatus?estatus=${encodeURIComponent(nuevoEstatus)}`, {
      method: "PATCH"
    });
  }
};