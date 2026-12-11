package com.loanmanager.auth.config;

import com.loanmanager.auth.model.Role;
import com.loanmanager.auth.model.User;
import com.loanmanager.auth.repository.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

/**
 * Seeds fictional demo accounts on first start (only when the users table is empty).
 * The order matters: database/sample-data.sql links loans to these user ids.
 *   1 demo (customer), 2 admin, 3-9 other fictional customers.
 * All passwords are dummy values for local testing only.
 */
@Component
public class DataSeeder implements CommandLineRunner {

    private static final Logger log = LoggerFactory.getLogger(DataSeeder.class);

    private final UserRepository users;
    private final PasswordEncoder passwordEncoder;
    private final boolean seedEnabled;

    public DataSeeder(UserRepository users, PasswordEncoder passwordEncoder,
                      @Value("${app.seed-demo-user:true}") boolean seedEnabled) {
        this.users = users;
        this.passwordEncoder = passwordEncoder;
        this.seedEnabled = seedEnabled;
    }

    @Override
    public void run(String... args) {
        if (!seedEnabled || users.count() > 0) {
            return;
        }
        create("demo", "Demo User", "Demo@123", Role.CUSTOMER);
        create("admin", "Admin User", "Admin@123", Role.ADMIN);
        create("priya.sharma", "Priya Sharma", "Demo@123", Role.CUSTOMER);
        create("rohan.mehta", "Rohan Mehta", "Demo@123", Role.CUSTOMER);
        create("ananya.iyer", "Ananya Iyer", "Demo@123", Role.CUSTOMER);
        create("vikram.singh", "Vikram Singh", "Demo@123", Role.CUSTOMER);
        create("sneha.patil", "Sneha Patil", "Demo@123", Role.CUSTOMER);
        create("arjun.nair", "Arjun Nair", "Demo@123", Role.CUSTOMER);
        create("kavya.reddy", "Kavya Reddy", "Demo@123", Role.CUSTOMER);
        log.info("Created {} fictional demo users (dummy credentials, for local testing only)", users.count());
    }

    private void create(String username, String fullName, String password, Role role) {
        User user = new User();
        user.setUsername(username);
        user.setFullName(fullName);
        user.setRole(role);
        user.setPasswordHash(passwordEncoder.encode(password));
        users.save(user);
    }
}
