package com.jianofreo.job.service;

import com.jianofreo.job.dto.admin.OverviewResponse;
import com.jianofreo.job.entity.Job;
import com.jianofreo.job.entity.JobStatus;
import com.jianofreo.job.entity.User;
import com.jianofreo.job.repository.JobRepository;
import com.jianofreo.job.repository.JobRepository.DailyJobs;
import com.jianofreo.job.repository.ProRequestRepository;
import com.jianofreo.job.repository.UserRepository;
import org.junit.jupiter.api.Test;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class AdminServiceTest {

    private final UserRepository users = mock(UserRepository.class);
    private final JobRepository jobs = mock(JobRepository.class);
    private final AdminService admin = new AdminService(users, jobs, mock(ProRequestRepository.class));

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

    private static Job job(int id, String owner) {
        Job job = new Job();
        job.setId(id);
        job.setOwnerId(owner);
        job.setStatus(JobStatus.COMPLETED);
        return job;
    }
}
