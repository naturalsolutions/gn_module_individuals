import fixture from '../permissions-data.json';
import { apiUrl } from '../support/api-url';

const path = '/individuals/individuals';
const list = 'gn-individuals-individuals-map-list gn-individuals-list';
const form = 'gn-individuals-individuals-form';

function checkLocalTarget() {
  const frontend = new URL(Cypress.config('baseUrl'));
  const api = new URL(apiUrl('/'));
  const loopback = ['127.0.0.1', 'localhost', '[::1]'];
  expect(loopback, 'local GeoNature frontend').to.include(frontend.hostname);
  expect(loopback, 'local GeoNature API').to.include(api.hostname);

  cy.request({ url: new URL('assets/config.json', frontend).href, followRedirect: false })
    .its('body.API_ENDPOINT')
    .then((endpoint) => {
      expect(new URL(endpoint, frontend).href.replace(/\/$/, '')).to.equal(apiUrl(''));
    });
  cy.request({ url: apiUrl('/gn_commons/config'), followRedirect: false })
    .its('body.API_ENDPOINT')
    .then((endpoint) => {
      expect(endpoint.replace(/\/$/, '')).to.equal(apiUrl(''));
    });
}

describe('Real individual creation on local GeoNature', () => {
  let createdId;
  let bearer;
  let name;

  beforeEach(() => {
    createdId = undefined;
    bearer = undefined;
    name = `Cypress Individu ${Date.now()}-${Cypress._.random(100000, 999999)}`;
    checkLocalTarget();
    // Reuse the account already used by the GeoNature navigation smoke test.
    cy.geonatureLogin();
  });

  afterEach(() => {
    if (createdId === undefined) return;

    const url = apiUrl(`${path}/${createdId}`);
    const options = { url, auth: { bearer }, followRedirect: false, log: false };

    return cy
      .request(options)
      .its('body')
      .should('include', { id_individual: createdId, individual_name: name })
      .then(() => cy.request({ ...options, method: 'DELETE', retryOnNetworkFailure: false }))
      .its('status')
      .should('eq', 204)
      .then(() => {
        cy.request({ ...options, failOnStatusCode: false })
          .its('status')
          .should('eq', 404);
      });
  });

  it('creates an individual from the form and reads the saved record', () => {
    // Observe the browser traffic; the server supplies both responses.
    cy.intercept({ method: 'GET', pathname: path }).as('individualsList');
    cy.intercept({ method: 'POST', pathname: path }).as('createIndividual');

    cy.visit('/#/');
    cy.window({ log: false }).then((win) => {
      bearer = win.localStorage.getItem('gn_id_token');
      expect(Boolean(bearer), 'cleanup session is available').to.be.true;
      return cy
        .request({ url: apiUrl('/gn_commons/modules'), auth: { bearer }, log: false })
        .its('body')
        .then((modules) => {
          const rights = modules.find((entry) => entry.module_code === 'INDIVIDUALS')
            ?.module_objects?.INDIVIDUALS?.cruved;
          expect(rights?.C, 'local account can create').to.be.greaterThan(0);
          expect(rights?.R, 'local account can read the created record').to.be.greaterThan(0);
          expect(rights?.D, 'local account can delete its own records').to.be.greaterThan(0);
        });
    });
    cy.get('[data-qa=gn-sidenav-link-INDIVIDUALS]').click();
    cy.wait('@individualsList').its('response.statusCode').should('eq', 200);
    cy.get(`${list} button#add`).should('be.enabled').click();
    cy.get(`${form} [data-qa=individual-name]`).type(name);
    cy.get(`${form} [data-qa=taxonomy-form-input]`).type('Bouquetin des Alpes');
    cy.contains('ngb-typeahead-window [role=option]', 'Bouquetin des Alpes').click();
    cy.get(`${form} pnx-nomenclature ng-select`).click();
    cy.contains('ng-dropdown-panel .ng-option', 'Femelle').click();
    cy.get(`${form} input[type=radio][id=true]`).check();
    cy.get(`${form} [data-qa=save-form]`).should('be.enabled').click();

    cy.wait('@createIndividual').then(({ request, response }) => {
      const id = response?.body?.id_individual;
      if (response?.statusCode === 201 && Number.isSafeInteger(id) && id > 0) createdId = id;
      expect(response.statusCode).to.equal(201);
      expect(createdId, 'ID returned by the real POST').to.be.a('number');
      expect(request.body).to.include({
        individual_name: name,
        cd_nom: fixture.taxon,
        active: true,
      });

      cy.location('hash').should('eq', `#${path}/info/${createdId}`);
      cy.request({ url: apiUrl(`${path}/${createdId}`), auth: { bearer }, log: false }).then(
        ({ status, body }) => {
          expect(status).to.equal(200);
          expect(body).to.include({ id_individual: createdId, individual_name: name });
        }
      );
    });
  });
});
