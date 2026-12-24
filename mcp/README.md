# Valesta MCP server

The Valesta MCP server gives the tools of a valuation to an AI program on the same computer. It uses the Model Context Protocol
(MCP). It has no dependencies and needs Node.js 20 or later.

[Your AI program, connected to Valesta](https://github.com/domestone-ai/Valesta/blob/main/docs/ai/README.md#6-your-ai-program-connected-to-valesta)
tells a user which programs can use this server and how to add it to them. This page is the reference: the options, the files,
the tools, the log of the proposals and the security.

## Start the server

```text
node valesta-mcp.js                      The AI program starts the server and speaks with it (stdio).
node valesta-mcp.js --http               The same. The Valesta web app at http://127.0.0.1:8790 shows the changes.
node valesta-mcp.js --http --no-stdio    Only HTTP: the web app, and MCP over HTTP at http://127.0.0.1:8790/mcp
```

| Option | Function | Default |
|---|---|---|
| `--http` | Starts the HTTP server for the web app and for MCP over HTTP | Off |
| `--no-stdio` | Does not use stdio | Off |
| `--port <number>` | Port of the HTTP server. If a different program uses it, the server takes the next free port, up to nine more | `8790` |
| `--projects <folder>` | Folder of the valuations | `Projects`, next to the folder of the server |
| `--project <file.json>` | The valuation that the server opens | The valuation that was used last |
| `--reports <folder>` | Folder of the reports | `Reports`, next to the folder of the server |
| `--web <folder>` | Folder of the web app | `Web`, next to the folder of the server |
| `--lang en\|es\|it` | Language of the names in the answers | `en` |
| `--geocoder nominatim\|https://…` | Address search for the tool `geocode` | Off |
| `--geodata` | Public geodata services for the assistant: OpenStreetMap Overpass through Private.coffee, and the Spanish Cadastre | Off |
| `--maps` | Map tiles in the exported reports, embedded in the file. Without it, the reports have schematic maps | Off |
| `--no-redact` | Lets the AI read the client's name and the agency's contact details | Off |

Most AI programs start the server with an entry of this form in a JSON file:

```json
{ "mcpServers": { "valesta": { "command": "node", "args": ["C:/Valesta/mcp/valesta-mcp.js", "--http"] } } }
```

When the AI program closes, the server gives its last answer, saves the valuation and stops. A server that a person started
with `--http`, and to which no program spoke through stdio, continues.

## The files

Each valuation is a JSON file in the folder `Projects`. The server saves it after each change, and it writes only what changed.

- Two AI programs can be open at the same time. Each one starts its own server. When they use the same valuation, each server
  reads what the other one wrote.
- When a person opens another valuation in the web app, that valuation has its own file. The first one stays in its file.
- `project_new` and `project_save` do not write over the file of another valuation. They ask for a different name.
- If another program holds the file, for example an antivirus or a cloud folder, the server tries again until the change is
  saved. If the server must end before that, it puts the work in a new file beside the first one.
- A file that the server cannot read stays as it is. The work goes in a new file.
- The web app keeps the last version that it had together with the server. If you worked in the web app while the server was
  closed, it joins your work and the work of the AI when it starts again.

## Tools

| Group | Tools |
|---|---|
| Files | `project_info`, `project_list`, `project_new`, `project_open`, `project_save` |
| Data of the valuation | `get_valuation`, `update_fields`, `add_comparable`, `update_comparable`, `remove_comparable`, `set_rooms`, `set_report_text` |
| Result | `compute_valuation`, `review_valuation` |
| Report and style | `report_export`, `profile_list`, `profile_apply` |
| Web app | `open_web_app` |
| Outside services | `geocode` (needs `--geocoder`), `nearby_places` and `cadastre_lookup` (need `--geodata`) |

There is also the prompt `valesta_assistant` and the resource `valesta://project/current` (the valuation that is open). The tools
for the data and the result are the same as in the assistant of the app (`lib/aitools.js`).

**Labels.** Each tool has a title and says what it does (the annotations of the protocol). Many programs use them to decide when
they ask the person:

| Label | Tools |
|---|---|
| It only reads | `project_info`, `project_list`, `profile_list`, `get_valuation`, `compute_valuation`, `review_valuation`, `geocode`, `nearby_places`, `cadastre_lookup` |
| It removes something, or writes over it | `remove_comparable`; `report_export`, because a report takes the place of the one with the same name |
| It uses an outside service | `geocode`, `nearby_places`, `cadastre_lookup`; `report_export` with `--maps` |

The other tools write data in the valuation, or open a valuation or the web app. The person can reject each proposal in the web
app, and the values of before come back.

**`project_new`** starts from `template: "blank"` or `"example"`. A blank valuation needs the country of the property (`country`,
for example `IT`): the documents, the rules, the words and the currency of the report follow it. The other arguments are optional:
`property_type` (default `RES.APARTMENT`), `purpose` (default `sale`), `report_language`, `address`, `municipality` and `file`.
Usual words such as `Italy` or `Flat` become the code. When a code is wrong or missing, the server changes nothing and answers
with the codes that it accepts.

**`compute_valuation`** gives the value, the range, the statistics and the warnings. `quality` is the reliability of the value.
`factors_compared` tells for how many of the factors the property and the comparables have data (`on_average`, `of`) and which
factors most comparables do not have (`missing`).

**`report_export`** writes the report as HTML, as PDF (with Chrome or Edge) or both, in the 17 report languages. If the old report
is open in another program, the new one gets the next name (`…_EN_2.pdf`). File names and folders that a program gives stay in
the folders `Projects` and `Reports`.

`compute_valuation` and `report_export` also give `notice`: the text that tells a person that Valesta is a support tool. The
instructions of the server ask the AI to pass it on with each value and each report.

## What the AI can read

The tools and the resource give no photos, logos and signatures. Without `--no-redact`, they also hide the client's name and the
agency's address, telephone, email and licence number, and replace these names in the texts of the valuation.

## The log of the proposals

Each change that a program makes is a proposal. The web app shows it in the review queue, and the person accepts it or rejects
it. All the changes of one connection are one proposal, until the person decides. The log has the name of the program that
sent them (`clientInfo` of the `initialize` request) and is part of the project file. The report says how many proposals it
used and whether a person reviewed them.

Over HTTP the answer to `initialize` has the header `Mcp-Session-Id`. A program that sends it back has a proposal of its own.

## Live sync and security

The HTTP server accepts connections only from this computer (127.0.0.1). It rejects other Host and Origin headers (DNS
rebinding) and serves only the files of the web app folder. Each version of the valuation has a number: `PUT /api/project` with
an old number (`base`) gets the answer 409, and the web app then reads the new version first.

The web app joins the changes of the AI with those of the person. When both change the same field, the value of the person
stays.
