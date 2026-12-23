/** A custom order style keeps what belongs to its sizes in lists by the size's name: photos, prices, yarn, descriptions and measurements. */

/** Gives a size another name. It keeps its place. */
export const renameSize = <V>(all: Record<string, V>, from: string, to: string): Record<string, V> =>
  Object.fromEntries(Object.entries(all).map(([size, value]) => [size === from ? to : size, value]));

export const withoutSize = <V>(all: Record<string, V>, gone: string): Record<string, V> =>
  Object.fromEntries(Object.entries(all).filter(([size]) => size !== gone));

/** The size with this name, whatever its capitals. */
export const sizeCalled = (sizes: string[], name: string): string | undefined =>
  sizes.find((size) => size.toLowerCase() === name.trim().toLowerCase());

/** The size customers start with: the one chosen for that, or the first. */
export const startingSize = (sizes: string[], chosen: string): string | undefined => sizeCalled(sizes, chosen) ?? sizes[0];
