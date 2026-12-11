package com.loanmanager.loan.security;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.loanmanager.loan.exception.ApiError;
import io.jsonwebtoken.JwtException;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.time.Instant;

/**
 * Protects every /api/** request: a valid "Authorization: Bearer &lt;jwt&gt;" header is required.
 * The user id from the token is stored on the request so controllers never trust a user id
 * sent by the client.
 */
@Component
public class JwtAuthFilter extends OncePerRequestFilter {

    private final JwtTokenParser tokenParser;
    private final ObjectMapper objectMapper;

    public JwtAuthFilter(JwtTokenParser tokenParser, ObjectMapper objectMapper) {
        this.tokenParser = tokenParser;
        this.objectMapper = objectMapper;
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        String path = request.getRequestURI();
        return !path.startsWith("/api/") || "OPTIONS".equalsIgnoreCase(request.getMethod());
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response,
                                    FilterChain chain) throws ServletException, IOException {
        String header = request.getHeader(HttpHeaders.AUTHORIZATION);
        if (header == null || !header.startsWith("Bearer ")) {
            reject(response, "Missing or invalid Authorization header");
            return;
        }

        JwtTokenParser.TokenInfo info;
        try {
            info = tokenParser.parse(header.substring(7));
        } catch (JwtException | IllegalArgumentException ex) {
            reject(response, "Invalid or expired token");
            return;
        }

        request.setAttribute("userId", info.userId());
        request.setAttribute("role", info.role());
        chain.doFilter(request, response);
    }

    private void reject(HttpServletResponse response, String message) throws IOException {
        response.setStatus(HttpStatus.UNAUTHORIZED.value());
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        ApiError body = new ApiError(Instant.now(), 401, HttpStatus.UNAUTHORIZED.getReasonPhrase(), message, null);
        objectMapper.writeValue(response.getOutputStream(), body);
    }
}
