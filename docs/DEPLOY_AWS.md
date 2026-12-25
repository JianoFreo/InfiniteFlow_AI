# Deploy on AWS (EC2)

Internet -> Caddy (HTTPS) -> frontend -> backend -> job-service / media-service -> Neon

Everything runs on one EC2 server with Docker Compose, the same setup as [DEPLOY_ORACLE.md](DEPLOY_ORACLE.md). Provider limits and prices change: check them before you start.

## Know what it costs

- Accounts created since July 15, 2025 choose the **Free plan** or the **Paid plan**. The Free plan comes with $100 in credits (up to $100 more for completing activities) and ends after **6 months or when the credits run out**, whichever comes first. AWS says the Free plan does not charge you unless you upgrade.
- This guide uses `m7i-flex.large` (2 vCPUs, 8 GB), which the Free plan allows. Running all the time, it plus its disk and public IPv4 address uses roughly **$75-80 of credits a month** (estimate; check the EC2 pricing page for your region). $200 lasts about 2.5 months.
- Smaller free choices (`t3.micro`, `t3.small`, 1-2 GB) are too small for two Java services plus the engine.
- Before the Free plan ends, download any videos you want to keep. Accounts and job history are in Neon; videos exist only on the server.

## 1. Neon

Create a free project in a region near your AWS region. In the SQL Editor run, one at a time:

```sql
CREATE DATABASE jobs_db;
CREATE DATABASE media_db;
```

Click **Connect**, turn **Connection pooling** off, and note the host, user and password.

## 2. Push the code

Commit and push from your PC. Note the branch name.

## 3. Create the EC2 server

1. Sign up for AWS and pick the **Free plan**.
2. **Billing and Cost Management -> Budgets**: create a monthly cost budget of $1 with an email alert, so you hear about anything that is not covered.
3. **EC2 -> Launch instance**, in the region you want:
   - Name: `tweenly`
   - Image: **Ubuntu Server 24.04 LTS**, 64-bit (x86)
   - Instance type: **m7i-flex.large**
   - Key pair: create one, download the `.pem` file and keep it safe
   - Network: a public subnet with **Auto-assign public IP** enabled
   - Security group, inbound rules: SSH (22) from **My IP**, HTTP (80) from anywhere, HTTPS (443) from anywhere. Do not open 5000, 8080, 8081, 8082 or 5432.
   - Storage: **50 GB gp3**
4. Launch it and note its **public IPv4 address**.

The public IP changes if you stop and start the instance. Update DuckDNS when that happens, or allocate an Elastic IP (it costs credits too while it is held).

## 4. Free hostname

At duckdns.org, create a subdomain and set its IP to the server's public IP.

## 5. Install Docker

From your PC (PowerShell):

```powershell
ssh -i C:\path\to\tweenly.pem ubuntu@SERVER_IP
```

On the server:

```bash
sudo apt-get update && sudo apt-get upgrade -y
sudo apt-get install -y git
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker ubuntu
exit
```

Connect again, then check `docker compose version` (2.24 or newer).

## 6. Pro payments by GCash or Maya (optional)

Skip this and the site still works: everyone is a guest or on the free plan. Do it after step 8, when the site is online.

1. In `infra/.env`, set `ADMIN_EMAIL` and `ADMIN_PASSWORD` (at least 12 characters). This is the login for `/admin`. It is not a Tweenly account, so don't sign up with it.
2. Save your QR as `gcash.png` and/or `maya.png` and copy it from your PC. Everyone who opens the payment screen can see what is on it.
   ```powershell
   scp -i C:\path\to\tweenly.pem gcash.png maya.png ubuntu@SERVER_IP:~/tweenly/infra/payment-qr/
   ```
3. Set `PRO_PRICE_PHP` in `infra/.env`.
4. Optional Telegram alerts for every new video and payment: message **@BotFather**, send `/newbot` and copy the token into `TELEGRAM_BOT_TOKEN`. Send your new bot any message, open `https://api.telegram.org/botTOKEN/getUpdates` and copy `chat.id` into `TELEGRAM_CHAT_ID`.
5. Optional email alerts to `ADMIN_EMAIL`, for the same things: in **Brevo**, verify a sender address and create an API key. Put them in `EMAIL_FROM` and `BREVO_API_KEY`.
6. Run the start command again.

For every payment, find the amount and reference number in your own GCash or Maya history, then approve it on `https://YOUR_DOMAIN/admin`.

## 7. Get the code and set the secrets

```bash
git clone -b YOUR_BRANCH https://github.com/YOUR_USER/YOUR_REPO.git tweenly
cd tweenly
cp infra/.env.example infra/.env
chmod 600 infra/.env
openssl rand -hex 32   # run twice: INTERNAL_KEY and AUTH_SECRET
nano infra/.env
```

Set `DOMAIN`, the two database URLs, `INTERNAL_KEY`, `AUTH_SECRET` and **`JOB_SERVICE_MEM_LIMIT=5g`** (the server has 8 GB). Leave the Pro payment lines empty for now.

A private repo needs a GitHub token or deploy key to clone. In the database URLs, URL-encode special characters in the password.

## 8. Start

```bash
docker compose -f infra/docker-compose.yml -f infra/docker-compose.prod.yml up -d --build
docker compose -f infra/docker-compose.yml -f infra/docker-compose.prod.yml ps
```

Always use both `-f` files. With only the first, port 5000 is opened and default secrets are used. The first build takes a while.

## 9. Test

1. Open `https://YOUR_DOMAIN/docs` (the landing page; the bare domain redirects here), then `https://YOUR_DOMAIN/interpolate` (the app). As a guest, the sidebar shows **Guest plan, 30 s left today**.
2. Upload a clip of a few seconds, watch the progress, download the result.
3. Try a clip longer than 10 s, or a factor above 2x: the app explains the limit and offers the plans.
4. Sign up: the meter switches to the free plan (3 min a day).
5. With Pro payments set up: from a normal account, choose **Upgrade to Pro** and send any made-up number. Reject it on `/admin`.

`/api/health` shows whether the services are running. It does not check the database in this setup.

## Plan limits

Usage is counted in seconds of **source** video over a rolling 24 hours. Failed jobs are not counted; cancelled ones are. Guests are counted per browser and per network address, so clearing the browser does not reset them.

| Plan | Per day | Longest clip | Highest factor | At once |
| --- | --- | --- | --- | --- |
| Guest | 30 s | 10 s | 2x | 1 |
| Free account | 3 min | 30 s | 4x | 2 |
| Pro | 30 min | 3 min | 8x | 5 |

Change them on `/admin`, under **Controls** ([ADMIN.md](ADMIN.md)). It works at once. The `PLAN_*` lines in `infra/.env` are only the starting values.

## Update automatically

Every push to `main` runs the tests on GitHub (`.github/workflows/deploy.yml`), then `infra/deploy.sh` on the server. It builds next to the running site, switches, and checks the real site. If the build or the check fails, the old version stays or comes back, and the run is red on GitHub's **Actions** tab. Database changes are not rolled back. Changes to `infra/.env` are never sent by git: change it on the server, then run the update. What is automatic and what is not: [UPDATING.md](UPDATING.md).

Setup, once:

1. Make a key without a password: `ssh-keygen -t ed25519 -C tweenly-deploy -f tweenly_deploy`.
2. Add this as one line to `~/.ssh/authorized_keys` on the server. The key can then only start an update:
   ```
   command="cd ~/tweenly && { [ -f infra/deploy.sh ] || git pull -q --ff-only; } && bash infra/deploy.sh",restrict PUBLIC_KEY
   ```
3. GitHub repo -> **Settings -> Secrets and variables -> Actions**: add the private key as `DEPLOY_SSH_KEY`, then delete it from your PC.
4. Security group: SSH (22) from anywhere, because GitHub's addresses change. Only keys can log in.
5. For another server, change the hostname and `SERVER_IDENTITY` in `deploy.yml` (`ssh-keyscan -t ed25519 HOST`).

## Update by hand

```bash
bash ~/tweenly/infra/deploy.sh
```

It does the same, with the same way back. Either way, an update waits up to 10 minutes for videos in progress; one that takes longer fails.

Don't run the app on your PC with the live database URLs: job-service marks every unfinished video as failed when it starts. Use separate Neon databases there.

## If something fails

```bash
docker compose -f infra/docker-compose.yml -f infra/docker-compose.prod.yml logs --tail=100 SERVICE
```

| Problem | Check |
| --- | --- |
| No HTTPS certificate (caddy logs) | DuckDNS IP, `DOMAIN`, and the security group rules for 80 and 443 |
| Site times out but Caddy is running | The security group, and that the instance still has the IP DuckDNS points to |
| A Java service keeps restarting | The database URLs in `infra/.env`; `JOB_SERVICE_MEM_LIMIT` (5g on 8 GB) |
| Pro says "Not available right now" | **Controls** on `/admin`: Pro and Pro payments are on. Then `ADMIN_EMAIL` and `ADMIN_PASSWORD` in `infra/.env`, and a file named exactly `gcash.png` or `maya.png` in `infra/payment-qr/` |
| `/admin` says the login is off | `ADMIN_EMAIL` and `ADMIN_PASSWORD` (at least 12 characters) in `infra/.env`, then the start command again |
| No Telegram message | `backend` logs for `telegram alert failed`; send your bot a message first |
| No email alert | `backend` logs for `[email]`: usually a wrong `BREVO_API_KEY`, an unverified `EMAIL_FROM`, or an IP address Brevo blocked. Check spam too |
| Disk is full | `df -h`; delete old videos in the app; `docker image prune` |

The site is public: anyone can upload as a guest within the guest limits, and uploads (500 MB each at most) use your disk. Videos are never deleted automatically.
