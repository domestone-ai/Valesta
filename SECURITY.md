# Security Policy

Italiano: [SECURITY.it.md](SECURITY.it.md)

## Report a vulnerability

Do not open a public issue for a security problem.

Report it in private on GitHub: open the **Security** tab of this repository and select **Report a vulnerability**.

Include:

- the affected version or commit;
- what an attacker can do;
- the steps to reproduce the problem;
- a suggested fix, if you have one.

## Supported versions

We release security fixes for the latest version only.

## Scope

**In scope**: the code in this repository:

- the web app (single file and progressive web app), its installation page (`src/install`) and its privacy policy
  (`src/privacy`);
- Valesta for Windows (`desktop/`), with the small server for the phone;
- the link between a phone and a computer (`src/js/link.js`, `wire.js`, `sealed.js`, `gcm.js`);
- Valesta for Android (`native/android`) and for iPhone and iPad (`native/ios`);
- the MCP server (`mcp/`);
- the build tools.

**Out of scope**:

- third-party services that the app can connect to, for example AI providers, map services and public registers;
- installations that third parties changed;
- a device that an attacker already controls.

Test only on your own devices and with invented data.

These documents describe the protections, and help you to find what is not as it must be:

- [Architecture](docs/architecture.md): Content-Security-Policy, Windows app, link between phone and computer, outside services;
- [MCP server](mcp/README.md#live-sync-and-security): what an AI program can read and write.

## What to expect

- We acknowledge your report within 5 working days.
- We assess the report. When we confirm the problem, we plan a fix and keep you informed.
- Coordinated disclosure: we publish an advisory when a fix is available. We credit you if you want.

## Personal data

Never include real personal data, client documents, API keys or credentials in reports, issues or test files.
