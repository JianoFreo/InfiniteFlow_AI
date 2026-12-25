package com.jianofreo.job.service;

import com.jianofreo.job.config.PlanProperties.Plan;
import com.jianofreo.job.config.PlanProperties.PlanLimits;
import com.jianofreo.job.dto.admin.ControlsResponse;
import com.jianofreo.job.dto.job.Blocked;
import com.jianofreo.job.dto.job.UsageResponse;
import com.jianofreo.job.entity.Ban;
import com.jianofreo.job.entity.JobStatus;
import com.jianofreo.job.entity.User;
import com.jianofreo.job.exception.ApiException;
import com.jianofreo.job.repository.BanRepository;
import com.jianofreo.job.repository.JobRepository;
import com.jianofreo.job.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.function.Function;
import java.util.function.ToIntFunction;
import java.util.stream.Stream;

/**
 * The usage limits, like an AI product's: every plan gets a daily allowance of source-video seconds
 * (rolling 24 hours), a longest clip, a highest factor and a number of videos at once.
 *
 *   guest (no account)  -> tiny, and counted per IP as well, so clearing the browser does not reset it
 *   free account        -> a bit more
 *   pro (paid)          -> much more, still capped
 *
 * The numbers and the on/off switches are the admin's (SettingsService), and the admin can ban an account or a guest.
 *
 * Jobs that FAILED on our side are not counted. Cancelled ones are: the CPU was already spent.
 */
@Service
@RequiredArgsConstructor
public class QuotaService {

    static final Duration WINDOW = Duration.ofHours(24);
    static final List<JobStatus> ACTIVE = List.of(JobStatus.QUEUED, JobStatus.PROCESSING, JobStatus.MERGING);

    public static final String TOO_MANY_RUNNING = "too_many_running";
    public static final String PLAN_LIMIT = "plan_limit";
    public static final String QUOTA_EXCEEDED = "quota_exceeded";
    public static final String BANNED = "banned";
    public static final String PAUSED = "paused";

    private final JobRepository jobRepository;
    private final UserRepository userRepository;
    private final BanRepository banRepository;
    private final SettingsService settings;

    /** Pro limits apply only while there is paid time left. */
    static boolean isPro(User user) {
        return user.getProUntil() != null && user.getProUntil().isAfter(Instant.now());
    }

    public static Plan planOf(User user) {
        return isPro(user) ? Plan.PRO : Plan.FREE;
    }

    /** The caller with everything that decides what they may do right now. The user is null for a guest. */
    private record Caller(Plan plan, User user, PlanLimits limits, ControlsResponse controls) {
    }

    private Caller caller(String ownerId) {
        ControlsResponse controls = settings.current();
        User user = ownerId.startsWith("u:") ? findUser(ownerId).orElse(null) : null;
        Plan plan = !ownerId.startsWith("u:") ? Plan.GUEST : user == null ? Plan.FREE : planOf(user);
        return new Caller(plan, user, limitsOf(user, controls.limits(plan)), controls);
    }

    /** The plan's limits, with the account's own daily limit when the admin gave it one. */
    static PlanLimits limitsOf(User user, PlanLimits plan) {
        return user == null || user.getDailySeconds() == null ? plan
                : new PlanLimits(user.getDailySeconds(), plan.maxClipSeconds(), plan.maxFactor(), plan.maxActive());
    }

    public UsageResponse usage(String ownerId, String clientKey) {
        Caller caller = caller(ownerId);
        PlanLimits limits = caller.limits();
        ControlsResponse controls = caller.controls();
        Used used = used(ownerId, clientKey, caller.plan());

        Map<String, PlanLimits> all = new LinkedHashMap<>();
        for (Plan p : Plan.values()) {
            all.put(p.key(), controls.limits(p));
        }
        return new UsageResponse(caller.plan().key(), limits, used.seconds(),
                Math.max(0, limits.dailySeconds() - used.seconds()),
                used.oldest() == null ? null : used.oldest().plus(WINDOW),
                (int) jobRepository.countByOwnerIdAndStatusIn(ownerId, ACTIVE),
                caller.user() == null ? null : caller.user().getProUntil(),
                all, blocked(caller, ownerId, clientKey), controls.signupsOn(),
                controls.canBuyPro() && !banRepository.existsById(ownerId),
                Stream.of(Plan.values()).filter(p -> !controls.accepts(p)).map(Plan::key).toList());
    }

    /** Everything that can be decided before looking at the video. Cheap, so it runs first. */
    public void checkRequest(String ownerId, String clientKey, int factor) {
        Caller caller = caller(ownerId);
        PlanLimits limits = caller.limits();

        Blocked blocked = blocked(caller, ownerId, clientKey);
        if (blocked != null) {
            throw new ApiException(HttpStatus.FORBIDDEN, blocked.code(), blocked.message());
        }
        if (jobRepository.countByOwnerIdAndStatusIn(ownerId, ACTIVE) >= limits.maxActive()) {
            String next = upsell(caller, PlanLimits::maxActive, l -> l.maxActive() + " at once");
            throw new ApiException(HttpStatus.CONFLICT, TOO_MANY_RUNNING, (limits.maxActive() == 1
                    ? "You already have a video processing. Wait for it to finish."
                    : "You already have " + limits.maxActive() + " videos processing. Wait for one to finish.") + next);
        }
        if (factor > limits.maxFactor()) {
            throw new ApiException(HttpStatus.FORBIDDEN, PLAN_LIMIT, "Your plan goes up to " + limits.maxFactor() + "x."
                    + upsell(caller, PlanLimits::maxFactor, l -> "up to " + l.maxFactor() + "x"));
        }
        Used used = used(ownerId, clientKey, caller.plan());
        if (used.seconds() >= limits.dailySeconds()) {
            throw dailyLimit(caller, used);
        }
    }

    /** Once media-service knows how long the video is. */
    public void checkVideo(String ownerId, String clientKey, long durationMs) {
        Caller caller = caller(ownerId);
        PlanLimits limits = caller.limits();
        long seconds = toSeconds(durationMs);

        if (seconds > limits.maxClipSeconds()) {
            throw new ApiException(HttpStatus.FORBIDDEN, PLAN_LIMIT,
                    "This video is " + formatSeconds(seconds) + " long. Your plan accepts clips up to "
                            + formatSeconds(limits.maxClipSeconds()) + "."
                            + upsell(caller, PlanLimits::maxClipSeconds, l -> "clips up to " + formatSeconds(l.maxClipSeconds())));
        }
        Used used = used(ownerId, clientKey, caller.plan());
        long remaining = limits.dailySeconds() - used.seconds();
        if (seconds > remaining) {
            if (remaining <= 0) {
                throw dailyLimit(caller, used);
            }
            throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, QUOTA_EXCEEDED,
                    "This video is " + formatSeconds(seconds) + " long, but you have " + formatSeconds(remaining)
                            + " left today. Try a shorter clip"
                            + (used.oldest() == null ? "." : ", or wait " + formatWait(used.oldest()) + ".")
                            + upsell(caller, PlanLimits::dailySeconds, l -> formatSeconds(l.dailySeconds()) + " a day"));
        }
    }

    // ------------------------------------------------------------------ helpers

    /** Why they can't make any video at all, or null. A ban comes first: turning the site back on doesn't end it. */
    private Blocked blocked(Caller caller, String ownerId, String clientKey) {
        String subject = caller.plan() != Plan.GUEST ? ownerId
                : clientKey == null || clientKey.isBlank() ? null : Ban.guest(clientKey);
        Ban ban = subject == null ? null : banRepository.findById(subject).orElse(null);
        if (ban != null) {
            return new Blocked(BANNED, (caller.plan() == Plan.GUEST ? "Guests on this connection can't make new videos."
                    : "Your account can't make new videos.")
                    + (ban.getReason() == null ? "" : " Reason: " + ban.getReason().replaceAll("[.\\s]+$", "") + ".")
                    + " You can still download the videos you already have.");
        }
        ControlsResponse controls = caller.controls();
        if (controls.accepts(caller.plan())) {
            return null;
        }
        boolean signUp = caller.plan() == Plan.GUEST && controls.signupsOn() && controls.accepts(Plan.FREE);
        return new Blocked(PAUSED, controls.say(!controls.videosOn() ? "New videos are paused right now. Please try again later."
                : signUp ? "Videos without an account are paused right now. Sign up free to continue."
                : "New videos are paused for your plan right now. Please try again later."));
    }

    private record Used(long seconds, Instant oldest) {
    }

    /** A guest is counted by browser id AND by IP hash; whichever used more wins. */
    private Used used(String ownerId, String clientKey, Plan plan) {
        Instant since = Instant.now().minus(WINDOW);
        Used byOwner = new Used(toSeconds(jobRepository.sumDurationMsByOwnerSince(ownerId, since, JobStatus.FAILED)),
                jobRepository.oldestByOwnerSince(ownerId, since, JobStatus.FAILED));
        if (plan != Plan.GUEST || clientKey == null || clientKey.isBlank()) {
            return byOwner;
        }
        Used byClient = new Used(toSeconds(jobRepository.sumGuestDurationMsByClientSince(clientKey, since, JobStatus.FAILED)),
                jobRepository.oldestGuestByClientSince(clientKey, since, JobStatus.FAILED));
        return byClient.seconds() > byOwner.seconds() ? byClient : byOwner;
    }

    private ApiException dailyLimit(Caller caller, Used used) {
        int daily = caller.limits().dailySeconds();
        return new ApiException(HttpStatus.TOO_MANY_REQUESTS, QUOTA_EXCEEDED,
                (daily == 0 ? "You have no video time right now."
                        : "You've used today's " + formatSeconds(daily) + " of video. More frees up in " + formatWait(used.oldest()) + ".")
                        + upsell(caller, PlanLimits::dailySeconds, l -> formatSeconds(l.dailySeconds()) + " a day"));
    }

    /** " Sign up free for X." / " Upgrade to Pro for X." Empty when there is nothing better to get right now. */
    private String upsell(Caller caller, ToIntFunction<PlanLimits> value, Function<PlanLimits, String> what) {
        ControlsResponse controls = caller.controls();
        if (caller.plan() == Plan.PRO) return "";
        boolean guest = caller.plan() == Plan.GUEST;
        PlanLimits next = controls.limits(guest ? Plan.FREE : Plan.PRO);
        boolean available = guest ? controls.signupsOn() && controls.accepts(Plan.FREE) : controls.canBuyPro();
        if (!available || value.applyAsInt(next) <= value.applyAsInt(caller.limits())) return "";
        return (guest ? " Sign up free for " : " Upgrade to Pro for ") + what.apply(next) + ".";
    }

    private Optional<User> findUser(String ownerId) {
        try {
            return userRepository.findById(Integer.valueOf(ownerId.substring(2)));
        } catch (NumberFormatException e) {
            return Optional.empty();
        }
    }

    static long toSeconds(long durationMs) {
        return (durationMs + 999) / 1000;
    }

    static String formatSeconds(long seconds) {
        if (seconds < 60) return seconds + " s";
        long min = seconds / 60;
        long s = seconds % 60;
        return s == 0 ? min + " min" : min + " min " + s + " s";
    }

    static String formatWait(Instant oldest) {
        if (oldest == null) return "a moment";
        long minutes = Duration.between(Instant.now(), oldest.plus(WINDOW)).toMinutes();
        if (minutes < 1) return "under a minute";
        if (minutes < 60) return minutes + " min";
        long h = minutes / 60;
        long m = minutes % 60;
        return m == 0 ? h + " h" : h + " h " + m + " min";
    }
}
