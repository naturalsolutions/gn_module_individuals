describe('Exercice Cypress Studio', () => {
  it('ouvre l’accueil GeoNature en étant connecté', () => {
    cy.geonatureLogin();
    cy.visit('/#/');
    cy.get('[data-qa=gn-sidenav-link-INDIVIDUALS]').should('be.visible');
    /* ==== Generated with Cypress Studio ==== */
    cy.get(
      '[data-qa="gn-sidenav-link-INDIVIDUALS"] > .mat-mdc-list-item > .mdc-list-item__content > .mat-mdc-list-item-unscoped-content > .module-name'
    ).click();
    cy.get('#add > .mat-mdc-focus-indicator').click();
    /* ==== End Cypress Studio ==== */
  });
});
