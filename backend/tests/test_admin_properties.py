"""Admin property list: paging, search, the missing-pin filter and the count across pages."""


def _seed(make_property):
    for index in range(30):
        make_property(f'Residence {index:02d}', latitude=-26.19, longitude=28.03)
    make_property('Skyways', address='12 Sutherland Avenue, Braamfontein')
    make_property('On Empire')


def test_pages_through_every_property(client, admin_headers, make_property):
    _seed(make_property)
    first = client.get('/api/admin/properties?per_page=25&page=1', headers=admin_headers).json
    second = client.get('/api/admin/properties?per_page=25&page=2', headers=admin_headers).json
    assert (first['total'], first['pages']) == (32, 2)
    assert len(first['properties']) == 25 and len(second['properties']) == 7
    names = {p['name'] for p in first['properties']} | {p['name'] for p in second['properties']}
    assert len(names) == 32  # no property is skipped or shown twice


def test_unmapped_count_covers_every_page(client, admin_headers, make_property):
    _seed(make_property)
    body = client.get('/api/admin/properties?per_page=5&page=1', headers=admin_headers).json
    assert body['unmapped'] == 2


def test_search_and_missing_pin_filters(client, admin_headers, make_property):
    _seed(make_property)
    found = client.get('/api/admin/properties?search=sutherland', headers=admin_headers).json
    assert [p['name'] for p in found['properties']] == ['Skyways']
    missing = client.get('/api/admin/properties?missing_pin=1', headers=admin_headers).json
    assert sorted(p['name'] for p in missing['properties']) == ['On Empire', 'Skyways']
    assert missing['unmapped'] == 2


def test_approximate_pins_are_counted_and_can_be_listed(client, admin_headers, make_property):
    _seed(make_property)
    make_property('Street Pin', latitude=-26.193, longitude=28.034, geo_precision='street')
    body = client.get('/api/admin/properties?approximate_pin=1', headers=admin_headers).json
    assert [p['name'] for p in body['properties']] == ['Street Pin']
    # The count covers the admin's whole scope, whatever filter or page is showing.
    assert client.get('/api/admin/properties?per_page=5', headers=admin_headers).json['approximate'] == 1


def test_admins_mark_a_residence_nsfas_accredited(client, admin_headers, make_property):
    _seed(make_property)
    residence = make_property('Juta House')
    response = client.put(f'/api/admin/properties/{residence.id}', json={'nsfas_accredited': True}, headers=admin_headers)
    assert response.status_code == 200
    assert response.json['property']['nsfas_accredited'] is True
    assert client.get(f'/api/properties/{residence.id}').json['property']['nsfas_accredited'] is True
    # The count covers the admin's whole scope, whatever page is showing.
    assert client.get('/api/admin/properties?per_page=5', headers=admin_headers).json['accredited'] == 1

    # Only a real true/false is accepted: the string "false" must not mark it accredited.
    refused = client.put(f'/api/admin/properties/{residence.id}', json={'nsfas_accredited': 'false', 'name': 'Renamed'}, headers=admin_headers)
    assert refused.status_code == 400
    unchanged = client.get(f'/api/properties/{residence.id}').json['property']
    assert (unchanged['nsfas_accredited'], unchanged['name']) == (True, 'Juta House')

    assert client.put(f'/api/admin/properties/{residence.id}', json={'nsfas_accredited': False}, headers=admin_headers).json['property']['nsfas_accredited'] is False
