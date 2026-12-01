import {Client4} from '@mattermost/client';

// Shared API client. Its base URL is configured when the plugin initializes.
const client = new Client4();

export default client;
