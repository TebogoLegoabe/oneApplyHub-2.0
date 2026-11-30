"""Residence pins and addresses: the seed data, and the migration that corrects production."""
import importlib.util
import json
import os
from collections import defaultdict

import pytest

from app.utils.geo import haversine_km

BACKEND = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA_FILE = os.path.join(BACKEND, 'data', 'properties.json')
MIGRATION = os.path.join(BACKEND, 'migrations', 'versions', 'e9f0a1b2c3d4_correct_property_locations.py')
WITS_MAIN = (-26.192082, 28.030373)  # the Great Hall, as in frontend/src/constants/campuses.js


def _migration():
    spec = importlib.util.spec_from_file_location('correct_property_locations', MIGRATION)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


@pytest.fixture(scope='module')
def seed():
    with open(DATA_FILE, encoding='utf-8') as handle:
        return {record['name']: record for record in json.load(handle)}


def _to_wits_main(record):
    return haversine_km(record['latitude'], record['longitude'], *WITS_MAIN)


# ------------------------------------------------------------------- seed data

def test_amani_house_is_49_jorissen_and_further_from_wits_than_56_jorissen(seed):
    amani = seed['Campus Africa - Amani House']
    assert amani['address'].startswith('49 Jorissen Street')
    assert _to_wits_main(seed['South Point - 56 Jorissen']) < _to_wits_main(amani)


def test_residences_at_different_addresses_never_share_a_pin(seed):
    """Street-midpoint pins stacked whole streets on one point (all of Juta Street)."""
    addresses_by_pin = defaultdict(set)
    for record in seed.values():
        if record.get('latitude') is not None:
            addresses_by_pin[(record['latitude'], record['longitude'])].add(record['address'])
    assert {pin: addresses for pin, addresses in addresses_by_pin.items() if len(addresses) > 1} == {}


def test_every_pin_is_in_the_campus_belt(seed):
    for record in seed.values():
        if record.get('latitude') is not None:
            assert -26.215 < record['latitude'] < -26.165, record['name']
            assert 27.99 < record['longitude'] < 28.07, record['name']


def test_every_photo_belongs_to_a_seeded_residence(seed):
    with open(os.path.join(BACKEND, 'data', 'property_images.json'), encoding='utf-8') as handle:
        photos = json.load(handle)
    assert [photo['name'] for photo in photos if photo['name'] not in seed] == []


def test_the_migration_and_the_seed_file_agree(seed):
    for old_name, new_name, _old_address, new_address, latitude, longitude, precision in _migration().CORRECTIONS:
        record = seed[new_name or old_name]
        assert (record['latitude'], record['longitude'], record['geo_precision']) == (latitude, longitude, precision), old_name
        if new_address:
            assert record['address'] == new_address, old_name


# ------------------------------------------------------------------- migration

def _run_migration(db):
    migration = _migration()
    with db.engine.begin() as connection:
        migration.apply_corrections(connection)
        migration.apply_corrections(connection)  # a second run changes nothing
    db.session.expire_all()


def test_migration_moves_seeded_pins_and_keeps_what_admins_set(db, make_property):
    from app.models import Property

    amani = make_property('Campus Africa - Amani House', latitude=-26.193395, longitude=28.031548, geo_precision='address',
                          address='40 Jorissen Street, Braamfontein, Johannesburg')
    relytant = make_property('South Point - Relytant', latitude=-26.192879, longitude=28.059293, geo_precision='street',
                             address='136 Sivewright, New Doornfontein, Johannesburg')
    skyways = make_property('Student Digz - Skyways')  # no pin yet
    placed = make_property('Thrive Living - Crescent', latitude=-26.1941, longitude=28.0299, geo_precision='exact')
    edited = make_property('South Point - Argon House', latitude=-26.194873, longitude=28.031303, geo_precision='street',
                           address='87 Juta Street, entrance on Melle')

    _run_migration(db)

    amani = db.session.get(Property, amani.id)
    assert amani.address == '49 Jorissen Street, Braamfontein, Johannesburg'
    assert (amani.latitude, amani.longitude, amani.geo_precision) == (-26.192497, 28.035959, 'building')

    relyant = db.session.get(Property, relytant.id)
    assert relyant.name == 'South Point - Relyant'
    assert relyant.address == '136 Sivewright Avenue, New Doornfontein, Johannesburg'

    skyways = db.session.get(Property, skyways.id)
    assert (skyways.latitude, skyways.longitude, skyways.geo_precision) == (-26.193239, 28.04291, 'building')

    # A pin an admin placed stays put.
    placed = db.session.get(Property, placed.id)
    assert (placed.latitude, placed.longitude, placed.geo_precision) == (-26.1941, 28.0299, 'exact')

    # An address an admin edited stays; the seeded pin still moves.
    edited = db.session.get(Property, edited.id)
    assert edited.address == '87 Juta Street, entrance on Melle'
    assert (edited.latitude, edited.longitude) == (-26.1941, 28.0358)


def test_migration_never_creates_a_duplicate_name(db, make_property):
    from app.models import Property

    make_property('South Point - Relytant', latitude=-26.19, longitude=28.05, geo_precision='street')
    make_property('South Point - Relyant', latitude=-26.19, longitude=28.05, geo_precision='street')

    _run_migration(db)

    names = sorted(p.name for p in Property.query.filter(Property.name.like('South Point - Rel%')))
    assert names == ['South Point - Relyant', 'South Point - Relytant']
    assert {(p.latitude, p.longitude) for p in Property.query.filter(Property.name.like('South Point - Rel%'))} == {(-26.1929, 28.0598)}
