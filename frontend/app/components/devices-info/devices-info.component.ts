import { ViewEncapsulation, Component, OnInit, AfterViewInit } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { Observable, of, forkJoin} from 'rxjs';
import { TranslateService } from '@ngx-translate/core';

import { ConfigService } from '@geonature/services/config.service';

import {
  DATA_TABLE_CONFIG,
  DEVICES_DEFAULT_DEPLOY_DISPLAYED_COLUMNS,
} from '../../utils/constants.util';
import { Device } from '../../models/devices.models';
import { Deployment } from '../../models/deployments.models';
import { Column } from '../../models/common.models';

@Component({
  selector: 'gn-individuals-devices-info',
  templateUrl: 'devices-info.component.html',
  styleUrls: ['devices-info.component.scss'],
  encapsulation: ViewEncapsulation.None,
})
export class DevicesInfoComponent implements OnInit, AfterViewInit {
  public dataTable$: Observable<Device> = new Observable<Device>();
  public deploymentsColumns: Column<Deployment>[] = [];
  public rowHeight: number = DATA_TABLE_CONFIG.TABLE_ROW_HEIGHT;
  public columnWidth: number = DATA_TABLE_CONFIG.COLUMN_WIDTH;
  public columnMinWidth: number = DATA_TABLE_CONFIG.COLUMN_MIN_WIDTH;

  constructor(
    private _config: ConfigService,
    private _route: ActivatedRoute,
    private _translate: TranslateService,
  ) {}

  ngOnInit() : void {
    // First initialisation of the table with the resolver data, to display something while waiting for translations to load and avoid having an empty table at the beginning
    this._route.data.subscribe(({data}) => {
      this.dataTable$ = of(data);

      // If they're deployments to display, create the columns table for ngx-datatable with translated fields
      if (data.deployments.length > 0) {
        const configuredColumns =
          this._config.INDIVIDUALS?.DEVICES?.DEFAULT_DEPLOY_DISPLAYED_COLUMNS ?? [];
        const props = (configuredColumns.length
          ? configuredColumns
          : DEVICES_DEFAULT_DEPLOY_DISPLAYED_COLUMNS) as (keyof Deployment)[];

        forkJoin(
          props.map(
            prop => this._translate.get(`Individuals.DeploymentsFields.${prop}`)
          )
        ).subscribe(translations => {
          this.deploymentsColumns = props.map((prop, name) => ({
            prop: prop,
            name: translations[name],
            width: this.columnWidth,
            minWidth: this.columnMinWidth,
            sortable: false,
          }));
        });
      }

      // Search null values in deployments data and replace them by "-"
      Object.keys(data['deployments']).forEach(dep => {
        console.log('Deployment', data['deployments'][dep]);
        Object.keys(data['deployments'][dep]).forEach(key => {
          if (data['deployments'][dep][key] == null) {
            data['deployments'][dep][key] = '-';
          }
        });
      });
    });
    
  }

  ngAfterViewInit() : void {
  }
}
