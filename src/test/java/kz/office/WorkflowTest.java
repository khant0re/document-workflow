package kz.office;

import static kz.office.Document.*;
import static org.junit.jupiter.api.Assertions.*;

import java.time.*;
import java.util.*;
import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;

class WorkflowTest {
  LocalDate due = LocalDate.now().plusDays(1);
  Set<String> staff = Set.of("author", "a", "b", "c");
  Version version = new Version("test.pdf", "key", "One", Instant.now());

  Document start() {
    var d =
        Document.create(
            "A",
            new Request("Policy", "Operations", due, List.of(List.of("a", "b"), List.of("c"))),
            "author",
            staff);
    d.submit("author", version, due);
    return d;
  }

  void approve(Document d, String who) {
    d.decide(who, new Decision(d.revision, "Approved", ""), Instant.now());
  }

  @Test
  void requiresAllVotesInOrder() {
    var d = start();
    assertThrows(ResponseStatusException.class, () -> approve(d, "author"));
    assertThrows(ResponseStatusException.class, () -> approve(d, "c"));
    approve(d, "b");
    assertEquals(0, d.stage);
    assertThrows(ResponseStatusException.class, () -> approve(d, "b"));
    approve(d, "a");
    assertEquals(1, d.stage);
    approve(d, "c");
    assertEquals("Approved", d.status);
    assertThrows(ResponseStatusException.class, () -> approve(d, "a"));
  }

  @Test
  void resubmissionClearsEveryVote() {
    var d = start();
    approve(d, "a");
    approve(d, "b");
    d.decide("c", new Decision(3, "Returned", "Clarify"), Instant.now());
    assertThrows(ResponseStatusException.class, () -> d.submit("a", version, due));
    d.submit("author", version, due);
    assertEquals(0, d.stage);
    assertTrue(d.votes.isEmpty());
    assertEquals(2, d.versions.size());
    assertThrows(ResponseStatusException.class, () -> approve(d, "c"));
  }

  @Test
  void finalRejectionRequiresReason() {
    var d = start();
    assertThrows(
        ResponseStatusException.class,
        () -> d.decide("a", new Decision(1, "Rejected", " "), Instant.now()));
    d.decide("a", new Decision(1, "Rejected", "Invalid"), Instant.now());
    assertThrows(ResponseStatusException.class, () -> d.submit("author", version, due));
  }

  @Test
  void disallowsDuplicateAndSelfReview() {
    for (var path : List.of(List.of("author"), List.of("a", "a"), List.of("unknown")))
      assertThrows(
          ResponseStatusException.class,
          () ->
              Document.create(
                  "A", new Request("Policy", "Operations", due, List.of(path)), "author", staff));
  }
}
