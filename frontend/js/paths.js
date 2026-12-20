const frontendRoot = new URL('../', import.meta.url);

export const frontendPath = path => new URL(path, frontendRoot).href;
export const pagePath = (page, query = '') => frontendPath(`pages/${page}.html${query}`);

export const isLiveServer = (window.demoPreview || frontendRoot.port === '5500'
  && ['localhost', '127.0.0.1', '[::1]'].includes(frontendRoot.hostname));

const apiRoot = new URL('api/', window.demoOrigin || frontendRoot);
if (isLiveServer && !window.demoPreview) {
  apiRoot.port = '5000';
  apiRoot.pathname = 'api/';
}

export const apiPath = path => new URL(path, apiRoot).href;
