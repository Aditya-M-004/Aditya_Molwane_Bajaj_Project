package com.loanmanager.loan.security;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;

/** Verifies tokens issued by auth-service and returns the user id and role inside them. */
@Component
public class JwtTokenParser {

    /** Who the token belongs to. A token without a role claim is treated as CUSTOMER. */
    public record TokenInfo(Long userId, String role) {
    }

    private final SecretKey key;

    public JwtTokenParser(@Value("${jwt.secret}") String secret) {
        this.key = Keys.hmacShaKeyFor(secret.getBytes(StandardCharsets.UTF_8));
    }

    /** Throws a JwtException if the token is invalid, tampered with or expired. */
    public TokenInfo parse(String token) {
        Claims claims = Jwts.parser().verifyWith(key).build().parseSignedClaims(token).getPayload();
        String role = claims.get("role", String.class);
        return new TokenInfo(Long.valueOf(claims.getSubject()), role == null ? "CUSTOMER" : role);
    }

    /** Throws a JwtException if the token is invalid, tampered with or expired. */
    public Long parseUserId(String token) {
        return parse(token).userId();
    }
}
