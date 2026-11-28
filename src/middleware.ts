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

/** Flattens an intersection, so the compiler prints 1 object. */
export type Simplify<TValue> = { [TKey in keyof TValue]: TValue[TKey] } & {};

/** The names a value may leave out. */
export type LeftOut<TValue> = {
  [TKey in keyof TValue]-?: {} extends Pick<TValue, TKey> ? TKey : never;
}[keyof TValue];

/** What `{ ...context, ...added }` carries: 1 name deep, what it adds wins. */
export type Merged<TContext, TAdded> = Omit<TContext, keyof TAdded> &
  Omit<TAdded, LeftOut<TAdded>> &
  Pick<TAdded, Exclude<LeftOut<TAdded>, keyof TContext>> & {
    /** Left out, what the context already carried stands. */
    [TKey in keyof Pick<TContext, Extract<LeftOut<TAdded>, keyof TContext>>]:
      | TContext[TKey]
      | Exclude<TAdded[TKey & keyof TAdded], undefined>;
  };

/** A context with what a middleware added to it. What it adds wins. */
export type Extended<TContext, TAdded> = [TAdded] extends [void]
  ? TContext
  : TContext extends unknown
    ? Simplify<Merged<TContext, TAdded>>
    : never;

/** What `next()` takes: what the middleware adds, and any value it rewrites. */
export type Handover<TSpec extends MiddlewareSpec> = [Adds<TSpec>] extends [void]
  ? Simplify<Partial<TSpec["context"]>>
  : Simplify<Adds<TSpec> & Partial<Omit<TSpec["context"], keyof Adds<TSpec>>>>;

declare const handed: unique symbol;

/** A result `next()` handed back, so a middleware adding cannot skip it. */
export type Handed<TResult> = TResult & { readonly [handed]: true };

/** What a middleware answers: `next()`'s own result once it adds. */
export type Handled<TSpec extends MiddlewareSpec> = [Adds<TSpec>] extends [void]
  ? TSpec["result"]
  : Handed<TSpec["result"]>;

/** Hands on. Takes what the middleware adds, and any value it rewrites. */
export type Hands<TSpec extends MiddlewareSpec> = [Adds<TSpec>] extends [void]
  ? (rewritten?: Handover<TSpec>) => Promise<TSpec["result"]>
  : (handed: Handover<TSpec>) => Promise<Handed<TSpec["result"]>>;

/** What a middleware is given. */
export type MiddlewareArgs<TSpec extends MiddlewareSpec> = {
  context: TSpec["context"];
  next: Hands<TSpec>;
};

/** What you write. Runs around the rest of the stack, both ways. */
export type MiddlewareRun<TSpec extends MiddlewareSpec> = (
  args: MiddlewareArgs<TSpec>,
) => Promise<Handled<TSpec>>;

declare const spec: unique symbol;

/** A middleware a stack takes. Carries its spec, so the stack reads it back. */
export type Middleware<TSpec extends MiddlewareSpec> = MiddlewareRun<TSpec> & {
  readonly [spec]: TSpec;
};

/** A spec left out. */
export type MissingSpec = {
  context: Missing;
  result: Missing;
};

/** Refuses the call when the spec is left out. */
export type PinnedMiddleware<TSpec extends MiddlewareSpec> = [TSpec] extends [MissingSpec]
  ? ErrorMessage<"name the spec: middleware<{ context: …, result: …, adds?: … }>(…)">
  : MiddlewareRun<TSpec>;

/** Writes 1 middleware. The spec is required; its `adds` is not. */
export const middleware = <TSpec extends MiddlewareSpec = MissingSpec>(
  run: PinnedMiddleware<TSpec>,
): Middleware<Normalised<TSpec>> => run as unknown as Middleware<Normalised<TSpec>>;

/** Names the spec once, for a whole stack. */
export const middlewareFor =
  <TSpec extends MiddlewareSpec>() =>
  (run: MiddlewareRun<TSpec>): Middleware<Normalised<TSpec>> =>
    run as unknown as Middleware<Normalised<TSpec>>;
