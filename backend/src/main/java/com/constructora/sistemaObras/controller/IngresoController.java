package com.constructora.sistemaObras.controller;

import com.constructora.sistemaObras.entity.Ingreso;
import com.constructora.sistemaObras.service.IngresoService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/ingresos")
public class IngresoController {

    private final IngresoService ingresoService;

    public IngresoController(IngresoService ingresoService) {
        this.ingresoService = ingresoService;
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('ADMINISTRADOR', 'INGENIERO_RESIDENTE', 'CLIENTE')")
    public ResponseEntity<List<Ingreso>> listar() {
        return ResponseEntity.ok(ingresoService.listarTodos());
    }

    @PostMapping
    @PreAuthorize("hasAnyRole('ADMINISTRADOR', 'INGENIERO_RESIDENTE')")
    public ResponseEntity<Ingreso> crear(
            @RequestParam Integer idPresupuesto,
            @RequestParam Integer idCuenta,
            @RequestBody Ingreso ingreso
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ingresoService.registrarIngreso(idPresupuesto, idCuenta, ingreso));
    }

    @PatchMapping("/{id}/estatus")
    @PreAuthorize("hasAnyRole('ADMINISTRADOR', 'INGENIERO_RESIDENTE')")
    public ResponseEntity<Ingreso> actualizarEstatus(@PathVariable Integer id, @RequestParam String estatus) {
        return ResponseEntity.ok(ingresoService.actualizarEstatus(id, estatus));
    }
}