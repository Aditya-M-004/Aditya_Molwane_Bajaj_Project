package com.loanmanager.loan.controller;

import com.loanmanager.loan.dto.BankRequest;
import com.loanmanager.loan.dto.BankResponse;
import com.loanmanager.loan.security.Roles;
import com.loanmanager.loan.service.BankService;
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
import org.springframework.web.bind.annotation.RestController;

import java.net.URI;
import java.util.List;

/** Bank catalogue. GET is open to any logged-in user; changes need the ADMIN role. */
@RestController
@RequestMapping("/api/banks")
public class BankController {

    private final BankService bankService;

    public BankController(BankService bankService) {
        this.bankService = bankService;
    }

    @GetMapping
    public List<BankResponse> list() {
        return bankService.list();
    }

    @PostMapping
    public ResponseEntity<BankResponse> create(@RequestAttribute("role") String role,
                                               @Valid @RequestBody BankRequest request) {
        Roles.requireAdmin(role);
        BankResponse created = bankService.create(request);
        return ResponseEntity.created(URI.create("/api/banks/" + created.id())).body(created);
    }

    @PutMapping("/{id}")
    public BankResponse update(@RequestAttribute("role") String role, @PathVariable Long id,
                               @Valid @RequestBody BankRequest request) {
        Roles.requireAdmin(role);
        return bankService.update(id, request);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@RequestAttribute("role") String role, @PathVariable Long id) {
        Roles.requireAdmin(role);
        bankService.delete(id);
        return ResponseEntity.noContent().build();
    }
}
