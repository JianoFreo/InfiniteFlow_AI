package com.jianofreo.job.service;

import com.jianofreo.job.dto.admin.ControlsResponse;
import com.jianofreo.job.dto.billing.ProRequestRequest;
import com.jianofreo.job.dto.billing.ProRequestResponse;
import com.jianofreo.job.entity.Ban;
import com.jianofreo.job.entity.ProRequest;
import com.jianofreo.job.entity.ProRequestStatus;
import com.jianofreo.job.entity.User;
import com.jianofreo.job.exception.ApiException;
import com.jianofreo.job.repository.BanRepository;
import com.jianofreo.job.repository.ProRequestRepository;
import com.jianofreo.job.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.function.Function;
import java.util.stream.Collectors;
import java.util.stream.Stream;

/**
 * Pro is prepaid and approved by hand: people send money by GCash or Maya, then the reference number here.
 * Every approved request adds days, and the account is back on the free plan when they run out.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class BillingService {

    private final UserRepository userRepository;
    private final ProRequestRepository requestRepository;
    private final BanRepository banRepository;
    private final SettingsService settings;

    @Transactional
    public ProRequestResponse submit(ProRequestRequest body) {
        // Locking the account makes "one waiting request" hold even for a double click
        User user = lockUser(body.getUserId());
        // Never take money from someone who can't use what they pay for
        if (banRepository.existsById(Ban.user(user.getId()))) {
            throw new ApiException(HttpStatus.FORBIDDEN, QuotaService.BANNED, "This account can't buy Pro.");
        }
        ControlsResponse controls = settings.current();
        if (!controls.canBuyPro()) {
            throw new ApiException(HttpStatus.FORBIDDEN, QuotaService.PAUSED, controls.say("Pro payments are paused right now.")
                    + " If you already paid, keep your receipt and send the number later.");
        }
        if (requestRepository.existsByUserIdAndStatus(user.getId(), ProRequestStatus.PENDING)) {
            throw ApiException.conflict("You already have a payment waiting for approval.");
        }
        ProRequest request = requestRepository.findByReferenceForUpdate(body.getMethod(), body.getReference())
                .orElseGet(ProRequest::new);
        if (request.getId() != null && request.getStatus() != ProRequestStatus.REJECTED) {
            throw alreadyUsed();
        }
        request.setUserId(user.getId());
        request.setMethod(body.getMethod());
        request.setReference(body.getReference());
        request.setAmount(body.getAmount());
        request.setDays(body.getDays());
        request.setStatus(ProRequestStatus.PENDING);
        request.setCreatedAt(Instant.now());
        request.setDecidedAt(null);
        try {
            request = requestRepository.saveAndFlush(request);
        } catch (DataIntegrityViolationException e) {
            throw alreadyUsed(); // two accounts sent the same number at the same moment
        }
        log.info("pro_request_submitted id={} user={}", request.getId(), user.getId());
        return toResponse(request, user);
    }

    public Optional<ProRequestResponse> latest(Integer userId) {
        return requestRepository.findFirstByUserIdOrderByCreatedAtDesc(userId).map(request -> toResponse(request, null));
    }

    /** Everything waiting, oldest first, then the last 50 decisions. */
    public List<ProRequestResponse> list() {
        List<ProRequest> requests = Stream.concat(
                requestRepository.findByStatusOrderByCreatedAtAsc(ProRequestStatus.PENDING).stream(),
                requestRepository.findTop50ByStatusNotOrderByDecidedAtDesc(ProRequestStatus.PENDING).stream()).toList();
        Map<Integer, User> users = userRepository.findAllById(requests.stream().map(ProRequest::getUserId).distinct().toList())
                .stream().collect(Collectors.toMap(User::getId, Function.identity()));
        return requests.stream().map(request -> toResponse(request, users.get(request.getUserId()))).toList();
    }

    /** Repeating it changes nothing. A request rejected by mistake can still be approved. Paying early adds to the time left. */
    @Transactional
    public ProRequestResponse approve(Integer id) {
        ProRequest request = lockRequest(id);
        User user = lockUser(request.getUserId());
        if (request.getStatus() != ProRequestStatus.APPROVED) {
            Instant now = Instant.now();
            Instant from = QuotaService.isPro(user) ? user.getProUntil() : now;
            user.setProUntil(from.plus(Duration.ofDays(request.getDays())));
            userRepository.save(user);
            decide(request, ProRequestStatus.APPROVED, now);
            log.info("pro_request_approved id={} user={} proUntil={}", id, user.getId(), user.getProUntil());
        }
        return toResponse(request, user);
    }

    @Transactional
    public ProRequestResponse reject(Integer id) {
        ProRequest request = lockRequest(id);
        if (request.getStatus() == ProRequestStatus.APPROVED) {
            throw ApiException.conflict("This request was already approved.");
        }
        if (request.getStatus() == ProRequestStatus.PENDING) {
            decide(request, ProRequestStatus.REJECTED, Instant.now());
            log.info("pro_request_rejected id={} user={}", id, request.getUserId());
        }
        return toResponse(request, userRepository.findById(request.getUserId()).orElse(null));
    }

    // ------------------------------------------------------------------ helpers

    private void decide(ProRequest request, ProRequestStatus status, Instant at) {
        request.setStatus(status);
        request.setDecidedAt(at);
        requestRepository.save(request);
    }

    private User lockUser(Integer id) {
        return userRepository.findByIdForUpdate(id).orElseThrow(() -> ApiException.notFound("Account " + id + " not found"));
    }

    private ProRequest lockRequest(Integer id) {
        return requestRepository.findByIdForUpdate(id).orElseThrow(() -> ApiException.notFound("Request " + id + " not found"));
    }

    private static ApiException alreadyUsed() {
        return ApiException.conflict("This reference number was already used. Check it and try again.");
    }

    private static ProRequestResponse toResponse(ProRequest request, User user) {
        return new ProRequestResponse(request.getId(), request.getUserId(), user == null ? null : user.getEmail(),
                request.getMethod(), request.getReference(), request.getAmount(), request.getDays(),
                request.getStatus().name().toLowerCase(Locale.ROOT), request.getCreatedAt(), request.getDecidedAt());
    }
}
