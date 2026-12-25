package com.jianofreo.job.controller;

import com.jianofreo.job.exception.GlobalExceptionHandler;
import com.jianofreo.job.service.AdminService;
import com.jianofreo.job.service.ModerationService;
import com.jianofreo.job.service.SettingsService;
import com.jianofreo.job.service.StoredSettingService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Bad values never reach the services. */
class AdminControllerTest {

    private static final String KEY = "0123456789abcdef0123456789abcdef";

    private final SettingsService settings = mock(SettingsService.class);
    private final ModerationService moderation = mock(ModerationService.class);
    private final StoredSettingService stored = mock(StoredSettingService.class);
    private final MockMvc mvc = MockMvcBuilders.standaloneSetup(new AdminController(mock(AdminService.class), settings, moderation, stored))
            .setControllerAdvice(new GlobalExceptionHandler()).build();

    @ParameterizedTest
    @CsvSource(delimiter = '|', value = {
            "controls | {\"videosOn\":true,\"signupsOn\":true}",
            "controls/plans/free | {\"enabled\":true,\"dailySeconds\":-1,\"maxClipSeconds\":10,\"maxFactor\":2,\"maxActive\":1}",
            "controls/plans/free | {\"enabled\":true,\"dailySeconds\":10,\"maxClipSeconds\":0,\"maxFactor\":2,\"maxActive\":1}",
            "controls/plans/free | {\"enabled\":true,\"dailySeconds\":10,\"maxClipSeconds\":10,\"maxFactor\":9,\"maxActive\":1}",
            "controls/plans/free | {\"enabled\":true,\"dailySeconds\":10,\"maxClipSeconds\":10,\"maxFactor\":2,\"maxActive\":0}",
            "controls/plans/free | {\"enabled\":true,\"dailySeconds\":\"many\"}",
            "users/4/daily-limit | {\"dailySeconds\":-5}",
            "users/4/ban | not json",
            "settings | {\"values\":{},\"log\":\"x\"}",
            "settings | {\"values\":{\"a\":null},\"log\":\"x\"}",
    })
    void refusesBadValues(String path, String body) throws Exception {
        mvc.perform(put("/admin/" + path).contentType(MediaType.APPLICATION_JSON).content(body)).andExpect(status().isBadRequest());
        verifyNoInteractions(settings, moderation, stored);
    }

    @Test
    void passesGoodValuesOn() throws Exception {
        mvc.perform(put("/admin/users/4/ban").contentType(MediaType.APPLICATION_JSON).content("{\"reason\":\"x\",\"blockGuest\":true}"))
                .andExpect(status().isNoContent());
        verify(moderation).banUser(eq(4), any());
        mvc.perform(put("/admin/users/4/daily-limit").contentType(MediaType.APPLICATION_JSON).content("{\"dailySeconds\":null}"))
                .andExpect(status().isNoContent());
        verify(moderation).setDailyLimit(4, null);
        mvc.perform(post("/admin/users/4/pro").contentType(MediaType.APPLICATION_JSON).content("{\"days\":0}"))
                .andExpect(status().isBadRequest());
        mvc.perform(delete("/admin/guests/" + KEY + "/ban")).andExpect(status().isNoContent());
        verify(moderation).unblockGuest(KEY);
    }
}
