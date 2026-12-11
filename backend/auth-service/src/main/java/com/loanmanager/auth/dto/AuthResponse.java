package com.loanmanager.auth.dto;

import com.loanmanager.auth.model.Role;

public record AuthResponse(String token, Long userId, String username, String fullName, Role role) {
}
