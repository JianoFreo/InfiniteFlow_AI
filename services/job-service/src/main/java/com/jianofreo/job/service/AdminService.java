package com.jianofreo.job.service;

import com.jianofreo.job.config.AppProperties;
import com.jianofreo.job.config.PlanProperties.Plan;
import com.jianofreo.job.dto.admin.AdminJobResponse;
import com.jianofreo.job.dto.admin.AdminUserResponse;
import com.jianofreo.job.dto.admin.BlockedGuestResponse;
import com.jianofreo.job.dto.admin.ControlsResponse;
import com.jianofreo.job.dto.admin.MonitorResponse;
import com.jianofreo.job.dto.admin.MonitorResponse.Disk;
import com.jianofreo.job.dto.admin.MonitorResponse.LogEntry;
import com.jianofreo.job.dto.admin.MonitorResponse.Usage;
import com.jianofreo.job.dto.admin.OverviewResponse;
import com.jianofreo.job.entity.Ban;
import com.jianofreo.job.entity.Job;
import com.jianofreo.job.entity.ProRequestStatus;
import com.jianofreo.job.entity.User;
import com.jianofreo.job.repository.AdminActionRepository;
import com.jianofreo.job.repository.BanRepository;
import com.jianofreo.job.repository.JobRepository;
import com.jianofreo.job.repository.JobRepository.DailyJobs;
import com.jianofreo.job.repository.JobRepository.OwnerJobs;
import com.jianofreo.job.repository.JobRepository.TopUsage;
import com.jianofreo.job.repository.ProRequestRepository;
import com.jianofreo.job.repository.ProRequestRepository.DailyRevenue;
import com.jianofreo.job.repository.UserRepository;
import com.jianofreo.job.repository.UserRepository.DailySignups;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.io.File;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;

/** Read-only numbers and lists for the admin pages. Changes are in SettingsService, ModerationService and BillingService. */
@Service
@RequiredArgsConstructor
public class AdminService {

    static final int DAYS = 30;
    /** Prices are in pesos, so a "day" is a day in the Philippines. */
    static final ZoneId ZONE = ZoneId.of("Asia/Manila");

    private final UserRepository userRepository;
    private final JobRepository jobRepository;
    private final ProRequestRepository requestRepository;
    private final BanRepository banRepository;
    private final AdminActionRepository actionRepository;
    private final SettingsService settings;
    private final AppProperties props;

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
        Map<String, Ban> bans = bans(users.stream().map(user -> Ban.user(user.getId())).toList());
        Set<Integer> guestBlocked = banRepository.findByUserIdIn(users.stream().map(User::getId).toList()).stream()
                .map(Ban::getUserId).collect(Collectors.toSet());
        return users.stream().map(user -> {
            OwnerJobs own = jobs.get("u:" + user.getId());
            Ban ban = bans.get(Ban.user(user.getId()));
            return new AdminUserResponse(user.getId(), user.getEmail(), user.getName(), QuotaService.planOf(user).key(),
                    user.getProUntil(), user.getDailySeconds(), ban != null, ban == null ? null : ban.getReason(),
                    guestBlocked.contains(user.getId()), user.getCreatedAt(), own == null ? 0 : own.getTotal(), own == null ? null : own.getLastAt());
        }).toList();
    }

    /** The newest 100 videos of everyone, guests included. */
    public List<AdminJobResponse> jobs() {
        return describe(jobRepository.findTop100ByOrderByIdDesc());
    }

    private List<AdminJobResponse> describe(List<Job> jobs) {
        List<Integer> ids = jobs.stream().map(job -> userId(job.getOwnerId())).filter(Objects::nonNull).distinct().toList();
        Map<Integer, User> users = usersById(ids);
        Map<String, Ban> bans = bans(jobs.stream().map(AdminService::subject).filter(Objects::nonNull).distinct().toList());
        return jobs.stream().map(job -> {
            Integer id = userId(job.getOwnerId());
            User user = id == null ? null : users.get(id);
            return new AdminJobResponse(job.getId(), job.getFileName(), user == null ? null : user.getEmail(),
                    id == null ? job.getClientKey() : null, bans.containsKey(subject(job)),
                    job.getStatus().name().toLowerCase(Locale.ROOT), job.getProgress(), job.getFactor(), job.getDurationMs(),
                    job.getErrorMessage(), job.getCreatedAt());
        }).toList();
    }

    /** Addresses that can't be used as a guest, newest first. */
    public List<BlockedGuestResponse> blockedGuests() {
        List<Ban> bans = banRepository.findBySubjectStartingWithOrderByCreatedAtDesc("c:");
        Map<Integer, User> users = usersById(bans.stream().map(Ban::getUserId).filter(Objects::nonNull).distinct().toList());
        return bans.stream().map(ban -> {
            User user = ban.getUserId() == null ? null : users.get(ban.getUserId());
            return new BlockedGuestResponse(ban.getSubject().substring(2), ban.getReason(),
                    user == null ? null : user.getEmail(), ban.getCreatedAt());
        }).toList();
    }

    public MonitorResponse monitor() {
        List<LogEntry> log = actionRepository.findTop100ByOrderByIdDesc().stream()
                .map(action -> new LogEntry(action.getId(), action.getText(), action.getCreatedAt())).toList();
        return new MonitorResponse(describe(jobRepository.findTop100ByStatusInOrderByIdDesc(QuotaService.ACTIVE)), topUsage(), disk(), log);
    }

    private List<Usage> topUsage() {
        List<TopUsage> rows = jobRepository.topUsage(Instant.now().minus(QuotaService.WINDOW));
        ControlsResponse controls = settings.current();
        Map<Integer, User> users = usersById(rows.stream().map(row -> userId(row.getSubject())).filter(Objects::nonNull).toList());
        Map<String, Ban> bans = bans(rows.stream().map(TopUsage::getSubject).toList());
        return rows.stream().map(row -> {
            Integer id = userId(row.getSubject());
            User user = id == null ? null : users.get(id);
            String guestKey = row.getSubject().startsWith("c:") && row.getSubject().length() > 2 ? row.getSubject().substring(2) : null;
            Plan plan = id == null ? Plan.GUEST : user == null ? Plan.FREE : QuotaService.planOf(user);
            return new Usage(id, user == null ? null : user.getEmail(), guestKey, plan.key(), QuotaService.toSeconds(row.getTotalMs()),
                    QuotaService.limitsOf(user, controls.limits(plan)).dailySeconds(), row.getVideos(), bans.containsKey(row.getSubject()));
        }).toList();
    }

    private Disk disk() {
        File root = new File(props.storageRoot());
        return root.getTotalSpace() == 0 ? null : new Disk(root.getUsableSpace(), root.getTotalSpace());
    }

    private Map<Integer, User> usersById(List<Integer> ids) {
        return userRepository.findAllById(ids).stream().collect(Collectors.toMap(User::getId, Function.identity()));
    }

    private Map<String, Ban> bans(List<String> subjects) {
        return index(banRepository.findAllById(subjects), Ban::getSubject);
    }

    /** What a ban of this video's owner would be filed under. Null for an old guest video without an address. */
    private static String subject(Job job) {
        return userId(job.getOwnerId()) != null ? job.getOwnerId() : job.getClientKey() == null ? null : Ban.guest(job.getClientKey());
    }

    private static <T> Map<String, T> index(List<T> rows, Function<T, String> key) {
        return rows.stream().collect(Collectors.toMap(key, Function.identity()));
    }

    /** "u:4" -> 4. Null for guests. */
    private static Integer userId(String ownerId) {
        return ownerId != null && ownerId.matches("u:\\d{1,9}") ? Integer.valueOf(ownerId.substring(2)) : null;
    }
}
