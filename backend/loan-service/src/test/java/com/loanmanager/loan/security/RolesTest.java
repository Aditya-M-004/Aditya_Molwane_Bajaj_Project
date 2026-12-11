package com.loanmanager.loan.security;

import com.loanmanager.loan.exception.ForbiddenException;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

class RolesTest {

    @Test
    void adminPasses() {
        assertTrue(Roles.isAdmin("ADMIN"));
        assertDoesNotThrow(() -> Roles.requireAdmin("ADMIN"));
    }

    @Test
    void customerIsForbidden() {
        assertFalse(Roles.isAdmin("CUSTOMER"));
        assertThrows(ForbiddenException.class, () -> Roles.requireAdmin("CUSTOMER"));
    }

    @Test
    void missingRoleIsForbidden() {
        assertThrows(ForbiddenException.class, () -> Roles.requireAdmin(null));
    }
}
