"""Outgoing email: HTTPS providers first (Railway blocks SMTP on its smaller plans), SMTP last."""
import pytest

from app import mailer

KEYS = ('RESEND_API_KEY', 'BREVO_API_KEY', 'MAIL_USERNAME', 'MAIL_PASSWORD', 'MAIL_DEFAULT_SENDER')


class FakeResponse:
    def __init__(self, status_code=200, text='{"id": "1"}'):
        self.status_code = status_code
        self.text = text


@pytest.fixture()
def mail_config(app):
    """Start every test with no mail settings, and put the real ones back afterwards."""
    saved = {key: app.config.get(key) for key in KEYS}
    with app.app_context():
        for key in KEYS:
            app.config[key] = None
        app.config['MAIL_DEFAULT_SENDER'] = 'oneApplyHub <noreply@oneapplyhub.co.za>'
        yield app.config
    app.config.update(saved)


@pytest.fixture()
def posts(monkeypatch):
    calls = []

    def fake_post(url, headers=None, json=None, timeout=None):
        calls.append({'url': url, 'headers': headers, 'json': json, 'timeout': timeout})
        return calls.response if hasattr(calls, 'response') else FakeResponse()

    calls = type('Calls', (list,), {})()
    monkeypatch.setattr(mailer.requests, 'post', fake_post)
    return calls


def test_resend_sends_the_code_over_https(mail_config, posts):
    mail_config['RESEND_API_KEY'] = 're_test'
    assert mailer.send_verification_email('thandi@students.wits.ac.za', '123456') is True
    [call] = posts
    assert call['url'] == mailer.RESEND_URL
    assert call['headers']['Authorization'] == 'Bearer re_test'
    assert call['json']['from'] == 'oneApplyHub <noreply@oneapplyhub.co.za>'
    assert call['json']['to'] == ['thandi@students.wits.ac.za']
    assert '123456' in call['json']['html']
    assert call['timeout']


def test_brevo_splits_the_sender_name_and_address(mail_config, posts):
    mail_config['BREVO_API_KEY'] = 'xkeysib-test'
    assert mailer.send_password_reset_email('thandi@gmail.com', 'https://oneapplyhub.co.za/reset?token=x') is True
    [call] = posts
    assert call['url'] == mailer.BREVO_URL
    assert call['headers']['api-key'] == 'xkeysib-test'
    assert call['json']['sender'] == {'email': 'noreply@oneapplyhub.co.za', 'name': 'oneApplyHub'}
    assert call['json']['to'] == [{'email': 'thandi@gmail.com'}]


def test_an_https_key_is_used_ahead_of_smtp(mail_config, posts, monkeypatch):
    mail_config.update(RESEND_API_KEY='re_test', MAIL_USERNAME='me@gmail.com', MAIL_PASSWORD='app-password')
    monkeypatch.setattr(mailer, '_send_smtp', lambda *args: pytest.fail('SMTP must not be tried'))
    assert mailer.send_verification_email('a@b.co.za', '654321') is True
    assert len(posts) == 1


def test_a_provider_error_reports_failure(mail_config, posts):
    mail_config['RESEND_API_KEY'] = 're_test'
    posts.response = FakeResponse(403, '{"message": "The domain is not verified"}')
    assert mailer.send_verification_email('a@b.co.za', '111111') is False


def test_no_mail_settings_reports_failure(mail_config, posts):
    assert mailer.send_verification_email('a@b.co.za', '222222') is False
    assert posts == []
