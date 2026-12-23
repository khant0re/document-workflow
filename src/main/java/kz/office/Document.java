package kz.office;

import java.time.*;
import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

/** One aggregate per approval route. A new version always restarts the route. */
public class Document {
  public record Version(String file, String key, String text, Instant at) {}

  public record Event(String actor, String action, String note, Instant at, int version) {}

  public record Decision(int revision, String action, String note) {}

  public record Request(String title, String department, LocalDate due, List<List<String>> route) {}

  public String id, title, department, owner, status = "In review";
  public LocalDate due;
  public int revision, stage;
  public List<List<String>> route;
  public List<String> votes = new ArrayList<>();
  public List<Version> versions = new ArrayList<>();

  static void require(boolean ok, int code, String reason) {
    if (!ok) throw new ResponseStatusException(HttpStatus.valueOf(code), reason);
  }

  static Document create(String id, Request request, String owner, Set<String> staff) {
    var d = new Document();
    d.id = id;
    d.owner = owner;
    d.title = clean(request.title(), 120);
    d.department = clean(request.department(), 60);
    require(request.due() != null, 400, "Set a deadline");
    d.due = request.due();
    d.route = request.route();
    require(d.route != null && !d.route.isEmpty() && d.route.size() <= 12, 400, "Invalid route");
    var used = new HashSet<>(Set.of(owner));
    for (var step : d.route) {
      require(step != null && !step.isEmpty(), 400, "Each stage needs a reviewer");
      for (var name : step)
        require(
            name != null && staff.contains(name) && used.add(name),
            400,
            "Select distinct reviewers other than yourself");
    }
    return d;
  }

  static String clean(String text, int limit) {
    require(
        text != null && !text.isBlank() && text.length() <= limit,
        400,
        "Missing or oversized field");
    return text.strip();
  }

  boolean visible(String actor) {
    return owner.equals(actor) || route.stream().anyMatch(s -> s.contains(actor));
  }

  void checkRevision(int expected) {
    require(expected == revision, 409, "This document changed. Refresh before continuing.");
  }

  Event submit(String actor, Version file, LocalDate deadline) {
    require(owner.equals(actor), 403, "Only the author can submit");
    require(
        versions.isEmpty() || status.equals("Returned"), 409, "Document is not awaiting revision");
    require(deadline != null, 400, "Set a deadline");
    due = deadline;
    stage = 0;
    votes.clear();
    status = "In review";
    versions.add(file);
    revision++;
    return new Event(
        actor,
        versions.size() == 1 ? "Submitted" : "Resubmitted",
        file.file(),
        file.at(),
        versions.size());
  }

  Event decide(String actor, Decision input, Instant now) {
    checkRevision(input.revision());
    require(status.equals("In review"), 409, "Review closed");
    require(
        route.get(stage).contains(actor) && !votes.contains(actor),
        403,
        "No pending decision for this reviewer");
    String note = Objects.toString(input.note(), "").strip();
    require(note.length() <= 1000, 400, "Comment is too long");
    switch (Objects.toString(input.action(), "")) {
      case "Approved" -> {
        votes.add(actor);
        if (votes.size() == route.get(stage).size()) {
          votes.clear();
          if (++stage == route.size()) status = "Approved";
        }
      }
      case "Rejected", "Returned" -> {
        clean(note, 1000);
        status = input.action();
      }
      default -> throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unknown decision");
    }
    revision++;
    return new Event(actor, input.action(), note, now, versions.size());
  }
}
