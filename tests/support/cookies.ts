import type { Response } from 'supertest';

/** The Set-Cookie headers of a response, by cookie name. */
export function setCookies(res: Response) {
  const headers = (res.get('Set-Cookie') ?? []) as string[];

  return Object.fromEntries(
    headers.map((header) => {
      const [pair, ...attributes] = header.split('; ');
      const [name, value] = pair.split('=');
      return [name, { pair, value, attributes, header }];
    }),
  );
}
