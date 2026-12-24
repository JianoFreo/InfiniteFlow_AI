package com.jianofreo.job.dto.admin;

import java.util.List;

/** Everything on the admin dashboard. Money is in centavos. */
public record OverviewResponse(long users, long proUsers, long processing, long pendingPayments, List<Day> days) {

    /** One calendar day. Days without activity are included as zeros, and the last one is today. */
    public record Day(String date, long videos, long failed, long signups, long revenue) {
    }
}
