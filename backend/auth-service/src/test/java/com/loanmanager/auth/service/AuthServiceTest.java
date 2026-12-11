package com.loanmanager.auth.service;

import com.loanmanager.auth.dto.AuthResponse;
import com.loanmanager.auth.dto.LoginRequest;
import com.loanmanager.auth.dto.RegisterRequest;
import com.loanmanager.auth.exception.DuplicateUsernameException;
import com.loanmanager.auth.exception.InvalidCredentialsException;
import com.loanmanager.auth.model.User;
import com.loanmanager.auth.repository.UserRepository;
import com.loanmanager.auth.security.JwtService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class AuthServiceTest {

    @Mock
    private UserRepository users;

    @Mock
    private JwtService jwtService;

    private final PasswordEncoder encoder = new BCryptPasswordEncoder();
    private AuthService service;

    @BeforeEach
    void setUp() {
        service = new AuthService(users, encoder, jwtService);
    }

    @Test
    void registerRejectsDuplicateUsername() {
        when(users.existsByUsername("asha")).thenReturn(true);

        assertThrows(DuplicateUsernameException.class,
                () -> service.register(new RegisterRequest("asha", "Asha Rao", "secret1")));

        verify(users, never()).save(any(User.class));
    }

    @Test
    void registerStoresOnlyAHashOfThePassword() {
        when(users.existsByUsername("asha")).thenReturn(false);
        when(users.save(any(User.class))).thenAnswer(invocation -> {
            User saved = invocation.getArgument(0);
            saved.setId(5L);
            return saved;
        });
        when(jwtService.generateToken(any(User.class))).thenReturn("test-token");

        AuthResponse response = service.register(new RegisterRequest("asha", "Asha Rao", "secret1"));

        ArgumentCaptor<User> captor = ArgumentCaptor.forClass(User.class);
        verify(users).save(captor.capture());
        User stored = captor.getValue();

        assertNotEquals("secret1", stored.getPasswordHash());
        assertTrue(encoder.matches("secret1", stored.getPasswordHash()));
        assertEquals("test-token", response.token());
        assertEquals(5L, response.userId());
        assertEquals(com.loanmanager.auth.model.Role.CUSTOMER, stored.getRole());
        assertEquals(com.loanmanager.auth.model.Role.CUSTOMER, response.role());
    }

    @Test
    void loginFailsForWrongPassword() {
        User user = new User();
        user.setUsername("asha");
        user.setPasswordHash(encoder.encode("right-pass"));
        when(users.findByUsername("asha")).thenReturn(Optional.of(user));

        assertThrows(InvalidCredentialsException.class,
                () -> service.login(new LoginRequest("asha", "wrong-pass")));
    }

    @Test
    void loginFailsForUnknownUser() {
        when(users.findByUsername("nobody")).thenReturn(Optional.empty());

        assertThrows(InvalidCredentialsException.class,
                () -> service.login(new LoginRequest("nobody", "whatever")));
    }

    @Test
    void loginReturnsTokenForCorrectPassword() {
        User user = new User();
        user.setId(9L);
        user.setUsername("asha");
        user.setFullName("Asha Rao");
        user.setPasswordHash(encoder.encode("right-pass"));
        when(users.findByUsername("asha")).thenReturn(Optional.of(user));
        when(jwtService.generateToken(user)).thenReturn("test-token");

        AuthResponse response = service.login(new LoginRequest("asha", "right-pass"));

        assertEquals("test-token", response.token());
        assertEquals("asha", response.username());
    }
}
