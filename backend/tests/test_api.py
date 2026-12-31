from __future__ import annotations

import pathlib

import pytest

BASE = pathlib.Path(__file__).resolve().parent.parent
IMAGE = BASE.parent / "backend" / "seed_assets" / "images" / "interior1.jpg"
GLB = BASE.parent / "backend" / "seed_assets" / "models" / "e3d_two_bed.glb"
METADATA = '{"label":"Two-bedroom demo","rooms":[{"id":"living","name":"Dnevna soba","type":"living","floor":0,"area":30,"width":5,"depth":6}],"cameras":[{"id":"c1","room":"living","position":[0,1.5,0],"target":[1,1,1]}]}'

PROPERTY_PAYLOAD = {
    "title": "Testni dvobanac",
    "description": "Opis testnog stana koji je dovoljno dug da prođe validaciju i dashboard CRUD tokom testova.",
    "property_type": "apartment",
    "transaction_type": "sale",
    "price": 250000,
    "currency": "BAM",
    "area_m2": 70,
    "bedrooms": 2,
    "bathrooms": 1.5,
    "floors_total": 4,
    "floor_level": 2,
    "year_built": 2019,
    "heating": "gas",
    "furnished": True,
    "parking": True,
    "elevator": True,
    "balcony": True,
    "terrace": False,
    "new_construction": False,
    "address_line": "Test adresa 1",
    "location_id": 1,
    "latitude": 43.86,
    "longitude": 18.41,
    "coordinates_approximate": True,
    "amenity_keys": ["parking", "elevator", "balcony", "furnished"],
}


def _h(headers, key="buyer"):
    return headers[key]


def test_health_and_meta(client):
    assert client.get("/health").json()["status"] == "ok"
    config = client.get("/meta/config").json()
    assert config["primary_currency"] == "BAM"
    assert config["registration_enabled"] is True


def test_list_and_filters(client):
    page = client.get("/properties?page_size=3").json()
    assert page["total"] >= 30
    assert len(page["items"]) == 3
    assert page["pages"] >= 1

    assert client.get("/properties?city=Mostar").json()["total"] >= 1
    assert client.get("/properties?property_types=house").json()["total"] >= 2
    assert client.get("/properties?transaction_types=rent").json()["total"] >= 5
    assert client.get("/properties?min_price=400000&max_price=600000").json()["total"] >= 2
    assert client.get("/properties?min_bedrooms=3").json()["total"] >= 3
    assert client.get("/properties?has_3d=true").json()["total"] >= 4
    assert client.get("/properties?parking=true&elevator=true").json()["total"] >= 3
    assert client.get("/properties?furnished=true").json()["total"] >= 5
    assert client.get("/properties?sort=price_asc").json()["items"][0]["price"] <= client.get("/properties?sort=price_desc").json()["items"][0]["price"]
    assert client.get("/properties?page=2&page_size=10").json()["items"]

    bounds = client.get("/properties?sw_lat=43.8&sw_lng=18.3&ne_lat=43.9&ne_lng=18.5&with_coordinates=true").json()
    assert bounds["total"] >= 5
    assert all(item["latitude"] is not None for item in bounds["items"])


def test_detail_rooms_and_media(client):
    detail = client.get("/properties/by-reference/E3D-2026-0006")
    assert detail.status_code == 200
    body = detail.json()
    assert body["has_3d"] is True
    assert len(body["rooms"]) >= 5
    assert body["assets"][0]["kind"] == "model"
    assert body["assets"][0]["metadata"]["rooms"]
    assert client.get(body["images"][0]["url"]).status_code == 200
    assert client.get(body["assets"][0]["url"]).status_code == 200


def test_auth_and_phone_validation(client):
    assert client.post("/auth/login", json={"email": "buyer@estate3d.com", "password": "wrong"}).status_code == 401
    response = client.post(
        "/auth/register",
        json={"email": "invalid.phone@example.com", "password": "Password123!", "full_name": "Test", "phone": "123"},
    )
    assert response.status_code == 422
    response = client.post(
        "/auth/register",
        json={"email": "valid.phone@example.com", "password": "Password123!", "full_name": "Test Korisnik", "phone": "+387 61 123 4567"},
    )
    assert response.status_code == 201
    token = response.json()["access_token"]
    assert token
    assert client.get("/auth/me", headers={"Authorization": f"Bearer {token}"}).status_code == 200
    duplicate = client.post(
        "/auth/register",
        json={"email": "valid.phone@example.com", "password": "Password123!", "full_name": "Test Korisnik"},
    )
    assert duplicate.status_code == 409


def test_favorites_and_comparisons(client, headers):
    assert client.post("/favorites/1", headers=_h(headers)).status_code == 200
    favorites = client.get("/favorites", headers=_h(headers)).json()
    assert favorites["total"] >= 1
    assert any(item["id"] == 1 for item in favorites["items"])

    created = client.post("/comparisons", headers=_h(headers), json={"name": "Compare", "property_ids": [1, 6]})
    assert created.status_code == 201
    comparison_id = created.json()["id"]
    assert len(created.json()["properties"]) == 2

    too_many = client.post("/comparisons", headers=_h(headers), json={"property_ids": [1, 2, 3, 4, 5]})
    assert too_many.status_code == 422

    assert client.delete(f"/comparisons/{comparison_id}", headers=_h(headers)).status_code == 200
    assert client.delete("/favorites/1", headers=_h(headers)).status_code == 200


def test_inquiry_and_appointment_flow(client, headers):
    honeypot = client.post(
        "/inquiries",
        json={"property_id": 1, "name": "Spam", "email": "spam@example.com", "message": "This is a spam message with enough length.", "website": "http://spam.example"},
    )
    assert honeypot.status_code == 422

    inquiry = client.post(
        "/inquiries",
        json={"property_id": 1, "name": "Test Buyer", "email": "buyer.booking@example.com", "message": "Molio bih informacije i termin za ogled stana."},
        headers=_h(headers, "buyer"),
    )
    assert inquiry.status_code == 201
    inquiry_id = inquiry.json()["id"]

    appointment = client.post(
        "/appointments",
        json={"property_id": 1, "name": "Test Buyer", "email": "buyer.booking@example.com", "preferred_start": "2027-01-20T12:00:00Z"},
    )
    assert appointment.status_code == 201
    appointment_id = appointment.json()["id"]

    past = client.post(
        "/appointments",
        json={"property_id": 1, "name": "Test Buyer", "email": "buyer.booking@example.com", "preferred_start": "2020-01-01T12:00:00Z"},
    )
    assert past.status_code == 422

    owner_response = client.patch(f"/inquiries/{inquiry_id}/response", json={"response_text": "Hvala na interesovanju."}, headers=_h(headers, "owner"))
    assert owner_response.status_code == 200
    assert owner_response.json()["status"] == "responded"

    owner_update = client.patch(f"/appointments/{appointment_id}", json={"status": "confirmed", "viewing_outcome": "interested"}, headers=_h(headers, "owner"))
    assert owner_update.status_code == 200
    assert owner_update.json()["status"] == "confirmed"

    buyer_mine = client.get("/inquiries/mine", headers=_h(headers)).json()
    assert any(item["id"] == inquiry_id for item in buyer_mine)


def test_dashboard_upload_and_approval(client, headers, tmp_path):
    response = client.post("/dashboard/properties", json=PROPERTY_PAYLOAD, headers=_h(headers, "owner"))
    assert response.status_code == 201, response.text
    new_property = response.json()
    assert new_property["status"] == "pending"
    property_id = new_property["id"]

    uploaded = client.post(
        f"/dashboard/properties/{property_id}/images",
        headers=_h(headers, "owner"),
        files={"files": ("test.jpg", IMAGE.read_bytes(), "image/jpeg")},
    )
    assert uploaded.status_code == 200, uploaded.text
    assert uploaded.json()[0]["url"].startswith("/media/images/")

    uploaded_model = client.post(
        f"/dashboard/properties/{property_id}/model",
        headers=_h(headers, "owner"),
        files={"file": ("model.glb", GLB.read_bytes(), "model/gltf-binary")},
        data={"metadata": METADATA},
    )
    assert uploaded_model.status_code == 200, uploaded_model.text
    assert uploaded_model.json()["kind"] == "model"

    assert client.get(f"/dashboard/properties/{property_id}", headers=_h(headers, "owner")).status_code == 200
    assert client.get(f"/properties/{new_property['slug']}", headers=_h(headers, "buyer")).status_code == 404

    assert client.patch(f"/dashboard/properties/{property_id}", json={"price": 260000}, headers=_h(headers, "agency")).status_code == 403
    approved = client.patch(f"/admin/properties/{property_id}", json={"status": "active", "verified": True}, headers=_h(headers, "admin"))
    assert approved.status_code == 200
    assert client.get(f"/properties/{new_property['slug']}", headers=_h(headers, "buyer")).status_code == 200

    assert client.patch(f"/dashboard/properties/{property_id}", json={"status": "active"}, headers=_h(headers, "owner")).status_code == 200
    assert client.delete(f"/dashboard/properties/{property_id}", headers=_h(headers, "owner")).status_code == 200
    assert client.get(f"/properties/{new_property['slug']}", headers=_h(headers, "buyer")).status_code == 404


def test_admin_reports_locations_amenities_settings(client, headers):
    report = client.post(
        "/reports",
        json={
            "property_id": 1,
            "reporter_name": "Test Reporter",
            "reporter_email": "reporter@example.com",
            "reason": "inaccurate",
            "description": "The listing details do not match the property.",
        },
    )
    assert report.status_code == 201
    reports = client.get("/admin/reports", headers=_h(headers, "admin")).json()
    assert any(item["id"] == report.json()["id"] for item in reports)
    resolved = client.patch(
        f"/admin/reports/{report.json()['id']}",
        json={"status": "resolved", "resolution_notes": "Verified with owner."},
        headers=_h(headers, "admin"),
    )
    assert resolved.status_code == 200

    location = client.post(
        "/admin/locations",
        json={"city": "Sarajevo", "municipality": "Sarajevo", "neighborhood": "Testno", "latitude": 43.85, "longitude": 18.4},
        headers=_h(headers, "admin"),
    )
    assert location.status_code == 201
    location_id = location.json()["id"]
    assert client.delete(f"/admin/locations/{location_id}", headers=_h(headers, "admin")).status_code == 200

    amenity = client.post(
        "/admin/amenities",
        json={"key": "test_amenity", "name_bs": "Test", "name_en": "Test amenity", "category": "general"},
        headers=_h(headers, "admin"),
    )
    assert amenity.status_code == 201
    assert client.delete(f"/admin/amenities/{amenity.json()['id']}", headers=_h(headers, "admin")).status_code == 200

    updated = client.patch("/admin/settings/eur_per_bam", json={"value": "0.6"}, headers=_h(headers, "admin"))
    assert updated.status_code == 200
    assert client.get("/meta/config").json()["eur_per_bam"] == 0.6

    assert client.get("/admin/stats", headers=_h(headers, "admin")).status_code == 200
    assert len(client.get("/admin/audit", headers=_h(headers, "admin")).json()) > 10


def test_authorization_and_validation(client, headers):
    assert client.patch("/dashboard/properties/1", json={"price": 1}, headers=_h(headers, "buyer")).status_code == 403
    assert client.delete("/dashboard/properties/6", headers=_h(headers, "buyer")).status_code == 403
    assert client.patch("/admin/properties/1", json={"status": "active"}, headers=_h(headers, "owner")).status_code == 403
    assert client.get("/admin/stats", headers=_h(headers, "owner")).status_code == 403
    assert client.post("/dashboard/properties", json={**PROPERTY_PAYLOAD, "amenity_keys": ["unknown_key"]}, headers=_h(headers, "owner")).status_code == 422
    assert client.post("/dashboard/properties", json={**PROPERTY_PAYLOAD, "location_id": 99999}, headers=_h(headers, "owner")).status_code == 422
    assert client.post("/dashboard/properties/1/images", headers=_h(headers, "owner"), files={"files": ("bad.exe", b"MZ", "application/octet-stream")}).status_code == 415
    assert client.post("/dashboard/properties/1/model", headers=_h(headers, "owner"), files={"file": ("bad.glb", b"NOTGLB", "model/gltf-binary")}).status_code == 422