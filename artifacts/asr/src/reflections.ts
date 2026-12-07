/**
 * English reflections, translation by Marmaduke Pickthall (The Meaning of the Glorious Koran, 1930),
 * which is in the public domain. Text was checked against the alquran.cloud "en.pickthall" edition.
 * Bundled locally; the app makes no network requests.
 */
export interface Reflection {
  lines: string[];
  ref: string;
}

export const REFLECTIONS: Reflection[] = [
  {
    lines: [
      "By the declining day,",
      "Lo! man is a state of loss,",
      "Save those who believe and do good works, and exhort one another to truth and exhort one another to endurance.",
    ],
    ref: "Surah Al-Asr · 103:1–3",
  },
  {
    lines: ["And He it is Who hath appointed night and day in succession, for him who desireth to remember, or desireth thankfulness."],
    ref: "Surah Al-Furqan · 25:62",
  },
  {
    lines: ["So when thou art relieved, still toil", "And strive to please thy Lord."],
    ref: "Surah Ash-Sharh · 94:7–8",
  },
  {
    lines: ["Allah tasketh not a soul beyond its scope."],
    ref: "Surah Al-Baqarah · 2:286 (opening)",
  },
];
