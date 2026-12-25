package com.jianofreo.job.service;

import com.jianofreo.job.dto.admin.BanRequest;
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
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.Instant;

/** What the admin can do to one person or one video. Every action is written to the admin log. */
@Service
@RequiredArgsConstructor
public class ModerationService {

    static final String CANCELLED = "Cancelled by the admin";
    /** Home and phone addresses change, so only the ones used lately are blocked with an account. */
    private static final Duration RECENT = Duration.ofDays(7);

    private final UserRepository userRepository;
    private final JobRepository jobRepository;
    private final BanRepository banRepository;
    private final AdminActionRepository actionRepository;
    private final JobService jobService;

    /** Stops new videos and payments. Repeating it changes the reason or the address option. */
    @Transactional
    public void banUser(Integer id, BanRequest request) {
        User user = lockUser(id);
        String reason = clean(request.reason());
        Instant now = Instant.now();
        banRepository.deleteLinkedTo(id);
        banRepository.save(new Ban(Ban.user(id), reason, null, now));

        int addresses = 0;
        if (request.blockGuest()) {
            for (String key : jobRepository.clientKeysOf("u:" + id, now.minus(RECENT))) {
                addresses++;
                // An address that is already blocked by itself stays that way when this account is unbanned
                if (!banRepository.existsById(Ban.guest(key))) {
                    banRepository.save(new Ban(Ban.guest(key), reason, id, now));
                }
            }
        }
        log("Banned " + user.getEmail() + because(reason)
                + (request.blockGuest() ? ". Blocked guests on " + addresses + (addresses == 1 ? " address" : " addresses") : ""));
    }

    @Transactional
    public void unbanUser(Integer id) {
        User user = lockUser(id);
        banRepository.deleteLinkedTo(id);
        if (banRepository.existsById(Ban.user(id))) {
            banRepository.deleteById(Ban.user(id));
            log("Unbanned " + user.getEmail());
        }
    }

    @Transactional
    public void blockGuest(String clientKey, BanRequest request) {
        String reason = clean(request.reason());
        banRepository.save(new Ban(Ban.guest(clientKey), reason, null, Instant.now()));
        log("Blocked guest " + shortKey(clientKey) + because(reason));
    }

    @Transactional
    public void unblockGuest(String clientKey) {
        if (banRepository.existsById(Ban.guest(clientKey))) {
            banRepository.deleteById(Ban.guest(clientKey));
            log("Unblocked guest " + shortKey(clientKey));
        }
    }

    /** Adds to the time left, like a payment does. */
    @Transactional
    public void addProDays(Integer id, int days) {
        User user = lockUser(id);
        Instant from = QuotaService.isPro(user) ? user.getProUntil() : Instant.now();
        user.setProUntil(from.plus(Duration.ofDays(days)));
        userRepository.save(user);
        log("Gave " + user.getEmail() + " " + days + (days == 1 ? " day" : " days") + " of Pro");
    }

    @Transactional
    public void endPro(Integer id) {
        User user = lockUser(id);
        if (!QuotaService.isPro(user)) {
            throw ApiException.conflict("This account is not on Pro.");
        }
        user.setProUntil(Instant.now());
        userRepository.save(user);
        log("Ended Pro for " + user.getEmail());
    }

    /** @param dailySeconds null = follow the plan again */
    @Transactional
    public void setDailyLimit(Integer id, Integer dailySeconds) {
        User user = lockUser(id);
        user.setDailySeconds(dailySeconds);
        userRepository.save(user);
        log(dailySeconds == null ? user.getEmail() + " follows the plan's daily limit again"
                : "Set the daily limit of " + user.getEmail() + " to " + QuotaService.formatSeconds(dailySeconds));
    }

    /** Not one transaction: cancelJob retries when the video saves its progress at the same moment. */
    public void cancelVideo(Integer id) {
        Job job = jobRepository.findById(id).orElseThrow(() -> ApiException.notFound("Video " + id + " not found"));
        if (job.getStatus().isTerminal()
                || !JobStatus.CANCELLED.name().equalsIgnoreCase(String.valueOf(jobService.cancelJob(id, CANCELLED).getStatus()))) {
            throw ApiException.conflict("This video is not running anymore.");
        }
        log("Cancelled video #" + id + (job.getFileName() == null ? "" : " (" + job.getFileName() + ")"));
    }

    // ------------------------------------------------------------------ helpers

    private User lockUser(Integer id) {
        return userRepository.findByIdForUpdate(id).orElseThrow(() -> ApiException.notFound("Account " + id + " not found"));
    }

    private void log(String text) {
        actionRepository.save(AdminAction.of(text));
    }

    /** The same short name the admin pages show, so a line in the log can be matched to a guest. */
    private static String shortKey(String clientKey) {
        return clientKey.substring(0, Math.min(6, clientKey.length()));
    }

    private static String because(String reason) {
        return reason == null ? "" : ": " + reason;
    }

    private static String clean(String text) {
        return text == null || text.isBlank() ? null : text.trim();
    }
}
