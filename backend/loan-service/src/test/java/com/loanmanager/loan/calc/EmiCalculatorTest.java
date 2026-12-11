package com.loanmanager.loan.calc;

import com.loanmanager.loan.calc.EmiCalculator.PayoffResult;
import com.loanmanager.loan.calc.EmiCalculator.ScheduleRow;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * Expected values were cross-checked against an independent Python (Decimal) implementation
 * of the same formula.
 */
class EmiCalculatorTest {

    private static final BigDecimal HUNDRED_THOUSAND = new BigDecimal("100000");
    private static final BigDecimal TWELVE_PERCENT = new BigDecimal("12");
    private static final LocalDate START = LocalDate.of(2026, 10, 15);

    @Test
    void emiForStandardLoanMatchesKnownValue() {
        BigDecimal emi = EmiCalculator.calculateEmi(HUNDRED_THOUSAND, TWELVE_PERCENT, 12);
        assertEquals(new BigDecimal("8884.88"), emi);
    }

    @Test
    void emiForLongHomeLoanMatchesKnownValue() {
        BigDecimal emi = EmiCalculator.calculateEmi(new BigDecimal("2500000"), new BigDecimal("8.5"), 60);
        assertEquals(new BigDecimal("51291.33"), emi);
    }

    @Test
    void zeroInterestSplitsPrincipalEvenly() {
        BigDecimal emi = EmiCalculator.calculateEmi(new BigDecimal("12000"), BigDecimal.ZERO, 12);
        assertEquals(new BigDecimal("1000.00"), emi);

        List<ScheduleRow> rows = EmiCalculator.buildSchedule(new BigDecimal("12000"), BigDecimal.ZERO, 12, START);
        assertTrue(rows.stream().allMatch(r -> r.interestComponent().signum() == 0));
    }

    @Test
    void scheduleHasOneRowPerMonthWithCorrectFirstRow() {
        List<ScheduleRow> rows = EmiCalculator.buildSchedule(HUNDRED_THOUSAND, TWELVE_PERCENT, 12, START);

        assertEquals(12, rows.size());
        ScheduleRow first = rows.get(0);
        assertEquals(1, first.installmentNo());
        assertEquals(LocalDate.of(2026, 11, 15), first.dueDate());
        assertEquals(new BigDecimal("1000.00"), first.interestComponent());
        assertEquals(new BigDecimal("7884.88"), first.principalComponent());
        assertEquals(new BigDecimal("92115.12"), first.balanceAfter());
    }

    @Test
    void scheduleRepaysExactlyThePrincipalAndEndsAtZero() {
        List<ScheduleRow> rows = EmiCalculator.buildSchedule(HUNDRED_THOUSAND, TWELVE_PERCENT, 12, START);

        BigDecimal principalPaid = rows.stream().map(ScheduleRow::principalComponent)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal interestPaid = rows.stream().map(ScheduleRow::interestComponent)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        ScheduleRow last = rows.get(rows.size() - 1);

        assertEquals(new BigDecimal("100000.00"), principalPaid);
        assertEquals(new BigDecimal("6618.53"), interestPaid);
        assertEquals(new BigDecimal("0.00"), last.balanceAfter());
        assertEquals(new BigDecimal("8884.85"), last.emiAmount()); // last row absorbs rounding
        assertEquals(LocalDate.of(2027, 10, 15), last.dueDate());
    }

    @Test
    void everyRowAddsUpToItsInstallment() {
        for (ScheduleRow row : EmiCalculator.buildSchedule(new BigDecimal("500000"), new BigDecimal("9.75"), 36, START)) {
            assertEquals(row.emiAmount(), row.principalComponent().add(row.interestComponent()));
        }
    }

    @Test
    void invalidInputIsRejected() {
        assertThrows(IllegalArgumentException.class,
                () -> EmiCalculator.calculateEmi(BigDecimal.ZERO, TWELVE_PERCENT, 12));
        assertThrows(IllegalArgumentException.class,
                () -> EmiCalculator.calculateEmi(HUNDRED_THOUSAND, new BigDecimal("-1"), 12));
        assertThrows(IllegalArgumentException.class,
                () -> EmiCalculator.calculateEmi(HUNDRED_THOUSAND, TWELVE_PERCENT, 0));
    }

    @Test
    void payoffWithoutExtraPaymentMatchesTheSchedule() {
        BigDecimal emi = EmiCalculator.calculateEmi(HUNDRED_THOUSAND, TWELVE_PERCENT, 12);
        PayoffResult result = EmiCalculator.simulatePayoff(HUNDRED_THOUSAND, TWELVE_PERCENT, emi);

        assertEquals(12, result.months());
        assertEquals(new BigDecimal("6618.53"), result.totalInterest());
    }

    @Test
    void extraPaymentShortensTheLoanAndSavesInterest() {
        BigDecimal emi = EmiCalculator.calculateEmi(HUNDRED_THOUSAND, TWELVE_PERCENT, 12);
        PayoffResult after = EmiCalculator.simulatePayoff(new BigDecimal("80000"), TWELVE_PERCENT, emi);

        assertEquals(10, after.months());
        assertEquals(new BigDecimal("4263.06"), after.totalInterest());
    }

    @Test
    void payoffOfNothingTakesZeroMonths() {
        PayoffResult result = EmiCalculator.simulatePayoff(BigDecimal.ZERO, TWELVE_PERCENT, new BigDecimal("100"));
        assertEquals(0, result.months());
        assertEquals(0, result.totalInterest().signum());
    }

    @Test
    void emiTooSmallToCoverInterestIsRejected() {
        assertThrows(IllegalArgumentException.class,
                () -> EmiCalculator.simulatePayoff(HUNDRED_THOUSAND, TWELVE_PERCENT, new BigDecimal("500")));
    }
}
