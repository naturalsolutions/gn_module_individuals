import fixture from '../permissions-data.json';
import { apiUrl } from './api-url';

Cypress.Commands.add('loginAsIndividuals', (username) => {
  // Use the real local login; keep the password and token out of the command log.
  return cy.session(['individuals', username], () => {
    cy.request({
      method: 'POST',
      url: apiUrl('/auth/login'),
      body: { login: username, password: fixture.examplePassword },
      followRedirect: false,
      failOnStatusCode: false,
      log: false,
    }).then(({ status, body }) => {
      if (status !== 200 || body?.user?.identifiant !== username || !body.token || !body.expires) {
        throw new Error(
          `Individuals E2E login failed (HTTP ${status}). Point Cypress at the disposable GeoNature stack and apply individuals-e2e-samples@head there.`
        );
      }
      window.localStorage.setItem('gn_expires_at', body.expires);
      window.localStorage.setItem('gn_id_token', body.token);
      window.localStorage.setItem('gn_current_user', JSON.stringify(body.user));
    });
  });
});
