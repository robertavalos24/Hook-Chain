/**
 * Gives up on something that takes too long, so that nobody waits at the till. While the shop's records are out of
 * reach the database library keeps trying for minutes. What was given up on can still happen later.
 */
export function within<T>(ms: number, work: Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout>;
  const tooLate = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`No answer within ${ms / 1000} seconds`)), ms);
  });
  return Promise.race([work, tooLate]).finally(() => clearTimeout(timer));
}
