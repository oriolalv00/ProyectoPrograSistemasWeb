package com.constructora.sistemaObras.controller;

import com.constructora.sistemaObras.entity.Presupuesto;
import com.constructora.sistemaObras.service.PresupuestoService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.util.List;

@RestController
@RequestMapping("/api/presupuestos")
public class PresupuestoController {

    private final PresupuestoService presupuestoService;

    public PresupuestoController(PresupuestoService presupuestoService) {
        this.presupuestoService = presupuestoService;
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('ADMINISTRADOR', 'INGENIERO_RESIDENTE', 'CLIENTE')")
    public ResponseEntity<List<Presupuesto>> listar() {
        return ResponseEntity.ok(presupuestoService.listarTodos());
    }

    @PostMapping("/obra/{idObra}")
    @PreAuthorize("hasRole('ADMINISTRADOR')")
    public ResponseEntity<Presupuesto> crearPorObra(@PathVariable Integer idObra, @RequestBody Presupuesto presupuesto) {
        return ResponseEntity.status(HttpStatus.CREATED).body(presupuestoService.crearPresupuesto(idObra, presupuesto));
    }

    @PatchMapping("/{id}")
    @PreAuthorize("hasRole('ADMINISTRADOR')")
    public ResponseEntity<Presupuesto> actualizarMonto(@PathVariable Integer id, @RequestParam BigDecimal montoTotal) {
        return ResponseEntity.ok(presupuestoService.actualizarMonto(id, montoTotal));
    }
}