package kz.office;

import static kz.office.Document.*;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.*;
import java.util.*;
import org.springframework.http.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

@Service
@Transactional(rollbackFor = Exception.class)
class Register {
  private final JdbcTemplate db;
  private final ObjectMapper json;
  private final FileService files;
  private final Staff staff;

  Register(JdbcTemplate db, ObjectMapper json, FileService files, Staff staff) {
    this.db = db;
    this.json = json;
    this.files = files;
    this.staff = staff;
  }

  private <T> T read(String data, Class<T> type) {
    try {
      return json.readValue(data, type);
    } catch (Exception e) {
      throw new IllegalStateException(e);
    }
  }

  List<Document> list(String actor) {
    return db
        .query(
            "select payload from documents order by id",
            (rs, i) -> read(rs.getString(1), Document.class))
        .stream()
        .filter(d -> d.visible(actor))
        .toList();
  }

  Document find(String id, String actor, boolean lock) {
    var matches =
        db.query(
            "select payload from documents where id=?" + (lock ? " for update" : ""),
            (rs, i) -> read(rs.getString(1), Document.class),
            id);
    require(!matches.isEmpty() && matches.getFirst().visible(actor), 404, "Document not found");
    return matches.getFirst();
  }

  void save(Document d, Event event) throws Exception {
    if (d.revision == 1)
      db.update("insert into documents(id,payload) values(?,?)", d.id, json.writeValueAsString(d));
    else db.update("update documents set payload=? where id=?", json.writeValueAsString(d), d.id);
    db.update(
        "insert into history(document_id,sequence_no,event_data) values(?,?,?)",
        d.id,
        d.revision,
        json.writeValueAsString(event));
  }

  List<Event> history(String id, String actor) {
    find(id, actor, false);
    return db.query(
        "select event_data from history where document_id=? order by sequence_no",
        (rs, i) -> read(rs.getString(1), Event.class),
        id);
  }

  Document start(Request input, String actor, MultipartFile file) throws Exception {
    var d =
        Document.create(
            "DOC-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase(Locale.ROOT),
            input,
            actor,
            staff.names().keySet());
    save(d, d.submit(actor, files.upload(file), input.due()));
    return d;
  }

  Document replace(String id, String actor, int revision, LocalDate due, MultipartFile file)
      throws Exception {
    var d = find(id, actor, true);
    d.checkRevision(revision);
    require(d.owner.equals(actor) && d.status.equals("Returned"), 403, "Revision unavailable");
    save(d, d.submit(actor, files.upload(file), due));
    return d;
  }

  Document vote(String id, String actor, Decision input) throws Exception {
    var d = find(id, actor, true);
    save(d, d.decide(actor, input, Instant.now()));
    return d;
  }

  record Sample(
      String id,
      String title,
      String department,
      String owner,
      int days,
      List<List<String>> route,
      String text,
      String before,
      String previous) {}

  @Transactional(rollbackFor = Exception.class)
  public void seed() throws Exception {
    if (!staff.demo() || db.queryForObject("select count(*) from documents", Integer.class) > 0)
      return;
    var now = Instant.now();
    var today = LocalDate.now(ZoneId.of("Asia/Almaty"));
    for (var s : json.readValue(getClass().getResourceAsStream("/samples.json"), Sample[].class)) {
      var d =
          Document.create(
              s.id,
              new Request(s.title, s.department, today.plusDays(s.days), s.route),
              s.owner,
              staff.names().keySet());
      String name = s.id + ".pdf";
      if (s.previous != null) {
        save(
            d,
            d.submit(
                s.owner,
                new Version(
                    name, null, s.text.replace(s.before, s.previous), now.minusSeconds(432000)),
                d.due));
        save(
            d,
            d.decide(
                "arman",
                new Decision(1, "Returned", "Please shorten the transfer notification window."),
                now.minusSeconds(350000)));
      }
      save(d, d.submit(s.owner, new Version(name, null, s.text, now.minusSeconds(259200)), d.due));
      if (s.previous != null)
        save(
            d,
            d.decide(
                "arman",
                new Decision(d.revision, "Approved", "Updated deadline confirmed."),
                now.minusSeconds(7200)));
      if (s.id.equals("OPS-019"))
        save(
            d,
            d.decide(
                "arman",
                new Decision(1, "Returned", "Add the weekend escalation procedure."),
                now.minusSeconds(3600)));
      if (s.id.equals("IT-031"))
        save(d, d.decide("mira", new Decision(1, "Approved", ""), now.minusSeconds(86400)));
    }
  }
}
