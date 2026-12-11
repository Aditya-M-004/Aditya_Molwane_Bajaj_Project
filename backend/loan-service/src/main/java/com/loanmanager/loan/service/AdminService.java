package com.loanmanager.loan.service;

import com.loanmanager.loan.dto.AdminLoanDetailResponse;
import com.loanmanager.loan.dto.AdminLoanResponse;
import com.loanmanager.loan.dto.AdminSummaryResponse;
import com.loanmanager.loan.dto.AdminSummaryResponse.Breakdown;
import com.loanmanager.loan.exception.ResourceNotFoundException;
import com.loanmanager.loan.model.Installment;
import com.loanmanager.loan.model.InstallmentStatus;
import com.loanmanager.loan.model.Loan;
import com.loanmanager.loan.model.LoanStatus;
import com.loanmanager.loan.model.LoanType;
import com.loanmanager.loan.repository.LoanRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Comparator;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

/** Read-only portfolio views for administrators. Admins cannot pay or edit a customer's loan. */
@Service
public class AdminService {

    private static final int TOP_LENDERS = 6;

    private final LoanRepository loans;
    private final LoanService loanService;

    public AdminService(LoanRepository loans, LoanService loanService) {
        this.loans = loans;
        this.loanService = loanService;
    }

    @Transactional(readOnly = true)
    public List<AdminLoanResponse> list(String search, LoanStatus status, LoanType type, Long userId) {
        String term = search == null ? "" : search.trim().toLowerCase();
        return loans.findAllByOrderByCreatedAtDesc().stream()
                .filter(l -> userId == null || l.getUserId().equals(userId))
                .filter(l -> status == null || l.getStatus() == status)
                .filter(l -> type == null || l.getLoanType() == type)
                .filter(l -> term.isEmpty() || l.getLenderName().toLowerCase().contains(term))
                .map(l -> new AdminLoanResponse(l.getUserId(), loanService.toResponse(l)))
                .toList();
    }

    @Transactional(readOnly = true)
    public AdminLoanDetailResponse get(Long loanId) {
        Loan loan = loans.findById(loanId)
                .orElseThrow(() -> new ResourceNotFoundException("Loan " + loanId + " not found"));
        return new AdminLoanDetailResponse(loan.getUserId(), loanService.toDetail(loan));
    }

    @Transactional(readOnly = true)
    public AdminSummaryResponse summary() {
        List<Loan> all = loans.findAllByOrderByCreatedAtDesc();
        LocalDate today = LocalDate.now();

        int active = 0;
        int closed = 0;
        BigDecimal disbursed = BigDecimal.ZERO;
        BigDecimal outstanding = BigDecimal.ZERO;
        BigDecimal monthlyEmi = BigDecimal.ZERO;
        int overdueCount = 0;
        BigDecimal overdueAmount = BigDecimal.ZERO;
        Set<Long> customers = new HashSet<>();
        Map<String, int[]> typeCounts = new LinkedHashMap<>();
        Map<String, BigDecimal> typeOutstanding = new LinkedHashMap<>();
        Map<String, int[]> lenderCounts = new LinkedHashMap<>();
        Map<String, BigDecimal> lenderOutstanding = new LinkedHashMap<>();

        for (Loan loan : all) {
            customers.add(loan.getUserId());
            disbursed = disbursed.add(loan.getPrincipal());
            BigDecimal left = loanService.outstandingPrincipal(loan);

            if (loan.getStatus() == LoanStatus.ACTIVE) {
                active++;
                outstanding = outstanding.add(left);
                monthlyEmi = monthlyEmi.add(loan.getEmiAmount());
                for (Installment i : loan.getInstallments()) {
                    if (i.getStatus() == InstallmentStatus.PENDING && i.getDueDate().isBefore(today)) {
                        overdueCount++;
                        overdueAmount = overdueAmount.add(i.getEmiAmount());
                    }
                }
            } else {
                closed++;
            }
            add(typeCounts, typeOutstanding, loan.getLoanType().name(), left);
            add(lenderCounts, lenderOutstanding, loan.getLenderName(), left);
        }

        List<Breakdown> byType = toBreakdowns(typeCounts, typeOutstanding);
        List<Breakdown> byLender = toBreakdowns(lenderCounts, lenderOutstanding).stream()
                .sorted(Comparator.comparing(Breakdown::loans).reversed()
                        .thenComparing(Breakdown::outstanding, Comparator.reverseOrder()))
                .limit(TOP_LENDERS)
                .toList();

        return new AdminSummaryResponse(all.size(), active, closed, customers.size(), disbursed, outstanding,
                monthlyEmi, overdueCount, overdueAmount, byType, byLender);
    }

    private static void add(Map<String, int[]> counts, Map<String, BigDecimal> sums, String key, BigDecimal left) {
        counts.computeIfAbsent(key, k -> new int[1])[0]++;
        sums.merge(key, left, BigDecimal::add);
    }

    private static List<Breakdown> toBreakdowns(Map<String, int[]> counts, Map<String, BigDecimal> sums) {
        return counts.entrySet().stream()
                .map(e -> new Breakdown(e.getKey(), e.getValue()[0], sums.get(e.getKey())))
                .toList();
    }
}
