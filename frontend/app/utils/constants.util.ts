export const CONTENT_CONFIG = {
    "MIN_HEIGHT": 350,
}

export const DATA_TABLE_CONFIG = {
    "TABLE_ROW_HEIGHT": 40, // Think to change the list.component.css .ngx-datatable .datatable-header-cell line-height if you change this value
    "PER_PAGE_OPTION": 10,
    "ACTION_COLUMNS_WIDTH": 44,
    "COLUMN_WIDTH": 220,
    "COLUMN_MIN_WIDTH": 160,
    "COLUMN_MAX_WIDTH": 50,
}

export const DEVICE_FORM_CONSTRAINTS = {
    "provider_name": {
        "maxLength": 50,
        "pattern": '^[a-zA-ZÀ-ÖØ-öø-ÿ0-9 _-]*$',
        "help": 'PatternText1'
    },
    "provider_device_id": {
        "maxLength": 50,
        "pattern": '^[a-zA-Z0-9_-]*$',
        "help": 'PatternText2'
    },
    "comment": {
        "maxLength": 255,
        "pattern": '^[^<>]*$', // or /^[a-zA-Z0-9À-ÿ\s.,!?'"()_-]*$/ to test
        "help": 'PatternText3'
    }
}

export const DEVICES_DEFAULT_SORT = { prop: "meta_create_date", dir: "asc" }

export const DEVICES_DEFAULT_DISPLAYED_COLUMNS = [
  "provider_name",
  "provider_device_id",
  "nomenclature_device_type_name",
  "referer_name",
  "last_individual_equipped_name",
  "meta_create_date",
]

export const DEVICES_DEFAULT_DEPLOY_DISPLAYED_COLUMNS = [
  "individual_name",
  "install_date",
  "removal_date",
  "comment",
]

export const INDIVIDUALS_DEFAULT_SORT = { prop: "id_individual", dir: "asc" }
