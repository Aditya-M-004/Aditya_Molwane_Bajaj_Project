package com.loanmanager.loan.dto;

import com.loanmanager.loan.model.InstallmentStatus;

import java.math.BigDecimal;
import java.time.LocalDate;

public record InstallmentResponse(
        int installmentNo,
        LocalDate dueDate,
        BigDecimal emiAmount,
        BigDecimal principalComponent,
        BigDecimal interestComponent,
        BigDecimal balanceAfter,
        InstallmentStatus status,
        LocalDate paidDate) {
}
