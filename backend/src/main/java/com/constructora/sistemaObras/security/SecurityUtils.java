package com.constructora.sistemaObras.security;

import com.constructora.sistemaObras.entity.Usuario;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.server.ResponseStatusException;

public final class SecurityUtils {

    private SecurityUtils() {
    }

    public static Usuario getUsuarioAutenticado() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !(auth.getPrincipal() instanceof Usuario usuario)) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Sesión no autenticada.");
        }
        return usuario;
    }

    public static boolean esCliente() {
        return "CLIENTE".equals(getUsuarioAutenticado().getRol().getNombre());
    }
}