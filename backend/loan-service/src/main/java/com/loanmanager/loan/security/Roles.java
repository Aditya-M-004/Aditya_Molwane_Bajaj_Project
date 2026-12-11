package com.loanmanager.loan.security;

import com.loanmanager.loan.exception.ForbiddenException;

/** Tiny helper for role checks in controllers. The role always comes from the verified JWT. */
public final class Roles {

    public static final String ADMIN = "ADMIN";

    private Roles() {
    }

    public static boolean isAdmin(String role) {
        return ADMIN.equals(role);
    }

    public static void requireAdmin(String role) {
        if (!isAdmin(role)) {
            throw new ForbiddenException("Administrator access required");
        }
    }
}
