package com.loanmanager.loan.dto;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;

public record BankRequest(
        @NotBlank(message = "Bank name is required")
        @Size(max = 100, message = "Bank name must be at most 100 characters")
        String name,

        @NotBlank(message = "Short code is required")
        @Size(max = 10, message = "Short code must be at most 10 characters")
        String shortCode,

        @NotBlank(message = "Bank type is required")
        @Pattern(regexp = "PUBLIC|PRIVATE|NBFC|COOP", message = "Bank type must be PUBLIC, PRIVATE, NBFC or COOP")
        String bankType,

        @NotNull(message = "Base interest rate is required")
        @DecimalMin(value = "0.00", message = "Base rate cannot be negative")
        @DecimalMax(value = "50.00", message = "Base rate cannot be more than 50%")
        @Digits(integer = 2, fraction = 2, message = "Base rate can have at most 2 decimals")
        BigDecimal baseRate) {
}
