"""Outgoing email: verification codes and password resets.

Three ways to send, tried in this order of configuration:

- Resend (RESEND_API_KEY) and Brevo (BREVO_API_KEY) send over HTTPS. Use one of these
  on Railway: its Free, Trial and Hobby plans block outbound SMTP (ports 465/587), so
  SMTP fails there on every send.
- SMTP via Flask-Mail (MAIL_USERNAME + MAIL_PASSWORD), for local development or a host
  that allows SMTP.

The sender is MAIL_DEFAULT_SENDER, e.g. "oneApplyHub <noreply@oneapplyhub.co.za>". It must
be a domain (Resend) or sender address (Brevo) verified with the provider.
"""
import logging
from email.utils import parseaddr

import requests
from flask import current_app
from flask_mail import Message

from app import mail

logger = logging.getLogger(__name__)

RESEND_URL = 'https://api.resend.com/emails'
BREVO_URL = 'https://api.brevo.com/v3/smtp/email'
HTTP_TIMEOUT = 15  # seconds; a stuck provider must not hold the request open


def _transport():
    config = current_app.config
    if config.get('RESEND_API_KEY'):
        return 'resend'
    if config.get('BREVO_API_KEY'):
        return 'brevo'
    if config.get('MAIL_USERNAME') and config.get('MAIL_PASSWORD'):
        return 'smtp'
    return None


def _sender() -> str:
    return (
        current_app.config.get('MAIL_DEFAULT_SENDER')
        or current_app.config.get('MAIL_USERNAME')
    )


def _send_resend(to: str, subject: str, html: str) -> None:
    response = requests.post(
        RESEND_URL,
        headers={'Authorization': f"Bearer {current_app.config['RESEND_API_KEY']}"},
        json={'from': _sender(), 'to': [to], 'subject': subject, 'html': html},
        timeout=HTTP_TIMEOUT,
    )
    if response.status_code >= 300:
        raise RuntimeError(f'Resend answered {response.status_code}: {response.text[:300]}')


def _send_brevo(to: str, subject: str, html: str) -> None:
    name, address = parseaddr(_sender() or '')
    sender = {'email': address, **({'name': name} if name else {})}
    response = requests.post(
        BREVO_URL,
        headers={'api-key': current_app.config['BREVO_API_KEY'], 'accept': 'application/json'},
        json={'sender': sender, 'to': [{'email': to}], 'subject': subject, 'htmlContent': html},
        timeout=HTTP_TIMEOUT,
    )
    if response.status_code >= 300:
        raise RuntimeError(f'Brevo answered {response.status_code}: {response.text[:300]}')


def _send_smtp(to: str, subject: str, html: str) -> None:
    mail.send(Message(subject=subject, sender=_sender(), recipients=[to], html=html))


def _wrap(title: str, body: str) -> str:
    return f"""
    <div style="font-family:Arial,sans-serif;max-width:520px;margin:0 auto;padding:32px;background:#f8fafc;border-radius:12px;">
      <div style="text-align:center;margin-bottom:24px;">
        <h1 style="color:#1a5fa8;font-size:24px;margin:0;">oneApplyHub</h1>
      </div>
      <div style="background:#fff;border-radius:10px;padding:28px;border:1px solid #e2e8f0;">
        <h2 style="color:#1e293b;font-size:18px;margin-top:0;">{title}</h2>
        {body}
      </div>
    </div>
    """


_SENDERS = {'resend': _send_resend, 'brevo': _send_brevo, 'smtp': _send_smtp}


def _send(to: str, subject: str, html: str) -> bool:
    transport = _transport()
    if transport is None:
        logger.warning('Mail not configured (set RESEND_API_KEY, BREVO_API_KEY or SMTP) — email not sent to %s | %s', to, subject)
        return False
    try:
        _SENDERS[transport](to, subject, html)
        return True
    except Exception:
        logger.exception('Failed to send email to %s via %s', to, transport)
        return False


def send_verification_email(to: str, code: str) -> bool:
    body = f"""
        <p style="color:#475569;font-size:14px;">Enter the code below to verify your email and activate your account:</p>
        <div style="background:#f1f5f9;border-radius:8px;padding:20px;text-align:center;margin:20px 0;">
          <span style="font-size:38px;font-weight:800;letter-spacing:10px;color:#1a5fa8;font-family:monospace;">{code}</span>
        </div>
        <p style="color:#94a3b8;font-size:12px;margin-bottom:0;">This code expires in <strong>15 minutes</strong>. If you did not register for oneApplyHub, please ignore this email.</p>
    """
    return _send(to, 'Your oneApplyHub Verification Code', _wrap('Verify your email address', body))


def send_password_reset_email(to: str, reset_url: str) -> bool:
    body = f"""
        <p style="color:#475569;font-size:14px;">We received a request to reset your password. Click the button below to choose a new one:</p>
        <div style="text-align:center;margin:24px 0;">
          <a href="{reset_url}" style="background:#1a5fa8;color:#fff;text-decoration:none;padding:12px 28px;border-radius:8px;font-weight:700;font-size:14px;">Reset Password</a>
        </div>
        <p style="color:#94a3b8;font-size:12px;margin-bottom:0;">This link expires in <strong>1 hour</strong>. If you did not request a password reset, please ignore this email.</p>
    """
    return _send(to, 'Reset your oneApplyHub password', _wrap('Password Reset Request', body))
