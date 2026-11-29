"""Public opportunities list: every page is complete and stable, undated listings come last."""
import json
from datetime import timedelta
from pathlib import Path

from app.models import Opportunity
from app.utils import utcnow


def _add(db, title, deadline=None, status='open', kind='internship'):
    db.session.add(Opportunity(
        title=title, provider='Provider', opportunity_type=kind, application_url='https://example.org/apply',
        deadline=deadline, status=status,
    ))


def test_paging_through_opportunities_returns_each_listing_once(client, db):
    now = utcnow()
    # 30 published listings; every third has no fixed deadline, so many rows tie on the sort key.
    for index in range(30):
        _add(db, f'Programme {index:02d}', deadline=None if index % 3 == 0 else now + timedelta(days=index),
             kind='graduate' if index % 2 else 'internship')
    _add(db, 'Unpublished listing', deadline=now + timedelta(days=1), status='closed')
    db.session.commit()

    seen = []
    for page in (1, 2, 3):
        body = client.get(f'/api/opportunities?per_page=12&page={page}').json
        assert (body['total'], body['pages']) == (30, 3)
        seen += body['opportunities']

    assert len(seen) == 30
    assert len({item['id'] for item in seen}) == 30
    assert 'Unpublished listing' not in {item['title'] for item in seen}

    deadlines = [item['deadline'] for item in seen]
    dated = [value for value in deadlines if value]
    assert len(dated) == 20
    assert deadlines[:20] == sorted(dated)            # soonest deadline first
    assert deadlines[20:] == [None] * 10              # undated listings last


def test_reseeding_loads_every_listing_from_the_data_file(client, db, admin_headers):
    data_file = Path(__file__).resolve().parents[1] / 'data' / 'opportunities.json'
    records = json.loads(data_file.read_text(encoding='utf-8'))
    _add(db, 'Old placeholder listing')
    db.session.commit()

    response = client.post('/api/admin/opportunities/seed', headers=admin_headers)
    assert response.status_code == 200, response.json

    listed = client.get('/api/opportunities?per_page=50').json['opportunities']
    assert sorted(item['title'] for item in listed) == sorted(record['title'] for record in records)
    # Read as UTF-8 on every platform, so punctuation such as the en dash survives.
    assert any('–' in item['title'] for item in listed)
    assert all(item['application_url'].startswith('https://') for item in listed)


def test_page_size_is_capped(client, db):
    for index in range(55):
        _add(db, f'Listing {index}')
    db.session.commit()
    body = client.get('/api/opportunities?per_page=500').json
    assert len(body['opportunities']) == 50
    assert body['pages'] == 2
