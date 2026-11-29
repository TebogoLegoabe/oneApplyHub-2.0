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
