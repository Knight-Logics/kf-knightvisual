import {
  installStudio,
  openProject,
  draft,
  resetDraft,
  studioView,
  savedProjects,
  removeProject,
  preserveDraft,
  restoreDraft,
  clearStudio,
} from "./studio.js";

export const el = (selector) => document.querySelector(selector);
export const html = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch],
  );
export const icon = (name, size = 20) =>
  `<svg class="icon" width="${size}" height="${size}" aria-hidden="true"><use href="/assets/icons.svg#${name}"></use></svg>`;
export const state = {
  user: null,
  preview: false,
  mode: location.hostname === "127.0.0.1" ? "test" : "live",
  example: 0,
};
export const examples = [
  {
    id: "pool",
    name: "Pool & patio",
    service: "Backyard pool installation",
    city: "Clearwater",
    business: "Tidewater Outdoor Co.",
    notes:
      "Replaced patchy turf with a new pool, limestone deck and a shaded patio. Added warm landscape lighting and a fire feature for evenings outside.",
  },
  {
    id: "kitchen",
    name: "Kitchen remodel",
    service: "Kitchen renovation",
    city: "Tampa",
    business: "Oak & Stone Interiors",
    notes:
      "Replaced dated oak cabinets with walnut fronts and added a stone island. Soft pendant lighting brings the new work surfaces into focus.",
  },
  {
    id: "house",
    name: "Exterior refresh",
    service: "Exterior renovation",
    city: "Safety Harbor",
    business: "Pine Street Exteriors",
    notes:
      "Replaced worn siding, added a cedar garage door and rebuilt the front walk. New lighting brings out the timber along the porch.",
  },
];
export const photos = (i, side) => "/assets/" + examples[i].id + "-" + side + ".webp";
const logo = `<a class="logotype" href="/" aria-label="KnightVisual home"><img src="/assets/mark.svg" width="34" height="34" alt="">Knight<span>Visual</span></a>`;
const plans = [
  {
    id: "starter",
    name: "10 projects",
    cost: 29,
    summary: "For independent contractors",
    items: ["10 new projects a month", "Branded graphics in four sizes", "Social captions and alt text"],
  },
  {
    id: "crew",
    name: "50 projects",
    cost: 59,
    summary: "For busy crews",
    items: ["50 new projects a month", "All the 10-project features", "Carousel, Reel and website copy"],
  },
  {
    id: "managed",
    name: "Posting help",
    cost: 99,
    summary: "For a hands-on partner",
    items: [
      "A personal review of your posts",
      "Scheduling by agreement",
      "Posting only to approved accounts",
    ],
  },
];
let notificationTimer;
export function notify(message) {
  const node = el("#toast");
  node.textContent = message;
  node.classList.add("visible");
  clearTimeout(notificationTimer);
  notificationTimer = setTimeout(() => node.classList.remove("visible"), 4500);
}
export async function api(path, data) {
  if (path === "captions") return (await import("./copy.js")).write(data);
  if (data && state.user) data.owner = state.user.id;
  const options = data
    ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) }
    : {};
  const service = location.hostname === "127.0.0.1" ? "" : "https://api.knightvisual.com";
  const r = await fetch(service + "/api/" + path, {
    ...options,
    credentials: "include",
    cache: "no-store",
    signal: AbortSignal.timeout(22500),
  });
  const result = await r.json();
  if (!r.ok) {
    const error = new Error(result.error || "Please try again.");
    error.status = r.status;
    throw error;
  }
  return result;
}
export function showDialog(content, kind = "") {
  const dlg = el("#dialog");
  dlg.className = kind;
  dlg.innerHTML = `<button class="round dismiss" aria-label="Close" data-action="close">${icon("x")}</button>${content}`;
  if (!dlg.open) dlg.showModal();
}
export const closeDialog = () => el("#dialog").close();
function header() {
  return `<header class="top"><div class="wide nav">
    ${logo}
    <nav id="links" aria-label="Main"><button data-action="examples">Examples</button><a href="/#how">How it works</a><a href="/pricing">Pricing</a>${state.user ? "" : '<button class="mobileLogin" data-action="login">Sign in</button>'}</nav>
    <div class="actions">${state.user ? `<a class="account-link" href="/account">${icon("circle-user-round", 19)} My projects</a>` : '<button data-action="login" class="sign-in">Sign in</button>'}
    <a class="btn small" href="/studio">Open studio</a>
    <button data-action="menu" class="menu round" aria-controls="links" aria-expanded="false" aria-label="Toggle navigation">${icon("menu")}</button></div>
  </div></header>`;
}
function footer() {
  return `<footer class="wide">${logo}<span>Built by <a href="https://knightlogics.com/">Knight Logics</a></span><a href="/contact">Contact</a><a href="/privacy">Privacy</a><a href="/terms">Terms</a><a href="/cookies">Cookies</a><a href="/disclaimer">Examples</a></footer>`;
}
function compare(i, full = false) {
  return `<div class="compare ${full ? "large" : ""}" style="--split:${full ? 50 : 54}%" data-example="${i}">
    <img class="result" src="${photos(i, "after")}" alt="${examples[i].name} after renovation" fetchpriority="high">
    <img class="original" src="${photos(i, "before")}" alt="${examples[i].name} before renovation" fetchpriority="high">
    <div class="shade"></div>
    <div class="divider"><div class="labels"><span>Before</span><span>After</span></div>
      <div class="grip">${icon("chevron-left", 18)}${icon("chevron-right", 18)}</div></div>
    <input type="range" min="0" max="100" value="${full ? 50 : 54}" step="0.1" aria-label="Before and after comparison" class="compare-input">
  </div>`;
}
function filmstrip() {
  return `<div class="filmstrip">${examples.map((e, i) => `<button aria-pressed="${state.example === i}" data-example-index="${i}" aria-label="Compare ${e.name}" title="${e.name}"><img src="${photos(i, "after")}" alt=""></button>`).join("")}<span class="example-name">${examples[state.example].name}</span></div>`;
}
function hero() {
  return `<section class="hero" aria-label="Before and after examples">
    ${compare(state.example)}
    <div class="wide hero-body">
      <div class="pitch">
        <h1>Job photos.<br><em>Ready to post.</em></h1>
        <p>Turn before-and-after photos into branded graphics and social captions straight from the job site.</p>
        <div class="hero-buttons"><a href="/studio" class="btn">${icon("image-plus", 21)} Create a post</a>
          <button class="btn glass" data-action="sample">${icon("circle-play", 20)} Try a sample</button></div>
      </div>
      <div class="hero-foot">${filmstrip()}<button class="round enlarge" aria-label="View full comparison" title="View full comparison" data-action="examples">${icon("expand", 20)}</button></div>
    </div>
  </section>`;
}
function showExamples() {
  showDialog(
    `<h2 id="dialog-title" class="sr">Compare sample projects</h2>${compare(state.example, true)}
    <div class="example-bottom">${filmstrip()}<button class="btn small" data-action="sample">Edit this example</button></div>
    <p class="fine">Illustrative projects created with AI. Your own photos stay on this device.</p>`,
    "lightbox",
  );
}
function changeExample(i) {
  state.example = i;
  document.querySelectorAll(".compare").forEach((box) => {
    const after = box.querySelector(".result"),
      before = box.querySelector(".original");
    after.src = photos(i, "after");
    before.src = photos(i, "before");
    after.alt = examples[i].name + " after renovation";
    before.alt = examples[i].name + " before renovation";
    const v = box.classList.contains("large") ? 50 : 54;
    box.querySelector("input").value = v;
    setSplit(box, v);
  });
  document.querySelectorAll(".example-name").forEach((s) => (s.textContent = examples[i].name));
  document
    .querySelectorAll("[data-example-index]")
    .forEach((b) => b.setAttribute("aria-pressed", Number(b.dataset.exampleIndex) === i));
}
function how() {
  return `<section id="how" class="how"><div class="wide steps">
    <div><h2>From camera roll<br>to <em>client-ready.</em></h2>
    <div class="step"><i>${icon("images", 24)}</i><div><h3>Pick your photos</h3><p>Use a pair of job photos or a single shot. Crop each one to keep the details you want to show.</p></div></div>
    <div class="step"><i>${icon("palette", 24)}</i><div><h3>Make it yours</h3><p>Add your logo, colors and a few job notes. Choose the right stage, from inspection to finished work.</p></div></div>
    <div class="step"><i>${icon("download", 24)}</i><div><h3>Take the whole kit</h3><p>Download your graphics, captions and gallery copy together. Choose what to post and when.</p></div></div>
    <a class="btn dark" href="/studio">Open the studio</a></div>
    <div class="proof"><div class="sample-post">
      <div class="post-header"><div class="post-logo">O<span>&amp;</span>S</div><div><b>Oak &amp; Stone Interiors</b><small>Tampa, Florida</small></div></div>
      <div class="post-image"><img src="/assets/kitchen-before.webp" loading="lazy" alt="Dated kitchen with oak cabinets"><span>Before</span></div>
      <div class="post-image"><img src="/assets/kitchen-after.webp" loading="lazy" alt="Remodeled kitchen with walnut cabinets and stone counters"><span>After</span></div>
      <p>Walnut fronts, soft pendant lights and a new stone island for this Tampa kitchen.</p></div>
      <button data-action="kitchen">Try this sample ${icon("image-plus", 17)}</button></div>
  </div></section>`;
}
function pricing() {
  return `<section class="pricing wide" id="pricing"><h2>Pick your <em>pace.</em></h2>
    <p>Create and export for free. Sign up to save one new project each month. Upgrade for more saved projects or hands-on posting help.</p>
    ${state.mode === "test" ? '<p class="notice">Stripe sandbox · Use only test payment details.</p>' : ""}
    <div class="plans">${plans
      .map(
        (plan) => `<article class="plan"><h3>${plan.name}</h3><p>${plan.summary}</p>
      <strong>$${plan.cost}<small> / month</small></strong>
      <ul>${plan.items.map((text) => `<li>${icon("check", 18)}${text}</li>`).join("")}</ul>
      <button class="btn ${plan.id === "crew" ? "" : "ghost"}" data-plan="${plan.id}">${state.user?.plan === plan.id ? "Current plan" : state.mode === "test" ? "Test checkout" : state.user?.hasBilling && state.user.plan !== "free" ? "Manage subscription" : "Subscribe"}</button></article>`,
      )
      .join("")}</div>
    <p class="fine">Prices in USD. Monthly plans renew until canceled in My projects. Saved projects use this browser’s storage. <a href="/contact">Questions about posting help?</a></p>
  </section>`;
}
async function credential(email, password) {
  const text = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", text.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt: text.encode("knightvisual-v1:" + email), hash: "SHA-256", iterations: 600000 },
    key,
    256,
  );
  return [...new Uint8Array(bits)].map((x) => x.toString(16).padStart(2, "0")).join("");
}
function signIn(create = false, then = null, recover = false) {
  const head = recover ? "Recover your account" : create ? "Create an account" : "Welcome back";
  showDialog(`<h2 id="dialog-title">${head}</h2>
    <p>${recover ? "Enter your private recovery code and choose a new password." : create ? "Save projects on this device and reuse your branding." : "Sign in to manage projects on this device."}</p>
    <form id="auth"><label>Email<input name="email" type="email" required autocomplete="email" maxlength="254"></label>
    ${recover ? '<label>Recovery code<input name="recovery" type="password" required autocomplete="off" maxlength="70"></label>' : ""}
    <label>${recover ? "New password" : "Password"}<input name="password" type="password" required minlength="10" maxlength="256" autocomplete="${create || recover ? "new" : "current"}-password" placeholder="At least 10 characters"></label>
    <p role="alert" class="error"></p>
    <button class="btn">${recover ? "Reset password" : create ? "Create account" : "Sign in"}</button></form>
    <button id="toggle-auth" class="link">${create || recover ? "Already a member? Sign in" : "New here? Create an account"}</button>
    ${!create && !recover ? '<button class="link" id="recover">Use a recovery code</button>' : ""}
    <small>${create ? 'By creating an account you agree to the <a href="/terms">terms</a> and <a href="/privacy">privacy policy</a>.' : ""} ${state.mode === "test" ? "Local Stripe sandbox. Use test credentials only." : ""}</small>`);
  el("#toggle-auth").onclick = () => signIn(!create && !recover, then);
  if (el("#recover")) el("#recover").onclick = () => signIn(false, then, true);
  el("#auth").onsubmit = async (e) => {
    e.preventDefault();
    const form = e.target,
      button = form.querySelector("button");
    button.disabled = true;
    try {
      const input = Object.fromEntries(new FormData(form));
      const email = input.email.trim().toLowerCase();
      const proof = await credential(email, input.password);
      const res = await api(recover ? "recover" : create ? "register" : "login", {
        email,
        proof,
        recovery: input.recovery,
      });
      state.user = res.user;
      form.reset();
      async function finish() {
        closeDialog();
        if (then) await then();
        else if (location.pathname.startsWith("/studio")) {
          await render();
          notify("Signed in.");
        } else go("/account");
      }
      if (res.recovery) {
        showDialog(`<h2 id="dialog-title">Keep your recovery code</h2><p>Save this private code in a password manager. You’ll need it to reset your password. It appears only once.</p>
          <input id="code" aria-label="Recovery code" readonly autocomplete="off" value="${res.recovery}">
          <div class="inline" style="margin-top:20px;flex-wrap:wrap"><button class="btn" id="continue-auth">Continue</button><button class="link" id="copy-code">Copy code</button></div>`);
        el("#code").onclick = (e) => e.target.select();
        el("#copy-code").onclick = async (e) => {
          el("#code").select();
          try {
            await navigator.clipboard.writeText(res.recovery);
            e.target.textContent = "Copied";
          } catch {
            e.target.textContent = "Press Ctrl+C";
          }
        };
        el("#continue-auth").onclick = () => finish().catch((err) => notify(err.message));
        el("#dialog").querySelector(".dismiss").onclick = () => render();
      } else await finish();
    } catch (err) {
      form.querySelector(".error").textContent = err.message;
    } finally {
      button.disabled = false;
    }
  };
}

export function requireMember(then) {
  if (state.user) return then();
  signIn(true, then);
}
async function choosePlan(plan) {
  if (!state.user) return signIn(true, () => choosePlan(plan));
  if (state.user.plan === plan) return go("/account");
  if (state.user.plan !== "free") return sendBilling("portal");
  const offer = plans.find((x) => x.id === plan);
  if (!offer) return;
  showDialog(`<h2 id="dialog-title">${offer.name}</h2>
   <p><b>$${offer.cost} USD per month</b>. Renews automatically until canceled. Manage payment details and cancellation in My projects.${plan === "managed" ? " Contact the team after checkout to schedule your first review. We never post without your approval." : ""}</p>
   <p>${html(state.user.email)}</p>
   <button class="btn full" id="go-pay">Continue to Stripe</button><p role="alert" class="error" id="pay-error"></p>`);
  el("#go-pay").onclick = async (e) => {
    const b = e.currentTarget;
    b.disabled = true;
    b.textContent = "Opening Stripe…";
    try {
      await sendBilling(plan, true);
    } catch (err) {
      el("#pay-error").textContent = err.message;
    } finally {
      b.disabled = false;
      b.textContent = "Continue to Stripe";
    }
  };
}
async function sendBilling(plan, inDialog = false) {
  try {
    const { url } = await api("billing", { plan });
    if (!/^https:\/\/(?:checkout|billing)\.stripe\.com\//.test(url))
      throw Error("Unable to open Stripe. Please try again.");
    if (draft?.dirty) await preserveDraft();
    location.assign(url);
  } catch (e) {
    if (inDialog) throw e;
    notify(e.message);
  }
}
function claimLegacy() {
  const id = new URLSearchParams(location.search).get("session_id") || sessionStorage.getItem("kv-receipt");
  if (!id || !/^cs_(test|live)_[a-zA-Z0-9]+$/.test(id)) return;
  sessionStorage.setItem("kv-receipt", id);
  history.replaceState({}, "", "/checkout/success");
  const claim = async () => {
    try {
      const result = await api("claim", { id });
      state.user = result.user;
      sessionStorage.removeItem("kv-receipt");
      go("/account");
      notify("Subscription linked to your account.");
    } catch (e) {
      showDialog(
        `<h2 id="dialog-title">Check your receipt</h2><p>${html(e.message)}</p><a class="btn" href="/contact">Contact support</a>`,
      );
    }
  };
  showDialog(
    `<h2 id="dialog-title">Link your subscription</h2><p>Use the email from Stripe so we can verify this purchase.</p><button id="claim" class="btn">${state.user ? "Verify purchase" : "Sign in or create account"}</button>`,
  );
  el("#claim").onclick = () => (state.user ? claim() : signIn(false, claim));
}

async function account() {
  const user = state.user;
  if (!user)
    return `<section class="wide empty"><h1>My projects</h1><p>Sign in to manage your projects and branding.</p><button class="btn" data-action="login">Sign in</button></section>`;
  const projects = await savedProjects(user.id).catch(() => {
    notify("Enable browser storage to view saved projects.");
    return [];
  });
  const plan = plans.find((p) => p.id === user.plan);
  return `<section class="wide library"><div class="apart"><h1>My projects</h1><button class="btn" data-action="new">${icon("plus")} New project</button></div>
    <div class="profilebar"><div><b>${html(user.email)}</b><p>${plan?.name || "Free"}${state.mode === "test" ? " · Test mode" : ""} · ${user.used}${user.limit === null ? "" : " of " + user.limit} new projects saved this month</p></div>
      <div class="inline"><button class="btn small ghost" data-action="brand">Brand settings</button>
      <button class="btn small ghost" data-action="billing">${user.hasBilling ? "Manage billing" : "View plans"}</button>
      <button class="link" data-action="logout">Sign out</button></div></div>
    ${draft?.dirty ? '<p class="notice">You have an unfinished draft. <a href="/studio">Return to your post</a></p>' : ""}
    <p class="fine">Projects and photos are saved in this browser. Download a kit before clearing browser data.</p>
    ${location.search.includes("billing=return") ? '<p class="notice">We checked your subscription with Stripe. Your current allowance appears above.</p>' : ""}
    <div class="project-grid">${projects.map((p) => `<article class="project"><button class="project-open" data-open="${p.id}"><img src="${p.thumb}" alt=""><b>${html(p.service || "Untitled project")}</b><span>${html(p.business)} · ${new Date(p.updated).toLocaleDateString()}</span></button><button class="round" data-remove="${p.id}" aria-label="Delete project">${icon("trash-2", 17)}</button></article>`).join("")}</div>
    ${!projects.length ? '<div class="blank">Your saved projects will appear here. <a href="/studio">Start in the studio</a></div>' : ""}
    ${user.hasBilling && !plan ? '<a class="link" href="/pricing">View plans</a>' : ""}
    ${user.plan === "managed" ? '<a class="link" href="/contact">Arrange a posting review</a>' : ""}
    </section>`;
}
function brand() {
  showDialog(`<h2 id="dialog-title">Brand settings</h2><p>Use these defaults for new projects.</p><form id="brand"><label>Business name<input name="business" maxlength="75" value="${html(state.user.business)}"></label>
    <label>Brand color<input type="color" name="color" value="${html(state.user.color)}"></label><button class="btn">Save settings</button></form>`);
  el("#brand").onsubmit = async (e) => {
    e.preventDefault();
    try {
      state.user = (await api("profile", Object.fromEntries(new FormData(e.target)))).user;
      closeDialog();
      notify("Brand settings saved.");
    } catch (err) {
      notify(err.message);
    }
  };
}
const legal = {
  privacy: [
    "Privacy",
    "Photos, logos and saved projects stay in this browser. Saving a project records a random project ID and month against your account for plan usage. Drafts and job notes are processed on this device. Only brand settings you explicitly save are sent to your account. Keep customer names, private addresses and access details out of public copy.",
    "Your email, password hash, branding preferences and billing references stay on the account server. Stripe handles payment details. GitHub Pages hosts the site and Cloudflare processes account requests. Delete saved jobs in My projects or contact Knight Logics for account assistance.",
  ],
  cookies: [
    "Cookies and storage",
    "We use a first-party sign-in cookie for up to 30 days. Sign out to end the session. This browser holds saved projects, including their photos. Clearing site storage removes those projects from this device.",
  ],
  terms: [
    "Terms of use",
    "Use only job photos and details you have permission to share. Review all generated text and graphics for accuracy and privacy before publishing. You control what gets shared.",
    "Paid plans renew monthly until canceled in your account. Posting help requires a separate agreement on the accounts and material you approve. New project allowances reset on the first day of each calendar month in UTC. Updates to existing projects do not count toward that allowance. Cancel in My projects to end renewal after the current paid period.",
  ],
  disclaimer: [
    "About the examples",
    "The homepage shows AI-created sample renovations to demonstrate the editor. Your own studio graphics use the photos you supply. Drafts should be checked before publication.",
  ],
  contact: [
    "Talk to Knight Logics",
    "For help with your account, setting up a crew or arranging a managed posting plan, contact the Knight Logics team.",
  ],
};
function info(key) {
  const [title, ...paragraphs] = legal[key];
  return `<section class="wide information"><h1>${title}</h1>${paragraphs.map((p) => `<p>${p}</p>`).join("")}<div class="inline"><a class="btn" href="tel:+18137735553">(813) 773-5553</a><a href="https://knightlogics.com/" class="link">Knight Logics</a></div></section>`;
}

let revision = 0;
export async function render() {
  const seq = ++revision;
  const path = location.pathname
    .replace(/(?:\/index)?\.html$/, "")
    .replace(/\/+$/, "")
    .slice(1);
  const title = { studio: "Studio", account: "My projects", pricing: "Pricing" }[path] || legal[path]?.[0];
  document.title = title ? title + " · KnightVisual" : "KnightVisual — Before & after posts for the trades";
  document.body.className = path === "studio" ? "editing" : path ? "interior" : "home";
  const target = el("#app");
  if (path === "studio") {
    target.innerHTML = studioView(logo);
    await installStudio();
    return;
  }
  const body =
    path === "account" || path === "checkout/success"
      ? await account()
      : path === "pricing"
        ? pricing()
        : Object.hasOwn(legal, path)
          ? info(path)
          : hero() + how() + pricing();
  if (seq !== revision) return;
  target.innerHTML = header() + '<main id="main">' + body + "</main>" + footer();
  if (location.hash === "#how") el("#how")?.scrollIntoView();
}
export function go(path) {
  closeDialog();
  history.pushState(null, "", path);
  window.scrollTo(0, 0);
  render().catch((e) => notify(e.message));
}
window.addEventListener("popstate", () => {
  closeDialog();
  render();
});
function setSplit(box, value) {
  box.style.setProperty("--split", value + "%");
  box.style.setProperty("--offset", value + "cqw");
  box.classList.toggle("under-copy", value < 47);
  box.classList.toggle("edge-left", (value * box.clientWidth) / 100 < 96);
  box.classList.toggle("edge-right", ((100 - value) * box.clientWidth) / 100 < 96);
}
document.addEventListener("input", (e) => {
  if (e.target.matches(".compare-input")) setSplit(e.target.parentNode, Number(e.target.value));
});
export function sample(index) {
  replaceDraft(() => {
    resetDraft(index);
    go("/studio");
  });
}
function replaceDraft(start) {
  if (draft?.dirty) {
    showDialog(
      '<h2 id="dialog-title">Replace the current draft?</h2><p>Your unsaved edits will be lost.</p><div class="inline"><button class="btn" id="replace-draft">Replace draft</button><button class="link" data-action="close">Cancel</button></div>',
    );
    el("#replace-draft").onclick = start;
  } else start();
}
document.addEventListener("click", async (e) => {
  const b = e.target.closest("button,a");
  if (!b || e.defaultPrevented) return;
  if (
    b.tagName === "A" &&
    b.getAttribute("href")?.startsWith("/") &&
    !e.ctrlKey &&
    !e.metaKey &&
    !e.shiftKey
  ) {
    e.preventDefault();
    go(b.getAttribute("href"));
    return;
  }
  const { action, exampleIndex, plan, open, remove } = b.dataset;
  try {
    if (exampleIndex !== undefined) return changeExample(Number(exampleIndex));
    if (plan) return await choosePlan(plan);
    if (open) {
      return replaceDraft(async () => {
        try {
          await openProject(open);
          go("/studio");
        } catch (err) {
          closeDialog();
          notify(err.message);
        }
      });
    }
    if (remove) {
      showDialog(
        '<h2 id="dialog-title">Delete saved project?</h2><p>This removes it from this browser. Downloaded files are unaffected.</p><div class="inline"><button class="btn" id="remove">Delete project</button><button class="link" data-action="close">Cancel</button></div>',
      );
      el("#remove").onclick = async () => {
        await removeProject(remove);
        closeDialog();
        await render();
        notify("Project removed.");
      };
      return;
    }
    switch (action) {
      case "examples":
        showExamples();
        break;
      case "sample":
        sample(state.example);
        break;
      case "kitchen":
        sample(1);
        break;
      case "new":
        sample(null);
        break;
      case "menu":
        b.setAttribute("aria-expanded", String(el("#links").classList.toggle("open")));
        break;
      case "close":
        closeDialog();
        break;
      case "login":
        signIn();
        break;
      case "brand":
        brand();
        break;
      case "billing":
        if (!state.user?.hasBilling) go("/pricing");
        else await sendBilling("portal");
        break;
      case "logout":
        replaceDraft(async () => {
          try {
            await api("logout", {});
            state.user = null;
            clearStudio();
            go("/");
            notify("Signed out.");
          } catch (err) {
            closeDialog();
            notify(err.message);
          }
        });
        break;
    }
  } catch (err) {
    notify(err.message);
  }
});
el("#dialog").addEventListener("click", (e) => {
  if (e.target === el("#dialog")) {
    const r = e.target.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) closeDialog();
  }
});
async function init() {
  const publicView = ["/", "/pricing", "/pricing/"].includes(location.pathname);
  if (publicView) await render();
  try {
    Object.assign(state, await api(location.search.includes("billing=return") ? "me?refresh=1" : "me"));
    if (state.user) await restoreDraft();
  } catch {
    notify("Account services are offline. You can still work with photos.");
  }
  if (!publicView || (state.user && ["/", "/pricing", "/pricing/"].includes(location.pathname)))
    await render();
  if (location.pathname.startsWith("/checkout/success")) claimLegacy();
  if (location.search.includes("billing=cancel")) notify("Checkout canceled. You have not been charged.");
}
init().catch((err) => notify(err.message));
