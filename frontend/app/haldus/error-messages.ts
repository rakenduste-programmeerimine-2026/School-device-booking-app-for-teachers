// Admin error texts, keyed by database error code or message; shared by the actions and the page.

export const errorMessages: Record<string, string> = {
  "23505": "Selline kirje on juba olemas.",
  "42501": "Ainult admin saab seda teha.",
  "23514": "Kontrolli andmeid: nimi, kogus, kuupäevade ja kellaaegade järjekord.",
  "23P01": "Õppeaasta kattub mõne teise õppeaastaga.",
  "23503": "Valitud õppeaastat ei leitud.",
  "22007": "Kuupäev või kellaaeg on puudu või vigane.",
  "22008": "Kuupäev või kellaaeg on puudu või vigane.",
  not_found: "Midagi ei muudetud: kirjet ei leitud. Värskenda lehte.",
  empty_name: "Sisesta seadme nimi.",
  invalid_quantity: "Sisesta kogus, mis on vähemalt 1.",
  default: "Salvestamine ebaõnnestus.",
  last_admin: "Viimast admini ei saa eemaldada.",
};
