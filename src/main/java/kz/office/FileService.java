package kz.office;

import static kz.office.Document.require;

import io.minio.*;
import java.io.*;
import java.nio.file.*;
import java.time.Instant;
import java.util.*;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.pdmodel.*;
import org.apache.pdfbox.pdmodel.font.*;
import org.apache.pdfbox.text.PDFTextStripper;
import org.apache.poi.ss.usermodel.DataFormatter;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.apache.poi.xwpf.extractor.XWPFWordExtractor;
import org.apache.poi.xwpf.usermodel.XWPFDocument;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

@Component
class FileService {
  private final MinioClient storage;
  private final Path directory;
  private static final String BUCKET = "documents";

  FileService(
      @Value("${MINIO_ENDPOINT:}") String url,
      @Value("${MINIO_USER:}") String user,
      @Value("${MINIO_PASSWORD:}") String password,
      @Value("${FILE_DIR:./data/files}") Path directory)
      throws Exception {
    this.directory = directory;
    if (url.isBlank()) {
      storage = null;
      Files.createDirectories(directory);
    } else {
      storage = MinioClient.builder().endpoint(url).credentials(user, password).build();
      if (!storage.bucketExists(BucketExistsArgs.builder().bucket(BUCKET).build()))
        storage.makeBucket(MakeBucketArgs.builder().bucket(BUCKET).build());
    }
  }

  private String put(byte[] data) throws Exception {
    String key = UUID.randomUUID().toString();
    if (storage == null) Files.write(directory.resolve(key), data, StandardOpenOption.CREATE_NEW);
    else
      storage.putObject(
          PutObjectArgs.builder().bucket(BUCKET).object(key).stream(
                  new ByteArrayInputStream(data), data.length, -1)
              .build());
    return key;
  }

  byte[] get(String key) throws Exception {
    if (storage == null) return Files.readAllBytes(directory.resolve(key));
    try (var stream =
        storage.getObject(GetObjectArgs.builder().bucket(BUCKET).object(key).build())) {
      return stream.readAllBytes();
    }
  }

  Document.Version upload(MultipartFile file) throws Exception {
    String name = Document.clean(file.getOriginalFilename(), 180);
    require(!name.matches("(?s).*[\\p{Cntrl}/\\\\].*"), 400, "Invalid filename");
    String ext = name.substring(name.lastIndexOf('.') + 1).toLowerCase(Locale.ROOT);
    byte[] data = file.getBytes();
    String text;
    try {
      var stream = new ByteArrayInputStream(data);
      text =
          switch (ext) {
            case "pdf" -> {
              try (var pdf = Loader.loadPDF(data)) {
                require(
                    !pdf.isEncrypted() && pdf.getNumberOfPages() <= 100,
                    400,
                    "Use an unencrypted PDF up to 100 pages");
                yield new PDFTextStripper().getText(pdf);
              }
            }
            case "docx" -> {
              try (var doc = new XWPFDocument(stream);
                  var ex = new XWPFWordExtractor(doc)) {
                yield ex.getText();
              }
            }
            case "xlsx" -> {
              var result = new StringBuilder();
              var formatter = new DataFormatter(Locale.ROOT);
              try (var book = new XSSFWorkbook(stream)) {
                for (var sheet : book) {
                  result.append(sheet.getSheetName()).append("\n");
                  for (var row : sheet) {
                    int column = 0;
                    for (var cell : row) {
                      while (column++ < cell.getColumnIndex()) result.append('\t');
                      result.append(formatter.formatCellValue(cell)).append('\t');
                      require(result.length() <= 150000, 400, "Workbook too large");
                    }
                    result.append('\n');
                  }
                }
              }
              yield result.toString();
            }
            default -> throw new IllegalArgumentException();
          };
    } catch (ResponseStatusException e) {
      throw e;
    } catch (Exception e) {
      throw new ResponseStatusException(
          org.springframework.http.HttpStatus.BAD_REQUEST, "Use a valid PDF, DOCX or XLSX file");
    }
    require(
        !text.isBlank() && text.length() <= 150000,
        400,
        "Provide a text document with up to 150,000 characters");
    return new Document.Version(name, put(data), text.strip(), Instant.now());
  }

  // The same renderer produces printable sample files and paginated audit reports.
  byte[] pdf(String text) throws IOException {
    try (var doc = new PDDocument();
        var out = new ByteArrayOutputStream()) {
      var path =
          Path.of(
              System.getenv()
                  .getOrDefault("REPORT_FONT", "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"));
      PDFont font =
          Files.exists(path)
              ? PDType0Font.load(doc, path.toFile())
              : new PDType1Font(Standard14Fonts.FontName.HELVETICA);
      List<String> lines = new ArrayList<>();
      for (String line : text.split("\\R")) {
        var buffer = new StringBuilder();
        for (int cp : line.codePoints().toArray()) {
          String c = Character.isISOControl(cp) ? " " : Character.toString(cp);
          try {
            font.encode(c);
          } catch (IllegalArgumentException e) {
            c = "?";
          }
          if (font.getStringWidth(buffer.toString() + c) > 50500) {
            int split = buffer.lastIndexOf(" ");
            if (split <= 0) split = buffer.length();
            lines.add(buffer.substring(0, split));
            buffer.delete(0, Math.min(split + 1, buffer.length()));
          }
          buffer.append(c);
        }
        lines.add(buffer.toString());
      }
      for (int offset = 0; offset < lines.size(); offset += 42) {
        var page = new PDPage();
        doc.addPage(page);
        try (var ink = new PDPageContentStream(doc, page)) {
          ink.beginText();
          ink.setFont(font, 10);
          ink.setLeading(16);
          ink.newLineAtOffset(50, 735);
          for (String line : lines.subList(offset, Math.min(offset + 42, lines.size()))) {
            ink.showText(line);
            ink.newLine();
          }
          ink.endText();
        }
      }
      doc.save(out);
      return out.toByteArray();
    }
  }
}
