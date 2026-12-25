package com.jianofreo.job.dto.admin;

import java.time.Instant;
import java.util.List;

/**
 * What is happening right now.
 *
 * @param top  who used the most in the last 24 hours
 * @param disk the shared video storage, or null when it can't be read
 */
public record MonitorResponse(List<AdminJobResponse> running, List<Usage> top, Disk disk, List<LogEntry> log) {

    /** @param email null for the guests of one address, who are counted together under guestKey */
    public record Usage(Integer userId, String email, String guestKey, String plan, long usedSeconds, long limitSeconds,
                        long videos, boolean banned) {
    }

    public record Disk(long freeBytes, long totalBytes) {
    }

    public record LogEntry(Integer id, String text, Instant createdAt) {
    }
}
