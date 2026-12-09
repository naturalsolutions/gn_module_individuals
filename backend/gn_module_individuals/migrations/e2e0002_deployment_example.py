"""Prepare the Cypress deployment journey.

Revision ID: e2e0002_deployment_example
"""

from alembic import op
import sqlalchemy as sa

from gn_module_individuals.migrations.e2e0001_individuals_permissions import disposable_connection

revision = "e2e0002_deployment_example"
down_revision = "e2e0001_individuals_permissions"
branch_labels = None
depends_on = None

CONTRIBUTOR = "e2e_individuals_contributor"
DEVICE_CODE = "E2E-GPS-001"
# Scope 1: the contributor's own data. Synthese is read by the individual map.
PERMISSIONS = """((m.module_code = 'INDIVIDUALS' AND o.code_object = 'INDIVIDUALS'
                   AND a.code_action IN ('U', 'D'))
                  OR (m.module_code = 'SYNTHESE' AND o.code_object = 'ALL'
                      AND a.code_action = 'R'))"""


def contributor_id(conn):
    return conn.execute(
        sa.text("SELECT id_role FROM utilisateurs.t_roles WHERE identifiant = :username"),
        {"username": CONTRIBUTOR},
    ).scalar_one()


def upgrade():
    conn = disposable_connection()
    role = contributor_id(conn)
    if conn.execute(
        sa.text(
            "SELECT EXISTS (SELECT 1 FROM gn_individual.t_tracking_devices WHERE code = :code)"
        ),
        {"code": DEVICE_CODE},
    ).scalar_one():
        raise RuntimeError("The Cypress GPS fixture already exists.")

    conn.execute(
        sa.text(
            """INSERT INTO gn_individual.t_tracking_devices
                (id_nomenclature_device_type, provider_name, code, id_digitiser)
                VALUES (ref_nomenclatures.get_id_nomenclature('TYPE_DISPO_SUIVI', '1'),
                        'Cypress', :code, :role)"""
        ),
        {"code": DEVICE_CODE, "role": role},
    )
    # The detail page uses U to enable Add; D is needed only to clean up created test rows.
    conn.execute(
        sa.text(
            f"""INSERT INTO gn_permissions.t_permissions
                (id_role, id_module, id_object, id_action, scope_value)
                SELECT :role, m.id_module, o.id_object, a.id_action, 1
                FROM gn_commons.t_modules m, gn_permissions.t_objects o, gn_permissions.bib_actions a
                WHERE {PERMISSIONS}"""
        ),
        {"role": role},
    )


def downgrade():
    conn = disposable_connection()
    role = contributor_id(conn)
    # A remaining deployment would block removal by FK; do not delete it implicitly.
    conn.execute(
        sa.text(
            """DELETE FROM gn_individual.t_tracking_devices
                WHERE id_digitiser = :role AND provider_name = 'Cypress' AND code = :code"""
        ),
        {"code": DEVICE_CODE, "role": role},
    )
    conn.execute(
        sa.text(
            f"""DELETE FROM gn_permissions.t_permissions p
                USING gn_commons.t_modules m, gn_permissions.t_objects o, gn_permissions.bib_actions a
                WHERE p.id_module = m.id_module AND p.id_object = o.id_object
                  AND p.id_action = a.id_action AND p.id_role = :role AND p.scope_value = 1
                  AND {PERMISSIONS}"""
        ),
        {"role": role},
    )
