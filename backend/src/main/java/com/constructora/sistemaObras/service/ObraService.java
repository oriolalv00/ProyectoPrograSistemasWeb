package com.constructora.sistemaObras.service;

import com.constructora.sistemaObras.entity.EstadoObra;
import com.constructora.sistemaObras.entity.Obra;
import com.constructora.sistemaObras.entity.Usuario;
import com.constructora.sistemaObras.repository.ObraRepository;
import com.constructora.sistemaObras.repository.UsuarioRepository;
import com.constructora.sistemaObras.security.SecurityUtils;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.List;

@Service
public class ObraService {

    private final ObraRepository obraRepository;
    private final UsuarioRepository usuarioRepository;

    public ObraService(ObraRepository obraRepository, UsuarioRepository usuarioRepository) {
        this.obraRepository = obraRepository;
        this.usuarioRepository = usuarioRepository;
    }

    public List<Obra> listarTodas() {
        Usuario actual = SecurityUtils.getUsuarioAutenticado();
        if ("CLIENTE".equals(actual.getRol().getNombre())) {
            return obraRepository.findByIdUsuarioCliente(actual.getIdUsuario());
        }
        return obraRepository.findAll();
    }

    public Obra obtenerPorId(Integer id) {
        return obraRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Obra no encontrada con ID: " + id));
    }

    @Transactional
    public Obra crearObra(Obra obra) {
        if (obra.getIdUsuarioCliente() == null) {
            throw new IllegalArgumentException("El cliente asignado es obligatorio.");
        }
        Usuario cliente = usuarioRepository.findById(obra.getIdUsuarioCliente())
                .orElseThrow(() -> new IllegalArgumentException("El cliente especificado no existe."));

        if (Boolean.FALSE.equals(cliente.getActivo()) || !"CLIENTE".equals(cliente.getRol().getNombre())) {
            throw new IllegalArgumentException("El usuario seleccionado no es un CLIENTE activo.");
        }

        if (obra.getFechaInicio() != null && obra.getFechaFinEstimada() != null
                && obra.getFechaFinEstimada().isBefore(obra.getFechaInicio())) {
            throw new IllegalArgumentException("La fecha de fin estimada no puede ser anterior a la fecha de inicio.");
        }

        if (obra.getPorcentajeAvance() == null) {
            obra.setPorcentajeAvance(BigDecimal.ZERO);
        }
        if (obra.getPorcentajeAvance().compareTo(BigDecimal.ZERO) < 0
                || obra.getPorcentajeAvance().compareTo(BigDecimal.valueOf(100)) > 0) {
            throw new IllegalArgumentException("El porcentaje de avance debe estar entre 0 y 100.");
        }

        if (obra.getEstado() == null || obra.getEstado().isBlank()) {
            obra.setEstado("Aguascalientes");
        }
        if (obra.getEstatus() == null || obra.getEstatus().isBlank()) {
            obra.setEstatus(EstadoObra.EN_PLANIFICACION.name());
        } else {
            validarEstadoObra(obra.getEstatus());
        }

        return obraRepository.save(obra);
    }

    @Transactional
    public Obra cambiarEstado(Integer id, String nuevoEstatus) {
        validarEstadoObra(nuevoEstatus);
        Obra obra = obtenerPorId(id);
        obra.setEstatus(nuevoEstatus.trim().toUpperCase());
        return obraRepository.save(obra);
    }

    @Transactional
    public Obra actualizarAvance(Integer id, BigDecimal porcentaje) {
        if (porcentaje == null || porcentaje.compareTo(BigDecimal.ZERO) < 0 || porcentaje.compareTo(BigDecimal.valueOf(100)) > 0) {
            throw new IllegalArgumentException("El porcentaje de avance debe estar entre 0 y 100.");
        }
        Obra obra = obtenerPorId(id);
        obra.setPorcentajeAvance(porcentaje);
        return obraRepository.save(obra);
    }

    private void validarEstadoObra(String estatus) {
        try {
            EstadoObra.valueOf(estatus.trim().toUpperCase());
        } catch (Exception ex) {
            throw new IllegalArgumentException("Estatus de obra inválido: " + estatus);
        }
    }
}