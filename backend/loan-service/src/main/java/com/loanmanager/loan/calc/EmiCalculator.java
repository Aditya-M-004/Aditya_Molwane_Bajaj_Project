package com.loanmanager.loan.calc;

import java.math.BigDecimal;
import java.math.MathContext;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

/**
 * Pure EMI maths with no Spring or database dependency, so it is easy to unit test.
 *
 * <pre>
 *   EMI = P * r * (1 + r)^n / ((1 + r)^n - 1)
 *   P = loan amount, r = annual rate / 12 / 100, n = number of months
 * </pre>
 */
public final class EmiCalculator {

    private static final MathContext MC = MathContext.DECIMAL128;
    private static final BigDecimal PERCENT_PER_MONTH = BigDecimal.valueOf(1200);
    /** The last payment of a payoff may differ from the EMI by rounding, up to this amount. */
    private static final BigDecimal LAST_PAYMENT_TOLERANCE = new BigDecimal("1.00");
    private static final int MAX_MONTHS = 1200;

    private EmiCalculator() {
    }

    /** One line of the repayment schedule. */
    public record ScheduleRow(int installmentNo, LocalDate dueDate, BigDecimal emiAmount,
                              BigDecimal principalComponent, BigDecimal interestComponent,
                              BigDecimal balanceAfter) {
    }

    /** Outcome of paying a balance off with a fixed EMI. */
    public record PayoffResult(int months, BigDecimal totalInterest) {
    }

    public static BigDecimal monthlyRate(BigDecimal annualRatePercent) {
        return annualRatePercent.divide(PERCENT_PER_MONTH, MC);
    }

    public static BigDecimal calculateEmi(BigDecimal principal, BigDecimal annualRatePercent, int months) {
        validate(principal, annualRatePercent, months);

        if (annualRatePercent.signum() == 0) {
            return principal.divide(BigDecimal.valueOf(months), 2, RoundingMode.HALF_UP);
        }

        BigDecimal r = monthlyRate(annualRatePercent);
        BigDecimal growth = BigDecimal.ONE.add(r).pow(months, MC);

        return principal.multiply(r, MC)
                .multiply(growth, MC)
                .divide(growth.subtract(BigDecimal.ONE), MC)
                .setScale(2, RoundingMode.HALF_UP);
    }

    /**
     * Month-by-month schedule. Interest each month is balance * r, rounded to 2 places.
     * The last row clears whatever balance remains, so principal parts always add up exactly.
     */
    public static List<ScheduleRow> buildSchedule(BigDecimal principal, BigDecimal annualRatePercent,
                                                  int months, LocalDate startDate) {
        BigDecimal emi = calculateEmi(principal, annualRatePercent, months);
        BigDecimal r = monthlyRate(annualRatePercent);

        List<ScheduleRow> rows = new ArrayList<>(months);
        BigDecimal balance = principal;

        for (int no = 1; no <= months; no++) {
            BigDecimal interest = balance.multiply(r).setScale(2, RoundingMode.HALF_UP);
            BigDecimal principalPart = emi.subtract(interest);
            if (no == months || principalPart.compareTo(balance) > 0) {
                principalPart = balance;
            }
            BigDecimal installment = principalPart.add(interest);
            balance = balance.subtract(principalPart);

            rows.add(new ScheduleRow(no, startDate.plusMonths(no), installment,
                    principalPart, interest, balance));
        }
        return rows;
    }

    /** How many months, and how much interest, to clear a balance when paying a fixed EMI. */
    public static PayoffResult simulatePayoff(BigDecimal balance, BigDecimal annualRatePercent, BigDecimal emi) {
        if (balance.signum() <= 0) {
            return new PayoffResult(0, BigDecimal.ZERO.setScale(2));
        }
        if (emi.signum() <= 0) {
            throw new IllegalArgumentException("EMI must be greater than zero");
        }

        BigDecimal r = monthlyRate(annualRatePercent);
        BigDecimal remaining = balance;
        BigDecimal totalInterest = BigDecimal.ZERO.setScale(2);
        int months = 0;

        while (remaining.signum() > 0) {
            if (++months > MAX_MONTHS) {
                throw new IllegalArgumentException("The EMI is too small to ever repay this balance");
            }
            BigDecimal interest = remaining.multiply(r).setScale(2, RoundingMode.HALF_UP);
            totalInterest = totalInterest.add(interest);

            if (remaining.add(interest).compareTo(emi.add(LAST_PAYMENT_TOLERANCE)) <= 0) {
                break;
            }
            BigDecimal principalPart = emi.subtract(interest);
            if (principalPart.signum() <= 0) {
                throw new IllegalArgumentException("The EMI is too small to ever repay this balance");
            }
            remaining = remaining.subtract(principalPart);
        }
        return new PayoffResult(months, totalInterest);
    }

    private static void validate(BigDecimal principal, BigDecimal annualRatePercent, int months) {
        if (principal == null || principal.signum() <= 0) {
            throw new IllegalArgumentException("Principal must be greater than zero");
        }
        if (annualRatePercent == null || annualRatePercent.signum() < 0) {
            throw new IllegalArgumentException("Interest rate cannot be negative");
        }
        if (months <= 0) {
            throw new IllegalArgumentException("Tenure must be at least one month");
        }
    }
}
