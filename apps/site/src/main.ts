import { createAdminInterface, type RuntimeConfig } from 'openapi-rest-admin';

const response = await fetch('/config.json');
const config: RuntimeConfig = await response.json();

createAdminInterface('#app', config);
