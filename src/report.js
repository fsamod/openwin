const REPORT_URL = 'https://github.com/fsamod/openwin/issues/new';

export function buildReportUrl(app, verifiedOn) {
  const url = new URL(REPORT_URL);

  url.searchParams.set('title', `App problem: ${app.name} (${app.id})`);
  url.searchParams.set(
    'body',
    [
      `App: ${app.name}`,
      `Package ID: ${app.id}`,
      `Source: ${app.source}`,
      `Catalog checked: ${verifiedOn}`,
      '',
      'What went wrong?',
      ''
    ].join('\n')
  );

  return url.toString();
}
