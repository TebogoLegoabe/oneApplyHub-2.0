"""Two-factor sign-in: setup gives a scannable QR code plus the same key as text, turning it on
returns backup codes once, and an account that has it on never hands out its secret again."""
import base64
import re
import secrets

import pyotp
import pytest
from flask_jwt_extended import create_access_token

from app.models import User

# Made up at runtime, so secret scanners never see a password literal.
PASSWORD = secrets.token_urlsafe(16)


@pytest.fixture()
def student(db):
    user = User(email='mfa@example.com', name='MFA Student', university='wits', verified=True)
    user.set_password(PASSWORD)
    db.session.add(user)
    db.session.commit()
    return user


def _auth(user):
    return {'Authorization': f'Bearer {create_access_token(identity=str(user.id))}'}


def _setup(client, user):
    return client.post('/api/auth/mfa/setup', headers=_auth(user))


def _enable(client, user):
    secret = _setup(client, user).json['secret']
    body = client.post('/api/auth/mfa/enable', json={'code': pyotp.TOTP(secret).now()}, headers=_auth(user)).json
    return secret, body


def test_setup_returns_a_scannable_qr_code_and_the_key_as_text(client, student):
    body = _setup(client, student).json
    prefix = 'data:image/png;base64,'
    assert body['qr_code'].startswith(prefix)
    assert base64.b64decode(body['qr_code'][len(prefix):]).startswith(b'\x89PNG')
    assert re.fullmatch(r'[A-Z2-7]{32}', body['secret'])
    assert 'backup_codes' not in body                  # those come once two-factor sign-in is on
    # Starting again keeps the key, so an entry the student already scanned still works.
    assert _setup(client, student).json['secret'] == body['secret']


def test_turning_it_on_needs_a_valid_code_and_returns_backup_codes_once(client, student):
    secret = _setup(client, student).json['secret']
    wrong = client.post('/api/auth/mfa/enable', json={'code': 'abcdef'}, headers=_auth(student))
    assert wrong.status_code == 400
    assert client.get('/api/auth/profile', headers=_auth(student)).json['user']['mfa_enabled'] is False

    body = client.post('/api/auth/mfa/enable', json={'code': pyotp.TOTP(secret).now()}, headers=_auth(student)).json
    assert body['user']['mfa_enabled'] is True
    codes = body['backup_codes']
    assert len(codes) == 8 and len(set(codes)) == 8
    assert all(re.fullmatch(r'[A-HJ-NP-Z2-9]{8}', code) for code in codes)

    # Once it's on, the secret is never handed out again, and it can't be turned on twice.
    again = _setup(client, student)
    assert again.status_code == 400
    assert 'secret' not in again.json and 'qr_code' not in again.json
    twice = client.post('/api/auth/mfa/enable', json={'code': pyotp.TOTP(secret).now()}, headers=_auth(student))
    assert twice.status_code == 400


def test_turning_it_on_before_setup_is_refused(client, student):
    response = client.post('/api/auth/mfa/enable', json={'code': '123456'}, headers=_auth(student))
    assert response.status_code == 400
    assert 'setup' in response.json['error']


def test_signing_in_takes_the_app_code_or_each_backup_code_once(client, student):
    secret, body = _enable(client, student)
    backup = body['backup_codes'][0]

    def start_sign_in():
        response = client.post('/api/auth/login', json={'email': student.email, 'password': PASSWORD}).json
        assert response['mfa_required'] is True
        return response['mfa_token']

    def verify(code):
        return client.post('/api/auth/mfa/verify-login', json={'mfa_token': start_sign_in(), 'code': code})

    # Typed the way the page shows it (ABCD-EFGH), in any case, but only once.
    shown = f'{backup[:4]}-{backup[4:]}'.lower()
    assert verify(shown).status_code == 200
    assert verify(shown).status_code == 400
    signed_in = verify(pyotp.TOTP(secret).now())
    assert signed_in.status_code == 200
    assert signed_in.json['access_token']


def test_turning_it_off_needs_the_password_and_a_code(client, student):
    secret, _ = _enable(client, student)
    code = pyotp.TOTP(secret).now()
    wrong_password = client.post('/api/auth/mfa/disable', json={'password': f'{PASSWORD}-wrong', 'code': code}, headers=_auth(student))
    assert wrong_password.status_code == 401

    response = client.post('/api/auth/mfa/disable', json={'password': PASSWORD, 'code': code}, headers=_auth(student))
    assert response.status_code == 200
    assert response.json['user']['mfa_enabled'] is False
    # Setting it up again starts with a new key.
    assert _setup(client, student).json['secret'] != secret
