package com.loanmanager.auth.exception;

/** Missing, invalid or expired token (HTTP 401). */
public class UnauthorizedException extends RuntimeException {
    public UnauthorizedException(String message) {
        super(message);
    }
}
