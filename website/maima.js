/* ==========================================================================
   maima Lounge: alles, was sich auf der Seite bewegt oder rechnet.
   Die Öffnungszeiten stehen NICHT hier, sondern in zeiten.js.
   ========================================================================== */
(function () {
  "use strict";

  var D = document;
  var alle = function (wahl, in_) { return Array.prototype.slice.call((in_ || D).querySelectorAll(wahl)); };
  var eins = function (wahl, in_) { return (in_ || D).querySelector(wahl); };

  /* Solange die Seite nicht unter der echten Adresse liegt, sollen
     Suchmaschinen sie nicht aufnehmen (Vorschau, Testadresse). */
  if (!/(^|\.)maima-lounge\.de$/.test(location.hostname)) {
    var m = D.createElement("meta");
    m.name = "robots"; m.content = "noindex";
    D.head.appendChild(m);
  }

  /* --- Datum und Uhrzeit in Ravensburg ----------------------------------- */

  var TAGE = ["Sonntag", "Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag"];
  var MONATE = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];
  var ZAHLEN = ["null", "ein", "zwei", "drei", "vier", "fünf", "sechs", "sieben", "acht", "neun", "zehn", "elf", "zwölf"];

  function jetzt() {
    var test = /[?&]jetzt=(\d{4}-\d\d-\d\d)T(\d\d)(?::|%3A)(\d\d)/i.exec(location.search);
    if (test) return { tag: test[1], minuten: +test[2] * 60 + +test[3] };
    var t = {};
    new Intl.DateTimeFormat("de-DE", {
      timeZone: "Europe/Berlin", year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", hourCycle: "h23"
    }).formatToParts(new Date()).forEach(function (p) { t[p.type] = p.value; });
    return { tag: t.year + "-" + t.month + "-" + t.day, minuten: +t.hour * 60 + +t.minute };
  }
  function alsUtc(tag) { var p = tag.split("-"); return Date.UTC(+p[0], +p[1] - 1, +p[2]); }
  function plusTage(tag, n) { return new Date(alsUtc(tag) + n * 864e5).toISOString().slice(0, 10); }
  function abstand(a, b) { return Math.round((alsUtc(b) - alsUtc(a)) / 864e5); }
  function wochentag(tag) { return TAGE[new Date(alsUtc(tag)).getUTCDay()]; }
  function kurz(tag) { var p = tag.split("-"); return +p[2] + "." + +p[1] + "."; }
  function lang(tag) { var p = tag.split("-"); return wochentag(tag) + ", " + +p[2] + ". " + MONATE[+p[1] - 1] + " " + p[0]; }
  function uhr(minuten, ohne) {
    var h = Math.floor(minuten / 60), r = minuten % 60;
    return h + (r ? ":" + (r < 10 ? "0" : "") + r : "") + (ohne ? "" : " Uhr");
  }

  /* --- Öffnungszeiten aus zeiten.js lesen --------------------------------- */

  function spanne(text, wo) {
    if (!text || text === "zu") return null;
    var t = /^\s*(\d{1,2}):(\d\d)\s*[-–]\s*(\d{1,2}):(\d\d)\s*$/.exec(text);
    if (!t) throw new Error("Die Zeit „" + text + "“ bei " + wo + " verstehe ich nicht. Richtig wäre zum Beispiel \"09:00-17:00\".");
    return { auf: +t[1] * 60 + +t[2], zu: +t[3] * 60 + +t[4] };
  }
  function datum(text, wo) {
    var t = /^\s*(\d{1,2})\.(\d{1,2})\.(\d{4})\s*$/.exec(text || "");
    if (!t) throw new Error("Das Datum „" + text + "“ bei " + wo + " verstehe ich nicht. Richtig wäre zum Beispiel \"24.12.2026\".");
    return t[3] + "-" + ("0" + t[2]).slice(-2) + "-" + ("0" + t[1]).slice(-2);
  }

  var plan = null;
  try {
    if (typeof MAIMA_ZEITEN === "undefined") throw new Error("zeiten.js hat einen Tippfehler, wahrscheinlich fehlt ein Komma oder ein Anführungszeichen.");
    plan = { woche: {}, ausnahmen: [] };
    TAGE.forEach(function (t) {
      var z = MAIMA_ZEITEN.woche[t];
      if (!z) throw new Error("In zeiten.js fehlt der " + t + ".");
      plan.woche[t] = { cafe: spanne(z.cafe, t), kueche: z.kueche ? spanne(z.kueche, t) : undefined };
    });
    (MAIMA_ZEITEN.ausnahmen || []).forEach(function (a) {
      var wo = a.name || "einer Ausnahme";
      plan.ausnahmen.push({
        von: datum(a.von, wo), bis: datum(a.bis || a.von, wo), name: a.name || "",
        cafe: spanne(a.cafe, wo), kueche: a.kueche ? spanne(a.kueche, wo) : undefined
      });
    });
  } catch (fehler) {
    plan = null;
    if (window.console) console.error("Öffnungszeiten: " + fehler.message);
  }

  function amTag(tag) {
    var z = plan.woche[wochentag(tag)], name = "";
    plan.ausnahmen.forEach(function (a) { if (tag >= a.von && tag <= a.bis) { z = a; name = a.name; } });
    return { cafe: z.cafe, kueche: z.cafe ? z.kueche : null, name: name };
  }
  function naechsterTag(ab, pruefe) {
    for (var i = 0; i < 60; i++) { var t = plusTage(ab, i); if (pruefe(t, i)) return t; }
    return null;
  }

  function status(n) {
    var heute = amTag(n.tag), c = heute.cafe, k = heute.kueche;
    if (c && n.minuten < c.auf) return { lage: "zu", text: "Heute ab " + uhr(c.auf) + " offen" };
    if (c && n.minuten < c.zu) {
      if (k === undefined) return { lage: "offen", text: "Jetzt offen bis " + uhr(c.zu) };   /* keine Küchenzeit angegeben */
      if (k && n.minuten < k.zu) return { lage: "offen", text: "Jetzt offen bis " + uhr(c.zu) + (k.zu < c.zu ? ", Küche bis " + uhr(k.zu) : "") };
      return { lage: "bald", text: "Kuchen und Kaffee noch bis " + uhr(c.zu) + ", die Küche hat schon zu" };
    }
    var naechster = naechsterTag(plusTage(n.tag, 1), function (t) { return amTag(t).cafe; });
    if (!naechster) return { lage: "zu", text: "Gerade geschlossen" };
    var in_ = abstand(n.tag, naechster);
    var wann = in_ === 1 ? "morgen" : in_ < 7 ? "am " + wochentag(naechster) : "am " + kurz(naechster);
    return { lage: "zu", text: "Gerade geschlossen, " + wann + " ab " + uhr(amTag(naechster).cafe.auf) + " wieder offen" };
  }

  function zeileZeiten(z) {
    var td = D.createElement("td");
    td.textContent = z.cafe ? uhr(z.cafe.auf, true) + " bis " + uhr(z.cafe.zu) : "geschlossen";
    var dazu = [];
    if (z.kueche && z.kueche.zu < z.cafe.zu) dazu.push("Küche bis " + uhr(z.kueche.zu));
    if (z.name && !z.cafe) dazu.push(z.name);
    if (dazu.length) { var s = D.createElement("small"); s.textContent = dazu.join(", "); td.appendChild(s); }
    return td;
  }

  function zeitenZeigen() {
    if (!plan) return;
    var n = jetzt(), s = status(n);

    alle("[data-status]").forEach(function (el) { el.textContent = s.text; el.dataset.lage = s.lage; el.hidden = false; });

    alle("[data-woche]").forEach(function (tabelle) {
      var koerper = D.createElement("tbody");
      for (var i = 0; i < 7; i++) {
        var t = plusTage(n.tag, i), tr = D.createElement("tr"), th = D.createElement("th");
        th.scope = "row";
        th.textContent = i === 0 ? "heute, " + wochentag(t) : wochentag(t) + ", " + kurz(t);
        if (i === 0) tr.className = "heute";
        tr.appendChild(th); tr.appendChild(zeileZeiten(amTag(t))); koerper.appendChild(tr);
      }
      alle("tbody", tabelle).forEach(function (alt) { alt.remove(); });
      tabelle.appendChild(koerper); tabelle.hidden = false;
    });

    /* Längere Ausnahmen (Ferien, Betriebsurlaub) ab vier Wochen vorher nennen */
    var bald = plan.ausnahmen.filter(function (a) { return a.bis > plusTage(n.tag, 6) && a.von <= plusTage(n.tag, 28); });
    alle("[data-ausnahmen]").forEach(function (el) {
      el.textContent = bald.map(function (a) {
        var zeitraum = a.von === a.bis ? "am " + kurz(a.von) : a.von <= n.tag ? "bis " + kurz(a.bis) : kurz(a.von) + " bis " + kurz(a.bis);
        var zeit = a.cafe ? "täglich " + uhr(a.cafe.auf, true) + " bis " + uhr(a.cafe.zu) + (a.kueche && a.kueche.zu < a.cafe.zu ? ", Küche bis " + uhr(a.kueche.zu) : "") : "geschlossen";
        if (a.von === a.bis) zeit = zeit.replace("täglich ", "");
        return a.name + " (" + zeitraum + "): " + zeit + ".";
      }).join(" ");
      el.hidden = !bald.length;
    });

    /* Tagesverlauf: Was passt gerade? */
    var heute = amTag(n.tag).cafe, phase = -1;
    if (heute) phase = n.minuten < heute.auf ? 0 : n.minuten < 690 ? 1 : n.minuten < 840 ? 2 : n.minuten < heute.zu ? 3 : 4;
    alle(".tag > li").forEach(function (li, i) {
      var marke = eins(".marke", li), dran = i === phase && n.minuten > 300;
      li.classList.toggle("jetzt", dran);
      if (marke) marke.hidden = !dran;
    });

    /* Wie oft noch schlafen bis zum nächsten Wöner Wednesday? */
    alle("[data-woener]").forEach(function (el) {
      var tag = naechsterTag(n.tag, function (t, i) {
        var z = amTag(t), k = z.kueche === undefined ? z.cafe : z.kueche;
        return wochentag(t) === "Mittwoch" && k && k.zu > 720 && (i > 0 || n.minuten < k.zu);
      });
      if (!tag) { el.hidden = true; return; }
      var naechte = abstand(n.tag, tag);
      el.hidden = naechte > 12;
      el.textContent = naechte === 0
        ? (n.minuten < 720 ? "Heute ist Wöner-Tag, ab 12 Uhr" : "Heute ist Wöner-Tag")
        : "Noch " + (naechte === 1 ? "einmal" : ZAHLEN[naechte] + "mal") + " schlafen, dann ist Wöner-Tag";
    });
  }
  zeitenZeigen();
  setInterval(zeitenZeigen, 60000);
  D.addEventListener("visibilitychange", function () { if (!D.hidden) zeitenZeigen(); });

  /* Öffnungszeiten auch für Google aus zeiten.js übernehmen */
  (function () {
    var skript = eins('script[type="application/ld+json"]');
    if (!skript || !plan) return;
    try {
      var en = { Montag: "Monday", Dienstag: "Tuesday", Mittwoch: "Wednesday", Donnerstag: "Thursday", Freitag: "Friday", Samstag: "Saturday", Sonntag: "Sunday" };
      var hhmm = function (x) { return ("0" + Math.floor(x / 60)).slice(-2) + ":" + ("0" + x % 60).slice(-2); };
      var daten = JSON.parse(skript.textContent), heute = jetzt().tag;
      daten.openingHoursSpecification = TAGE.filter(function (t) { return plan.woche[t].cafe; }).map(function (t) {
        var c = plan.woche[t].cafe;
        return { "@type": "OpeningHoursSpecification", dayOfWeek: "https://schema.org/" + en[t], opens: hhmm(c.auf), closes: hhmm(c.zu) };
      });
      daten.specialOpeningHoursSpecification = [];
      for (var i = 0; i < 60; i++) {
        var t = plusTage(heute, i), z = amTag(t);
        if (z.name) daten.specialOpeningHoursSpecification.push({
          "@type": "OpeningHoursSpecification", validFrom: t, validThrough: t,
          opens: z.cafe ? hhmm(z.cafe.auf) : "00:00", closes: z.cafe ? hhmm(z.cafe.zu) : "00:00"
        });
      }
      skript.textContent = JSON.stringify(daten);
    } catch (e) { /* dann bleiben die Angaben ohne Zeiten stehen */ }
  })();

  /* --- Menü auf dem Handy -------------------------------------------------- */

  var kopf = eins(".kopf"), menue = eins(".menue-knopf");
  if (menue) {
    var stelle = function (auf) {
      kopf.classList.toggle("offen", auf);
      menue.setAttribute("aria-expanded", auf);
      menue.textContent = auf ? "Schließen" : "Menü";
    };
    menue.addEventListener("click", function () { stelle(!kopf.classList.contains("offen")); });
    alle("nav a", kopf).forEach(function (a) { a.addEventListener("click", function () { stelle(false); }); });
    D.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && kopf.classList.contains("offen")) { stelle(false); menue.focus(); }
    });
    D.addEventListener("click", function (e) { if (!kopf.contains(e.target)) stelle(false); });
  }

  /* --- Laufschrift: bewegt sich nur mit dem Scrollen ------------------------ */

  var ruhig = window.matchMedia("(prefers-reduced-motion: reduce)");
  var wellen = alle(".welle textPath");
  if (wellen.length) {
    var wartet = false;
    var schieben = function () {
      wartet = false;
      wellen.forEach(function (w) {
        var r = w.closest("section").getBoundingClientRect();
        if (r.bottom < -200 || r.top > innerHeight + 200) return;
        w.setAttribute("startOffset", Math.round(-240 - (ruhig.matches ? 0 : (innerHeight - r.top) * .55)));
      });
    };
    addEventListener("scroll", function () { if (!wartet) { wartet = true; requestAnimationFrame(schieben); } }, { passive: true });
    schieben();
  }

  /* --- Die Tasse: einmal mitatmen ------------------------------------------- */

  var tasse = eins(".tasse-knopf");
  if (tasse) {
    var om = tasse.closest(".om"), text = eins(".atem-text", om), uhrwerk = [];
    tasse.addEventListener("click", function () {
      uhrwerk.forEach(clearTimeout); uhrwerk = [];
      if (om.classList.contains("atmet")) { om.classList.remove("atmet"); text.hidden = true; return; }
      om.classList.add("atmet"); text.hidden = false;
      var t = 0;
      var schritt = function (dauer, wort, weite) {
        uhrwerk.push(setTimeout(function () {
          text.textContent = wort;
          om.style.setProperty("--dauer", dauer + "ms"); om.style.setProperty("--weite", weite);
        }, t));
        t += dauer;
      };
      for (var i = 0; i < 3; i++) { schritt(4000, "einatmen …", 1.13); schritt(5500, "ausatmen …", 1); }
      schritt(3500, "Schön, dass du da bist.", 1);
      uhrwerk.push(setTimeout(function () { om.classList.remove("atmet"); text.hidden = true; }, t));
    });
  }

  /* --- Speisekarte filtern -------------------------------------------------- */

  var filter = eins(".filter");
  if (filter) {
    filter.addEventListener("change", function () {
      var wahl = eins("input:checked", filter).value, zahl = 0;
      alle("[data-essen] .gerichte").forEach(function (liste) {
        var sichtbar = 0;
        alle(":scope > li", liste).forEach(function (li) {
          var zeigen = wahl === "alles" || li.hasAttribute("data-" + wahl);
          li.hidden = !zeigen; if (zeigen) sichtbar++;
        });
        zahl += sichtbar;
        var gruppe = liste.closest("[data-essen]"), leer = eins(".leer", gruppe);
        if (leer) leer.hidden = sichtbar > 0 || alle(".gerichte > li:not([hidden])", gruppe).length > 0;
      });
      var ansage = eins("[data-filter-ansage]");
      if (ansage) ansage.textContent = wahl === "alles" ? "Alle Gerichte werden angezeigt." : zahl + " Gerichte passen.";
    });
  }

  /* --- Sprungleiste: zeigt, wo man gerade ist -------------------------------- */

  var leiste = eins(".leiste");
  if (leiste) {
    var ul = eins("ul", leiste), links = alle("a", leiste), aktuell = "", wartet = false;
    var wo = function () {
      wartet = false;
      var id = "";                                       /* leer heißt: noch ganz oben */
      links.forEach(function (a) {
        var z = D.getElementById(a.hash.slice(1));
        if (z && z.getBoundingClientRect().top <= innerHeight * 0.35) id = z.id;
      });
      if (id === aktuell) return;
      aktuell = id;
      if (!id) ul.scrollLeft = 0;
      links.forEach(function (a) {
        var ja = a.hash === "#" + id;
        a.classList.toggle("aktiv", ja);
        if (!ja) { a.removeAttribute("aria-current"); return; }
        a.setAttribute("aria-current", "true");
        ul.scrollLeft = a.offsetLeft - ul.offsetLeft - ul.clientWidth / 2 + a.offsetWidth / 2;
      });
    };
    var gleich = function () { if (!wartet) { wartet = true; requestAnimationFrame(wo); } };
    addEventListener("scroll", gleich, { passive: true });
    addEventListener("resize", gleich);
    gleich();
  }

  /* --- Reiter auf der Bestellseite: immer nur ein Formular zeigen -------------- */

  var reiter = eins(".reiter");
  if (reiter) {
    var blaetter = alle(".blatt-seite");
    var zeigeBlatt = function () {
      var id = location.hash.slice(1);
      if (!blaetter.some(function (b) { return b.id === id; })) id = blaetter[0].id;
      blaetter.forEach(function (b) { b.classList.toggle("sichtbar", b.id === id); });
      alle("a", reiter).forEach(function (a) {
        if (a.hash === "#" + id) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current");
      });
    };
    alle("a", reiter).forEach(function (a) {
      a.addEventListener("click", function (e) { e.preventDefault(); history.replaceState(null, "", a.hash); zeigeBlatt(); });
    });
    addEventListener("hashchange", zeigeBlatt);
    zeigeBlatt();
  }

  /* --- Anfragen: aus den Feldern wird eine fertige Nachricht ------------------ */

  function feldWert(f) {
    if (!f.value.trim()) return "";
    if (f.type === "date") return /^\d{4}-\d\d-\d\d$/.test(f.value) ? lang(f.value) : "";
    if (f.type === "time") return f.value + " Uhr";
    return f.value.trim();
  }

  function pruefe(f, form) {
    var wert = f.value.trim(), heute = jetzt().tag;
    if (f.required && !wert) return f.dataset.fehlt || "Bitte noch ausfüllen.";
    if (!wert) return "";
    if (f.type === "number" && f.min && +wert < +f.min) return f.dataset.zuklein || "Mindestens " + f.min + ".";
    if (f.type === "email" && !/^\S+@\S+\.\S+$/.test(wert)) return "Da fehlt noch etwas in der E-Mail-Adresse.";
    if (f.type === "date") {
      if (wert < heute) return "Dieser Tag ist schon vorbei.";
      var vorlauf = +(f.dataset.vorlauf || 0), frueh = plusTage(heute, vorlauf);
      if (wert < frueh) return "Bitte mindestens " + ZAHLEN[vorlauf] + " Tage vorher. Der früheste Tag ist " + lang(frueh) + ".";
      if (plan && f.hasAttribute("data-geoeffnet") && !amTag(wert).cafe) return "Am " + lang(wert) + " haben wir geschlossen.";
    }
    if (f.type === "time" && plan) {
      var tagFeld = eins('input[type="date"][data-geoeffnet]', form);
      var z = tagFeld && tagFeld.value ? amTag(tagFeld.value).cafe : null;
      var min = +wert.slice(0, 2) * 60 + +wert.slice(3, 5);
      if (z && (min < z.auf || min >= z.zu)) return "An diesem Tag haben wir von " + uhr(z.auf, true) + " bis " + uhr(z.zu) + " offen.";
    }
    return "";
  }

  function zeigeFehler(f, meldung) {
    var huelle = f.closest("label") || f.parentNode, alt = eins(".fehler", huelle);
    huelle.classList.toggle("falsch", !!meldung);
    f.setAttribute("aria-invalid", meldung ? "true" : "false");
    if (alt) alt.remove();
    if (meldung) {
      var s = D.createElement("span");
      s.className = "fehler"; s.textContent = meldung; huelle.appendChild(s);
    }
  }

  alle("form.anfrage").forEach(function (form) {
    var blase = eins(".blase", form), meldung = eins(".meldung", form);
    var felder = alle("input, select, textarea", form).filter(function (f) { return f.name; });

    function nachricht() {
      var zeilen = [], gruppen = {}, name = "", notiz = "";
      felder.forEach(function (f) {
        if (f.closest("[hidden]")) return;
        if (f.type === "checkbox" || f.type === "radio") {
          if (!f.checked) return;
          if (!gruppen[f.name]) { gruppen[f.name] = []; zeilen.push({ titel: f.name, liste: gruppen[f.name] }); }
          gruppen[f.name].push(f.value);
          return;
        }
        var w = feldWert(f);
        if (f.name === "Name") name = w;
        if (f.tagName === "TEXTAREA") { notiz = w; return; }
        if (w || f.required) zeilen.push({ titel: f.name, wert: w });
      });
      return { zeilen: zeilen, name: name, notiz: notiz };
    }
    function alsText() {
      var n = nachricht(), t = form.dataset.anrede + "\n\n";
      n.zeilen.forEach(function (z) {
        t += z.liste ? z.titel + ":\n" + z.liste.map(function (x) { return "- " + x; }).join("\n") + "\n" : z.titel + ": " + (z.wert || "…") + "\n";
      });
      if (n.notiz) t += "\n" + n.notiz + "\n";
      /* geschützte Leerzeichen aus der Seite gehören nicht in eine Nachricht */
      return (t + "\nLiebe Grüße" + (n.name ? "\n" + n.name : "")).replace(/\u00a0/g, " ");
    }
    function auffrischen() {
      /* Je nach Auswahl (data-weiche) sind andere im Team zuständig */
      var wahl = eins("[data-weiche] option:checked", form) || {}, d = wahl.dataset || {};
      var t = alsText(), an = d.an || form.dataset.an, nummer = d.whatsapp || form.dataset.whatsapp;
      var betreff = form.dataset.betreff + (wahl.value ? ": " + wahl.value : "");
      blase.textContent = t;
      alle("[data-senden]", form).forEach(function (a) {
        a.href = a.dataset.senden === "whatsapp"
          ? "https://wa.me/" + nummer + "?text=" + encodeURIComponent(t)
          : "mailto:" + an + "?subject=" + encodeURIComponent(betreff) + "&body=" + encodeURIComponent(t.replace(/\n/g, "\r\n"));
      });
      alle("[data-adresse]", form).forEach(function (s) { s.textContent = an; });
    }
    function allesGut() {
      var erstes = null;
      felder.forEach(function (f) {
        if (f.closest("[hidden]") || f.type === "checkbox" || f.type === "radio") return;
        var p = pruefe(f, form); zeigeFehler(f, p);
        if (p && !erstes) erstes = f;
      });
      var gruppe = eins("[data-mindestens-eins]", form);
      if (!erstes && gruppe && !eins("input:checked", gruppe)) {
        meldung.textContent = gruppe.dataset.mindestensEins; eins("input", gruppe).focus(); return false;
      }
      if (erstes) { meldung.textContent = "Schau bitte noch einmal auf die markierten Felder."; erstes.focus(); return false; }
      meldung.textContent = ""; return true;
    }

    form.addEventListener("submit", function (e) { e.preventDefault(); });
    form.addEventListener("input", function (e) {
      auffrischen(); meldung.textContent = "";
      if (e.target.getAttribute("aria-invalid") === "true") zeigeFehler(e.target, pruefe(e.target, form));
    });
    form.addEventListener("change", function (e) {
      auffrischen();
      if (e.target.name && (e.target.type === "date" || e.target.type === "time" || e.target.type === "number")) zeigeFehler(e.target, pruefe(e.target, form));
    });
    form.addEventListener("click", function (e) {
      var senden = e.target.closest("[data-senden]");
      if (senden) { auffrischen(); if (!allesGut()) e.preventDefault(); else meldung.textContent = "Alles bereit. Jetzt nur noch in deiner App auf Senden tippen."; }
      if (e.target.closest("[data-kopieren]")) {
        if (!allesGut()) return;
        var t = alsText(), fertig = function (ok) {
          meldung.textContent = ok ? "Kopiert. Du kannst den Text jetzt einfügen und an uns schicken." : "Das Kopieren hat nicht geklappt. Bitte markiere den Text und kopiere ihn von Hand.";
        };
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(function () { fertig(true); }, function () { fertig(false); });
        else fertig(false);
      }
    });

    /* Datumsfelder: frühester Tag */
    alle('input[type="date"]', form).forEach(function (f) { f.min = plusTage(jetzt().tag, +(f.dataset.vorlauf || 0)); });
    auffrischen();
  });

  /* Knöpfe wie „Dieses Paket anfragen“ wählen im Formular gleich das Richtige aus */
  alle("[data-waehle]").forEach(function (a) {
    a.addEventListener("click", function () {
      var ziel = D.getElementById(a.dataset.waehle);
      if (!ziel) return;
      if (ziel.tagName === "OPTION") { ziel.selected = true; ziel.closest("select").dispatchEvent(new Event("change", { bubbles: true })); }
      else { ziel.checked = true; ziel.dispatchEvent(new Event("change", { bubbles: true })); }
    });
  });

  /* --- Sprünge gleiten erst nach der ersten Berührung --------------------------- */
  /* So landen Links von anderen Seiten sofort am Ziel, statt an allen Fotos
     vorbeizufliegen. */

  ["pointerdown", "keydown"].forEach(function (was) {
    addEventListener(was, function () { D.documentElement.classList.add("gleitet"); }, { once: true, passive: true });
  });

  /* --- Fotos: weiter unten liegende gleich nach dem Start im Hintergrund holen -- */
  /* Sonst kommen sie bei langsamem Netz erst an, wenn man schon da ist. Im
     Datensparmodus bleibt es beim Nachladen. */

  var vorausladen = function () {
    if (navigator.connection && navigator.connection.saveData) return;
    alle('img[loading="lazy"]').forEach(function (bild) { if (bild.getClientRects().length) bild.loading = "eager"; });
  };
  if (D.readyState === "complete") vorausladen(); else addEventListener("load", vorausladen);

  /* --- Eversports: Buchung lädt erst nach Zustimmung -------------------------- */

  var EV = "maima-eversports", evFelder = alle(".ev");
  var merke = {
    lies: function () { try { return localStorage.getItem(EV) === "ja"; } catch (e) { return false; } },
    setze: function (ja) { try { if (ja) localStorage.setItem(EV, "ja"); else localStorage.removeItem(EV); } catch (e) { /* ohne Merken geht es auch */ } }
  };
  function evStarten() {
    evFelder.forEach(function (feld) {
      eins(".ev-frage", feld).hidden = true;
      feld.dataset.widget.split(/\s+/).forEach(function (id) {
        var w = D.createElement("div");
        w.className = "ev-widget"; w.setAttribute("data-eversports-widget-id", id);
        feld.insertBefore(w, eins(".ev-fuss", feld));
      });
      eins(".ev-fuss", feld).hidden = false;
    });
    var s = D.createElement("script");
    s.type = "module"; s.src = "https://widget-static.eversports.io/loader.js";
    s.onerror = function () { evKaputt(evFelder); };
    D.head.appendChild(s);
    setTimeout(function () { evKaputt(evFelder.filter(function (f) { return !alle(".ev-widget", f).some(evDa); })); }, 12000);
  }
  function evDa(w) { var k = w.firstElementChild; return !!k && (!k.shadowRoot || k.shadowRoot.childElementCount > 0); }
  function evKaputt(felder) {
    felder.forEach(function (feld) {
      var frage = eins(".ev-frage", feld);
      alle(".ev-widget", feld).forEach(function (w) { w.remove(); });
      eins(".ev-fuss", feld).hidden = true; frage.hidden = false;
      eins("p", frage).textContent = "Hier lässt sich " + feld.dataset.name + " gerade nicht laden. Direkt bei Eversports geht es genauso gut.";
      var knopf = eins("button", frage); if (knopf) knopf.remove();
      var link = eins("a.knopf", frage); if (link) link.classList.remove("rand");
    });
  }
  if (evFelder.length) {
    if (merke.lies()) evStarten();
    evFelder.forEach(function (feld) {
      eins(".ev-frage button", feld).addEventListener("click", function () { merke.setze(true); evStarten(); });
    });
  }
  alle("[data-ev-vergessen]").forEach(function (k) {
    k.addEventListener("click", function () {
      merke.setze(false);
      k.textContent = "Erledigt. Ab dem nächsten Laden fragen wir wieder.";
    });
  });
})();
