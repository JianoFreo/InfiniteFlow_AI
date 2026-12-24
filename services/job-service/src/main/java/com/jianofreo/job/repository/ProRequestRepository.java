package com.jianofreo.job.repository;

import com.jianofreo.job.entity.ProRequest;
import com.jianofreo.job.entity.ProRequestStatus;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

import java.util.List;
import java.util.Optional;

public interface ProRequestRepository extends JpaRepository<ProRequest, Integer> {

    boolean existsByUserIdAndStatus(Integer userId, ProRequestStatus status);

    Optional<ProRequest> findFirstByUserIdOrderByCreatedAtDesc(Integer userId);

    List<ProRequest> findByStatusOrderByCreatedAtAsc(ProRequestStatus status);

    List<ProRequest> findTop50ByStatusNotOrderByDecidedAtDesc(ProRequestStatus status);

    /** The locks keep a double tap, or a resend during an approval, from being handled twice. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select r from ProRequest r where r.id = :id")
    Optional<ProRequest> findByIdForUpdate(Integer id);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select r from ProRequest r where r.method = :method and r.reference = :reference")
    Optional<ProRequest> findByReferenceForUpdate(String method, String reference);
}
