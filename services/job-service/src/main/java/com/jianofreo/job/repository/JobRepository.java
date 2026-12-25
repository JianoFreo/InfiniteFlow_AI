package com.jianofreo.job.repository;

import com.jianofreo.job.entity.Job;
import com.jianofreo.job.entity.JobStatus;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.Collection;
import java.util.List;

public interface JobRepository extends JpaRepository<Job, Integer> {

    long countByOwnerIdAndStatusIn(String ownerId, Collection<JobStatus> statuses);

    List<Job> findByStatusIn(Collection<JobStatus> statuses);

    List<Job> findByOwnerIdOrderByIdDesc(String ownerId, Pageable pageable);

    List<Job> findByOwnerIdAndStatusInOrderByIdDesc(String ownerId, Collection<JobStatus> statuses, Pageable pageable);

    // Usage over the rolling window: source-video milliseconds of every job that did not fail on our side.
    @Query("select coalesce(sum(j.durationMs), 0) from Job j where j.ownerId = :owner and j.createdAt > :since and j.status <> :excluded")
    long sumDurationMsByOwnerSince(@Param("owner") String owner, @Param("since") Instant since, @Param("excluded") JobStatus excluded);

    @Query("select min(j.createdAt) from Job j where j.ownerId = :owner and j.createdAt > :since and j.status <> :excluded")
    Instant oldestByOwnerSince(@Param("owner") String owner, @Param("since") Instant since, @Param("excluded") JobStatus excluded);

    @Query("select coalesce(sum(j.durationMs), 0) from Job j where j.clientKey = :key and j.ownerId like 'g:%' and j.createdAt > :since and j.status <> :excluded")
    long sumGuestDurationMsByClientSince(@Param("key") String key, @Param("since") Instant since, @Param("excluded") JobStatus excluded);

    @Query("select min(j.createdAt) from Job j where j.clientKey = :key and j.ownerId like 'g:%' and j.createdAt > :since and j.status <> :excluded")
    Instant oldestGuestByClientSince(@Param("key") String key, @Param("since") Instant since, @Param("excluded") JobStatus excluded);

    // ---- admin dashboard

    interface DailyJobs {
        String getDay();

        long getTotal();

        long getFailed();
    }

    interface OwnerJobs {
        String getOwnerId();

        long getTotal();

        Instant getLastAt();
    }

    @Query(nativeQuery = true, value = """
            select to_char(created_at at time zone :zone, 'YYYY-MM-DD') as "day", count(*) as "total",
                   count(*) filter (where status = 'FAILED') as "failed"
            from jobs where created_at >= :since group by 1""")
    List<DailyJobs> countPerDay(@Param("since") Instant since, @Param("zone") String zone);

    @Query("select j.ownerId as ownerId, count(j) as total, max(j.createdAt) as lastAt from Job j where j.ownerId in :owners group by j.ownerId")
    List<OwnerJobs> countPerOwner(@Param("owners") Collection<String> owners);

    long countByStatusIn(Collection<JobStatus> statuses);

    List<Job> findTop100ByOrderByIdDesc();

    List<Job> findTop100ByStatusInOrderByIdDesc(Collection<JobStatus> statuses);

    @Query("select distinct j.clientKey from Job j where j.ownerId = :owner and j.clientKey is not null and j.createdAt > :since")
    List<String> clientKeysOf(@Param("owner") String owner, @Param("since") Instant since);

    interface TopUsage {
        /** "u:<userId>", or "c:<clientKey>" for all guests of one address together. */
        String getSubject();

        long getTotalMs();

        long getVideos();
    }

    /** Counted like the daily limit: failed videos don't count. */
    @Query(nativeQuery = true, value = """
            select case when owner_id like 'g:%' then concat('c:', client_key) else owner_id end as "subject",
                   coalesce(sum(duration_ms), 0) as "totalMs", count(*) as "videos"
            from jobs where created_at > :since and status <> 'FAILED' group by 1 order by 2 desc, 1 limit 10""")
    List<TopUsage> topUsage(@Param("since") Instant since);

    /** Guest to account: every job of the guest browser becomes the account's. Returns how many moved. */
    @Modifying
    @Transactional
    @Query("update Job j set j.ownerId = :to where j.ownerId = :from")
    int reassignOwner(@Param("from") String from, @Param("to") String to);
}
