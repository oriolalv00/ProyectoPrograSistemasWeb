package com.constructora.sistemaObras.service;

import com.constructora.sistemaObras.entity.EstatusAprobacion;
import com.constructora.sistemaObras.entity.EstatusPresupuesto;
import com.constructora.sistemaObras.entity.Gasto;
import com.constructora.sistemaObras.entity.Obra;
import com.constructora.sistemaObras.entity.Presupuesto;
import com.constructora.sistemaObras.entity.Usuario;
import com.constructora.sistemaObras.repository.GastoRepository;
import com.constructora.sistemaObras.repository.ObraRepository;
import com.constructora.sistemaObras.repository.PresupuestoRepository;
import com.constructora.sistemaObras.security.SecurityUtils;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.List;

@Service
public class PresupuestoService {

    private final PresupuestoRepository presupuestoRepository;
    private final ObraRepository obraRepository;
    private final GastoRepository gastoRepository;

    public PresupuestoService(
            PresupuestoRepository presupuestoRepository,
            ObraRepository obraRepository,
            GastoRepository gastoRepository
    ) {
        this.presupuestoRepository = presupuestoRepository;
        this.obraRepository = obraRepository;
        this.gastoRepository = gastoRepository;
    }

    public List<Presupuesto> listarTodos() {
        Usuario actual = SecurityUtils.getUsuarioAutenticado();
        if ("CLIENTE".equals(actual.getRol().getNombre())) {
            return presupuestoRepository.findByObraIdUsuarioCliente(actual.getIdUsuario());
        }
        return presupuestoRepository.findAll();
    }

    public Presupuesto obtenerPorId(Integer id) {
        return presupuestoRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Presupuesto no encontrado con ID: " + id));
    }

    @Transactional
    public Presupuesto crearPresupuesto(Integer idObra, Presupuesto presupuesto) {
        Obra obra = obraRepository.findById(idObra)
                .orElseThrow(() -> new RuntimeException("Obra no encontrada con ID: " + idObra));

        if (presupuestoRepository.existsByObraIdObra(idObra)) {
            throw new IllegalStateException("Esta obra ya cuenta con un presupuesto asignado (relación 1 a 1).");
        }

        if (presupuesto.getMontoTotal() == null || presupuesto.getMontoTotal().compareTo(BigDecimal.ZERO) <= 0) {
            throw new IllegalArgumentException("El monto total del presupuesto debe ser mayor a cero.");
        }

        presupuesto.setObra(obra);
        if (presupuesto.getEstatus() == null) {
            presupuesto.setEstatus(EstatusPresupuesto.BORRADOR);
        }
        return presupuestoRepository.save(presupuesto);
    }

    @Transactional
    public Presupuesto actualizarMonto(Integer id, BigDecimal montoTotal) {
        if (montoTotal == null || montoTotal.compareTo(BigDecimal.ZERO) <= 0) {
            throw new IllegalArgumentException("El monto total del presupuesto debe ser mayor a cero.");
        }
        Presupuesto presupuesto = obtenerPorId(id);

        BigDecimal ejercido = gastoRepository.findByPresupuestoIdPresupuesto(id).stream()
                .filter(g -> g.getEstatusAprobacion() == EstatusAprobacion.APROBADO)
                .map(Gasto::getMonto)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        if (montoTotal.compareTo(ejercido) < 0) {
            throw new IllegalStateException("El nuevo presupuesto no puede ser menor al monto ya ejercido ($" + ejercido + ").");
        }

        presupuesto.setMontoTotal(montoTotal);
        presupuesto.setEstatus(EstatusPresupuesto.MODIFICADO);
        return presupuestoRepository.save(presupuesto);
    }
}