package com.jianofreo.job.service;

import com.jianofreo.job.config.PlanProperties.Plan;
import com.jianofreo.job.dto.admin.ControlsResponse;
import com.jianofreo.job.dto.admin.PlanRuleRequest;
import com.jianofreo.job.dto.admin.SwitchesRequest;
import com.jianofreo.job.dto.auth.RegisterRequest;
import com.jianofreo.job.entity.AdminAction;
import com.jianofreo.job.entity.PlanSettings;
import com.jianofreo.job.entity.SiteSettings;
import com.jianofreo.job.exception.ApiException;
import com.jianofreo.job.repository.AdminActionRepository;
import com.jianofreo.job.repository.PlanSettingsRepository;
import com.jianofreo.job.repository.SiteSettingsRepository;
import com.jianofreo.job.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class SettingsServiceTest {

    private final SiteSettingsRepository site = mock(SiteSettingsRepository.class);
    private final PlanSettingsRepository plans = mock(PlanSettingsRepository.class);
    private final AdminActionRepository actions = mock(AdminActionRepository.class);
    private final SettingsService settings = new SettingsService(site, plans, actions, QuotaServiceTest.PLANS);
    private final Map<String, PlanSettings> rows = new LinkedHashMap<>();
    private final List<String> log = new ArrayList<>();

    @BeforeEach
    void rememberWhatIsSaved() {
        when(plans.findAll()).thenAnswer(call -> List.copyOf(rows.values()));
        when(plans.save(any())).thenAnswer(call -> rows.put(call.<PlanSettings>getArgument(0).getPlan(), call.getArgument(0)));
        when(site.save(any())).thenAnswer(call -> {
            SiteSettings row = call.getArgument(0);
            when(site.findById(1)).thenReturn(Optional.of(row));
            return row;
        });
        when(actions.save(any())).thenAnswer(call -> {
            log.add(call.<AdminAction>getArgument(0).getText());
            return call.getArgument(0);
        });
    }

    @Test
    void withNothingSavedEverythingIsOnAtTheDefaultLimits() {
        ControlsResponse now = settings.current();
        assertThat(now.videosOn() && now.signupsOn() && now.canBuyPro()).isTrue();
        for (Plan plan : Plan.values()) {
            assertThat(now.accepts(plan)).isTrue();
            assertThat(now.limits(plan)).isEqualTo(QuotaServiceTest.PLANS.forPlan(plan));
        }
    }

    @Test
    void savingOnePlanLeavesTheOthersAndLogsOnlyWhatChanged() {
        ControlsResponse now = settings.savePlan("free", new PlanRuleRequest(false, 90, 30, 4, 2));
        assertThat(now.accepts(Plan.FREE)).isFalse();
        assertThat(now.limits(Plan.FREE).dailySeconds()).isEqualTo(90);
        assertThat(now.limits(Plan.PRO)).isEqualTo(QuotaServiceTest.PLANS.pro());
        assertThat(log).containsExactly("Turned off Free. Free seconds a day from 180 to 90");

        settings.savePlan("free", new PlanRuleRequest(false, 90, 30, 4, 2));
        assertThat(log).hasSize(1);
        assertThatThrownBy(() -> settings.savePlan("gold", new PlanRuleRequest(true, 90, 30, 4, 2))).isInstanceOf(ApiException.class);
    }

    @Test
    void switchesAndTheMessageAreSavedAndLogged() {
        ControlsResponse now = settings.saveSwitches(new SwitchesRequest(false, true, false, "  Back at 8 PM "));
        assertThat(now.message()).isEqualTo("Back at 8 PM");
        assertThat(now.accepts(Plan.PRO)).isFalse();
        assertThat(now.canBuyPro()).isFalse();
        assertThat(log).containsExactly("Turned off new videos. Turned off Pro payments. Changed the message to \"Back at 8 PM\"");
        assertThat(settings.saveSwitches(new SwitchesRequest(true, true, true, " ")).message()).isNull();
    }

    @Test
    void nobodySignsUpWhenSignUpsAreOff() {
        UserRepository users = mock(UserRepository.class);
        AuthService auth = new AuthService(users, mock(PasswordEncoder.class), settings);
        settings.saveSwitches(new SwitchesRequest(true, false, true, null));
        assertThatThrownBy(() -> auth.register(new RegisterRequest("a@b.co", "password", null)))
                .isInstanceOf(ApiException.class).hasMessageContaining("New accounts are paused");
        verifyNoInteractions(users);
    }
}
