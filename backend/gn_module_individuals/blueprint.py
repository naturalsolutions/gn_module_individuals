"""
Définition des routes du module individus
"""

from flask import Blueprint

blueprint = Blueprint("individuals", __name__, cli_group="individuals")

from .errors import IndividualsAPIError, handle_individuals_error  # noqa: F401
blueprint.register_error_handler(IndividualsAPIError, handle_individuals_error)

from .routes import individuals, observations, captures, devices  # noqa: F401
