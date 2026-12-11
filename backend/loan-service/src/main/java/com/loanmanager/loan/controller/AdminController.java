package com.loanmanager.loan.controller;

import com.loanmanager.loan.dto.AdminLoanDetailResponse;
import com.loanmanager.loan.dto.AdminLoanResponse;
import com.loanmanager.loan.dto.AdminSummaryResponse;
import com.loanmanager.loan.model.LoanStatus;
import com.loanmanager.loan.model.LoanType;
import com.loanmanager.loan.security.Roles;
import com.loanmanager.loan.service.AdminService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestAttribute;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/** Read-only portfolio views. Every method requires the ADMIN role from the verified JWT. */
@RestController
@RequestMapping("/api/admin")
public class AdminController {

    private final AdminService adminService;

    public AdminController(AdminService adminService) {
        this.adminService = adminService;
    }

    @GetMapping("/summary")
    public AdminSummaryResponse summary(@RequestAttribute("role") String role) {
        Roles.requireAdmin(role);
        return adminService.summary();
    }

    @GetMapping("/loans")
    public List<AdminLoanResponse> loans(@RequestAttribute("role") String role,
                                         @RequestParam(required = false) String search,
                                         @RequestParam(required = false) LoanStatus status,
                                         @RequestParam(required = false) LoanType type,
                                         @RequestParam(required = false) Long userId) {
        Roles.requireAdmin(role);
        return adminService.list(search, status, type, userId);
    }

    @GetMapping("/loans/{id}")
    public AdminLoanDetailResponse loan(@RequestAttribute("role") String role, @PathVariable Long id) {
        Roles.requireAdmin(role);
        return adminService.get(id);
    }
}
