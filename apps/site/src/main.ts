import { createAdminInterface, type RuntimeConfig } from 'openapi-rest-admin';
import 'openapi-rest-admin/dist/assets/openapi-rest-admin.css';

const response = await fetch('/config.json');
const config: RuntimeConfig = await response.json();

createAdminInterface('#app', config);
