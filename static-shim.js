/* GitHub Pages static mode: no server /api.
   Routes /api/contact, /api/leads, and /api/offers directly to Formspree with clean JSON handling. */
(function () {
  var FORMSPREE = "https://formspree.io/f/xnnggyzp";
  var origFetch = window.fetch.bind(window);

  function jsonRes(obj, status) {
    return new Response(JSON.stringify(obj), {
      status: status || 200,
      headers: { "content-type": "application/json" },
    });
  }

  window.fetch = function (input, init) {
    var url = typeof input === "string" ? input : (input && input.url) || "";
    var pathname;
    try {
      pathname = new URL(url, location.href).pathname;
    } catch (_err) {
      pathname = url;
    }
    if (pathname.indexOf("/api/") !== 0) {
      return origFetch(input, init);
    }
    if (pathname === "/api/contact" || pathname === "/api/leads" || pathname === "/api/offers") {
      var data = {};
      try {
        data = JSON.parse((init && init.body) || "{}");
      } catch (_err) {
        data = {};
      }
      if (data.company_website) {
        return Promise.resolve(jsonRes({ ok: true, delivered: true }));
      }
      delete data.company_website;
      data._subject =
        (pathname === "/api/offers" ? "Domain offer" : "Lead") +
        " - " +
        location.hostname +
        (data.name ? " - " + data.name : "");
      data.site = location.hostname;
      data.page = location.pathname;
      return origFetch(FORMSPREE, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify(data),
      })
        .then(function (r) {
          return r
            .json()
            .catch(function () {
              return {};
            })
            .then(function (payload) {
              var ok = r.ok && payload.ok !== false && !payload.error;
              return jsonRes({
                ok: ok,
                delivered: ok,
                error: ok ? undefined : payload.error || "Formspree rejected the submission.",
              }, ok ? 200 : r.status || 502);
            });
        })
        .catch(function () {
          return jsonRes({ ok: false, delivered: false, error: "Network error reaching Formspree." }, 502);
        });
    }
    if (pathname === "/api/health") {
      return Promise.resolve(jsonRes({ ok: true, mode: "static" }));
    }
    return Promise.resolve(
      jsonRes(
        {
          ok: false,
          error: "This endpoint is not available in static hosting mode. Please use the Contact page.",
        },
        503,
      ),
    );
  };
})();
