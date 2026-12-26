/* ==========================================================================
   ÖFFNUNGSZEITEN

   Hier ändern, dann stimmt es überall auf der Website: beim Status
   „jetzt offen“, in der Wochenübersicht und bei den Reservierungen.

   So geht es:
   - Zeiten immer so schreiben:  "09:00-17:00"
   - Geschlossen:                "zu"
   - Datum immer so schreiben:   "24.12.2026"
   - Anführungszeichen und Kommas bitte stehen lassen.

   Ausprobieren: An die Adresse der Startseite  ?jetzt=2027-01-01T10:00
   anhängen. Die Seite tut dann so, als wäre es der 1. Januar um 10 Uhr.
   ========================================================================== */

var MAIMA_ZEITEN = {

  /* --- Ganz normale Woche ------------------------------------------------ */
  woche: {
    Montag:     { cafe: "zu" },
    Dienstag:   { cafe: "zu" },
    Mittwoch:   { cafe: "09:00-17:00", kueche: "09:00-15:00" },
    Donnerstag: { cafe: "09:00-17:00", kueche: "09:00-15:00" },
    Freitag:    { cafe: "09:00-17:00", kueche: "09:00-15:00" },
    Samstag:    { cafe: "09:00-18:00", kueche: "09:00-16:00" },
    Sonntag:    { cafe: "09:00-18:00", kueche: "09:00-16:00" }
  },

  /* --- Ferien, Feiertage, Ausnahmen --------------------------------------
     Ein Eintrag gilt vom ersten bis zum letzten Tag, danach verschwindet er
     von selbst. Passen zwei Einträge auf denselben Tag, gewinnt der untere.
     ---------------------------------------------------------------------- */
  ausnahmen: [
    { von: "21.12.2026", bis: "10.01.2027", cafe: "09:00-18:00", kueche: "09:00-16:00", name: "Weihnachtsferien" },
    { von: "24.12.2026", bis: "26.12.2026", cafe: "zu",                                name: "Weihnachten" },
    { von: "31.12.2026", bis: "31.12.2026", cafe: "09:00-16:00", kueche: "09:00-16:00", name: "Silvester" },
    { von: "01.01.2027", bis: "01.01.2027", cafe: "zu",                                name: "Neujahr" },
  ]

};
