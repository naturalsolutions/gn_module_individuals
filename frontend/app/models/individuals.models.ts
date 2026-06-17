export interface Taxref {
  cd_nom: number;
  nom_vern?: string;
  nom_valide?: string;
  lb_nom?: string;
}

export interface IndividualDeployment {
  id_tracking_device?: number;
  marking_code?: string;
  install_date?: string;
  removal_date?: string | null;
  nomenclature_deployment_type?: string | null;
  nomenclature_deployment_location?: string | null;
}

export interface Individual {
  id_individual: number;
  individual_name: string;
  cd_nom: number;
  active: boolean;
  id_digitiser: number;
  digitiser_name?: string;
  taxref?: Taxref;
  nom_vern?: string;
  id_nomenclature_sex?: number;
  nomenclature_sex?: any;
  meta_create_date?: string;
  meta_update_date?: string;
  deployments?: IndividualDeployment[];
}

export interface IndividualFeature {
  id: number;
  type: 'Feature';
  geometry: {
    type: string;
    coordinates: [number, number];
  };
  properties: {
    id_individual: number;
    individual_name: string;
    nom_vern?: string;
  };
}

export interface IndividualFeatureCollection {
  type: 'FeatureCollection';
  features: IndividualFeature[];
}

export interface IndividualPageLocation {
  id_individual: number;
  rank: number;
  page: number;
  per_page: number;
}

export const INDIVIDUAL_COLUMNS: Record<keyof Individual, true> = {
  id_individual: true,
  individual_name: true,
  cd_nom: true,
  active: true,
  id_digitiser: true,
  digitiser_name: true,
  taxref: true,
  nom_vern: true,
  id_nomenclature_sex: true,
  nomenclature_sex: true,
  meta_create_date: true,
  meta_update_date: true,
  deployments: true,
};
