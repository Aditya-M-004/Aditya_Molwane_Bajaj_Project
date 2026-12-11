package com.loanmanager.loan.dto;

import java.math.BigDecimal;

public record BankResponse(Long id, String name, String shortCode, String bankType, BigDecimal baseRate) {
}
