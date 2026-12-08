package com.constructora.sistemaObras.config;

import com.constructora.sistemaObras.entity.*;
import com.constructora.sistemaObras.repository.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;

@Component
public class DataInitializer implements ApplicationRunner {

    private final RolRepository rolRepository;
    private final UsuarioRepository usuarioRepository;
    private final CuentaBancariaRepository cuentaBancariaRepository;
    private final ObraRepository obraRepository;
    private final PresupuestoRepository presupuestoRepository;
    private final PasswordEncoder passwordEncoder;

    @Value("${SEED_ADMIN_PASSWORD:}")
    private String adminPass;

    @Value("${SEED_RESIDENTE_PASSWORD:}")
    private String residentePass;

    @Value("${SEED_CLIENTE_PASSWORD:}")
    private String clientePass;

    public DataInitializer(
            RolRepository rolRepository,
            UsuarioRepository usuarioRepository,
            CuentaBancariaRepository cuentaBancariaRepository,
            ObraRepository obraRepository,
            PresupuestoRepository presupuestoRepository,
            PasswordEncoder passwordEncoder
    ) {
        this.rolRepository = rolRepository;
        this.usuarioRepository = usuarioRepository;
        this.cuentaBancariaRepository = cuentaBancariaRepository;
        this.obraRepository = obraRepository;
        this.presupuestoRepository = presupuestoRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        Rol adminRol = asegurarRol("ADMINISTRADOR");
        Rol residenteRol = asegurarRol("INGENIERO_RESIDENTE");
        Rol clienteRol = asegurarRol("CLIENTE");

        asegurarUsuario(adminRol, "Ángel", "Fernando", "Hernández", "Torres",
                "HETA060115AB1", "admin@constructora-ags.mx", adminPass);
        asegurarUsuario(residenteRol, "Oriol", "Santiago", "Álvarez", "Santacruz",
                "AASO050912CD4", "oriol.residente@constructora-ags.mx", residentePass);
        Usuario cliente = asegurarUsuario(clienteRol, "Carlos", "Alberto", "Gómez", "Ruiz",
                "GORC850410EF7", "cgomez@inmobiliaria-centro.mx", clientePass);

        if (cuentaBancariaRepository.count() == 0) {
            CuentaBancaria c1 = new CuentaBancaria();
            c1.setNombreBanco("BBVA México");
            c1.setNumeroCuenta("0119845632");
            c1.setIsActiva(true);
            cuentaBancariaRepository.save(c1);

            CuentaBancaria c2 = new CuentaBancaria();
            c2.setNombreBanco("Banorte");
            c2.setNumeroCuenta("0845123987");
            c2.setIsActiva(true);
            cuentaBancariaRepository.save(c2);
        }

        if (obraRepository.count() == 0 && cliente != null) {
            Obra obra = new Obra();
            obra.setIdUsuarioCliente(cliente.getIdUsuario());
            obra.setNombre("Residencial Los Encinos - Etapa 1");
            obra.setDescripcion("Construcción de 4 viviendas unifamiliares de dos niveles con acabados residenciales.");
            obra.setCalleNumero("Av. Universidad 1420");
            obra.setColoniaCoto("Coto San Telmo");
            obra.setCiudad("Aguascalientes");
            obra.setMunicipio("Aguascalientes");
            obra.setEstado("Aguascalientes");
            obra.setCodigoPostal("20120");
            obra.setFechaInicio(LocalDate.of(2026, 9, 1));
            obra.setFechaFinEstimada(LocalDate.of(2027, 3, 30));
            obra.setEstatus("ACTIVA");
            Obra obraGuardada = obraRepository.save(obra);

            Presupuesto pres = new Presupuesto();
            pres.setObra(obraGuardada);
            pres.setMontoTotal(new BigDecimal("4850000.00"));
            pres.setFechaAprobacion(LocalDate.of(2026, 8, 25));
            pres.setEstatus(EstatusPresupuesto.APROBADO);
            presupuestoRepository.save(pres);
        }
    }

    private Rol asegurarRol(String nombre) {
        return rolRepository.findByNombre(nombre).orElseGet(() -> {
            Rol r = new Rol();
            r.setNombre(nombre);
            return rolRepository.save(r);
        });
    }

    private Usuario asegurarUsuario(
            Rol rol, String n1, String n2, String ap, String am,
            String rfc, String correo, String rawPassword
    ) {
        return usuarioRepository.findByCorreoIgnoreCase(correo).orElseGet(() -> {
            if (rawPassword == null || rawPassword.isBlank()) {
                return null;
            }
            Usuario u = new Usuario();
            u.setRol(rol);
            u.setNombre1(n1);
            u.setNombre2(n2);
            u.setApellidoPaterno(ap);
            u.setApellidoMaterno(am);
            u.setRfc(rfc);
            u.setCorreo(correo);
            u.setPassword(passwordEncoder.encode(rawPassword));
            u.setActivo(true);
            return usuarioRepository.save(u);
        });
    }
}