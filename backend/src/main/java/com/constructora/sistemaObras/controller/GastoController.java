package com.constructora.sistemaObras.controller;

import com.constructora.sistemaObras.entity.Gasto;
import com.constructora.sistemaObras.service.GastoService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/gastos")
public class GastoController {

    private final GastoService gastoService;

    public GastoController(GastoService gastoService) {
        this.gastoService = gastoService;
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('ADMINISTRADOR', 'INGENIERO_RESIDENTE', 'CLIENTE')")
    public ResponseEntity<List<Gasto>> listar() {
        return ResponseEntity.ok(gastoService.listarTodos());
    }

    @PostMapping("/presupuesto/{idPresupuesto}")
    @PreAuthorize("hasAnyRole('ADMINISTRADOR', 'INGENIERO_RESIDENTE')")
    public ResponseEntity<Gasto> crear(@PathVariable Integer idPresupuesto, @RequestBody Gasto gasto) {
        return ResponseEntity.status(HttpStatus.CREATED).body(gastoService.registrarGasto(idPresupuesto, gasto));
    }

    @PatchMapping("/{id}/aprobar")
    @PreAuthorize("hasRole('ADMINISTRADOR')")
    public ResponseEntity<Gasto> aprobar(@PathVariable Integer id) {
        return ResponseEntity.ok(gastoService.aprobarGasto(id));
    }

    @PatchMapping("/{id}/rechazar")
    @PreAuthorize("hasRole('ADMINISTRADOR')")
    public ResponseEntity<Gasto> rechazar(@PathVariable Integer id) {
        return ResponseEntity.ok(gastoService.rechazarGasto(id));
    }
}