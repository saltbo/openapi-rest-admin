import type { Coverage, RealState } from '~/shared/config/presets';

export const en = {
  dataSource: 'Data source',
  simulated: 'Simulated data',
  simulatedHint: 'Changes stay in this page and are gone after a reload.',
  notApplied: (names: string) => `This list does not follow ${names}, which only the real API can apply.`,
  real: 'Real API',
  realHint: "Requests go to the API's own server.",
  useReal: 'Switch to real',
  useSimulated: 'Switch to simulated',
  useInProject: 'Use in your project',
  share: 'Share',
  notVerified: 'not verified',
  notVerifiedHint: 'It takes your own key. This site has not checked it with an account.',
  accountHint: 'It takes your own key, which stays in this page and goes only to the API.',
  connectOwn: 'Connect your own server',
  tryYourOwn: 'Try your own API',
  allApis: 'All APIs',
  close: 'Close',

  states: {
    changed: 'real API checked without an account: read, added, changed, and deleted',
    read: 'real API checked without an account: read only',
    account: 'real API takes your own key, not verified with an account',
    'account-changed': 'real API takes your own key, checked with an account: read, added, changed, and deleted',
    'account-read': 'real API takes your own key, checked with an account: read only',
    own: 'real API is your own server, verified on a local one',
    blocked: 'real API allows no requests from this site, checked with an account through a console',
    down: 'real API not verified: its public test server does not answer',
  } satisfies Record<RealState, string>,
  introduction: `Generates an admin for an API from its OpenAPI document: lists, forms, and actions for its records, with no code per resource. It is not a documentation reader.

Embed it in one service as the admin of that service, or run it as a console for several, like this one. Open an API below and change its records, or [try your own](/try).

Names belong to their owners. This site is not affiliated with them. [Documents and licences](/sources)`,
  introductionLive: `These admins work on real, public APIs. What you change there is changed for everyone who uses them. An API that takes a key gets yours from this page, which forgets it when it reloads.`,
  purposes: {
    bookstore: 'Books, their authors, and orders',
    petstore3: 'Pets, orders, and the people who buy them',
    petstore2: 'The pet store in its older version',
    galaxy: 'Planets, and who looks after them',
    'train-travel': 'Stations, trips, and bookings',
    github: 'Repositories, issues, and teams',
    gitea: 'Code on a server of your own',
    stripe: 'Customers, payments, and invoices',
    twilio: 'Phone numbers, calls, and messages',
    openai: 'Models, files, and assistants',
    cloudflare: 'Domains, their DNS, and what protects them',
    digitalocean: 'Servers, databases, and volumes',
    kubernetes: 'What runs in a cluster',
    weather: 'Forecasts, alerts, and stations',
  } as Record<string, string>,
  facts: ({ resources, operations, covered, version, isAdapted }: Coverage, data: string) =>
    `Version ${version}, ${resources.toLocaleString('en')} ${resources === 1 ? 'resource' : 'resources'} from ${Math.floor((100 * covered) / operations)}% of its operations, ${isAdapted ? 'with an adapter' : 'with no adapter needed'}. ${data[0].toUpperCase()}${data.slice(1)}.`,

  tryTitle: 'Try your own API',
  tryHint: 'Give an OpenAPI document and get the admin it makes. Nothing is stored on this site.',
  documentAddress: 'Address of the document',
  or: 'or',
  removeFile: 'Remove the file',
  documentHint: 'JSON or YAML, OpenAPI 2.0 to 3.2, in one file.',
  chooseFile: 'Choose a file',
  adapter: 'Adapter',
  adapterField: 'Adapter (optional)',
  adapterHint: 'Says how the API departs from the conventions, in JSON.',
  aboutAdapters: 'About adapters',
  readDocument: 'Read the document',
  reading: 'Reading the document',
  found: (resources: number, covered: number, operations: number) =>
    `${resources.toLocaleString('en')} ${resources === 1 ? 'resource' : 'resources'}, covering ${covered.toLocaleString('en')} of ${operations.toLocaleString('en')} operations`,
  nothingFound: 'This document has no resources to manage. An adapter can name them.',
  records: 'Records',
  simulatedChoice: 'Simulated, made up from the document. Nothing is sent to the API.',
  realChoice: 'From the API itself',
  server: 'Address of the API',
  serverHint: 'Requests, and the credentials you enter, go to this address and nowhere else.',
  openAdmin: 'Open the admin',
  startOver: 'Choose another document',

  ownTitle: (name: string) => `Connect your own ${name}`,
  ownHint: 'The admin works on your server, directly from this browser. Nothing goes through this site. For a server in your own network, the browser may ask for permission first.',
  ownServer: {
    kubernetes: (site: string) =>
      `The address of the API server, such as https://cluster.example.com:6443. It has to be started with --cors-allowed-origins=${site.replaceAll('.', '\\.')}$, and this browser has to trust its certificate.`,
    gitea: (site: string) =>
      `The address of your Gitea with /api/v1 at its end. Its configuration needs ENABLED = true, ALLOW_DOMAIN = ${site}, METHODS = GET,HEAD,POST,PUT,PATCH,DELETE,OPTIONS, and HEADERS = Content-Type,Authorization under [cors].`,
  } as Record<string, (site: string) => string>,

  sharedTitle: 'Someone shared an admin with you',
  sharedHint: 'It was put together by whoever made the link, not by this site.',
  sharedDocument: 'Document',
  sharedDocumentInLink: 'Contained in the link',
  sharedAdapter: 'Contained in the link',
  noAdapter: 'None',
  sharedReal: (server: string) => `Everything you send, credentials included, goes to ${server}. Open it only if you trust this address.`,
  sharedSimulated: 'The records are made up in your browser, and nothing is sent to the API.',
  linkBroken: 'This link cannot be read. It may have been cut off.',
  trialGone: 'This tab no longer has the document. Open it again, or use a link you shared.',

  shareTitle: 'Share this admin',
  shareHint: 'The link holds the document or its address, the adapter, and the address of the API. It holds no credentials you entered.',
  shareHintFile: 'Your file is part of the link, so check that it holds no secrets.',
  link: 'Link',
  copy: 'Copy',
  copied: 'Copied',

  problems: {
    addressInvalid: 'Give a complete address that starts with https:// or http://.',
    addressHasPassword: 'This address holds a name or a password. Use one without.',
    addressHasSecret: (name: string) => `The parameter "${name}" of this address looks like a credential, which a link would give away. Upload the file instead.`,
    addressHasQuery: 'The address of an API ends with its path.',
    unreachable: 'The document could not be loaded from this page. Its server may not allow other sites to read it. Download the document and upload the file here.',
    refused: (status: number) => `The server answered ${status} instead of the document.`,
    adapterInvalid: 'This is not valid JSON.',
    adapterHasSecret: (name: string) => `The adapter gives a value to "${name}", which looks like a credential. Remove it.`,
    tooLarge: 'This file is too large for a link. Put the document at an address, and open it from there.',
    notADocument: (detail: string) => `This is not an OpenAPI document that can be used. ${detail}`,
    adapterMisfit: (detail: string) => `The adapter cannot be used.\n${detail}`,
    documentMissing: 'Give an address or choose a file.',
  },

  handoverTitle: (name: string) => `Use ${name} in your project`,
  handoverHint: 'Outside this site the admin works on the real API.',
  embed: 'Embed',
  console: 'Console',
  embedHint: 'One page of your service. Put it at the root of a host, or give its path as "basename".',
  consoleHint: 'One deployment for several services. Save the configuration as console.yaml in an empty folder, and run the commands there.',
  consoleCommands: 'Commands',
  consoleConfiguration: 'console.yaml',
  corsHint: 'The API has to allow requests from the page. In a console, "forwarded: true" lets the server of the console send them.',
  fileBeside: (name: string) => `Put your document beside the page as ${name}.`,
  fileInFolder: (name: string) => `Put your document in the folder "files" as ${name}.`,
  serverMissing: (placeholder: string) => `Your document does not give the full address of the API. Put it in place of ${placeholder}.`,
  notLoaded: 'What this page needs could not be loaded. Check your connection and try again.',
  retry: 'Try again',
  adapterNone: 'This API follows the conventions and needs no adapter.',
  adapterUse: 'It says how the API departs from the conventions. The code of the other tabs contains it.',

  sourcesTitle: 'Documents and licences',
  sourcesHint: (date: string) =>
    `The admins on this site are generated from these documents, published by the owners of the APIs and copied on ${date}. What the admin does not read was removed to make them smaller. The names belong to their owners, and this site is not affiliated with them.`,
  licence: 'Licence',
};

type Widen<T> = T extends string ? string : T extends (...given: infer Given) => string ? (...given: Given) => string : { [Key in keyof T]: Widen<T[Key]> };

export type Dictionary = Widen<typeof en>;
