package com.jianofreo.job.service;

import com.jianofreo.job.dto.admin.AdminJobResponse;
import com.jianofreo.job.dto.admin.AdminUserResponse;
import com.jianofreo.job.dto.admin.OverviewResponse;
import com.jianofreo.job.entity.Job;
import com.jianofreo.job.entity.ProRequestStatus;
import com.jianofreo.job.entity.User;
import com.jianofreo.job.repository.JobRepository;
import com.jianofreo.job.repository.JobRepository.DailyJobs;
import com.jianofreo.job.repository.JobRepository.OwnerJobs;
import com.jianofreo.job.repository.ProRequestRepository;
import com.jianofreo.job.repository.ProRequestRepository.DailyRevenue;
import com.jianofreo.job.repository.UserRepository;
import com.jianofreo.job.repository.UserRepository.DailySignups;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.function.Function;
import java.util.stream.Collectors;

/** Read-only numbers and lists for the admin dashboard. Approving payments is in BillingService. */
@Service
@RequiredArgsConstructor
public class AdminService {

    static final int DAYS = 30;
    /** Prices are in pesos, so a "day" is a day in the Philippines. */
    static final ZoneId ZONE = ZoneId.of("Asia/Manila");

    private final UserRepository userRepository;
    private final JobRepository jobRepository;
    private final ProRequestRepository requestRepository;

    public OverviewResponse overview() {
        LocalDate first = LocalDate.now(ZONE).minusDays(DAYS - 1);
        Instant since = first.atStartOfDay(ZONE).toInstant();
        Map<String, DailyJobs> jobs = index(jobRepository.countPerDay(since, ZONE.getId()), DailyJobs::getDay);
        Map<String, DailySignups> signups = index(userRepository.countPerDay(since, ZONE.getId()), DailySignups::getDay);
        Map<String, DailyRevenue> revenue = index(requestRepository.revenuePerDay(since, ZONE.getId()), DailyRevenue::getDay);

        List<OverviewResponse.Day> days = first.datesUntil(first.plusDays(DAYS)).map(LocalDate::toString).map(day -> {
            DailyJobs job = jobs.get(day);
            DailySignups signup = signups.get(day);
            DailyRevenue money = revenue.get(day);
            return new OverviewResponse.Day(day, job == null ? 0 : job.getTotal(), job == null ? 0 : job.getFailed(),
                    signup == null ? 0 : signup.getTotal(), money == null ? 0 : money.getAmount());
        }).toList();
        return new OverviewResponse(userRepository.count(), userRepository.countByProUntilAfter(Instant.now()),
                jobRepository.countByStatusIn(QuotaService.ACTIVE), requestRepository.countByStatus(ProRequestStatus.PENDING), days);
    }

    /** The newest 200 accounts whose email contains the text. */
    public List<AdminUserResponse> users(String search) {
        List<User> users = userRepository.findTop200ByEmailContainingIgnoreCaseOrderByIdDesc(search.trim());
        if (users.isEmpty()) return List.of();
        Map<String, OwnerJobs> jobs = index(jobRepository.countPerOwner(users.stream().map(user -> "u:" + user.getId()).toList()),
                OwnerJobs::getOwnerId);
        return users.stream().map(user -> {
            OwnerJobs own = jobs.get("u:" + user.getId());
            return new AdminUserResponse(user.getId(), user.getEmail(), user.getName(), QuotaService.planOf(user).key(),
                    user.getProUntil(), user.getCreatedAt(), own == null ? 0 : own.getTotal(), own == null ? null : own.getLastAt());
        }).toList();
    }

    /** The newest 100 videos of everyone, guests included. */
    public List<AdminJobResponse> jobs() {
        List<Job> jobs = jobRepository.findTop100ByOrderByIdDesc();
        List<Integer> ids = jobs.stream().map(job -> userId(job.getOwnerId())).filter(Objects::nonNull).distinct().toList();
        Map<Integer, User> users = userRepository.findAllById(ids).stream()
                .collect(Collectors.toMap(User::getId, Function.identity()));
        return jobs.stream().map(job -> {
            Integer id = userId(job.getOwnerId());
            User user = id == null ? null : users.get(id);
            return new AdminJobResponse(job.getId(), job.getFileName(), user == null ? null : user.getEmail(),
                    job.getStatus().name().toLowerCase(Locale.ROOT), job.getProgress(), job.getFactor(), job.getDurationMs(),
                    job.getErrorMessage(), job.getCreatedAt());
        }).toList();
    }

    private static <T> Map<String, T> index(List<T> rows, Function<T, String> key) {
        return rows.stream().collect(Collectors.toMap(key, Function.identity()));
    }

    /** "u:4" -> 4. Null for guests. */
    private static Integer userId(String ownerId) {
        return ownerId != null && ownerId.matches("u:\\d{1,9}") ? Integer.valueOf(ownerId.substring(2)) : null;
    }
}
