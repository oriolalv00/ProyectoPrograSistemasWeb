package com.constructora.sistemaObras.controller;

import com.constructora.sistemaObras.entity.Usuario;
import com.constructora.sistemaObras.service.UsuarioService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/usuarios")
public class UsuarioController {

    public record ClienteResumen(
            Integer idUsuario,
            String nombre1,
            String nombre2,
            String apellidoPaterno,
            String apellidoMaterno,
            String rfc
    ) {
    }

    private final UsuarioService usuarioService;

    public UsuarioController(UsuarioService usuarioService) {
        this.usuarioService = usuarioService;
    }

    @GetMapping
    @PreAuthorize("hasRole('ADMINISTRADOR')")
    public ResponseEntity<List<Usuario>> listar() {
        return ResponseEntity.ok(usuarioService.listarTodos());
    }

    @GetMapping("/clientes")
    @PreAuthorize("hasAnyRole('ADMINISTRADOR', 'INGENIERO_RESIDENTE')")
    public ResponseEntity<List<ClienteResumen>> listarClientes() {
        List<ClienteResumen> clientes = usuarioService.listarClientesActivos().stream()
                .map(c -> new ClienteResumen(
                        c.getIdUsuario(),
                        c.getNombre1(),
                        c.getNombre2() != null ? c.getNombre2() : "",
                        c.getApellidoPaterno(),
                        c.getApellidoMaterno() != null ? c.getApellidoMaterno() : "",
                        c.getRfc()
                ))
                .toList();
        return ResponseEntity.ok(clientes);
    }

    @PostMapping
    @PreAuthorize("hasRole('ADMINISTRADOR')")
    public ResponseEntity<Usuario> crear(@RequestBody Usuario usuario) {
        return ResponseEntity.status(HttpStatus.CREATED).body(usuarioService.guardar(usuario));
    }
}