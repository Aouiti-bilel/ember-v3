export type Locale = "en" | "fr" | "ar";
export type TextDirection = "ltr" | "rtl";

export type LocaleMessages = {
  language: {
    label: string;
    options: Record<Locale, string>;
  };
  text: Record<string, string>;
};
