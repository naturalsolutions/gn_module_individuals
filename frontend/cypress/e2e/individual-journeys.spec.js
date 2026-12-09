import fixture from '../permissions-data.json';
import { apiUrl } from '../support/api-url';

const list = 'gn-individuals-individuals-map-list gn-individuals-list';
const detail = 'gn-individuals-individuals-info';
const deployments = `${detail} gn-individuals-list`;
const form = 'gn-individuals-deployments-form';
const individualsPath = '/individuals/individuals';
const deploymentsPath = '/individuals/deployments';
const deviceSearch = 'E2E-GPS-001';
const deviceLabel = `Cypress-${deviceSearch}`;
const dateError = 'Cette date doit être antérieure à la seconde et ne peut être dans le futur.';

function openIndividual(name) {
  cy.intercept({ method: 'GET', pathname: individualsPath }).as('individualsList');
  cy.intercept({ method: 'GET', pathname: /^\/individuals\/individuals\/\d+$/ }).as('individual');
  cy.intercept({ method: 'POST', pathname: '/synthese/for_web' }, (request) => {
    if (request.body?.individuals?.length) request.alias = 'individualMap';
  });
  cy.visit('/#/');
  cy.get('[data-qa=gn-sidenav-link-INDIVIDUALS]').should('be.visible').click();
  cy.wait('@individualsList').its('response.statusCode').should('eq', 200);
  cy.contains(`${list} datatable-body-row`, name).find('[data-qa=open-details]').click();
  return cy.wait('@individual').then(({ request, response }) => {
    expect(response.statusCode).to.equal(200);
    expect(response.body.individual_name).to.equal(name);
    expect(request.url).to.equal(apiUrl(`${individualsPath}/${response.body.id_individual}`));
    cy.location('hash').should('eq', `#${individualsPath}/info/${response.body.id_individual}`);
    cy.contains(`${detail} p`, name).should('be.visible');
    cy.wait('@individualMap').its('response.statusCode').should('eq', 200);
    return cy.wrap(response.body, { log: false });
  });
}

describe('Individuals journeys', () => {
  let createdDeploymentId;

  beforeEach(() => {
    createdDeploymentId = undefined;
    cy.loginAsIndividuals(fixture.accounts.contributor);
  });

  afterEach(() => {
    if (createdDeploymentId === undefined) return;

    return cy.window({ log: false }).then((win) =>
      cy
        .request({
          method: 'DELETE',
          url: apiUrl(`${deploymentsPath}/${createdDeploymentId}`),
          auth: { bearer: win.localStorage.getItem('gn_id_token') },
          retryOnNetworkFailure: false,
          log: false,
        })
        .its('status')
        .should('eq', 204)
    );
  });

  it('opens the selected individual from the list', () => {
    openIndividual(fixture.readerRecord);
  });

  it('shows a date error, then saves and reloads a valid GPS deployment', () => {
    openIndividual(fixture.contributorRecord).then(({ id_individual: individualId }) => {
      const markingCode = `CYPRESS-${Date.now()}`;
      cy.intercept({
        method: 'GET',
        pathname: '/individuals/devices',
        query: { search: deviceSearch },
      }).as('searchDevice');
      cy.intercept({ method: 'POST', pathname: deploymentsPath }).as('createDeployment');

      cy.get(`${deployments} button#add`).should('be.enabled').click();
      cy.get(form).should('be.visible');
      cy.wrap([
        { field: 'deployment-type', label: 'Balise GPS' },
        { field: 'deployment-location', label: 'Encolure' },
      ]).each(({ field, label }) => {
        cy.get(`${form} [data-qa=${field}] ng-select`).click();
        cy.contains('ng-dropdown-panel .ng-option', label).should('be.visible').click();
      });
      cy.get(`${form} pnx-autocomplete input`).type(deviceSearch);
      cy.wait('@searchDevice')
        .then(({ response }) => {
          expect(response.statusCode).to.equal(200);
          const device = response.body.find((row) => row.device_label === deviceLabel);
          expect(device, `fixture ${deviceLabel}`).to.exist;
          return device.id_tracking_device;
        })
        .as('deviceId');
      cy.contains(`${form} [role=option]`, deviceLabel).should('be.visible').click();
      cy.get(`${form} pnx-autocomplete input`).should('have.value', deviceLabel);

      cy.get(`${form} [data-qa=marking-code]`).type(markingCode);
      cy.get(`${form} [data-qa=install-date]`).type('2024-06-15');
      cy.get(`${form} [data-qa=removal-date]`).type('2024-06-14');
      cy.contains(`${form} small`, dateError).should('be.visible');
      cy.get(`${form} [data-qa=save-form]`).should('be.disabled');

      cy.get(`${form} [data-qa=removal-date]`).clear().type('2024-06-16');
      cy.contains(`${form} small`, dateError).should('not.exist');
      cy.get(`${form} [data-qa=save-form]`).should('be.enabled').click();
      cy.wait('@createDeployment').then(({ request, response }) => {
        if (response?.statusCode === 201) createdDeploymentId = response.body.id_deployment;
        expect(response.statusCode).to.equal(201);
        expect(createdDeploymentId).to.be.a('number');
        cy.get('@deviceId').then((deviceId) => {
          expect(request.body).to.include({
            id_individual: individualId,
            id_tracking_device: deviceId,
            marking_code: markingCode,
            install_date: '2024-06-15',
            removal_date: '2024-06-16',
          });
        });
      });
      cy.get(form).should('not.exist');
      cy.contains(`${deployments} datatable-body-row`, markingCode).should('be.visible');

      cy.intercept({ method: 'GET', pathname: `${individualsPath}/${individualId}` }).as(
        'reloadedIndividual'
      );
      cy.reload();
      cy.wait('@reloadedIndividual').then(({ response }) => {
        expect(response.statusCode).to.equal(200);
        const saved = Object.values(response.body.deployments).find(
          (deployment) => deployment.id_deployment === createdDeploymentId
        );
        expect(saved).to.include({ marking_code: markingCode, tracking_device_info: deviceLabel });
      });
      cy.contains(`${deployments} datatable-body-row`, markingCode).should('be.visible');
    });
  });
});
