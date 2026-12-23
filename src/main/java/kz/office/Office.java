package kz.office;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.context.annotation.Bean;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.ldap.LdapBindAuthenticationManagerFactory;
import org.springframework.security.core.userdetails.User;
import org.springframework.security.ldap.DefaultSpringSecurityContextSource;
import org.springframework.security.provisioning.InMemoryUserDetailsManager;
import org.springframework.security.web.SecurityFilterChain;

@SpringBootApplication(
    exclude =
        org.springframework.boot.autoconfigure.security.servlet.UserDetailsServiceAutoConfiguration
            .class)
public class Office {
  public static void main(String[] args) {
    SpringApplication.run(Office.class, args);
  }

  @Bean
  Staff staff(
      ObjectMapper json,
      @Value("${STAFF_JSON:}") String directory,
      @Value("${LDAP_URL:}") String url)
      throws Exception {
    if (url.isBlank())
      return new Staff(
          Map.of(
              "mira",
              "Mira Sapar",
              "timur",
              "Timur Omarov",
              "arman",
              "Arman Lee",
              "dana",
              "Dana Ilyas",
              "aliya",
              "Aliya Bek"),
          true);
    if (!url.startsWith("ldaps://") || directory.isBlank())
      throw new IllegalArgumentException(
          "Set an ldaps:// URL and STAFF_JSON mapping logins to display names");
    return new Staff(json.readValue(directory, new TypeReference<Map<String, String>>() {}), false);
  }

  @Bean
  SecurityFilterChain security(
      HttpSecurity http,
      Staff staff,
      @Value("${LDAP_URL:}") String url,
      @Value("${LDAP_PATTERN:}") String pattern)
      throws Exception {
    if (staff.demo()) {
      var users = new InMemoryUserDetailsManager();
      staff
          .names()
          .keySet()
          .forEach(
              id ->
                  users.createUser(
                      User.withUsername(id).password("{noop}demo").roles("STAFF").build()));
      http.userDetailsService(users);
    } else {
      var source = new DefaultSpringSecurityContextSource(url);
      source.afterPropertiesSet();
      var factory = new LdapBindAuthenticationManagerFactory(source);
      factory.setUserDnPatterns(pattern.isBlank() ? "uid={0},ou=people" : pattern);
      http.authenticationManager(factory.createAuthenticationManager());
    }
    return http.authorizeHttpRequests(
            auth ->
                auth.requestMatchers("/", "/assets/**", "/index.html", "/session", "/error")
                    .permitAll()
                    .anyRequest()
                    .authenticated())
        .formLogin(
            login ->
                login
                    .loginProcessingUrl("/login")
                    .successHandler((req, res, user) -> res.setStatus(204))
                    .failureHandler((req, res, error) -> res.setStatus(401)))
        .logout(out -> out.logoutSuccessHandler((req, res, user) -> res.setStatus(204)))
        .exceptionHandling(
            errors -> errors.authenticationEntryPoint((req, res, error) -> res.setStatus(401)))
        .build();
  }
}

record Staff(Map<String, String> names, boolean demo) {}
