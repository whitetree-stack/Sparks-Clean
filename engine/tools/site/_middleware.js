// Cloudflare Pages Function: a password in front of every file of the hosted game (`npm run site`).
//
// The password is the site's SITE_PASSWORD secret, set once with
//   npx wrangler pages secret put SITE_PASSWORD --project-name <project>
// With no secret set, the site is open to anyone who has its link.
//
// The right password leaves a cookie that lasts about a year, so it is typed once per browser. Changing the
// password signs every browser out.

const COOKIE = "sparks_pass";
const YEAR = 400 * 24 * 60 * 60; // the longest a browser keeps a cookie

async function tokenFor(password) {
  const bytes = new TextEncoder().encode(`sparks-of-the-beacon:${password}`);
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function cookieOf(request) {
  for (const part of (request.headers.get("cookie") ?? "").split(";")) {
    const [name, ...value] = part.trim().split("=");
    if (name === COOKIE) return value.join("=");
  }
  return null;
}

const page = (wrong) => `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow"><title>Sparks of the Beacon</title>
<style>
  html, body { height: 100%; margin: 0; }
  body { display: grid; place-items: center; background: radial-gradient(circle at 50% 35%, #2b2f4a, #0d0f1a 70%);
    color: #f3e9cf; font: 28px/1.4 Georgia, serif; }
  form { text-align: center; padding: 2em 3em; border: 2px solid #c9a24a; border-radius: 18px; background: #151827cc; }
  h1 { margin: 0 0 .2em; font-size: 2em; color: #ffd98a; letter-spacing: .04em; }
  p { margin: .4em 0 1em; }
  input, button { font: inherit; padding: .4em .7em; border-radius: 10px; }
  input { width: 12em; border: 2px solid #c9a24a; background: #0d0f1a; color: #fff; text-align: center; }
  button { margin-left: .4em; border: 0; background: #ffd98a; color: #1b1b2b; font-weight: bold; }
  input:focus, button:focus { outline: 5px solid #ff8a6b; outline-offset: 3px; }
  .wrong { color: #ff9b8a; }
</style></head>
<body><form method="post" action="/__pass">
  <h1>Sparks of the Beacon</h1>
  <p class="${wrong ? "wrong" : ""}">${wrong ? "That's not quite it. Try again!" : "Type the secret word to begin."}</p>
  <input name="password" type="password" autocomplete="current-password" autofocus aria-label="Secret word">
  <button type="submit">Play</button>
</form></body></html>`;

const html = (body, status = 200, headers = {}) =>
  new Response(body, { status, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", ...headers } });

/** How long the browser keeps a file before asking again. The code's file names change with every build. */
function cacheFor(path) {
  if (path.startsWith("/assets/")) return "public, max-age=31536000, immutable";
  if (/^\/(images|audio|clips)\//.test(path)) return "private, max-age=86400, stale-while-revalidate=2592000";
  return "no-cache";
}

/** The file, with caching set and search engines told to stay away. */
async function serve(next, path) {
  const response = await next();
  if (!response.ok) return response;
  const out = new Response(response.body, response);
  out.headers.set("cache-control", cacheFor(path));
  out.headers.set("x-robots-tag", "noindex, nofollow");
  return out;
}

export async function onRequest({ request, env, next }) {
  const url = new URL(request.url);
  const password = env.SITE_PASSWORD;
  if (!password) return serve(next, url.pathname);
  // Case and stray spaces don't matter: it's typed with a controller.
  const normal = (word) => word.trim().toLowerCase();
  const token = await tokenFor(normal(password));

  if (url.pathname === "/__pass" && request.method === "POST") {
    const form = await request.formData();
    if ((await tokenFor(normal(String(form.get("password") ?? "")))) !== token) return html(page(true), 401);
    return new Response(null, {
      status: 303,
      headers: { location: "/", "set-cookie": `${COOKIE}=${token}; Max-Age=${YEAR}; Path=/; Secure; HttpOnly; SameSite=Lax` },
    });
  }

  if (cookieOf(request) === token) return serve(next, url.pathname);
  // The page itself gets the password form; any other file is simply refused.
  const wantsPage = url.pathname === "/" || url.pathname.endsWith(".html");
  return wantsPage ? html(page(false), 401) : new Response("Not allowed", { status: 403, headers: { "cache-control": "no-store" } });
}
