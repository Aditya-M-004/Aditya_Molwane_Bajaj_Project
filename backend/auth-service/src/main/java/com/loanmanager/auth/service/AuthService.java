package com.loanmanager.auth.service;

import com.loanmanager.auth.dto.AuthResponse;
import com.loanmanager.auth.dto.LoginRequest;
import com.loanmanager.auth.dto.RegisterRequest;
import com.loanmanager.auth.exception.DuplicateUsernameException;
import com.loanmanager.auth.exception.InvalidCredentialsException;
import com.loanmanager.auth.dto.UserSummary;
import com.loanmanager.auth.model.Role;
import com.loanmanager.auth.model.User;
import com.loanmanager.auth.repository.UserRepository;
import com.loanmanager.auth.security.JwtService;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class AuthService {

    private final UserRepository users;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;

    public AuthService(UserRepository users, PasswordEncoder passwordEncoder, JwtService jwtService) {
        this.users = users;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
    }

    @Transactional
    public AuthResponse register(RegisterRequest request) {
        String username = request.username().trim();
        if (users.existsByUsername(username)) {
            throw new DuplicateUsernameException(username);
        }

        User user = new User();
        user.setUsername(username);
        user.setFullName(request.fullName().trim());
        user.setRole(Role.CUSTOMER); // public registration can never create an admin
        user.setPasswordHash(passwordEncoder.encode(request.password()));

        return toResponse(users.save(user));
    }

    @Transactional(readOnly = true)
    public AuthResponse login(LoginRequest request) {
        User user = users.findByUsername(request.username().trim())
                .orElseThrow(InvalidCredentialsException::new);

        if (!passwordEncoder.matches(request.password(), user.getPasswordHash())) {
            throw new InvalidCredentialsException();
        }
        return toResponse(user);
    }

    /** All users, newest first. The controller only lets an ADMIN call this. */
    @Transactional(readOnly = true)
    public List<UserSummary> listUsers() {
        return users.findAll().stream()
                .sorted((a, b) -> b.getId().compareTo(a.getId()))
                .map(u -> new UserSummary(u.getId(), u.getUsername(), u.getFullName(), u.getRole(), u.getCreatedAt()))
                .toList();
    }

    private AuthResponse toResponse(User user) {
        return new AuthResponse(jwtService.generateToken(user), user.getId(),
                user.getUsername(), user.getFullName(), user.getRole());
    }
}
