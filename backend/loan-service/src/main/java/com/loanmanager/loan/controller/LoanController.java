package com.loanmanager.loan.controller;

import com.loanmanager.loan.dto.DueResponse;
import com.loanmanager.loan.dto.LoanDetailResponse;
import com.loanmanager.loan.dto.LoanRequest;
import com.loanmanager.loan.dto.LoanResponse;
import com.loanmanager.loan.dto.PrepaymentRequest;
import com.loanmanager.loan.dto.PrepaymentResponse;
import com.loanmanager.loan.dto.SummaryResponse;
import com.loanmanager.loan.model.LoanStatus;
import com.loanmanager.loan.model.LoanType;
import com.loanmanager.loan.service.LoanService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestAttribute;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.net.URI;
import java.util.List;

/** REST API for loans. The user id comes from the verified JWT (see JwtAuthFilter). */
@RestController
@RequestMapping("/api/loans")
public class LoanController {

    private final LoanService loanService;

    public LoanController(LoanService loanService) {
        this.loanService = loanService;
    }

    @GetMapping
    public List<LoanResponse> list(@RequestAttribute("userId") Long userId,
                                   @RequestParam(required = false) String search,
                                   @RequestParam(required = false) LoanStatus status,
                                   @RequestParam(required = false) LoanType type) {
        return loanService.list(userId, search, status, type);
    }

    @GetMapping("/summary")
    public SummaryResponse summary(@RequestAttribute("userId") Long userId) {
        return loanService.summary(userId);
    }

    @GetMapping("/upcoming-dues")
    public List<DueResponse> upcomingDues(@RequestAttribute("userId") Long userId,
                                          @RequestParam(required = false) Integer days) {
        return loanService.upcomingDues(userId, days);
    }

    @GetMapping("/{id}")
    public LoanDetailResponse get(@RequestAttribute("userId") Long userId, @PathVariable Long id) {
        return loanService.get(userId, id);
    }

    @PostMapping
    public ResponseEntity<LoanDetailResponse> create(@RequestAttribute("userId") Long userId,
                                                     @Valid @RequestBody LoanRequest request) {
        LoanDetailResponse created = loanService.create(userId, request);
        return ResponseEntity.created(URI.create("/api/loans/" + created.loan().id())).body(created);
    }

    @PutMapping("/{id}")
    public LoanDetailResponse update(@RequestAttribute("userId") Long userId, @PathVariable Long id,
                                     @Valid @RequestBody LoanRequest request) {
        return loanService.update(userId, id, request);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@RequestAttribute("userId") Long userId, @PathVariable Long id) {
        loanService.delete(userId, id);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/{id}/installments/{installmentNo}/pay")
    public LoanDetailResponse pay(@RequestAttribute("userId") Long userId, @PathVariable Long id,
                                  @PathVariable int installmentNo) {
        return loanService.payInstallment(userId, id, installmentNo);
    }

    @PostMapping("/{id}/prepayment-simulation")
    public PrepaymentResponse simulatePrepayment(@RequestAttribute("userId") Long userId, @PathVariable Long id,
                                                 @Valid @RequestBody PrepaymentRequest request) {
        return loanService.simulatePrepayment(userId, id, request);
    }
}
