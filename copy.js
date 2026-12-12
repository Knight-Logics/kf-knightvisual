import topics from "./topics.js";
const caution =
  /\b(pending|inspection only|estimate only|not (?:yet )?(?:done|complete\w*|finish\w*|approved|started)|awaiting|incomplete|unfinished|still needs?|on hold|in progress|yet to|waiting (?:on|for)|scheduled for|needs approval|remaining work|no (?:repairs?|work) (?:yet|done|performed)|needs? (?:repair|parts|follow.up)|still (?:to|waiting)|return (?:trip|visit)|have(?:n.t| not) (?:yet )?finished|(?:is|was)n.t (?:yet )?(?:complete|done|finished))\b/i;
const sensitive =
  /[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}|(?<!\d)(?:\+?1[\s.-]?)?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}\b|\b(?:gate|access|alarm|door|lockbox)\s*(?:code|pin)\b/i;
const trim = (s) => s.trim().replace(/\s+/g, " ");
const limit = (s, n) => (s.length <= n ? s : s.slice(0, n - 1).replace(/\s+\S*$/, "") + "…");
const end = (s) => (/[.?!]$/.test(s) ? s : s + ".");
const join = (...xs) => xs.filter(Boolean).join("\n\n");
const best = (a) => a.indexOf(Math.max(...a));
export async function write(input) {
  const [business, city, service, notes] = [input.business, input.city, input.service, input.notes].map(trim);
  const { tone, paired, stage } = input;
  if (!business || !service || notes.length < 8)
    throw Error("Enter a business, service and a short public job note.");
  if (sensitive.test([notes, city, service].join(" ")))
    throw Error("Remove private contact details and access codes.");
  if (stage === "complete" && caution.test(notes + " " + service))
    throw Error("Your notes mention pending work. Check the status or clarify what was completed.");
  const sentences = notes.split(/(?<=[.!?])\s+/).slice(0, 18);
  const index = { Professional: 1, Friendly: 2, Minimal: 3 }[tone] || 1;
  let category = topics.length - 1,
    rank = sentences.map(() => 0),
    localAI = false;
  try {
    const semantic = await import("/model/suggest.js");
    const [similarity, focus] = await Promise.race([
      semantic.scores(
        service,
        notes,
        topics.map((t) => t[0]),
        sentences,
      ),
      new Promise((_, reject) => setTimeout(reject, 15000)),
    ]);
    if (Math.max(...similarity) > 0.29) category = best(similarity);
    rank = focus;
    localAI = true;
  } catch {
    /* Slow or offline browsers use the supplied wording. */
  }
  const focus = end(sentences[best(rank.map((x, i) => x + (caution.test(sentences[i]) ? 3 : 0)))]);
  const short = limit(focus, 180);
  const status = {
    inspection: "Inspection only",
    progress: "Work in progress",
    complete: "Completed project",
  }[stage];
  const lead = stage === "complete" ? topics[category][index] : status;
  const where = service + (city ? " in " + city : "");
  const invite = [
    `Planning a similar project? Contact ${business} to talk through the details.`,
    "Have a similar project in mind? Send us a message.",
    "",
  ][index - 1];
  const tags = [city, service]
    .map((s) =>
      s
        .replace(/\b\w/g, (ch) => ch.toUpperCase())
        .replace(/\W/g, "")
        .slice(0, 34),
    )
    .filter(Boolean)
    .map((t) => "#" + t)
    .join(" ");
  const label = paired
    ? {
        inspection: "Site and inspection photos",
        progress: "Before and progress photos",
        complete: "Before and after photos",
      }[stage]
    : "Job photo";
  return {
    localAI,
    captions: {
      Instagram: join(lead + " · " + where, index === 3 ? short : end(notes), business, tags),
      Facebook: join(business + " | " + where, status + ". " + end(notes), invite),
      "Google Business Profile": join(where + " • " + status, limit(notes, 900), business),
      Gallery: (stage === "complete" ? "" : status + " · ") + where + " — " + short,
      "Alt text": limit(label + " of " + where + ". " + status + ". " + focus, 250),
      Carousel: where + "\n" + short + "\n" + status + " · " + business,
      Reel: join(status + " | " + where, short, tags),
      Website: join(where + " by " + business, status + ". " + end(notes), invite),
    },
  };
}
