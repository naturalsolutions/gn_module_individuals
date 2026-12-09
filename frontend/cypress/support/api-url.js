export const apiUrl = (path) => `${Cypress.env('apiEndpoint').replace(/\/$/, '')}${path}`;
