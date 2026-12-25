package com.jianofreo.job.dto.admin;

import java.time.Instant;

/**
 * @param dailySeconds their own daily limit, or null when they follow the plan
 * @param guestBlocked their addresses are blocked for guests too
 */
public record AdminUserResponse(Integer id, String email, String name, String plan, Instant proUntil, Integer dailySeconds,
                                boolean banned, String banReason, boolean guestBlocked, Instant createdAt,
                                long videos, Instant lastVideoAt) {
}
