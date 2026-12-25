package com.jianofreo.job.dto.admin;

import com.jianofreo.job.config.PlanProperties.Plan;
import com.jianofreo.job.config.PlanProperties.PlanLimits;

import java.util.Map;

/**
 * The switches and limits in force right now.
 *
 * @param message what people read when something is off, or null for the standard text
 * @param plans   by plan key: guest, free, pro
 */
public record ControlsResponse(boolean videosOn, boolean signupsOn, boolean paymentsOn, String message,
                               Map<String, PlanRule> plans) {

    public record PlanRule(boolean enabled, PlanLimits limits) {
    }

    public PlanLimits limits(Plan plan) {
        return plans.get(plan.key()).limits();
    }

    public boolean accepts(Plan plan) {
        return videosOn && plans.get(plan.key()).enabled();
    }

    /** Nobody should pay for a plan that is switched off. */
    public boolean canBuyPro() {
        return paymentsOn && plans.get(Plan.PRO.key()).enabled();
    }

    /** The admin's own words when there are any. */
    public String say(String standard) {
        return message == null ? standard : message;
    }
}
