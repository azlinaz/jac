import os
import smtplib
from email.message import EmailMessage

from dotenv import load_dotenv


load_dotenv()


class EmailDeliveryError(RuntimeError):
    pass


def _smtp_config() -> tuple[str, int, str, str, str, bool, bool]:
    host = os.getenv("SMTP_HOST", "").strip()
    from_email = os.getenv("SMTP_FROM_EMAIL", "").strip()
    if not host or not from_email:
        raise EmailDeliveryError(
            "SMTP_HOST and SMTP_FROM_EMAIL must be configured."
        )

    try:
        port = int(os.getenv("SMTP_PORT", "587"))
    except ValueError as exc:
        raise EmailDeliveryError("SMTP_PORT must be a valid number.") from exc

    username = os.getenv("SMTP_USERNAME", "").strip()
    password = os.getenv("SMTP_PASSWORD", "")
    use_tls = os.getenv("SMTP_USE_TLS", "true").strip().lower() in {
        "1",
        "true",
        "yes",
    }
    use_ssl = os.getenv("SMTP_USE_SSL", "false").strip().lower() in {
        "1",
        "true",
        "yes",
    }
    return host, port, username, password, from_email, use_tls, use_ssl


def send_email(to_email: str, subject: str, text_body: str, html_body: str) -> None:
    host, port, username, password, from_email, use_tls, use_ssl = _smtp_config()
    message = EmailMessage()
    message["Subject"] = subject
    message["From"] = (
        f"{os.getenv('SMTP_FROM_NAME', 'AI-CROS').strip()} <{from_email}>"
    )
    message["To"] = to_email
    message.set_content(text_body)
    message.add_alternative(html_body, subtype="html")

    try:
        smtp_class = smtplib.SMTP_SSL if use_ssl else smtplib.SMTP
        with smtp_class(host, port, timeout=15) as smtp:
            smtp.ehlo()
            if use_tls and not use_ssl:
                smtp.starttls()
                smtp.ehlo()
            if username:
                smtp.login(username, password)
            smtp.send_message(message)
    except (smtplib.SMTPException, OSError) as exc:
        raise EmailDeliveryError("Unable to send verification email.") from exc


def send_student_verification_email(to_email: str, token: str) -> None:
    backend_url = os.getenv("BACKEND_BASE_URL", "http://localhost:8000").rstrip("/")
    verification_url = f"{backend_url}/auth/verify?token={token}"
    subject = "Verify your AI-CROS student account"
    text = (
        "Verify your AI-CROS student account and set your password by opening this link:\n"
        f"{verification_url}\n\nThis link expires in 24 hours."
    )
    html = (
        "<p>Verify your AI-CROS student account and set your password by opening the link below:</p>"
        f'<p><a href="{verification_url}">Verify account and set password</a></p>'
        "<p>This link expires in 24 hours.</p>"
    )
    send_email(to_email, subject, text, html)


def send_industry_activation_email(to_email: str, token: str) -> None:
    backend_url = os.getenv("BACKEND_BASE_URL", "http://localhost:8000").rstrip("/")
    activation_url = f"{backend_url}/auth/industry/activate?token={token}"
    subject = "Activate your approved AI-CROS industry account"
    text = (
        "Your industry account has been approved. Activate it by opening this link:\n"
        f"{activation_url}\n\nThis link expires in 24 hours."
    )
    html = (
        "<p>Your industry account has been approved.</p>"
        "<p>Activate it by opening the link below:</p>"
        f'<p><a href="{activation_url}">Activate my industry account</a></p>'
        "<p>This link expires in 24 hours.</p>"
    )
    send_email(to_email, subject, text, html)
