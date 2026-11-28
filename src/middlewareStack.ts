import type { ErrorMessage } from "#/ErrorMessage";
import type { Middleware, MiddlewareSpec, MissingSpec } from "#/middleware";

/** What a run is given. */
export type RunMiddlewareArgs<TSpec extends MiddlewareSpec> = {
  context: TSpec["context"];
  /** Runs once every middleware has handed over. */
  body: () => Promise<TSpec["result"]>;
};

/** Middleware nested around 1 body. */
export type MiddlewareStack<TSpec extends MiddlewareSpec> = {
  use: (middleware: Middleware<TSpec>) => MiddlewareStack<TSpec>;
  run: (args: RunMiddlewareArgs<TSpec>) => Promise<TSpec["result"]>;
};

/** Refuses the call when the spec is left out. */
export type PinnedStack<TSpec extends MiddlewareSpec> = [TSpec] extends [MissingSpec]
  ? ErrorMessage<"name the spec: middlewareStack<{ context: …, result: … }>()">
  : MiddlewareStack<TSpec>;

/** Builds a stack. Outermost added first. */
export const middlewareStack = <
  TSpec extends MiddlewareSpec = MissingSpec,
>(): PinnedStack<TSpec> => {
  const held: Middleware<TSpec>[] = [];

  const stack: MiddlewareStack<TSpec> = {
    use: (added) => {
      held.push(added);

      return stack;
    },

    run: (args) =>
      held.reduceRight<() => Promise<TSpec["result"]>>(
        (next, middleware) => () => middleware({ context: args.context, next }),
        args.body,
      )(),
  };

  return stack as PinnedStack<TSpec>;
};
