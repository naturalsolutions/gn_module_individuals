from .devices import TrackingDevices
from .deployments import IndividualDeployments
from .individuals import register_individual_extensions

register_individual_extensions()
IndividualDeployments.register_individual_backref()

# __all__ = [
#     "TrackingDevices",
#     "IndividualDeployments",
# ]
