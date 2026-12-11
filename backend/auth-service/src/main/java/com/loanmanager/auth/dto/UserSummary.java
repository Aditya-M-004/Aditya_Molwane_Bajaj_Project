package com.loanmanager.auth.dto;

import com.loanmanager.auth.model.Role;

import java.time.LocalDateTime;

/** A user as shown in the admin customer list (never includes the password hash). */
public record UserSummary(Long id, String username, String fullName, Role role, LocalDateTime createdAt) {
}
