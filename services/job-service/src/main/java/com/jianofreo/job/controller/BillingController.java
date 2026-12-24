package com.jianofreo.job.controller;

import com.jianofreo.job.dto.billing.ProRequestRequest;
import com.jianofreo.job.dto.billing.ProRequestResponse;
import com.jianofreo.job.service.BillingService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/** Internal API, called by the BFF only. The BFF decides who is the admin. */
@RestController
@RequestMapping("billing/requests")
@RequiredArgsConstructor
public class BillingController {

    private final BillingService billingService;

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public ProRequestResponse submit(@Valid @RequestBody ProRequestRequest request) {
        return billingService.submit(request);
    }

    @GetMapping
    public List<ProRequestResponse> list() {
        return billingService.list();
    }

    /** 204 when the account never sent one. */
    @GetMapping("latest")
    public ResponseEntity<ProRequestResponse> latest(@RequestParam Integer userId) {
        return billingService.latest(userId).map(ResponseEntity::ok).orElseGet(() -> ResponseEntity.noContent().build());
    }

    @PostMapping("{id}/approve")
    public ProRequestResponse approve(@PathVariable Integer id) {
        return billingService.approve(id);
    }

    @PostMapping("{id}/reject")
    public ProRequestResponse reject(@PathVariable Integer id) {
        return billingService.reject(id);
    }
}
