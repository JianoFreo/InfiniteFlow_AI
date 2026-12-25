package com.jianofreo.job.controller;

import com.jianofreo.job.dto.admin.*;
import com.jianofreo.job.service.AdminService;
import com.jianofreo.job.service.ModerationService;
import com.jianofreo.job.service.SettingsService;
import com.jianofreo.job.service.StoredSettingService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

/** Internal API, called by the BFF only. The BFF checks the admin login. */
@RestController
@RequestMapping("admin")
@RequiredArgsConstructor
public class AdminController {

    private final AdminService adminService;
    private final SettingsService settingsService;
    private final ModerationService moderationService;
    private final StoredSettingService storedSettingService;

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

    @GetMapping("monitor")
    public MonitorResponse monitor() {
        return adminService.monitor();
    }

    // ---- switches and limits

    @GetMapping("controls")
    public ControlsResponse controls() {
        return settingsService.current();
    }

    @PutMapping("controls")
    public ControlsResponse saveSwitches(@Valid @RequestBody SwitchesRequest request) {
        return settingsService.saveSwitches(request);
    }

    @PutMapping("controls/plans/{plan}")
    public ControlsResponse savePlan(@PathVariable String plan, @Valid @RequestBody PlanRuleRequest request) {
        return settingsService.savePlan(plan, request);
    }

    /** Login, price, alert keys and QR images, encrypted by the BFF. */
    @GetMapping("settings")
    public Map<String, String> storedSettings() {
        return storedSettingService.all();
    }

    @PutMapping("settings")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void saveStoredSettings(@Valid @RequestBody StoredSettingsRequest request) {
        storedSettingService.save(request);
    }

    // ---- one account

    @PutMapping("users/{id}/ban")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void banUser(@PathVariable Integer id, @Valid @RequestBody BanRequest request) {
        moderationService.banUser(id, request);
    }

    @DeleteMapping("users/{id}/ban")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void unbanUser(@PathVariable Integer id) {
        moderationService.unbanUser(id);
    }

    @PostMapping("users/{id}/pro")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void addProDays(@PathVariable Integer id, @Valid @RequestBody ProDaysRequest request) {
        moderationService.addProDays(id, request.days());
    }

    @DeleteMapping("users/{id}/pro")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void endPro(@PathVariable Integer id) {
        moderationService.endPro(id);
    }

    @PutMapping("users/{id}/daily-limit")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void setDailyLimit(@PathVariable Integer id, @Valid @RequestBody DailyLimitRequest request) {
        moderationService.setDailyLimit(id, request.dailySeconds());
    }

    // ---- guests and videos

    @GetMapping("guests/blocked")
    public List<BlockedGuestResponse> blockedGuests() {
        return adminService.blockedGuests();
    }

    @PutMapping("guests/{key:[a-f0-9]{32}}/ban")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void blockGuest(@PathVariable String key, @Valid @RequestBody BanRequest request) {
        moderationService.blockGuest(key, request);
    }

    @DeleteMapping("guests/{key:[a-f0-9]{32}}/ban")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void unblockGuest(@PathVariable String key) {
        moderationService.unblockGuest(key);
    }

    @PostMapping("jobs/{id}/cancel")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void cancelVideo(@PathVariable Integer id) {
        moderationService.cancelVideo(id);
    }
}
