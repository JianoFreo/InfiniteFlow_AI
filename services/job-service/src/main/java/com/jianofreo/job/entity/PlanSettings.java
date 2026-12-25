package com.jianofreo.job.entity;

import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

/** The admin's limits for one plan. Without a row, the plan follows application.properties (PLAN_*). */
@Data
@NoArgsConstructor
@AllArgsConstructor
@Entity
@Table(name = "plan_settings")
public class PlanSettings {

    /** "guest", "free" or "pro". */
    @Id
    @Column(length = 16)
    private String plan;

    private boolean enabled;
    private int dailySeconds;
    private int maxClipSeconds;
    private int maxFactor;
    private int maxActive;
}
