package com.jianofreo.job.repository;

import com.jianofreo.job.entity.Ban;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;

public interface BanRepository extends JpaRepository<Ban, String> {

    List<Ban> findBySubjectStartingWithOrderByCreatedAtDesc(String prefix);

    List<Ban> findByUserIdIn(Collection<Integer> userIds);

    /** Frees the addresses that were blocked together with an account. Runs at once, so the ban can add them again. */
    @Modifying
    @Query("delete from Ban b where b.userId = :userId")
    void deleteLinkedTo(@Param("userId") Integer userId);
}
