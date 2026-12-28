# Setting up a shop

From an empty Ubuntu machine to the first setup screen. Follow the steps in order, once.

> **For trying only.** Do not open the shop to customers yet. Limits against abuse and a tested backup are still missing.

## What you need

- A machine that stays on, with 64-bit Ubuntu 22.04 or later and an internet connection. A machine of 2015 with 4 GB of memory is the target.
- Your own domain, such as `example.com`.
- A Google account for the owner.
- A Cloudflare account. Its picture storage has a free monthly amount, but you must add a subscription to use it. See the [prices](https://developers.cloudflare.com/r2/pricing/).

This guide uses `shop.example.com` for the shop and `pictures.example.com` for its pictures. Write your own names in their place.

Keep a private note open, such as in a password manager. Steps 3 to 5 give you values for step 6, and some of them are shown only once.

The screens of Cloudflare and Google change. If a button has another name, open the link in that step.

## 1. Prepare the machine

Open a terminal on the machine and check its processor:

```sh
grep -c sse4_2 /proc/cpuinfo
```

A number above 0 is right. With 0, the machine is too old to process pictures.

Install Docker with the commands under "Install using the apt repository" in [Docker's guide for Ubuntu](https://docs.docker.com/engine/install/ubuntu/). Then check it:

```sh
sudo docker compose version
```

It prints a version, such as `v5.1.3`. Docker starts by itself when the machine starts, and starts the shop with it.

## 2. Put the domain on Cloudflare

In the [Cloudflare dashboard](https://dash.cloudflare.com), add your domain and choose the free plan. Cloudflare gives you two nameservers. Write them in place of the old ones on the website where you bought the domain. The full steps are in [Cloudflare's guide](https://developers.cloudflare.com/fundamentals/manage-domains/add-site/).

Wait until the dashboard shows the domain as active. This can take a day.

Then open the domain, go to **SSL/TLS > Edge Certificates**, and turn on [**Always Use HTTPS**](https://developers.cloudflare.com/ssl/edge-certificates/additional-options/always-use-https/).

## 3. Make the tunnel

The tunnel brings visitors from Cloudflare to your machine. You do not open any port, and it works from a shop or a home. Cloudflare gives visitors HTTPS, and the tunnel is encrypted up to your machine.

1. In the dashboard, open **Networking > Tunnels** and choose **Create Tunnel**. Name it `shop`.
2. Cloudflare shows a command that holds a long text starting with `eyJ`. This is the token. Copy only the token to your note, as `TUNNEL_TOKEN`. Do not run the command: the shop runs the tunnel itself.
3. Open the tunnel, then **Routes > Add route > Published application**. Choose the name `shop` and your domain, and write this **Service URL**:

    ```text
    http://api:3000
    ```

The tunnel shows as not connected until step 7. More in [Cloudflare's guide](https://developers.cloudflare.com/tunnel/get-started/).

**Without a tunnel:** the shop listens on `127.0.0.1:3000`, which only the machine itself can reach. Your own web server must receive HTTPS and pass it there. This guide does not explain that way.

## 4. Make the picture storage

1. In the dashboard, open [**R2 object storage**](https://developers.cloudflare.com/r2/get-started/) and add the subscription if it asks.
2. Choose **Create bucket** and name it, such as `shop-pictures`. The name is `S3_BUCKET`.
3. Open the bucket, then **Settings > Custom Domains > Add**. Write `pictures.example.com` and confirm. This is `PICTURES_URL`, written as `https://pictures.example.com`. Do not use the `r2.dev` address: Cloudflare [limits it](https://developers.cloudflare.com/r2/buckets/public-buckets/).
4. Go back to the R2 overview. Beside **API Tokens** choose **Manage**, then **Create Account API token**. Choose the permission **Object Read & Write**, and apply it to this bucket only. If it asks when the token ends, choose never.
5. Copy these values to your note now, because the secret is shown only once:
    - **Access Key ID** is `S3_ACCESS_KEY_ID`.
    - **Secret Access Key** is `S3_SECRET_ACCESS_KEY`.
    - The address for S3 clients is `S3_ENDPOINT`. It looks like `https://<account id>.r2.cloudflarestorage.com`, with nothing after `.com`.

More in [Cloudflare's guide to R2 tokens](https://developers.cloudflare.com/r2/api/tokens/).

## 5. Make the Google app

Staff sign in with Google. Each shop needs its own Google app, and it is free.

1. Open [Google Auth Platform](https://console.cloud.google.com/auth/clients) and create a project when it asks. Name it after your shop.
2. Fill in the app's name and your email. For the audience choose **External**. Do not add a logo, because Google then asks to review the app.
3. In **Audience**, choose **Publish app**.
4. In **Clients**, choose **Create client**, then **Web application**. Under **Authorized redirect URIs** add this address with your own name, exactly, without a slash at the end:

    ```text
    https://shop.example.com/api/public/auth/google/callback
    ```

5. Copy the **Client ID** (`GOOGLE_CLIENT_ID`) and the **Client secret** (`GOOGLE_CLIENT_SECRET`) to your note now, because the secret is [shown only once](https://support.google.com/cloud/answer/6158849).

Google can take from five minutes to a few hours to accept a new address.

## 6. Write the settings

On the machine, make a folder and download the two files of the shop. **Run this once only.** Running it again replaces `.env` and loses what you wrote in it:

```sh
mkdir ~/shop
cd ~/shop
curl -fLO https://raw.githubusercontent.com/owner/shop/main/deploy/compose.yaml
curl -fL https://raw.githubusercontent.com/owner/shop/main/deploy/.env.example -o .env
chmod 600 .env
```

Make the password of the database. **Run this once only.** You do not need to know the password:

```sh
echo "DATABASE_PASSWORD=$(openssl rand -hex 32)" >> .env
```

A new password later does not change the existing database, and the shop would stop opening.

Open the file, and write each value from your note directly after its `=`, without spaces:

```sh
nano .env
```

- `SITE_URL` is the address of the shop, such as `https://shop.example.com`.
- `OWNER_EMAIL` is the Google account the owner signs in with. Keep the email of the first sign-in here, even if that account changes its email later.
- Without a tunnel, delete the lines `COMPOSE_PROFILES` and `TUNNEL_TOKEN`.

Save with Ctrl+O and Enter, and close with Ctrl+X.

This file holds the keys of your shop. Keep a copy in a password manager, and never send it to anyone.

## 7. Start

```sh
cd ~/shop
sudo docker compose up -d --wait
```

The first time takes some minutes. It is ready when the command ends without an error.

Open `https://shop.example.com/admin/` and sign in with the owner's Google account. The first setup opens. Add a logo there, which also tests the picture storage. The logo must appear on the screen.

Until the setup is saved, the store itself shows that it is not open yet.

## When something is wrong

Read what the shop says:

```sh
cd ~/shop
sudo docker compose logs --tail 50 api
```

| What you see | What to do |
| --- | --- |
| `write it in .env with the command in the setup guide` | The line `DATABASE_PASSWORD` is missing. Do that part of step 6 |
| `Invalid environment variables`, with a name under it | That value in `.env` is missing or has a wrong form. Correct it and start again |
| `password authentication failed` | `DATABASE_PASSWORD` changed after the first start. Put the old one back |
| The shop's address does not open | Read `sudo docker compose logs --tail 50 cloudflared`. If it says `token is not valid`, `requires the ID or name of the tunnel` or `Failed to get tunnel`, correct `TUNNEL_TOKEN` and start again. Otherwise check the route in step 3 |
| `container` … `is unhealthy` when starting | Read the log of the part it names, `api`, `postgres` or `cloudflared`. The reason is in this table |
| Google says `redirect_uri_mismatch` | The address in step 5 differs from `SITE_URL`. It may also be too new: wait and try again |
| "Account not found." | You signed in with an account other than `OWNER_EMAIL` |
| A logo or picture is not saved | Read the log of `api`. Usually a value from step 4 is wrong |
| A logo is saved but does not appear | `PICTURES_URL` is wrong, or its domain is not active yet in the bucket's settings |

After every change in `.env`, start again with `sudo docker compose up -d --wait`.

**Order links from WhatsApp:** open them in the phone's normal browser, such as Chrome or Safari. Google refuses to sign in inside another app.

## Printing invoices

Choose the paper in the shop's settings: A4 or an 80 mm receipt. Then check these in the print window of the browser, once for each printer:

- **Paper size:** A4 for A4. For a receipt, the 80 mm roll of the printer.
- **Scale:** 100%, or "Default".
- **Headers and footers:** off. Otherwise the browser prints the date and the address of the page.

If a receipt comes out small on a large page, the browser or the printer ignored the size of the page. Choose the 80 mm paper in the printer's own settings on the computer.

## Updating

First print the version you have now, such as `1.2.0`, and write it down:

```sh
sudo docker inspect shop-api-1 --format '{{ index .Config.Labels "org.opencontainers.image.version" }}'
```

Then update:

```sh
cd ~/shop
sudo docker compose pull
sudo docker compose up -d --wait
```

The shop closes for a moment, finishes the requests that are open, and changes its database by itself if the new version needs it.

If the last command ends with an error, see which part it names, and read its log as in "When something is wrong".

Go back to the version you had only if the log of `api` says `Failed query`. The change to the database then failed. Such a change is made completely or not at all, so nothing is lost. Add the number you wrote down to `.env`, and start again:

```sh
VERSION=1.2.0
```

Remove that line when a corrected version is out.

In every other case do not go back, because the database may already be changed, and an older version could write wrong data in it. Correct the reason, or ask for help on the [project's page](https://github.com/owner/shop/issues).

Old versions stay on the disk. This removes them and does not touch your data:

```sh
sudo docker image prune
```

## Stopping, and what is dangerous

`sudo docker compose stop` stops the shop, and `sudo docker compose up -d --wait` starts it again. Nothing is lost.

All products, orders and stock are in one Docker volume named `shop_postgres`. Whoever deletes it deletes the shop, and nothing brings it back. So:

- Never add an option to `docker compose down`. Some of them delete volumes.
- Never run a command that has both `docker` and `volume` in it, if you do not know exactly what it does.
- Never change the number in `postgres:18-alpine` inside `compose.yaml`. A newer PostgreSQL does not read the old data by itself.
