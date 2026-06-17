import { Component, OnInit, AfterViewInit, HostListener, OnDestroy } from '@angular/core';
import { Observable, of } from 'rxjs';
import * as L from 'leaflet';

import { MapService } from '@geonature/GN2CommonModule/map/map.service';

import { APIParamsPagination, PaginatedItemCollection, Sort } from '../../models/common.models';
import {
  Individual,
  IndividualFeature,
  IndividualFeatureCollection,
  INDIVIDUAL_COLUMNS,
} from '../../models/individuals.models';
import { IndividualsService } from '../../services/individuals.service';
import { DATA_TABLE_CONFIG, INDIVIDUALS_DEFAULT_SORT } from '../../utils/constants.util';
import { calcContentHeight, calcRowNumber } from '../../utils/functions.utils';

@Component({
  selector: 'gn-individuals-map-list',
  templateUrl: 'map-list.component.html',
  styleUrls: ['map-list.component.scss'],
})
export class MapListComponent implements OnInit, AfterViewInit, OnDestroy {
  public availableColumnsParams: Record<keyof Individual, true> = INDIVIDUAL_COLUMNS;
  public displayedColumnsParams: string[] = [
    'id_individual',
    'individual_name',
    'nom_vern',
    'active',
    'digitiser_name',
  ];
  public dataTable$: Observable<PaginatedItemCollection<Individual>> = new Observable<
    PaginatedItemCollection<Individual>
  >();
  public featureCollection: IndividualFeatureCollection = {
    type: 'FeatureCollection',
    features: [],
  };
  public selectedRows: Individual[] = [];
  public sorts: Sort[] = [INDIVIDUALS_DEFAULT_SORT];
  public idName = 'id_individual';
  public contentHeight: number = calcContentHeight();
  public nbRowsToDisplay: number = DATA_TABLE_CONFIG.PER_PAGE_OPTION;
  public mapReady = false;
  public mapLayerByIndividualId: Record<number, L.Layer> = {};
  private _perPage: number = DATA_TABLE_CONFIG.PER_PAGE_OPTION;
  private _selectedIndividualId: number | null = null;
  private _selectedLayer: L.Layer | null = null;
  private _lastBbox: string | null = null;
  private _mapMoveHandler: (() => void) | null = null;

  constructor(
    private _individualsService: IndividualsService,
    private _mapService: MapService
  ) {}

  ngOnInit(): void {
    this.contentHeight = calcContentHeight();
    this.nbRowsToDisplay = calcRowNumber(this.contentHeight);
    this._perPage = this.nbRowsToDisplay;
    this.loadIndividuals({ page: 1, per_page: this._perPage });
  }

  ngAfterViewInit(): void {
    setTimeout(() => {
      this.mapReady = true;
      this.bindMapMove();
      this.loadMapFeatures();
      this.resizeMap();
    }, 0);
  }

  ngOnDestroy(): void {
    const map = this._mapService.getMap();
    if (map && this._mapMoveHandler) {
      map.off('moveend', this._mapMoveHandler);
    }
  }

  @HostListener('window:resize')
  onResize(): void {
    this.contentHeight = calcContentHeight();
    this.nbRowsToDisplay = calcRowNumber(this.contentHeight);
    this._perPage = this.nbRowsToDisplay;
    this.resizeMap();
  }

  onPage(event: any): void {
    this.loadIndividuals({
      page: Number(event.offset ?? 0) + 1,
      per_page: Number(event.limit ?? this._perPage),
    });
  }

  onSort(event: any): void {
    this.sorts = event.sorts;
    this.loadIndividuals({
      page: 1,
      per_page: this._perPage,
      prop: event.sorts[0].prop,
      dir: event.sorts[0].dir,
    });
  }

  onRowsChange(nbRowsPerPage: number): void {
    if (nbRowsPerPage === this._perPage) {
      return;
    }
    this._perPage = nbRowsPerPage;
    this.loadIndividuals({ page: 1, per_page: this._perPage });
  }

  onTableSelect(event: any): void {
    const selected = event.selected?.[0] as Individual | undefined;
    if (!selected) {
      return;
    }
    this.selectedRows = [selected];
    this._selectedIndividualId = selected.id_individual;
    this.selectMapFeature(selected.id_individual, true);
  }

  onEachFeature(feature: IndividualFeature, layer: L.Layer): void {
    const idIndividual = feature.properties.id_individual;
    this.mapLayerByIndividualId[idIndividual] = layer;
    this.setLayerStyle(layer, idIndividual === this._selectedIndividualId);
    layer.on('click', () => this.onMapFeatureClick(feature, layer));

    if (feature.properties) {
      layer.bindPopup(this.buildPopup(feature));
    }

    if (idIndividual === this._selectedIndividualId) {
      this._selectedLayer = layer;
      this.openLayerPopup(layer);
    }
  }

  private loadIndividuals(params: Partial<APIParamsPagination>): void {
    const queryParams = {
      page: params.page ?? 1,
      per_page: params.per_page ?? this._perPage,
      prop: params.prop ?? this.sorts[0].prop,
      dir: params.dir ?? this.sorts[0].dir,
    };
    this._perPage = queryParams.per_page;
    this.dataTable$ = this._individualsService.getIndividuals(queryParams);
  }

  private loadMapFeatures(): void {
    this._individualsService
      .getIndividualsMap({
        bbox: this.getMapBbox(),
      })
      .subscribe((featureCollection) => {
        this.mapLayerByIndividualId = {};
        this._selectedLayer = null;
        this.featureCollection = featureCollection;
      });
  }

  private onMapFeatureClick(feature: IndividualFeature, layer: L.Layer): void {
    const idIndividual = feature.properties.id_individual;
    this._selectedIndividualId = idIndividual;
    this.highlightLayer(layer);
    this.openLayerPopup(layer);
    this._individualsService
      .getIndividualPage(idIndividual, {
        per_page: this._perPage,
        prop: this.sorts[0].prop,
        dir: this.sorts[0].dir,
      })
      .subscribe((pageLocation) => {
        this._perPage = pageLocation.per_page;
        this._individualsService
          .getIndividuals({
            page: pageLocation.page,
            per_page: pageLocation.per_page,
            prop: this.sorts[0].prop,
            dir: this.sorts[0].dir,
          })
          .subscribe((dataTable) => {
            const selected = dataTable.items.find((row) => row.id_individual === idIndividual);
            this.selectedRows = selected ? [selected] : [];
            this.dataTable$ = of(dataTable);
          });
      });
  }

  private selectMapFeature(idIndividual: number, zoom: boolean): void {
    const layer = this.mapLayerByIndividualId[idIndividual];
    if (!layer) {
      if (zoom) {
        this.focusMissingMapFeature(idIndividual);
      }
      return;
    }
    this._selectedIndividualId = idIndividual;
    this.highlightLayer(layer);
    this.openLayerPopup(layer);
    if (zoom) {
      this.zoomOnLayer(layer);
    }
  }

  private focusMissingMapFeature(idIndividual: number): void {
    this._selectedIndividualId = idIndividual;
    this._individualsService.getIndividualsMap().subscribe((featureCollection) => {
      const selectedFeature = featureCollection.features.find(
        (feature) => feature.properties.id_individual === idIndividual
      );
      if (!selectedFeature) {
        return;
      }

      const [longitude, latitude] = selectedFeature.geometry.coordinates;
      const map = this._mapService.getMap();
      if (map) {
        this._lastBbox = null;
        map.setView(L.latLng(latitude, longitude), Math.max(map.getZoom(), 15));
      }

      this.mapLayerByIndividualId = {};
      this._selectedLayer = null;
      this.featureCollection = featureCollection;
    });
  }

  private highlightLayer(layer: L.Layer): void {
    if (this._selectedLayer) {
      this.setLayerStyle(this._selectedLayer, false);
    }
    this._selectedLayer = layer;
    this.setLayerStyle(layer, true);
    if ((layer as any).bringToFront) {
      (layer as any).bringToFront();
    }
  }

  private openLayerPopup(layer: L.Layer): void {
    if ((layer as any).openPopup) {
      setTimeout(() => (layer as any).openPopup(), 0);
    }
  }

  private setLayerStyle(layer: L.Layer, selected: boolean): void {
    if (!(layer as any).setStyle) {
      return;
    }
    (layer as any).setStyle({
      color: selected ? '#d7191c' : '#2c7bb6',
      fillColor: selected ? '#d7191c' : '#2c7bb6',
      fillOpacity: selected ? 0.9 : 0.55,
      radius: selected ? 8 : 6,
      weight: selected ? 3 : 2,
    });
  }

  private zoomOnLayer(layer: L.Layer): void {
    const map = this._mapService.getMap();
    const featureGroup = new L.FeatureGroup();
    featureGroup.addLayer(layer);
    map.fitBounds(featureGroup.getBounds(), { maxZoom: 15 });
  }

  private bindMapMove(): void {
    const map = this._mapService.getMap();
    if (!map) {
      return;
    }
    this._mapMoveHandler = () => {
      const bbox = this.getMapBbox();
      if (bbox !== this._lastBbox) {
        this._lastBbox = bbox;
        this.loadMapFeatures();
      }
    };
    map.on('moveend', this._mapMoveHandler);
  }

  private getMapBbox(): string | undefined {
    const map = this._mapService.getMap();
    if (!map) {
      return undefined;
    }
    const bounds = map.getBounds();
    return [bounds.getWest(), bounds.getSouth(), bounds.getEast(), bounds.getNorth()]
      .map((value) => value.toFixed(6))
      .join(',');
  }

  private buildPopup(feature: IndividualFeature): HTMLElement {
    const popup = document.createElement('div');
    const title = document.createElement('strong');
    title.innerText = feature.properties.individual_name;
    popup.appendChild(title);

    if (feature.properties.nom_vern) {
      const taxon = document.createElement('div');
      taxon.innerText = feature.properties.nom_vern;
      popup.appendChild(taxon);
    }

    return popup;
  }

  private resizeMap(): void {
    setTimeout(() => {
      const map = this._mapService.getMap();
      if (map) {
        map.invalidateSize();
      }
    }, 10);
  }
}
