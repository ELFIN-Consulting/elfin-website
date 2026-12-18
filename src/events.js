// Veranstaltungen mit Anmeldeformular. Ein Eintrag je Veranstaltung; die Seite schickt
// ihre ID im Feld "event" an REGISTER_PATH (forms.js).
//
// Nach der Veranstaltung: Eintrag entfernen, dann nimmt der Server keine Anmeldungen mehr an.
export const REGISTER_PATH = "/forms/register";

export const EVENTS = {
  "handprint-workshop-2027": {
    title: "Value Selling with Sustainability Handprints",
    pages: { en: "/focus/handprint-workshop/", de: "/de/handprint-workshop/" },
    when: {
      en: "Thursday, 25 February 2027, 09:00–15:30, followed by a social event and networking",
      de: "Donnerstag, 25. Februar 2027, 09:00–15:30 Uhr, anschließend Social Event und Networking",
    },
    place: { en: "Mediapark 6, Cologne", de: "Mediapark 6, Köln" },
    // Werte wie im Formular (value-Attribut), auf beiden Sprachseiten gleich
    industries: [
      "Agriculture",
      "Chemicals",
      "Pharma",
      "Food",
      "Retail",
      "Other",
    ],
  },
};
