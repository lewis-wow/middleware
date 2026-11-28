import type { ErrorMessage } from "#/ErrorMessage";
import type { Adds, Extended, Middleware, MiddlewareSpec, MissingSpec } from "#/middleware";

/** What a run is given. */
export type RunMiddlewareArgs<TSpec extends MiddlewareSpec, TContext> = {
  context: TSpec["context"];
  /** Runs once every middleware has handed over, on what they added. */
  body: (context: TContext) => Promise<TSpec["result"]>;
};

/** Middleware nested around 1 body. */
export type MiddlewareStack<TSpec extends MiddlewareSpec, TContext = TSpec["context"]> = {
  /** Takes any middleware this context carries enough for. */
  use: <TUsed extends MiddlewareSpec>(
    middleware: Middleware<TUsed> &
      Satisfies<TContext, TUsed["context"]> &
      Answers<TSpec["result"], TUsed["result"]>,
  ) => MiddlewareStack<TSpec, Extended<TContext, Adds<TUsed>>>;
  run: (args: RunMiddlewareArgs<TSpec, TContext>) => Promise<TSpec["result"]>;
};

/** Refuses a middleware the context does not carry enough for. */
export type Satisfies<TContext, TRequired> = TContext extends TRequired
  ? unknown
  : ErrorMessage<"the context does not carry what this middleware needs">;

/** Refuses a middleware that answers something else than the stack does. */
export type Answers<TResult, TAnswered> = [TAnswered] extends [TResult]
  ? [TResult] extends [TAnswered]
    ? unknown
    : ErrorMessage<"this middleware answers something else than the stack does">
  : ErrorMessage<"this middleware answers something else than the stack does">;

/** Refuses the call when the spec is left out. */
export type PinnedStack<TSpec extends MiddlewareSpec> = [TSpec] extends [MissingSpec]
  ? ErrorMessage<"name the spec: middlewareStack<{ context: …, result: … }>()">
  : MiddlewareStack<TSpec>;

type HeldMiddleware = (args: {
  context: unknown;
  next: (added?: unknown) => Promise<unknown>;
}) => Promise<unknown>;

type HeldRun = (context: unknown) => Promise<unknown>;

/** Builds a stack. Outermost added first. */
export const middlewareStack = <
  TSpec extends MiddlewareSpec = MissingSpec,
>(): PinnedStack<TSpec> => {
  const held: HeldMiddleware[] = [];

  const stack = {
    use: (added: HeldMiddleware) => {
      held.push(added);

      return stack;
    },

    run: (args: { context: unknown; body: HeldRun }) =>
      held.reduceRight<HeldRun>(
        (next, middleware) => (context) =>
          middleware({
            context,
            next: (handed) => next({ ...(context as object), ...(handed as object) }),
          }),
        (context) => args.body(context),
      )(args.context),
  };

  return stack as unknown as PinnedStack<TSpec>;
};
