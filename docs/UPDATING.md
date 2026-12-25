# Updating the live site

The site runs on one AWS server. Your PC can be off.

## Do I need SSH?

This assumes automatic updates are set up ([DEPLOY_AWS.md](DEPLOY_AWS.md), "Update automatically"). Until then, every change needs command **B**.

| What changed | SSH? | What to do |
| --- | --- | --- |
| Code: frontend, backend, Java, Python | **No** | Commit and push to `main` |
| `docker-compose` files, `Caddyfile`, Dockerfiles | **No** | Commit and push to `main` |
| Database tables or columns added in the Java code | **No** | Commit and push. They are added at startup |
| `infra/.env`: passwords, keys, price, plan limits, alerts | **Yes** | **A**, then **B** |
| A new setting in the code that reads `infra/.env` | **Yes** | **A** first, then commit and push |
| GCash or Maya QR image | **Yes** | **C**. No restart |
| The update is red on GitHub | **Maybe** | Fix the code and push again. Read the logs with **D** if you need the reason |
| The site is down | **Yes** | **D** |
| Ubuntu says "System restart required" | **Yes** | **E**, about once a month |

Git never sends `infra/.env` or the QR images. That is on purpose: the repository is public.

## Normal update

1. Commit and push to `main`. In VS Code, committing also pushes when `git.postCommitCommand` is `push`.
2. Watch the **Actions** tab on GitHub. Green: the new version is live. Red: a test failed and nothing changed, or the new version did not work and the old one was kept or put back. The last lines say which.

It is not instant: the tests run first, then the server builds. Before switching, it waits up to 10 minutes for videos in progress. A video that takes longer fails, so push big changes when the site is quiet.

## Commands

Run these in PowerShell on your PC (`PS C:\`), from the project folder. Set these two first, in every new window:

```powershell
$key = "C:\path\to\tweenly.pem"
$server = "ubuntu@tweenly.jianofreo.com"
```

**A. Send the settings file**

```powershell
scp -i $key infra\.env "${server}:~/tweenly/infra/.env"
```

**B. Update now**

```powershell
ssh -i $key $server "bash ~/tweenly/infra/deploy.sh"
```

It puts the old code back when something fails, but not the old `infra/.env`. Keep a copy of the working one before you change it.

**C. Send a QR image** (the name must be `gcash.png` or `maya.png`)

```powershell
scp -i $key gcash.png "${server}:~/tweenly/infra/payment-qr/"
```

**D. See what is running, and the logs**

```powershell
ssh -i $key $server "docker ps"
ssh -i $key $server "cd ~/tweenly && docker compose -f infra/docker-compose.yml -f infra/docker-compose.prod.yml logs --tail=100"
ssh -i $key $server "tail -n 100 ~/tweenly-deploy/failed.log"
```

The last one is the log of the last update that did not work. Logs can contain visitors' emails: don't post them publicly.

**E. Install system updates and restart the server** (the site is down for a moment and comes back by itself)

```powershell
ssh -i $key $server "sudo apt-get update && sudo apt-get upgrade -y && sudo reboot"
```

## If SSH does not connect

| Message | Fix |
| --- | --- |
| `Connection timed out` | AWS: the server is running, still has its Elastic IP, and the SSH rule allows your address |
| `UNPROTECTED PRIVATE KEY FILE` | `icacls $key /reset`, then `icacls $key /inheritance:r /grant:r "$($env:USERNAME):R"` |
| `Permission denied (publickey)` | Wrong `.pem` file |
| `Identity file ... not accessible` | Wrong path, or you are already on the server (the line starts with `ubuntu@`) |

## Don't

- Don't run the app on your PC with the live database URLs. When job-service starts, it marks every unfinished video as failed, also the ones on the live site.
- Don't edit code on the server. Updates stop until it is undone.
- Don't commit `infra/.env`, a `.pem` file or a QR image.
