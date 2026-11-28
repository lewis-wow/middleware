declare const errorMessage: unique symbol;

/** Fails an assignment, printing its own message. */
export type ErrorMessage<TMessage extends string> = {
  readonly [errorMessage]: TMessage;
};

declare const missing: unique symbol;

/** Marks a left-out type argument. */
export type Missing = typeof missing;
