describe('Individuals module access', () => {
  beforeEach(() => {
    cy.geonatureLogin();
    cy.visit('/#/');
  });

  it('opens the individuals list from the GeoNature menu', () => {
    cy.get('[data-qa=gn-sidenav-link-INDIVIDUALS]').should('be.visible').click();
    cy.location('hash').should('eq', '#/individuals/individuals');
    cy.get('gn-individuals-individuals-map-list gn-individuals-list ngx-datatable').should(
      'be.visible'
    );
  });
});
