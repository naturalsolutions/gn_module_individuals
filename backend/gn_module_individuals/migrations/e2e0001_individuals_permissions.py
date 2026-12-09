"""Install the Cypress permissions examples on a disposable database.

Revision ID: e2e0001_individuals_permissions
"""

from alembic import op
import sqlalchemy as sa

revision = "e2e0001_individuals_permissions"
down_revision = None
branch_labels = ("individuals-e2e-samples",)
depends_on = ("0003_insert_nomenclatures",)

DATABASE = "geonature_individuals_e2e"
# Public test credential, not an application secret. Keep in sync with permissions-data.json.
EXAMPLE_PASSWORD = "individuals-cypress-example-only"
TAXON = 61098
ACCOUNTS = (
    ("e2e_individuals_no_module", None, ()),
    ("e2e_individuals_reader", "Cypress Bouquetin Lecteur", (("R", 1),)),
    ("e2e_individuals_contributor", "Cypress Bouquetin Contributeur", (("R", None), ("C", None))),
)


def disposable_connection():
    if op.get_context().as_sql:
        raise RuntimeError("The Individuals E2E migration requires a live database check.")
    conn = op.get_bind()
    if conn.engine.url.host not in {None, "127.0.0.1", "localhost", "::1"}:
        raise RuntimeError("The Individuals E2E migration requires local PostgreSQL.")
    if conn.execute(sa.text("SELECT current_database()")).scalar_one() != DATABASE:
        raise RuntimeError(f"This migration requires the disposable database {DATABASE}.")
    return conn


def upgrade():
    from pypnusershub.db.models import check_and_encrypt_password

    conn = disposable_connection()

    def execute(query, **params):
        return conn.execute(sa.text(query), params)

    if execute("SELECT EXISTS (SELECT 1 FROM gn_monitoring.t_individuals)").scalar_one():
        raise RuntimeError("Expected a fresh E2E database without individuals.")
    for username, _, _ in ACCOUNTS:
        if execute(
            "SELECT EXISTS (SELECT 1 FROM utilisateurs.t_roles WHERE identifiant = :username)",
            username=username,
        ).scalar_one():
            raise RuntimeError(f"The example account {username} already exists.")

    application = execute(
        "SELECT id_application FROM utilisateurs.t_applications WHERE code_application = 'GN'"
    ).scalar_one()
    profile = execute(
        "SELECT id_profil FROM utilisateurs.t_profils WHERE code_profil = 1"
    ).scalar_one()
    module = execute(
        "SELECT id_module FROM gn_commons.t_modules WHERE module_code = 'INDIVIDUALS'"
    ).scalar_one()
    perm_object = execute(
        "SELECT id_object FROM gn_permissions.t_objects WHERE code_object = 'INDIVIDUALS'"
    ).scalar_one()
    actions = dict(
        execute(
            "SELECT code_action, id_action FROM gn_permissions.bib_actions "
            "WHERE code_action IN ('R', 'C')"
        )
        .tuples()
        .all()
    )

    for username, record, permissions in ACCOUNTS:
        hashed, _ = check_and_encrypt_password(EXAMPLE_PASSWORD, EXAMPLE_PASSWORD)
        role = execute(
            """INSERT INTO utilisateurs.t_roles
                (identifiant, nom_role, prenom_role, groupe, active, pass_plus)
                VALUES (:username, :username, 'Cypress', FALSE, TRUE, :hashed)
                RETURNING id_role""",
            username=username,
            hashed=hashed,
        ).scalar_one()
        # Admission to GeoNature is separate from rights on the Individuals module.
        execute(
            """INSERT INTO utilisateurs.cor_role_app_profil
                (id_role, id_application, id_profil, is_default_group_for_app)
                VALUES (:role, :application, :profile, FALSE)""",
            role=role,
            application=application,
            profile=profile,
        )
        # A NULL scope is unrestricted (effective scope 3).
        for action, scope in permissions:
            execute(
                """INSERT INTO gn_permissions.t_permissions
                    (id_role, id_module, id_object, id_action, scope_value)
                    VALUES (:role, :module, :perm_object, :action, :scope)""",
                role=role,
                module=module,
                perm_object=perm_object,
                action=actions[action],
                scope=scope,
            )
        if record is not None:
            individual = execute(
                """INSERT INTO gn_monitoring.t_individuals
                    (individual_name, cd_nom, active, id_digitiser)
                    VALUES (:record, :taxon, TRUE, :role) RETURNING id_individual""",
                record=record,
                taxon=TAXON,
                role=role,
            ).scalar_one()
            execute(
                """INSERT INTO gn_monitoring.cor_individual_module (id_individual, id_module)
                    VALUES (:individual, :module)""",
                individual=individual,
                module=module,
            )


def downgrade():
    conn = disposable_connection()
    for username, record, _ in ACCOUNTS:
        role = conn.execute(
            sa.text("SELECT id_role FROM utilisateurs.t_roles WHERE identifiant = :username"),
            {"username": username},
        ).scalar_one()
        if record is not None:
            # The module association is removed by ON DELETE CASCADE.
            conn.execute(
                sa.text(
                    "DELETE FROM gn_monitoring.t_individuals "
                    "WHERE id_digitiser = :role AND individual_name = :record AND cd_nom = :taxon"
                ),
                {"role": role, "record": record, "taxon": TAXON},
            )
        for table in ("gn_permissions.t_permissions", "utilisateurs.cor_role_app_profil"):
            conn.execute(sa.text(f"DELETE FROM {table} WHERE id_role = :role"), {"role": role})
        conn.execute(
            sa.text("DELETE FROM utilisateurs.t_roles WHERE id_role = :role"), {"role": role}
        )
