const scenarios = [
  { language: 'fr', columnLabel: 'Nom' },
  { language: 'en', columnLabel: 'Name' },
];

describe('Individuals module language', () => {
  for (const { language, columnLabel } of scenarios) {
    describe(language, () => {
      beforeEach(() => {
        cy.geonatureLogin();
        cy.interceptIndividualsGlobalConfig({ DEFAULT_LANGUAGE: language });
        cy.visit('/#/');
        cy.wait('@globalConfig').its('response.body.DEFAULT_LANGUAGE').should('eq', language);
      });

      it('opens the individuals list with translated column headings', () => {
        cy.get('[data-qa=gn-sidenav-link-INDIVIDUALS]').should('be.visible').click();
        cy.location('hash').should('eq', '#/individuals/individuals');
        cy.get('gn-individuals-individuals-map-list gn-individuals-list ngx-datatable')
          .should('be.visible')
          .contains('.datatable-header-cell-label', new RegExp(`^${columnLabel}$`))
          .should('be.visible');
      });
    });
  }
});
