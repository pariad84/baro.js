export const VERSION: '1.0.0';

export type EventHandlerEntry<E extends Event = Event> =
  | ((event: E) => void)
  | readonly [(event: E) => void, boolean | AddEventListenerOptions];

export interface ElementAttrs {
  class?: string | readonly (string | false | null | undefined)[] | null | false;
  style?: Record<string, string | number | null | false | undefined>;
  dataset?: Record<string, string>;
  event?: Record<string, EventHandlerEntry | null | false | undefined>;
  value?: string | number | null;
  textContent?: string | number | null;
  checked?: boolean;
  selected?: boolean;
  multiple?: boolean;
  indeterminate?: boolean;
  muted?: boolean;
  [attr: string]: unknown;
}

export type ChildInput =
  | Node
  | string
  | number
  | boolean
  | null
  | undefined
  | readonly ChildInput[];

export interface ElFunction {
  <K extends keyof HTMLElementTagNameMap>(
    tag: K,
    attrs?: ElementAttrs | null,
    ...children: ChildInput[]
  ): HTMLElementTagNameMap[K];
  (tag: string, attrs?: ElementAttrs | null, ...children: ChildInput[]): HTMLElement;
  svg<K extends keyof SVGElementTagNameMap>(
    tag: K,
    attrs?: ElementAttrs | null,
    ...children: ChildInput[]
  ): SVGElementTagNameMap[K];
  svg(tag: string, attrs?: ElementAttrs | null, ...children: ChildInput[]): SVGElement;
}

export const el: ElFunction;

export function abortOf(element: Element): AbortSignal;

export function onRemove(element: Element, fn: () => void): void;

export function remove(root: Element | null | undefined): void;

export function clear<E extends Element>(container: E, ...children: ChildInput[]): E;
export function clear(container: Element | null | undefined, ...children: ChildInput[]): Element | null | undefined;

export type ListCreated<T> =
  | Element
  | {
      el: Element;
      update?: (item: T, index: number) => void;
    };

export interface ListOptions<T> {
  key: keyof T | ((item: T) => unknown);
  create: (item: T, index: number) => ListCreated<T>;
  empty?: string | number | (() => Element) | null | false;
}

export function list<T>(
  container: Element,
  items: readonly T[],
  options: ListOptions<T>
): void;
