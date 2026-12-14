/**
 * URL slug of a programming language: stable, readable, ASCII only.
 * C++ → c-plus-plus, C# → c-sharp, F# → f-sharp, Objective-C → objective-c,
 * Jupyter Notebook → jupyter-notebook, Vim Script → vim-script.
 * Changing the output breaks indexed URLs: add cases, don't rewrite them.
 */
export function languageSlug(name: string): string {
  return name
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\+/g, ' plus ')
    .replace(/#/g, ' sharp ')
    .replace(/\*/g, ' star ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}
