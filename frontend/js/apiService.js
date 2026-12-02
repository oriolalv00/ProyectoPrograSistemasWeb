import { mockDB } from "./mockData.js";

const API_BASE_URL = "http://localhost:8080/api";

function simularPeticionHttp(data) {
  return new Promise((resolve) => {
    setTimeout(() => {
      resolve(structuredClone(data));
    }, 120);
  });
}

async function fetchBackend(endpoint, options = {}) {
  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    headers: {
      "Content-Type": "application/json",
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
  // ==========================================================================
  // 1. AUTENTICACIÓN Y USUARIOS -> /api/auth/login y /api/usuarios
  // ==========================================================================
  async login(correo, password = "") {
    if (!correo || !correo.trim()) {
      throw new Error("Ingresa tu correo electrónico.");
    }

    try {
      return await fetchBackend("/auth/login", {
        method: "POST",
        body: JSON.stringify({ correo: correo.trim(), password })
      });
    } catch (err) {
      if (!err.message.includes("Failed to fetch")) {
        throw err;
      }

      const usuarioEncontrado = mockDB.usuarios.find(
          (u) => u.correo.toLowerCase() === correo.trim().toLowerCase()
      );
      if (!usuarioEncontrado) {
        throw new Error("No existe ningún usuario registrado con ese correo.");
      }
      if (usuarioEncontrado.isActivo === false) {
        throw new Error("Esta cuenta de usuario se encuentra desactivada.");
      }
      return simularPeticionHttp(usuarioEncontrado);
    }
  },

  async getUsuarios() {
    try {
      return await fetchBackend("/usuarios");
    } catch (_) {
      return simularPeticionHttp(mockDB.usuarios);
    }
  },

  async crearUsuario(datosUsuario) {
    if (!datosUsuario.nombre1 || !datosUsuario.apellidoPaterno || !datosUsuario.correo || !datosUsuario.password) {
      throw new Error("Primer nombre, apellido paterno, correo y contraseña son obligatorios.");
    }
    if (!datosUsuario.rfc || datosUsuario.rfc.trim().length !== 13) {
      throw new Error("El RFC debe tener exactamente 13 caracteres.");
    }

    const rolObj = mockDB.roles.find((r) => r.idRol === Number(datosUsuario.idRol));
    if (!rolObj) {
      throw new Error("Debes seleccionar un rol válido.");
    }

    const nombre1 = datosUsuario.nombre1.trim();
    const nombre2 = datosUsuario.nombre2 ? datosUsuario.nombre2.trim() : null;

    const payloadUsuario = {
      rol: { idRol: rolObj.idRol, nombre: rolObj.nombre },
      nombre1,
      nombre2,
      apellidoPaterno: datosUsuario.apellidoPaterno.trim(),
      apellidoMaterno: datosUsuario.apellidoMaterno ? datosUsuario.apellidoMaterno.trim() : null,
      correo: datosUsuario.correo.trim(),
      password: datosUsuario.password,
      rfc: datosUsuario.rfc.trim().toUpperCase(),
      isActivo: true
    };

    try {
      return await fetchBackend("/usuarios", {
        method: "POST",
        body: JSON.stringify(payloadUsuario)
      });
    } catch (err) {
      if (!err.message.includes("Failed to fetch")) {
        throw err;
      }
      const nuevoUsuario = { ...payloadUsuario, idUsuario: Date.now() };
      mockDB.usuarios.push(nuevoUsuario);
      return simularPeticionHttp(nuevoUsuario);
    }
  },

  // ==========================================================================
  // 2. CUENTAS BANCARIAS -> /api/cuentas-bancarias
  // ==========================================================================
  async getCuentasBancarias() {
    try {
      return await fetchBackend("/cuentas-bancarias");
    } catch (_) {
      return simularPeticionHttp(mockDB.cuentasBancarias);
    }
  },

  async crearCuentaBancaria(datosCuenta) {
    const nombreBanco = (datosCuenta.nombreBanco || datosCuenta.banco || "").trim();
    const numeroCuenta = (datosCuenta.numeroCuenta || "").trim();

    if (!nombreBanco || !numeroCuenta) {
      throw new Error("La institución bancaria y el número de cuenta son obligatorios.");
    }

    const payloadCuenta = {
      nombreBanco,
      numeroCuenta,
      isActivo: true
    };

    try {
      return await fetchBackend("/cuentas-bancarias", {
        method: "POST",
        body: JSON.stringify(payloadCuenta)
      });
    } catch (err) {
      if (!err.message.includes("Failed to fetch")) {
        throw err;
      }
      const nuevaCuenta = { ...payloadCuenta, idCuenta: Date.now() };
      mockDB.cuentasBancarias.push(nuevaCuenta);
      return simularPeticionHttp(nuevaCuenta);
    }
  },

  // ==========================================================================
  // 3. OBRAS -> /api/obras
  // ==========================================================================
  async getObras() {
    try {
      return await fetchBackend("/obras");
    } catch (_) {
      return simularPeticionHttp(mockDB.obras);
    }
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

    const payloadBackend = {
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
    };

    try {
      return await fetchBackend("/obras", {
        method: "POST",
        body: JSON.stringify(payloadBackend)
      });
    } catch (err) {
      if (!err.message.includes("Failed to fetch")) {
        throw err;
      }
      const nuevaObraMock = {
        ...payloadBackend,
        idObra: Date.now()
      };
      mockDB.obras.push(nuevaObraMock);
      return simularPeticionHttp(nuevaObraMock);
    }
  },

  async actualizarEstatusObra(idObra, nuevoEstatus) {
    try {
      return await fetchBackend(`/obras/${idObra}/estado?estado=${encodeURIComponent(nuevoEstatus)}`, {
        method: "PATCH"
      });
    } catch (err) {
      if (!err.message.includes("Failed to fetch")) {
        throw err;
      }
      const obra = mockDB.obras.find((o) => o.idObra === Number(idObra));
      if (!obra) throw new Error("Obra no encontrada.");
      obra.estatus = nuevoEstatus;
      return simularPeticionHttp(obra);
    }
  },

  async actualizarAvanceObra(idObra, porcentaje) {
    const valor = Number(porcentaje);
    if (Number.isNaN(valor) || valor < 0 || valor > 100) {
      throw new Error("El porcentaje de avance debe estar entre 0 y 100.");
    }

    try {
      return await fetchBackend(`/obras/${idObra}/avance?porcentaje=${encodeURIComponent(valor)}`, {
        method: "PATCH"
      });
    } catch (err) {
      if (!err.message.includes("Failed to fetch")) {
        throw err;
      }
      const obra = mockDB.obras.find((o) => o.idObra === Number(idObra));
      if (!obra) throw new Error("Obra no encontrada.");
      obra.porcentajeAvance = valor;
      return simularPeticionHttp(obra);
    }
  },

  // ==========================================================================
  // 4. PRESUPUESTOS -> /api/presupuestos
  // ==========================================================================
  async getPresupuestos() {
    try {
      return await fetchBackend("/presupuestos");
    } catch (_) {
      return simularPeticionHttp(mockDB.presupuestos);
    }
  },

  async crearPresupuesto(datosPresupuesto) {
    const idObraNum = Number(datosPresupuesto.idObra);
    const montoNum = Number(datosPresupuesto.montoTotal);
    const estatusValido = ["APROBADO", "BORRADOR"].includes(datosPresupuesto.estatus)
        ? datosPresupuesto.estatus
        : "APROBADO";

    if (!idObraNum) {
      throw new Error("Selecciona una obra válida.");
    }
    if (!montoNum || montoNum <= 0) {
      throw new Error("El monto total del presupuesto debe ser mayor a $0.00.");
    }

    const payloadBackend = {
      montoTotal: montoNum,
      fechaAprobacion: datosPresupuesto.fechaAprobacion || new Date().toISOString().split("T")[0],
      estatus: estatusValido
    };

    try {
      return await fetchBackend(`/presupuestos/obra/${idObraNum}`, {
        method: "POST",
        body: JSON.stringify(payloadBackend)
      });
    } catch (err) {
      if (!err.message.includes("Failed to fetch")) {
        throw err;
      }

      const yaTiene = mockDB.presupuestos.some((p) => p.obra.idObra === idObraNum);
      if (yaTiene) {
        throw new Error("Esta obra ya cuenta con un presupuesto asignado (relación 1 a 1).");
      }

      const obra = mockDB.obras.find((o) => o.idObra === idObraNum);
      if (!obra) throw new Error("La obra seleccionada no existe.");

      const nuevoPresupuesto = {
        idPresupuesto: Date.now(),
        obra: { idObra: obra.idObra, nombre: obra.nombre },
        ...payloadBackend
      };
      mockDB.presupuestos.push(nuevoPresupuesto);
      return simularPeticionHttp(nuevoPresupuesto);
    }
  },

  async actualizarMontoPresupuesto(idPresupuesto, montoTotal) {
    const montoNum = Number(montoTotal);
    if (!montoNum || montoNum <= 0) {
      throw new Error("El nuevo monto del presupuesto debe ser mayor a $0.00.");
    }

    try {
      return await fetchBackend(`/presupuestos/${idPresupuesto}?montoTotal=${encodeURIComponent(montoNum)}`, {
        method: "PATCH"
      });
    } catch (err) {
      if (!err.message.includes("Failed to fetch")) {
        throw err;
      }
      const pres = mockDB.presupuestos.find((p) => p.idPresupuesto === Number(idPresupuesto));
      if (!pres) throw new Error("Presupuesto no encontrado.");
      pres.montoTotal = montoNum;
      pres.estatus = "MODIFICADO";
      return simularPeticionHttp(pres);
    }
  },

  // ==========================================================================
  // 5. GASTOS -> /api/gastos
  // ==========================================================================
  async getGastos() {
    try {
      return await fetchBackend("/gastos");
    } catch (_) {
      return simularPeticionHttp(mockDB.gastos);
    }
  },

  async crearGasto(datosGasto) {
    const idPresupuestoNum = Number(datosGasto.idPresupuesto);
    const montoNum = Number(datosGasto.monto);

    if (!datosGasto.descripcion || !datosGasto.fechaGasto) {
      throw new Error("La descripción y la fecha del gasto son obligatorias.");
    }
    if (!montoNum || montoNum <= 0) {
      throw new Error("El monto del gasto debe ser mayor a $0.00.");
    }

    const payloadBackend = {
      descripcion: datosGasto.descripcion.trim(),
      monto: montoNum,
      fechaGasto: datosGasto.fechaGasto
    };

    try {
      return await fetchBackend(`/gastos/presupuesto/${idPresupuestoNum}`, {
        method: "POST",
        body: JSON.stringify(payloadBackend)
      });
    } catch (err) {
      if (!err.message.includes("Failed to fetch")) {
        throw err;
      }

      const presupuesto = mockDB.presupuestos.find((p) => p.idPresupuesto === idPresupuestoNum);
      if (!presupuesto) throw new Error("Debes seleccionar un presupuesto válido.");

      const nuevoGasto = {
        idGasto: Date.now(),
        presupuesto: {
          idPresupuesto: presupuesto.idPresupuesto,
          obra: { ...presupuesto.obra }
        },
        ...payloadBackend,
        estatusAprobacion: "PENDIENTE"
      };
      mockDB.gastos.push(nuevoGasto);
      return simularPeticionHttp(nuevoGasto);
    }
  },

  async aprobarGasto(idGasto) {
    try {
      return await fetchBackend(`/gastos/${idGasto}/aprobar`, { method: "PATCH" });
    } catch (err) {
      if (!err.message.includes("Failed to fetch")) {
        throw err;
      }
      const gasto = mockDB.gastos.find((g) => g.idGasto === Number(idGasto));
      if (!gasto) throw new Error("Gasto no encontrado.");
      gasto.estatusAprobacion = "APROBADO";
      return simularPeticionHttp(gasto);
    }
  },

  async rechazarGasto(idGasto) {
    try {
      return await fetchBackend(`/gastos/${idGasto}/rechazar`, { method: "PATCH" });
    } catch (err) {
      if (!err.message.includes("Failed to fetch")) {
        throw err;
      }
      const gasto = mockDB.gastos.find((g) => g.idGasto === Number(idGasto));
      if (!gasto) throw new Error("Gasto no encontrado.");
      gasto.estatusAprobacion = "RECHAZADO";
      return simularPeticionHttp(gasto);
    }
  },

  // ==========================================================================
  // 6. INGRESOS -> /api/ingresos
  // ==========================================================================
  async getIngresos() {
    try {
      return await fetchBackend("/ingresos");
    } catch (_) {
      return simularPeticionHttp(mockDB.ingresos);
    }
  },

  async crearIngreso(datosIngreso) {
    const idPresupuestoNum = Number(datosIngreso.idPresupuesto);
    const idCuentaNum = Number(datosIngreso.idCuenta);
    const montoNum = Number(datosIngreso.monto);
    const estatusIngreso = datosIngreso.estatus === "PENDIENTE" ? "PENDIENTE" : "CONCILIADO";

    if (!datosIngreso.fechaDeposito) {
      throw new Error("La fecha de depósito es obligatoria.");
    }
    if (!montoNum || montoNum <= 0) {
      throw new Error("El monto del ingreso debe ser mayor a $0.00.");
    }

    const payloadBackend = {
      monto: montoNum,
      fechaDeposito: datosIngreso.fechaDeposito,
      referencia: datosIngreso.referencia ? datosIngreso.referencia.trim() : null,
      estatus: estatusIngreso
    };

    try {
      const query = `?idPresupuesto=${encodeURIComponent(idPresupuestoNum)}&idCuenta=${encodeURIComponent(idCuentaNum)}`;
      return await fetchBackend(`/ingresos${query}`, {
        method: "POST",
        body: JSON.stringify(payloadBackend)
      });
    } catch (err) {
      if (!err.message.includes("Failed to fetch")) {
        throw err;
      }

      const presupuesto = mockDB.presupuestos.find((p) => p.idPresupuesto === idPresupuestoNum);
      const cuenta = mockDB.cuentasBancarias.find((c) => c.idCuenta === idCuentaNum);
      if (!presupuesto || !cuenta) throw new Error("Presupuesto o cuenta bancaria inválidos.");

      const nuevoIngreso = {
        idIngreso: Date.now(),
        presupuesto: {
          idPresupuesto: presupuesto.idPresupuesto,
          obra: { ...presupuesto.obra }
        },
        cuentaBancaria: {
          idCuenta: cuenta.idCuenta,
          nombreBanco: cuenta.nombreBanco || cuenta.banco,
          numeroCuenta: cuenta.numeroCuenta
        },
        ...payloadBackend
      };
      mockDB.ingresos.push(nuevoIngreso);
      return simularPeticionHttp(nuevoIngreso);
    }
  },

  async actualizarEstatusIngreso(idIngreso, nuevoEstatus) {
    try {
      return await fetchBackend(`/ingresos/${idIngreso}/estatus?estatus=${encodeURIComponent(nuevoEstatus)}`, {
        method: "PATCH"
      });
    } catch (err) {
      if (!err.message.includes("Failed to fetch")) {
        throw err;
      }
      const ingreso = mockDB.ingresos.find((i) => i.idIngreso === Number(idIngreso));
      if (!ingreso) throw new Error("Ingreso no encontrado.");
      ingreso.estatus = nuevoEstatus;
      return simularPeticionHttp(ingreso);
    }
  }
};