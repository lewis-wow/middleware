# middleware

Middleware nested around 1 body. Every middleware runs on the way in and again
on the way out.

No dependencies. Not published to a registry, so clone it into your own
project and point at the clone.

```sh
git clone https://github.com/lewis-wow/middleware.git packages/middleware
```

```json
{ "dependencies": { "middleware": "file:./packages/middleware" } }
```

- Ships TypeScript source, never a build. The consumer compiles it.
- Needs `moduleResolution` of `Bundler`, `Node16` or `NodeNext`, for the
  `#/` imports it uses internally.

## Spec

- 1 named type argument, never positional ones.
- `context` — what the middleware needs to be given.
- `result` — what the stack answers.
- `adds` — what it hands on beyond what it got. Optional.
- Named at the call, so nothing is inferred away to `unknown`.

```ts
type ReserveSpec = { context: { sku: string }; result: string };
```

## middleware()

- Writes 1 middleware against a spec.
- Acts either side of `next()`.
- May rewrite what it hands back, as long as it adds nothing.
- May call `next()` again, so a retry is 1 middleware.

```ts
const logging = middleware<ReserveSpec>(async ({ context, next }) => {
  const settled = await next();

  console.warn(`${context.sku}: ${settled}`);

  return settled;
});
```

## middlewareFor()

- Names the spec once, for a whole stack.
- Middleware written against it carries no types at its own call.

```ts
const reserveMiddleware = middlewareFor<ReserveSpec>();

const counting = reserveMiddleware(async ({ next }) => next());
```

## middlewareStack()

- Holds the middleware and runs them around a body.
- Outermost added first.
- `use()` answers the stack, so adding chains.

```ts
const stack = middlewareStack<ReserveSpec>().use(first).use(second);

await stack.run({ context: { sku: "WIDGET-1" }, body: async () => "reserved" });
// first in → second in → body → second out → first out
```

## Adding to the context

- A middleware may hand the rest of the stack more than it was given.
- Name what it adds; `next()` then takes it.
- Every later middleware, and the body, sees it typed.

```ts
const withUser = middleware<{
  context: { sku: string };
  result: string;
  adds: { user: { id: number } };
}>(async ({ context, next }) => next({ user: { id: context.sku.length } }));

const stack = middlewareStack<ReserveSpec>().use(withUser).use(withTrace);

await stack.run({
  context: { sku: "WIDGET-1" },
  body: async (context) => `${context.sku} ${context.user.id} ${context.traceId}`,
});
```

- What it adds is **not** inferred from the `next()` call. Name it, or the
  context is unchanged.
- What it adds wins, so a name already on the context is overridden — its type
  along with its value.

```ts
const overriding = middleware<{
  context: { a: 1 };
  result: void;
  adds: { a: 2 };
}>(async ({ next }) => next({ a: 2 }));

const stack = middlewareStack<{ context: { a: 1 }; result: void }>().use(overriding);

await stack.run({ context: { a: 1 }, body: async (context) => void context.a });
// context.a is 2, its type along with its value
```

- A shallow merge, 1 name deep: a name it adds carries its whole value, never
  one merged into what was there.
- A name it may leave out keeps what the context carried.

```ts
const maybe = middleware<{
  context: { a: 1 };
  result: void;
  adds: { a?: 2 };
}>(async ({ next }) => next({}));
// context.a is 1 | 2: left out, the 1 it was given stands
```

A middleware names only what it needs from the context, never a whole stack.
It then goes on any stack whose context carries that much — `withTrace` above
never hears of `sku`.

```ts
const withTrace = middleware<{
  context: { user: { id: number } };
  result: string;
  adds: { traceId: string };
}>(async ({ context, next }) => next({ traceId: `t-${context.user.id}` }));
```

- Goes on any stack whose context carries `user`, whatever else is on it.
- Refused on a stack that does not, so order is held by the types.

## Rewriting a value

- `next()` always takes any value the middleware named in its `context`, so a
  middleware may hand on what it was given, changed.
- A rewrite keeps the type; only `adds` changes one.
- A middleware adding nothing takes nothing, or only rewrites.

```ts
const trimming = middleware<{ context: { sku: string }; result: string }>(
  async ({ context, next }) => next({ sku: context.sku.trim() }),
);
```

## Adding is handing over

- A middleware that adds **must** call `next()` and answer with what it handed
  back. Anything it added is only on the context `next()` carries, so answering
  around it would drop it.
- Refusing to hand over, or answering something of its own, is a compile error.
- A middleware adding nothing is free either way: it may short-circuit, and it
  may rewrite the result.

```ts
middleware<{ context: {}; result: string; adds: { a: 1 } }>(async ({ next }) => {
  const settled = await next({ a: 1 });

  console.warn(settled);

  return settled; // answering anything else is refused
});
```

## The spec is required

- Leaving it out is a compile error, never an `unknown` stack.
- The message is the type the compiler prints:

```text
Argument of type '({ next }) => Promise<any>' is not assignable to parameter
of type 'ErrorMessage<"name the spec: middleware<{ context: …, result: …, adds?: … }>(…)">'
```

## ErrorMessage

- Carries its reason in the type itself, keyed by a `unique symbol`.
- Standing where a value is expected, the assignment fails and the message is
  what the compiler prints.
- Exported, so a caller may guard its own types the same way.

```ts
type Pinned<TValue> = [TValue] extends [Missing] ? ErrorMessage<"name the type"> : TValue;
```
