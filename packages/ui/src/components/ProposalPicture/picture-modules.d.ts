/**
 * A picture file as each bundler hands it over: Vite an address, Next an object holding one, or a
 * registered asset's number. `picture-files` reads all three.
 */
declare module '*.jpg' {
  const file: string | number | { readonly src: string };
  export default file;
}
