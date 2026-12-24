package com.jianofreo.job.controller;

import com.jianofreo.job.dto.admin.AdminJobResponse;
import com.jianofreo.job.dto.admin.AdminUserResponse;
import com.jianofreo.job.dto.admin.OverviewResponse;
import com.jianofreo.job.service.AdminService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/** Internal API, called by the BFF only. The BFF checks the admin login. */
@RestController
@RequestMapping("admin")
@RequiredArgsConstructor
public class AdminController {

    private final AdminService adminService;

    @GetMapping("overview")
    public OverviewResponse overview() {
        return adminService.overview();
    }

    @GetMapping("users")
    public List<AdminUserResponse> users(@RequestParam(defaultValue = "") String search) {
        return adminService.users(search);
    }

    @GetMapping("jobs")
    public List<AdminJobResponse> jobs() {
        return adminService.jobs();
    }
}
