# Running the site: payments, limits, bans and alerts

## Log in

The first time, open `/admin` with `ADMIN_EMAIL` and `ADMIN_PASSWORD` from `infra/.env`. It is not a Tweenly account, so don't sign up with it. Five wrong passwords lock that address out for up to 15 minutes. Change the email or password on **Settings**.

## A payment, step by step

1. The person scans your QR and pays. The money goes straight to your GCash or Maya.
2. They send the reference number on the site and see **Waiting for approval**.
3. You get an alert.
4. **Find the reference number and the full amount in your own GCash or Maya history.** The alert is not proof: anyone can type a number.
5. On `/admin`, open **Payments** and choose:
   - **Approve**: 30 days of Pro, added to any time left. This can't be undone.
   - **Reject**: they are told it was not found and can send the number again. It does not return money.

Each reference number works once. Pro never renews by itself. Refunds are made by hand in GCash or Maya.

## Turn things off, change limits

Open **Controls**. Every change works for the next video: no SSH, no restart. Videos already running continue.

| Switch | When it is off |
| --- | --- |
| New videos | Nobody can upload, on any plan |
| Sign-ups | No new accounts. Logging in still works |
| Pro payments | The QR code is hidden and new reference numbers are refused. You can still approve the ones already sent |
| Guest, Free or Pro | That plan can't upload. With Pro off, nobody can buy it either |

**Message** replaces the standard text people read when something is off, for example "Back at 8 PM". It is not shown while everything is on.

Each plan has its own limits: seconds of video a day, longest video, highest factor and videos at once. Once you save a plan here, its `PLAN_*` lines in `infra/.env` no longer count. People already paid for the current Pro limits, so think twice before lowering them.

## Ban, Pro days and one person's limit

Open **Users**, then **Manage**:

- **Ban**: no new videos and no payments. They can still log in and download their old videos. They read the reason you type. A video that is already running continues: cancel it on **Videos** or **Monitor**.
- **Also block guests on their internet address**: without it, a banned person can log out and continue as a guest. It covers the addresses they uploaded from in the last 7 days, and can also block other guests on the same Wi-Fi or mobile network. Accounts on that network are not affected.
- **Pro**: add days, or end it now. Ending it does not return money.
- **Own daily limit**: more or less than their plan. Empty it to follow the plan again.

A ban does not stop someone from making a new account with another email. If that happens, turn off sign-ups for a while.

Guests have no email, so they show as a short code such as **Guest 3fa2b1**, made from their internet address. Block them on **Videos** or **Monitor**; unblock them there or at the bottom of **Users**. Changing `AUTH_SECRET` changes every code, so guest blocks stop working.

## See what is happening

**Monitor** refreshes every 10 seconds: running videos, who used the most in the last 24 hours, whether each service works, free disk space, and a log of every ban, limit, switch and cancelled video. You see who sent a video, its name, length and status, not the video itself.

The switches stop new work, not the server. To stop the server itself, use AWS.

## Settings: login, price, QR codes, alert keys

Open **Settings**. Everything there works at once and wins over `infra/.env`.

- **Admin login**: needs the current password, and logs out every other device. Forgot it? See "Forgot the admin password" in [UPDATING.md](UPDATING.md).
- **Pro price**: counts for new payments. Someone who had the payment page open can still send the old amount, so compare it before you approve.
- **Payment QR codes**: needs the current password. Scan the new one with your phone before you rely on it. **Remove** stops offering that method.
- **Alerts**: Brevo and Telegram. Saved keys are never shown again. **Send a test** tells you if they work.

They are stored encrypted in the database, with a key made from `AUTH_SECRET`. The admin password is stored only as a hash.

## Alerts

| When | Where |
| --- | --- |
| Somebody sends a video, guests too | Email to the admin email, and Telegram |
| Somebody sends a payment reference number | Email to the admin email, and Telegram |

Each works only when its part of **Settings** is filled in. `/admin` shows everything even if an alert fails. Users get no emails.

No email? Check spam, then **Authorized IPs** in Brevo's security settings, then Brevo's daily limit: every video uses one email.
