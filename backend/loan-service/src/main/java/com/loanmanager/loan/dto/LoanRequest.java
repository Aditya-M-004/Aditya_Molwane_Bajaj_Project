package com.loanmanager.loan.dto;

import com.loanmanager.loan.model.LoanType;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.time.LocalDate;

/** Request body for creating and updating a loan. */
public record LoanRequest(
        @NotBlank(message = "Lender name is required")
        @Size(max = 100, message = "Lender name must be at most 100 characters")
        String lenderName,

        @NotNull(message = "Loan type is required")
        LoanType loanType,

        @NotNull(message = "Loan amount is required")
        @DecimalMin(value = "1.00", message = "Loan amount must be at least 1")
        @Digits(integer = 11, fraction = 2, message = "Loan amount can have at most 11 digits and 2 decimals")
        BigDecimal principal,

        @NotNull(message = "Interest rate is required")
        @DecimalMin(value = "0.00", message = "Interest rate cannot be negative")
        @DecimalMax(value = "50.00", message = "Interest rate cannot be more than 50%")
        @Digits(integer = 2, fraction = 2, message = "Interest rate can have at most 2 decimals")
        BigDecimal annualInterestRate,

        @NotNull(message = "Tenure is required")
        @Min(value = 1, message = "Tenure must be at least 1 month")
        @Max(value = 480, message = "Tenure cannot be more than 480 months")
        Integer tenureMonths,

        @NotNull(message = "Start date is required")
        LocalDate startDate) {
}
