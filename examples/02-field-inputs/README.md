# 02: Field inputs

**Shows:** `Fields`, `FieldInput`, `toFieldInputs()`, the formats `RAW`, `TEXT` and `HTML`.

```bash
npm run build && npm run examples -- 02
```

A field is written by its **attribute identifier** (the one of the administration, whatever the schema's naming
style) and its value in the **string format** of its datatype:

| Datatype | Value |
|---|---|
| `ezstring`, `eztext`, `ezemail` | the text |
| `ezinteger`, `ezfloat` | digits (`3`, `2.5`) |
| `ezboolean` | `1` or `0` (the object form turns `true`/`false` into them) |
| `ezdate`, `ezdatetime` | a Unix time in seconds |
| `ezselection` | option names separated by `\|` |
| `ezobjectrelationlist` | object ids separated by `-` |
| `ezxmltext` | `format: 'TEXT'` (a paragraph per block of text) or `format: 'HTML'` (simple HTML) |
| `ezimage`, `ezbinaryfile`, `ezmedia` | never a value: `upload` with a `Blob` or `File` (example 08) |

The mock turns `TEXT` into paragraphs like the server; it does not check the formats of other datatypes, the server
does. `@exponentialcms/datatypes` writes each format for you.
