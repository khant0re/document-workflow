package kz.office;

import static kz.office.Document.*;

import java.nio.charset.StandardCharsets;
import java.security.Principal;
import java.time.LocalDate;
import java.util.*;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.http.*;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

@RestController
class Api implements ApplicationRunner {
  final Register register;
  final Staff staff;
  private final FileService files;

  Api(Register register, Staff staff, FileService files) {
    this.files = files;
    this.register = register;
    this.staff = staff;
  }

  public void run(ApplicationArguments args) throws Exception {
    register.seed();
  }

  private String actor(Principal principal) {
    String name = principal.getName();
    require(staff.names().containsKey(name), 403, "Account is outside the staff directory");
    return name;
  }

  @GetMapping("/session")
  Map<String, Object> session(Principal p, CsrfToken token) {
    return Map.of(
        "user",
        p == null ? "" : p.getName(),
        "demo",
        staff.demo(),
        "token",
        token.getToken(),
        "staff",
        p != null || staff.demo() ? staff.names() : Map.of());
  }

  @GetMapping("/api/documents")
  List<Document> list(Principal p) {
    return register.list(actor(p));
  }

  @PostMapping("/api/documents")
  Document create(Principal p, @RequestPart Request metadata, @RequestPart MultipartFile file)
      throws Exception {
    return register.start(metadata, actor(p), file);
  }

  @PostMapping("/api/documents/{id}/versions")
  Document revise(
      Principal p,
      @PathVariable String id,
      @RequestParam int revision,
      @RequestParam LocalDate due,
      @RequestPart MultipartFile file)
      throws Exception {
    return register.replace(id, actor(p), revision, due, file);
  }

  @PostMapping("/api/documents/{id}/decisions")
  Document decide(Principal p, @PathVariable String id, @RequestBody Decision input)
      throws Exception {
    return register.vote(id, actor(p), input);
  }

  @GetMapping("/api/documents/{id}/events")
  List<Event> events(Principal p, @PathVariable String id) {
    return register.history(id, actor(p));
  }

  @GetMapping("/api/documents/{id}/files/{number}")
  ResponseEntity<byte[]> download(Principal p, @PathVariable String id, @PathVariable int number)
      throws Exception {
    var d = register.find(id, actor(p), false);
    require(number > 0 && number <= d.versions.size(), 404, "Version not found");
    var v = d.versions.get(number - 1);
    byte[] bytes = v.key() == null ? files.pdf(d.title + "\n\n" + v.text()) : files.get(v.key());
    return attachment(v.file(), bytes);
  }

  private ResponseEntity<byte[]> attachment(String name, byte[] bytes) {
    return ResponseEntity.ok()
        .contentType(
            name.toLowerCase(Locale.ROOT).endsWith(".pdf")
                ? MediaType.APPLICATION_PDF
                : MediaType.APPLICATION_OCTET_STREAM)
        .header(
            "Content-Disposition",
            ContentDisposition.attachment()
                .filename(name, StandardCharsets.UTF_8)
                .build()
                .toString())
        .body(bytes);
  }

  @GetMapping("/api/documents/{id}/audit.pdf")
  ResponseEntity<byte[]> report(Principal p, @PathVariable String id) throws Exception {
    var d = register.find(id, actor(p), false);
    var text =
        new StringBuilder(
            "APPROVAL HISTORY     /     " + id + "\n\n" + d.title + "\n" + d.department + "\n\n");
    for (var e : register.history(id, actor(p))) {
      text.append(e.at())
          .append("   v")
          .append(e.version())
          .append("   ")
          .append(e.action())
          .append("   ")
          .append(staff.names().getOrDefault(e.actor(), e.actor()))
          .append(" (")
          .append(e.actor())
          .append(")\n")
          .append(e.note())
          .append("\n\n");
    }
    return attachment(id + "-history.pdf", files.pdf(text.toString()));
  }

  @ExceptionHandler(ResponseStatusException.class)
  ResponseEntity<?> error(ResponseStatusException e) {
    return ResponseEntity.status(e.getStatusCode()).body(Map.of("message", e.getReason()));
  }
}
