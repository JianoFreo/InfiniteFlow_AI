package com.jianofreo.job.dto.admin;

import java.time.Instant;

public record AdminUserResponse(Integer id, String email, String name, String plan, Instant proUntil, Instant createdAt,
                                long videos, Instant lastVideoAt) {
}
