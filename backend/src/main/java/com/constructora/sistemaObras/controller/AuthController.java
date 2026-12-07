package com.constructora.sistemaObras.controller;

import com.constructora.sistemaObras.entity.Usuario;
import com.constructora.sistemaObras.security.JwtService;
import com.constructora.sistemaObras.service.UsuarioService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    public record LoginRequest(String correo, String password) {
    }

    public record LoginResponse(String token, Usuario usuario) {
    }

    private final UsuarioService usuarioService;
    private final JwtService jwtService;

    public AuthController(UsuarioService usuarioService, JwtService jwtService) {
        this.usuarioService = usuarioService;
        this.jwtService = jwtService;
    }

    @PostMapping("/login")
    public ResponseEntity<LoginResponse> login(@RequestBody LoginRequest credenciales) {
        String correo = credenciales != null ? credenciales.correo() : null;
        String password = credenciales != null ? credenciales.password() : null;
        Usuario usuario = usuarioService.autenticar(correo, password);
        String token = jwtService.generarToken(usuario);

        return ResponseEntity.ok(new LoginResponse(token, usuario));
    }
}