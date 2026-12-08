package com.constructora.sistemaObras.controller;

import com.constructora.sistemaObras.entity.Obra;
import com.constructora.sistemaObras.service.ObraService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.util.List;

@RestController
@RequestMapping("/api/obras")
public class ObraController {

    private final ObraService obraService;

    public ObraController(ObraService obraService) {
        this.obraService = obraService;
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('ADMINISTRADOR', 'INGENIERO_RESIDENTE', 'CLIENTE')")
    public ResponseEntity<List<Obra>> listar() {
        return ResponseEntity.ok(obraService.listarTodas());
    }

    @PostMapping
    @PreAuthorize("hasAnyRole('ADMINISTRADOR', 'INGENIERO_RESIDENTE')")
    public ResponseEntity<Obra> crear(@RequestBody Obra obra) {
        return ResponseEntity.status(HttpStatus.CREATED).body(obraService.crearObra(obra));
    }

    @PatchMapping("/{id}/estado")
    @PreAuthorize("hasAnyRole('ADMINISTRADOR', 'INGENIERO_RESIDENTE')")
    public ResponseEntity<Obra> cambiarEstado(@PathVariable Integer id, @RequestParam String estado) {
        return ResponseEntity.ok(obraService.cambiarEstado(id, estado));
    }

    @PatchMapping("/{id}/avance")
    @PreAuthorize("hasAnyRole('ADMINISTRADOR', 'INGENIERO_RESIDENTE')")
    public ResponseEntity<Obra> actualizarAvance(@PathVariable Integer id, @RequestParam BigDecimal porcentaje) {
        return ResponseEntity.ok(obraService.actualizarAvance(id, porcentaje));
    }
}