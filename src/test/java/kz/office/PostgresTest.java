package kz.office;

import static org.junit.jupiter.api.Assertions.*;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.*;

@Testcontainers(disabledWithoutDocker = true)
@SpringBootTest(properties = "FILE_DIR=target/pg-uploads")
class PostgresTest {
  @Container static PostgreSQLContainer<?> db = new PostgreSQLContainer<>("postgres:16-alpine");

  @DynamicPropertySource
  static void setup(DynamicPropertyRegistry props) {
    props.add("spring.datasource.url", db::getJdbcUrl);
    props.add("spring.datasource.username", db::getUsername);
    props.add("spring.datasource.password", db::getPassword);
  }

  @Test
  void persistsDecision(@Autowired Register register) throws Exception {
    register.vote("FIN-018", "mira", new Document.Decision(1, "Approved", "OK"));
    assertEquals(1, register.find("FIN-018", "aliya", false).stage);
    assertEquals(2, register.history("FIN-018", "aliya").size());
  }
}
