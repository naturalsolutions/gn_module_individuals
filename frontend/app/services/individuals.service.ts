import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';

import { ConfigService } from '@geonature/services/config.service';
import { ModuleService } from '@geonature/services/module.service';

import { APIParamsPagination, PaginatedItemCollection } from '../models/common.models';
import {
  Individual,
  IndividualFeatureCollection,
  IndividualPageLocation,
} from '../models/individuals.models';
import { DATA_TABLE_CONFIG, INDIVIDUALS_DEFAULT_SORT } from '../utils/constants.util';

export interface IndividualsListParams extends Partial<APIParamsPagination> {
  active?: boolean | string;
  taxon?: number;
}

export interface IndividualsMapParams {
  bbox?: string;
  active?: boolean | string;
  taxon?: number;
}

@Injectable()
export class IndividualsService {
  private _OBJECT_API: string;

  constructor(
    private _http: HttpClient,
    private _config: ConfigService,
    private _moduleService: ModuleService
  ) {
    this._OBJECT_API = `${this._config.API_ENDPOINT}/${this._moduleService.currentModule.module_url}/individuals`;
  }

  getIndividuals(
    params: IndividualsListParams = {
      page: 1,
      per_page: DATA_TABLE_CONFIG.PER_PAGE_OPTION,
    }
  ): Observable<PaginatedItemCollection<Individual>> {
    const mergedParams: IndividualsListParams = {
      page: 1,
      per_page: DATA_TABLE_CONFIG.PER_PAGE_OPTION,
      prop: INDIVIDUALS_DEFAULT_SORT.prop,
      dir: INDIVIDUALS_DEFAULT_SORT.dir,
      ...params,
    };

    return this._http
      .get<PaginatedItemCollection<Individual>>(this._OBJECT_API, {
        params: this._toHttpParams(mergedParams),
      })
      .pipe(
        map((dataTable) => ({
          ...dataTable,
          items: dataTable.items.map((individual) => ({
            ...individual,
            nom_vern: individual.taxref?.nom_vern || individual.taxref?.nom_valide || '-',
          })),
        }))
      );
  }

  getIndividualsMap(params: IndividualsMapParams = {}): Observable<IndividualFeatureCollection> {
    return this._http.get<IndividualFeatureCollection>(`${this._OBJECT_API}/map`, {
      params: this._toHttpParams(params),
    });
  }

  getIndividualPage(
    idIndividual: number,
    params: IndividualsListParams = {}
  ): Observable<IndividualPageLocation> {
    return this._http.get<IndividualPageLocation>(`${this._OBJECT_API}/${idIndividual}/page`, {
      params: this._toHttpParams(params),
    });
  }

  private _toHttpParams(params: object): HttpParams {
    let httpParams = new HttpParams();
    Object.keys(params).forEach((key) => {
      const value = params[key as keyof typeof params];
      if (value !== undefined && value !== null && value !== '') {
        httpParams = httpParams.set(key, String(value));
      }
    });
    return httpParams;
  }
}
