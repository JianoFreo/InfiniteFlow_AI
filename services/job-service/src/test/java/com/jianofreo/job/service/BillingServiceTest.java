package com.jianofreo.job.service;

import com.jianofreo.job.dto.billing.ProRequestRequest;
import com.jianofreo.job.entity.PlanSettings;
import com.jianofreo.job.entity.ProRequest;
import com.jianofreo.job.entity.ProRequestStatus;
import com.jianofreo.job.entity.SiteSettings;
import com.jianofreo.job.entity.User;
import com.jianofreo.job.exception.ApiException;
import com.jianofreo.job.repository.AdminActionRepository;
import com.jianofreo.job.repository.BanRepository;
import com.jianofreo.job.repository.PlanSettingsRepository;
import com.jianofreo.job.repository.ProRequestRepository;
import com.jianofreo.job.repository.SiteSettingsRepository;
import com.jianofreo.job.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DataIntegrityViolationException;

import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.assertj.core.api.Assertions.within;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

/** Pro is approved by hand: a request adds days once, and one transfer can't be used twice. */
class BillingServiceTest {

    private static final ProRequestRequest BODY = new ProRequestRequest(4, "gcash", "1234567890123", 49_900, 30);

    private final UserRepository users = mock(UserRepository.class);
    private final ProRequestRepository requests = mock(ProRequestRepository.class);
    private final BanRepository bans = mock(BanRepository.class);
    private final SiteSettingsRepository site = mock(SiteSettingsRepository.class);
    private final PlanSettingsRepository plans = mock(PlanSettingsRepository.class);
    private final BillingService billing = new BillingService(users, requests, bans,
            new SettingsService(site, plans, mock(AdminActionRepository.class), QuotaServiceTest.PLANS));
    private final User user = new User(4, "a@b.co", "hash", null, Instant.now());

    @BeforeEach
    void setUp() {
        when(users.findByIdForUpdate(4)).thenReturn(Optional.of(user));
        when(requests.saveAndFlush(any())).thenAnswer(call -> call.getArgument(0));
    }

    private ProRequest existing(ProRequestStatus status) {
        ProRequest request = new ProRequest(1, 4, "gcash", "1234567890123", 49_900, 30, status, Instant.now(), null);
        when(requests.findByIdForUpdate(1)).thenReturn(Optional.of(request));
        when(requests.findByReferenceForUpdate("gcash", "1234567890123")).thenReturn(Optional.of(request));
        return request;
    }

    private void assertProFor(int days) {
        assertThat(user.getProUntil()).isCloseTo(Instant.now().plus(Duration.ofDays(days)), within(1, ChronoUnit.MINUTES));
    }

    private static void assertConflict(Runnable call, String messagePart) {
        assertThatThrownBy(call::run).isInstanceOf(ApiException.class).hasMessageContaining(messagePart);
    }

    @Test
    void sendingAReferenceNumberWaitsAndGivesNothingYet() {
        assertThat(billing.submit(BODY).getStatus()).isEqualTo("pending");
        assertThat(user.getProUntil()).isNull();
    }

    @Test
    void nobodyPaysWhenPaymentsOrProAreOffOrTheyAreBanned() {
        when(site.findById(1)).thenReturn(Optional.of(new SiteSettings(1, true, true, false, null)));
        assertConflict(() -> billing.submit(BODY), "payments are paused");
        when(site.findById(1)).thenReturn(Optional.empty());
        when(plans.findAll()).thenReturn(List.of(new PlanSettings("pro", false, 1, 1, 2, 1)));
        assertConflict(() -> billing.submit(BODY), "payments are paused");
        when(plans.findAll()).thenReturn(List.of());
        when(bans.existsById("u:4")).thenReturn(true);
        assertConflict(() -> billing.submit(BODY), "can't buy Pro");
        verify(requests, never()).saveAndFlush(any());
    }

    @Test
    void onlyOneRequestCanWait() {
        when(requests.existsByUserIdAndStatus(4, ProRequestStatus.PENDING)).thenReturn(true);
        assertConflict(() -> billing.submit(BODY), "waiting for approval");
    }

    @Test
    void aUsedReferenceNumberIsRefused() {
        existing(ProRequestStatus.APPROVED);
        assertConflict(() -> billing.submit(BODY), "already used");
    }

    @Test
    void theDatabaseCatchesTwoAccountsSendingTheSameNumberAtOnce() {
        when(requests.saveAndFlush(any())).thenThrow(new DataIntegrityViolationException("duplicate"));
        assertConflict(() -> billing.submit(BODY), "already used");
    }

    @Test
    void aRejectedNumberCanBeSentAgain() {
        ProRequest request = existing(ProRequestStatus.REJECTED);
        billing.submit(BODY);
        assertThat(request.getStatus()).isEqualTo(ProRequestStatus.PENDING);
        assertThat(request.getDecidedAt()).isNull();
    }

    @Test
    void approvingGivesThirtyDaysOnce() {
        existing(ProRequestStatus.PENDING);
        billing.approve(1);
        assertProFor(30);
        billing.approve(1);
        assertProFor(30);
    }

    @Test
    void payingEarlyAddsToTheTimeLeft() {
        existing(ProRequestStatus.PENDING);
        user.setProUntil(Instant.now().plus(Duration.ofDays(10)));
        billing.approve(1);
        assertProFor(40);
    }

    @Test
    void payingAfterItRanOutStartsFromToday() {
        existing(ProRequestStatus.PENDING);
        user.setProUntil(Instant.now().minus(Duration.ofDays(10)));
        billing.approve(1);
        assertProFor(30);
    }

    @Test
    void rejectingGivesNothingAndCanBeCorrected() {
        existing(ProRequestStatus.PENDING);
        assertThat(billing.reject(1).getStatus()).isEqualTo("rejected");
        assertThat(user.getProUntil()).isNull();
        billing.approve(1);
        assertProFor(30);
    }

    @Test
    void anApprovedRequestCannotBeRejected() {
        existing(ProRequestStatus.APPROVED);
        assertConflict(() -> billing.reject(1), "already approved");
    }
}
