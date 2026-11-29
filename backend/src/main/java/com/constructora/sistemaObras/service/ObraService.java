package com.constructora.sistemaObras.service;

import com.constructora.sistemaObras.entity.Obra;
import com.constructora.sistemaObras.repository.ObraRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.List;

@Service
public class ObraService {

    private final ObraRepository obraRepository;

    public ObraService(ObraRepository obraRepository) {
        this.obraRepository = obraRepository;
    }

    public List<Obra> listarTodas() {
        return obraRepository.findAll();
    }

    public List<Obra> listarPorEstado(String estatus) {
        return obraRepository.findAll().stream()
                .filter(o -> estatus != null && estatus.equalsIgnoreCase(o.getEstatus()))
                .toList();
    }

    public Obra obtenerPorId(Integer id) {
        return obraRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Obra no encontrada con ID: " + id));
    }

    @Transactional
    public Obra crearObra(Obra obra) {
        if (obra.getPorcentajeAvance() == null) {
            obra.setPorcentajeAvance(BigDecimal.ZERO);
        }
        if (obra.getEstado() == null || obra.getEstado().isBlank()) {
            obra.setEstado("Aguascalientes");
        }
        if (obra.getEstatus() == null || obra.getEstatus().isBlank()) {
            obra.setEstatus("EN_PLANIFICACION");
        }
        return obraRepository.save(obra);
    }

    @Transactional
    public Obra cambiarEstado(Integer id, String nuevoEstatus) {
        Obra obra = obtenerPorId(id);
        obra.setEstatus(nuevoEstatus);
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
}