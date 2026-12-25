# Running the site: payments and alerts

## Log in

Open `/admin` with `ADMIN_EMAIL` and `ADMIN_PASSWORD` from `infra/.env`. It is not a Tweenly account, so don't sign up with it. Five wrong passwords lock that address out for up to 15 minutes. To change the password, change the setting ([UPDATING.md](UPDATING.md), A then B).

## A payment, step by step

1. The person scans your QR and pays. The money goes straight to your GCash or Maya.
2. They send the reference number on the site and see **Waiting for approval**.
3. You get an alert.
4. **Find the reference number and the full amount in your own GCash or Maya history.** The alert is not proof: anyone can type a number.
5. On `/admin`, open **Payments** and choose:
   - **Approve**: 30 days of Pro, added to any time left. This can't be undone.
   - **Reject**: they are told it was not found and can send the number again. It does not return money.

Each reference number works once. Pro never renews by itself. Refunds are made by hand in GCash or Maya.

## Alerts

| When | Where |
| --- | --- |
| Somebody sends a video, guests too | Email to `ADMIN_EMAIL`, and Telegram |
| Somebody sends a payment reference number | Email to `ADMIN_EMAIL`, and Telegram |

Each works only when its settings are filled in: `BREVO_API_KEY` and `EMAIL_FROM` for email, `TELEGRAM_BOT_TOKEN` and `TELEGRAM_CHAT_ID` for Telegram. `/admin` shows everything even if an alert fails. Users get no emails.

No email? Check spam, then **Authorized IPs** in Brevo's security settings, then Brevo's daily limit: every video uses one email.
