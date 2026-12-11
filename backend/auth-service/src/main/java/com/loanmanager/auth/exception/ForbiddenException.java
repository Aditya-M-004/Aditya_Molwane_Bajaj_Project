package com.loanmanager.auth.exception;

/** Authenticated but not allowed (HTTP 403). */
public class ForbiddenException extends RuntimeException {
    public ForbiddenException(String message) {
        super(message);
    }
}
