import type { ErrorMessage, Missing } from "#/ErrorMessage";

/** What a stack carries. */
export type MiddlewareSpec = {
  context: unknown;
  result: unknown;
};

/** What a middleware is given. */
export type MiddlewareArgs<TSpec extends MiddlewareSpec> = {
  /** Rewritable before next(). */
  context: TSpec["context"];
  next: () => Promise<TSpec["result"]>;
};

/** Runs around the rest of the stack, both ways. */
export type Middleware<TSpec extends MiddlewareSpec> = (
  args: MiddlewareArgs<TSpec>,
) => Promise<TSpec["result"]>;

/** A spec left out. */
export type MissingSpec = {
  context: Missing;
  result: Missing;
};

/** Refuses the call when the spec is left out. */
export type PinnedMiddleware<TSpec extends MiddlewareSpec> = [TSpec] extends [MissingSpec]
  ? ErrorMessage<"name the spec: middleware<{ context: …, result: … }>(…)">
  : Middleware<TSpec>;

/** Writes 1 middleware. The spec is required. */
export const middleware = <TSpec extends MiddlewareSpec = MissingSpec>(
  run: PinnedMiddleware<TSpec>,
): Middleware<TSpec> => run as Middleware<TSpec>;

/** Names the spec once, for a whole stack. */
export const middlewareFor =
  <TSpec extends MiddlewareSpec>() =>
  (run: Middleware<TSpec>): Middleware<TSpec> =>
    run;
