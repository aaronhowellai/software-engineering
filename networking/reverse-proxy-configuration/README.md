# NGINX Reverse Proxy Configuration (Code Kata)

I completed this exercise as a small networking code kata to practice configuring **NGINX** as a reverse proxy in front of a **Node.js** HTTP server. I ran it locally on macOS via Homebrew so the setup stays lightweight and reproducible without spinning up a cloud VM, while using the exact same upstream routing and proxy header pattern used on a Linux/Linode server.

## What I Built

- A minimal Node.js HTTP server (`app.js`) listening on `127.0.0.1:3000` that echoes the incoming request details and forwarded headers (`X-Real-IP`, `X-Forwarded-For`).
- An NGINX server block (`/opt/homebrew/etc/nginx/servers/reverse-proxy.conf`) listening on port `8081` that proxies traffic to `http://127.0.0.1:3000` and sets standard forwarding headers.
- Before/after verification showing that direct requests to `:3000` have no proxy headers, while requests through `:8081` pass through `nginx/1.31.11` with forwarding headers populated.

## 5 Benefits & Use Cases of a Reverse Proxy

Inspired by TechWorld with Nana's [NGINX Explained - What is Nginx](https://www.youtube.com/watch?v=iInUBOVeBCc) and the Linode [How to Set Up an NGINX Reverse Proxy](https://youtu.be/B62QSbPhh1s) walkthrough:

- **Security & Origin Masking:** Hides internal backend ports, IPs, and app structure behind a single public-facing edge server.
- **Load Balancing:** Distributes incoming requests across multiple backend instances (e.g., round robin, least connections) and skips unhealthy nodes.
- **SSL/TLS Termination:** Handles HTTPS encryption/decryption at NGINX so backend services do not have to manage certificates individually.
- **Caching & Static Asset Serving:** Serves cached responses and static files (HTML, CSS, JS, images) directly without hitting the backend runtime.
- **Single Entry Point / Request Routing:** Routes different paths or hosts to separate services (e.g., `/api` to Node.js and `/` to a frontend) through one port.

## Walkthrough

| Direct to Node.js (`:3000`) | Default NGINX (`:8080`) | Proxied via NGINX (`:8081`) |
|---|---|---|
| <img src="docs/screenshots/Screenshot%202026-12-26%20at%2017.28.56.png" alt="Direct response from Node.js on localhost:3000 with proxy headers not set" width="250" /> | <img src="docs/screenshots/Screenshot%202026-12-26%20at%2017.29.17.png" alt="Default Welcome to nginx! page on localhost:8080" width="250" /> | <img src="docs/screenshots/Screenshot%202026-12-26%20at%2017.34.11.png" alt="Proxied response via NGINX on localhost:8081 showing X-Real-IP and X-Forwarded-For set" width="250" /> |

<p align="left">
  <img src="docs/screenshots/Screenshot%202026-12-26%20at%2017.33.42.png" alt="Terminal session configuring NGINX reverse proxy, running nginx -t, reloading, and verifying with curl" width="100%" />
</p>

## Commands I Ran

```bash
# 1. Start the Node.js backend on 127.0.0.1:3000
node app.js

# 2. Start NGINX via Homebrew (default page on :8080)
brew services start nginx

# 3. Add the reverse proxy server block on :8081
cat <<'NGINX' > /opt/homebrew/etc/nginx/servers/reverse-proxy.conf
server {
    listen 8081;
    server_name localhost;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
NGINX

# 4. Validate config syntax and reload NGINX
nginx -t && nginx -s reload

# 5. Verify proxied response and injected headers
curl -i http://localhost:8081
