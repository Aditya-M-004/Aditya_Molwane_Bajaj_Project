package com.loanmanager.loan.exception;

/** The request is valid but clashes with the current state (for example paying an installment twice). */
public class ConflictException extends RuntimeException {

    public ConflictException(String message) {
        super(message);
    }
}
