package com.loanmanager.auth.controller;

import com.loanmanager.auth.dto.AuthResponse;
import com.loanmanager.auth.dto.LoginRequest;
import com.loanmanager.auth.dto.RegisterRequest;
import com.loanmanager.auth.dto.UserSummary;
import com.loanmanager.auth.security.JwtService;
import com.loanmanager.auth.service.AuthService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;

import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AuthService authService;
    private final JwtService jwtService;

    public AuthController(AuthService authService, JwtService jwtService) {
        this.authService = authService;
        this.jwtService = jwtService;
    }

    @PostMapping("/register")
    public ResponseEntity<AuthResponse> register(@Valid @RequestBody RegisterRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(authService.register(request));
    }

    @PostMapping("/login")
    public ResponseEntity<AuthResponse> login(@Valid @RequestBody LoginRequest request) {
        return ResponseEntity.ok(authService.login(request));
    }

    /** Customer directory for the admin screens. ADMIN only. */
    @GetMapping("/users")
    public List<UserSummary> users(@RequestHeader(value = "Authorization", required = false) String authorization) {
        jwtService.requireAdmin(authorization);
        return authService.listUsers();
    }
}
