# Field formats (deep dive)

**What this is.** How each datatype's value is written: the string format the server reads, rich text formats,
files, and the object and list forms of `fields`. **When to use it.** Writing any field that is not a plain text line.

Quick example:

```ts
await writer.updateContent({
  id: 312,
  fields: [
    { identifier: 'title', value: 'Opening hours' },                                   // ezstring
    { identifier: 'intro', value: 'Mondays closed.\n\nOtherwise 9 to 5.', format: 'TEXT' }, // ezxmltext
    { identifier: 'event_date', value: String(Math.floor(Date.UTC(2026, 11, 24) / 1000)) }, // ezdate
    { identifier: 'featured', value: '1' },                                            // ezboolean
  ],
});
```

## The rule

A field is written by its **attribute identifier** (the identifier in the administration, whatever the schema's
naming style: `short_title`, never `shortTitle`) and its value in the **string format** of its datatype: the format of
the CSV import and of the kernel's `fromString()`.

## Formats by datatype

| Datatype | Value | Example |
|---|---|---|
| `ezstring` | the text | `Ten minutes of mobility` |
| `eztext` | the text, newlines kept | `Line one\nLine two` |
| `ezemail` | the address | `info@example.com` |
| `ezinteger` | digits, optional sign | `42` |
| `ezfloat` | a finite decimal with a dot; `''` for none | `2.5` |
| `ezboolean` | `1` or `0` (other text is mapped to 0 or 1 by the kernel) | `1` |
| `ezdate` | a Unix time in seconds (an integer); `''` for none | `1798070400` |
| `ezdatetime` | a Unix time in seconds; `''` or non-numeric text for none | `1798113600` |
| `eztime` | `HH:MM` or `HH:MM:SS` (a valid time of day) | `13:45` |
| `ezselection` | option names separated by `\|` (names that are not options are skipped) | `Easy\|Quick` |
| `ezkeyword` | keywords separated by commas (trimmed, duplicates removed) | `mobility, morning` |
| `ezobjectrelation` | an object id | `312` |
| `ezobjectrelationlist` | object ids separated by `-` (each once; missing objects skipped) | `312-313-314` |
| `ezurl` | the address, optionally `\|` and the link text; unsafe schemes (`javascript:`) are refused | `https://example.com\|Example` |
| `ezxmltext` | with `format: 'TEXT'`: plain text, a paragraph per block separated by an empty line; with `format: 'HTML'`: simple HTML (`p`, `h1`-`h6`, `strong`, `em`, `a`, lists, tables); unknown markup is dropped; `RAW`: the stored XML | |
| `ezimage`, `ezbinaryfile`, `ezmedia` | never a value: `upload` with a `Blob`/`File` | see [uploads.md](uploads.md) |
| other datatypes | their `fromString()` format | see the datatype's documentation |

The exact format of a datatype is the kernel's: when in doubt, export an object with the CSV export of the
administration and look. `@exponentialcms/datatypes` has a typed formatter per datatype.

## The object form

```ts
const fields = { name: 'News', priority: 3, show_children: true };
// sent as [{ identifier: 'name', value: 'News' }, { identifier: 'priority', value: '3' }, { identifier: 'show_children', value: '1' }]
```

| JavaScript value | Sent as |
|---|---|
| `string` | as is |
| `number` | `String(n)`: `3`, `2.5`, `1e+21` for huge numbers (avoid: write digits yourself) |
| `boolean` | `'1'` or `'0'` |

The object form has no `format` and no `upload`: use the list form for rich text and files. Both forms may be mixed
only by converting first: `[...toFieldInputs(simple), { identifier: 'body', value: html, format: 'HTML' }]`.

## Edge cases

- **Empty values.** `{ identifier: 'intro', value: '' }` clears a field (when the datatype allows empty). Leaving a
  field out of `updateContent` keeps it.
- **`value` left out** in a `FieldInput` sends no `value`; the server treats the field as empty unless it has an
  `upload`.
- **Required fields** must be present in `createContent`; `updateContent` keeps their old value.
- **Hidden fields** (`HiddenFieldList[]`, `ezuser`, `ezpassword`) are never written, whoever asks.
- **Identifiers** are checked by the writer: letters, digits, `_`, `-`.
- **Formats** other than `RAW`, `TEXT`, `HTML` are refused by the writer; `TEXT`/`HTML` on a non-rich-text field are
  the server's to judge.
