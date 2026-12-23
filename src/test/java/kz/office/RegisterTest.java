package kz.office;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import java.io.*;
import java.time.*;
import java.util.*;
import java.util.concurrent.*;
import org.apache.pdfbox.Loader;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.apache.poi.xwpf.usermodel.XWPFDocument;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.web.server.ResponseStatusException;

@SpringBootTest(
    properties = {
      "spring.datasource.url=jdbc:h2:mem:register;MODE=PostgreSQL",
      "FILE_DIR=target/uploads"
    })
@AutoConfigureMockMvc
class RegisterTest {
  @Autowired Register register;
  @Autowired FileService files;
  @Autowired MockMvc api;

  @Test
  void visibilityAndCsrf() throws Exception {
    api.perform(get("/api/documents")).andExpect(status().isUnauthorized());
    api.perform(get("/api/documents/FIN-018/events").with(user("timur")))
        .andExpect(status().isNotFound());
    api.perform(post("/api/documents/FIN-018/decisions").with(user("mira")))
        .andExpect(status().isForbidden());
  }

  @Test
  void concurrentDecisionsDoNotOverwrite() throws Exception {
    var decision = new Document.Decision(1, "Approved", "");
    try (var pool = Executors.newVirtualThreadPerTaskExecutor()) {
      List<Future<Integer>> results = new ArrayList<>();
      for (var name : List.of("mira", "arman"))
        results.add(
            pool.submit(
                () -> {
                  try {
                    register.vote("IT-042", name, decision);
                    return 200;
                  } catch (ResponseStatusException e) {
                    return e.getStatusCode().value();
                  }
                }));
      assertEquals(Set.of(200, 409), Set.of(results.getFirst().get(), results.getLast().get()));
      assertEquals(2, register.history("IT-042", "timur").size());
    }
  }

  @Test
  void filesRoundTrip() throws Exception {
    var req =
        new Document.Request(
            "Quarterly report", "Sales", LocalDate.now().plusDays(1), List.of(List.of("mira")));
    var data = files.pdf("Budget summary");
    var d =
        register.start(
            req, "dana", new MockMultipartFile("file", "test.pdf", "application/pdf", data));
    assertTrue(d.versions.getFirst().text().contains("Budget summary"));
    assertArrayEquals(data, files.get(d.versions.getFirst().key()));
    register.vote(d.id, "mira", new Document.Decision(1, "Returned", "Add details"));
    try (var doc = new XWPFDocument();
        var buf = new ByteArrayOutputStream()) {
      doc.createParagraph().createRun().setText("More detail");
      doc.write(buf);
      var updated =
          register.replace(
              d.id,
              "dana",
              2,
              d.due,
              new MockMultipartFile("file", "sample.docx", null, buf.toByteArray()));
      assertTrue(updated.versions.getLast().text().contains("More detail"));
      assertEquals(2, updated.versions.size());
    }
    var report =
        api.perform(get("/api/documents/" + d.id + "/audit.pdf").with(user("dana")))
            .andExpect(status().isOk())
            .andReturn()
            .getResponse()
            .getContentAsByteArray();
    try (var pdf = Loader.loadPDF(report)) {
      assertTrue(new org.apache.pdfbox.text.PDFTextStripper().getText(pdf).contains("Add details"));
    }
    try (var book = new XSSFWorkbook();
        var out = new ByteArrayOutputStream()) {
      book.createSheet("Costs").createRow(0).createCell(1).setCellValue("Equipment");
      book.write(out);
      assertTrue(
          files
              .upload(new MockMultipartFile("file", "costs.xlsx", null, out.toByteArray()))
              .text()
              .contains("Equipment"));
    }
  }

  @Test
  void rejectsBrokenFile() {
    assertThrows(
        ResponseStatusException.class,
        () -> files.upload(new MockMultipartFile("file", "bad.pdf", null, new byte[] {1})));
  }
}
