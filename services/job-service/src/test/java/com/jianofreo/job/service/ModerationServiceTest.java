package com.jianofreo.job.service;

import com.jianofreo.job.dto.admin.BanRequest;
import com.jianofreo.job.dto.job.JobResponse;
import com.jianofreo.job.entity.AdminAction;
import com.jianofreo.job.entity.Ban;
import com.jianofreo.job.entity.Job;
import com.jianofreo.job.entity.JobStatus;
import com.jianofreo.job.entity.User;
import com.jianofreo.job.exception.ApiException;
import com.jianofreo.job.repository.AdminActionRepository;
import com.jianofreo.job.repository.BanRepository;
import com.jianofreo.job.repository.JobRepository;
import com.jianofreo.job.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

class ModerationServiceTest {

    private final UserRepository users = mock(UserRepository.class);
    private final JobRepository jobs = mock(JobRepository.class);
    private final BanRepository bans = mock(BanRepository.class);
    private final AdminActionRepository actions = mock(AdminActionRepository.class);
    private final JobService jobService = mock(JobService.class);
    private final ModerationService moderation = new ModerationService(users, jobs, bans, actions, jobService);
    private final User user = new User(4, "a@b.co", "hash", null, Instant.now());
    private final List<Ban> saved = new ArrayList<>();
    private final List<String> log = new ArrayList<>();

    @BeforeEach
    void setUp() {
        when(users.findByIdForUpdate(4)).thenReturn(Optional.of(user));
        when(bans.save(any())).thenAnswer(call -> {
            saved.add(call.getArgument(0));
            return call.getArgument(0);
        });
        when(actions.save(any())).thenAnswer(call -> {
            log.add(call.<AdminAction>getArgument(0).getText());
            return call.getArgument(0);
        });
    }

    @Test
    void banningAnAccountLeavesItsAddressAloneUnlessAsked() {
        moderation.banUser(4, new BanRequest(" Spam ", false));
        assertThat(saved).extracting(Ban::getSubject, Ban::getReason).containsExactly(tuple("u:4", "Spam"));
        assertThat(log).containsExactly("Banned a@b.co: Spam");
    }

    @Test
    void blockingTheAddressesTooKeepsTheOnesThatWereBlockedByThemselves() {
        when(jobs.clientKeysOf(eq("u:4"), any())).thenReturn(List.of("home", "office"));
        when(bans.existsById("c:office")).thenReturn(true);
        moderation.banUser(4, new BanRequest(null, true));
        assertThat(saved).extracting(Ban::getSubject, Ban::getUserId).containsExactly(tuple("u:4", null), tuple("c:home", 4));
        assertThat(log).containsExactly("Banned a@b.co. Blocked guests on 2 addresses");
    }

    @Test
    void unbanningFreesTheAccountAndItsAddresses() {
        when(bans.existsById("u:4")).thenReturn(true);
        moderation.unbanUser(4);
        verify(bans).deleteLinkedTo(4);
        verify(bans).deleteById("u:4");
        assertThat(log).containsExactly("Unbanned a@b.co");
    }

    @Test
    void proDaysAddUpAndCanBeEnded() {
        moderation.addProDays(4, 7);
        moderation.addProDays(4, 1);
        assertThat(user.getProUntil()).isCloseTo(Instant.now().plus(Duration.ofDays(8)), within(1, ChronoUnit.MINUTES));
        moderation.endPro(4);
        assertThat(QuotaService.isPro(user)).isFalse();
        assertThatThrownBy(() -> moderation.endPro(4)).isInstanceOf(ApiException.class);
    }

    @Test
    void aDailyLimitCanBeSetAndRemoved() {
        moderation.setDailyLimit(4, 600);
        assertThat(user.getDailySeconds()).isEqualTo(600);
        moderation.setDailyLimit(4, null);
        assertThat(user.getDailySeconds()).isNull();
        assertThat(log).containsExactly("Set the daily limit of a@b.co to 10 min", "a@b.co follows the plan's daily limit again");
    }

    @Test
    void onlyARunningVideoCanBeCancelled() {
        Job job = new Job();
        job.setId(9);
        job.setStatus(JobStatus.PROCESSING);
        when(jobs.findById(9)).thenReturn(Optional.of(job));
        JobResponse done = new JobResponse();
        done.setStatus("CANCELLED");
        when(jobService.cancelJob(9, "Cancelled by the admin")).thenReturn(done);
        moderation.cancelVideo(9);
        assertThat(log).containsExactly("Cancelled video #9");

        done.setStatus("COMPLETED"); // it finished at the same moment
        assertThatThrownBy(() -> moderation.cancelVideo(9)).isInstanceOf(ApiException.class);
        assertThatThrownBy(() -> moderation.cancelVideo(10)).isInstanceOf(ApiException.class);
        assertThat(log).hasSize(1);
    }

    @Test
    void unknownAccountsAreRefused() {
        assertThatThrownBy(() -> moderation.banUser(5, new BanRequest(null, false))).isInstanceOf(ApiException.class);
        assertThat(saved).isEmpty();
    }
}
