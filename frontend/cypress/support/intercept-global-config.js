import { apiUrl } from './api-url';

Cypress.Commands.add('interceptIndividualsGlobalConfig', (overrides) => {
  return cy.request({ url: apiUrl('/gn_commons/config'), log: false }).then(({ body }) => {
    const config = { ...body, ...overrides };

    return cy
      .intercept({ method: 'GET', pathname: '**/gn_commons/config' }, { body: config })
      .as('globalConfig');
  });
});
