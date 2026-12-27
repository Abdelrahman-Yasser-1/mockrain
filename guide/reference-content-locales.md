---
title: Public content languages
summary: Choose the language and direction of public content responses.
screen: [content]
keywords: [locale, language, content, rtl, fallback, Accept-Language]
level: advanced
---
# Public content languages

Your app asks for a language with `?locale` or with the `Accept-Language` header.

- `?locale` ignores capitals. The exact code is tried first, then the base language (`ar-EG` → `ar`, `es-419` → `es`). An unknown code gets 400.
- Without it, the languages in `Accept-Language` are tried, the one with the highest quality first, then the default language. For example, `ar-SA,en;q=0.5` prefers Arabic when the backend has it.

Each entry says which language it has in `locale`, and its direction in `dir` (`rtl` or `ltr`). A script in the code decides the direction: `pa-Arab` is right to left and `ku-Latn` is left to right. Without a script, the language decides.

A field that is empty in one language takes its text from the base language, then from the default one. `fallbackFields` names those fields. An entry of a type that is not translated always uses the default language and its direction.

To add a language:

1. Open **Content > Languages** and choose **Add language**.
2. Type its code and choose **Add**.
3. Open an entry in **Entries**. It has one tab for each language. After eight, **More languages** has the rest.

The fields of a language use its direction. For the entries themselves, see [Entries, types and languages](./content.md).
