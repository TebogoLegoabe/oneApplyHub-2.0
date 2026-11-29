"""Reviews list (sorting + summary), editable student profiles and 'your reviews' status."""
from datetime import timedelta

import pytest
from flask_jwt_extended import create_access_token

from app.models import Review, User
from app.utils import utcnow


@pytest.fixture()
def make_user(db):
    def _make(email, name='Student', university='wits', **overrides):
        user = User(email=email, name=name, university=university, verified=True, **overrides)
        user.set_password('Password123')
        db.session.add(user)
        db.session.commit()
        return user
    return _make


def _auth(user):
    return {'Authorization': f'Bearer {create_access_token(identity=str(user.id))}'}


@pytest.fixture()
def seeded_reviews(db, make_user, make_property):
    """Four approved reviews from two universities, plus one awaiting moderation."""
    wits = make_user('wits@example.com', 'Wits Student', 'wits')
    uj = make_user('uj@example.com', 'UJ Student', 'uj')
    gate = make_property('Braam Gate')
    house = make_property('Rennie House')
    corner = make_property('Corner Flats')
    now = utcnow()
    rows = [
        # author, property, overall, (value, location, safety, cleanliness, management, facilities), helpful, age (days)
        (wits, gate, 5, (4, 5, 5, 4, 4, 5), 0, 4),
        (uj, gate, 4, (5, 4, 4, 4, 3, None), 3, 3),
        (wits, house, 2, (2, 4, 3, 2, 2, 2), 1, 2),
        (uj, house, 3, (None, None, None, None, None, None), 0, 1),
    ]
    for author, prop, overall, scores, helpful, age in rows:
        value, location, safety, cleanliness, management, facilities = scores
        db.session.add(Review(
            user_id=author.id, property_id=prop.id, overall_rating=overall, review_text='x' * 60,
            recommend=overall >= 4, approved=True, helpful_count=helpful, created_at=now - timedelta(days=age),
            value_rating=value, location_rating=location, safety_rating=safety,
            cleanliness_rating=cleanliness, management_rating=management, facilities_rating=facilities,
        ))
    # One review per student per residence, so the pending one is for a third residence.
    db.session.add(Review(user_id=wits.id, property_id=corner.id, overall_rating=1, review_text='y' * 60,
                          recommend=False, approved=False, created_at=now))
    db.session.commit()
    return {'wits': wits, 'uj': uj}


# --------------------------------------------------------------------------- list + summary

def test_reviews_sort_orders(client, seeded_reviews):
    ratings = lambda sort: [r['overall_rating'] for r in client.get(f'/api/reviews?sort={sort}').json['reviews']]  # noqa: E731
    assert ratings('newest') == [3, 2, 4, 5]          # default: newest first
    assert ratings('highest') == [5, 4, 3, 2]
    assert ratings('lowest') == [2, 3, 4, 5]
    helpful = [r['helpful_count'] for r in client.get('/api/reviews?sort=helpful').json['reviews']]
    assert helpful[:2] == [3, 1]
    assert client.get('/api/reviews?sort=bogus').json['sort'] == 'newest'


def test_reviews_summary_counts_only_published_reviews(client, seeded_reviews):
    summary = client.get('/api/reviews').json['summary']
    assert summary['count'] == 4                       # the pending review is excluded
    assert summary['average'] == 3.5
    assert summary['recommend_pct'] == 50
    assert summary['distribution'] == {'1': 0, '2': 1, '3': 1, '4': 1, '5': 1}
    # Category averages skip reviews that left a category blank.
    assert summary['categories']['value'] == round((4 + 5 + 2) / 3, 1)
    assert summary['categories']['facilities'] == round((5 + 2) / 2, 1)


def test_star_filter_narrows_the_list_but_not_the_summary(client, seeded_reviews):
    body = client.get('/api/reviews?min_rating=4').json
    assert [r['overall_rating'] for r in body['reviews']] == [4, 5]
    assert body['total'] == 2
    assert body['summary']['count'] == 4
    assert body['summary']['distribution']['2'] == 1


def test_university_filter_scopes_the_summary(client, seeded_reviews):
    summary = client.get('/api/reviews?university=uj').json['summary']
    assert summary['count'] == 2
    assert summary['average'] == 3.5
    assert summary['categories']['value'] == 5.0


def test_summary_is_empty_without_reviews(client, db):
    summary = client.get('/api/reviews').json['summary']
    assert summary == {
        'count': 0, 'average': None, 'recommend_pct': None,
        'distribution': {str(stars): 0 for stars in range(1, 6)},
        'categories': {name: None for name in ('value', 'location', 'safety', 'cleanliness', 'management', 'facilities')},
    }


# --------------------------------------------------------------------------- profile

def test_student_can_update_their_profile_details(client, make_user):
    user = make_user('thandi@example.com', 'Thandi', year_of_study='1st Year', faculty='Science')
    response = client.patch('/api/auth/profile', json={'name': '  Thandi   Nkosi ', 'year_of_study': '2nd Year', 'faculty': 'Engineering'}, headers=_auth(user))
    assert response.status_code == 200
    saved = response.json['user']
    assert (saved['name'], saved['year_of_study'], saved['faculty']) == ('Thandi Nkosi', '2nd Year', 'Engineering')
    # University comes from the email address and can't be changed here.
    client.patch('/api/auth/profile', json={'name': 'Thandi Nkosi', 'university': 'uj'}, headers=_auth(user))
    assert client.get('/api/auth/profile', headers=_auth(user)).json['user']['university'] == 'wits'


def test_blank_optional_fields_are_cleared(client, make_user):
    user = make_user('clear@example.com', faculty='Science')
    response = client.patch('/api/auth/profile', json={'faculty': '   '}, headers=_auth(user))
    assert response.status_code == 200
    assert response.json['user']['faculty'] is None


@pytest.mark.parametrize('payload, message', [
    # Each bad payload also carries a valid change, which must not be saved either.
    ({'name': 'A', 'year_of_study': '2nd Year'}, 'full name'),
    ({'name': 'x' * 101, 'year_of_study': '2nd Year'}, 'full name'),
    ({'year_of_study': 'y' * 21, 'name': 'New Name'}, 'Study level'),
    ({'faculty': 7, 'name': 'New Name'}, 'Faculty or field must be text'),
    ({'university': 'uj'}, 'No profile update fields'),
])
def test_invalid_profile_updates_are_rejected_without_partial_saves(client, make_user, payload, message):
    user = make_user('invalid@example.com', 'Original Name', year_of_study='1st Year')
    response = client.patch('/api/auth/profile', json=payload, headers=_auth(user))
    assert response.status_code == 400
    assert message in response.json['error']
    unchanged = client.get('/api/auth/profile', headers=_auth(user)).json['user']
    assert (unchanged['name'], unchanged['year_of_study']) == ('Original Name', '1st Year')


def test_profile_updates_need_a_signed_in_user(client, db):
    assert client.patch('/api/auth/profile', json={'name': 'Someone'}).status_code == 401


# --------------------------------------------------------------------------- your reviews

def test_your_reviews_include_pending_ones_with_their_status(client, seeded_reviews):
    body = client.get('/api/reviews/user/stats', headers=_auth(seeded_reviews['wits'])).json
    assert body['stats']['reviewsCount'] == 3
    statuses = [(item['overall_rating'], item['approved']) for item in body['recent_reviews']]
    assert statuses[0] == (1, False)                   # newest first, still awaiting moderation
    assert sorted(statuses[1:]) == [(2, True), (5, True)]
    assert all('recommend' in item for item in body['recent_reviews'])


def test_admin_review_list_counts_pending_reviews_across_pages(client, seeded_reviews, admin_headers):
    body = client.get('/api/admin/reviews?per_page=2&page=1', headers=admin_headers).json
    assert (body['total'], body['pages'], len(body['reviews'])) == (5, 3, 2)
    assert body['pending'] == 1


def test_property_reviews_can_be_sorted_and_come_with_a_summary(client, seeded_reviews):
    from app.models import Property
    gate = Property.query.filter_by(name='Braam Gate').one()
    body = client.get(f'/api/reviews/property/{gate.id}?sort=lowest&per_page=1').json
    assert [r['overall_rating'] for r in body['reviews']] == [4]
    assert (body['total'], body['total_pages'], body['sort']) == (2, 2, 'lowest')
    # The summary covers every published review of the residence, not just this page.
    assert (body['summary']['count'], body['summary']['average']) == (2, 4.5)
    assert client.get(f'/api/reviews/property/{gate.id}?sort=bogus').json['sort'] == 'newest'


def test_admin_review_list_shows_whole_reviews_pending_first_and_searches(client, db, seeded_reviews, admin_headers, make_property):
    mill = make_property('Old Mill')
    long_text = 'The rooms are quiet and the security is good. ' * 10
    db.session.add(Review(user_id=seeded_reviews['uj'].id, property_id=mill.id, overall_rating=3, review_text=long_text,
                          recommend=True, approved=False, created_at=utcnow() - timedelta(days=30), pros='Quiet', cons='Far from UJ'))
    db.session.commit()

    body = client.get('/api/admin/reviews?per_page=50', headers=admin_headers).json
    approved = [item['approved'] for item in body['reviews']]
    assert approved == sorted(approved)                   # waiting for a decision first, even when older
    mill_review = next(item for item in body['reviews'] if item['property_name'] == 'Old Mill')
    assert mill_review['review_text'] == long_text       # moderators read the whole review
    assert (mill_review['pros'], mill_review['cons']) == ('Quiet', 'Far from UJ')
    assert mill_review['author_university'] == 'uj'

    found = client.get('/api/admin/reviews?search=old mill', headers=admin_headers).json
    assert [item['property_name'] for item in found['reviews']] == ['Old Mill']
