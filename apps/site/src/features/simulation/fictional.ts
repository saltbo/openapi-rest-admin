import type { Faker } from '@faker-js/faker';

const DOMAINS = ['example.com', 'example.org', 'example.net'];
const RANGES = ['192.0.2', '198.51.100', '203.0.113'];

const digits = (faker: Faker, count: number) => faker.string.numeric({ length: count });

export const emailOf = (faker: Faker) => faker.internet.exampleEmail().toLowerCase();

export const hostOf = (faker: Faker) => `${faker.internet.domainWord()}.${faker.helpers.arrayElement(DOMAINS)}`;

export const addressOf = (faker: Faker) => `https://${hostOf(faker)}/${faker.internet.domainWord()}`;

export const ipv4Of = (faker: Faker) => `${faker.helpers.arrayElement(RANGES)}.${faker.number.int({ min: 1, max: 254 })}`;

export const ipv6Of = (faker: Faker) => `2001:db8::${faker.number.int({ min: 1, max: 0xffff }).toString(16)}:${faker.number.int({ min: 1, max: 0xffff }).toString(16)}`;

export const phoneOf = (faker: Faker) => `+1 ${faker.number.int({ min: 2, max: 9 })}${digits(faker, 2)} 555 01${digits(faker, 2)}`;
