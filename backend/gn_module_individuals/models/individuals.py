from apptax.taxonomie.models import Taxref
from geoalchemy2 import Geometry
from geonature.core.gn_monitoring.models import TIndividuals
from geonature.utils.env import DB
from sqlalchemy import func


def _add_mapper_property(name, prop):
    if not hasattr(TIndividuals, name):
        TIndividuals.__mapper__.add_property(name, prop)


def register_individual_extensions():
    _add_mapper_property(
        "taxon",
        DB.relationship(
            Taxref,
            primaryjoin=TIndividuals.cd_nom == Taxref.cd_nom,
            foreign_keys=[TIndividuals.cd_nom],
            lazy="select",
            viewonly=True,
        ),
    )


def temporary_individual_geom_expression():
    # Temporary map geometry until the stable Occtax source is selected.
    return func.ST_SetSRID(
        func.ST_MakePoint(
            6.0 + (func.mod(TIndividuals.id_individual, 1000) * 0.001),
            45.0 + (func.mod(TIndividuals.id_individual, 1000) * 0.001),
        ),
        4326,
        type_=Geometry("POINT", srid=4326),
    )
