# Setting up a shop

From an empty Ubuntu machine to the first sale. Follow the steps in order, once.

> **The shop has no automatic backup yet.** If the disk of the machine breaks, the products, orders and stock are lost. Until a backup is added, copy the data by hand with the command under "Updating", and keep the copy on another device.

## What you need

- A machine that stays on, with 64-bit Ubuntu 26.04 or later and an internet connection. It needs 3 GB of memory and 20 GB of disk or more. An old machine is enough.
- Your own domain, such as `example.com`.
- A Google account for the owner.
- A Cloudflare account. Its picture storage has a free monthly amount, but you must add a subscription to use it. See the [prices](https://developers.cloudflare.com/r2/pricing/).

This guide uses `shop.example.com` for the shop and `pictures.example.com` for its pictures. Write your own names in their place.

Keep a private note open, such as in a password manager. Steps 3 to 5 give you values for step 6, and some of them are shown only once.

The screens of Cloudflare and Google change. If a button has another name, open the link in that step.

## 1. Prepare the machine

Open a terminal on the machine and check its processor:

```sh
grep -cE 'sse4_2|asimd' /proc/cpuinfo
```

A number above 0 is right. With 0, the machine is too old: pictures need an Intel or AMD processor with SSE4.2, which most have since 2011, or a 64-bit ARM processor.

Install Docker with the commands under "Install using the apt repository" in [Docker's guide for Ubuntu](https://docs.docker.com/engine/install/ubuntu/). Then check it:

```sh
sudo docker compose version
```

It prints a version, such as `v5.1.3`. Docker starts by itself when the machine starts, and starts the shop with it.

## 2. Put the domain on Cloudflare

In the [Cloudflare dashboard](https://dash.cloudflare.com), add your domain and choose the free plan. Cloudflare gives you two nameservers. Write them in place of the old ones on the website where you bought the domain. The full steps are in [Cloudflare's guide](https://developers.cloudflare.com/fundamentals/manage-domains/add-site/).

Wait until the dashboard shows the domain as active. This can take a day.

**Also when your domain was on Cloudflare before:** open the domain, go to **SSL/TLS > Edge Certificates**, and turn on [**Always Use HTTPS**](https://developers.cloudflare.com/ssl/edge-certificates/additional-options/always-use-https/). Without it, the shop also opens on `http://`, which is not encrypted. It works for every name of the domain. If another name must stay on `http://`, make a [redirect rule](https://developers.cloudflare.com/rules/url-forwarding/examples/redirect-admin-https/) for the shop's name only.

## 3. Make the tunnel

The tunnel brings visitors from Cloudflare to your machine. You do not open any port, and it works from a shop or a home. Cloudflare gives visitors HTTPS, and the tunnel is encrypted up to your machine.

1. In the dashboard, open **Networking > Tunnels** and choose **Create Tunnel**. Name it `shop`.
2. Cloudflare shows a command that holds a long text starting with `eyJ`. This is the token. Copy only the token to your note, as `TUNNEL_TOKEN`. Do not run the command: the shop runs the tunnel itself.
3. Open the tunnel, then **Routes > Add route > Published application**. Choose the name `shop` and your domain, and write this **Service URL**:

    ```text
    http://api:3000
    ```

The tunnel shows as not connected until step 7. More in [Cloudflare's guide](https://developers.cloudflare.com/tunnel/get-started/).

Cloudflare may add its own visitor counting, Web Analytics, to the pages. The shop blocks that script, so it counts nothing and only leaves an error in the browser's console. To turn it off for the shop, open the domain, then **Rules > Overview > Create rule > Configuration Rule**. Choose the requests whose **Hostname** equals `shop.example.com`, add the setting [**Disable Real User Monitoring (RUM)**](https://developers.cloudflare.com/rules/configuration-rules/settings/#disable-real-user-monitoring-rum), and choose **Deploy**.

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
3. In **Clients**, choose **Create client**, then **Web application**. Under **Authorized redirect URIs** add this address with your own name, exactly, without a slash at the end:

    ```text
    https://shop.example.com/api/public/auth/google/callback
    ```

4. Copy the **Client ID** (`GOOGLE_CLIENT_ID`) and the **Client secret** (`GOOGLE_CLIENT_SECRET`) to your note now, because the secret is [shown only once](https://support.google.com/cloud/answer/6158849).

Google can take from five minutes to a few hours to accept a new address.

The app can stay in **Testing**. The shop asks Google only for the name, email and profile, and for these Google [needs no list of test users, shows no warning and does not end the sign-in after seven days](https://support.google.com/cloud/answer/15549945). **Publish app** in **Audience** is optional, and Google may first ask for the address of a home page and a privacy policy.

## 6. Write the settings

On the machine, make a folder and download the two files of the shop. **Run this once only.** Running it again replaces `.env` and loses what you wrote in it:

```sh
mkdir -p ~/shop
cd ~/shop
curl -fLO https://raw.githubusercontent.com/maytham553/shop/main/deploy/compose.yaml
curl -fL https://raw.githubusercontent.com/maytham553/shop/main/deploy/.env.example -o .env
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
- Without a tunnel, delete both lines `COMPOSE_PROFILES` and `TUNNEL_TOKEN`.
- Leave `VERSION` empty. The shop then runs the newest version, and changes it only when you follow "Updating".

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

## 8. The first sale

1. In the admin, open **Products** and add a product with its picture and price.
2. Open the product and add stock, with the number of pieces and the wholesale price.
3. Open `https://shop.example.com` on a phone, add the product to the cart and buy it. WhatsApp opens with the order.
4. Send the message to the shop, open its link as a staff member and confirm the order.

**Search words:** customers often write an English name in Arabic letters. If a product's name is only in Latin letters, such as "iPhone", write its Arabic spelling, "ايفون", in the search words of the product. Otherwise that search does not find it.

## Appearing in Google

Google finds a new shop slowly by itself. Google Search Console is free, tells Google about the shop, and shows what customers searched for. Do this when these are true:

- The products have their prices and stock. Otherwise Google first sees a shop where everything costs 0 or is sold out.
- The machine stays on all day, and the address will not change. If the shop is often closed, Google visits it less, and in the end removes its pages.
- The shop's settings in the admin say what the shop sells. This is optional, but it tells Google more than the shop's name.

Then:

1. Open [Search Console](https://search.google.com/search-console/welcome) with the owner's Google account, and [add a property](https://support.google.com/webmasters/answer/34592) of the kind **Domain property**. Write your domain only, such as `example.com`. It covers `shop.example.com` too.
2. Google asks for [proof that the domain is yours](https://support.google.com/webmasters/answer/9008080). If Cloudflare is in its list, choose it and sign in. Otherwise choose **Any DNS provider** and copy the text that starts with `google-site-verification=`. In the Cloudflare dashboard, open the domain, then **DNS > Records > Add record**. Choose the type **TXT**, write `@` as the name, paste the text as the content, and save.
3. Go back to Google and choose **Verify**. If it fails, try again after a day. Never delete this record, even after it works.
4. Open [**Sitemaps**](https://support.google.com/webmasters/answer/7451001), write the whole address `https://shop.example.com/sitemap.xml`, and choose **Submit**. The shop keeps this list of its products up to date by itself, so you send it once.
5. Write `https://shop.example.com/` in the bar at the top, and choose [**Request indexing**](https://support.google.com/webmasters/answer/9012289).

The first pages can take from some days to some weeks to appear, and [repeating the request does not make it faster](https://developers.google.com/search/docs/crawling-indexing/ask-google-to-recrawl). Google does not promise to show every page.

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
| Google refuses an account before the shop opens | In [Audience](https://console.cloud.google.com/auth/audience), add its email under **Test users** and try again |
| "Account not found." | You signed in with an account other than `OWNER_EMAIL` |
| A logo or picture is not saved | Read the log of `api`. Usually a value from step 4 is wrong |
| A logo is saved but does not appear | `PICTURES_URL` is wrong, or its domain is not active yet in the bucket's settings |

After every change in `.env`, start again with `sudo docker compose up -d --wait`.

**Order links from WhatsApp:** open them in the phone's normal browser, such as Chrome or Safari. Google refuses to sign in inside another app.

## During an attack

If somebody floods the shop with requests and it becomes very slow or stops answering:

1. In the [Cloudflare dashboard](https://dash.cloudflare.com), open your domain. On its overview page, under **Quick Actions**, turn on [**Under Attack Mode**](https://developers.cloudflare.com/fundamentals/reference/under-attack-mode/).
2. Turn it off when the attack ends.

While it is on, each visitor first sees a Cloudflare page for up to five seconds. A program that is not a browser cannot pass, so a link shared in WhatsApp may show no picture. This works only when visitors come through Cloudflare.

## Printing invoices

Choose the paper in the shop's settings: A4 or an 80 mm receipt. Then check these in the print window of the browser, once for each printer:

- **Paper size:** A4 for A4. For a receipt, the 80 mm roll of the printer.
- **Scale:** 100%, or "Default".
- **Headers and footers:** off. Otherwise the browser prints the date and the address of the page.

If a receipt comes out small on a large page, the browser or the printer ignored the size of the page. Choose the 80 mm paper in the printer's own settings on the computer.

## Updating

First copy the data, because an update can change the database:

```sh
cd ~/shop
sudo docker compose exec -T postgres pg_dump -U shop -Fc shop > "shop-$(date +%F-%H%M).dump"
ls -lh *.dump
```

If the command prints an error, or the new file has the size `0`, stop here and ask for help. The file holds the phone numbers and addresses of customers, so keep a copy on another device of yours, and send it to nobody. The pictures are not in it: they stay in the picture storage.

Then print the version you have now, such as `1.2.0`, and write it down:

```sh
sudo docker inspect shop-api-1 --format '{{ index .Config.Labels "org.opencontainers.image.version" }}'
```

If the [notes of a version](https://github.com/maytham553/shop/releases) say that `compose.yaml` changed, download it again. Your settings are in `.env`, and they stay:

```sh
cd ~/shop
curl -fLO https://raw.githubusercontent.com/maytham553/shop/main/deploy/compose.yaml
```

If `VERSION` in `.env` has a number, write the number of the new version there first. Otherwise the shop stays on the old one without a message.

Then update:

```sh
cd ~/shop
sudo docker compose pull
sudo docker compose up -d --wait
```

The shop closes for a moment, finishes the requests that are open, and changes its database by itself if the new version needs it.

If the last command ends with an error, see which part it names, and read its log as in "When something is wrong".

The copy of the data is for the worst case. This guide does not yet explain how to bring it back, so ask for help on the [project's page](https://github.com/maytham553/shop/issues) and do not delete anything.

Go back to the version you had only if the log of `api` says `Failed query`. The change to the database then failed. Such a change is made completely or not at all, so nothing is lost. Write the number you wrote down after `VERSION=` in `.env`, and start again:

```sh
VERSION=1.2.0
```

Leave `VERSION` empty again when a corrected version is out.

In every other case do not go back, because the database may already be changed, and an older version could write wrong data in it. Correct the reason, or ask for help on the project's page.

Old versions stay on the disk. This removes them and does not touch your data:

```sh
sudo docker image prune
```

## Stopping, and what is dangerous

`sudo docker compose stop` stops the shop, and `sudo docker compose up -d --wait` starts it again. Nothing is lost.

All products, orders and stock are in one Docker volume named `shop_postgres`. Whoever deletes it deletes the shop, and only a copy you made can help. So:

- Never add an option to `docker compose down`. Some of them delete volumes.
- Never run a command that has both `docker` and `volume` in it, if you do not know exactly what it does.
- Never change the number in `postgres:18-alpine` inside `compose.yaml`. A newer PostgreSQL does not read the old data by itself.

## To check before customers come

These were not tried on a real shop yet. Try them once, in this order:

1. Every step of this guide on your machine, from the first one.
2. The tunnel: the shop opens on a phone that is not on your network.
3. The button of Cloudflare's protection in "During an attack". Only find it, and do not turn it on.
4. Signing in with Google, as the owner and as a sales person.
5. The picture storage: a logo and a product picture appear on a phone.
6. A restart of the machine: the shop comes back by itself.
7. Memory with `sudo docker stats --no-stream`, and how fast the store opens on a phone.
8. The largest picture you have, from the phone's camera.
9. The reports, after many orders.
10. A product link shared in WhatsApp and in Facebook: the name and the picture appear.
11. An order link opened from WhatsApp, on Android and on iPhone.
12. A cart with 30 different products: WhatsApp opens with the whole message.
13. The A4 invoice and the 80 mm receipt on the real printers.
14. The store and the admin in Safari and in Firefox.
15. Labels on the real label paper, read by the camera.
16. The camera on Android and on iPhone, also in poor light.
