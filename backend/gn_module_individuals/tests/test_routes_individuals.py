import pytest
from flask import url_for

from pypnusershub.tests.utils import set_logged_user


@pytest.mark.usefixtures("client_class", "temporary_transaction")
class TestListIndividuals:
    def test_unauthenticated_returns_401(self):
        r = self.client.get(url_for("individuals.list_individuals"))
        assert r.status_code == 401

    def test_forbidden_without_rights(self, users):
        set_logged_user(self.client, users["noright_user"])
        r = self.client.get(url_for("individuals.list_individuals"))
        assert r.status_code == 403

    def test_returns_paginated_payload(self, users, individuals):
        set_logged_user(self.client, users["admin_user"])
        r = self.client.get(url_for("individuals.list_individuals", page=1, per_page=2))
        assert r.status_code == 200
        payload = r.get_json()
        for key in ("items", "page", "per_page", "total", "pages", "has_next", "has_prev"):
            assert key in payload
        assert len(payload["items"]) <= 2

    def test_filter_active_true(self, users, individuals):
        set_logged_user(self.client, users["admin_user"])
        r = self.client.get(url_for("individuals.list_individuals", active="true"))
        assert r.status_code == 200
        assert all(item["active"] is True for item in r.get_json()["items"])

    def test_scope_restricts_to_own_data(self, users, individuals):
        set_logged_user(self.client, users["self_user"])
        r = self.client.get(url_for("individuals.list_individuals"))
        assert r.status_code == 200
        items = r.get_json()["items"]
        assert items
        assert all(item["id_digitiser"] == users["self_user"].id_role for item in items)


@pytest.mark.usefixtures("client_class", "temporary_transaction")
class TestIndividualsMap:
    def test_unauthenticated_returns_401(self):
        r = self.client.get(url_for("individuals.individuals_map"))
        assert r.status_code == 401

    def test_forbidden_without_rights(self, users):
        set_logged_user(self.client, users["noright_user"])
        r = self.client.get(url_for("individuals.individuals_map"))
        assert r.status_code == 403

    def test_returns_geojson_feature_collection(self, users, individuals):
        set_logged_user(self.client, users["admin_user"])
        r = self.client.get(url_for("individuals.individuals_map"))
        assert r.status_code == 200
        payload = r.get_json()
        assert payload["type"] == "FeatureCollection"
        assert isinstance(payload["features"], list)
        assert payload["features"]
        assert payload["features"][0]["geometry"]["type"] == "Point"

    def test_bbox_filter_uses_temporary_individual_geom(self, users, individuals):
        set_logged_user(self.client, users["admin_user"])
        r = self.client.get(url_for("individuals.individuals_map", bbox="5.0,44.0,8.0,47.0"))
        assert r.status_code == 200
        assert r.get_json()["features"]


@pytest.mark.usefixtures("client_class", "temporary_transaction")
class TestIndividualPage:
    def test_unauthenticated_returns_401(self, individual):
        r = self.client.get(
            url_for("individuals.individual_page", id_individual=individual.id_individual)
        )
        assert r.status_code == 401

    def test_returns_page_for_visible_individual(self, users, individuals):
        set_logged_user(self.client, users["admin_user"])
        r = self.client.get(
            url_for(
                "individuals.individual_page",
                id_individual=individuals[0].id_individual,
                per_page=1,
            )
        )
        assert r.status_code == 200
        payload = r.get_json()
        assert payload["id_individual"] == individuals[0].id_individual
        assert payload["rank"] >= 1
        assert payload["page"] >= 1
        assert payload["per_page"] == 1

    def test_returns_404_for_filtered_out_individual(self, users, individuals):
        set_logged_user(self.client, users["admin_user"])
        inactive = individuals[1]
        r = self.client.get(
            url_for(
                "individuals.individual_page",
                id_individual=inactive.id_individual,
                active="true",
            )
        )
        assert r.status_code == 404
