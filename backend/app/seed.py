from __future__ import annotations

import json
import shutil
import uuid
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

from PIL import Image
from sqlalchemy import select

from app.config import settings
from app.db import Base, SessionLocal, engine, init_db
from app.models import (
    Agency,
    AgencyAgent,
    Amenity,
    Appointment,
    AppointmentStatus,
    AssetKind,
    Development,
    DevelopmentStatus,
    Favorite,
    Inquiry,
    InquiryStatus,
    ListingStatus,
    Location,
    ModerationAction,
    ModerationRecord,
    PlatformSetting,
    Property,
    PropertyAmenity,
    PropertyAsset,
    PropertyImage,
    PropertyType,
    PropertyView,
    Room,
    RoomType,
    TransactionType,
    Unit,
    UnitStatus,
    User,
    UserRole,
)
from app.security import hash_password
from app.utils import utcnow

BASE_DIR = Path(__file__).resolve().parent.parent
SEED_IMAGES = BASE_DIR / "seed_assets" / "images"
SEED_MODELS = BASE_DIR / "seed_assets" / "models"
MEDIA_IMAGES = settings.media_dir / "images"
MEDIA_ASSETS = settings.media_dir / "assets"

ADMIN_EMAIL = "admin@estate3d.com"
OWNER_EMAIL = "owner@estate3d.com"
AGENCY_EMAIL = "agency@estate3d.com"
AGENT_EMAIL = "agent@estate3d.com"
BUYER_EMAIL = "buyer@estate3d.com"
OWNER2_EMAIL = "owner2@estate3d.com"
DEMO_PASSWORD = "Demo1234!"
ADMIN_PASSWORD = "Admin1234!"

AMENITIES = {
    "parking": ("Parkerijsko mjesto", "Parking", "Parking"),
    "garage": ("Garaža", "Garage", "Garage"),
    "elevator": ("Lift", "Elevator", "Elevator"),
    "balcony": ("Balkon", "Balcony", "Balkon"),
    "terrace": ("Terasa", "Terrace", "Terasa"),
    "furnished": ("Uprosta", "Furnished", "Furnished"),
    "air_conditioning": ("Klima", "Air conditioning", "Klima"),
    "heating_central": ("Centralno grijanje", "Central heating", "Centralno grijanje"),
    "security_gate": ("Vrata bezbednosti", "Security gate", "Vrata bezbednosti"),
    "storage_room": ("Spremni prostor", "Storage room", "Spremni prostor"),
    "yard": ("Napoj", "Yard", "Napoj"),
    "pool": ("Bazen", "Pool", "Bazen"),
    "sauna": ("Sauna", "Sauna", "Sauna"),
    "wifi": ("Wi-Fi", "Wi-Fi", "Wi-Fi"),
    "smart_home": ("Pametni dom", "Smart home", "Pametni dom"),
    "kitchen_oven": ("Kuhinjski aparati", "Kitchen appliances", "Kuhinjski aparati"),
    "laundry": ("Perilica", "Laundry", "Perilica"),
    "dishwasher": ("Umorač", "Dishwasher", "Umorač"),
    "window_blinds": ("Žalse", "Window blinds", "Žalse"),
    "accessible_entrance": ("Pristupačna ulica", "Accessible entrance", "Pristupačna ulica"),
    "new_building": ("Nova zgrada", "New building", "Nova zgrada"),
    "view": ("Pogled", "View", "Pogled"),
    "quiet_area": ("Tiha zona", "Quiet area", "Tiha zona"),
    "pet_friendly": ("Za psy", "Pet friendly", "Za psy"),
}

LOCATIONS = [
    ("Sarajevo", "Sarajevo", "Centar"),
    ("Sarajevo", "Sarajevo", "Vekilagića"),
    ("Sarajevo", "Sarajevo", "Bistrik"),
    ("Sarajevo", "Ilijaš", "Donja Ilijaš"),
    ("Sarajevo", "Hadžići", "Hadžići"),
    ("Banja Luka", "Banja Luka", "Centar"),
    ("Banja Luka", "Banja Luka", "Gradska čaršija"),
    ("Banja Luka", "Banja Luka", "Krupača"),
    ("Banja Luka", "Kotorac", "Kotorac"),
    ("Mostar", "Mostar", "Centar"),
    ("Mostar", "Mostar", "Blagijevi"),
    ("Mostar", "Mostar", "Šeher-Ćehaja"),
    ("Mostar", "Jablanica", "Jablanica"),
    ("Tuzla", "Tuzla", "Centar"),
    ("Tuzla", "Tuzla", "Dolac"),
    ("Tuzla", "Tuzla", "Gornja Tuzla"),
    ("Tuzla", "Gračanica", "Gračanica"),
    ("Zenica", "Zenica", "Centar"),
    ("Zenica", "Zenica", "Doljaci"),
    ("Zenica", "Visoko", "Visoko"),
    ("Bihać", "Bihać", "Centar"),
    ("Bihać", "Bihać", "Borići"),
    ("Bihać", "Cazin", "Cazin"),
    ("Travnik", "Travnik", "Centar"),
    ("Travnik", "Travnik", "Bilalovac"),
    ("Vitez", "Vitez", "Centar"),
    ("Vitez", "Vitez", "Donja Mitrovića"),
    ("Visoko", "Visoko", "Centar"),
    ("Visoko", "Visoko", "Ripska"),
    ("Doboj", "Doboj", "Centar"),
    ("Doboj", "Doboj", "Herzogovački bulj"),
    ("Brčko", "Brčko", "Centar"),
    ("Brčko", "Brčko", "Divoševo"),
]

PROPERTY_DATA = [
    dict(reference="E3D-2026-0001", title="Dvosoban stan u starom dijelu Sarajeva", city="Sarajevo", neighborhood="Centar",
         type=PropertyType.apartment, tx=TransactionType.sale, price=249000, area=78, beds=2, baths=1.5, floor=2, floors_total=4,
         year=2015, heating="gas", address="Mula Mustafe Bašeskije 12", images=["interior1", "interior2"], owner="owner",
         amenities=["parking", "elevator", "balcony", "furnished", "wifi"], verified=True),
    dict(reference="E3D-2026-0002", title="Studio sa balkonom u Centru", city="Sarajevo", neighborhood="Vekilagića",
         type=PropertyType.apartment, tx=TransactionType.rent, price=650, area=42, beds=1, baths=1, floor=1, floors_total=3,
         year=2018, heating="electric", address="Vekilagića 4", images=["interior3", "interior4"], owner="agency",
         amenities=["elevator", "furnished", "wifi"], status="pending"),
    dict(reference="E3D-2026-0003", title="Glavniji dvobanac sa pogledom na grad", city="Sarajevo", neighborhood="Bistrik",
         type=PropertyType.apartment, tx=TransactionType.sale, price=329000, area=92, beds=3, baths=2, floor=3, floors_total=5,
         year=2010, heating="gas", address="Bistrik 28", images=["interior1", "interior2"], owner="owner2",
         amenities=["parking", "elevator", "balcony", "terrace", "furnished", "security_gate", "wifi"], verified=True),
    dict(reference="E3D-2026-0004", title="Kuća za odmor u Hadžići", city="Sarajevo", neighborhood="Hadžići",
         type=PropertyType.house, tx=TransactionType.sale, price=395000, area=185, beds=3, baths=2, floor=0, floors_total=1,
         year=1998, heating="wood", address="Hadžići 7", images=["house1", "house2"], owner="owner",
         amenities=["yard", "parking", "garage", "heating_central", "wifi"]),
    dict(reference="E3D-2026-0005", title="Studio u renoviranom zgradi", city="Banja Luka", neighborhood="Centar",
         type=PropertyType.apartment, tx=TransactionType.rent, price=590, area=38, beds=1, baths=1, floor=1, floors_total=4,
         year=2022, heating="heat_pump", address="Kovačeva 3", images=["interior3", "interior4"], owner="agency",
         amenities=["elevator", "furnished", "wifi", "air_conditioning"], model="studio"),
    dict(reference="E3D-2026-0006", title="Dvosoban stan u Gradiškoj", city="Banja Luka", neighborhood="Gradska čaršija",
         type=PropertyType.apartment, tx=TransactionType.sale, price=249000, area=74, beds=2, baths=1, floor=2, floors_total=4,
         year=2016, heating="gas", address="Gradska 15", images=["interior1", "interior2"], owner="agency",
         amenities=["parking", "elevator", "balcony", "furnished", "wifi"], model="two_bed", verified=True),
    dict(reference="E3D-2026-0007", title="Vila sa dvoračem u Gračanici", city="Banja Luka", neighborhood="Kotorac",
         type=PropertyType.villa, tx=TransactionType.sale, price=650000, area=320, beds=4, baths=3, floor=0, floors_total=2,
         year=2005, heating="electric", address="Kotorac 2", images=["house1", "house2"], owner="owner2",
         amenities=["yard", "pool", "garage", "heating_central", "wifi", "sauna"], verified=True),
    dict(reference="E3D-2026-0008", title="Poslovni prostor u Centru", city="Banja Luka", neighborhood="Centar",
         type=PropertyType.commercial, tx=TransactionType.rent, price=1200, area=95, beds=0, baths=0, floor=1, floors_total=2,
         year=2011, heating="electric", address="Trg radiotelefonije 5", images=["interior3", "interior4"], owner="agency",
         amenities=["parking", "security_gate", "wifi", "storage_room"]),
    dict(reference="E3D-2026-0009", title="Dvosoban stan u Stari gradu", city="Mostar", neighborhood="Centar",
         type=PropertyType.apartment, tx=TransactionType.sale, price=229000, area=70, beds=2, baths=1, floor=1, floors_total=3,
         year=2009, heating="gas", address="Stari grad 9", images=["interior2", "interior3"], owner="owner",
         amenities=["elevator", "balcony", "furnished", "wifi"]),
    dict(reference="E3D-2026-0010", title="Kuća na Blagijevom", city="Mostar", neighborhood="Blagijevi",
         type=PropertyType.house, tx=TransactionType.sale, price=315000, area=160, beds=3, baths=2, floor=0, floors_total=1,
         year=2012, heating="electric", address="Blagijevi 4", images=["house1", "house2"], owner="agency",
         amenities=["yard", "parking", "heating_central", "wifi", "storage_room"]),
    dict(reference="E3D-2026-0011", title="Studio u Blagijevom", city="Mostar", neighborhood="Blagijevi",
         type=PropertyType.apartment, tx=TransactionType.rent, price=450, area=35, beds=1, baths=1, floor=2, floors_total=3,
         year=2020, heating="heat_pump", address="Blagijevi 11", images=["interior4", "interior1"], owner="agency",
         amenities=["elevator", "furnished", "wifi", "air_conditioning"], model="studio"),
    dict(reference="E3D-2026-0012", title="Triosoban stan s pogledom na trenjenje", city="Sarajevo", neighborhood="Centar",
         type=PropertyType.apartment, tx=TransactionType.sale, price=410000, area=118, beds=3, baths=2, floor=4, floors_total=6,
         year=2021, heating="heat_pump", address="Kundurdžiluk 18", images=["interior1", "interior2", "interior3"],
         owner="owner2", amenities=["parking", "elevator", "balcony", "terrace", "furnished", "security_gate", "wifi", "air_conditioning"],
         model="three_bed", verified=True),
    dict(reference="E3D-2026-0013", title="Dvosoban stan u Banjani", city="Tuzla", neighborhood="Dolac",
         type=PropertyType.apartment, tx=TransactionType.rent, price=600, area=68, beds=2, baths=1, floor=3, floors_total=4,
         year=2017, heating="gas", address="Banjani 6", images=["interior3", "interior4"], owner="agency",
         amenities=["elevator", "furnished", "wifi", "parking"]),
    dict(reference="E3D-2026-0014", title="Kuća za držanje u Gračanici", city="Tuzla", neighborhood="Gračanica",
         type=PropertyType.house, tx=TransactionType.sale, price=285000, area=145, beds=3, baths=2, floor=0, floors_total=1,
         year=2008, heating="electric", address="Gračanica 3", images=["house2", "house1"], owner="owner",
         amenities=["yard", "garage", "heating_central", "wifi"]),
    dict(reference="E3D-2026-0015", title="Dvosoban stan u Centru", city="Zenica", neighborhood="Centar",
         type=PropertyType.apartment, tx=TransactionType.sale, price=199000, area=80, beds=2, baths=1, floor=2, floors_total=3,
         year=2014, heating="gas", address="Alija Izetbegovića 8", images=["interior2", "interior4"], owner="agency",
         amenities=["elevator", "balcony", "furnished", "wifi"]),
    dict(reference="E3D-2026-0016", title="Studio u Centru", city="Zenica", neighborhood="Doljaci",
         type=PropertyType.apartment, tx=TransactionType.rent, price=420, area=36, beds=1, baths=1, floor=1, floors_total=3,
         year=2019, heating="electric", address="Doljaci 1", images=["interior4", "interior1"], owner="owner",
         amenities=["furnished", "wifi", "air_conditioning"]),
    dict(reference="E3D-2026-0017", title="Vila u Borićima", city="Bihać", neighborhood="Borići",
         type=PropertyType.villa, tx=TransactionType.sale, price=580000, area=290, beds=4, baths=3, floor=0, floors_total=2,
         year=2016, heating="heat_pump", address="Borići 12", images=["house1", "house2"], owner="owner2",
         amenities=["yard", "pool", "garage", "heating_central", "wifi", "sauna"], verified=True),
    dict(reference="E3D-2026-0018", title="Dvosoban stan u Centru", city="Bihać", neighborhood="Centar",
         type=PropertyType.apartment, tx=TransactionType.sale, price=210000, area=72, beds=2, baths=1, floor=2, floors_total=3,
         year=2012, heating="gas", address="Trg Nikule Papušića 5", images=["interior3", "interior2"], owner="agency",
         amenities=["elevator", "balcony", "furnished", "wifi"]),
    dict(reference="E3D-2026-0019", title="Kuća u Travniku", city="Travnik", neighborhood="Centar",
         type=PropertyType.house, tx=TransactionType.sale, price=265000, area=150, beds=3, baths=2, floor=0, floors_total=1,
         year=2010, heating="electric", address="Trg liberata 3", images=["house1", "house2"], owner="owner",
         amenities=["yard", "parking", "heating_central", "wifi"]),
    dict(reference="E3D-2026-0020", title="Dvosoban stan u Visokom", city="Visoko", neighborhood="Centar",
         type=PropertyType.apartment, tx=TransactionType.sale, price=185000, area=65, beds=2, baths=1, floor=1, floors_total=3,
         year=2013, heating="gas", address="Trg Nikole Puškina 7", images=["interior4", "interior3"], owner="agency",
         amenities=["elevator", "balcony", "wifi"]),
    dict(reference="E3D-2026-0021", title="Garsonjera u Vitezu", city="Vitez", neighborhood="Centar",
         type=PropertyType.apartment, tx=TransactionType.rent, price=320, area=28, beds=1, baths=0, floor=1, floors_total=2,
         year=2018, heating="electric", address="Trg oslobođenja 2", images=["interior1", "interior4"], owner="owner",
         amenities=["furnished", "wifi", "air_conditioning"]),
    dict(reference="E3D-2026-0022", title="Dvosoban stan u Dobouju", city="Doboj", neighborhood="Centar",
         type=PropertyType.apartment, tx=TransactionType.sale, price=175000, area=66, beds=2, baths=1, floor=2, floors_total=3,
         year=2011, heating="gas", address="Trg oslobođenja 4", images=["interior2", "interior4"], owner="agency",
         amenities=["elevator", "balcony", "furnished", "wifi"]),
    dict(reference="E3D-2026-0023", title="Stan u Centru Brčka", city="Brčko", neighborhood="Centar",
         type=PropertyType.apartment, tx=TransactionType.sale, price=165000, area=60, beds=2, baths=1, floor=2, floors_total=2,
         year=2015, heating="electric", address="Trg Svete Ćirile 1", images=["interior3", "interior1"], owner="owner",
         amenities=["elevator", "balcony", "furnished", "wifi"]),
    dict(reference="E3D-2026-0024", title="Glavnji dvobanac u Sarajevu", city="Sarajevo", neighborhood="Centar",
         type=PropertyType.apartment, tx=TransactionType.sale, price=455000, area=125, beds=3, baths=2, floor=5, floors_total=6,
         year=2022, heating="heat_pump", address="Maršala Tita 19", images=["interior1", "interior2", "interior3"],
         owner="owner2", amenities=["parking", "elevator", "balcony", "terrace", "furnished", "security_gate", "wifi", "air_conditioning"],
         model="three_bed", status="reserved", verified=True),
    dict(reference="E3D-2026-0025", title="Vila sa grebom u Šipahiji", city="Sarajevo", neighborhood="Vekilagića",
         type=PropertyType.villa, tx=TransactionType.sale, price=890000, area=480, beds=5, baths=4, floor=0, floors_total=3,
         year=2019, heating="heat_pump", address="Šipahija 2", images=["house1", "house2"], owner="owner2",
         amenities=["yard", "pool", "garage", "heating_central", "wifi", "sauna", "view"], verified=True),
    dict(reference="E3D-2026-0026", title="Poslovni prostor u Mostaru", city="Mostar", neighborhood="Centar",
         type=PropertyType.commercial, tx=TransactionType.sale, price=145000, area=140, beds=0, baths=0, floor=1, floors_total=2,
         year=2009, heating="electric", address="Rondo 7", images=["interior3", "interior4"], owner="agency",
         amenities=["parking", "security_gate", "wifi", "storage_room"]),
    dict(reference="E3D-2026-0027", title="Dvosoban stan u Dolacima", city="Zenica", neighborhood="Doljaci",
         type=PropertyType.apartment, tx=TransactionType.rent, price=500, area=62, beds=2, baths=1, floor=2, floors_total=3,
         year=2016, heating="gas", address="Doljaci 9", images=["interior4", "interior2"], owner="owner",
         amenities=["elevator", "balcony", "furnished", "wifi"]),
    dict(reference="E3D-2026-0028", title="Kuća za odmor u Oštrelju", city="Bihać", neighborhood="Cazin",
         type=PropertyType.house, tx=TransactionType.sale, price=240000, area=120, beds=3, baths=2, floor=0, floors_total=1,
         year=2007, heating="electric", address="Oštrelj 5", images=["house2", "house1"], owner="agency",
         amenities=["yard", "garage", "heating_central", "wifi"]),
    dict(reference="E3D-2026-0029", title="Studio u Travniku", city="Travnik", neighborhood="Centar",
         type=PropertyType.apartment, tx=TransactionType.rent, price=380, area=34, beds=1, baths=1, floor=1, floors_total=2,
         year=2021, heating="heat_pump", address="Trg liberata 8", images=["interior1", "interior4"], owner="owner",
         amenities=["furnished", "wifi", "air_conditioning"]),
    dict(reference="E3D-2026-0030", title="Dvosoban stan u Visokom", city="Visoko", neighborhood="Centar",
         type=PropertyType.apartment, tx=TransactionType.sale, price=179000, area=68, beds=2, baths=1, floor=1, floors_total=3,
         year=2012, heating="gas", address="Bukovanski put 3", images=["interior2", "interior3"], owner="agency",
         amenities=["elevator", "balcony", "wifi"]),
    dict(reference="E3D-2026-0031", title="Garsonjera u Brčkom", city="Brčko", neighborhood="Centar",
         type=PropertyType.apartment, tx=TransactionType.rent, price=290, area=26, beds=1, baths=0, floor=1, floors_total=2,
         year=2020, heating="electric", address="Bulevar zastava 6", images=["interior4", "interior1"], owner="owner",
         amenities=["furnished", "wifi", "air_conditioning"]),
    dict(reference="E3D-2026-0032", title="Vila u Bilalovcu", city="Travnik", neighborhood="Bilalovac",
         type=PropertyType.villa, tx=TransactionType.sale, price=420000, area=240, beds=4, baths=3, floor=0, floors_total=2,
         year=2018, heating="heat_pump", address="Bilalovac 4", images=["house1", "house2"], owner="owner2",
         amenities=["yard", "garage", "heating_central", "wifi", "view"], verified=True),
    dict(reference="E3D-2026-0033", title="Dvosoban stan u Dobouju", city="Doboj", neighborhood="Centar",
         type=PropertyType.apartment, tx=TransactionType.sale, price=168000, area=64, beds=2, baths=1, floor=2, floors_total=3,
         year=2010, heating="electric", address="Bulevar hrvatskih porodica 11", images=["interior3", "interior2"], owner="agency",
         amenities=["elevator", "balcony", "wifi"]),
    dict(reference="E3D-2026-0034", title="Dvosoban stan u Sarajevu", city="Sarajevo", neighborhood="Bistrik",
         type=PropertyType.apartment, tx=TransactionType.sale, price=275000, area=85, beds=2, baths=1, floor=3, floors_total=5,
         year=2016, heating="gas", address="Bistrik 31", images=["interior1", "interior2"], owner="owner",
         amenities=["elevator", "balcony", "furnished", "wifi"], status="unavailable"),
    dict(reference="E3D-2026-0035", title="Dvosoban stan u Banjani", city="Banja Luka", neighborhood="Gradska čaršija",
         type=PropertyType.apartment, tx=TransactionType.rent, price=620, area=76, beds=2, baths=1, floor=3, floors_total=4,
         year=2023, heating="electric", address="Banjani 2", images=["interior2", "interior3"], owner="agency",
         amenities=["elevator", "furnished", "wifi", "air_conditioning"], model="two_bed", status="pending"),
    dict(reference="E3D-2026-0036", title="Garsonjera u Sarajevu", city="Sarajevo", neighborhood="Centar",
         type=PropertyType.apartment, tx=TransactionType.rent, price=350, area=30, beds=1, baths=0, floor=1, floors_total=2,
         year=2022, heating="electric", address="Obilićev venac 6", images=["interior4", "interior1"], owner="owner",
         amenities=["furnished", "wifi", "air_conditioning"]),
    dict(reference="E3D-2026-0037", title="Penthouse luxury sa pogledom na grad", city="Sarajevo", neighborhood="Centar",
         type=PropertyType.luxury, tx=TransactionType.sale, price=1250000, area=210, beds=4, baths=3, floor=12, floors_total=20,
         year=2022, heating="heat_pump", address="Kundurdžiluk 1, et. 12", images=["interior1", "interior2", "interior3"], owner="owner2",
         amenities=["parking", "elevator", "terrace", "furnished", "security_gate", "wifi", "view", "smart_home", "air_conditioning"],
         model="three_bed", verified=True),
    dict(reference="E3D-2026-0038", title="Novi razvoj Vodena ada u Tuzli", city="Tuzla", neighborhood="Dolac",
         type=PropertyType.new_development, tx=TransactionType.sale, price=385000, area=95, beds=3, baths=2, floor=1, floors_total=5,
         year=2026, heating="district", address="Vodena ada 1", images=["house1", "interior1"], owner="agency",
         amenities=["new_building", "elevator", "parking", "balcony", "furnished", "wifi", "security_gate"],
         model="two_bed"),
    dict(reference="E3D-2026-0039", title="Vila luxury u Šeher-Ćehajom", city="Mostar", neighborhood="Šeher-Ćehaja",
         type=PropertyType.luxury, tx=TransactionType.sale, price=890000, area=380, beds=5, baths=4, floor=0, floors_total=2,
         year=2019, heating="heat_pump", address="Šeher-Ćehaja 12", images=["house1", "house2"], owner="owner2",
         amenities=["pool", "garage", "yard", "heating_central", "wifi", "sauna", "view"], verified=True),
    dict(reference="E3D-2026-0040", title="Novi razvoj Gradski korak u Banjoj Luci", city="Banja Luka", neighborhood="Centar",
             type=PropertyType.new_development, tx=TransactionType.sale, price=345000, area=80, beds=2, baths=1, floor=2, floors_total=6,
             year=2026, heating="district", address="Trg grada 3", images=["interior3", "interior4"], owner="agency",
             amenities=["new_building", "elevator", "furnished", "wifi", "parking"],
             model="studio"),
]


def _ensure_dirs() -> None:
    MEDIA_IMAGES.mkdir(parents=True, exist_ok=True)
    MEDIA_ASSETS.mkdir(parents=True, exist_ok=True)


def _copy_image(key: str, index: int) -> str:
    source = SEED_IMAGES / f"{key}.jpg"
    if not source.exists():
        source = SEED_IMAGES / "interior1.jpg"
    target = MEDIA_IMAGES / f"{uuid.uuid4().hex}.jpg"
    shutil.copyfile(source, target)
    try:
        with Image.open(target) as img:
            img.verify()
    except Exception:
        pass
    return target.name


def _copy_model(variant: str) -> tuple[str, dict]:
    glb = SEED_MODELS / f"e3d_{variant}.glb"
    sidecar = SEED_MODELS / f"e3d_{variant}.glb.json"
    if not glb.exists():
        return "", {}
    target = MEDIA_ASSETS / f"{uuid.uuid4().hex}.glb"
    shutil.copyfile(glb, target)
    metadata = json.loads(sidecar.read_text(encoding='utf-8')) if sidecar.exists() else {"rooms": [], "cameras": []}
    return target.name, metadata


def _create_locations(db) -> dict[tuple[str, str], Location]:
    locations: dict[tuple[str, str], Location] = {}
    for city, municipality, neighborhood in LOCATIONS:
        location = Location(
            city=city,
            municipality=municipality,
            neighborhood=neighborhood,
            country="Bosnia and Herzegovina",
            slug=f"{city.lower()}-{municipality.lower()}-{neighborhood.lower()}".replace(" ", "-"),
        )
        db.add(location)
        locations[(city, neighborhood)] = location
    db.flush()
    return locations


def _create_amenities(db) -> dict[str, Amenity]:
    amenities: dict[str, Amenity] = {}
    for key, (name_bs, name_en, name_sr) in AMENITIES.items():
        amenity = Amenity(key=key, name_bs=name_bs, name_en=name_en, name_sr=name_sr, category="property")
        db.add(amenity)
        amenities[key] = amenity
    db.flush()
    return amenities


def _create_users(db) -> dict[str, User]:
    users: dict[str, User] = {}
    specs = [
        ("admin", ADMIN_EMAIL, ADMIN_PASSWORD, "Estate 3D Administrator", UserRole.admin),
        ("owner", OWNER_EMAIL, DEMO_PASSWORD, "Haris Demiral", UserRole.owner),
        ("owner2", OWNER2_EMAIL, DEMO_PASSWORD, "Ajla Softić", UserRole.owner),
        ("agency", AGENCY_EMAIL, DEMO_PASSWORD, "Lejla Begić", UserRole.agency),
        ("agent", AGENT_EMAIL, DEMO_PASSWORD, "Emir Hodžić", UserRole.agency),
        ("buyer", BUYER_EMAIL, DEMO_PASSWORD, "Mehmed Sofić", UserRole.buyer),
    ]
    for key, email, password, name, role in specs:
        user = User(email=email, password_hash=hash_password(password), full_name=name, role=role, is_verified=True, email_verified_at=utcnow())
        db.add(user)
        users[key] = user
    db.flush()

    agency = Agency(
        name="Balkan View Real Estate",
        slug="balkan-view-real-estate",
        description="Agencija za nekretnine u Bosni i Hercegovini. Demonstrativni profil za ESTATE 3D.",
        phone="+387 33 000 000",
        email="agency@estate3d.com",
        address="Trg Oslobođenja 1, Banja Luka",
        primary_color="#9a7b4f",
        user_id=users["agency"].id,
        verified_at=utcnow(),
    )
    db.add(agency)
    db.flush()
    db.add(AgencyAgent(agency_id=agency.id, user_id=users["agency"].id, title="Agency owner"))
    db.add(AgencyAgent(agency_id=agency.id, user_id=users["agent"].id, title="Agent"))
    users["_agency"] = agency
    return users


def _seed_property(db, data: dict, locations, amenities, users, index: int) -> Property:
    location = locations[(data["city"], data["neighborhood"])]
    owner_key = data.get("owner", "owner")
    owner_user = users.get(owner_key) if owner_key in ("owner", "owner2") else None
    agency = users.get("_agency") if owner_key == "agency" else None
    agent_id = None
    if agency and data.get("assign_agent"):
        agent_agent = db.execute(
            select(AgencyAgent).where(AgencyAgent.agency_id == agency.id, AgencyAgent.user_id == users["agent"].id)
        ).scalars().first()
        agent_id = agent_agent.id if agent_agent else None

    property_ = Property(
        reference=data["reference"],
        slug=f"{data['reference'].lower()}-{uuid.uuid4().hex[:6]}",
        title=data["title"],
        description=(
            f"{data['title']} — demonstration listing for {data['city'].lower()}. "
            "This is a fictional property created to demonstrate the ESTATE 3D platform; "
            "it is not a real offering and must not be used for a transaction."
        ),
        property_type=data["type"],
        transaction_type=data["tx"],
        status=ListingStatus(data.get("status", "active")),
        price=float(data["price"]),
        currency="BAM",
        area_m2=float(data["area"]),
        bedrooms=int(data["beds"]),
        bathrooms=float(data["baths"]),
        floors_total=int(data["floors_total"]),
        floor_level=int(data["floor"]),
        year_built=int(data["year"]),
        building_age_years=datetime.now(timezone.utc).year - int(data["year"]),
        heating=data["heating"],
        furnished="furnished" in data.get("amenities", []),
        parking="parking" in data.get("amenities", []),
        elevator="elevator" in data.get("amenities", []),
        balcony="balcony" in data.get("amenities", []),
        terrace="terrace" in data.get("amenities", []),
        new_construction="new_building" in data.get("amenities", []) or data.get("year", 0) >= 2020,
        verified=bool(data.get("verified", False)),
        is_demo=True,
        demo_note="Demonstration listing — fictional property, not a real offer.",
        address_line=data.get("address"),
        location_id=location.id,
        latitude=43.8563 + (index % 5) * 0.01,
        longitude=18.4131 + (index % 3) * 0.01,
        coordinates_approximate=True,
        owner_user_id=owner_user.id if owner_user else None,
        agency_id=agency.id if agency else None,
        agent_id=agent_id,
        view_count=120 + index * 37,
    )
    db.add(property_)
    db.flush()

    image_keys = data.get("images", ["interior1"])
    image_ids = []
    for order, key in enumerate(image_keys):
        filename = _copy_image(key, order)
        image = PropertyImage(
            property_id=property_.id,
            filename=filename,
            original_name=f"{key}.jpg",
            mime_type="image/jpeg",
            size_bytes=(SEED_IMAGES / f"{key}.jpg").stat().st_size if (SEED_IMAGES / f"{key}.jpg").exists() else 0,
            width=None,
            height=None,
            order_index=order,
            is_primary=order == 0,
        )
        db.add(image)
        image_ids.append(image)
    db.flush()

    for amenity_key in data.get("amenities", []):
        amenity = amenities.get(amenity_key)
        if amenity:
            db.add(PropertyAmenity(property_id=property_.id, amenity_id=amenity.id))

    variant = data.get("model")
    if variant:
        filename, metadata = _copy_model(variant)
        if filename:
            asset = PropertyAsset(
                property_id=property_.id,
                kind=AssetKind.model,
                filename=filename,
                original_name=f"e3d_{variant}.glb",
                mime_type="model/gltf-binary",
                size_bytes=(SEED_MODELS / f"e3d_{variant}.glb").stat().st_size,
                checksum_sha256="",
                metadata_json=json.dumps(metadata, ensure_ascii=False),
            )
            db.add(asset)
            db.flush()
            cameras = {camera.get("room"): camera for camera in metadata.get("cameras", [])}
            for room_data in metadata.get("rooms", []):
                camera = cameras.get(room_data["id"], {})
                db.add(
                    Room(
                        property_id=property_.id,
                        asset_id=asset.id,
                        name=room_data["name"],
                        type=RoomType(room_data.get("type", "other")),
                        floor_index=int(room_data.get("floor", 0)),
                        area_m2=float(room_data.get("area", 0)),
                        width_m=float(room_data.get("width", 0)) or None,
                        depth_m=float(room_data.get("depth", 0)) or None,
                        camera_position_json=json.dumps(camera.get("position")) if camera.get("position") else None,
                        camera_target_json=json.dumps(camera.get("target")) if camera.get("target") else None,
                    )
                )

    if property_.verified and property_.status == ListingStatus.active:
        db.add(ModerationRecord(property_id=property_.id, admin_user_id=users["admin"].id, action=ModerationAction.verify, notes="Demo listing verified for demonstration."))
    return property_


def _plan(cells: list[dict]) -> list[dict]:
    return [
        {
            "id": cell["id"],
            "name": cell["name"],
            "type": cell.get("type", "living"),
            "x": float(cell.get("x", 0)),
            "y": float(cell.get("y", 0)),
            "width": float(cell.get("width", 1)),
            "height": float(cell.get("height", 1)),
            "area_m2": float(cell["area"]) if cell.get("area") is not None else None,
        }
        for cell in cells
    ]


def _seed_development(db) -> Development:
    development = Development(
        slug="gradski-korak",
        name="Gradski korak",
        tagline="Pet katova, šest jedinica i novi početak u centru Banja Luke.",
        description=(
            "Gradski korak je demo razvoj u centru Banja Luke: pet katova, šest konfiguracija "
            "stanova i pozorište na koje se može kliknuti po jedinici. Svi podaci su fictivni "
            "i služe za demonstraciju ESTATE 3D platforme."
        ),
        city="Banja Luka",
        municipality="Banja Luka",
        neighborhood="Centar",
        latitude=44.7720,
        longitude=17.1850,
        status=DevelopmentStatus.available,
        launch_date=date(2027, 1, 1),
        hero_image_url=None,
        is_demo=True,
    )
    db.add(development)
    db.flush()

    unit_data = [
        dict(
            unit_number="GG-01", name="Studio GG-01", unit_type="studio", area=42, price=149000,
            beds=1, baths=1, floor=0, status=UnitStatus.available, x=-7.5, z=7.0, width=8.0, depth=5.0,
            features=["Wi-Fi", "Kuhinjski aparati", "Balcon"], description="Studio sa balkonom na prvom katu.",
            floor_plan=_plan([
                {"id": "living", "name": "Dnevna soba", "type": "living", "x": 0, "y": 0, "width": 4, "height": 4, "area": 16},
                {"id": "kitchen", "name": "Kuhinja", "type": "kitchen", "x": 4, "y": 0, "width": 3, "height": 3, "area": 9},
                {"id": "hall", "name": "Hodnik", "type": "hallway", "x": 4, "y": 3, "width": 3, "height": 2, "area": 6},
                {"id": "bath", "name": "Kupatilo", "type": "bathroom", "x": 0, "y": 4, "width": 3, "height": 3, "area": 9},
                {"id": "balcony", "name": "Balkon", "type": "balcony", "x": 7, "y": 0, "width": 2, "height": 3, "area": 6},
            ]),
        ),
        dict(
            unit_number="GG-02", name="1-stoban GG-02", unit_type="apartment", area=58, price=199000,
            beds=1, baths=1, floor=0, status=UnitStatus.available, x=3.5, z=7.0, width=8.0, depth=5.0,
            features=["Lift", "Parking", "Wi-Fi"], description="Jednosoban stan s kuhinjom i kupatilo.",
            floor_plan=_plan([
                {"id": "living", "name": "Dnevna soba", "type": "living", "x": 0, "y": 0, "width": 5, "height": 4, "area": 20},
                {"id": "kitchen", "name": "Kuhinja", "type": "kitchen", "x": 5, "y": 0, "width": 3, "height": 3, "area": 9},
                {"id": "bedroom", "name": "Spavaća soba", "type": "bedroom", "x": 0, "y": 4, "width": 4, "height": 4, "area": 16},
                {"id": "bath", "name": "Kupatilo", "type": "bathroom", "x": 4, "y": 4, "width": 3, "height": 3, "area": 9},
                {"id": "hall", "name": "Hodnik", "type": "hallway", "x": 5, "y": 3, "width": 3, "height": 2, "area": 6},
            ]),
        ),
        dict(
            unit_number="GG-03", name="2-stoban GG-03", unit_type="apartment", area=74, price=279000,
            beds=2, baths=1, floor=1, status=UnitStatus.reserved, x=-7.5, z=7.0, width=8.0, depth=5.0,
            features=["Elevator", "Balcon", "Parking"], description="Dvobanac sa dvije spavaće sobe.",
            floor_plan=_plan([
                {"id": "living", "name": "Dnevna soba", "type": "living", "x": 0, "y": 0, "width": 5, "height": 5, "area": 25},
                {"id": "kitchen", "name": "Kuhinja", "type": "kitchen", "x": 5, "y": 0, "width": 3, "height": 4, "area": 12},
                {"id": "bed1", "name": "Spavaća soba 1", "type": "bedroom", "x": 0, "y": 5, "width": 4, "height": 4, "area": 16},
                {"id": "bed2", "name": "Spavaća soba 2", "type": "bedroom", "x": 4, "y": 5, "width": 4, "height": 4, "area": 16},
                {"id": "bath", "name": "Kupatilo", "type": "bathroom", "x": 8, "y": 0, "width": 2, "height": 4, "area": 8},
                {"id": "hall", "name": "Hodnik", "type": "hallway", "x": 5, "y": 4, "width": 3, "height": 3, "area": 9},
            ]),
        ),
        dict(
            unit_number="GG-04", name="2-stoban GG-04", unit_type="apartment", area=86, price=329000,
            beds=2, baths=2, floor=1, status=UnitStatus.available, x=3.5, z=7.0, width=8.0, depth=5.0,
            features=["Lift", "Balcon", "Furnished"], description="Dvobanac s terasom i modernom opremom.",
            floor_plan=_plan([
                {"id": "living", "name": "Dnevna soba", "type": "living", "x": 0, "y": 0, "width": 6, "height": 5, "area": 30},
                {"id": "kitchen", "name": "Kuhinja", "type": "kitchen", "x": 6, "y": 0, "width": 3, "height": 4, "area": 12},
                {"id": "bed1", "name": "Spavaća soba 1", "type": "bedroom", "x": 0, "y": 5, "width": 5, "height": 4, "area": 20},
                {"id": "bed2", "name": "Spavaća soba 2", "type": "bedroom", "x": 5, "y": 5, "width": 4, "height": 4, "area": 16},
                {"id": "bath", "name": "Kupatilo", "type": "bathroom", "x": 9, "y": 0, "width": 2, "height": 4, "area": 8},
                {"id": "hall", "name": "Hodnik", "type": "hallway", "x": 6, "y": 4, "width": 3, "height": 3, "area": 9},
                {"id": "terrace", "name": "Terasa", "type": "balcony", "x": 9, "y": 4, "width": 2, "height": 3, "area": 6},
            ]),
        ),
        dict(
            unit_number="GG-05", name="3-stoban GG-05", unit_type="apartment", area=112, price=459000,
            beds=3, baths=2, floor=2, status=UnitStatus.sold, x=-7.5, z=7.0, width=8.0, depth=5.0,
            features=["Elevator", "Parking", "Balcon", "Smart home"], description="Triosoban stan sa pogledom na grad.",
            floor_plan=_plan([
                {"id": "living", "name": "Dnevna soba", "type": "living", "x": 0, "y": 0, "width": 6, "height": 6, "area": 36},
                {"id": "kitchen", "name": "Kuhinja", "type": "kitchen", "x": 6, "y": 0, "width": 4, "height": 5, "area": 20},
                {"id": "bed1", "name": "Spavaća soba 1", "type": "bedroom", "x": 0, "y": 6, "width": 5, "height": 4, "area": 20},
                {"id": "bed2", "name": "Spavaća soba 2", "type": "bedroom", "x": 5, "y": 6, "width": 4, "height": 4, "area": 16},
                {"id": "bed3", "name": "Spavaća soba 3", "type": "bedroom", "x": 0, "y": 10, "width": 4, "height": 4, "area": 16},
                {"id": "bath", "name": "Kupatilo", "type": "bathroom", "x": 9, "y": 0, "width": 2, "height": 5, "area": 10},
                {"id": "hall", "name": "Hodnik", "type": "hallway", "x": 6, "y": 5, "width": 4, "height": 4, "area": 16},
            ]),
        ),
        dict(
            unit_number="GG-06", name="3-stoban GG-06", unit_type="apartment", area=128, price=529000,
            beds=3, baths=3, floor=2, status=UnitStatus.available, x=3.5, z=7.0, width=8.0, depth=5.0,
            features=["Elevator", "Parking", "Terasa", "Furnished"], description="Najveći triosoban stan u razvoju.",
            floor_plan=_plan([
                {"id": "living", "name": "Dnevna soba", "type": "living", "x": 0, "y": 0, "width": 7, "height": 6, "area": 42},
                {"id": "kitchen", "name": "Kuhinja", "type": "kitchen", "x": 7, "y": 0, "width": 4, "height": 5, "area": 20},
                {"id": "bed1", "name": "Spavaća soba 1", "type": "bedroom", "x": 0, "y": 6, "width": 6, "height": 5, "area": 30},
                {"id": "bed2", "name": "Spavaća soba 2", "type": "bedroom", "x": 6, "y": 6, "width": 5, "height": 4, "area": 20},
                {"id": "bed3", "name": "Spavaća soba 3", "type": "bedroom", "x": 0, "y": 11, "width": 5, "height": 4, "area": 20},
                {"id": "bath", "name": "Kupatilo", "type": "bathroom", "x": 11, "y": 0, "width": 2, "height": 5, "area": 10},
                {"id": "hall", "name": "Hodnik", "type": "hallway", "x": 7, "y": 5, "width": 4, "height": 4, "area": 16},
                {"id": "terrace", "name": "Terasa", "type": "balcony", "x": 11, "y": 5, "width": 2, "height": 4, "area": 8},
            ]),
        ),
    ]

    for data in unit_data:
        db.add(
            Unit(
                development_id=development.id,
                unit_number=data["unit_number"],
                name=data["name"],
                unit_type=data["unit_type"],
                area_m2=float(data["area"]),
                price_bam=float(data["price"]),
                bedrooms=int(data["beds"]),
                bathrooms=float(data["baths"]),
                floor_level=int(data["floor"]),
                floors_total=5,
                status=data["status"],
                description=data["description"],
                features=list(data["features"]),
                floor_plan=data["floor_plan"],
                x=float(data["x"]),
                y=float(data["floor"]) * 3.2,
                z=float(data["z"]),
                width_m=float(data["width"]),
                depth_m=float(data["depth"]),
                rotation_y=0.0,
                is_demo=True,
            )
        )
    return development


def seed_demo(reset: bool = False) -> None:
    _ensure_dirs()
    if reset:
        # A demo reset is intentionally destructive. Rebuilding from an empty
        # SQLite file avoids orphaned indexes left behind by partial DDL.
        from pathlib import Path

        from sqlalchemy.engine import make_url

        # Release any open SQLite connections so Windows can delete the file.
        try:
            from app.db import engine as _engine
            _engine.dispose()
        except Exception:
            pass

        url = make_url(settings.database_url)
        if url.drivername == "sqlite" and url.database:
            database = Path(url.database)
            for suffix in ("", "-wal", "-shm"):
                Path(f"{database}{suffix}").unlink(missing_ok=True)
    init_db()
    db = SessionLocal()
    try:
        existing = db.execute(select(User).where(User.email == ADMIN_EMAIL)).first()
        if existing and not reset:
            print("Demo data already seeded; skipping (use --reset to rebuild).")
            return
        if reset:
            for folder in (MEDIA_IMAGES, MEDIA_ASSETS):
                for child in folder.iterdir():
                    if child.is_file():
                        child.unlink()

        users = _create_users(db)
        locations = _create_locations(db)
        amenities = _create_amenities(db)
        for index, data in enumerate(PROPERTY_DATA, start=1):
            _seed_property(db, data, locations, amenities, users, index)

        development = _seed_development(db)

        # A few realistic interactions for dashboards and moderation.
        agency_user = users["agency"]
        first_property = db.execute(select(Property).where(Property.reference == "E3D-2026-0001")).scalars().first()
        second_property = db.execute(select(Property).where(Property.reference == "E3D-2026-0006")).scalars().first()
        buyer = users["buyer"]
        if first_property and second_property:
            db.add(Inquiry(property_id=first_property.id, user_id=buyer.id, name="Mehmed Sofić", email=BUYER_EMAIL,
                           phone="+387 61 000 000", message="Zanima me stan mogu li dobiti dodatne detalje i termin za ogled?",
                           preferred_date=datetime.now(timezone.utc).date() + timedelta(days=7), status=InquiryStatus.new))
            db.add(Inquiry(property_id=second_property.id, name="Inquiry from guest", email="guest@example.com",
                           message="Da li je cena još u veljači? Molio bih poziv na ogled.",
                           status=InquiryStatus.responded, response_text="Hvala na interesovanju. Cena je nepromijenjena; mogu organizirati ogled.",
                           responded_by_id=agency_user.id, responded_at=utcnow() - timedelta(days=2)))
            db.add(Appointment(property_id=second_property.id, user_id=buyer.id, name="Mehmed Sofić", email=BUYER_EMAIL,
                              phone="+387 61 000 000", preferred_start=datetime.now(timezone.utc) + timedelta(days=3, hours=12),
                              duration_minutes=45, message="Molim ogled u četvrtak posle podne.",
                              status=AppointmentStatus.pending, assigned_agency_id=users["_agency"].id))
            db.add(Favorite(user_id=buyer.id, property_id=first_property.id))
            db.add(Favorite(user_id=buyer.id, property_id=second_property.id))
            for offset in range(20):
                db.add(PropertyView(property_id=first_property.id, session_id=f"seed-session-{offset}",
                                    created_at=utcnow() - timedelta(days=offset, hours=3)))

        db.add(PlatformSetting(key="eur_per_bam", value="null", description="EUR per BAM rate; null means no rate is configured"))
        db.add(PlatformSetting(key="allow_registration", value="true", description="Allow public registration"))
        db.commit()
        print(
            f"Seeded {len(PROPERTY_DATA)} properties, {len(LOCATIONS)} locations, {len(AMENITIES)} amenities, "
            f"{len(users) - 1} users, 1 agency, 1 development ({len(development.units)} units)."
        )
    finally:
        db.close()


if __name__ == "__main__":
    import sys

    seed_demo(reset="--reset" in sys.argv)