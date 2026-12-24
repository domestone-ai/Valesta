# AI in Valesta

Italiano: [README.it.md](README.it.md)

This guide tells you how to use artificial intelligence (AI) with Valesta. We wrote it in ASD-STE100 Simplified Technical
English.

The AI is optional: Valesta calculates the value and makes the report without it. If you want an AI, you choose which one.
There are two groups:

- **cloud AI services** (e.g. Claude, ChatGPT, Gemini): the model works on the servers of a company;
- **local AI** (e.g. Qwen, DeepSeek, Glimmer): the model works on your computer.

The names in this guide are examples, not recommendations. We examined the products of the other companies on 23 December
2026. These companies can change their products, plans and prices. Before you start, read the pages in
[References](#10-references).

## Contents

1. [What the AI does](#1-what-the-ai-does)
2. [Select a way](#2-select-a-way)
3. [Copy and paste](#3-copy-and-paste)
4. [The assistant in Valesta with a cloud service](#4-the-assistant-in-valesta-with-a-cloud-service)
5. [The assistant in Valesta with a local AI](#5-the-assistant-in-valesta-with-a-local-ai)
6. [Your AI program, connected to Valesta](#6-your-ai-program-connected-to-valesta)
7. [Phone and tablet](#7-phone-and-tablet)
8. [Data protection](#8-data-protection)
9. [Problems and solutions](#9-problems-and-solutions)
10. [References](#10-references)

## 1. What the AI does

The AI reads the data that you give to it: text, documents, photos and dictation. It puts these data into the fields of the
valuation. It can do these tasks:

- Write the data of the property, of the client and of the report into the fields.
- Add and change the comparables, their levels and the rooms of the property.
- Calculate the valuation and do the quality review.
- Write the texts of the report and make them better.
- Search the web for comparables and market statistics, if your AI has a web search.
- Find the location of the property and the services near it, if you turn on these outside services. In Spain, it also finds
  the cadastral data.

You keep the control of the valuation:

- Each change of the AI is a proposal. You accept it, edit it or reject it in **AI proposals to review**.
- The fields that the AI filled stay marked until you confirm them.
- The valuation keeps a log of the work of the AI. The report shows that you used AI, the name of the service and how much of
  its work you reviewed.
- The AI cannot confirm the market inputs: the negotiation coefficient, the time trend and the annex values. You must confirm
  them.
- The AI cannot change the coefficients and the annex amounts that you set directly for a comparable.

> **CAUTION:** An AI can make mistakes and can invent data. Examine each proposal before you accept it. You are responsible
> for the valuation. The AI is not responsible for it.

## 2. Select a way

| | Copy and paste | The assistant in Valesta | Your AI program, connected |
|---|---|---|---|
| **What it is** | You give an instruction to a chat, and bring its answer back | The assistant works with you in Valesta | The AI program on your computer fills in the valuation that is open |
| **With a cloud service** | The chat that you already use, a free one too | The key of the service | Your account or your subscription, when the service allows it |
| **With a local AI** | The chat of your program | A program on your computer | A program that can use MCP servers |
| **Cost** | Nothing more than the chat | Cloud service: what you use. Local AI: nothing | Your subscription. Local AI: nothing |
| **Computer** | Yes | Yes | Yes |
| **Phone and tablet** | Yes | With a cloud service | No |
| **How** | [Section 3](#3-copy-and-paste) | [Section 4](#4-the-assistant-in-valesta-with-a-cloud-service) and [section 5](#5-the-assistant-in-valesta-with-a-local-ai) | [Section 6](#6-your-ai-program-connected-to-valesta) |

If you do not know which way to select, start with the copy and paste. It works with every chat and you install nothing.

## 3. Copy and paste

1. In the first or in the second screen of the short path, select **Prepare with your AI**. You also find it in the step of
   the comparables and in the **AI** panel.
2. Select **Copy the instruction**. On a phone, **Share** gives the instruction to the app of the chat.
3. Open your chat and paste the instruction.
4. In the chat, add what you have: the description of the property, the listings with their price and area, the documents.
   Then send the message.
5. Copy the full answer of the chat.
6. In Valesta, select **Paste**. The words around the data do no harm.
7. Read **This is what I found**. Valesta shows the data, the data that it did not use, and what is missing.
8. Select **Use these data**. The data go into the valuation as proposals.
9. Examine the proposals.

> **NOTE:** The company of the chat receives what you write in it. Do not write the names of persons.

## 4. The assistant in Valesta with a cloud service

### 4.1 Get a key

The assistant uses the key of the service (API key). The key is not the same thing as the subscription to the chat: usually you
pay for what you use. Some subscriptions include a monthly credit for the key. Read the pages of your service in
[References](#10-references).

| Service | Page for the key | Location of the company |
|---|---|---|
| ChatGPT (OpenAI) | <https://platform.openai.com/api-keys> | United States |
| Claude (Anthropic) | <https://platform.claude.com/settings/keys> | United States |
| Gemini (Google) | <https://aistudio.google.com/apikey> | United States |
| Groq | <https://console.groq.com/keys> | United States |
| Mistral | <https://console.mistral.ai/api-keys> | France |
| OpenRouter | <https://openrouter.ai/settings/keys> | United States |
| Other services with an OpenAI-compatible address | The pages of the service | The pages of the service |

1. Open the page of the service.
2. Sign in, or make an account.
3. If the service asks for it, add a payment method or buy credit.
4. Make a new key and copy it.

> **CAUTION:** Do not give your key to other persons. A person with your key can use your account, and you pay for this use.

> **NOTE:** With a free key, some services use the contents to make their products better. Read the terms of the service
> before you send the data of a client.

### 4.2 Connect the service

1. In Valesta, select **AI** at the top of the window. Then select **Connect an AI**.
2. In **Cloud AI services**, select the service. If it is not in the list, select **Another service, with its address**. Then
   select or write its address.
3. Paste the key into **API key**. **Get a key ↗** opens the page of section 4.1.
4. Select **Test connection**. Valesta reads the models that the service has now. The test sends no data of the valuation.
5. If Valesta asks for a model, select one. The model must be able to use tools (tool calls).
6. Select **OK**.
7. Write your first message and send it. Valesta tells you which data the service receives.
8. Read the text. If you agree, select **I agree, send**.

| Setting | Function | Default |
|---|---|---|
| **Remember the key on this device** | Keeps the key on the device. The key is not encrypted. When this setting is off, Valesta forgets the key when you close it. | Off |
| **Do not send the client’s name or the agency’s contact details** | Takes these data out of the valuation that the service receives, also out of its texts. It does not change your messages and your files. | On |
| **Reasoning depth**, in **Other options** | **Fast**, **Balanced** or **Thorough**. A deeper level needs more time and costs more. Not all the services have it. | **Balanced** |
| **Web search (comparables, statistics)**, in **Other options** | Lets the assistant search the web through the service. Not all the services have it. | On |
| **Public geodata services for the assistant**, in **Other options** | Sends the coordinates of the property to OpenStreetMap Overpass, through Private.coffee (Austria). Sends the cadastral reference or the coordinates to the Spanish Cadastre. These services also receive your IP address. | Off |

Each address has its own key and its own model: the key of one service never goes to another. Valesta never writes a key into
the file of a valuation.

### 4.3 Use the assistant

1. Write your request in the message field.
2. To dictate your request, select the microphone (**Voice dictation**). In a browser, Valesta asks the first time who writes
   what you say: the browser or your system. Some browsers send the audio to an online service of their maker (Google for
   Chrome, Microsoft for Edge, Apple for Safari). Valesta does not receive the audio.
3. To attach files, select the paper clip. You can also paste files into the message field.
4. Select **Send**.
5. Read the answer of the assistant.
6. Examine the proposals in **AI proposals to review**. For each proposal, select **Accept**, **Edit** or **Reject**. To accept
   all the proposals, select **Accept all**.

The buttons for quick requests are: **Fill from documents**, **Find comparables**, **Services and cadastre**, **Review the
report**, **Improve the texts** and **Explain the result**.

| File | Limit | What Valesta does |
|---|---|---|
| PDF | 25 MB | Sends the file. Only the services ChatGPT, Claude and Gemini can read it: for the others, attach a Word file or paste the text. |
| Images (JPEG, PNG, WebP, GIF) | No limit | Makes each image smaller (1600 pixels) before it sends it. The model must be able to read images. |
| Word (`.docx`) | 150,000 characters | Reads the text on your device. Sends only the text. |
| Text (`.txt`, `.md`, `.csv`, `.tsv`, `.json`, `.xml`, `.html`, `.htm`, `.eml`) | 150,000 characters | Sends the text. |

### 4.4 Photos and the condition of the property

The assistant can see these items in the photos: the finishes, the kitchen, the bathrooms, the floors, the windows, signs of
damp and the general maintenance. From the photos, it can propose levels, for example for the factor **Condition and
finishes**. The assistant cannot see:

- the installations in the walls, and their conformity;
- structural defects;
- work done without a permit.

The light, the furniture and the angle of a photo can give a wrong impression.

> **CAUTION:** Do not use photos as the only source of data for the condition of the property. Do a site visit.

## 5. The assistant in Valesta with a local AI

A local AI is a program on your computer with a model that you download. There is no key, there is no cost for the use, and the
data do not leave the computer. The computer must have plenty of memory: more than the size of the model.

### 5.1 Prepare the program

**LM Studio**

1. Install LM Studio from <https://lmstudio.ai>.
2. Download a model that can use tools. LM Studio shows a hammer near its name.
3. Load the model with a context length of 16,000 tokens or more.
4. In the **Developer** tab, turn on **Start server**. In the server settings, turn on **Enable CORS**.

**Ollama**

1. Install Ollama from <https://ollama.com>.
2. Download a model that can use tools. The page <https://ollama.com/search?c=tools> shows them. The command is
   `ollama pull` and the name of the model.
3. Make sure that Ollama is open. You do not set the context length: Valesta asks for the length that the valuation needs.

**Another program**

Use a program with an OpenAI-compatible address, for example `http://localhost:8080/v1`. You find the address in the settings
of the program, near the words “server” or “API”.

### 5.2 Connect it

1. In Valesta, select **AI** at the top of the window. Then select **Connect an AI**.
2. In **Local AI**, select the program.
3. Valesta finds the program and its models. If it does not find them, it tells you what to do.
4. Select a model. Then select **OK**.

| Where you use Valesta | Local AI |
|---|---|
| Valesta for Windows | Yes. This is the most direct way. |
| Web app in Chrome, Edge or Firefox | Yes. If the browser asks for the permission to connect to the local network, allow it. Ollama must also accept the web app: see below. |
| Web app in Safari | No. In Safari, a web page cannot use a program of the computer. Use Chrome, Edge or Firefox. |
| The file `Valesta.html` in a browser | With LM Studio. Ollama does not accept a page that you open from a file. |
| Phone and tablet | No |

**Ollama and the web app.** Ollama accepts only the pages that you allow. Run the command for your system. Then close Ollama and
open it again.

| System | Command |
|---|---|
| Windows | `setx OLLAMA_ORIGINS "https://domestone-ai.github.io"` |
| macOS | `launchctl setenv OLLAMA_ORIGINS "https://domestone-ai.github.io"`. Do it again when you start the computer again. |
| Linux | `OLLAMA_ORIGINS="https://domestone-ai.github.io" ollama serve` |

The command replaces the old value. If you allowed other addresses before, write all of them, with a comma between them.

> **CAUTION:** Do not write `*` as the value. With `*`, every web page that you open can use Ollama.

### 5.3 What is different

- The assistant cannot read PDF files. Attach a Word file, or paste the text into your message.
- The assistant can read photos only with a model that can read images.
- There is no web search.
- Small models make more mistakes. Examine each proposal with more care.

## 6. Your AI program, connected to Valesta

The Model Context Protocol (MCP) connects an AI program to tools. The Valesta MCP server is a small program on your computer. It
gives the tools of the valuation to an AI program on the same computer. Thus you can use the account that you already have, or a
local AI, without a key. The server accepts connections only from your computer.

### 6.1 The programs

| Program | What you need | Where you add the server |
|---|---|---|
| Antigravity (Google) | A Google account | **Plugins** › **Installed** › **MCP Servers** › **Copy Config File Path**: the file `mcp_config.json` |
| ChatGPT for computers (OpenAI) | A ChatGPT account | **Settings** › **MCP servers** › **Add server** |
| Claude for computers (Anthropic) | A Claude account | **Settings** › **Developer** › **Edit Config**: the file `claude_desktop_config.json` |
| LM Studio (local AI) | A model on your computer | **Program** › **Install** › **Edit mcp.json** |

Other programs that can start a local MCP server also work, for example Claude Code, Codex CLI, Kimi Code CLI, Qwen Code and VS
Code. See [section 6.3](#63-add-the-server-to-the-program).

> **NOTE:** The plans, the limits and the countries of these programs can change. Read the current conditions before you start.

The chat in a web page and the AI apps for the phone cannot use the server, because they do not work on your computer. With them,
use the [copy and paste](#3-copy-and-paste).

> **CAUTION:** Do not make the MCP server available on the internet, for example with a tunnel. If you do, other persons can read
> and change your valuations.

### 6.2 Prepare the server

You need a computer with Windows, macOS or Linux, and Node.js 20 or later from <https://nodejs.org>.

1. Download `Valesta-MCP-1.2.0.zip` from the [latest release](https://github.com/domestone-ai/Valesta/releases/latest).
2. Extract the file to a permanent location, for example `C:\Valesta`.
3. Make sure that the folder has the folders `mcp` and `Web` in it.

You can also build the server from the source: `python -I build.py` makes the folder `dist`, with `mcp` and `Web` in it.

The server writes the valuations to the folder `Projects` and the reports to the folder `Reports`, next to the folder `mcp`.

### 6.3 Add the server to the program

In the examples, `C:/Valesta` is the folder of section 6.2. If your folder is different, change the text.

**With a file.** Antigravity, Claude for computers and LM Studio, and also Kimi Code CLI (`~/.kimi-code/mcp.json`) and Qwen Code
(`~/.qwen/settings.json`), read this text in their file:

```json
{
  "mcpServers": {
    "valesta": { "command": "node", "args": ["C:/Valesta/mcp/valesta-mcp.js", "--http"] }
  }
}
```

If the file already has the section `mcpServers`, add only the entry `valesta`.

**With a window.** In ChatGPT for computers, select **Add server**. Write the name `valesta` and select **STDIO**. The command is
`node`. The arguments are `C:/Valesta/mcp/valesta-mcp.js` and `--http`. Save the server and select **Restart**. In VS Code, the
command **MCP: Add Server** asks for the same data.

**With a command.** In a terminal:

```text
agy mcp add valesta -- node C:/Valesta/mcp/valesta-mcp.js --http
claude mcp add valesta -s user -- node C:/Valesta/mcp/valesta-mcp.js --http
codex mcp add valesta -- node C:/Valesta/mcp/valesta-mcp.js --http
```

The first line is for Antigravity CLI, the second for Claude Code, the third for Codex CLI. Codex CLI and ChatGPT for computers use
the same settings.

### 6.4 Use the server

1. Close the AI program fully and start it again.
2. Make sure that the program shows the tools of Valesta. In a program with a command line, type `/mcp`.
3. Ask the AI to open the Valesta web app. Or open `http://127.0.0.1:8790` in your browser.
4. Make sure that Valesta shows **Connected to the MCP server: changes by the external assistant appear here**.
5. Write your request in the AI program. Attach the documents and the photos there.
6. In Valesta, examine the changes. Valesta shows them as one proposal with the name of the AI program. Accept or reject each
   change.

Examples of requests:

- “Start a new valuation of a flat in Modena, Italy.”
- “Read the attached deed and fill in the data of the property.”
- “Calculate the valuation and do the quality review.”
- “Export the report to PDF in Italian.”

Your AI program can ask you before it uses a tool. Valesta tells the program which tools only read, and which ones remove something
or write over it. The way to always allow a tool is in the settings of the program.

You can write in Valesta while the AI works: if you and the AI change the same field, your value stays. If you reviewed none of the
proposals, the report calls itself a draft.

The server saves the valuation after each change. When you start the AI program again, it opens the valuation that you used last. If
you worked in the web app while the AI program was closed, Valesta joins your work and the work of the AI.

To use a valuation that you already have, for example after a site visit:

1. In Valesta, open the valuation and select **Save**. Valesta makes a file (`.json`) with the photos in it.
2. Copy the file into the folder `Projects` of the server.
3. In the AI program, write “Open the project” and the name of the file.

[The MCP server](../../mcp/README.md) describes the options, the tools and the security.

## 7. Phone and tablet

- **Copy and paste** works. **Share** gives the instruction to the app of the chat.
- **The assistant** works with a cloud service. A local AI works on a computer only.
- **Your AI program, connected** does not work on a phone or on a tablet.
- To dictate, use the microphone of the keyboard. To take photos, use the site visit of Valesta, or select the paper clip in the
  assistant.

On site, take the photos and the measurements with the phone. When you connect the phone to Valesta for Windows, they arrive in
the valuation on the computer, and there you can use every way of this guide.

## 8. Data protection

- Valesta keeps the valuations on your device. Domestone receives no data.
- Before the first message to a cloud service, Valesta tells you the name of the service, the country where it is based and the
  data that it receives, and asks for your consent. You can withdraw it in the menu **⋯**, in **Privacy and outside services**.
- The assistant sends data only when you use it. If a service can keep the messages, Valesta asks it not to keep them. The
  contract of the service tells you how it uses the data and how long it keeps them.
- The client’s name and the agency’s contact details stay on your device, unless you decide otherwise or you write them in a
  message.
- With a connected AI program, the company of the program receives your messages, your files and the data that the tools give to
  it. The server does not give the photos of the valuation, the client’s name and the agency’s contact details.
- With a local AI, no data go to other companies.
- If the company of the service is outside the European Economic Area, examine the data safeguards in your contract with it. Tell
  your clients.
- Do not send personal data that the valuation does not need.

## 9. Problems and solutions

| Problem | Solution |
|---|---|
| The service does not recognise the key. | Copy the key again, in full. |
| The key has no credit. | The subscription to the chat does not cover the key. Examine the credit on the site of the service. |
| The service is busy, or you reached a limit. | Wait a minute and try again. |
| The conversation is too long for the model. | Start a new conversation. |
| The model cannot use the tools of Valesta. | Select a different model in the settings of the assistant. |
| The local program does not answer. | Open the program. In LM Studio, turn on **Start server**. In a browser, allow the connection to the local network. |
| The local program is open, but it does not accept the page. | For LM Studio, turn on **Enable CORS**. For Ollama, run the command in [section 5.2](#52-connect-it). |
| The model has little room for text. | In the settings of the local program, set the context length to 16,000 tokens or more. Load the model again. |
| The microphone does not write what you say. | In Windows, press Windows + H. On a Mac, select **Edit** › **Start Dictation**. On a phone, use the microphone of the keyboard. |
| You want to change who writes what you dictate. | Open the menu **⋯**, then **Privacy and outside services**. In **Voice dictation**, change the choice. |
| Valesta shows **File too large**. | The PDF is larger than 25 MB, or the text has more than 150,000 characters. Divide the file. |
| Valesta shows **Cannot read**. | Attach a PDF, an image, a Word file (`.docx`) or a text file. |
| The chat gives an answer without the data for Valesta. | Write in the chat “answer only with the JSON block”. Copy the new answer. |
| The AI program does not show the tools of Valesta. | Examine the path of `valesta-mcp.js`. Run `node --version`. Close the program fully and start it again. |
| `http://127.0.0.1:8790` does not show the valuation of the AI program. | A second AI program is open, or a different program uses the port 8790. Then the server uses the next free port, from 8791 to 8799. Ask the AI to open the Valesta web app. |

## 10. References

We examined these pages on 23 December 2026.

- Anthropic: [why the use of the Claude API is billed separately](https://support.claude.com/en/articles/9876003-why-is-claude-api-usage-billed-separately-from-my-paid-claude-plan),
  [API credits of the plans](https://platform.claude.com/docs/en/about-claude/api-credits-for-subscribers),
  [local MCP servers in Claude for computers](https://support.claude.com/en/articles/10949351-getting-started-with-local-mcp-servers-on-claude-desktop),
  [MCP in Claude Code](https://code.claude.com/docs/en/mcp)
- Google: [Google AI plans and API credits](https://aistudio.google.com/docs/google-ai-plans),
  [terms of the Gemini API](https://aistudio.google.com/docs/terms), [Antigravity: MCP](https://antigravity.google/docs/mcp),
  [Antigravity: accounts and countries](https://antigravity.google/docs/faq),
  [local network permission in Chrome](https://developer.chrome.com/blog/local-network-access)
- LM Studio: [tool use](https://lmstudio.ai/docs/developer/openai-compat/tools),
  [server settings](https://lmstudio.ai/docs/developer/core/server/settings), [MCP](https://lmstudio.ai/docs/app/mcp)
- Microsoft: [MCP servers in VS Code](https://code.visualstudio.com/docs/agent-customization/mcp-servers)
- Moonshot AI: [MCP in Kimi Code CLI](https://moonshotai.github.io/kimi-code/en/customization/mcp)
- Ollama: [web pages that can use Ollama](https://docs.ollama.com/faq#how-can-i-allow-additional-web-origins-to-access-ollama),
  [models that can use tools](https://ollama.com/search?c=tools)
- OpenAI: [billing for ChatGPT and for the API](https://help.openai.com/en/articles/9039756-managing-billing-for-chatgpt-and-the-api-platform),
  [API credits of the plans](https://developers.openai.com/api/docs/guides/chatgpt-api-credits),
  [MCP in ChatGPT for computers and in Codex](https://learn.chatgpt.com/docs/extend/mcp)
- Qwen: [MCP in Qwen Code](https://qwenlm.github.io/qwen-code-docs/en/users/features/mcp/)
- Valesta: [the MCP server](../../mcp/README.md), [Data and privacy](../../README.md#data-and-privacy)
