package com.constructora.sistemaObras;

import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import static org.hamcrest.Matchers.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class FlujoCompletoObraE2ETest {

    @Autowired
    private MockMvc mockMvc;

    private String login(String correo, String password) throws Exception {
        MvcResult res = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"correo\":\"" + correo + "\",\"password\":\"" + password + "\"}"))
                .andExpect(status().isOk())
                .andReturn();
        return JsonPath.read(res.getResponse().getContentAsString(), "$.token");
    }

    @Test
    void flujoEndToEndCompletoEntreTresRoles() throws Exception {
        String tokenAdmin = login("admin@constructora-ags.mx", "AdminTest2026*");

        MvcResult resCliente = mockMvc.perform(post("/api/usuarios")
                        .header("Authorization", "Bearer " + tokenAdmin)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "rol": { "idRol": 3 },
                                  "nombre1": "Roberto",
                                  "apellidoPaterno": "Salazar",
                                  "correo": "rsalazar@cliente-e2e.mx",
                                  "password": "ClienteE2E2026*",
                                  "rfc": "SARR880720KL3"
                                }
                                """))
                .andExpect(status().isCreated())
                .andReturn();
        int idCliente = JsonPath.read(resCliente.getResponse().getContentAsString(), "$.idUsuario");

        MvcResult resCuenta = mockMvc.perform(post("/api/cuentas-bancarias")
                        .header("Authorization", "Bearer " + tokenAdmin)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"nombreBanco\":\"Santander E2E\",\"numeroCuenta\":\"5566778899\"}"))
                .andExpect(status().isCreated())
                .andReturn();
        int idCuenta = JsonPath.read(resCuenta.getResponse().getContentAsString(), "$.idCuenta");

        MvcResult resObra = mockMvc.perform(post("/api/obras")
                        .header("Authorization", "Bearer " + tokenAdmin)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "idUsuarioCliente": %d,
                                  "nombre": "Torre Médica E2E",
                                  "descripcion": "Edificio de consultorios de 3 niveles",
                                  "calleNumero": "Av. Aguascalientes 800",
                                  "ciudad": "Aguascalientes",
                                  "municipio": "Aguascalientes",
                                  "estado": "Aguascalientes",
                                  "codigoPostal": "20130",
                                  "fechaInicio": "2026-11-01",
                                  "fechaFinEstimada": "2027-06-30",
                                  "estatus": "ACTIVA"
                                }
                                """.formatted(idCliente)))
                .andExpect(status().isCreated())
                .andReturn();
        int idObra = JsonPath.read(resObra.getResponse().getContentAsString(), "$.idObra");

        MvcResult resPres = mockMvc.perform(post("/api/presupuestos/obra/" + idObra)
                        .header("Authorization", "Bearer " + tokenAdmin)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"montoTotal\":1000000.00,\"fechaAprobacion\":\"2026-11-01\",\"estatus\":\"APROBADO\"}"))
                .andExpect(status().isCreated())
                .andReturn();
        int idPresupuesto = JsonPath.read(resPres.getResponse().getContentAsString(), "$.idPresupuesto");

        String tokenResidente = login("oriol.residente@constructora-ags.mx", "ResidenteTest2026*");

        mockMvc.perform(patch("/api/obras/" + idObra + "/avance")
                        .header("Authorization", "Bearer " + tokenResidente)
                        .param("porcentaje", "35.5"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.porcentajeAvance", is(35.5)));

        MvcResult resGastoValido = mockMvc.perform(post("/api/gastos/presupuesto/" + idPresupuesto)
                        .header("Authorization", "Bearer " + tokenResidente)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"descripcion\":\"Cimentación y acero\",\"monto\":250000.00,\"fechaGasto\":\"2026-11-10\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.estatusAprobacion", is("PENDIENTE")))
                .andReturn();
        int idGastoValido = JsonPath.read(resGastoValido.getResponse().getContentAsString(), "$.idGasto");

        MvcResult resGastoExcedido = mockMvc.perform(post("/api/gastos/presupuesto/" + idPresupuesto)
                        .header("Authorization", "Bearer " + tokenResidente)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"descripcion\":\"Compra excesiva\",\"monto\":900000.00,\"fechaGasto\":\"2026-11-12\"}"))
                .andExpect(status().isCreated())
                .andReturn();
        int idGastoExcedido = JsonPath.read(resGastoExcedido.getResponse().getContentAsString(), "$.idGasto");

        mockMvc.perform(patch("/api/gastos/" + idGastoValido + "/aprobar")
                        .header("Authorization", "Bearer " + tokenResidente))
                .andExpect(status().isForbidden());

        mockMvc.perform(patch("/api/gastos/" + idGastoValido + "/aprobar")
                        .header("Authorization", "Bearer " + tokenAdmin))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.estatusAprobacion", is("APROBADO")));

        mockMvc.perform(patch("/api/gastos/" + idGastoExcedido + "/aprobar")
                        .header("Authorization", "Bearer " + tokenAdmin))
                .andExpect(status().isBadRequest());

        mockMvc.perform(patch("/api/gastos/" + idGastoExcedido + "/rechazar")
                        .header("Authorization", "Bearer " + tokenAdmin))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.estatusAprobacion", is("RECHAZADO")));

        MvcResult resIngreso = mockMvc.perform(post("/api/ingresos")
                        .header("Authorization", "Bearer " + tokenAdmin)
                        .param("idPresupuesto", String.valueOf(idPresupuesto))
                        .param("idCuenta", String.valueOf(idCuenta))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"monto\":500000.00,\"fechaDeposito\":\"2026-11-15\",\"referencia\":\"SPEI-E2E-01\",\"estatus\":\"PENDIENTE\"}"))
                .andExpect(status().isCreated())
                .andReturn();
        int idIngreso = JsonPath.read(resIngreso.getResponse().getContentAsString(), "$.idIngreso");

        mockMvc.perform(patch("/api/ingresos/" + idIngreso + "/estatus")
                        .header("Authorization", "Bearer " + tokenAdmin)
                        .param("estatus", "CONCILIADO"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.estatus", is("CONCILIADO")));

        String tokenClienteE2E = login("rsalazar@cliente-e2e.mx", "ClienteE2E2026*");

        mockMvc.perform(get("/api/obras")
                        .header("Authorization", "Bearer " + tokenClienteE2E))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].nombre", is("Torre Médica E2E")))
                .andExpect(jsonPath("$[0].porcentajeAvance", is(35.5)));

        mockMvc.perform(get("/api/gastos")
                        .header("Authorization", "Bearer " + tokenClienteE2E))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(2)));

        mockMvc.perform(get("/api/ingresos")
                        .header("Authorization", "Bearer " + tokenClienteE2E))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].estatus", is("CONCILIADO")));
    }
}