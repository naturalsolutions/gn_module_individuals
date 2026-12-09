const mockApi = '/__individuals_mock_api__';
const listPath = '/individuals/individuals';
const emptyMap = { type: 'FeatureCollection', features: [] };
const emptyTile = 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg"/%3E';

const appConfig = {
  API_ENDPOINT: mockApi,
  STATIC_URL: '/static',
  URL_APPLICATION: '',
  DEFAULT_LANGUAGE: 'fr',
  appName: 'GeoNature — atelier Cypress',
  ACCOUNT_MANAGEMENT: { ENABLE_USER_MANAGEMENT: false },
  FRONTEND: {},
  HOME: {},
  MEDIAS: { MEDIAS_SIZE_MAX: 5 },
  SYNTHESE: {},
  TAXHUB: { API_PREFIX: '/api' },
  MAPCONFIG: {
    CENTER: [45.4, 6.7],
    ZOOM_LEVEL: 8,
    BASEMAP: [{ name: 'Fond vide de test', url: emptyTile }],
    REF_LAYERS: [],
  },
  INDIVIDUALS: {
    GLOBAL: {},
    INDIVIDUALS: { LIST_COLUMNS: ['individual_name'], TAXON_DATASET: [] },
  },
};

export const readerName = 'Bouquetin de recette';
export const taxon = {
  cd_nom: 61098,
  nom_vern: 'Bouquetin des Alpes',
  search_name: 'Bouquetin des Alpes',
};
export const sex = { id_nomenclature: 101, cd_nomenclature: '2', label_fr: 'Femelle' };
const mockPath = (path) => `${mockApi}${path}`;

export function stubApi(method, path, body, statusCode = 200) {
  return cy.intercept({ method, pathname: mockPath(path) }, { statusCode, body });
}

Cypress.Commands.add('stubIndividualsUi', (profile) => {
  const unexpected = [];
  const frontendOrigin = new URL(Cypress.config('baseUrl')).origin;
  cy.intercept({ url: '**', middleware: true }, (request) => {
    const url = new URL(request.url);
    const writesOutsideMock =
      !['GET', 'HEAD', 'OPTIONS'].includes(request.method) &&
      !url.pathname.startsWith(`${mockApi}/`);
    if (url.origin !== frontendOrigin || writesOutsideMock) {
      unexpected.push(`${request.method} ${url.origin}${url.pathname}`);
      request.destroy();
    }
  });
  cy.intercept({ method: 'GET', pathname: '/assets/config.json' }, { API_ENDPOINT: mockApi });
  // Register this first: specific intercepts registered later take precedence.
  cy.intercept({ pathname: mockPath('/**') }, (request) => {
    unexpected.push(`${request.method} ${new URL(request.url).pathname}`);
    request.reply({ statusCode: 501, body: { description: 'Missing Cypress stub' } });
  });
  cy.wrap(unexpected, { log: false }).as('unexpectedApiRequests', { type: 'static' });
  stubApi('GET', '/gn_commons/config', appConfig);
  cy.intercept({ method: 'GET', pathname: mockPath('/static/**') }, { statusCode: 204 });
  stubApi('GET', '/auth/providers', []);

  const user = {
    id_role: 99,
    identifiant: 'cypress-interface',
    prenom_role: 'Compte',
    nom_role: 'Fictif',
  };
  const session = { user, token: 'cypress-mock-not-a-real-token', expires: '2099-01-01T00:00:00Z' };
  const connected = profile !== 'anonymous';
  stubApi('GET', '/auth/get_current_user', connected ? session : {}, connected ? 200 : 401).as(
    'mockUser'
  );

  const modules = [{ module_code: 'GEONATURE', module_label: 'GeoNature' }];
  if (['reader', 'contributor'].includes(profile)) {
    modules.push({
      id_module: 99,
      module_code: 'INDIVIDUALS',
      module_label: 'Individus',
      module_url: 'individuals',
      module_path: 'individuals',
      ng_module: 'individuals',
      active_frontend: true,
      module_objects: { INDIVIDUALS: { cruved: { R: 1, C: profile === 'reader' ? 0 : 1 } } },
    });
  }
  stubApi('GET', '/gn_commons/modules', modules).as('mockModules');
  stubApi('GET', listPath, {
    items: [{ id_individual: 1, individual_name: readerName, active: true }],
    total: 1,
    page: 1,
    pages: 1,
  }).as('mockIndividuals');
  stubApi('GET', `${listPath}/geometry`, emptyMap);
  stubApi('GET', '/nomenclatures/nomenclature/SEXE', { values: [sex] });
  cy.intercept(
    {
      method: 'GET',
      pathname: mockPath('/nomenclatures/nomenclatures'),
      query: { code_type: 'TYPE_MEDIA' },
    },
    [{ mnemonique: 'TYPE_MEDIA', values: [] }]
  );
  stubApi('GET', '/taxhub/api/taxref/allnamebylist', [taxon]).as('mockTaxon');
  stubApi('GET', '/gn_commons/additional_fields', []);
  stubApi('GET', '/gn_commons/get_id_table_location/gn_monitoring.t_individuals', 1);
});
