package com.loanmanager.loan.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotNull;

import java.math.BigDecimal;

public record PrepaymentRequest(
        @NotNull(message = "Extra payment amount is required")
        @DecimalMin(value = "1.00", message = "Extra payment must be at least 1")
        @Digits(integer = 11, fraction = 2, message = "Extra payment can have at most 11 digits and 2 decimals")
        BigDecimal extraAmount) {
}
