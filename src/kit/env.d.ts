// JSON is read as "unknown": the data test, not the compiler, vouches for its
// shape, and the compiler does not have to infer a type for 1,500 cards.
declare module '*.json' {
  const value: unknown;
  export default value;
}
