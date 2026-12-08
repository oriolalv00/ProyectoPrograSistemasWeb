package com.constructora.sistemaObras;

import com.constructora.sistemaObras.entity.*;
import com.constructora.sistemaObras.repository.*;
import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.math.BigDecimal;
import java.time.LocalDate;

import static org.hamcrest.Matchers.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class IntegracionSeguridadYReglasTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private UsuarioRepository usuarioRepository;

    @Autowired
    private RolRepository rolRepository;

    @Autowired
    private ObraRepository obraRepository;

    @Autowired
    private PresupuestoRepository presupuestoRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    private String obtenerToken(String correo, String password) throws Exception {
        String body = "{\"correo\":\"" + correo + "\",\"password\":\"" + password + "\"}";
        MvcResult result = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.token", not(emptyString())))
                .andReturn();

        return JsonPath.read(result.getResponse().getContentAsString(), "$.token");
    }

    @Test
    void debeRechazarAccesosSinTokenCon401() throws Exception {
        mockMvc.perform(get("/api/obras")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/presupuestos")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/gastos")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/ingresos")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/usuarios")).andExpect(status().isUnauthorized());
    }

    @Test
    void debeRechazarCredencialesInvalidasOVaciasCon401() throws Exception {
        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"correo\":\"admin@constructora-ags.mx\",\"password\":\"\"}"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"correo\":\"admin@constructora-ags.mx\",\"password\":\"ClaveIncorrecta999\"}"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"correo\":\"noexiste@constructora-ags.mx\",\"password\":\"AdminTest2026*\"}"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void debeAplicarControlDeAccesoPorRol403() throws Exception {
        String tokenCliente = obtenerToken("cgomez@inmobiliaria-centro.mx", "ClienteTest2026*");
        String tokenResidente = obtenerToken("oriol.residente@constructora-ags.mx", "ResidenteTest2026*");

        mockMvc.perform(get("/api/usuarios")
                        .header("Authorization", "Bearer " + tokenCliente))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/obras")
                        .header("Authorization", "Bearer " + tokenCliente)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"nombre\":\"Obra No Autorizada\"}"))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/usuarios")
                        .header("Authorization", "Bearer " + tokenResidente))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/presupuestos/obra/1")
                        .header("Authorization", "Bearer " + tokenResidente)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"montoTotal\":1000000}"))
                .andExpect(status().isForbidden());
    }

    @Test
    void debeAislarDatosEntreClientesDistintos() throws Exception {
        Rol rolCliente = rolRepository.findByNombre("CLIENTE").orElseThrow();

        Usuario otroCliente = usuarioRepository.findByCorreoIgnoreCase("cliente2@empresa.mx")
                .orElseGet(() -> {
                    Usuario u = new Usuario();
                    u.setRol(rolCliente);
                    u.setNombre1("Laura");
                    u.setApellidoPaterno("Méndez");
                    u.setRfc("MEML900101XY9");
                    u.setCorreo("cliente2@empresa.mx");
                    u.setPassword(passwordEncoder.encode("ClienteDos2026*"));
                    u.setActivo(true);
                    return usuarioRepository.save(u);
                });

        Obra obraPrivada = new Obra();
        obraPrivada.setIdUsuarioCliente(otroCliente.getIdUsuario());
        obraPrivada.setNombre("Bodega Industrial Sur");
        obraPrivada.setDescripcion("Nave industrial privada");
        obraPrivada.setCalleNumero("Blvd. Siglo XXI 500");
        obraPrivada.setCiudad("Aguascalientes");
        obraPrivada.setMunicipio("Aguascalientes");
        obraPrivada.setEstado("Aguascalientes");
        obraPrivada.setCodigoPostal("20290");
        obraPrivada.setFechaInicio(LocalDate.of(2026, 10, 1));
        obraPrivada.setFechaFinEstimada(LocalDate.of(2027, 4, 1));
        obraPrivada.setEstatus("ACTIVA");
        Obra guardada = obraRepository.save(obraPrivada);

        Presupuesto presPrivado = new Presupuesto();
        presPrivado.setObra(guardada);
        presPrivado.setMontoTotal(new BigDecimal("3200000.00"));
        presPrivado.setEstatus(EstatusPresupuesto.APROBADO);
        presupuestoRepository.save(presPrivado);

        String tokenCliente1 = obtenerToken("cgomez@inmobiliaria-centro.mx", "ClienteTest2026*");
        mockMvc.perform(get("/api/obras")
                        .header("Authorization", "Bearer " + tokenCliente1))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].nombre", not(hasItem("Bodega Industrial Sur"))));

        String tokenCliente2 = obtenerToken("cliente2@empresa.mx", "ClienteDos2026*");
        mockMvc.perform(get("/api/obras")
                        .header("Authorization", "Bearer " + tokenCliente2))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].nombre", is("Bodega Industrial Sur")));

        mockMvc.perform(get("/api/presupuestos")
                        .header("Authorization", "Bearer " + tokenCliente2))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)));
    }

    @Test
    void debeValidarReglasDeNegocioYEntradasInvalidas() throws Exception {
        String tokenAdmin = obtenerToken("admin@constructora-ags.mx", "AdminTest2026*");

        mockMvc.perform(post("/api/presupuestos/obra/1")
                        .header("Authorization", "Bearer " + tokenAdmin)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"montoTotal\":1000000,\"estatus\":\"APROBADO\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message", containsString("1 a 1")));

        mockMvc.perform(post("/api/usuarios")
                        .header("Authorization", "Bearer " + tokenAdmin)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"rol\":{\"idRol\":3},\"nombre1\":\"Test\",\"apellidoPaterno\":\"User\",\"correo\":\"invalido@test.mx\",\"password\":\"Password123\",\"rfc\":\"ABC123\"}"))
                .andExpect(status().isBadRequest());

        mockMvc.perform(patch("/api/obras/1/avance")
                        .header("Authorization", "Bearer " + tokenAdmin)
                        .param("porcentaje", "150"))
                .andExpect(status().isBadRequest());
    }
}