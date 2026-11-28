import type { ErrorMessage, Missing } from "#/ErrorMessage";

/** What a stack carries, and what a middleware adds to it. */
export type MiddlewareSpec = {
  context: unknown;
  result: unknown;
  adds?: unknown;
};

/** What a spec adds, or nothing when it says nothing. */
export type Adds<TSpec extends MiddlewareSpec> = TSpec extends { adds: infer TAdded }
  ? TAdded
  : void;

/** A spec with its adds spelled out, so every middleware carries one. */
export type Normalised<TSpec extends MiddlewareSpec> = {
  context: TSpec["context"];
  result: TSpec["result"];
  adds: Adds<TSpec>;
};

/** A context with what a middleware added to it. */
export type Extended<TContext, TAdded> = [TAdded] extends [void] ? TContext : TContext & TAdded;

/** What a middleware is given. */
export type MiddlewareArgs<TSpec extends MiddlewareSpec> = {
  context: TSpec["context"];
  /** Hands on. Takes nothing when the spec adds nothing. */
  next: (added: Adds<TSpec>) => Promise<TSpec["result"]>;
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
  ? ErrorMessage<"name the spec: middleware<{ context: …, result: …, adds?: … }>(…)">
  : Middleware<TSpec>;

/** Writes 1 middleware. The spec is required; its `adds` is not. */
export const middleware = <TSpec extends MiddlewareSpec = MissingSpec>(
  run: PinnedMiddleware<TSpec>,
): Middleware<Normalised<TSpec>> => run as unknown as Middleware<Normalised<TSpec>>;

/** Names the spec once, for a whole stack. */
export const middlewareFor =
  <TSpec extends MiddlewareSpec>() =>
  (run: Middleware<TSpec>): Middleware<Normalised<TSpec>> =>
    run as unknown as Middleware<Normalised<TSpec>>;
