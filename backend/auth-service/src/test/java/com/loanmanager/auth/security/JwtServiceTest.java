package com.loanmanager.auth.security;

import com.loanmanager.auth.exception.ForbiddenException;
import com.loanmanager.auth.exception.UnauthorizedException;
import com.loanmanager.auth.model.Role;
import com.loanmanager.auth.model.User;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertThrows;

class JwtServiceTest {

    private static final String SECRET = "unit-test-secret-unit-test-secret-1234";
    private JwtService jwt;

    @BeforeEach
    void setUp() {
        jwt = new JwtService(SECRET, 60);
    }

    private User user(long id, Role role) {
        User u = new User();
        u.setId(id);
        u.setUsername("u" + id);
        u.setRole(role);
        return u;
    }

    @Test
    void adminTokenIsAccepted() {
        String token = jwt.generateToken(user(2, Role.ADMIN));
        assertDoesNotThrow(() -> jwt.requireAdmin("Bearer " + token));
    }

    @Test
    void customerTokenIsForbidden() {
        String token = jwt.generateToken(user(1, Role.CUSTOMER));
        assertThrows(ForbiddenException.class, () -> jwt.requireAdmin("Bearer " + token));
    }

    @Test
    void missingHeaderIsUnauthorized() {
        assertThrows(UnauthorizedException.class, () -> jwt.requireAdmin(null));
    }

    @Test
    void tamperedTokenIsUnauthorized() {
        String token = jwt.generateToken(user(2, Role.ADMIN));
        String tampered = token.substring(0, token.length() - 3) + "abc";
        assertThrows(UnauthorizedException.class, () -> jwt.requireAdmin("Bearer " + tampered));
    }

    @Test
    void tokenSignedWithAnotherSecretIsUnauthorized() {
        JwtService other = new JwtService("another-secret-another-secret-another-1", 60);
        String token = other.generateToken(user(2, Role.ADMIN));
        assertThrows(UnauthorizedException.class, () -> jwt.requireAdmin("Bearer " + token));
    }
}
