// Ambient names the documentation's code blocks may use without setting them up first (scripts/check-doc-blocks.mjs
// type-checks every block with this file). Each stands for something your own application has.
import type { ExponentialClient } from '@exponentialcms/client';
import type { ExponentialWriter } from '@exponentialcms/write';

declare global {
  /** A client of your site that signs in with a key or token allowed to write (graphql:write). */
  const client: ExponentialClient;
  /** A writer over that client, as `createWriter(client)` makes it. */
  const writer: ExponentialWriter;
  /** The Web Request a route of your framework received. */
  const request: Request;
  /** The address of your site, `https://www.example.com`. */
  const url: string;
}

export {};
