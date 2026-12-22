import type { Faker } from '@faker-js/faker';
import pluralize from 'pluralize';
import { addressOf, emailOf, hostOf, ipv4Of, ipv6Of, phoneOf } from './fictional';

const PEOPLE = ['account', 'assignee', 'author', 'client', 'contact', 'customer', 'employee', 'follower', 'member', 'owner', 'patient', 'person', 'student', 'user'];

const TEXTS: [RegExp, (faker: Faker) => string][] = [
  [/(^| )e ?mail( address)?$/, (faker) => emailOf(faker)],
  [/^(first|given) name$/, (faker) => faker.person.firstName()],
  [/^(last|family) name$|^surname$/, (faker) => faker.person.lastName()],
  [/^(full name|author|assignee|patient|employee)$/, (faker) => faker.person.fullName()],
  [/^(user name|username|login|nickname|nick name)$/, (faker) => faker.internet.username().toLowerCase()],
  [/^(company|organi[sz]ation|business)( name)?$/, (faker) => faker.company.name()],
  [/(^| )(phone|mobile|fax)( number)?$/, (faker) => phoneOf(faker)],
  [/^(title|subject|headline)$/, (faker) => faker.company.catchPhrase()],
  [/^(description|summary|note|notes|comment|body|message|content|text|bio)$/, (faker) => `${faker.company.catchPhrase()}.`],
  [/^(line ?1|street|street address|address)$/, (faker) => faker.location.streetAddress()],
  [/^(line ?2)$/, (faker) => faker.location.secondaryAddress()],
  [/^city$/, (faker) => faker.location.city()],
  [/^country( code)?$/, (faker) => faker.location.countryCode()],
  [/^(postal|post|zip)( code)?$/, (faker) => faker.location.zipCode()],
  [/(^| )currency( code)?$/, (faker) => faker.finance.currencyCode()],
  [/(^| )(url|uri|link|href|website)$/, addressOf],
  [/(^| )ipv6( address)?$/, ipv6Of],
  [/(^| )ip( address)?$|(^| )ipv4( address)?$/, ipv4Of],
  [/(^| )(host|hostname|domain)( name)?$/, hostOf],
  [/^colou?r$/, (faker) => faker.color.rgb()],
  [/^(time ?zone)$/, (faker) => faker.location.timeZone()],
];

const wordsOf = (name: string) =>
  name
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[^a-zA-Z0-9]+/g, ' ')
    .trim()
    .toLowerCase();

export function textFor(faker: Faker, name: string, owner: string): string | undefined {
  const words = wordsOf(name);
  if (/^(state|province|region)$/.test(words) && /address/.test(wordsOf(owner))) return faker.location.state();
  if (/(^| )id$/.test(words)) return `${pluralize.singular((words === 'id' ? wordsOf(owner) : words.slice(0, -3)).replaceAll(' ', '-'))}-${faker.number.int({ min: 1, max: 24 })}`;
  if (words === 'name' || words === 'display name') {
    const noun = pluralize.singular(wordsOf(owner).split(' ').at(-1)!);
    return PEOPLE.includes(noun) ? faker.person.fullName() : faker.commerce.productName();
  }
  return TEXTS.find(([pattern]) => pattern.test(words))?.[1](faker);
}
