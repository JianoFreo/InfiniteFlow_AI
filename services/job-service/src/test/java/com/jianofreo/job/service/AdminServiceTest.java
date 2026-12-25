package com.jianofreo.job.service;

import com.jianofreo.job.config.AppProperties;
import com.jianofreo.job.dto.admin.MonitorResponse;
import com.jianofreo.job.dto.admin.OverviewResponse;
import com.jianofreo.job.entity.AdminAction;
import com.jianofreo.job.entity.Ban;
import com.jianofreo.job.entity.Job;
import com.jianofreo.job.entity.JobStatus;
import com.jianofreo.job.entity.User;
import com.jianofreo.job.repository.AdminActionRepository;
import com.jianofreo.job.repository.BanRepository;
import com.jianofreo.job.repository.JobRepository;
import com.jianofreo.job.repository.JobRepository.DailyJobs;
import com.jianofreo.job.repository.JobRepository.TopUsage;
import com.jianofreo.job.repository.PlanSettingsRepository;
import com.jianofreo.job.repository.ProRequestRepository;
import com.jianofreo.job.repository.SiteSettingsRepository;
import com.jianofreo.job.repository.UserRepository;
import org.junit.jupiter.api.Test;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.tuple;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class AdminServiceTest {

    private final UserRepository users = mock(UserRepository.class);
    private final JobRepository jobs = mock(JobRepository.class);
    private final BanRepository bans = mock(BanRepository.class);
    private final AdminActionRepository actions = mock(AdminActionRepository.class);
    private final SettingsService settings = new SettingsService(mock(SiteSettingsRepository.class),
            mock(PlanSettingsRepository.class), actions, QuotaServiceTest.PLANS);
    private final AdminService admin = new AdminService(users, jobs, mock(ProRequestRepository.class), bans, actions, settings,
            new AppProperties("http://media", ".", 2, "http://bff", "k", "python", ".", 2, 500, 30, 10));

    @Test
    void quietDaysAreZerosAndTheLastDayIsToday() {
        String today = LocalDate.now(AdminService.ZONE).toString();
        DailyJobs row = mock(DailyJobs.class);
        when(row.getDay()).thenReturn(today);
        when(row.getTotal()).thenReturn(5L);
        when(row.getFailed()).thenReturn(1L);
        when(jobs.countPerDay(any(), any())).thenReturn(List.of(row));

        List<OverviewResponse.Day> days = admin.overview().days();

        assertThat(days).hasSize(30);
        assertThat(days.get(29)).isEqualTo(new OverviewResponse.Day(today, 5, 1, 0, 0));
        assertThat(days.get(0).videos()).isZero();
    }

    @Test
    void videosShowTheAccountOrNothingForGuests() {
        Job mine = job(2, "u:4");
        Job guests = job(1, "g:browser");
        when(jobs.findTop100ByOrderByIdDesc()).thenReturn(List.of(mine, guests));
        when(users.findAllById(List.of(4))).thenReturn(List.of(new User(4, "a@b.co", "hash", null, Instant.now())));

        assertThat(admin.jobs()).extracting("email").containsExactly("a@b.co", null);
    }

    @Test
    void videosShowWhoIsBannedAndHowToBlockAGuest() {
        Job guests = job(1, "g:browser");
        guests.setClientKey("hash");
        Job mine = job(2, "u:4");
        mine.setClientKey("hash");
        when(jobs.findTop100ByOrderByIdDesc()).thenReturn(List.of(mine, guests, job(0, "g:old")));
        when(users.findAllById(List.of(4))).thenReturn(List.of(new User(4, "a@b.co", "x", null, Instant.now())));
        when(bans.findAllById(List.of("u:4", "c:hash"))).thenReturn(List.of(new Ban("c:hash", null, null, Instant.now())));

        assertThat(admin.jobs()).extracting("guestKey", "banned")
                .containsExactly(tuple(null, false), tuple("hash", true), tuple(null, false));
    }

    @Test
    void theMonitorShowsUsageAgainstEachPersonsOwnLimit() {
        User user = new User(4, "a@b.co", "x", null, Instant.now());
        user.setDailySeconds(500);
        TopUsage account = usage("u:4", 90_500);
        TopUsage guest = usage("c:hash", 20_000);
        TopUsage oldGuest = usage("c:", 1_000);
        when(jobs.topUsage(any())).thenReturn(List.of(account, guest, oldGuest));
        when(users.findAllById(List.of(4))).thenReturn(List.of(user));
        when(actions.findTop100ByOrderByIdDesc()).thenReturn(List.of(new AdminAction(1, "Banned a@b.co", Instant.now())));

        MonitorResponse monitor = admin.monitor();

        assertThat(monitor.top()).extracting("email", "guestKey", "plan", "usedSeconds", "limitSeconds").containsExactly(
                tuple("a@b.co", null, "free", 91L, 500L), tuple(null, "hash", "guest", 20L, 30L), tuple(null, null, "guest", 1L, 30L));
        assertThat(monitor.disk().freeBytes()).isPositive();
        assertThat(monitor.log()).extracting("text").containsExactly("Banned a@b.co");
    }

    private static TopUsage usage(String subject, long ms) {
        TopUsage row = mock(TopUsage.class);
        when(row.getSubject()).thenReturn(subject);
        when(row.getTotalMs()).thenReturn(ms);
        return row;
    }

    private static Job job(int id, String owner) {
        Job job = new Job();
        job.setId(id);
        job.setOwnerId(owner);
        job.setStatus(JobStatus.COMPLETED);
        return job;
    }
}
