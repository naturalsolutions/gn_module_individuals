import fixture from '../permissions-data.json';
import { apiUrl } from '../support/api-url';

const moduleLink = '[data-qa=gn-sidenav-link-INDIVIDUALS]';
const list = 'gn-individuals-individuals-map-list gn-individuals-list';
const table = `${list} ngx-datatable`;
const individualForm = 'gn-individuals-individuals-form';
const listRoute = '#/individuals/individuals';
const formRoute = `${listRoute}/form`;
const individualsPath = '/individuals/individuals';

function observeList() {
  // No response is stubbed: the real response comes from GeoNature and PostgreSQL.
  cy.intercept({ method: 'GET', pathname: individualsPath }).as('individuals');
}

function waitForRecords(expectedNames) {
  return cy.wait('@individuals').then(({ response }) => {
    expect(response.statusCode).to.equal(200);
    expect(response.body.items.map((row) => row.individual_name)).to.have.members(expectedNames);
    return response.body.items;
  });
}

function requestAsCurrentUser(method, body) {
  return cy.window({ log: false }).then((win) =>
    cy.request({
      method,
      url: apiUrl(individualsPath),
      auth: { bearer: win.localStorage.getItem('gn_id_token') },
      body,
      failOnStatusCode: false,
      retryOnNetworkFailure: false,
      log: false,
    })
  );
}

describe('Individuals permissions', () => {
  it('sends an anonymous visitor to login when they open the list URL', () => {
    cy.intercept({ method: 'GET', pathname: '/auth/get_current_user' }).as('currentUser');
    cy.visit(`/${listRoute}`);
    cy.wait('@currentUser').its('response.statusCode').should('eq', 401);
    cy.location('hash').should('match', /^#\/login(?:\?|$)/);
    cy.get(table).should('not.exist');
  });

  it('omits the module from navigation and refuses its URL and API for a user without access', () => {
    cy.loginAsIndividuals(fixture.accounts.noModule);
    cy.intercept({ method: 'GET', pathname: '/gn_commons/modules' }).as('modules');
    cy.visit(`/${listRoute}`);
    cy.wait('@modules').then(({ response }) => {
      expect(response.statusCode).to.equal(200);
      expect(response.body.map((entry) => entry.module_code)).not.to.include('INDIVIDUALS');
    });

    cy.get('pnx-page-not-found').should('be.visible');
    cy.get(moduleLink).should('not.exist');
    cy.get(table).should('not.exist');
    requestAsCurrentUser('GET').its('status').should('eq', 403);
  });

  it('shows only the reader’s own record, disables Add and rejects creation on the server', () => {
    cy.loginAsIndividuals(fixture.accounts.reader);
    observeList();
    cy.visit('/#/');
    cy.get(moduleLink).should('be.visible').click();
    cy.location('hash').should('eq', listRoute);
    waitForRecords([fixture.readerRecord]).then(([ownRecord]) => {
      cy.get(table).should('be.visible').and('contain.text', fixture.readerRecord);
      cy.get(table).should('not.contain.text', fixture.contributorRecord);
      cy.get(`${list} button#add`).should('be.visible').and('be.disabled');

      // The form has no creation-specific route guard; the API still checks C.
      cy.visit(`/${formRoute}`);
      cy.location('hash').should('eq', formRoute);
      cy.get(individualForm).should('be.visible');

      // Use valid reference values from the fixture, not an empty or malformed body.
      requestAsCurrentUser('POST', {
        individual_name: 'Cypress Bouquetin Refuse',
        cd_nom: fixture.taxon,
        id_nomenclature_sex: ownRecord.id_nomenclature_sex,
        active: true,
      })
        .its('status')
        .should('eq', 403);
    });
  });

  it('shows both records to a contributor and opens the creation form from Add', () => {
    cy.loginAsIndividuals(fixture.accounts.contributor);
    observeList();
    cy.visit('/#/');
    cy.get(moduleLink).should('be.visible').click();
    cy.location('hash').should('eq', listRoute);
    waitForRecords([fixture.readerRecord, fixture.contributorRecord]);
    cy.get(table)
      .should('be.visible')
      .and('contain.text', fixture.readerRecord)
      .and('contain.text', fixture.contributorRecord);
    cy.get(`${list} button#add`).should('be.enabled').click();
    cy.location('hash').should('eq', formRoute);
    cy.get(individualForm).should('be.visible');
  });
});
