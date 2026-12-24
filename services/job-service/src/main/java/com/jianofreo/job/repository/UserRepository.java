package com.jianofreo.job.repository;

import com.jianofreo.job.entity.User;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

public interface UserRepository extends JpaRepository<User, Integer> {

    Optional<User> findByEmail(String email);

    boolean existsByEmail(String email);

    // ---- admin dashboard

    interface DailySignups {
        String getDay();

        long getTotal();
    }

    @Query(nativeQuery = true, value = """
            select to_char(created_at at time zone :zone, 'YYYY-MM-DD') as "day", count(*) as "total"
            from users where created_at >= :since group by 1""")
    List<DailySignups> countPerDay(@Param("since") Instant since, @Param("zone") String zone);

    long countByProUntilAfter(Instant now);

    List<User> findTop200ByEmailContainingIgnoreCaseOrderByIdDesc(String search);

    /** Locks the row until the transaction ends, so two billing changes at once both count. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select u from User u where u.id = :id")
    Optional<User> findByIdForUpdate(Integer id);
}
