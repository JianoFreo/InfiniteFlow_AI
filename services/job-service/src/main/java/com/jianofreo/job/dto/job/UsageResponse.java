package com.jianofreo.job.dto.job;

import com.jianofreo.job.config.PlanProperties.PlanLimits;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.util.List;
import java.util.Map;

/** How much of today's allowance the caller has used, and what every plan offers (so the UI never hard-codes limits). */
@Data
@NoArgsConstructor
@AllArgsConstructor
public class UsageResponse {
    /** "guest", "free" or "pro". */
    private String plan;
    private PlanLimits limits;
    private long usedSeconds;
    private long remainingSeconds;
    /** When the oldest counted video leaves the 24-hour window. Null when nothing is counted. */
    private Instant resetsAt;
    private int activeJobs;
    /** When paid Pro time ends (or ended). Null when the account never paid. */
    private Instant proUntil;
    /** Every plan in order: guest, free, pro. */
    private Map<String, PlanLimits> plans;
    /** Null when they can make videos. Otherwise why not: banned, or switched off by the admin. */
    private Blocked blocked;
    private boolean signupsOn;
    private boolean paymentsOn;
    /** Plans that are switched off, e.g. ["guest"]. */
    private List<String> plansOff;
}
