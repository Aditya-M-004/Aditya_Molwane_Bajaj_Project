package com.loanmanager.loan.dto;

import java.math.BigDecimal;
import java.time.LocalDate;

/** An installment that is overdue or due soon. */
public record DueResponse(
        Long loanId,
        String lenderName,
        int installmentNo,
        LocalDate dueDate,
        BigDecimal amount,
        boolean overdue) {
}
