package com.constructora.sistemaObras;

import com.constructora.sistemaObras.entity.CuentaBancaria;
import com.constructora.sistemaObras.exception.GlobalExceptionHandler;
import com.constructora.sistemaObras.repository.CuentaBancariaRepository;
import com.constructora.sistemaObras.repository.UsuarioRepository;
import com.constructora.sistemaObras.security.JwtService;
import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.web.server.ResponseStatusException;

import static org.hamcrest.Matchers.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class CoberturaCompletaRestoTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private CuentaBancariaRepository cuentaBancariaRepository;

    @Autowired
    private UsuarioRepository usuarioRepository;

    private String loginAdmin() throws Exception {
        MvcResult res = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"correo\":\"admin@constructora-ags.mx\",\"password\":\"AdminTest2026*\"}"))
                .andExpect(status().isOk())
                .andReturn();
        return JsonPath.read(res.getResponse().getContentAsString(), "$.token");
    }

    @Test
    void cubrirCasosBordeObrasYPresupuestos() throws Exception {
        String token = loginAdmin();

        // Listar clientes activos y cuentas bancarias
        mockMvc.perform(get("/api/usuarios/clientes")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", not(empty())));

        mockMvc.perform(get("/api/cuentas-bancarias")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk());

        // Validaciones negativas al crear obra
        mockMvc.perform(post("/api/obras")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"nombre\":\"Sin Cliente\"}"))
                .andExpect(status().isBadRequest());

        mockMvc.perform(post("/api/obras")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"idUsuarioCliente\":9999,\"nombre\":\"Cliente Inexistente\"}"))
                .andExpect(status().isBadRequest());

        mockMvc.perform(post("/api/obras")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"idUsuarioCliente\":1,\"nombre\":\"Admin No Es Cliente\"}"))
                .andExpect(status().isBadRequest());

        mockMvc.perform(post("/api/obras")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "idUsuarioCliente": 3,
                                  "nombre": "Fechas Invertidas",
                                  "descripcion": "Prueba",
                                  "calleNumero": "Calle 1",
                                  "ciudad": "Ags",
                                  "municipio": "Ags",
                                  "codigoPostal": "20000",
                                  "fechaInicio": "2026-12-10",
                                  "fechaFinEstimada": "2026-10-01"
                                }
                                """))
                .andExpect(status().isBadRequest());

        mockMvc.perform(post("/api/obras")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "idUsuarioCliente": 3,
                                  "nombre": "Avance Invalido",
                                  "descripcion": "Prueba",
                                  "calleNumero": "Calle 1",
                                  "ciudad": "Ags",
                                  "municipio": "Ags",
                                  "codigoPostal": "20000",
                                  "porcentajeAvance": -5
                                }
                                """))
                .andExpect(status().isBadRequest());

        // Crear obra válida omitiendo estado y estatus para cubrir valores por defecto
        MvcResult resObra = mockMvc.perform(post("/api/obras")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "idUsuarioCliente": 3,
                                  "nombre": "Obra Cobertura Defaults",
                                  "descripcion": "Prueba de valores por defecto",
                                  "calleNumero": "Av. Norte 100",
                                  "ciudad": "Aguascalientes",
                                  "municipio": "Aguascalientes",
                                  "codigoPostal": "20100",
                                  "fechaInicio": "2026-11-01",
                                  "fechaFinEstimada": "2027-05-01"
                                }
                                """))
                .andExpect(status().isCreated())
                .andReturn();
        int idObra = JsonPath.read(resObra.getResponse().getContentAsString(), "$.idObra");

        mockMvc.perform(patch("/api/obras/" + idObra + "/estado")
                        .header("Authorization", "Bearer " + token)
                        .param("estado", "PAUSADA"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.estatus", is("PAUSADA")));

        mockMvc.perform(patch("/api/obras/" + idObra + "/estado")
                        .header("Authorization", "Bearer " + token)
                        .param("estado", "ESTATUS_FALSO"))
                .andExpect(status().isBadRequest());

        // Presupuestos: errores de monto <= 0, obra 404, creación válida y actualización de monto
        mockMvc.perform(post("/api/presupuestos/obra/" + idObra)
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"montoTotal\":0}"))
                .andExpect(status().isBadRequest());

        mockMvc.perform(post("/api/presupuestos/obra/9999")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"montoTotal\":50000}"))
                .andExpect(status().isNotFound());

        MvcResult resPres = mockMvc.perform(post("/api/presupuestos/obra/" + idObra)
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"montoTotal\":500000.00}"))
                .andExpect(status().isCreated())
                .andReturn();
        int idPres = JsonPath.read(resPres.getResponse().getContentAsString(), "$.idPresupuesto");

        mockMvc.perform(patch("/api/presupuestos/" + idPres)
                        .header("Authorization", "Bearer " + token)
                        .param("montoTotal", "650000.00"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.estatus", is("MODIFICADO")));

        mockMvc.perform(patch("/api/presupuestos/" + idPres)
                        .header("Authorization", "Bearer " + token)
                        .param("montoTotal", "-10"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void cubrirCasosBordeGastosIngresosUsuariosYSeguridad() throws Exception {
        String token = loginAdmin();

        // Gastos: descripción vacía, monto <= 0, presupuesto 404 y doble aprobación/rechazo
        mockMvc.perform(post("/api/gastos/presupuesto/1")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"descripcion\":\"\",\"monto\":100}"))
                .andExpect(status().isBadRequest());

        mockMvc.perform(post("/api/gastos/presupuesto/1")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"descripcion\":\"Gasto cero\",\"monto\":0}"))
                .andExpect(status().isBadRequest());

        mockMvc.perform(post("/api/gastos/presupuesto/9999")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"descripcion\":\"No existe\",\"monto\":100}"))
                .andExpect(status().isNotFound());

        MvcResult resGasto = mockMvc.perform(post("/api/gastos/presupuesto/1")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"descripcion\":\"Material eléctrico\",\"monto\":1500.00,\"fechaGasto\":\"2026-12-01\"}"))
                .andExpect(status().isCreated())
                .andReturn();
        int idGasto = JsonPath.read(resGasto.getResponse().getContentAsString(), "$.idGasto");

        mockMvc.perform(patch("/api/gastos/" + idGasto + "/aprobar")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk());

        // Intentar aprobar o rechazar un gasto ya APROBADO -> 400
        mockMvc.perform(patch("/api/gastos/" + idGasto + "/aprobar")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isBadRequest());

        mockMvc.perform(patch("/api/gastos/" + idGasto + "/rechazar")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isBadRequest());

        // Ingresos: cuenta activa vs inactiva, monto <= 0, cancelado inmutable y estatus inválido
        int idCuentaActiva = cuentaBancariaRepository.findAll().stream()
                .filter(c -> Boolean.TRUE.equals(c.getIsActiva()))
                .findFirst()
                .orElseThrow()
                .getIdCuenta();

        CuentaBancaria inactiva = new CuentaBancaria();
        inactiva.setNombreBanco("Banco Inactivo");
        inactiva.setNumeroCuenta("0000111122");
        inactiva.setIsActiva(false);
        CuentaBancaria cuentaInactivaGuardada = cuentaBancariaRepository.save(inactiva);

        mockMvc.perform(post("/api/ingresos")
                        .header("Authorization", "Bearer " + token)
                        .param("idPresupuesto", "1")
                        .param("idCuenta", String.valueOf(cuentaInactivaGuardada.getIdCuenta()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"monto\":5000,\"fechaDeposito\":\"2026-12-01\"}"))
                .andExpect(status().isBadRequest());

        mockMvc.perform(post("/api/ingresos")
                        .header("Authorization", "Bearer " + token)
                        .param("idPresupuesto", "1")
                        .param("idCuenta", String.valueOf(idCuentaActiva))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"monto\":0,\"fechaDeposito\":\"2026-12-01\"}"))
                .andExpect(status().isBadRequest());

        MvcResult resIngreso = mockMvc.perform(post("/api/ingresos")
                        .header("Authorization", "Bearer " + token)
                        .param("idPresupuesto", "1")
                        .param("idCuenta", String.valueOf(idCuentaActiva))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"monto\":12000,\"fechaDeposito\":\"2026-12-01\"}"))
                .andExpect(status().isCreated())
                .andReturn();
        int idIngreso = JsonPath.read(resIngreso.getResponse().getContentAsString(), "$.idIngreso");

        mockMvc.perform(patch("/api/ingresos/" + idIngreso + "/estatus")
                        .header("Authorization", "Bearer " + token)
                        .param("estatus", "CANCELADO"))
                .andExpect(status().isOk());

        mockMvc.perform(patch("/api/ingresos/" + idIngreso + "/estatus")
                        .header("Authorization", "Bearer " + token)
                        .param("estatus", "CONCILIADO"))
                .andExpect(status().isBadRequest());

        mockMvc.perform(patch("/api/ingresos/" + idIngreso + "/estatus")
                        .header("Authorization", "Bearer " + token)
                        .param("estatus", "INVALIDO"))
                .andExpect(status().isBadRequest());

        // Usuarios y cuentas bancarias: validaciones de duplicados y campos vacíos
        String rfcExistente = usuarioRepository.findByCorreoIgnoreCase("admin@constructora-ags.mx")
                .orElseThrow()
                .getRfc();

        mockMvc.perform(post("/api/usuarios")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"rol\":{\"idRol\":3},\"nombre1\":\"Dup\",\"apellidoPaterno\":\"Correo\",\"correo\":\"admin@constructora-ags.mx\",\"password\":\"Password123\",\"rfc\":\"DUPC900101AB1\"}"))
                .andExpect(status().isBadRequest());

        mockMvc.perform(post("/api/usuarios")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"rol\":{\"idRol\":3},\"nombre1\":\"Dup\",\"apellidoPaterno\":\"RFC\",\"correo\":\"nuevo.unico@test.mx\",\"password\":\"Password123\",\"rfc\":\"" + rfcExistente + "\"}"))
                .andExpect(status().isBadRequest());

        mockMvc.perform(post("/api/cuentas-bancarias")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"nombreBanco\":\"\",\"numeroCuenta\":\"12345\"}"))
                .andExpect(status().isBadRequest());

        // Token JWT malformado -> 401
        mockMvc.perform(get("/api/obras")
                        .header("Authorization", "Bearer token.falso.invalido"))
                .andExpect(status().isUnauthorized());

        // Validaciones unitarias de JwtService y GlobalExceptionHandler
        assertThrows(IllegalStateException.class, () -> new JwtService("clave-corta", 1000L));
        JwtService jwtTemp = new JwtService("ClaveSecretaDePruebaUnitariaConMasDe32Bytes!", 1000L);
        assertFalse(jwtTemp.esTokenValido(null));

        GlobalExceptionHandler handler = new GlobalExceptionHandler();
        assertEquals(HttpStatus.CONFLICT,
                handler.manejarIntegridad(new DataIntegrityViolationException("dup")).getStatusCode());
        assertEquals(HttpStatus.BAD_REQUEST,
                handler.manejarResponseStatus(new ResponseStatusException(HttpStatus.BAD_REQUEST)).getStatusCode());
    }
    @Test
    void cubrirRamasRestantesServiciosYExcepciones() throws Exception {
        String tokenAdmin = loginAdmin();

        // 1. Consultas GET autenticadas como INGENIERO_RESIDENTE
        MvcResult resLoginRes = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"correo\":\"oriol.residente@constructora-ags.mx\",\"password\":\"ResidenteTest2026*\"}"))
                .andExpect(status().isOk())
                .andReturn();
        String tokenResidente = JsonPath.read(resLoginRes.getResponse().getContentAsString(), "$.token");

        mockMvc.perform(get("/api/obras").header("Authorization", "Bearer " + tokenResidente))
                .andExpect(status().isOk());
        mockMvc.perform(get("/api/presupuestos").header("Authorization", "Bearer " + tokenResidente))
                .andExpect(status().isOk());
        mockMvc.perform(get("/api/gastos").header("Authorization", "Bearer " + tokenResidente))
                .andExpect(status().isOk());
        mockMvc.perform(get("/api/ingresos").header("Authorization", "Bearer " + tokenResidente))
                .andExpect(status().isOk());

        // 2. Ramas de registros inexistentes (ID 9999) en todos los servicios
        mockMvc.perform(patch("/api/obras/9999/avance")
                        .header("Authorization", "Bearer " + tokenAdmin)
                        .param("porcentaje", "50"))
                .andExpect(status().is4xxClientError());

        mockMvc.perform(patch("/api/obras/9999/estado")
                        .header("Authorization", "Bearer " + tokenAdmin)
                        .param("estado", "ACTIVA"))
                .andExpect(status().is4xxClientError());

        mockMvc.perform(patch("/api/presupuestos/9999")
                        .header("Authorization", "Bearer " + tokenAdmin)
                        .param("montoTotal", "100000"))
                .andExpect(status().is4xxClientError());

        mockMvc.perform(patch("/api/gastos/9999/aprobar")
                        .header("Authorization", "Bearer " + tokenAdmin))
                .andExpect(status().is4xxClientError());

        mockMvc.perform(patch("/api/gastos/9999/rechazar")
                        .header("Authorization", "Bearer " + tokenAdmin))
                .andExpect(status().is4xxClientError());

        mockMvc.perform(patch("/api/ingresos/9999/estatus")
                        .header("Authorization", "Bearer " + tokenAdmin)
                        .param("estatus", "CONCILIADO"))
                .andExpect(status().is4xxClientError());

        mockMvc.perform(post("/api/ingresos")
                        .header("Authorization", "Bearer " + tokenAdmin)
                        .param("idPresupuesto", "9999")
                        .param("idCuenta", "1")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"monto\":5000,\"fechaDeposito\":\"2026-12-01\"}"))
                .andExpect(status().is4xxClientError());

        mockMvc.perform(post("/api/ingresos")
                        .header("Authorization", "Bearer " + tokenAdmin)
                        .param("idPresupuesto", "1")
                        .param("idCuenta", "9999")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"monto\":5000,\"fechaDeposito\":\"2026-12-01\"}"))
                .andExpect(status().is4xxClientError());

        // 3. Validaciones de rol inexistente y datos incompletos en UsuarioService
        mockMvc.perform(post("/api/usuarios")
                        .header("Authorization", "Bearer " + tokenAdmin)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"rol\":{\"idRol\":9999},\"nombre1\":\"Sin\",\"apellidoPaterno\":\"Rol\",\"correo\":\"sinrol@test.mx\",\"password\":\"Password123\"}"))
                .andExpect(status().is4xxClientError());

        mockMvc.perform(post("/api/usuarios")
                        .header("Authorization", "Bearer " + tokenAdmin)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"rol\":{\"idRol\":2},\"nombre1\":\"\",\"apellidoPaterno\":\"Vacio\",\"correo\":\"vacio@test.mx\",\"password\":\"Password123\"}"))
                .andExpect(status().isBadRequest());

        // 4. Manejadores restantes de GlobalExceptionHandler y tokens vacíos en JwtService
        GlobalExceptionHandler handler = new GlobalExceptionHandler();
        assertEquals(HttpStatus.NOT_FOUND,
                handler.manejarNoEncontrado(new RuntimeException("Recurso no encontrado")).getStatusCode());

        var bindingResult = new org.springframework.validation.BeanPropertyBindingResult(new Object(), "objeto");
        var validEx = new org.springframework.web.bind.MethodArgumentNotValidException(null, bindingResult);
        assertEquals(HttpStatus.BAD_REQUEST, handler.manejarValidacionBean(validEx).getStatusCode());

        JwtService jwtTemp = new JwtService("ClaveSecretaDePruebaUnitariaConMasDe32Bytes!", 1000L);
        assertFalse(jwtTemp.esTokenValido(""));
        assertFalse(jwtTemp.esTokenValido("token.invalido.firma"));
    }
}