const languages: {[key: string]: string} = {
    en: "English",
    fr: "Français",
    es: "Español",
    it: "Italiano",
    nl: "Nederlands",
    de: "Deutsch",
    pt: "Português",
    ja: "日本語",
    ko: "한국어",
    zh: "中文",
    ru: "Русский",
    ar: "العربية",
    hi: "हिन्दी",
    tr: "Türkçe",
    pl: "Polski",
    cs: "Čeština",
    sv: "Svenska",
    da: "Dansk",
    fi: "Suomi",
    no: "Norsk",
    el: "Ελληνικά",
    he: "עברית",
};

const locales: {[key: string]: string} = {
    US: "United States",
    GB: "United Kingdom",
    CA: "Canada",
    AU: "Australia",
    FR: "France",
    DE: "Germany",
    ES: "Spain",
    IT: "Italy",
    PT: "Portugal",
    BR: "Brazil",
    NL: "Netherlands",
    BE: "Belgium",
    CH: "Switzerland",
    JP: "Japan",
    KR: "South Korea",
    CN: "China",
    TW: "Taiwan",
    IN: "India",
    RU: "Russia",
    SA: "Saudi Arabia",
    AE: "United Arab Emirates",
    MX: "Mexico",
    AR: "Argentina",
    CL: "Chile",
    CO: "Colombia",
    PE: "Peru",
    VE: "Venezuela",
    PL: "Poland",
    CZ: "Czech Republic",
    SE: "Sweden",
    DK: "Denmark",
    FI: "Finland",
    NO: "Norway",
    GR: "Greece",
    IL: "Israel",
};

export function languageText(language: string) {
    if(!language) return "";

    const clean = language.trim();
    const lang = clean.slice(0, 2).toLowerCase();
    const locale = clean.length > 3 && /[-_]/.test(clean[2]) ? clean.slice(3) : "";
    const localeCode = locale.toUpperCase();
    const languageName = languages[lang] ?? clean.toUpperCase();
    const localeName = localeCode in locales ? locales[localeCode] : locale;

    return localeName && localeName !== locale
        ? `${languageName} (${localeName})`
        : languageName;
}