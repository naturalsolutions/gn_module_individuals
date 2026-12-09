import { readerName, sex, stubApi, taxon } from '../support/individuals-ui-mocks';

const menu = '[data-qa=gn-sidenav-link-INDIVIDUALS]';
const list = 'gn-individuals-individuals-map-list gn-individuals-list';
const add = `${list} button#add`;
const form = 'gn-individuals-individuals-form';
const name = `${form} [data-qa=individual-name]`;
const save = `${form} [data-qa=save-form]`;
const listUrl = '/#/individuals/individuals';
const formHash = '#/individuals/individuals/form';
const patternError = 'Seulement des lettres, des chiffres, des espaces, des - ou _.';

describe('Individuals interface with a mocked API', () => {
  afterEach(() => {
    cy.get('@unexpectedApiRequests').should((requests) => {
      expect(requests, requests.join(', ')).to.be.empty;
    });
  });

  it('redirects an anonymous visitor to login after a simulated 401', () => {
    cy.stubIndividualsUi('anonymous');
    cy.visit(listUrl);
    cy.wait('@mockUser').its('response.statusCode').should('eq', 401);
    cy.location('hash').should('match', /^#\/login(?:\?|$)/);
    cy.get(list).should('not.exist');
  });

  it('omits the module and its route for a connected profile without access', () => {
    cy.stubIndividualsUi('no-access');
    cy.visit(listUrl);
    cy.wait('@mockUser').its('response.statusCode').should('eq', 200);
    cy.wait('@mockModules').then(({ response }) => {
      expect(response.body.map((entry) => entry.module_code)).not.to.include('INDIVIDUALS');
    });
    cy.get('[data-qa=page-not-found-title]').should('be.visible');
    cy.get(menu).should('not.exist');
  });

  it('renders the simulated reader list and disables Add', () => {
    cy.stubIndividualsUi('reader');
    cy.visit('/#/');
    cy.get(menu).click();
    cy.wait('@mockIndividuals');
    cy.contains(`${list} datatable-body-row`, readerName).should('be.visible');
    cy.get(add).should('be.disabled');
  });

  it('validates the name and keeps the populated form after a simulated save refusal', () => {
    const individualName = 'Bouquetin Cypress';
    cy.stubIndividualsUi('contributor');
    stubApi('POST', '/individuals/individuals', {}, 403).as('mockSave');
    cy.visit('/#/');
    cy.get(menu).click();
    cy.wait('@mockIndividuals');
    cy.get(add).should('be.enabled').click();
    cy.location('hash').should('eq', formHash);
    cy.get(`${form} [data-qa=taxonomy-form-input]`).type('Bouquetin');
    cy.wait('@mockTaxon');
    cy.contains('ngb-typeahead-window [role=option]', taxon.nom_vern).click();
    cy.get(`${form} pnx-nomenclature ng-select`).click();
    cy.contains('ng-dropdown-panel .ng-option', sex.label_fr).click();
    cy.get(`${form} input[type=radio][id=true]`).check();

    cy.get(name).type('Bouquetin!');
    cy.contains(`${form} small`, patternError).should('be.visible');
    cy.get(save).should('be.disabled');
    cy.get(name).clear().type(individualName);
    cy.contains(`${form} small`, patternError).should('not.exist');
    cy.get(save).should('be.enabled').click();

    cy.wait('@mockSave').then(({ request, response }) => {
      expect(request.body).to.include({
        individual_name: individualName,
        cd_nom: taxon.cd_nom,
        id_nomenclature_sex: sex.id_nomenclature,
        active: true,
      });
      expect(response.statusCode).to.equal(403);
    });
    cy.contains('.toast-message', "Une erreur inattendue s'est produite.").should('be.visible');
    cy.location('hash').should('eq', formHash);
    cy.get(name).should('have.value', individualName);
  });
});
